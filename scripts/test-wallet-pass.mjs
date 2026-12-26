#!/usr/bin/env node
// scripts/test-wallet-pass.mjs: the Apple Wallet pass for a saved event,
// EXECUTED with a throwaway certificate (lib/walletPass.js, walletPassRoute.js,
// nativeWallet.js). The signature is checked by openssl, not by our own code.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { handleWalletRequest } from "../lib/walletPassRoute.js";
import { walletSigner } from "../lib/walletPass.js";
import { walletPassPath, addSavedEventToWallet } from "../lib/nativeWallet.js";

let n = 0;
const ok = (c, m) => { if (!c) { console.error("test-wallet-pass: FAIL: " + m); process.exit(1); } n += 1; };
const dir = mkdtempSync(path.join(tmpdir(), "wf-pass-"));
const at = (f) => path.join(dir, f);
try {
  const ssl = (...a) => execFileSync("openssl", a, { stdio: ["ignore", "pipe", "pipe"] });
  for (const k of ["a", "b"]) ssl("req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", at(k + ".key"), "-out", at(k + ".crt"), "-days", "2", "-subj", "/O=Test \u00e9/CN=Pass " + k);
  const env = { WALLET_PASS_TYPE_ID: "pass.com.gowayfind.event", APPLE_TEAM_ID: "TESTTEAM", WALLET_PASS_CERT: readFileSync(at("a.crt"), "utf8"), WALLET_PASS_KEY: readFileSync(at("a.key"), "utf8").replace(/\n/g, "\\n") };
  ok(walletSigner(env), "a matching certificate and key are accepted, also with \\n written out");
  ok(!walletSigner({ ...env, WALLET_PASS_KEY: readFileSync(at("b.key"), "utf8") }), "a key of another certificate is refused");
  ok(!walletSigner(env, new Date(Date.now() + 5 * 86400000)), "an expired certificate is refused");
  ok(!walletSigner({}), "no configuration is refused");

  const day = (d) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
  const base = { slug: "test-night", event_name: "Lights & \u201cStars\u201d Night", venue: "Bayfront Park", city: "Sarasota", state: "FL", address: "1 Main St", lat: 27.33, lng: -82.54, event_status: "scheduled", start_date: day(5), start_time: "19:00" };
  const rows = { "test-night": base, "long-run": { ...base, slug: "long-run", start_date: day(-3), end_date: day(20) }, "called-off": { ...base, slug: "called-off", event_status: "canceled" } };
  const call = (q, e = env) => handleWalletRequest(new Request("https://www.gowayfind.com/api/wallet/event?" + q), { env: e, lookup: async (s) => rows[s] || null });
  const off = await call("slug=test-night", {});
  ok(off.status === 501 && (await off.json()).error === "not_configured", "without a certificate it says so and signs nothing");
  ok((await call("slug=none")).status === 404 && (await call("slug=called-off")).status === 410 && (await call("")).status === 400, "refusals match the calendar route");

  const open = async (q, name) => {
    const res = await call(q);
    ok(res.status === 200 && res.headers.get("content-type") === "application/vnd.apple.pkpass", `${name}: a pass comes back`);
    const zip = Buffer.from(await res.arrayBuffer());
    writeFileSync(at(name + ".zip"), zip);
    execFileSync("python3", ["-I", "-c", "import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;z.extractall(sys.argv[2])", at(name + ".zip"), at(name)]);
    const manifest = JSON.parse(readFileSync(at(name + "/manifest.json"), "utf8"));
    for (const [f, sha] of Object.entries(manifest)) ok(createHash("sha1").update(readFileSync(at(name + "/" + f))).digest("hex") === sha, `${name}: ${f} matches the manifest`);
    for (const f of ["pass.json", "icon.png", "icon@2x.png", "logo.png"]) ok(manifest[f], `${name}: ${f} is in the pass`);
    return JSON.parse(readFileSync(at(name + "/pass.json"), "utf8"));
  };
  const verify = (file) => { try { ssl("cms", "-verify", "-inform", "DER", "-in", at("one/signature"), "-content", file, "-CAfile", at("a.crt"), "-purpose", "any", "-binary", "-out", at("out")); return true; } catch { return false; } };
  const one = await open("slug=test-night", "one");
  ok(verify(at("one/manifest.json")), "openssl accepts the signature over the manifest");
  writeFileSync(at("bad.json"), "{}");
  ok(!verify(at("bad.json")), "control: openssl refuses the signature over another manifest");

  ok(one.generic && !one.eventTicket && !one.barcodes && !one.barcode, "a saved plan never poses as a ticket: generic style, no barcode");
  ok(/not a ticket/i.test(one.generic.backFields[0].label), "the back says first that it is not a ticket");
  ok(one.relevantDate && one.generic.secondaryFields.some((f) => f.value === "7:00 PM"), "a dated night carries its start and time");
  const again = await open("slug=test-night", "two");
  ok(again.serialNumber === one.serialNumber, "saving twice keeps one pass");
  const run = await open("slug=long-run", "run");
  ok(!run.relevantDate && !run.locations && run.generic.secondaryFields[0].label === "RUNS" && run.generic.secondaryFields.length === 1, "a long run shows its dates and never a guessed night");
  ok(!/[\u2013\u2014]/.test(JSON.stringify(run.generic)), "no dashes in what a person reads");

  ok(walletPassPath("https://www.gowayfind.com/florida-events/a-b?utm=1") === "/api/wallet/event?slug=a-b", "curated event page");
  ok(walletPassPath("/events/tampa/jay-leno--tm_1") === "/api/wallet/event?page=%2Fevents%2Ftampa%2Fjay-leno--tm_1", "provider event page");
  for (const bad of ["https://evil.com/florida-events/a", "/p/abc", "", null, "/events/tampa"]) ok(walletPassPath(bad) === null, "no pass for " + bad);
  let got = null;
  let sheet;
  const wallet = { add: async (a) => { got = a.pass; sheet = a.sheet; return { status: "added" }; } };
  const reply = (status, type) => async () => new Response(Buffer.from([1, 2, 255]), { status, headers: { "content-type": type } });
  ok(await addSavedEventToWallet("/florida-events/a", { wallet, fetchImpl: reply(200, "application/vnd.apple.pkpass") }) === "added" && got === "AQL/", "the app gets the exact bytes");
  ok(sheet === false, "a save uses the one time permission");
  await addSavedEventToWallet("/florida-events/a", { wallet, sheet: true, fetchImpl: reply(200, "application/vnd.apple.pkpass") });
  ok(sheet === true, "a tap on Add to Wallet opens Apple's sheet");
  got = null;
  got = null;
  ok(await addSavedEventToWallet("/florida-events/a", { wallet, fetchImpl: reply(501, "application/json") }) === "skipped" && got === null, "nothing reaches the app when the server cannot sign");
  ok(await addSavedEventToWallet("/florida-events/a") === "skipped", "a no-op outside the iPhone app");
} finally { rmSync(dir, { recursive: true, force: true }); }
console.log(`test-wallet-pass: OK (${n} checks, signature verified by openssl)`);
