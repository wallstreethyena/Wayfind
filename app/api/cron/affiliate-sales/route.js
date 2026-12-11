// app/api/cron/affiliate-sales/route.js — pull CJ and Impact sales and
// commissions into wf_affiliate_commissions (Undercover Tourist, Ticketmaster,
// and every other advertiser on those two networks). See lib/affiliateSales.js.
//
// FAIL-CLOSED AND HONESTY RULES
//   - Bearer CRON_SECRET or 401.
//   - No Supabase service role: 503 via jobCannotRun (nothing could be stored).
//   - A network that answered with an error: 500 via jobFailed, so job-watch
//     sees it. The other network's rows are still stored first.
//   - A network with no credentials yet is reported in the pulse note as
//     "awaiting <ENV>" and in the response as not_configured. It is never
//     reported as "0 sales".
//   - ?dry_run=1 reads both networks and stores nothing.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

import { sbAdmin } from "../../../../lib/commandCenter/supabaseAdmin.js";
import { jobCannotRun, jobFailed } from "../../../../lib/jobFail.js";
import { recordPulseDetailed as recordPulse } from "../../../../lib/jobPulse.js";
import { salesPulseNote, syncAffiliateSales } from "../../../../lib/affiliateSales.js";

const JOB = "affiliate-sales";

export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== "Bearer " + secret) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const sb = sbAdmin();
  if (!sb) return jobCannotRun(JOB, "Supabase service role not set (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY)");

  const dryRun = new URL(req.url).searchParams.get("dry_run") === "1";
  const signal = AbortSignal.timeout(100000);
  // Dry run: same network reads, writes swallowed by a fetch that refuses
  // anything that is not a network read.
  const fetchImpl = dryRun
    ? (url, init) => (String(url).startsWith(sb.url) ? Promise.resolve(new Response(null, { status: 201 })) : fetch(url, init))
    : fetch;

  const result = await syncAffiliateSales({ sb, fetchImpl, signal });
  const note = (dryRun ? "dry_run " : "") + salesPulseNote(result);
  const nets = [result.cj, result.impact];
  const received = nets.reduce((n, r) => n + (r?.received || 0), 0);
  const stored = nets.reduce((n, r) => n + (r?.stored || 0), 0);
  const failed = nets.filter((r) => r?.status === "failed").length;

  if (failed > 0) {
    return jobFailed(JOB, note, { attempted: received, succeeded: stored, result });
  }
  let pulse = null;
  if (!dryRun) {
    try { pulse = await recordPulse(JOB, { attempted: received, succeeded: stored, failed: 0, note }); } catch {}
  }
  const configured = nets.some((r) => r?.status === "ok");
  const missingEnv = [...new Set(nets.flatMap((r) => (r?.status === "not_configured" && Array.isArray(r.missing) ? r.missing : [])))];
  return Response.json(
    { ok: true, job: JOB, dry_run: dryRun, configured, missing_env: missingEnv, result, pulse },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
