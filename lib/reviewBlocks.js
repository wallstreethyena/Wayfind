// lib/reviewBlocks.js — the member's own Block list and the posts they
// reported (App Store guideline 1.2). Browser only, no server imports.
//
// Block: a blocked member's posts disappear for this person everywhere on
// Wayfind. Kept on the device, and also in the signed-in account
// (user_metadata.wf_blocked_members) so it follows them to another device.
// Report: the reported post disappears for the reporter right away (the server
// also hides it for everyone, see lib/reviewSafety.js).

export const BLOCKS_KEY = "wf_blocked_members";
export const REPORTED_KEY = "wf_reported_posts";
const MAX = 500;
const UUID_RX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readList(key) {
  try {
    const v = JSON.parse((typeof localStorage !== "undefined" && localStorage.getItem(key)) || "[]");
    return Array.isArray(v) ? v.filter((x) => UUID_RX.test(String(x))).slice(-MAX) : [];
  } catch { return []; }
}
function writeList(key, list) {
  try { localStorage.setItem(key, JSON.stringify(list.slice(-MAX))); } catch {}
}

/** Blocked member ids: this device plus the signed-in account. */
export function blockedMembers(user) {
  const local = readList(BLOCKS_KEY);
  const meta = user && user.user_metadata && Array.isArray(user.user_metadata.wf_blocked_members) ? user.user_metadata.wf_blocked_members : [];
  return Array.from(new Set([...local, ...meta.filter((x) => UUID_RX.test(String(x)))])).slice(-MAX);
}

export function reportedPosts() { return readList(REPORTED_KEY); }

/** Adds a member to the Block list. Never blocks yourself. Returns the new list. */
export async function blockMember(memberId, { user = null, supabase = null } = {}) {
  const id = String(memberId || "");
  if (!UUID_RX.test(id) || (user && user.id === id)) return blockedMembers(user);
  const next = Array.from(new Set([...blockedMembers(user), id])).slice(-MAX);
  writeList(BLOCKS_KEY, next);
  if (supabase && user) { try { await supabase.auth.updateUser({ data: { wf_blocked_members: next } }); } catch {} }
  return next;
}

export function markReported(postId) {
  const id = String(postId || "");
  if (!UUID_RX.test(id)) return reportedPosts();
  const next = Array.from(new Set([...reportedPosts(), id]));
  writeList(REPORTED_KEY, next);
  return next;
}

/** The posts this person should see: no blocked members, no posts they reported. Own posts always stay. */
export function visiblePosts(posts, { blocked = [], reported = [], userId = null } = {}) {
  const b = new Set(blocked);
  const r = new Set(reported);
  return (Array.isArray(posts) ? posts : []).filter((p) => p && (p.user_id === userId || (!b.has(p.user_id) && !r.has(p.id))));
}
