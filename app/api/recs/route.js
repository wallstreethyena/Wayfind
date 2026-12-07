// POST /api/recs — outcome-loop impressions only.
//
// Fire-and-forget from the browser. The live outcome_loop flag can be on
// before public.wf_recommendations exists. A missing table or any storage
// failure answers 204 with no body and does not throw. Invalid input is 400.
// Nothing here captures PostHog.
//
// WF_CAPTURE_HARDENING is a server-only switch, off unless it is exactly "1".
// Off keeps the handler below. On adds schema, body size, PII scrubbing,
// device and area caps, Santa and holiday caps, and a fail-safe write.
import { isSyntheticRequest } from "../../../lib/productionWriteFirewall.js";
import { insertRecommendations, rateLimited, rowsFromBody, logRecommendation } from "../../../lib/recommendationLog.js";
import {
  captureHardeningOn,
  validateRecPayload,
  scrubPii,
  captureRateLimit,
  degradedWrite,
  holidayCaptureMode,
  areaKeyFromContext,
  MAX_REC_BODY_BYTES,
} from "../../../lib/captureGuard.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const quiet = () => new Response(null, { status: 204, headers: { "cache-control": "no-store" } });

function contentLengthOverCap(req) {
  try {
    const raw = req.headers.get("content-length");
    if (raw == null || raw === "") return false;
    const len = Number(raw);
    return Number.isFinite(len) && len > MAX_REC_BODY_BYTES;
  } catch (e) {
    return false;
  }
}

async function postCurrent(req) {
  let body;
  try { body = await req.json(); } catch (e) { return Response.json({ ok: false, error: "bad_json" }, { status: 400 }); }
  const parsed = rowsFromBody(body);
  if (parsed.error) return Response.json({ ok: false, error: parsed.error }, { status: 400 });
  if (rateLimited(req)) return Response.json({ ok: false, error: "rate_limited" }, { status: 429 });
  if (isSyntheticRequest(req)) return quiet();
  try {
    const result = await insertRecommendations(parsed.rows, { req });
    if (!result || !result.stored) return quiet();
    return Response.json({ ok: true, stored: result.stored }, { status: 200, headers: { "cache-control": "no-store" } });
  } catch (e) {
    return quiet();
  }
}

async function postHardened(req) {
  if (contentLengthOverCap(req)) {
    return Response.json({ ok: false, error: "body_too_large" }, { status: 400 });
  }
  let raw = "";
  try { raw = await req.text(); } catch (e) { return Response.json({ ok: false, error: "bad_json" }, { status: 400 }); }
  const rawBytes = Buffer.byteLength(raw, "utf8");
  if (rawBytes > MAX_REC_BODY_BYTES) {
    return Response.json({ ok: false, error: "body_too_large" }, { status: 400 });
  }
  let body;
  try { body = JSON.parse(raw); } catch (e) { return Response.json({ ok: false, error: "bad_json" }, { status: 400 }); }
  const validated = validateRecPayload(body, { rawBytes });
  if (!validated.ok) return Response.json({ ok: false, error: validated.error }, { status: 400 });
  const scrubbed = scrubPii(validated.body || body);
  const parsed = rowsFromBody(scrubbed);
  if (parsed.error) return Response.json({ ok: false, error: parsed.error }, { status: 400 });
  const first = parsed.rows[0];
  if (captureRateLimit({
    req,
    deviceId: first.device_id || "anon",
    area: areaKeyFromContext(first.context),
    holiday: holidayCaptureMode({ surface: first.surface, context: first.context }),
  })) {
    return Response.json({ ok: false, error: "rate_limited" }, { status: 429 });
  }
  if (isSyntheticRequest(req)) return quiet();
  try {
    const result = await logRecommendation(parsed.rows, { req });
    return degradedWrite(result);
  } catch (e) {
    return degradedWrite(null);
  }
}

export async function POST(req) {
  if (captureHardeningOn()) return postHardened(req);
  return postCurrent(req);
}
