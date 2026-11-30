// app/api/trends/local/route.js — cached local trends for one Florida area.
//
// GET /api/trends/local?area=<city-or-market-slug>
// Signed-in callers only. The session is checked and then discarded: the
// cache key is the area slug. Flag off, a shut gate, a full cap, or any
// error returns { places: [] } so the page stays as it was.
// Metered OpenAI proxy: this path stays in middleware.js's matcher.
//
// Founder approval is required before WAYFIND_LOCAL_TRENDS is turned on and
// before any visible UI reads this response. This route does not render.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { serveLocalTrends } from "../../../../lib/localTrends.js";

export async function GET(req) {
  const result = await serveLocalTrends(req);
  return Response.json(result.body, { status: result.status, headers: result.headers });
}
