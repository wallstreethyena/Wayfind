// Plan my night. Flag off: 404. No score, no invented partner link, no database write.
// Owned search and curated events only. Preview turns it on with
// ?plan_my_night_v1=1 or PLAN_MY_NIGHT_V1=1. Production ignores the query.

import { planMyNightEnabled } from "../../../lib/planMyNightFlag.js";
import { buildPlanMyNight } from "../../../lib/planMyNightLoad.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "private, no-store, max-age=0" };

function requestHost(req) {
  const raw = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
  return String(raw).split(",")[0].trim().split(":")[0].toLowerCase();
}

export async function GET(req) {
  const url = new URL(req.url);
  if (!planMyNightEnabled({ env: process.env, search: url.search, hostname: requestHost(req) })) {
    return Response.json({ ok: false, reason: "off" }, { status: 404, headers: NO_STORE });
  }
  const result = await buildPlanMyNight({
    city: url.searchParams.get("city"),
    start: url.searchParams.get("start"),
    date: url.searchParams.get("date"),
    skipDinner: url.searchParams.get("skipDinner"),
    skipShow: url.searchParams.get("skipShow"),
    skipLate: url.searchParams.get("skipLate"),
    now: new Date(),
  });
  return Response.json(result.body, { status: result.status, headers: NO_STORE });
}
