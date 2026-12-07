// POST /api/recs — outcome-loop impressions only.
//
// Fire-and-forget from the browser. The live outcome_loop flag can be on
// before public.wf_recommendations exists. A missing table or any storage
// failure answers 204 with no body and does not throw. Invalid input is 400.
// Nothing here captures PostHog.
import { isSyntheticRequest } from "../../../lib/productionWriteFirewall.js";
import { insertRecommendations, rateLimited, rowsFromBody } from "../../../lib/recommendationLog.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const quiet = () => new Response(null, { status: 204, headers: { "cache-control": "no-store" } });

export async function POST(req) {
  let body;
  try { body = await req.json(); } catch (e) { return Response.json({ ok: false, error: "bad_json" }, { status: 400 }); }
  const parsed = rowsFromBody(body);
  if (parsed.error) return Response.json({ ok: false, error: parsed.error }, { status: 400 });
  if (rateLimited(req)) return Response.json({ ok: false, error: "rate_limited" }, { status: 429 });
  if (isSyntheticRequest(req)) return quiet();
  try {
    const result = await insertRecommendations(parsed.rows, { req });
    if (!result || !result.stored) return quiet();
    return Response.json({ ok: true, stored: result.stored }, { status: 200, headers: { "cache-control": "no-store" } });
  } catch (e) {
    return quiet();
  }
}
