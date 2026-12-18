// app/api/cron/partner-feeds/route.js — read every joined partner's commission terms and
// Florida product feed into wf_partner_rates and wf_partner_products. See lib/partnerFeeds.js.
//
// FAIL-CLOSED AND HONESTY RULES (same as /api/cron/affiliate-sales)
//   - Bearer CRON_SECRET or 401.
//   - No Supabase service role: 503 via jobCannotRun.
//   - A failed step: 500 via jobFailed after the rows already read are stored, so job-watch
//     sees it and wf_partner_feed_runs says which step and why.
//   - No CJ credentials: reported as awaiting, never "0 products".
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

import { sbAdmin } from "../../../../lib/commandCenter/supabaseAdmin.js";
import { jobCannotRun, jobFailed } from "../../../../lib/jobFail.js";
import { recordPulseDetailed as recordPulse } from "../../../../lib/jobPulse.js";
import { feedsPulseNote, syncPartnerFeeds } from "../../../../lib/partnerFeeds.js";

const JOB = "partner-feeds";

export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== "Bearer " + secret) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const sb = sbAdmin();
  if (!sb) return jobCannotRun(JOB, "Supabase service role not set (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY)");

  const result = await syncPartnerFeeds({ sb, signal: AbortSignal.timeout(280000) });
  const note = feedsPulseNote(result);
  const r = result.cj || {};
  const attempted = (r.rates || 0) + (r.products || 0);
  const succeeded = (r.ratesStored || 0) + (r.productsStored || 0);
  if (r.status === "failed") return jobFailed(JOB, note, { attempted, succeeded, result: { ...r } });
  let pulse = null;
  try { pulse = await recordPulse(JOB, { attempted, succeeded, failed: 0, note }); } catch {}
  return Response.json({ ok: true, job: JOB, note, pulse }, { status: 200, headers: { "Cache-Control": "no-store" } });
}
