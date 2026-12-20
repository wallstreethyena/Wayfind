// lib/reviewSafety.js — server side of Community takes safety (App Store
// guideline 1.2, owner go-ahead 2026-12-16 on the readiness check).
//
// Apple requires, for any app that shows what members post:
//   1. a filter before a post goes public          -> postReview (OpenAI moderation, text + photos)
//   2. a way to report a post, with a quick answer -> reportReview (hides it at once, emails the team)
//   3. a way to block a member                      -> lib/reviewBlocks.js (client)
//   4. published contact details                    -> REVIEW_CONTACT_EMAIL, shown under the posts
//
// Posts used to be written straight from the browser into public.comments with
// the member's own session, so no server could check them. Writes now go through
// /api/reviews/post (session verified here, then the service role writes), and
// supabase/migrations/20261216230000_comments_review_safety.sql removes the
// browser's insert/update policies so the filter cannot be skipped.
//
// Every function takes injectable deps so scripts/test-review-safety.mjs runs
// with no network.

import { moderateContent, takeUserGrant } from "./aiEngine.js";
import { verifiedMember } from "./tripLogServer.js";
import { REVIEW_CONTACT_EMAIL, REPORT_REASONS } from "./reviewSafetyCopy.js";

export const REVIEW_MAX_CHARS = 4000;
export const REVIEW_MAX_PHOTOS = 4;
export const REVIEW_PHOTO_BUCKET = "comment-photos";
export const REVIEW_TYPES = Object.freeze(["Tip", "Best dish", "Warning", "Review"]);
export { REVIEW_CONTACT_EMAIL, REPORT_REASONS };

const UUID_RX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PLACE_ID_RX = /^[A-Za-z0-9_:.\-]{1,200}$/;

const svc = (cfg, extra = {}) => ({ apikey: cfg.service, Authorization: "Bearer " + cfg.service, ...extra });

/** Public URL of a stored review photo (the bucket is public, the same URL the page shows). */
export function reviewPhotoUrl(cfg, path) {
  return cfg.url + "/storage/v1/object/public/" + REVIEW_PHOTO_BUCKET + "/" + String(path).split("/").map(encodeURIComponent).join("/");
}

/**
 * Checks the shape of a post. Photo paths must sit in the member's own folder
 * (the storage policy only lets a member upload there), so nobody can attach
 * someone else's picture. Returns { ok, row } or { ok:false, error }.
 */
export function validateReview(body, userId) {
  const b = body && typeof body === "object" ? body : {};
  const placeId = String(b.place_id || "").trim();
  if (!PLACE_ID_RX.test(placeId)) return { ok: false, error: "bad_place" };
  const type = REVIEW_TYPES.includes(b.type) ? b.type : "Tip";
  const text = String(b.body == null ? "" : b.body).replace(/\u0000/g, "").trim();
  if (text.length > REVIEW_MAX_CHARS) return { ok: false, error: "too_long" };
  const raw = Array.isArray(b.photos) ? b.photos : [];
  if (raw.length > REVIEW_MAX_PHOTOS) return { ok: false, error: "too_many_photos" };
  const prefix = String(userId) + "/";
  const photos = [];
  for (const p of raw) {
    const s = String(p || "");
    if (!s.startsWith(prefix) || s.includes("..") || !/^[0-9a-f-]{36}\/[A-Za-z0-9_:.\-]{1,240}$/i.test(s)) return { ok: false, error: "bad_photo" };
    photos.push(s);
  }
  if (!text && !photos.length) return { ok: false, error: "empty" };
  const placeName = String(b.place_name || "").slice(0, 200);
  const author = String(b.author || "member").replace(/[^A-Za-z0-9._ '-]/g, "").trim().slice(0, 24) || "member";
  return { ok: true, row: { place_id: placeId, place_name: placeName, author, type, body: text, photos } };
}

/**
 * Saves a member's post after the filter. One post per member per place
 * (the existing user_id,place_id key), so an edit replaces the old one.
 * Never touches hidden_at: a post the team hid stays hidden after an edit.
 */
export async function postReview({ cfg, token, body, deps = {} }) {
  if (!cfg) return { status: 503, body: { ok: false, code: "unconfigured" } };
  const fetchImpl = deps.fetchImpl || fetch;
  const member = await (deps.verifiedMember || verifiedMember)(cfg, token, fetchImpl);
  if (!member) return { status: 401, body: { ok: false, code: "sign_in", error: "Sign in to post." } };
  const v = validateReview(body, member.id);
  if (!v.ok) return { status: 400, body: { ok: false, code: v.error, error: "That post could not be saved." } };
  if (!(await (deps.takeUserGrant || takeUserGrant)(member.id, "review_post"))) {
    return { status: 429, body: { ok: false, code: "rate_limited", error: "You have posted a lot today. Try again tomorrow." } };
  }
  const mod = await (deps.moderateContent || moderateContent)({ text: v.row.body, imageUrls: v.row.photos.map((p) => reviewPhotoUrl(cfg, p)) });
  if (!mod || !mod.ok) return { status: 503, body: { ok: false, code: "unchecked", error: "We couldn't check your post just now. Try again in a minute." } };
  if (mod.flagged) return { status: 422, body: { ok: false, code: "not_allowed", error: "This post can't go up because it breaks our community rules." } };
  const row = { ...v.row, user_id: member.id, updated_at: new Date().toISOString() };
  try {
    const r = await fetchImpl(cfg.url + "/rest/v1/comments?on_conflict=user_id,place_id", {
      method: "POST",
      headers: svc(cfg, { "content-type": "application/json", Prefer: "resolution=merge-duplicates,return=representation" }),
      body: JSON.stringify(row),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return { status: 502, body: { ok: false, code: "storage", error: "Couldn't save your post. Try again." } };
    const out = await r.json().catch(() => null);
    const saved = Array.isArray(out) ? out[0] : null;
    return { status: 200, body: { ok: true, post: saved ? { id: saved.id, place_id: saved.place_id, user_id: saved.user_id, author: saved.author, type: saved.type, body: saved.body, photos: saved.photos, created_at: saved.created_at } : null } };
  } catch {
    return { status: 502, body: { ok: false, code: "storage", error: "Couldn't save your post. Try again." } };
  }
}

/**
 * Reports a post. The post is hidden from everyone at once (hidden_at), the
 * report is stored in the team inbox (wf_feedback) and emailed, and the team
 * restores it if the report was wrong. Anyone can report, signed in or not.
 */
export async function reportReview({ cfg, body, ua = "", deps = {} }) {
  if (!cfg) return { status: 503, body: { ok: false, code: "unconfigured" } };
  const fetchImpl = deps.fetchImpl || fetch;
  const b = body && typeof body === "object" ? body : {};
  const id = String(b.comment_id || "");
  if (!UUID_RX.test(id)) return { status: 400, body: { ok: false, code: "bad_id" } };
  const reasonKey = Object.prototype.hasOwnProperty.call(REPORT_REASONS, b.reason) ? b.reason : "offensive";
  const reporter = UUID_RX.test(String(b.userId || "")) ? String(b.userId) : null;
  let post = null;
  try {
    const r = await fetchImpl(cfg.url + "/rest/v1/comments?select=id,place_id,place_name,user_id,author,body&id=eq." + id + "&limit=1", {
      headers: svc(cfg), cache: "no-store", signal: AbortSignal.timeout(6000),
    });
    if (r.ok) { const rows = await r.json(); post = Array.isArray(rows) ? rows[0] || null : null; }
  } catch {}
  if (!post) return { status: 404, body: { ok: false, code: "not_found" } };
  // Hide first: a report should take the post down for everyone right away.
  let hidden = false;
  try {
    const h = await fetchImpl(cfg.url + "/rest/v1/comments?id=eq." + id, {
      method: "PATCH",
      headers: svc(cfg, { "content-type": "application/json", Prefer: "return=minimal" }),
      body: JSON.stringify({ hidden_at: new Date().toISOString(), hidden_reason: "reported:" + reasonKey }),
      cache: "no-store", signal: AbortSignal.timeout(6000),
    });
    hidden = h.ok;
  } catch {}
  const excerpt = String(post.body || "").replace(/\s+/g, " ").slice(0, 300);
  const row = {
    message: "Content report: " + REPORT_REASONS[reasonKey] + ". Post by " + String(post.author || "member") + " on " + String(post.place_name || post.place_id) +
      ': "' + excerpt + '". Post id ' + id + (hidden ? ". Hidden from everyone until you review it." : ". Could not hide it automatically; hide it by hand."),
    sentiment: "down",
    path: "/report/review",
    place: String(post.place_name || post.place_id || "").slice(0, 200),
    user_id: reporter,
    ua: String(ua || "").slice(0, 300),
  };
  let stored = false;
  try {
    const s = await fetchImpl(cfg.url + "/rest/v1/wf_feedback", {
      method: "POST",
      headers: svc(cfg, { "content-type": "application/json", Prefer: "return=minimal" }),
      body: JSON.stringify(row),
      cache: "no-store", signal: AbortSignal.timeout(6000),
    });
    stored = s.ok;
  } catch {}
  if (!stored && !hidden) return { status: 503, body: { ok: false, code: "unavailable", error: "Couldn't send your report. Email " + REVIEW_CONTACT_EMAIL + "." } };
  if (deps.notify) { try { await deps.notify(row); } catch {} }
  return { status: 200, body: { ok: true, hidden, stored } };
}
