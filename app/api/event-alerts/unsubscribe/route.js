// POST /api/event-alerts/unsubscribe — stop one event's alerts in one click,
// no sign in (2026-12-04).
//
// Two callers, same as the weekly email's route:
//   * the mail app's own "Unsubscribe" button (RFC 8058): every alert's
//     List-Unsubscribe header points at ?t=<token> and the app POSTs
//     "List-Unsubscribe=One-Click". Answers JSON.
//   * the button on /event-alerts/stop: a plain form post, no JavaScript.
//     Answers a 303 back to that page.
// The token is the only credential (32 random bytes, one per alert). This route
// is deliberately NOT behind the middleware same-origin gate: a mail app's
// one-click POST is cross site by design. It only ever turns mail OFF.
import { unsubscribeAlertByToken } from "../../../../lib/eventAlertsServer.js";
import { isAlertToken } from "../../../../lib/eventAlerts.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function backTo(req, done) {
  return new Response(null, { status: 303, headers: { Location: new URL(`/event-alerts/stop?done=${done}`, req.url).toString(), "cache-control": "no-store" } });
}

export async function POST(req) {
  const queryToken = new URL(req.url).searchParams.get("t");
  if (queryToken != null) {
    if (!isAlertToken(queryToken)) return Response.json({ ok: false }, { status: 400 });
    const r = await unsubscribeAlertByToken(queryToken);
    return Response.json({ ok: r.ok }, { status: r.ok ? 200 : 503, headers: { "cache-control": "no-store" } });
  }
  const f = await req.formData().catch(() => null);
  const t = f && typeof f.get("t") === "string" ? f.get("t") : "";
  if (!isAlertToken(t)) return backTo(req, "invalid");
  const r = await unsubscribeAlertByToken(t);
  return backTo(req, r.ok ? (r.found ? "1" : "invalid") : "error");
}
