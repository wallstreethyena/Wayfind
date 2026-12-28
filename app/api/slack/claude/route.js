// app/api/slack/claude/route.js — Slack Events API endpoint for Claude's bot.
//
// Slack sends `app_mention` events here when someone tags the bot. Every
// request must carry a valid Slack signature (SLACK_CLAUDE_SIGNING_SECRET, five
// minute replay window) or it is refused. Slack wants an answer within three
// seconds, so the reply is written in the background (waitUntil) and this
// route answers 200 at once. Slack's own retries are acknowledged and dropped,
// so one mention never gets two answers. Only #ai-agent-handoffs is served;
// rules and spend limits: lib/claudeSlack/core.js.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

import { waitUntil } from "@vercel/functions";
import { botConfig, verifySlackSignature } from "../../../../lib/claudeSlack/core.js";
import { handleMention } from "../../../../lib/claudeSlack/server.js";

const NO_STORE = { "cache-control": "no-store" };
const MAX_BODY_BYTES = 64 * 1024;

export async function POST(req) {
  const cfg = botConfig();
  const secret = String(process.env.SLACK_CLAUDE_SIGNING_SECRET || "").trim();
  const rawBody = await req.text();
  if (rawBody.length > MAX_BODY_BYTES) return Response.json({ error: "too_large" }, { status: 413, headers: NO_STORE });
  let body = null;
  try { body = JSON.parse(rawBody); } catch { return Response.json({ error: "bad_json" }, { status: 400, headers: NO_STORE }); }
  const signed = !!secret && verifySlackSignature({
    rawBody,
    timestamp: req.headers.get("x-slack-request-timestamp"),
    signature: req.headers.get("x-slack-signature"),
    secret,
  });
  // Slack checks the Request URL once with a challenge. Before the signing
  // secret exists (the app is being created) the challenge is echoed so setup
  // can finish in one pass; it reveals nothing and triggers nothing. Once the
  // secret is set, the challenge must be signed like everything else.
  if (body && body.type === "url_verification" && typeof body.challenge === "string" && (signed || !secret)) {
    return new Response(body.challenge.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 200), { status: 200, headers: { "content-type": "text/plain", ...NO_STORE } });
  }
  if (!secret) return Response.json({ error: "not_configured" }, { status: 503, headers: NO_STORE });
  if (!signed) return Response.json({ error: "bad_signature" }, { status: 401, headers: NO_STORE });
  if (req.headers.get("x-slack-retry-num")) return Response.json({ ok: true, ignored: "retry" }, { headers: NO_STORE });
  if (!cfg.ok) return Response.json({ ok: true, ignored: cfg.reason }, { headers: NO_STORE });
  if (body && body.type === "event_callback" && body.event && body.event.type === "app_mention") {
    const job = handleMention(body.event).then((out) => {
      try { console.log(JSON.stringify({ tag: "claude_slack_mention", ok: out.ok, replied: out.replied, reason: out.reason || null })); } catch {}
    }).catch(() => {});
    try { waitUntil(job); } catch { /* local: best effort */ }
  }
  return Response.json({ ok: true }, { headers: NO_STORE });
}
