// GET /api/widget/plans: the tickets on the Wayfind iPhone Home Screen widget.
// Rules and contract: lib/widgetPlans.js. Not in middleware.js's matcher on
// purpose: a widget is not a browser page, so the same-origin guard would refuse
// it. No metered upstream here; it keeps its own per-IP limit.
import { handleWidgetPlans } from "../../../../lib/widgetPlans.js";
import { connectorDeps } from "../../../../lib/connectorData.js";
import { findFreePhoto } from "../../../../lib/freePhoto.js";
import { routeRateLimitHit } from "../../../../lib/apiGuard.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 20;

export async function GET(request) {
  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  if (routeRateLimitHit("widget-plans", ip, 60)) return Response.json({ error: "slow_down" }, { status: 429, headers: { "retry-after": "60", "cache-control": "no-store" } });
  return handleWidgetPlans(request, { readEvents: connectorDeps.readEvents, readPhoto: findFreePhoto });
}
