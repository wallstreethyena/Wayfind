// app/api/cron/seasonal-revalidate/route.js - makes a season change show up at
// midnight US Eastern instead of up to an hour later.
//
// app/page.js is ISR (revalidate = 3600). On a day a season starts or ends the
// first hour could serve yesterday's HTML (a hidden poster, the wrong card skin).
// vercel.json fires this at 04:01 and 05:01 UTC, which is 00:01 Eastern in EDT and
// in EST respectively (the other run lands at 23:01 or 01:01 and is harmless:
// off a boundary day it skips, on one it only marks the page stale again).
// It calls revalidatePath for "/" and "/v8" ONLY on a boundary day
// (lib/seasonBoundaries.js, derived from the season predicates themselves), and
// for the event detail routes on every run that lands in the first Eastern hour
// (lib/eventDayRevalidate.js). No polling, no paid calls, no network.
//
// Same fail-closed contract as every cron route: CRON_SECRET bearer or 401
// (scripts/check-cron-failclosed.mjs), a pulse on every terminal path
// (scripts/check-cron-pulse-coverage.mjs).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { revalidatePath } from "next/cache";
import { runSeasonalRevalidate } from "../../../../lib/seasonBoundaries.js";
import { runEventDayRevalidate } from "../../../../lib/eventDayRevalidate.js";
import { recordPulse } from "../../../../lib/jobPulse.js";

const JOB = "seasonal-revalidate";

export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") || "";
  if (!secret || auth !== "Bearer " + secret) return Response.json({ error: "unauthorized" }, { status: 401 });

  let result, events;
  try {
    result = runSeasonalRevalidate({ revalidatePath });
    // Every night, not only on a season boundary: event pages print "Today",
    // the next open night and a hotel check-in night (lib/eventDayRevalidate.js).
    events = runEventDayRevalidate({ revalidatePath });
  } catch (e) {
    await recordPulse(JOB, { attempted: 1, succeeded: 0, failed: 1, note: "error: " + String((e && e.message) || e).slice(0, 160) });
    return Response.json({ ok: false, error: "revalidate failed" }, { status: 500 });
  }
  const done = (result.skipped ? 0 : result.revalidated.length) + events.revalidated.length;
  const eventNote = events.skipped ? "event pages: not the first Eastern hour" : "event pages revalidated for " + events.today;
  await recordPulse(JOB, {
    attempted: done,
    succeeded: done,
    failed: 0,
    note: (result.skipped ? "healthy idle: " + result.today + " is not a season boundary day" : "boundary day " + result.today + ": revalidated " + result.revalidated.join(", ")) + "; " + eventNote,
  });
  return Response.json({ ok: true, ...result, eventPages: events });
}
