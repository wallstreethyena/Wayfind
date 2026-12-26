// app/components/siteFeedbackDock.js: the shared, SERVER-RENDERABLE half of the
// public-page Feedback control (app/components/SiteFeedback.js).
//
// Phone document pages lay out as a column: #wf-scroll scrolls and the Feedback
// control sits in a bar under it (the body:has(.wf-site-feedback-doc) rules
// below). That layout has to be there from the FIRST paint. When it only arrived
// with the lazily loaded control (about 5 s into a throttled phone load), the
// browser switched the page's scroll container mid-load: every text block was
// laid out again, Chrome re-timed LCP to that moment (event page titles: 1.0 s
// -> 5-6 s in the Dec 26 phone lab, the field "h1" LCP group) and a reader who
// had started scrolling was thrown back to the top. SiteFeedbackEntry renders
// FeedbackDockShell on the server and while the control loads; the control then
// takes its place with the same box, so nothing moves.
import { styleHtml } from "../../lib/styleHtml.js";

// An allowlist keeps account, operational, and future private routes out of
// this public-page control. Home already has feedback beside search/footer.
const PUBLIC_ROUTES = new Set([
  "guides", "p", "places", "restaurants", "nightlife", "things-to-do",
  "eat", "culture", "beaches", "best-beaches", "beach-conditions",
  "best-of", "hidden-gems", "date-night", "family", "tonight", "budget",
  "worth-the-drive", "seasonal", "summer-picks", "quick-bite", "nearby",
  "trending", "trending-now", "events", "florida-events", "florida",
  "creators", "partners", "go", "r", "l", "s", "about",
  "how-wayfind-ranks", "editorial-policy",
]);

export function feedbackPathname(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return null;
  const path = value.split(/[?#]/, 1)[0].replace(/\/+$/, "") || "/";
  if (path === "/partners") return null;
  return PUBLIC_ROUTES.has(path.split("/")[1]) ? path : null;
}

export const SITE_FEEDBACK_CSS = `
.wf-site-feedback-trigger{position:fixed;right:max(10px,env(safe-area-inset-right));bottom:calc(104px + env(safe-area-inset-bottom));z-index:950;min-height:36px;padding:8px 12px;border:1px solid #2D3748;border-radius:999px;background:#161B22;color:#CBD5E1;font:700 12px var(--wf-sans,sans-serif);box-shadow:0 3px 14px rgba(0,0,0,.2);cursor:pointer}
/* One Feedback control per screen: the place sheet mounts its own in-flow
   trigger ([data-detail-feedback]), so the floating pill steps aside. */
body:has([data-detail-feedback]) .wf-site-feedback-dock{display:none}
.wf-site-feedback-trigger:focus-visible,.wf-site-feedback-close:focus-visible{outline:2px solid #F97316;outline-offset:3px}
.wf-site-feedback-panel{position:fixed;right:max(10px,env(safe-area-inset-right));bottom:calc(104px + env(safe-area-inset-bottom));z-index:951;width:min(390px,calc(100vw - 20px - env(safe-area-inset-left) - env(safe-area-inset-right)));max-height:calc(100dvh - 132px - env(safe-area-inset-top) - env(safe-area-inset-bottom));overflow:auto;overscroll-behavior:contain;box-sizing:border-box;padding:12px;border:1px solid #2D3748;border-radius:16px;background:#161B22;color:#F1F5F9;box-shadow:0 10px 38px rgba(0,0,0,.4);font-family:var(--wf-sans,sans-serif)}
.wf-site-feedback-panel-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:4px;padding-left:4px}
.wf-site-feedback-panel-head h2{margin:0;font-size:14px;font-weight:700}
.wf-site-feedback-close{min-width:36px;min-height:36px;padding:5px;background:none;border:0;border-radius:8px;color:#CBD5E1;font:inherit;font-size:20px;cursor:pointer}
.wf-site-feedback-panel input,.wf-site-feedback-panel textarea{font-size:16px!important}
/* Phone documents: the trigger leaves the overlay and sits in a bar under
   #wf-scroll. Copy, bylines, chips, CTAs and disclosures scroll above it and
   their boxes cannot intersect the button. The in-app shell (/p) keeps the
   fixed control, which clears that shell's own tab bar. */
@media(max-width:520px){
  body:has(.wf-site-feedback-doc){display:flex;flex-direction:column;height:100dvh;max-height:100dvh;overflow:hidden}
  body:has(.wf-site-feedback-doc) #wf-scroll{flex:1 1 auto;min-height:0;overflow-x:clip;overflow-y:auto;-webkit-overflow-scrolling:touch}
  body:has(.wf-site-feedback-doc) .wf-site-feedback-dock{flex:0 0 auto;display:flex;justify-content:flex-end;align-items:center;padding:8px 12px calc(8px + env(safe-area-inset-bottom));background:#040810;border-top:1px solid #1F2937}
  body:has(.wf-site-feedback-doc) .wf-site-feedback-trigger{position:static;right:auto;bottom:auto;min-height:40px;min-width:44px;box-shadow:none}
  body:has(.wf-site-feedback-doc) .wf-site-feedback-panel{left:8px;right:8px;bottom:calc(60px + env(safe-area-inset-bottom));width:auto;max-height:calc(100dvh - 84px - env(safe-area-inset-top) - env(safe-area-inset-bottom));padding:9px}
}
`;

export function feedbackReservesSpace(pathname) {
  // /p renders the app shell (bottom nav). Every other public route is a
  // document the floating control was covering.
  return pathname !== "/p" && !pathname.startsWith("/p/");
}

// Same dock, same trigger box and the same CSS as the live control, but inert:
// it only holds the layout until the control's code arrives. aria-hidden, so a
// screen reader never meets a "Feedback" label that does nothing yet.
export function FeedbackDockShell({ path }) {
  if (!path) return null;
  const doc = feedbackReservesSpace(path);
  return (
    <>
      <style dangerouslySetInnerHTML={styleHtml(SITE_FEEDBACK_CSS)} />
      <div className="wf-site-feedback-dock" data-feedback-shell="">
        <span className={"wf-site-feedback-trigger" + (doc ? " wf-site-feedback-doc" : "")} aria-hidden="true" style={{ display: "inline-flex", alignItems: "center", boxSizing: "border-box", cursor: "default" }}>Feedback</span>
      </div>
    </>
  );
}
