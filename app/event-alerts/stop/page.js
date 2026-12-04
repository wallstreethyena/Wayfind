// /event-alerts/stop — the "Stop alerts for this event" link in every alert
// email (2026-12-04).
//
// Opening this page changes nothing: mail scanners pre-open links, and a GET
// that unsubscribed would drop real readers. The reader presses one button (a
// plain form post to /api/event-alerts/unsubscribe, no JavaScript). Mail apps
// that support one-click use the List-Unsubscribe header and never need it.
import { isAlertToken } from "../../../lib/eventAlerts.js";

export const metadata = {
  title: "Stop event alerts | Wayfind",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

const S = {
  page: { background: "#0D1117", color: "#E6EDF3", minHeight: "100dvh", padding: "56px 16px 80px", fontFamily: "var(--wf-sans)", boxSizing: "border-box" },
  card: { maxWidth: 520, margin: "0 auto", padding: "28px 22px", borderRadius: 18, border: "1px solid #243040", background: "rgba(255,255,255,.03)", textAlign: "center" },
  h1: { fontSize: 24, fontWeight: 800, color: "#F1F5F9", margin: "0 0 10px", lineHeight: 1.25 },
  p: { fontSize: 15, lineHeight: 1.6, color: "#C9D1D9", margin: "0 0 18px" },
  btn: { display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: 48, background: "#F97316", color: "#0D1117", fontWeight: 800, fontSize: 15, padding: "0 22px", borderRadius: 12, border: "none", cursor: "pointer", textDecoration: "none" },
  link: { color: "#F0883E", fontWeight: 700 },
};

export default async function StopAlerts({ searchParams }) {
  const sp = (await searchParams) || {};
  const done = sp.done;
  if (done === "1") {
    return (
      <main style={S.page} className="wf-page-canvas"><div style={S.card}>
        <h1 style={S.h1}>Alerts are off</h1>
        <p style={S.p}>You won&apos;t get more emails about this event. You can turn alerts back on from its page anytime.</p>
        <a href="/florida-events" style={S.btn}>See Florida events</a>
      </div></main>
    );
  }
  if (done === "invalid" || done === "error" || !isAlertToken(sp.t)) {
    return (
      <main style={S.page} className="wf-page-canvas"><div style={S.card}>
        <h1 style={S.h1}>{done === "error" ? "Something went wrong" : "This link didn't work"}</h1>
        <p style={S.p}>
          {done === "error" ? "Please try the link again in a minute." : "Use the stop link at the bottom of any alert email."}{" "}
          Or email <a href="mailto:hello@gowayfind.com?subject=Stop%20event%20alerts" style={S.link}>hello@gowayfind.com</a> and we&apos;ll turn them off.
        </p>
        <a href="/" style={S.btn}>Back to Wayfind</a>
      </div></main>
    );
  }
  return (
    <main style={S.page} className="wf-page-canvas"><div style={S.card}>
      <h1 style={S.h1}>Stop alerts for this event?</h1>
      <p style={S.p}>You&apos;ll stop getting emails when tickets or dates change for this event. Other alerts stay on.</p>
      <form method="post" action="/api/event-alerts/unsubscribe">
        <input type="hidden" name="t" value={sp.t} />
        <button type="submit" style={S.btn}>Stop alerts</button>
      </form>
    </div></main>
  );
}
