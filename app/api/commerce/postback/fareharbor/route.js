// app/api/commerce/postback/fareharbor/route.js — the FareHarbor booking webhook.
// POST only. Server to server: no browser, no cookies, no Origin header.
//
// WHAT IT DOES: checks the shared key, reduces the booking to the zero-PII object
// in lib/fareharborBooking.js, and emits provider_postback_received plus
// booking_confirmed or booking_cancelled. It stores nothing and renders nothing:
// the booking tables in supabase/migrations/*_fhdn_booking_integration.sql are not
// applied yet, so this is analytics only.
//
// FAIL CLOSED. With FAREHARBOR_WEBHOOK_SECRET unset the route answers 503 and
// reads nothing from the body (AGENTS.md section 5: absent configuration fails
// loudly, never as a normal-looking answer). A wrong or missing ?key= is 401.
// The key is compared in constant time (lib/fareharborBooking.js keyMatches).
//
// MIDDLEWARE: this path is deliberately NOT in middleware.js's matcher. The
// same-origin guard (lib/apiGuard.js) would 403 FareHarbor's server, which has no
// Sec-Fetch-Site and no Referer. The shared key is the authority here.
//
// The request URL carries the key, so nothing in this file logs the URL, headers
// or body, and no request header is forwarded to analytics (FareHarbor's server
// is not a visitor).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { captureServerInBackground } from "../../../../../lib/serverEvents.js";
import { keyMatches, sanitizeFareharborBooking, fareharborPostbackEvents } from "../../../../../lib/fareharborBooking.js";

const MAX_BODY_CHARS = 200000;
const NO_STORE = { "Cache-Control": "no-store, max-age=0", "Content-Type": "application/json" };
const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: NO_STORE });

export async function POST(req) {
  const secret = String(process.env.FAREHARBOR_WEBHOOK_SECRET || "").trim();
  if (!secret) return reply(503, { ok: false, error: "webhook-not-configured" });
  const key = new URL(req.url).searchParams.get("key");
  if (!keyMatches(key, secret)) return reply(401, { ok: false, error: "unauthorized" });

  let text;
  try { text = await req.text(); } catch { return reply(400, { ok: false, error: "unreadable-body" }); }
  if (text.length > MAX_BODY_CHARS) return reply(413, { ok: false, error: "body-too-large" });
  let json;
  try { json = JSON.parse(text); } catch { return reply(400, { ok: false, error: "invalid-json" }); }

  const booking = sanitizeFareharborBooking(json);
  if (!booking) return reply(400, { ok: false, error: "unrecognised-booking" });

  // The distinct id is the booking, personless: it is never a visitor.
  const distinctId = "fareharbor-" + (booking.booking_uuid || booking.booking_pk);
  // FareHarbor re-sends a booking on every update, so each event carries a
  // deterministic uuid (same booking, status and amounts => same id) and repeats collapse.
  for (const { event, props, uuid } of fareharborPostbackEvents(booking)) {
    captureServerInBackground(event, { distinctId, properties: props, personless: true, uuid });
  }
  return reply(200, { ok: true });
}
