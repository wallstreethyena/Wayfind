// GET /api/trending-now/proof?lat&lng — what is really trending near a point.
// Reads the stored measurements, then the current record of the few places and
// events near that point. Every item is put through the admission rule again, now
// (lib/trendEvidence.js). A kind whose records cannot be read is left out, and
// `complete` says so, as it does when a source was down while measuring, so the
// page never turns a failure into "nothing is trending". No metered call.
import { cget } from "../../../../lib/serverCache.js";
import { PROOF_SCREEN_MS, TREND_DOC_KEY } from "../../../../lib/trendEvidence.js";
import { eventReader, placeReader, publicEnv, serveTrending, storedDoc } from "../../../../lib/trendEvidenceRun.js";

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
    // A source that was down when this list was measured may have missed a rise,
    // and so may one that has not got through its list yet.
    const measured = Object.values(doc.sources || {}).every((source) => source?.ok === true && !source.partial);
    let failed = 0;
    const orNone = (kind, readRecords) => async (ids) => {
      try { return await readRecords(ids); } catch (error) {
        failed++;
        console.error(`[trending-now/proof] ${kind} records unread:`, String(error?.message || error).slice(0, 120));
        return [];
      }
    };
    const items = await serveTrending(doc, { center: { lat, lng }, readPlaces: orNone("place", placeReader(env)), readEvents: orNone("event", eventReader(env)) });
    if (failed && !items.length) throw new Error("records unavailable");
    return Response.json({ ok: true, complete: failed === 0 && measured, measuredAt: doc.at, goodForMs: PROOF_SCREEN_MS, items }, { headers });
  } catch {
    return Response.json({ ok: false, reason: "unavailable", items: [] }, { status: 503, headers });
  }
}
