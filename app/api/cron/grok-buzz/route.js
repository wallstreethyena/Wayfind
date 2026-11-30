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
    const skipped = out.skipped;
    await recordPulse(JOB, {
      attempted: skipped ? 0 : 1,
      succeeded: out.ok && !skipped ? 1 : 0,
      failed: out.ok ? 0 : 1,
      note: skipped ? "skipped: " + skipped : (out.ok ? null : String(out.reason || "failed")),
    });
    return Response.json({ ok: out.ok, skipped: skipped || null, posted: out.posted || 0, visible: out.visible === true }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return jobFailed(JOB, "buzz round failed: " + String((e && e.message) || "error").slice(0, 120));
  }
}
