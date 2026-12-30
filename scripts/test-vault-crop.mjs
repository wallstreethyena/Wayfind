#!/usr/bin/env node
// Guard for lib/vaultCrop.js + app/api/vault-crop/route.js + the weekly email's
// use of them (lib/newsletterServer.js placeEmailPhoto), 2026-12-30.
//
// The email's square and wide crops used Supabase's /render/image endpoint,
// billed per distinct origin photo (Pro includes 100, then $5 per 1,000). That
// put the org over its Pro quota. They now come from Wayfind's own sharp crop
// route. This guard proves, by CALL:
//   A. the pure helpers accept only vault paths and the two crop sizes, map a
//      served /_next/image, object or legacy render URL to the same vault path,
//      and refuse other hosts, other buckets, SVGs and path tricks;
//   B. the REAL route, with fetch stubbed to serve a generated JPEG, returns an
//      exact 152x152 and 1120x560 JPEG with a year-long public cache, never
//      fetches anything but the vault object, and refuses bad input without a fetch;
//   C. placeEmailPhoto builds both crops on Wayfind's origin and never a
//      Supabase render URL;
//   D. red-proof: a mutant route that skips validation is caught.
import { readFileSync, writeFileSync, mkdtempSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

let n = 0;
let failures = 0;
function ok(cond, msg) {
  n++;
  if (!cond) { failures++; console.error("FAIL: " + msg); }
}

const VC = await import("../lib/vaultCrop.js");
const SB = "https://abc.supabase.co";
const PATH = "ChIJvaultcrop01/abc123.jpg";
const objectUrl = `${SB}/storage/v1/object/public/place-photos/${PATH}`;

// ── A. pure helpers ─────────────────────────────────────────────────────
ok(VC.vaultPathFromServedUrl(objectUrl) === PATH, "A: an object URL maps to its vault path");
ok(VC.vaultPathFromServedUrl(`${SB}/storage/v1/render/image/public/place-photos/${PATH}?width=640&resize=contain`) === PATH, "A: a legacy render URL maps to the same vault path");
ok(VC.vaultPathFromServedUrl(`https://www.gowayfind.com/_next/image?url=${encodeURIComponent(objectUrl)}&w=640&q=75`) === PATH, "A: Wayfind's /_next/image wrapper maps to the same vault path");
for (const bad of [
  "https://evil.example/storage/v1/object/public/place-photos/" + PATH,
  `${SB}/storage/v1/object/public/google-place-photos/${PATH}`,
  `${SB}/storage/v1/object/public/place-photos/ChIJvaultcrop01/abc.svg`,
  `${SB}/storage/v1/object/public/place-photos/..%2F..%2Fsecret.jpg`,
  "https://www.gowayfind.com/_next/image?url=" + encodeURIComponent("https://evil.example/x.jpg") + "&w=640",
  "", null,
]) ok(VC.vaultPathFromServedUrl(bad) === "", "A: refused " + JSON.stringify(bad));
ok(VC.vaultCropUrl(PATH, "152x152", "https://www.gowayfind.com") === "https://www.gowayfind.com/api/vault-crop?p=ChIJvaultcrop01%2Fabc123.jpg&s=152x152", "A: the square crop URL is on Wayfind's origin");
ok(VC.vaultCropUrl(PATH, "1120x560", "https://www.gowayfind.com/some/page") === "https://www.gowayfind.com/api/vault-crop?p=ChIJvaultcrop01%2Fabc123.jpg&s=1120x560", "A: the wide crop URL keeps only the site origin");
ok(VC.vaultCropUrl(PATH, "640x640", "https://www.gowayfind.com") === "", "A: an unlisted size has no URL");
ok(VC.vaultCropUrl(PATH, "152x152", "http://www.gowayfind.com") === "", "A: a non-https site origin has no URL");
ok(Object.keys(VC.VAULT_CROP_SIZES).join(",") === "152x152,1120x560", "A: exactly the two email sizes exist");

// ── B. the real route ───────────────────────────────────────────────────
let sharp;
try { sharp = (await import("sharp")).default; } catch (e) {
  console.error("test-vault-crop: FAIL — sharp is not installed, so the route could not be exercised (" + e.message + ")");
  process.exit(1);
}
const jpeg = await sharp({ create: { width: 1600, height: 1000, channels: 3, background: { r: 30, g: 120, b: 200 } } }).jpeg().toBuffer();
const savedFetch = globalThis.fetch;
const savedEnv = { SUPABASE_URL: process.env.SUPABASE_URL, NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL };
process.env.SUPABASE_URL = SB;
const fetched = [];
globalThis.fetch = async (url) => {
  fetched.push(String(url));
  return new Response(jpeg, { status: 200, headers: { "content-type": "image/jpeg", "content-length": String(jpeg.length) } });
};
const routeUrl = new URL("../app/api/vault-crop/route.js", import.meta.url);
try {
  const { GET } = await import(routeUrl.href);
  for (const [size, w, h] of [["152x152", 152, 152], ["1120x560", 1120, 560]]) {
    fetched.length = 0;
    const res = await GET(new Request(`https://www.gowayfind.com/api/vault-crop?p=${encodeURIComponent(PATH)}&s=${size}`));
    const body = Buffer.from(await res.arrayBuffer());
    const meta = res.status === 200 ? await sharp(body).metadata() : {};
    ok(res.status === 200 && meta.format === "jpeg" && meta.width === w && meta.height === h, `B: ${size} returns an exact ${w}x${h} JPEG (got ${res.status} ${meta.format} ${meta.width}x${meta.height})`);
    ok(/s-maxage=31536000/.test(res.headers.get("cache-control") || "") && /public/.test(res.headers.get("cache-control") || ""), `B: ${size} is cached publicly for a year`);
    ok(fetched.length === 1 && fetched[0] === objectUrl, `B: ${size} fetched only the vault object (${fetched.join(" ")})`);
    ok(!fetched.some((u) => u.includes("/render/")), `B: ${size} never asked Supabase's billed resizer`);
  }
  for (const q of ["p=ChIJvaultcrop01%2Fabc123.jpg&s=999x999", "p=..%2Fetc%2Fpasswd&s=152x152", "s=152x152", "p=https%3A%2F%2Fevil.example%2Fa.jpg&s=152x152"]) {
    fetched.length = 0;
    const res = await GET(new Request("https://www.gowayfind.com/api/vault-crop?" + q));
    ok(res.status === 400 && fetched.length === 0 && /no-store/.test(res.headers.get("cache-control") || ""), `B: bad request "${q}" is refused before any fetch (status ${res.status}, fetches ${fetched.length})`);
  }
  globalThis.fetch = async (url) => { fetched.push(String(url)); return new Response("<svg/>", { status: 200, headers: { "content-type": "image/svg+xml" } }); };
  const svg = await GET(new Request(`https://www.gowayfind.com/api/vault-crop?p=${encodeURIComponent(PATH)}&s=152x152`));
  ok(svg.status === 415, "B: a non-raster source is refused, never cached as a photo");

  // ── D. red-proof: drop the request validation and the bad path gets fetched ──
  const src = readFileSync(fileURLToPath(routeUrl), "utf8");
  const mutated = src.replace("if (!parsed.ok) return miss(400, parsed.reason);", "if (!parsed.ok) parsed.path = String(new URL(req.url).searchParams.get(\"p\")), parsed.spec = { width: 10, height: 10, quality: 50 };");
  ok(mutated !== src, "D: the validation line exists in the route");
  const tmp = join(mkdtempSync(join(tmpdir(), "wf-vault-crop-mut-")), "route.mjs");
  writeFileSync(tmp, mutated.replace(/from "\.\.\/\.\.\/\.\.\/lib\//g, `from "${pathToFileURL(fileURLToPath(new URL("../lib/", import.meta.url))).href}`).replace(/from "sharp"/, `from ${JSON.stringify(import.meta.resolve("sharp"))}`));
  let M;
  try { M = await import(pathToFileURL(tmp).href + "?t=" + Date.now()); } finally { try { unlinkSync(tmp); } catch { /* cleanup */ } }
  globalThis.fetch = async (url) => { fetched.push(String(url)); return new Response(jpeg, { status: 200, headers: { "content-type": "image/jpeg" } }); };
  fetched.length = 0;
  await M.GET(new Request("https://www.gowayfind.com/api/vault-crop?p=..%2Fsecret&s=152x152"));
  ok(fetched.length === 1, "D red-proof: without validation the route fetches a path outside the vault, so section B is load-bearing");
} finally {
  globalThis.fetch = savedFetch;
  for (const [k, v] of Object.entries(savedEnv)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
}

// ── C. the email uses the route ─────────────────────────────────────────
const ES = await import("../lib/newsletterServer.js");
const served = `https://www.gowayfind.com/_next/image?url=${encodeURIComponent(objectUrl)}&w=640&q=75`;
const photo = await ES.placeEmailPhoto("ChIJvaultcrop01", { findPhoto: async () => ({ url: served, license: "cc-by-sa-4.0", attributionText: "Jane Doe", attributionUrl: "https://x" }) });
ok(photo && /\/api\/vault-crop\?p=ChIJvaultcrop01%2Fabc123\.jpg&s=152x152$/.test(photo.src) && /&s=1120x560$/.test(photo.wide), "C: the email photo uses Wayfind's square and wide crops: " + JSON.stringify(photo));
ok(photo && !/supabase\.co|render\/image/.test(photo.src + photo.wide), "C: no email crop points at Supabase");

if (failures) {
  console.error(`test-vault-crop: ${failures} FAILURE(S) of ${n}`);
  process.exit(1);
}
console.log(`test-vault-crop: OK — ${n} assertions (pure path/size helpers with refusal controls, the real sharp route with exact output sizes, year-long cache, vault-only fetch and pre-fetch refusals, the email wired to it, 1 red-proof)`);
