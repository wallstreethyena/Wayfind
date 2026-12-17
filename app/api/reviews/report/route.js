// Community takes: anyone can report a post. It is hidden for everyone at once
// and lands in the team inbox (App Store guideline 1.2). See lib/reviewSafety.js.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { waitUntil } from "@vercel/functions";
import { randomUUID } from "node:crypto";
import { tripLogEnv } from "../../../../lib/tripLogServer.js";
import { reportReview } from "../../../../lib/reviewSafety.js";
import { notifyFeedback } from "../../../../lib/feedbackNotification.js";

export async function POST(req) {
  let body = null;
  try { body = await req.json(); } catch { body = null; }
  const r = await reportReview({
    cfg: tripLogEnv(),
    body,
    ua: req.headers.get("user-agent") || "",
    deps: { notify: (row) => { try { waitUntil(notifyFeedback(row, randomUUID())); } catch {} } },
  });
  return Response.json(r.body, { status: r.status, headers: { "Cache-Control": "no-store" } });
}
