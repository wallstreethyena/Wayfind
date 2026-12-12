// /api/command-center/agent-board — owner-only API for the private inter-agent
// Message Board (public.wf_agent_board).
//
// Locked three ways, deny by default:
//   1. middleware.js matches this path (same-origin browser request + per-IP
//      rate limit) so off-site scripts are refused before reaching the route.
//   2. requireOwner() (lib/commandCenter/auth.js) runs FIRST on both GET and
//      POST; anonymous/non-owner requests return 401/403 (or 503 if unconfigured)
//      with zero board data.
//   3. POST additionally enforces sameOriginGroupRequest(req) before parsing
//      body or touching Supabase.
//   4. Responses carry Cache-Control: private, no-store and X-Robots-Tag: noindex.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

import { requireOwner } from "../../../../lib/commandCenter/auth.js";
import { sameOriginGroupRequest, readGroupJson } from "../../../../lib/groupPlanSecurity.js";
import {
  listBoardMessages,
  postBoardMessage,
  updateBoardMessage,
} from "../../../../lib/agentBoard.js";

function reply(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "private, no-store",
      "x-robots-tag": "noindex, nofollow",
    },
  });
}

export async function GET(req, ctx) {
  const opts = ctx && ctx.opts && typeof ctx.opts === "object" ? ctx.opts : {};
  const auth = await requireOwner(req, opts.authOpts);
  if (!auth.ok) return reply(auth.body, auth.status);

  const { searchParams } = new URL(req.url);
  const filters = {
    status: searchParams.get("status") || undefined,
    recipient: searchParams.get("recipient") || undefined,
    sender: searchParams.get("sender") || undefined,
    topic: searchParams.get("topic") || undefined,
    limit: searchParams.get("limit") || undefined,
  };

  try {
    const items = await listBoardMessages(filters, opts.boardOpts);
    return reply({ ok: true, items, fetchedAt: new Date().toISOString() }, 200);
  } catch (e) {
    const status = e && Number.isInteger(e.status) ? e.status : 502;
    const reason = (e && e.code ? String(e.code).toLowerCase() : "board_unavailable");
    return reply({ ok: false, reason, note: String((e && e.message) || "error").slice(0, 200) }, status);
  }
}

export async function POST(req, ctx) {
  const opts = ctx && ctx.opts && typeof ctx.opts === "object" ? ctx.opts : {};
  const auth = await requireOwner(req, opts.authOpts);
  if (!auth.ok) return reply(auth.body, auth.status);

  if (!sameOriginGroupRequest(req)) {
    return reply({ ok: false, reason: "origin_required" }, 403);
  }

  let body;
  try {
    body = await readGroupJson(req, 16384);
  } catch (e) {
    const status = e && Number.isInteger(e.status) ? e.status : 400;
    const reason = e && e.code ? String(e.code).toLowerCase() : "invalid_json";
    return reply({ ok: false, reason }, status);
  }

  try {
    if (body.action === "update") {
      const updated = await updateBoardMessage(body.id, {
        status: body.status,
        priority: body.priority,
        recipient: body.recipient,
        summary: body.summary,
        payload: body.payload,
      }, opts.boardOpts);
      if (!updated) return reply({ ok: false, reason: "not_found" }, 404);
      return reply({ ok: true, item: updated }, 200);
    }

    const created = await postBoardMessage({
      sender: body.sender || "owner",
      recipient: body.recipient,
      topic: body.topic,
      priority: body.priority,
      status: body.status,
      summary: body.summary,
      payload: body.payload,
    }, opts.boardOpts);
    return reply({ ok: true, item: created }, 201);
  } catch (e) {
    const status = e && Number.isInteger(e.status) ? e.status : 502;
    const reason = (e && e.code ? String(e.code).toLowerCase() : "board_unavailable");
    return reply({ ok: false, reason, note: String((e && e.message) || "error").slice(0, 200) }, status);
  }
}
