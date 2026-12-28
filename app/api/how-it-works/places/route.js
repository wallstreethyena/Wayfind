// GET /api/how-it-works/places: the real places behind the 3D map on
// /how-it-works, binned into ~2.5 km cells (lib/howItWorksMap.js).
//
// One read of wf_inventory's Florida rows (coordinates, kind, status and the
// rating/review pair the canonical Wayfind Score is computed from), at most
// once a day per CDN region: the response is public and cached for a day with
// a week of stale-while-revalidate, so a busy page costs no database load.
// No names, ids or addresses leave the server; only cell counts, the cell's
// main kind and the best Wayfind Score in it.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 20;

import { supabase } from "../../../../lib/supabase.js";
import { wayfindScore } from "../../../../lib/wayfindScore.js";
import { buildHiwPayload, FL_BOX } from "../../../../lib/howItWorksMap.js";

const PAGE = 1000;
const MAX_ROWS = 60000;
const DEADLINE_MS = 12000;

function floridaQuery(select, opts) {
  return supabase.from("wf_inventory").select(select, opts)
    .gte("lat", FL_BOX.south).lte("lat", FL_BOX.north)
    .gte("lng", FL_BOX.west).lte("lng", FL_BOX.east);
}

async function readRows(signal) {
  const head = await floridaQuery("place_id", { count: "exact", head: true }).abortSignal(signal);
  if (head.error) throw head.error;
  const count = Math.min(Number(head.count) || 0, MAX_ROWS);
  if (!count) return [];
  const pages = [];
  for (let from = 0; from < count; from += PAGE) {
    pages.push(
      floridaQuery("lat,lng,category,status,excluded,rating:signals->rating,reviews:signals->reviews")
        .order("place_id", { ascending: true })
        .range(from, Math.min(from + PAGE, count) - 1)
        .abortSignal(signal)
        .then(({ data, error }) => {
          if (error) throw error;
          return data || [];
        }),
    );
  }
  return (await Promise.all(pages)).flat();
}

export async function GET() {
  if (!supabase) {
    return Response.json({ error: "unavailable" }, { status: 503, headers: { "cache-control": "no-store" } });
  }
  try {
    const rows = await readRows(AbortSignal.timeout(DEADLINE_MS));
    const payload = buildHiwPayload(
      rows.map((row) => ({
        lat: row.lat,
        lng: row.lng,
        category: row.category,
        status: row.status,
        excluded: row.excluded,
        score: wayfindScore(Number(row.rating) || 0, Number(row.reviews) || 0),
      })),
      { updated: new Date().toISOString() },
    );
    if (!payload.total) throw new Error("no live Florida places read");
    return Response.json(payload, {
      headers: { "cache-control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
    });
  } catch (error) {
    console.error("[how-it-works/places]", error?.message || error);
    return Response.json({ error: "unavailable" }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
