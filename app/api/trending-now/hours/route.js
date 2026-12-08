// POST /api/trending-now/hours — stored opening hours for the buzz picks
// already on the page. Read only. The anon key. No Google call.
import { NextResponse } from "next/server";
import { readTrendingHours } from "../../../../lib/trendingHoursServe.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  let body = null;
  try { body = await request.json(); } catch { body = null; }
  const { status, body: payload } = await readTrendingHours(body && body.placeIds);
  return NextResponse.json(payload, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}
