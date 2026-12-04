// /event-alerts/on — where the no-JavaScript "Get alerts" form lands (2026-12-04).
import { safeReturnPath } from "../../../lib/newsletter.js";

export const metadata = {
  title: "Alerts are on | Wayfind",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

const S = {
  page: { background: "#0D1117", color: "#E6EDF3", minHeight: "100dvh", padding: "56px 16px 80px", fontFamily: "var(--wf-sans)", boxSizing: "border-box" },
  card: { maxWidth: 520, margin: "0 auto", padding: "30px 22px", borderRadius: 20, border: "1px solid #2A3646", background: "linear-gradient(160deg, rgba(249,115,22,.14), rgba(255,255,255,.03) 55%)", textAlign: "center" },
  bell: { width: 56, height: 56, margin: "0 auto 14px", borderRadius: 999, background: "#F97316", color: "#0D1117", display: "flex", alignItems: "center", justifyContent: "center" },
  h1: { fontSize: 26, fontWeight: 800, color: "#F1F5F9", margin: "0 0 10px", lineHeight: 1.2 },
  p: { fontSize: 15, lineHeight: 1.6, color: "#C9D1D9", margin: "0 0 18px" },
  btn: { display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: 48, background: "#F97316", color: "#0D1117", fontWeight: 800, fontSize: 15, padding: "0 22px", borderRadius: 12, textDecoration: "none" },
};

function Bell() {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

export default async function AlertsOn({ searchParams }) {
  const sp = (await searchParams) || {};
  const back = safeReturnPath(sp.back);
  if (sp.error) {
    const msg = sp.error === "bad_email" ? "That email address doesn't look right. Please check it and try again."
      : sp.error === "too_many" ? "This address already has the most alerts we allow. Stop one from the link in any alert email, then try again."
        : sp.error === "cancelled" ? "This event has been cancelled, so there is nothing left to alert you about."
          : sp.error === "bad_event" ? "We couldn't tell which event that was. Please go back and try again."
            : "We couldn't save that just now. Please try again in a minute.";
    return (
      <main style={S.page} className="wf-page-canvas">
        <div style={S.card}>
          <h1 style={S.h1}>Almost there</h1>
          <p style={S.p}>{msg}</p>
          <a href={back} style={S.btn}>Go back</a>
        </div>
      </main>
    );
  }
  return (
    <main style={S.page} className="wf-page-canvas">
      <div style={S.card}>
        <div style={S.bell}><Bell /></div>
        <h1 style={S.h1}>Alerts are on</h1>
        <p style={S.p}>
          We&apos;ll email you only when something real changes: tickets go on sale, the dates move, or it sells out or is cancelled.
          {sp.w === "1" ? " Your free weekly picks start this Thursday too." : ""}
        </p>
        <p style={{ ...S.p, fontSize: 13.5, color: "#94A3B8" }}>A confirmation is on its way. Every email has a one click way to stop.</p>
        <a href={back} style={S.btn}>Back to the event</a>
      </div>
    </main>
  );
}
