// EventAlertSignup — the "Get alerts" button on every event page (owner
// 2026-12-04: "Add alert buttons to popular events" ... "that's gonna be the
// standard, right?"). The STANDARD: every event page template renders this
// component (locked by scripts/test-event-alerts.mjs); it decides for itself
// when alerts mean something and renders nothing otherwise.
//
// A SERVER component and a plain HTML form: no "use client", no JavaScript.
// The button is a <details> summary, so it opens the email field in place with
// zero client bundle. The form posts to /api/event-alerts/subscribe, which
// answers with /event-alerts/on.
//
// Honest promise: an email only when tickets, dates or availability really
// change (lib/eventAlerts.js). The consent words under the button are
// ALERT_CONSENT_TEXT, stored with every signup. The weekly picks box carries
// the weekly email's own consent words (CONSENT_TEXT) and joins that list only
// when it is ticked.
import { ALERT_CONSENT_TEXT, FREE_EVENT_ALERT_CONSENT_TEXT, FREE_EVENT_ALERT_CONSENT_VERSION, alertPitch, eventAlertKey, isSnapshot, safeEventPath } from "../../lib/eventAlerts.js";
import { CONSENT_TEXT, normalizeRegion } from "../../lib/newsletter.js";
import { styleHtml } from "../../lib/styleHtml.js";

const CSS = `
.wf-alerts{margin:18px 0 6px;border-radius:18px;padding:1px;background:linear-gradient(135deg,#F97316,#F5C451 45%,rgba(255,255,255,.10) 75%)}
.wf-alerts-in{border-radius:17px;background:linear-gradient(160deg,#1A1410,#0F141B 60%);padding:18px 16px}
.wf-alerts-top{display:flex;gap:12px;align-items:flex-start}
.wf-alerts-ico{flex:0 0 auto;width:40px;height:40px;border-radius:999px;background:#F97316;color:#111;display:flex;align-items:center;justify-content:center}
.wf-alerts-k{margin:0;font-size:11px;font-weight:900;letter-spacing:1.6px;text-transform:uppercase;color:#FDBA74}
.wf-alerts-h{margin:3px 0 4px;font-size:19px;line-height:1.25;font-weight:850;color:#F8FAFC}
.wf-alerts-p{margin:0;font-size:14px;line-height:1.5;color:#C3CDD8}
.wf-alerts details{margin-top:14px}
.wf-alerts summary{list-style:none;display:flex;align-items:center;justify-content:center;gap:8px;min-height:48px;border-radius:12px;background:#F97316;color:#111;font-size:15.5px;font-weight:850;cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent}
.wf-alerts summary::-webkit-details-marker{display:none}
.wf-alerts summary:focus-visible{outline:3px solid #FDBA74;outline-offset:2px}
.wf-alerts details[open] summary{display:none}
.wf-alerts form{display:grid;gap:10px}
.wf-alerts input[type=email]{width:100%;height:48px;padding:0 14px;border-radius:12px;border:1px solid #334155;background:#0B1018;color:#E7EDF4;font-size:16px;box-sizing:border-box}
.wf-alerts input[type=email]:focus{outline:2px solid #F97316;outline-offset:1px}
.wf-alerts label.wf-alerts-weekly{display:flex;gap:10px;align-items:flex-start;font-size:13.5px;line-height:1.45;color:#C3CDD8;cursor:pointer}
.wf-alerts label.wf-alerts-weekly input{margin:2px 0 0;width:18px;height:18px;flex:0 0 auto;accent-color:#F97316}
.wf-alerts button{height:48px;border-radius:12px;border:none;background:#F97316;color:#111;font-size:15.5px;font-weight:850;cursor:pointer}
.wf-alerts-fine{margin:10px 0 0;font-size:12px;line-height:1.5;color:#8A97A6}
.wf-alerts-fine a{color:#C3CDD8;text-decoration:underline}
.wf-alerts-hp{position:absolute;left:-10000px;width:1px;height:1px;overflow:hidden}
`;

function Bell({ size = 20 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: "block" }}>
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

/**
 * @param {object} p
 * @param {string} p.slug        a Wayfind event page's slug (/florida-events/<slug>), or
 * @param {string} p.providerId  a Ticketmaster id ("tm_...") for /events/<city>/<slug>
 * @param {string} p.path        this page's own path (the alert links back to it)
 * @param {object} p.snapshot    lib/eventAlerts curatedSnapshot()/ticketmasterSnapshot() of the page now
 * @param {string} p.region      lib/newsletter region key for the weekly picks box, or null
 * @param {string} p.name        the event's name (button label for screen readers)
 */
export default function EventAlertSignup({ slug = null, providerId = null, path, snapshot = null, region = null, name = "", hasAdmissionDetails = false }) {
  // Off until the owner's switch is on: never offer an email we cannot send.
  if (process.env.EVENT_ALERTS_ENABLED !== "1") return null;
  const key = eventAlertKey({ slug, providerId });
  const page = safeEventPath(path);
  if (!key || !page) return null;
  // A cancelled event has nothing left to tell anyone.
  if (isSnapshot(snapshot) && snapshot.status === "cancelled") return null;
  const pitch = hasAdmissionDetails && snapshot?.status === "open" && !snapshot.buyable && !snapshot.free
    ? { head: "Get event updates", sub: "Get an email if the dates or start time change, or the event is cancelled." }
    : alertPitch(snapshot);
  const free = isSnapshot(snapshot) && snapshot.free === true;
  const buttonLabel = free ? "Get event updates" : "Get alerts";
  const weeklyRegion = normalizeRegion(region);
  const id = `wf-alerts-${key.replace(/[^a-z0-9]/gi, "").slice(-24)}`;
  return (
    <section className="wf-alerts" id="event-alerts" data-event-alerts={key} aria-labelledby={`${id}-h`}>
      <style dangerouslySetInnerHTML={styleHtml(CSS)} />
      <div className="wf-alerts-in">
        <div className="wf-alerts-top">
          <div className="wf-alerts-ico"><Bell /></div>
          <div>
            <p className="wf-alerts-k">Get alerts</p>
            <h2 className="wf-alerts-h" id={`${id}-h`}>{pitch.head}</h2>
            <p className="wf-alerts-p">{pitch.sub}</p>
          </div>
        </div>
        <details>
          <summary aria-label={`${buttonLabel}${name ? " for " + name : ""}`}><Bell size={18} /> {buttonLabel}</summary>
          <form method="post" action="/api/event-alerts/subscribe">
            <input type="hidden" name="key" value={key} />
            <input type="hidden" name="path" value={page} />
            <input type="hidden" name="source" value="event_page" />
            {free ? <input type="hidden" name="consent_version" value={FREE_EVENT_ALERT_CONSENT_VERSION} /> : null}
            {weeklyRegion ? <input type="hidden" name="region" value={weeklyRegion} /> : null}
            <div className="wf-alerts-hp" aria-hidden="true">
              <label>Leave this empty<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
            </div>
            <label htmlFor={`${id}-email`} className="wf-alerts-hp">Email address</label>
            <input id={`${id}-email`} type="email" name="email" required autoComplete="email" inputMode="email" placeholder="you@email.com" />
            {weeklyRegion ? (
              <label className="wf-alerts-weekly">
                <input type="checkbox" name="weekly" value="1" defaultChecked />
                <span>{CONSENT_TEXT}</span>
              </label>
            ) : null}
            <button type="submit">Turn on alerts</button>
          </form>
          <p className="wf-alerts-fine">{free ? FREE_EVENT_ALERT_CONSENT_TEXT : ALERT_CONSENT_TEXT} <a href="/privacy">Privacy</a></p>
        </details>
      </div>
    </section>
  );
}
