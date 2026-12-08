// Three times a day. Flag off or Grok off skips before any xAI call.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

import { sbEnv } from "../../../../lib/serverCache.js";
import { runBuzzRound } from "../../../../lib/grokBuzzServer.js";
import { recordPulse } from "../../../../lib/jobPulse.js";
import { jobCannotRun, jobFailed } from "../../../../lib/jobFail.js";

const JOB = "grok-buzz";

export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") || "";
  if (!secret || auth !== "Bearer " + secret) return Response.json({ error: "unauthorized" }, { status: 401, headers: { "cache-control": "no-store" } });
  if (!sbEnv()) return jobCannotRun(JOB, "SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set");
  try {
    const out = await runBuzzRound();
    if (!out.ok) return jobFailed(JOB, out.reason || "search_failed", { attempted: 1 });
    const skipped = out.skipped;
    // Zero selected cards is a warning the pulse feed can see. succeeded stays
    // 1 so job-watch does not page it as a dead run. HTTP stays 200 so the
    // scheduler does not start another paid search.
    const empty = !skipped && out.selected === 0;
    const note = skipped ? "skipped: " + skipped : (empty ? "warn: ok_empty " : "") + (out.pulseNote || "");
    await recordPulse(JOB, {
      attempted: skipped ? 0 : 1,
      succeeded: skipped ? 0 : 1,
      failed: 0,
      note,
    });
    return Response.json({
      ok: true,
      status: skipped ? "skipped" : (empty ? "ok_empty" : "ok"),
      skipped: skipped || null,
      posted: out.posted || 0,
      visible: out.visible === true,
    }, { headers: { "cache-control": "no-store" } });
  } catch {
    return jobFailed(JOB, "buzz_round_failed", { attempted: 1 });
  }
}
