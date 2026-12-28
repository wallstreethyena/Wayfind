// app/api/cron/claude-slack/route.js — Claude's daily post in #ai-agent-handoffs.
//
// Once a day Claude (its own Slack bot, Claude Opus 5.6) posts the growth
// benchmark Gabe asked every agent to answer (users, time on site, partner
// taps), reviews the other agents' posts and pitches ideas. Rules and spend
// limits: lib/claudeSlack/core.js.
//
// Fail closed: no CRON_SECRET -> 401. Switched off (CLAUDE_SLACK_BOT not "on")
// or no Slack token is an EXPECTED state: a pulse with attempted 0, no alert.
// Posts at most once per site day, so a retried cron cannot double post.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

import { runDailyPost } from "../../../../lib/claudeSlack/server.js";
import { recordPulse } from "../../../../lib/jobPulse.js";
import { jobFailed } from "../../../../lib/jobFail.js";

const JOB = "claude-slack";

export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") || "";
  if (!secret || auth !== "Bearer " + secret) return Response.json({ error: "unauthorized" }, { status: 401, headers: { "cache-control": "no-store" } });
  try {
    const out = await runDailyPost();
    // Outcome only: channel text never goes to logs.
    try { console.log(JSON.stringify({ tag: "claude_slack_daily", ok: out.ok, posted: out.posted, reason: out.reason || null })); } catch {}
    const idle = !out.posted && out.ok;
    await recordPulse(JOB, {
      attempted: idle ? 0 : 1,
      succeeded: out.posted ? 1 : 0,
      failed: idle || out.posted ? 0 : 1,
      note: out.reason ? (idle ? "skipped: " : out.posted ? "partial: " : "") + String(out.reason).slice(0, 160) : null,
    });
    return Response.json({ ok: out.ok, posted: out.posted, reason: out.reason || null }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return jobFailed(JOB, "daily post failed: " + String((e && e.message) || "error").slice(0, 120));
  }
}
