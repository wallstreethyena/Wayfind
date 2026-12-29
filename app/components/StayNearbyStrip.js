"use client";

// app/components/StayNearbyStrip.js — the compact "staying over?" line right
// under an event's ticket button (owner, 2026-12-16: hotels and Vrbo homes
// "around this event" so the visitor who found the event can just book).
// The full box (app/components/StayNearbyBox.js) still sits after the map;
// this is the short version where the booking decision is made. Both links go
// through our own /api/*/go routes, built on the server by
// lib/stayNearby.stayOptions. Not sticky, never overlays anything.
import { useEffect, useRef } from "react";
import { homesHrefWithDates } from "../../lib/stayNearby.js";
import { useEventStayChoice } from "./StayNearbyBox.js";
import { emitCommerce, mintClickId } from "../../lib/commerce.js";
import { styleHtml } from "../../lib/styleHtml.js";
import { STAY_NEARBY_CSS } from "../../lib/stayNearbyCss.js";


function onTap(provider, surface, contentId, category) {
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

export default function StayNearbyStrip({ hotelsHref, stayInput = null, homesHref = null, surface, homesSurface = null, contentId = null, place = "", cssLoaded = false, lead = "Staying over?", text = null, hotelsLabel = "Hotels" }) {
  const choice = useEventStayChoice(stayInput);
  if (choice && stayInput) {
    hotelsHref = choice.href;
    if (homesHref) homesHref = homesHrefWithDates(homesHref, choice.dates);
  }
  const ref = useRef(null);
  const partnerHotels = !String(hotelsHref || "").startsWith("/hotels-nearby");
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((x) => x.isIntersecting)) return;
      io.disconnect();
      if (partnerHotels) try { emitCommerce("commerce_impression", { surface, provider: "stay22", offer_id: contentId || "stay-area", category: "hotels" }); } catch {}
      if (homesHref) { try { emitCommerce("commerce_impression", { surface: homesSurface || surface, provider: "vrbo", offer_id: contentId || "vrbo-area", category: "vacation_rentals" }); } catch {} }
    }, { threshold: [0.5] });
    io.observe(el);
    return () => { try { io.disconnect(); } catch {} };
  }, [surface, homesSurface, contentId, homesHref, partnerHotels]);
  if (!hotelsHref) return null;
  const where = String(place || "").trim();
  return (
    <div className="wf-staystrip" data-wf-stay-strip="1" ref={ref}>
      {cssLoaded ? null : <style dangerouslySetInnerHTML={styleHtml(STAY_NEARBY_CSS)} />}
      <p className="wf-staystrip-q"><b>{lead}</b> {text || <>Book a room{where ? <> near {where}</> : " nearby"} before the good ones go.</>}</p>
      <div className="wf-staystrip-a">
        <a className="wf-staystrip-btn" href={hotelsHref} rel="nofollow sponsored" data-commerce-owner="StayNearbyStrip" onClick={onTap("stay22", surface, contentId, "hotels")}>{hotelsLabel} <span aria-hidden="true">{hotelsHref.startsWith("/hotels-nearby") ? "›" : "↗"}</span></a>
        {homesHref ? <a className="wf-staystrip-btn" href={homesHref} rel="nofollow sponsored" data-commerce-owner="StayNearbyStrip" onClick={onTap("vrbo", homesSurface || surface, contentId, "vacation_rentals")}>Vrbo homes <span aria-hidden="true">↗</span></a> : null}
      </div>
    </div>
  );
}
