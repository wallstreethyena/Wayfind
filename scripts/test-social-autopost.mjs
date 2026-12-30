#!/usr/bin/env node
// scripts/test-social-autopost.mjs: proves the social posting agent is switched off and that
// every rule in lib/socialAutopost.js can really say no. Never touches the network.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_SETTINGS, LIVE_UNLOCKED, ACCOUNTS, quota, evaluate, buildMetricoolPost, confirmLive, nextStep, captionFingerprint } from "../lib/socialAutopost.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
globalThis.fetch = () => { throw new Error("network call attempted"); };
const NETS = Object.keys(ACCOUNTS);
const now = "2027-01-05T09:00:00-05:00";
const rights = { networks: NETS, commercial_ok: true, basis: "owner made", proof: "https://example.org/rights" };
const make = () => ({
  id: "story-test-1", category: "florida_story_reel", state: "Florida", subject: "test-lighthouse", title: "The lighthouse keeper",
  publish_at: "2027-01-05T19:00:00-05:00", expires_at: null, ai_voice: true, ai_label: true, voice_checked_at: "2027-01-05T08:00:00-05:00",
  script: "A keeper lived here for forty years.", cover_url: "https://example.org/cover.jpg",
  assets: Object.fromEntries(NETS.map((n, i) => [n, { url: `https://example.org/${n}.mp4`, sha256: String(i + 1).repeat(64), width: 1080, height: 1920, seconds: 55, bytes: 19e6, verified_live_url: true }])),
  captions: Object.fromEntries(NETS.map((n) => [n, `The keeper stayed for forty years.\n\nWould you?\n\n#GoWayFindit #${n}`])),
  facts: [{ claim: "Forty years", source_url: "https://example.org/history", verdict: "confirmed", checked_at: "2027-01-05T08:00:00-05:00" }],
  media_rights: [{ asset: "clip 1", ...rights }], voice_rights: rights, music: { track: "Original", source: "made in house", ...rights }, collaborators: [],
});
const ON = { ...DEFAULT_SETTINGS, mode: "draft", accounts: { instagram: "draft", facebook: "draft", tiktok: "draft" } };
const brand = { instagramData: "gowayfind.app", facebookData: "478918782165084", tiktokData: "wayfind.app" };
const ctx = (over = {}) => ({ now, settings: ON, brand, history: [], ...over });
let n = 0;
const test = (name, fn) => { fn(); n++; if (process.argv.includes("--list")) console.log("ok  " + name); };
const refuses = (name, reason, change = () => {}, over = {}, net = "instagram") => test(name, () => {
  const item = make(); change(item);
  const r = evaluate(item, net, ctx(over));
  assert.equal(r.ok, false, name); assert.ok(r.reasons.includes(reason), `${name}: wanted ${reason}, got ${r.reasons}`);
  assert.throws(() => buildMetricoolPost(item, net, ctx(over)), /refused/);
});

// Switched off as shipped
test("shipped settings are off everywhere", () => {
  assert.equal(DEFAULT_SETTINGS.mode, "off");
  assert.deepEqual([...new Set(Object.values(DEFAULT_SETTINGS.accounts))], ["off"]);
  for (const net of NETS) {
    const r = evaluate(make(), net, ctx({ settings: undefined }));
    assert.deepEqual(r.reasons.filter((x) => /off$/.test(x)), ["agent_off", "account_off"]);
    assert.throws(() => buildMetricoolPost(make(), net, ctx({ settings: DEFAULT_SETTINGS })), /agent_off/);
  }
});
test("nothing schedules it and it holds no key", () => {
  assert.ok(!/social-?autopost/i.test(readFileSync(path.join(ROOT, "vercel.json"), "utf8")), "a cron mentions the posting agent");
  const lib = readFileSync(path.join(ROOT, "lib/socialAutopost.js"), "utf8").replace(/^\s*(?:\/\/|\*|\/\*).*$/gm, "");
  const code = lib.replace('import { siteHourFloat } from "./nowContext.js";', ""); // the repo's one clock, the only import allowed
  assert.notEqual(code, lib, "the hour must come from lib/nowContext.js");
  assert.ok(!/fetch\s*\(|process\.env|import[\s(]/.test(code), "the rules file must stay pure");
});

// A clean item passes, with the right request for each account
test("a clean item passes on all three accounts", () => {
  for (const net of NETS) {
    assert.deepEqual(evaluate(make(), net, ctx()), { ok: true, reasons: [] });
    const p = buildMetricoolPost(make(), net, ctx());
    assert.deepEqual(p.info.providers, [{ network: net }]); assert.equal(p.info.draft, true); assert.equal(p.info.autoPublish, false); assert.equal(p.blogId, "6668336");
    assert.ok(p.info.media[0].includes(net));
  }
  assert.equal(buildMetricoolPost(make(), "instagram", ctx()).info.instagramData.isAiGenerated, true);
  assert.equal(buildMetricoolPost(make(), "tiktok", ctx()).info.tiktokData.isAigc, true);
  assert.ok(buildMetricoolPost(make(), "tiktok", ctx()).info.tiktokData.title);
});
test("live posting is locked in code, whatever the settings say", () => {
  assert.equal(LIVE_UNLOCKED, false);
  const live = { instagram: "live", facebook: "live", tiktok: "live" };
  for (const net of NETS) for (const settings of [{ ...ON, mode: "live", accounts: live }, { ...ON, mode: "live" }, { ...ON, accounts: live }]) {
    assert.ok(evaluate(make(), net, ctx({ settings })).reasons.includes("live_posting_locked"));
    assert.throws(() => buildMetricoolPost(make(), net, ctx({ settings })), /live_posting_locked/);
  }
});

// Switches and accounts
refuses("one account paused", "account_off", undefined, { settings: { ...ON, accounts: { ...ON.accounts, instagram: "off" } } });
refuses("item on hold", "item_on_hold", (i) => { i.hold = true; });
refuses("different Instagram connected", "connected_account_mismatch", undefined, { brand: { ...brand, instagramData: "someoneelse" } });
refuses("accounts could not be read", "connected_account_mismatch", undefined, { brand: null });
refuses("YouTube is not in scope", "account_not_in_scope", undefined, {}, "youtube");
refuses("ads are not in scope", "category_not_in_scope", (i) => { i.category = "ad"; });
refuses("outside Florida", "not_florida", (i) => { i.state = "Georgia"; });
// Files and caption
refuses("video missing", "video_missing", (i) => { delete i.assets.instagram; });
refuses("wrong shape", "video_not_1080x1920", (i) => { i.assets.instagram.height = 1350; });
refuses("no cover", "cover_missing", (i) => { i.cover_url = ""; });
refuses("voice never checked", "voice_not_transcribed", (i) => { i.voice_checked_at = null; });
refuses("caption missing", "caption_missing", (i) => { i.captions.instagram = " "; });
refuses("dash in caption", "caption_has_dash", (i) => { i.captions.instagram += " a \u2014 b"; });
refuses("email in caption", "caption_has_private_data", (i) => { i.captions.instagram += " me@mail.com"; });
refuses("internal notes in caption", "caption_has_internal_notes", (i) => { i.captions.instagram += "\nWHO TO TAG"; });
refuses("AI voice without the label", "ai_label_missing", (i) => { i.ai_label = false; });
refuses("collaborator nobody approved", "collaborator_not_approved", (i) => { i.collaborators = [{ username: "x" }]; });
// Time
refuses("publish time in the past", "publish_time_passed", (i) => { i.publish_at = "2027-01-04T19:00:00-05:00"; });
refuses("3 in the morning", "outside_posting_hours", (i) => { i.publish_at = "2027-01-06T03:00:00-05:00"; });
refuses("event already over", "content_expired", (i) => { i.expires_at = "2027-01-05T12:00:00-05:00"; });
refuses("says this Thursday with no end date", "dated_content_without_expiry", (i) => { i.captions.instagram = "This Thursday at midnight. #GoWayFindit"; });
refuses("event Reel with no end date", "dated_content_without_expiry", (i) => { i.category = "florida_event_reel"; });
// Facts
refuses("no facts recorded", "facts_missing", (i) => { i.facts = []; });
refuses("fact not confirmed", "fact_not_confirmed", (i) => { i.facts[0].verdict = "unclear"; });
refuses("fact check too old", "fact_check_stale", (i) => { i.facts[0].checked_at = "2027-01-01T08:00:00-05:00"; });
// Rights
refuses("clip with no rights record", "media_rights_not_cleared", (i) => { i.media_rights = []; });
refuses("clip cleared for editorial use only", "media_rights_not_cleared", (i) => { i.media_rights[0].commercial_ok = false; });
refuses("song cleared for TikTok only", "music_not_cleared_for_network", (i) => { i.music.networks = ["tiktok"]; });
refuses("no music record at all", "music_record_missing", (i) => { delete i.music; });
refuses("voice without rights", "voice_rights_not_cleared", (i) => { delete i.voice_rights; });
test("song cleared for TikTok only still posts on TikTok", () => { const i = make(); i.music.networks = ["tiktok"]; assert.equal(evaluate(i, "tiktok", ctx()).ok, true); });
// Duplicates
const old = (o) => ({ network: "instagram", at: "2026-12-20T19:00:00-05:00", status: "live", ...o });
refuses("same item twice", "already_posted_or_queued", undefined, { history: [old({ key: "story-test-1:instagram" })] });
refuses("same video under a new name", "same_video_already_used", undefined, { history: [old({ assetSha: "1".repeat(64) })] });
refuses("same caption, new emoji and tags", "same_caption_already_used", undefined, { history: [old({ caption: "The keeper stayed for FORTY years! \u{1F468} Would you? #Florida" })] });
refuses("same place again too soon", "subject_posted_recently", undefined, { history: [old({ subject: "test-lighthouse" })] });
refuses("another post one hour away, made by hand", "too_close_to_another_post", undefined, { history: [old({ at: "2027-01-05T18:00:00-05:00" })] });
refuses("history could not be read", "history_unavailable", undefined, { history: null });
refuses("an earlier try has no known result", "earlier_attempt_unresolved", undefined, { history: [old({ key: "story-test-1:instagram", status: "unknown" })] });
test("posting on Instagram does not block Facebook", () => assert.equal(evaluate(make(), "facebook", ctx({ history: [old({ key: "story-test-1:instagram", status: "live", agent: true, at: now })] })).ok, true));
// Limits
refuses("second agent item in a week", "weekly_cap", undefined, { history: [old({ key: "other:instagram", agent: true, at: "2027-01-03T12:00:00-05:00" })] });
refuses("monthly limit protects the blog posts", "monthly_limit_reached", undefined, { history: Array.from({ length: 4 }, (_, k) => old({ network: "facebook", at: `2027-01-0${k + 1}T09:00:00-05:00` })) });
test("an item fits on all three accounts or is held on all three", () => {
  // Real December 2026 numbers on the 26th: 14 blog posts and 3 Reel posts published, 1 failed.
  const at = (d) => `2027-01-${String(d).padStart(2, "0")}T09:00:00-05:00`;
  const month = [...Array.from({ length: 14 }, (_, k) => old({ network: "facebook", blogJob: true, at: at(k + 10) })), ...NETS.map((network) => old({ network, at: at(26) })), old({ network: "facebook", status: "failed", at: at(1) })];
  assert.deepEqual(quota(make(), month, Date.parse(at(27))), { used: 17, needed: 3, reserved: 2, cap: 20, fits: false });
  for (const net of NETS) assert.ok(evaluate(make(), net, ctx({ history: month })).reasons.includes("monthly_limit_reached"));
  assert.equal(quota(make(), [], Date.parse(at(5))).fits, true);
  // Its own first post must not push the other two out.
  assert.equal(evaluate(make(), "tiktok", ctx({ history: [old({ key: "story-test-1:instagram", agent: true, at: "2027-01-05T19:00:00-05:00", status: "queued" })] })).ok, true);
});
refuses("two failures in a row pause the account", "paused_after_repeated_failures", undefined, { history: [1, 2].map((k) => old({ agent: true, status: "failed", at: `2027-01-0${k}T12:00:00-05:00` })) });
// Live means a platform link on our own account
test("only a platform link counts as live", () => {
  assert.equal(confirmLive("instagram", { status: "PUBLISHED", publicUrl: "https://www.instagram.com/reel/DhZTi6quv4Z/" }).status, "live");
  assert.equal(confirmLive("tiktok", { status: "PUBLISHED", publicUrl: "https://www.tiktok.com/@wayfind.app/video/7455555555555555555" }).status, "live");
  assert.equal(confirmLive("tiktok", { status: "PUBLISHED", publicUrl: "https://www.tiktok.com/@other/video/7455555555555555555" }).status, "unknown");
  assert.equal(confirmLive("facebook", { status: "PUBLISHED", publicUrl: "https://www.facebook.com/reel/1234567890" }).status, "live");
  assert.equal(confirmLive("instagram", { status: "PUBLISHED" }).status, "unknown");
  assert.equal(confirmLive("instagram", { status: "PENDING", publicUrl: "https://www.instagram.com/reel/DhZTi6quv4Z/" }).status, "submitted");
  assert.equal(confirmLive("facebook", { status: "ERROR", detailedStatus: "limit" }).status, "failed");
});
// Errors
test("errors never cause a blind second post", () => {
  assert.equal(nextStep({ outcome: "timeout", foundInScheduler: null }).action, "hold");
  assert.equal(nextStep({ outcome: "timeout", foundInScheduler: true }).action, "adopt");
  assert.equal(nextStep({ outcome: "timeout", attempts: 1, foundInScheduler: false }).action, "retry");
  assert.equal(nextStep({ outcome: "timeout", attempts: 2, foundInScheduler: false }).action, "hold");
  assert.equal(nextStep({ outcome: "rejected", foundInScheduler: false, errorText: "You have reached your Metricool account limit." }).action, "pause_network");
  assert.equal(nextStep({ outcome: "rejected", foundInScheduler: false, errorText: "Reconnect your account" }).action, "pause_network");
});
test("a full draft run with a scheduler that times out never doubles a post", () => {
  // Fake scheduler: Instagram answers, Facebook saves the draft but never answers, TikTok loses the first call.
  const saved = [], history = []; let calls = 0;
  const send = (p) => {
    const net = p.info.providers[0].network; calls++;
    assert.equal(p.info.draft, true); assert.equal(p.info.autoPublish, false);
    if (net === "tiktok" && !p.retry) return "timeout";
    saved.push(p.key); return net === "facebook" ? "timeout" : "ok";
  };
  const run = () => {
    for (const net of NETS) {
      if (!evaluate(make(), net, ctx({ history })).ok) continue;
      const p = buildMetricoolPost(make(), net, ctx({ history }));
      let outcome = send(p), attempts = 1;
      while (outcome !== "ok") {
        const step = nextStep({ outcome, attempts, foundInScheduler: saved.includes(p.key) });
        if (step.action !== "retry") { assert.equal(step.action, "adopt"); break; }
        attempts++; outcome = send({ ...p, retry: true });
      }
      history.push({ network: net, key: p.key, at: p.date, status: "queued", agent: true });
    }
  };
  run(); run(); run();
  assert.deepEqual(saved.sort(), NETS.map((x) => `story-test-1:${x}`).sort()); assert.equal(calls, 4);
});
test("caption fingerprint ignores emoji and tags", () => assert.equal(captionFingerprint("Hi  there! \u{1F460} #A"), captionFingerprint("hi there #b")));
console.log(`test-social-autopost: OK, ${n} checks passed, agent is OFF`);
