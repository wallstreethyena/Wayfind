"use client";

// app/components/StayNearbyBox.js — the "Stay nearby" hotel box on every event
// page (owner, 2026-12-04). The href is built on the server
// (lib/stayNearby.stayNearbyLink) and works with scripts off. On a tap the
// click id is minted INTO the href, never at hydration (a pre-minted id is what
// page-scraping bots lift; lib/redirectTrafficClass.js 2026-11-28), and the
// click and the impression are recorded with the same surface the route sends
// to Stay22 as its campaign.
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { emitCommerce, mintClickId } from "../../lib/commerce.js";
import { homesHrefWithDates, selectedEventStayLink, stayNightLabel } from "../../lib/stayNearby.js";
import { styleHtml } from "../../lib/styleHtml.js";
import { STAY_NEARBY_CSS } from "../../lib/stayNearbyCss.js";


// The shared static page shows the next eligible night. After hydration a
// date-filtered visit can select another confirmed night for BOTH hotel surfaces.
const EventStayContext = createContext(null);
export function ScheduledEventStay({ input, children }) {
  return <EventStayContext.Provider value={input}>{children}</EventStayContext.Provider>;
}

// The lower hotel cards stream in a separate Suspense boundary. Each consumer
// must hydrate with its own server dates before applying the URL selection.
export function useEventStayChoice(stripInput = null) {
  const contextual = useContext(EventStayContext);
  const input = stripInput || contextual;
  const [choice, setChoice] = useState(null);
  useEffect(() => {
    if (!input) return;
    const sync = () => setChoice({ input, link: selectedEventStayLink(input, window.location) });
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [input]);
  return choice && choice.input === input ? choice.link : null;
}

const ICON_HOTEL = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 21V7a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v14"/><path d="M15 11h4a2 2 0 0 1 2 2v8"/><path d="M7 9h4M7 13h4M7 17h4M2 21h20"/></svg>
);
const ICON_HOME = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>
);

// Mint the click id INTO the tapped link (never at hydration) and record the tap.
function tapHandler(provider, surface, contentId, category) {
  return (e) => {
    // Our own hotel cards page is not a partner tap: nothing to attribute yet.
    if (String(e.currentTarget.getAttribute("href") || "").startsWith("/hotels-nearby")) return;
    const clickId = mintClickId();
    try {
      const a = e.currentTarget;
      const u = new URL(a.getAttribute("href"), window.location.origin);
      u.searchParams.set("click_id", clickId);
      a.setAttribute("href", u.pathname + u.search);
    } catch {}
    try { emitCommerce("commerce_cta_clicked", { surface, provider, offer_id: contentId || (provider === "vrbo" ? "vrbo-area" : "stay-area"), category, click_id: clickId }); } catch {}
  };
}

/**
 * The "Stay near <venue>" box: options, not orders. Hotels (Stay22 area link)
 * always; Vrbo whole homes when a verified market covers the place
 * (lib/stayNearby.vacationHomesLink). `extra` is a reserved slot for more
 * trip options (a car rental pick is planned in its own task) rendered as
 * further option cards; it is empty today.
 *
 * `cards` (event pages, owner 2026-12-24 "hotels twice ... feels crowded"):
 * the real hotel cards for the venue. When given, this box IS the one stay
 * section of the page: one heading, the hotel cards, then one compact row with
 * "See all hotels nearby" and the Vrbo homes button. Never draw the hotel
 * cards as a second block next to this box (docs/event-detail-page-standard.md,
 * locked by scripts/test-event-detail-standard.mjs).
 */
export default function StayNearbyBox({ href, venue, nights = "", surface, contentId = null, homes = null, homesSurface = null, kicker = "Make a night of it", title = null, extra = null, cssLoaded = false, cards = null, sectionId = null, sectionName = null }) {
  const choice = useEventStayChoice();
  if (choice) {
    href = choice.href;
    nights = stayNightLabel(choice.dates);
    // Vrbo follows the same picked night as the hotels beside it.
    if (homes && homes.href) homes = { ...homes, href: homesHrefWithDates(homes.href, choice.dates) };
  }
  const ref = useRef(null);
  const hasHomes = Boolean(homes && homes.href);
  const partnerHotels = !String(href || "").startsWith("/hotels-nearby");
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      if (partnerHotels) try { emitCommerce("commerce_impression", { surface, provider: "stay22", offer_id: contentId || "stay-area", category: "hotels" }); } catch {}
      if (hasHomes) { try { emitCommerce("commerce_impression", { surface: homesSurface || surface, provider: "vrbo", offer_id: contentId || "vrbo-area", category: "vacation_rentals" }); } catch {} }
    }, { threshold: [0.5] });
    io.observe(el);
    return () => { try { io.disconnect(); } catch {} };
  }, [surface, contentId, hasHomes, homesSurface, partnerHotels]);
  if (!href) return null;
  const onSite = !partnerHotels;
  const place = String(venue || "").trim() || "the venue";
  const heading = title || (hasHomes ? `Hotels and homes near ${place}` : `Hotels near ${place}`);
  const section = sectionId ? { id: sectionId, "data-event-section": sectionName || undefined, tabIndex: -1 } : {};
  if (cards) {
    return (
      <aside className="wf-staybox wf-staybox-merged" data-wf-stay-nearby="1" data-wf-stay-merged="1" aria-label={heading} ref={ref} {...section}>
        {cssLoaded ? null : <style dangerouslySetInnerHTML={styleHtml(STAY_NEARBY_CSS)} />}
        <p className="wf-staybox-k">{kicker}</p>
        <h2 className="wf-staybox-t">{heading}</h2>
        <p className="wf-staybox-d">{nights ? <>{nights}, 2 adults. Top stays within 12 miles.</> : <>Top stays within 12 miles of {place}.</>}</p>
        {cards}
        <div className="wf-staybox-row">
          <a className="wf-staybox-btn wf-staybox-btn2" data-wf-stay-option="hotels" href={href} rel="nofollow sponsored" data-commerce-owner="StayNearbyBox" onClick={tapHandler("stay22", surface, contentId, "hotels")}>
            <span>{onSite ? "See all hotels nearby" : "Compare hotels on Booking.com"}</span><span aria-hidden="true">{onSite ? "›" : "↗"}</span>
          </a>
          {hasHomes ? (
            <a className="wf-staybox-btn wf-staybox-btn2" data-wf-stay-option="vacation_homes" href={homes.href} rel="nofollow sponsored" data-commerce-owner="StayNearbyBox" onClick={tapHandler("vrbo", homesSurface || surface, contentId, "vacation_rentals")}>
              <span>Vrbo homes {homes.market ? <>around {homes.market}</> : "nearby"}</span><span aria-hidden="true">↗</span>
            </a>
          ) : null}
        </div>
        <p className="wf-staybox-note">Hotels book on Booking.com{hasHomes ? " and homes on Vrbo" : ""}{nights ? " with your dates filled in" : ""}. We may earn a commission; it never changes our rankings.</p>
      </aside>
    );
  }
  return (
    <aside className="wf-staybox" data-wf-stay-nearby="1" aria-label={heading} ref={ref} {...section}>
      {cssLoaded ? null : <style dangerouslySetInnerHTML={styleHtml(STAY_NEARBY_CSS)} />}
      <p className="wf-staybox-k">{kicker}</p>
      <p className="wf-staybox-t">{heading}</p>
      <p className="wf-staybox-d">{nights ? <>{nights}, 2 adults.</> : <>Compare hotels and rentals near {place}.</>}</p>
      <div className="wf-staybox-opts">
        <div className="wf-staybox-opt" data-wf-stay-option="hotels">
          <div className="wf-staybox-oh">
            <span className="wf-staybox-ic">{ICON_HOTEL}</span>
            <div style={{ minWidth: 0 }}>
              <p className="wf-staybox-on">Hotels nearby</p>
              <p className="wf-staybox-os">{onSite ? <>Photos, scores and a booking button for each hotel{nights ? ", set to your night" : ""}.</> : <>Compare hotels on Booking.com{nights ? " for your night" : ""}.</>}</p>
            </div>
          </div>
          <a className="wf-staybox-btn" href={href} rel="nofollow sponsored" data-commerce-owner="StayNearbyBox" onClick={tapHandler("stay22", surface, contentId, "hotels")}>
            <span>See hotels nearby</span><span aria-hidden="true">{onSite ? "›" : "↗"}</span>
          </a>
        </div>
        {homes && homes.href ? (
          <div className="wf-staybox-opt" data-wf-stay-option="vacation_homes">
            <div className="wf-staybox-oh">
              <span className="wf-staybox-ic">{ICON_HOME}</span>
              <div style={{ minWidth: 0 }}>
                <p className="wf-staybox-on">Vacation homes</p>
                <p className="wf-staybox-os">Whole homes {homes.market ? <>around {homes.market}</> : "nearby"} on Vrbo, good for families and groups.</p>
              </div>
            </div>
            <a className="wf-staybox-btn wf-staybox-btn2" href={homes.href} rel="nofollow sponsored" data-commerce-owner="StayNearbyBox" onClick={tapHandler("vrbo", homesSurface || surface, contentId, "vacation_rentals")}>
              <span>See Vrbo homes</span><span aria-hidden="true">↗</span>
            </a>
          </div>
        ) : null}
        {extra}
      </div>
      <p className="wf-staybox-note">Hotels book on Booking.com and homes on Vrbo{nights ? " with your dates filled in" : ""}. We may earn a commission; it never changes our rankings.</p>
    </aside>
  );
}
