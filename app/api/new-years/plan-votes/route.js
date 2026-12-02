export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// /api/new-years/plan-votes: friend votes on a shared New Year's Eve plan, the
// twin of /api/christmas/plan-votes (same table, same fail closed storage).
// GET  ?plan=id,id&voter=<32 hex>  -> { available, counts, mine }
// POST { plan: "id,id", item, voter, on }  -> { available }
// Until public.wf_christmas_plan_votes exists every answer is { available: false }
// and the page hides the vote buttons; sharing a plan never calls this route.
// The plan's ids are checked against the real New Year's Eve listings, and the
// item must be one of them. Guarded in middleware.js (same origin + per IP limit).
import { nyePageModel } from "../../../../lib/newYearsEveData.js";
import { nyePlanItems, nyePlanKey } from "../../../../lib/newYearsEvePlan.js";
import { CHRISTMAS_VOTER_RX } from "../../../../lib/christmasPlan.js";
import { castPlanVote, readPlanVotes } from "../../../../lib/christmasPlanVotes.js";

const HEADERS = { "cache-control": "no-store" };
const closed = (status = 200) => Response.json({ available: false }, { status, headers: HEADERS });

async function knownPlan(planValue) {
  const model = await nyePageModel();
  return { ids: nyePlanItems(model.all, planValue).map((c) => String(c.id)) };
}

export async function GET(request) {
  try {
    const params = new URL(request.url).searchParams;
    const { ids } = await knownPlan(params.get("plan"));
    if (!ids.length) return closed();
    const voter = CHRISTMAS_VOTER_RX.test(params.get("voter") || "") ? params.get("voter") : "";
    const result = await readPlanVotes(nyePlanKey(ids), voter);
    return Response.json(result.available ? { ...result, ids } : result, { headers: HEADERS });
  } catch { return closed(); }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { ids } = await knownPlan(body && body.plan);
    const item = String((body && body.item) || "");
    if (!ids.length || !ids.includes(item)) return closed(400);
    const result = await castPlanVote({ planId: nyePlanKey(ids), itemId: item, voter: String(body.voter || ""), on: body.on !== false });
    return result.available ? Response.json(result, { headers: HEADERS }) : closed(503);
  } catch { return closed(503); }
}
