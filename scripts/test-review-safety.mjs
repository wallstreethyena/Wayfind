#!/usr/bin/env node
// scripts/test-review-safety.mjs — locks Community takes safety (App Store
// guideline 1.2): a filter before a post goes public, Report that hides a post
// for everyone and reaches the team inbox, Block that hides a member's posts,
// and published contact details. Calls the real functions with fake network.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { postReview, reportReview, validateReview, REPORT_REASONS, REVIEW_CONTACT_EMAIL } from "../lib/reviewSafety.js";
import { visiblePosts, blockMember, blockedMembers, markReported, reportedPosts } from "../lib/reviewBlocks.js";

const cfg = { url: "https://fixture.supabase.co", service: "service-fixture-key-0000000000", anon: "anon-fixture-key-000000000000" };
const UID = "11111111-2222-4333-8444-555555555555";
const OTHER = "99999999-8888-4777-8666-555555555555";
const POST_ID = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const member = async () => ({ id: UID });
const grant = async () => true;

function fakeFetch(routes = {}) {
  const calls = [];
  const f = async (url, init = {}) => {
    calls.push({ url, init });
    for (const [k, v] of Object.entries(routes)) if (url.includes(k)) return typeof v === "function" ? v(url, init) : v;
    return { ok: true, status: 200, json: async () => [] };
  };
  f.calls = calls;
  return f;
}
const jsonRes = (status, body) => ({ ok: status < 300, status, json: async () => body });
let n = 0;

// ── validation ────────────────────────────────────────────────────────────
assert.equal(validateReview({ place_id: "p1", body: "" }, UID).ok, false, "an empty post is refused");
assert.equal(validateReview({ place_id: "p1", body: "x".repeat(4001) }, UID).error, "too_long");
assert.equal(validateReview({ place_id: "p1", body: "ok", photos: [OTHER + "/a.jpg"] }, UID).error, "bad_photo", "another member's photo cannot be attached");
assert.equal(validateReview({ place_id: "p1", body: "ok", photos: [UID + "/../x.jpg"] }, UID).error, "bad_photo");
assert.equal(validateReview({ place_id: "bad id with spaces", body: "ok" }, UID).error, "bad_place");
assert.equal(validateReview({ place_id: "p1", body: "ok", type: "Ad" }, UID).row.type, "Tip", "unknown types fall back to Tip");
n += 6;

// ── post: filter decides, nothing is saved unless it is checked and clean ──
{
  const f = fakeFetch({ "/rest/v1/comments": jsonRes(201, [{ id: POST_ID, place_id: "p1", user_id: UID, author: "gabe", type: "Tip", body: "Great coffee", photos: [UID + "/p1.jpg"] }]) });
  let seen = null;
  const r = await postReview({ cfg, token: "t".repeat(30), body: { place_id: "p1", body: "Great coffee", photos: [UID + "/p1.jpg"], author: "gabe" },
    deps: { fetchImpl: f, verifiedMember: member, takeUserGrant: grant, moderateContent: async (x) => { seen = x; return { ok: true, flagged: false }; } } });
  assert.equal(r.status, 200); assert.equal(r.body.post.id, POST_ID);
  assert.equal(seen.text, "Great coffee", "the text is checked");
  assert.equal(seen.imageUrls[0], cfg.url + "/storage/v1/object/public/comment-photos/" + UID + "/p1.jpg", "the photo is checked by its public URL");
  const saved = JSON.parse(f.calls[0].init.body);
  assert.equal(saved.user_id, UID, "the server sets the author from the verified session");
  assert.equal("hidden_at" in saved, false, "an edit never un-hides a post the team hid");
  assert.match(f.calls[0].init.headers.Authorization, /service-fixture/, "saved with the service role");
  n += 6;
}
for (const [mod, status] of [[{ ok: true, flagged: true }, 422], [{ ok: false, reason: "down" }, 503]]) {
  const f = fakeFetch();
  const r = await postReview({ cfg, token: "t".repeat(30), body: { place_id: "p1", body: "bad words" }, deps: { fetchImpl: f, verifiedMember: member, takeUserGrant: grant, moderateContent: async () => mod } });
  assert.equal(r.status, status);
  assert.equal(f.calls.length, 0, "a flagged or unchecked post is never saved");
  n += 2;
}
{
  const r = await postReview({ cfg, token: null, body: { place_id: "p1", body: "hi" }, deps: { verifiedMember: async () => null } });
  assert.equal(r.status, 401, "signed out cannot post"); n++;
  const r2 = await postReview({ cfg, token: "t".repeat(30), body: { place_id: "p1", body: "hi" }, deps: { fetchImpl: fakeFetch(), verifiedMember: member, takeUserGrant: async () => false, moderateContent: async () => ({ ok: true, flagged: false }) } });
  assert.equal(r2.status, 429, "daily post cap"); n++;
}

// ── report: hides for everyone, stores in the team inbox, emails ──────────
{
  const notified = [];
  const f = fakeFetch({
    "select=id": jsonRes(200, [{ id: POST_ID, place_id: "p1", place_name: "Known Cafe", user_id: OTHER, author: "troll", body: "nasty" }]),
    "comments?id=eq.": jsonRes(204, null),
    "wf_feedback": jsonRes(201, null),
  });
  const r = await reportReview({ cfg, body: { comment_id: POST_ID, reason: "offensive" }, deps: { fetchImpl: f, notify: (row) => notified.push(row) } });
  assert.equal(r.status, 200); assert.equal(r.body.hidden, true); assert.equal(r.body.stored, true);
  const patch = f.calls.find((c) => c.init.method === "PATCH");
  assert.ok(patch && JSON.parse(patch.init.body).hidden_at, "the post is hidden");
  const fb = JSON.parse(f.calls.find((c) => c.url.endsWith("/rest/v1/wf_feedback")).init.body);
  assert.match(fb.message, /^Content report: Offensive or hateful/); assert.match(fb.message, new RegExp(POST_ID));
  assert.equal(notified.length, 1, "the team is emailed");
  n += 6;
}
{
  const r = await reportReview({ cfg, body: { comment_id: "not-a-uuid" }, deps: { fetchImpl: fakeFetch() } });
  assert.equal(r.status, 400); n++;
  const r2 = await reportReview({ cfg, body: { comment_id: POST_ID }, deps: { fetchImpl: fakeFetch({ "select=id": jsonRes(200, []) }) } });
  assert.equal(r2.status, 404, "an unknown post is not reported"); n++;
}
assert.equal(Object.keys(REPORT_REASONS).length, 4); assert.match(REVIEW_CONTACT_EMAIL, /@gowayfind\.com$/); n += 2;

// ── block and report on this device ───────────────────────────────────────
{
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const me = { id: UID, user_metadata: {} };
  let updated = null;
  await blockMember(OTHER, { user: me, supabase: { auth: { updateUser: async (x) => { updated = x; } } } });
  assert.deepEqual(blockedMembers(me), [OTHER]); assert.deepEqual(updated, { data: { wf_blocked_members: [OTHER] } }, "the Block list follows the account");
  await blockMember(UID, { user: me }); assert.deepEqual(blockedMembers(me), [OTHER], "you cannot block yourself");
  markReported(POST_ID); assert.deepEqual(reportedPosts(), [POST_ID]);
  const posts = [{ id: "a1", user_id: OTHER }, { id: POST_ID, user_id: "33333333-3333-4333-8333-333333333333" }, { id: "a3", user_id: UID }, { id: "a4", user_id: "44444444-4444-4444-8444-444444444444" }];
  const shown = visiblePosts(posts, { blocked: blockedMembers(me), reported: reportedPosts(), userId: UID }).map((p) => p.id);
  assert.deepEqual(shown, ["a3", "a4"], "blocked members and reported posts disappear; your own stays");
  n += 5;
}

// ── wiring: the page uses the filtered route and shows the tools ──────────
{
  // Drops comment lines only (a whole-file block-comment regex would eat code
  // after an "image/*" string), so the checks below read code, not prose.
  const strip = (s) => s.split("\n").filter((l) => !/^\s*(\/\/|\/\*|\*|\{\/\*)/.test(l)).join("\n");
  const detail = strip(readFileSync(new URL("../app/components/sheets/Detail.js", import.meta.url), "utf8"));
  assert.ok(!/from\(\s*["']comments["']\s*\)\s*\.\s*(upsert|insert|update)\s*\(/.test(detail), "the page never writes posts straight to the database");
  assert.ok(detail.includes('fetch("/api/reviews/post"'), "posting goes through the filter route");
  assert.ok(detail.includes('fetch("/api/reviews/report"'), "Report is wired");
  assert.ok(/visiblePosts\(placePosts/.test(detail), "the list hides blocked members and reported posts");
  assert.ok(/>Report<\/button>/.test(detail) && />Block<\/button>/.test(detail), "Report and Block buttons render");
  assert.ok(detail.includes("REVIEW_CONTACT_EMAIL"), "contact details are shown");
  const mw = readFileSync(new URL("../middleware.js", import.meta.url), "utf8");
  assert.ok(mw.includes('"/api/reviews/post"') && mw.includes('"/api/reviews/report"'), "both routes get same-origin + rate limits");
  const mig = readFileSync(new URL("../supabase/migrations/20261216230000_comments_review_safety.sql", import.meta.url), "utf8");
  assert.ok(/drop policy if exists comments_insert_own/.test(mig) && /drop policy if exists comments_update_own/.test(mig), "browsers lose direct write access");
  assert.ok(/hidden_at is null or/.test(mig), "hidden posts are not public");
  n += 9;
}

console.log(`test-review-safety: ${n} checks OK (filter before save, report hides + emails, block + report on device, page wiring)`);
