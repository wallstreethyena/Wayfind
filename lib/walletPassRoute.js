// lib/walletPassRoute.js: the logic behind GET /api/wallet/event, "save it to my
// Apple Wallet" (owner, 2026-12-24). Same event names, same lookup and same
// refusals as the calendar file (lib/eventCalendarRoute.js resolveSavedEvent):
//   ?slug=<curated slug> | ?page=/events/<city>/<title--id>   [&night=YYYY-MM-DD]
//   200 application/vnd.apple.pkpass
//   501 {error:"not_configured"}: no pass certificate in this environment
//   400 / 404 / 410 / 503 as the calendar route
//
// The same public event gives everyone the same pass: nothing about the person
// is in it, so the route needs no sign in and stores nothing.
import { createHash } from "node:crypto";
import { SITE_URL } from "./site.js";
import { resolveSavedEvent, calendarFileName } from "./eventCalendarRoute.js";
import { reminderNights, dayLabel } from "./eventReminder.js";
import { buildPkpass, passJson, walletSigner } from "./walletPass.js";

const HEADERS = { "cache-control": "private, no-store", "x-content-type-options": "nosniff" };
const str = (v) => (typeof v === "string" ? v.trim() : "");

export async function handleWalletRequest(request, { nowMs = Date.now(), siteUrl = SITE_URL, env = process.env, ...deps } = {}) {
  const signer = walletSigner(env, new Date(nowMs));
  if (!signer) return Response.json({ error: "not_configured" }, { status: 501, headers: HEADERS });
  const e = await resolveSavedEvent(request, { nowMs, ...deps });
  if (e.error) return e.error;
  const asked = new URL(request.url).searchParams.has("night"), nights = reminderNights(e.facts, e.today);
  // A long run with no night picked: say the whole run, never guess a night.
  const runs = !asked && nights.kind === "range" ? `${dayLabel(e.facts.start_date)} to ${dayLabel(e.facts.end_date)}` : null;
  const venue = str(e.row.venue).slice(0, 80), city = str(e.row.city), address = str(e.row.address);
  const pass = passJson({
    facts: e.facts, night: e.night, venue, city, address, lat: e.lat, lng: e.lng, signer, runs,
    // Saving twice updates one pass instead of stacking copies.
    serial: createHash("sha256").update("wallet:" + e.key).digest("hex").slice(0, 32),
    pageUrl: siteUrl + e.pagePath + "?utm_source=wallet&utm_medium=pass",
  });
  return new Response(buildPkpass(pass, signer, new Date(nowMs)), {
    status: 200,
    headers: { ...HEADERS, "content-type": "application/vnd.apple.pkpass", "content-disposition": `attachment; filename="${calendarFileName(e.facts.name).replace(/\.ics$/, ".pkpass")}"` },
  });
}
