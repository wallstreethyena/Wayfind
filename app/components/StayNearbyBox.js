"use client";

// app/components/StayNearbyBox.js — the "Stay nearby" hotel box on every event
// page (owner, 2026-12-04). The href is built on the server
// (lib/stayNearby.stayNearbyLink) and works with scripts off. On a tap the
// click id is minted INTO the href, never at hydration (a pre-minted id is what
// page-scraping bots lift; lib/redirectTrafficClass.js 2026-11-28), and the
// click and the impression are recorded with the same surface the route sends
// to Stay22 as its campaign.
import { createContext, startTransition, useContext, useEffect, useRef, useState } from "react";
import { emitCommerce, mintClickId } from "../../lib/commerce.js";
import { selectedEventStayLink, stayNightLabel } from "../../lib/stayNearby.js";
import { styleHtml } from "../../lib/styleHtml.js";

const CSS = `
.wf-staybox{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px 16px;margin:16px 14px 6px;padding:16px;border-radius:18px;border:1px solid rgba(249,115,22,.28);background:linear-gradient(135deg,rgba(249,115,22,.12),rgba(23,32,46,.6) 60%);min-width:0}
.wf-staybox-copy{min-width:0;flex:1 1 240px}
.wf-staybox-k{margin:0 0 4px;font-size:11px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;color:#F97316}
.wf-staybox-t{margin:0;font-size:18px;font-weight:850;line-height:1.2;color:#F8FAFC;overflow-wrap:anywhere}
.wf-staybox-d{margin:5px 0 0;font-size:13.5px;line-height:1.45;color:#CBD5E1}
.wf-staybox-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:0 18px;border-radius:13px;background:#F97316;border:1px solid #F97316;color:#0D1117;font-size:14.5px;font-weight:850;text-decoration:none;white-space:nowrap;box-shadow:0 10px 26px rgba(249,115,22,.25);transition:transform .15s ease}
.wf-staybox-btn:hover{transform:translateY(-1px)}
.wf-staybox-note{flex:1 1 100%;margin:0;font-size:11.5px;line-height:1.4;color:#94A3B8}
@media (max-width:560px){.wf-staybox{margin:14px 10px 4px;padding:14px}.wf-staybox-btn{width:100%}}
`;

// The shared static page shows the next eligible night. After hydration a
// date-filtered visit can select another confirmed night for BOTH hotel surfaces.
const EventStayContext = createContext(null);
export function ScheduledEventStay({ input, children }) {
  const [choice, setChoice] = useState(null);
  useEffect(() => {
    if (!input) return;
    // The hotel cards stream in a Suspense boundary. Let them hydrate before
    // applying a visit choice so React can reuse the server markup.
    const sync = () => startTransition(() => setChoice({ input, link: selectedEventStayLink(input, window.location) }));
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [input]);
  return <EventStayContext.Provider value={choice && choice.input === input ? choice.link : null}>{children}</EventStayContext.Provider>;
}
export function useEventStayChoice() { return useContext(EventStayContext); }

export default function StayNearbyBox({ href, venue, nights = "", surface, contentId = null }) {
  const choice = useEventStayChoice();
  if (choice) {
    href = choice.href;
    nights = stayNightLabel(choice.dates);
  }
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      try { emitCommerce("commerce_impression", { surface, provider: "stay22", offer_id: contentId || "stay-area", category: "hotels" }); } catch {}
    }, { threshold: [0.5] });
    io.observe(el);
    return () => { try { io.disconnect(); } catch {} };
  }, [surface, contentId]);
  if (!href) return null;
  const place = String(venue || "").trim() || "the venue";
  return (
    <aside className="wf-staybox" data-wf-stay-nearby="1" aria-label={`Hotels near ${place}`} ref={ref}>
      <style dangerouslySetInnerHTML={styleHtml(CSS)} />
      <div className="wf-staybox-copy">
        <p className="wf-staybox-k">Stay nearby</p>
        <p className="wf-staybox-t">Hotels near {place}</p>
        <p className="wf-staybox-d">{nights ? <>{nights}, 2 adults. Change dates on the next page.</> : <>Compare hotels and rentals near {place}.</>}</p>
      </div>
      <a
        className="wf-staybox-btn"
        href={href}
        rel="nofollow sponsored"
        data-commerce-owner="StayNearbyBox"
        onClick={(e) => {
          // Native same-tab leave through our go route; analytics never blocks it.
          const clickId = mintClickId();
          try {
            const a = e.currentTarget;
            const u = new URL(a.getAttribute("href"), window.location.origin);
            u.searchParams.set("click_id", clickId);
            a.setAttribute("href", u.pathname + u.search);
          } catch {}
          try { emitCommerce("commerce_cta_clicked", { surface, provider: "stay22", offer_id: contentId || "stay-area", category: "hotels", click_id: clickId }); } catch {}
        }}
      >
        <span>See hotels nearby</span>
        <span aria-hidden="true">↗</span>
      </a>
      <p className="wf-staybox-note">{nights ? "Opens Booking.com, Expedia or another trusted partner with your dates filled in." : "Opens Booking.com, Expedia or another trusted partner."} We may earn a commission; it never changes our rankings.</p>
    </aside>
  );
}
