// app/api/cron/indexnow/route.js — tells Bing and the other IndexNow engines,
// once a day, which Wayfind pages changed (2026-12-04, owner: "we need to show
// up in Google big time... not only that, but all the other search engines").
//
// Bing's index also feeds DuckDuckGo, Yahoo and ChatGPT search, so a page Bing
// learns about the day it changes can show up there the same day instead of
// whenever Bing next crawls on its own. Google does not take IndexNow; Google
// reads the sitemap (app/sitemap.js), whose lastModified dates this uses.
//
// What it sends: lib/indexnow.js selectIndexNowDailyUrls() over the live
// sitemap rows, i.e. pages whose factual lastModified (an event's
// last_verified_at, a guide's `updated`) is in the last 36 hours, plus the hub
// pages whose listings change daily. Our own www.gowayfind.com page URLs only,
// never /api/, capped at 2,000. Free, no account, the key file is
// public/<key>.txt (scripts/test-indexnow.mjs).
//
// Same fail-closed contract as every cron route: CRON_SECRET bearer or 401
// (scripts/check-cron-failclosed.mjs), a pulse on every terminal path
// (scripts/check-cron-pulse-coverage.mjs). Off switch, no code change:
// INDEXNOW_CRON=off (then the run pulses "disabled" and sends nothing).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

import sitemap from "../../../sitemap.js";
import { INDEXNOW_ENDPOINT, buildIndexNowPayload, selectIndexNowDailyUrls } from "../../../../lib/indexnow.js";
import { activeSeasonalHubs } from "../../../../lib/seasonalSearch.js";
import { siteTodayStr } from "../../../../lib/siteTime.js";
import { CHRISTMAS_TOPIC_SLUGS, christmasTopicPath } from "../../../../lib/christmasTopicPages.js";
import { recordPulse } from "../../../../lib/jobPulse.js";
import { jobFailed } from "../../../../lib/jobFail.js";
import { runWithTraffic, TRAFFIC } from "../../../../lib/spendGate";

const JOB = "indexnow";
// Hubs whose content changes every day (new events, ended events drop off).
const DAILY_HUBS = ["/", "/florida-events", "/events", "/things-to-do", "/guides"];

// Traffic class (lib/spendGate.js human traffic reserve): a batch job, no
// visitor waiting. Reading the sitemap rows makes no metered call, but the
// sitemap module imports code that can, so it runs as BACKGROUND.
export async function GET(req) {
  return runWithTraffic(TRAFFIC.BACKGROUND, () => runIndexNow(req));
}

async function runIndexNow(req) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") || "";
  if (!secret || auth !== "Bearer " + secret) return Response.json({ error: "unauthorized" }, { status: 401 });

  if (/^(?:0|off|false|no)$/i.test(String(process.env.INDEXNOW_CRON || "").trim())) {
    await recordPulse(JOB, { attempted: 0, succeeded: 0, failed: 0, note: "healthy idle: INDEXNOW_CRON is off" });
    return Response.json({ ok: true, disabled: true });
  }

  let urlList;
  try {
    const today = siteTodayStr();
    const seasonal = activeSeasonalHubs(undefined, today).map((h) => "/" + h.slug);
    // The Christmas topic and region pages (/christmas-in-florida/<topic>)
    // relist every day while the season runs but carry no lastModified of
    // their own, so they ride with the Christmas hub whenever it is live.
    const christmasTopics = seasonal.includes("/christmas-in-florida") ? CHRISTMAS_TOPIC_SLUGS.map((slug) => christmasTopicPath(slug)) : [];
    const hubs = [...DAILY_HUBS, ...seasonal, ...christmasTopics];
    urlList = selectIndexNowDailyUrls(await sitemap(), { now: new Date(), alwaysPaths: hubs });
  } catch (e) {
    return jobFailed(JOB, "sitemap read failed: " + String((e && e.message) || e).slice(0, 140));
  }

  // Never empty: the hub list alone is always present.
  const payload = buildIndexNowPayload(urlList);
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
    return jobFailed(JOB, "indexnow request failed: " + String((e && e.message) || e).slice(0, 140), { attempted: payload.urlList.length, succeeded: 0 });
  }
  // 200 accepted, 202 accepted pending key check. Anything else (400 bad
  // request, 403 key not valid, 422 URL not ours, 429 too many) is a failure.
  if (status !== 200 && status !== 202) {
    return jobFailed(JOB, `indexnow HTTP ${status}${body ? ": " + body : ""}`, { attempted: payload.urlList.length, succeeded: 0 });
  }
  await recordPulse(JOB, { attempted: payload.urlList.length, succeeded: payload.urlList.length, failed: 0, note: `indexnow HTTP ${status}: ${payload.urlList.length} URL(s)` });
  return Response.json({ ok: true, status, submitted: payload.urlList.length });
}
