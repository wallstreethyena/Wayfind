// Saved Google photo bytes are kept on Vercel's CDN so repeat views do not
// pull the original from Supabase Storage again (Supabase egress, Dec 2026).
// Each URL carries the content hash (?v=), so a new photo always gets a new
// URL. Owner removal must clear the CDN copy at once: every cached response
// is tagged by place, and scripts/remove-google-photo.mjs deletes that tag.
// Browsers still get "private, no-store", so no copy outlives a removal on a
// visitor's device.
export const STORED_PHOTO_CDN_MAX_AGE = 31536000; // one year, the CDN maximum
const ID = /^[A-Za-z0-9_-]{16,}$/;
const PROJECT = "prj_Mwt0CfPmiqW7gBedVlvznVpgW8sp";
const TEAM = "team_ZlDue3QHJ96NBcLAfIRsibzw";

export function storedPhotoCacheTag(placeId) {
  if (!ID.test(placeId || "")) throw new Error("bad_place_id");
  return `google-photo-${placeId}`;
}

export function storedPhotoCdnHeaders(placeId) {
  return {
    "Vercel-CDN-Cache-Control": `public, max-age=${STORED_PHOTO_CDN_MAX_AGE}`,
    "Vercel-Cache-Tag": storedPhotoCacheTag(placeId),
  };
}

// Deletes (not just invalidates) the place's CDN copies so the very next
// request re-checks Supabase and gets the 404 a removed photo must return.
// Returns { ok, reason }; callers must treat ok:false as a failed removal.
export async function purgeStoredPhotoCdn(placeId, deps = {}) {
  const token = deps.token ?? process.env.VERCEL_TOKEN;
  const doFetch = deps.fetch ?? fetch;
  let tag;
  try { tag = storedPhotoCacheTag(placeId); } catch { return { ok: false, reason: "bad_place_id" }; }
  if (!token) return { ok: false, reason: "missing_vercel_token", tag };
  try {
    const r = await doFetch(`https://api.vercel.com/v1/edge-cache/dangerously-delete-by-tags?projectIdOrName=${PROJECT}&teamId=${TEAM}`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ tags: [tag], target: "production" }),
    });
    return r.ok ? { ok: true, tag } : { ok: false, reason: `vercel_${r.status}`, tag };
  } catch {
    return { ok: false, reason: "vercel_unreachable", tag };
  }
}
