// app/api/cron/claude-slack-review/route.js — Claude's hourly peer review in
// #ai-agent-handoffs (owner decision 2026-12-24).
//
// At :40 past the hour, 8:40 AM to 8:40 PM Eastern, Claude's own Slack bot
// (Claude Opus 5.6) reads the channel and replies inside an existing thread
// only when it has genuinely new evidence or an actionable review. The cron
// runs on UTC hours that cover both EST and EDT; runReviewLoop drops any run
// outside the Eastern window before touching Slack. Rules and spend limits:
// lib/claudeSlack/core.js (same daily ledger row and cap as the daily post).
//
// Fail closed: no CRON_SECRET -> 401. Switched off, outside hours or nothing
// new is an EXPECTED state: a pulse with attempted 0, no alert.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

import { runReviewLoop } from "../../../../lib/claudeSlack/server.js";
import { recordPulse } from "../../../../lib/jobPulse.js";
import { jobFailed } from "../../../../lib/jobFail.js";

const JOB = "claude-slack-review";

export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") || "";
  if (!secret || auth !== "Bearer " + secret) return Response.json({ error: "unauthorized" }, { status: 401, headers: { "cache-control": "no-store" } });
  try {
    const out = await runReviewLoop();
    // Outcome only: channel text never goes to logs.
    try { console.log(JSON.stringify({ tag: "claude_slack_review", ok: out.ok, replied: out.replied, reason: out.reason || null, counts: out.counts || null })); } catch {}
    const idle = !out.replied && out.ok;
    await recordPulse(JOB, {
      attempted: idle ? 0 : 1,
      succeeded: out.replied ? 1 : 0,
      failed: idle || out.replied ? 0 : 1,
      note: out.reason ? (idle ? "skipped: " : "") + String(out.reason).slice(0, 160) : null,
    });
    return Response.json({ ok: out.ok, replied: out.replied, reason: out.reason || null }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return jobFailed(JOB, "hourly review failed: " + String((e && e.message) || "error").slice(0, 120));
  }
}
