// app/api/cron/florida-weekend/route.js — the Thursday morning refresh of
// /florida/this-weekend (owner, 2026-12-04: one permanent "This Weekend in
// Florida" page, refreshed every Thursday).
//
// The page already recomputes from verified wf_events rows (a 15-minute cached
// model), so this run does two things the cache cannot do alone:
//   1. drops the cached model and the page (revalidateTag / revalidatePath),
//      so the weekend's final lineup shows the moment the run fires, and
//   2. tells Bing and the other IndexNow engines that the page changed
//      (one URL, our own www URL only; Google reads the sitemap instead).
// vercel.json fires it Thursdays at 10:30 UTC (5:30 AM ET in winter, 6:30 AM
// ET in summer), before the 12:30 UTC weekly email goes out.
//
// Same fail-closed contract as every cron route: CRON_SECRET bearer or 401
// (scripts/check-cron-failclosed.mjs), a pulse on every terminal path
// (scripts/check-cron-pulse-coverage.mjs). No paid call, no visitor waiting.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

import { revalidatePath, revalidateTag } from "next/cache";
import { INDEXNOW_ENDPOINT, buildIndexNowPayload } from "../../../../lib/indexnow.js";
import { FLORIDA_WEEKEND_CACHE_TAG, FLORIDA_WEEKEND_PATH } from "../../../../lib/floridaWeekend.js";
import { recordPulse } from "../../../../lib/jobPulse.js";
import { jobFailed } from "../../../../lib/jobFail.js";

const JOB = "florida-weekend";

export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") || "";
  if (!secret || auth !== "Bearer " + secret) return Response.json({ error: "unauthorized" }, { status: 401 });

  try {
    revalidateTag(FLORIDA_WEEKEND_CACHE_TAG);
    revalidatePath(FLORIDA_WEEKEND_PATH);
  } catch (e) {
    return jobFailed(JOB, "revalidate failed: " + String((e && e.message) || e).slice(0, 140));
  }

  const payload = buildIndexNowPayload([FLORIDA_WEEKEND_PATH]);
  let status = 0;
  let body = "";
  try {
    const res = await fetch(INDEXNOW_ENDPOINT, {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
      headers: { "Content-Type": "application/json; charset=utf-8", "User-Agent": "WayfindBot/1.0 (https://gowayfind.com)" },
      body: JSON.stringify(payload),
    });
    status = res.status;
    body = (await res.text().catch(() => "")).slice(0, 160);
  } catch (e) {
    return jobFailed(JOB, "page refreshed; indexnow request failed: " + String((e && e.message) || e).slice(0, 120), { attempted: 1, succeeded: 0 });
  }
  // 200 accepted, 202 accepted pending key check. Anything else is a failure.
  if (status !== 200 && status !== 202) {
    return jobFailed(JOB, `page refreshed; indexnow HTTP ${status}${body ? ": " + body : ""}`, { attempted: 1, succeeded: 0 });
  }
  await recordPulse(JOB, { attempted: 1, succeeded: 1, failed: 0, note: `refreshed ${FLORIDA_WEEKEND_PATH}; indexnow HTTP ${status}` });
  return Response.json({ ok: true, path: FLORIDA_WEEKEND_PATH, indexnow: status });
}

