// Community takes: a signed-in member's post goes through the content filter
// before it is saved (App Store guideline 1.2). See lib/reviewSafety.js.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { tripLogEnv, bearerFrom } from "../../../../lib/tripLogServer.js";
import { postReview } from "../../../../lib/reviewSafety.js";

export async function POST(req) {
  let body = null;
  try { body = await req.json(); } catch { body = null; }
  const r = await postReview({ cfg: tripLogEnv(), token: bearerFrom(req), body });
  return Response.json(r.body, { status: r.status, headers: { "Cache-Control": "no-store" } });
}
