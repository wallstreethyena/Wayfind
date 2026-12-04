// app/api/cron/event-alerts/route.js — "Get alerts" sender (owner 2026-12-04).
// Runs every two hours. For every event someone asked about, ONE read of that
// event page's own data (lib/eventAlertsServer.eventAlertState), compared with
// what each subscriber was last told (lib/eventAlerts.diffAlertSnapshots).
//
// It never mails unless EVENT_ALERTS_ENABLED is the literal "1" (checked first,
// before any read). It never mails on a failed or missing read, never outside
// 8 AM to 9 PM Eastern, never twice for one change (a unique claim row per
// subscription and change), never more than once a day per event (a
// cancellation or postponement excepted) or three times a day per address, and
// a run where many different events "changed" at once is held as a data
// rewrite, not news (the pulse says so and job-watch raises it).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

import { recordPulse } from "../../../../lib/jobPulse.js";
import { jobCannotRun, jobFailed } from "../../../../lib/jobFail.js";
import { sbEnv } from "../../../../lib/serverCache.js";
import { runEventAlerts } from "../../../../lib/eventAlertsServer.js";

const JOB = "event-alerts";

export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") || "";
  if (!secret || auth !== "Bearer " + secret) return Response.json({ error: "unauthorized" }, { status: 401 });

  if (process.env.EVENT_ALERTS_ENABLED !== "1") {
    await recordPulse(JOB, { attempted: 0, succeeded: 0, failed: 0, note: "disabled: EVENT_ALERTS_ENABLED is not 1" });
    return Response.json({ ok: true, skipped: "disabled" }, { headers: { "cache-control": "no-store" } });
  }
  if (!sbEnv()) return jobCannotRun(JOB, "Supabase is not configured (SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY)");
  if (!String(process.env.RESEND_API_KEY || "").trim()) return jobCannotRun(JOB, "RESEND_API_KEY is not configured");

  let report;
  try {
    report = await runEventAlerts();
  } catch (e) {
    return jobFailed(JOB, String((e && e.message) || e).slice(0, 200));
  }
  if (report.bulkHold) {
    return jobFailed(JOB, `held: ${report.heldEvents} events changed in one run, looks like a bulk data rewrite; nothing sent, baselines kept`, { attempted: report.events, succeeded: report.readOk });
  }
  const note = [
    `sent ${report.sent}`,
    report.deferred ? `waiting ${report.deferred}${report.quiet ? " (quiet hours)" : ""}` : "",
    report.baselines ? `new ${report.baselines}` : "",
    report.expired ? `ended ${report.expired}` : "",
    report.sendErrors ? `send errors ${report.sendErrors}` : "",
  ].filter(Boolean).join(", ");
  await recordPulse(JOB, { attempted: report.events, succeeded: report.readOk, failed: report.readFailed, note });
  return Response.json({ ok: true, ...report }, { headers: { "cache-control": "no-store" } });
}
