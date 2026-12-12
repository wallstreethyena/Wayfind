"use client";
// TourStrip — bookable Viator experiences, rendered CLIENT-SIDE (owner build
// order #4). The SSR/build-time read of wf_experiences returned empty (the
// service key is absent at prerender; even the anon read failed to bake in),
// so these revenue strips were silently dark. /api/experiences works at
// runtime (proven by the homepage card), so we fetch there.
//
// 2026-08-04 — THE HREF NO LONGER CARRIES THE PARTNER URL. This rendered
// `href={t.url}`: the raw viator.com product link with `pid=P00320881` readable
// in view-source, on three live surfaces — /things-to-do/[city] and
// /beaches/[city] (both via lib/landing.js) and /best-beaches/[metro]. Four
// were sitting in the DOM of /things-to-do/parrish when this was found.
//
// Same shape that produced ~144 CJ clicks/day against ~50 human visitors on the
// deals rail before that rail moved behind /api/commerce/go: a crawler that
// renders JS and follows the link IS a billable partner click, and sustained 0%
// conversion on automated clicks is account risk, not noise.
//
// WHY THE EXISTING GUARD MISSED IT. check-direct-affiliate-urls DOES walk
// app/components — but it matches LITERAL partner URLs in source, and this URL
// arrives at runtime in a variable. The guard was structurally blind to this
// class; only a DOM check finds it. check-tour-strip-redirect now asserts, by
// rendering the component, that no partner host can reach the markup.
//
// The pid is not lost: /api/commerce/go re-applies withViatorTracking
// server-side (PROVIDERS.viator), so attribution is identical and the handoff
// is ours.
import { useEffect, useRef, useState } from "react";
import SafeImg from "./SafeImg";
import CommerceClickBeacon from "./CommerceClickBeacon";
import { wayfindScore } from "../../lib/google";
import { toDisplayScore } from "../../lib/score";
import { isPerfectScore } from "../../lib/lawfulOrder";
import { prepareTourStripItems } from "../../lib/tourStripItems";
import { commerceHref, emitCommerce, mintClickId, pageKeyFromPath, rankBucket } from "../../lib/commerce";

/**
 * THE href for a strip card. Exported so a guard can CALL it.
 *
 * The row carries `url` — the raw viator.com product link with a live pid. That
 * value must never reach an href (see the header comment); this is the single
 * decision point that converts it into our own redirect, and returning null
 * when there is no offer id is what stops a caller falling back to `t.url`.
 *
 * It is exported rather than inlined because the leak it replaces was invisible
 * to source scanning, and rendering the component in a guard cannot reach the
 * card markup at all — the rows arrive from a useEffect fetch, which does not
 * run under renderToStaticMarkup. A guard that "rendered" the component would
 * inspect an empty string and report success. Calling this is the real check.
 */
export function tourHref(t) {
  const code = t && t.code ? String(t.code).trim() : "";
  if (!code) return null;
  return commerceHref({ provider: "viator", offerId: code, surface: "tour_strip", contentId: code });
}

// SSR SEED (2026-09-29). `initialItems` is the server-prepared list
// (lib/landingRails.js -> prepareTourStripItems over the same owned
// wf_experiences read /api/experiences serves), so the "Book" links exist in the
// crawlable HTML instead of appearing only after a client fetch. It is ONLY a
// first-paint seed: the mount fetch below still runs and its answer wins, exactly
// as before. A failed refresh keeps the seed rather than blanking the strip;
// with no seed (server read failed / dark) behaviour is byte-for-byte the old
// client-only path. Links are unchanged: tourHref -> /api/commerce/go.
//
// ONE OFFER, ONE SLOT (2026-10-01). The strip leaves out the viator products the
// IntentPartnerPick rail on the same page ACTUALLY shows — never ones it was merely
// expected to show ("an experience must not disappear from both locations").
//   first render (server + hydration): `excludeCodes`, the server's prediction
//     (lib/landingRails.js railViatorCodes), so the HTML is deduped and hydrates.
//   after mount: the rail's visible go-links in the DOM, re-read by a
//     MutationObserver whenever the page changes — rail empty, crashed, hidden,
//     refreshed, reordered or navigated away -> the strip follows.
// `initialItems` is the server's UN-excluded pool (up to 12) so a product the rail
// does not show can come back even when the refresh fails; prepareTourStripItems
// excludes, then caps at 4 (backfill). All excluded -> fewer than 2 -> strip hides.
// Read from the DOM, not a pub/sub module: the latter cost the home route its
// 498KB gz budget. Locked by scripts/test-landing-offer-dedupe-runtime.mjs.
const RAIL_LINKS = '[data-commerce-owner="IntentPartnerPick"][href*="provider=viator&"]';
export default function TourStrip({ lat, lng, title, subtitle, waterOnly, initialItems, excludeCodes }) {
  const seeded = Array.isArray(initialItems) && initialItems.length >= 2;
  // { items }: the server pool until the refresh lands, then the raw /api/experiences body.
  const [res, setRes] = useState(seeded ? { items: initialItems } : null);
  const [shown, setShown] = useState(null); // offer ids the rail renders visibly; null until mounted
  const rootRef = useRef(null);
  const seenRef = useRef(new Set());
  useEffect(() => {
    // A string, so an unchanged set is a no-op setState (no render loop).
    const read = () => setShown([...document.querySelectorAll(RAIL_LINKS)].filter((a) => a.offsetParent !== null).map((a) => a.dataset.offerId).join());
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.body, { childList: true, subtree: true, attributes: true }); // attributes: hidden/style/href changes
    return () => mo.disconnect();
  }, []);
  const items = prepareTourStripItems(res, { waterOnly, excludeCodes: shown === null ? excludeCodes : shown.split(",") });
  useEffect(() => {
    const root = rootRef.current;
    if (items.length < 2 || !root || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const code = entry.target?.getAttribute?.("data-offer") || "";
        if (!code || seenRef.current.has(code)) continue;
        seenRef.current.add(code);
        try {
          emitCommerce("commerce_impression", {
            surface: "tour_strip",
            provider: "viator",
            merchant: "Viator",
            category: "tours",
            offer_id: code,
            content_id: code,
            rank_bucket: rankBucket(Number(entry.target.getAttribute("data-rank"))),
          });
        } catch {}
        try { io.unobserve(entry.target); } catch {}
      }
    }, { threshold: [0.5] });
    for (const el of root.querySelectorAll("[data-offer]")) io.observe(el);
    return () => { try { io.disconnect(); } catch {} };
  }, [items.length]);
  useEffect(() => {
    if (!isFinite(lat)) { setRes({}); return; }
    let dead = false;
    const q = new URLSearchParams({ lat: String(lat), lng: String(lng), mi: "60", cat: "all", limit: "12", page: "0" });
    fetch("/api/experiences?" + q.toString()).then((r) => (r.ok ? r.json() : null), () => null).then((res) => {
      if (dead) return;
      if (!res && seeded) return; // failed refresh: keep the server-rendered seed
      // Filter/dedupe/rank lives in lib/tourStripItems.js so the server seed and
      // this refresh cannot diverge (t.code required; never the raw partner URL).
      // The raw body is kept so a later rail change re-runs it with backfill.
      setRes(res || {});
    });
    return () => { dead = true; };
  }, [lat, lng, waterOnly]);
  if (items.length < 2) return null;
  return (
    <section ref={rootRef} style={{ background: "#0B0E15", border: "1px solid #1F2937", borderRadius: 16, padding: "16px 18px", margin: "24px 0 8px" }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 4 }}>
        <h2 style={{ fontSize: 18, fontWeight: 800, color: "#F1F5F9", margin: 0 }}>{title}</h2>
        <span style={{ fontSize: 10, color: "#8B93A1" }}>via Viator</span>
      </div>
      {subtitle ? <p style={{ fontSize: 12.5, color: "#8B93A1", margin: "0 0 12px" }}>{subtitle}</p> : <div style={{ height: 8 }} />}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {items.map((t, i) => {
          const href = tourHref(t);
          if (!href) return null; // no offer id, no link — never the raw partner URL
          return (
          <a
            key={t.code}
            href={href}
            data-offer={t.code}
            data-rank={i + 1}
            data-commerce-owner="TourStrip"
            target="_blank"
            rel="noopener sponsored nofollow"
            onClick={(e) => {
              const clickId = mintClickId();
              try {
                const a = e.currentTarget;
                const raw = a.getAttribute("href") || a.href || "";
                const u = new URL(raw, typeof window !== "undefined" ? window.location.origin : "https://gowayfind.com");
                u.searchParams.set("click_id", clickId);
                if (!u.searchParams.get("page") && typeof window !== "undefined" && window.location && window.location.pathname) {
                  const pk = pageKeyFromPath(window.location.pathname);
                  if (pk) u.searchParams.set("page", pk);
                }
                a.setAttribute("href", u.pathname + u.search);
              } catch {}
              try {
                emitCommerce("commerce_cta_clicked", {
                  surface: "tour_strip",
                  provider: "viator",
                  merchant: "Viator",
                  category: "tours",
                  offer_id: t.code,
                  content_id: t.code,
                  rank_bucket: rankBucket(i + 1),
                  click_id: clickId,
                });
              } catch {}
            }}
            style={{ background: "#10141d", border: "1px solid #1F2937", borderRadius: 14, overflow: "hidden", textDecoration: "none", color: "inherit" }}
          >
            <SafeImg src={t.image} alt="" loading="lazy" icon="🎟️" style={{ width: "100%", height: 92, objectFit: "cover", display: "block" }} />
            <div style={{ padding: "9px 11px 11px" }}>
              <div style={{ fontSize: 12.5, fontWeight: 750, color: "#F1F5F9", lineHeight: 1.35, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{t.title}</div>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "3px 7px", marginTop: 4 }}>
                {t.rating > 0 && t.reviews > 0 ? (() => { const s = toDisplayScore(wayfindScore(t.rating, t.reviews)); return <span style={{ fontSize: 13, fontWeight: 800, color: "#3ee08a" }}>{s}{isPerfectScore(s) ? " \u{1F525}" : ""}<span style={{ fontSize: 10.5, fontWeight: 600, color: "#8B93A1" }}>{` (${Number(t.reviews).toLocaleString()})`}</span></span>; })() : <span style={{ fontSize: 10.5, fontWeight: 700, color: "#8B93A1" }}>New</span>}
                {t.duration ? <span style={{ fontSize: 10.5, color: "#8B93A1" }}>{t.duration}</span> : null}
              </div>
              <div style={{ marginTop: 8, display: "inline-block", background: "#F97316", color: "#0D1117", borderRadius: 999, padding: "5px 12px", fontSize: 11, fontWeight: 800 }}>{Number.isFinite(t.fromPrice) && t.fromPrice > 0 ? `Book from $${Math.round(t.fromPrice)} ↗` : "Book ↗"}</div>
            </div>
          </a>
          );
        })}
      </div>
      <CommerceClickBeacon surface="tour_strip" />
    </section>
  );
}
