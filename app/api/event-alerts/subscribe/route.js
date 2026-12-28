// POST /api/event-alerts/subscribe — the "Get alerts" button on every event
// page (owner 2026-12-04). Works with NO JavaScript: app/components/
// EventAlertSignup.js is a plain <form method="post">. A form post answers a
// 303 to /event-alerts/on; a JSON post answers JSON. Middleware adds the
// same-origin gate and a per-IP limit (lib/apiGuard EVENT_ALERTS_RL).
//
// The server decides what the event is: the form names the event (key + page)
// and lib/eventAlertsServer reads that page's own data; a key whose page does
// not match is refused. Saving sends at most ONE confirmation email, only when
// EVENT_ALERTS_ENABLED is "1".
import { subscribeToEventAlerts } from "../../../../lib/eventAlertsServer.js";
import { safeReturnPath } from "../../../../lib/newsletter.js";
import { isSyntheticRequest } from "../../../../lib/productionWriteFirewall.js";
import { recordSignup, SIGNUP_EVENTS } from "../../../../lib/signupEvents.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FIELDS = ["email", "key", "path", "weekly", "region", "source", "website", "consent_version"];

async function readBody(req) {
  const type = String(req.headers.get("content-type") || "").toLowerCase();
  if (type.includes("application/json")) {
    const j = await req.json().catch(() => ({}));
    return { json: true, data: j && typeof j === "object" ? j : {} };
  }
  const f = await req.formData().catch(() => null);
  const data = {};
  if (f) for (const k of FIELDS) data[k] = typeof f.get(k) === "string" ? f.get(k) : "";
  return { json: false, data };
}

function redirect(req, path) {
  return new Response(null, { status: 303, headers: { Location: new URL(path, req.url).toString(), "cache-control": "no-store" } });
}

export async function POST(req) {
  const { json, data } = await readBody(req);
  const back = safeReturnPath(data.path);
  const landing = (q) => `/event-alerts/on?${new URLSearchParams({ ...q, back }).toString()}`;
  // Honeypot: a field people never see. A bot that fills it gets the normal
  // answer and nothing is stored or sent.
  if (String(data.website || "").trim()) return json ? Response.json({ ok: true }) : redirect(req, landing({ ok: "1" }));
  if (isSyntheticRequest(req)) return json ? Response.json({ ok: true, synthetic: true }) : redirect(req, landing({ ok: "1" }));
  const weekly = data.weekly === true || data.weekly === "1" || data.weekly === "on";
  const res = await subscribeToEventAlerts({ email: data.email, eventKey: String(data.key || ""), path: String(data.path || ""), weekly, region: data.region, source: data.source || "event_page", consentVersion: data.consent_version });
  if (!res.ok) {
    const known = ["bad_email", "bad_event", "cancelled", "too_many"];
    const reason = known.includes(res.reason) ? res.reason : "unavailable";
    if (reason === "unavailable") console.error("[event-alerts] subscribe failed:", res.reason);
    return json
      ? Response.json({ ok: false, error: reason }, { status: reason === "unavailable" ? 503 : 400 })
      : redirect(req, landing({ error: reason }));
  }
  recordSignup(SIGNUP_EVENTS.eventAlert, req, { source: data.source || "event_page", region: data.region, page: back, created: res.created, weekly: !!res.weeklyJoined });
  return json ? Response.json({ ok: true, weekly: !!res.weeklyJoined }) : redirect(req, landing({ ok: "1", w: res.weeklyJoined ? "1" : "0" }));
}
