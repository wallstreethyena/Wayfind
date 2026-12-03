import { readStoredGooglePhotoBytes } from "../../../../../lib/googlePhotoStore.js";
import { storedPhotoCdnHeaders } from "../../../../../lib/storedPhotoCdn.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The private object is served only while its exact-place metadata is active.
// A successful answer is kept on Vercel's CDN (tagged by place, keyed by the
// content hash in ?v=) so repeat views skip Supabase. Owner removal deletes
// the tag (scripts/remove-google-photo.mjs), so no CDN copy outlives removal;
// browsers keep "private, no-store". Misses are never cached.
export async function GET(req, context) {
  const { id } = await context.params;
  const version = new URL(req.url).searchParams.get("v") || "";
  let stored = null;
  try { stored = await readStoredGooglePhotoBytes({ placeId: id, version }); } catch { /* unavailable */ }
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  if (!stored) return new Response(null, { status: 404, headers });
  return new Response(stored.body, { headers: { ...headers, ...storedPhotoCdnHeaders(id), "Content-Type": stored.contentType, "Content-Length": String(stored.body.byteLength) } });
}
