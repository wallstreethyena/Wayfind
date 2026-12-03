// app/api/cron/osm-parks/route.js — refresh all six Florida OSM park /
// beach / pier regions before the 11:00 UTC owner briefing.
//
// The briefing cron is a 60s function and can only spend ~38s here. One
// region timing out on both Overpass hosts used that whole box and the
// other five were skipped (time_box), so wf_places_cache held no
// wf-osm-region rows. This route has the long-cron ceiling (300s) and the
// shared per-region budget in lib/osmRegional.js, so a timeout on one
// region cannot spend the attempt the others still need.
//
// Schedule: 20 10 * * * (10:20 UTC), 40 minutes before the briefing at
// 11:00 UTC. That is 5:20 AM Eastern Standard Time and 6:20 AM Eastern
// Daylight Time — always before the briefing, which is itself pinned to
// 11:00 UTC.
//
// Fail closed: no CRON_SECRET → 401; no Supabase env → 503. Every terminal
// path records a wf_job_pulse row. Visitors never call Overpass; this cron
// is the refresh.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

import { sbEnv } from "../../../../lib/serverCache.js";
import { recordPulse } from "../../../../lib/jobPulse.js";
import { jobCannotRun, jobFailed } from "../../../../lib/jobFail.js";
import {
  REGIONS,
  warmRegions,
  OSM_PARKS_MAX_DURATION_S,
  OSM_PARKS_DEADLINE_MS,
  OSM_PARKS_PER_ATTEMPT_MS,
} from "../../../../lib/osmRegional.js";

const JOB = "osm-parks";
const PLATFORM_HEADROOM_MS = 60_000;

// A longer ceiling without owned headroom recreates the photo-repair kill:
// the platform cuts the function off before the pulse is written.
if (OSM_PARKS_MAX_DURATION_S !== maxDuration) {
  throw new Error("osm-parks maxDuration must match OSM_PARKS_MAX_DURATION_S");
}
if (OSM_PARKS_DEADLINE_MS > maxDuration * 1000 - PLATFORM_HEADROOM_MS) {
  throw new Error("osm-parks deadline must leave at least 60s beneath maxDuration");
}
if (REGIONS.length * OSM_PARKS_PER_ATTEMPT_MS > OSM_PARKS_DEADLINE_MS) {
  throw new Error("osm-parks per-attempt budget does not fit every region inside the deadline");
}

function pulseNote(result) {
  const parts = [
    `refreshed ${result.refreshed}`,
    `cached ${result.cached}`,
    `stale ${result.stale}`,
    `unavailable ${result.unavailable}`,
    `deferred ${result.deferred}`,
  ];
  if (result.lease && result.lease !== "acquired") parts.push(String(result.lease));
  if (result.breaker && result.breaker.open) parts.push("breaker " + (result.breaker.reason || "open"));
  return parts.join(" · ").slice(0, 200);
}

export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  const authorization = req.headers.get("authorization") || "";
  if (!secret || authorization !== `Bearer ${secret}`) {
    return Response.json({ error: "unauthorized" }, { status: 401, headers: { "cache-control": "no-store" } });
  }
  const sb = sbEnv();
  if (!sb) return jobCannotRun(JOB, "SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set");
  try {
    const result = await warmRegions(sb, {
      holder: "osm-parks-" + Date.now(),
      deadlineMs: OSM_PARKS_DEADLINE_MS,
      perAttemptMs: OSM_PARKS_PER_ATTEMPT_MS,
    });
    await recordPulse(JOB, {
      attempted: result.total - result.cached,
      succeeded: result.refreshed,
      failed: result.stale + result.unavailable,
      note: pulseNote(result),
    });
    return Response.json({ ...result, ok: true, job: JOB }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return jobFailed(JOB, String((e && e.message) || e).slice(0, 160));
  }
}
