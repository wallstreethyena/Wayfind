// GET /api/trending-now/proof?lat&lng — what is really trending near a point.
// Reads the stored measurements and one set of inventory rows. Every item is
// put through the admission rule again, now (lib/trendEvidence.js). No metered call.
import { cget } from "../../../../lib/serverCache.js";
import { TREND_DOC_KEY } from "../../../../lib/trendEvidence.js";
import { placeReader, publicEnv, serveTrending, storedDoc } from "../../../../lib/trendEvidenceRun.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0" };

export async function GET(req) {
  const q = new URL(req.url).searchParams;
  const lat = q.get("lat") ? Number(q.get("lat")) : NaN, lng = q.get("lng") ? Number(q.get("lng")) : NaN;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return Response.json({ ok: false, items: [] }, { status: 400, headers });
  }
  try {
    const doc = storedDoc(await cget(TREND_DOC_KEY));
    if (!doc) return Response.json({ ok: false, reason: "no_measurement", items: [] }, { headers });
    const env = publicEnv();
    if (!env) throw new Error("unconfigured");
    const items = await serveTrending(doc, { center: { lat, lng }, readPlaces: placeReader(env) });
    return Response.json({ ok: true, measuredAt: doc.at, items }, { headers });
  } catch {
    return Response.json({ ok: false, reason: "unavailable", items: [] }, { status: 503, headers });
  }
}
