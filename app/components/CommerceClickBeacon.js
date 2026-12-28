"use client";
// CommerceClickBeacon — measurement for pages whose partner links have no
// other client-side tracking of their own.
//
// WHY THIS EXISTS (2026-09-22 Google Ads audit): /go/florida and
// /florida-events are server components with plain <a href="/api/.../go?...">
// partner links and no client JavaScript. A click on one reached the server
// redirect, which logs provider_redirect_started server-side with no browser
// session and no gclid, so neither PostHog's paid-session funnel nor Google
// Ads could ever see it. $104 of paid clicks, zero recorded conversions.
//
// One delegated listener, mounted once per page (now also on every /guides/*
// route via app/guides/layout.js), fixes that without turning every page into
// a client component: on a click on a link whose VERIFIED destination is one
// of our four partner redirect routes it
//   1. mints a click_id and appends it to /api/commerce/go links when the
//      rendering component has not already claimed the href (see "ownership"
//      below), so the click and the server redirect join on one key;
//   2. records commerce_cta_clicked through emitCommerce (the schema-checked
//      PostHog path every other commerce surface uses) — but ONLY when the
//      component that rendered the link is not already doing that itself;
//   3. forwards a SEPARATE event, `partner_click` (lib/analytics.js
//      PARTNER_CLICK_EVENT), to Google as the single verified Ads
//      conversion.
//
// TWO DEFECTS THE OLD DESIGN HAD, BOTH FIXED HERE (see lib/analytics.js's own
// header comment for the Ads-conversion half of this):
//
//   OWNERSHIP / DOUBLE-COUNTING. Many components already call
//   emitCommerce("commerce_cta_clicked", ...) in their own onClick — that is
//   how the money funnel has always worked. Wherever this beacon used to be
//   mounted, it fired a SECOND, DUPLICATE PostHog commerce_cta_clicked for
//   that same click (measured live: /go/florida's ThemeParkRail is exactly
//   this). An anchor now opts OUT of the beacon's own PostHog emit by
//   carrying `data-commerce-owner="<ComponentName>"` (any non-empty value) —
//   see scripts/test-analytics.mjs's completeness check for the full list of
//   components that must carry it. An owned link still gets forwarded to
//   Google (the Ads signal is not owned by anyone else), it just is not
//   double-recorded to PostHog and the beacon leaves its href alone (the
//   owning component mints and stamps its own click_id).
//
//   WHAT COUNTS AS A CLICK. `planPartnerClick` (lib/partnerClick.js) is the
//   single source of truth for "is this actually one of our four partner
//   routes" — it checks the pathname AND the link's host (this page's own
//   host, or gowayfind.com/www.gowayfind.com), so an absolute link to another
//   host that happens to reuse one of those paths cannot be mistaken for a
//   real hand-off.
//
// SUPPRESSION. Owner/internal browsers and known bots must never contribute a
// click, exactly as lib/track.js already enforces for every other measured
// action. Checked once per click, before any PostHog emit or Google forward.
//
// It renders nothing. Any failure is swallowed: measurement must never block
// the partner hand-off.
import { useEffect } from "react";
import { emitCommerce, mintClickId } from "../../lib/commerce";
import { forwardToGoogle, PARTNER_CLICK_EVENT } from "../../lib/analytics";
import { planPartnerClick, planOrganizerClick, partnerOutboundEvent } from "../../lib/partnerClick";
import { analyticsSuppressionReason } from "../../lib/browserAnalytics";
import { track } from "../../lib/track";
import { syncAdClickCookieFromWindow } from "../../lib/adClickCookie";

// Two clicks on the same partner anchor closer together than this are one
// double-activation, not two intents. Real re-clicks measured in production were
// 2.9 s+ apart; the double-activation was 142 ms.
export const DOUBLE_ACTIVATION_MS = 1000;
const REC_ID_RX = /^rec_[0-9a-f]{32}$/;

// When an impression already minted a rec id, the click id this beacon
// already appends is that rec id once. Later clicks on the same anchor still
// mint a fresh id. No attribute means mintClickId, exactly as before.
function mintFor(anchor, used) {
  return () => {
    try {
      const rec = anchor && anchor.getAttribute && anchor.getAttribute("data-wf-rec-id");
      if (REC_ID_RX.test(rec || "") && !used.has(anchor)) {
        used.add(anchor);
        return rec;
      }
    } catch (e) {}
    return mintClickId();
  };
}

function suppressed() {
  try {
    if (typeof window === "undefined") return true;
    if (window.__WF_ANALYTICS_SUPPRESSED) return true;
    return !!analyticsSuppressionReason({
      storage: window.localStorage,
      userAgent: window.navigator.userAgent,
      webdriver: window.navigator.webdriver,
    });
  } catch (e) {
    // Fail CLOSED on a suppression check we could not run: an exception here
    // must never let an owner/bot click through as a real conversion.
    return true;
  }
}

// Singleton capture listener: multiple mounted <CommerceClickBeacon> instances
// on the same page (e.g. a page-level beacon plus EventNearbyPicks) share ONE
// document click listener so partner clicks are never double-recorded. The
// earliest mounted beacon supplies the primary fallbackSurface.
const activeBeacons = [];
const lastActivation = new WeakMap();
const baseHrefByAnchor = new WeakMap();
const recUsed = new WeakSet();
let sharedAttached = false;

export function activeBeaconCount() {
  return activeBeacons.length;
}

function handleDocumentClick(ev) {
  try {
    if (suppressed()) return;
    const a = ev.target && ev.target.closest ? ev.target.closest("a[href]") : null;
    if (!a) return;
    const surface = (activeBeacons[0] && activeBeacons[0].surface) || "";
    const pagePath = typeof window !== "undefined" && window.location ? window.location.pathname : "";
    const owned = !!(a.getAttribute && a.getAttribute("data-commerce-owner"));
    // Off-site organizer ticket link the page opted in with
    // data-wf-outbound-ticket="organizer" (e.g. /florida-events/<slug>).
    if (!owned && a.getAttribute("data-wf-outbound-ticket") === "organizer") {
      const org = planOrganizerClick({
        href: a.getAttribute("href"),
        locationHost: typeof window !== "undefined" ? window.location.hostname : "",
        surface,
        contentId: a.getAttribute("data-wf-content-id"),
        mint: mintClickId,
      });
      if (!org) return;
      const t0 = Date.now();
      const l0 = lastActivation.get(a);
      if (l0 !== undefined && t0 - l0 < DOUBLE_ACTIVATION_MS) return;
      lastActivation.set(a, t0);
      try { emitCommerce("commerce_cta_clicked", org.ctx); } catch (e) {}
      return;
    }
    // ONE ACTIVATION, ONE CLICK. A double-click / double-tap lands two DOM
    // click events on the same anchor a few hundred ms apart (measured
    // 2026-10-14: two commerce_cta_clicked, 142 ms apart, SAME click_id,
    // /guides/things-to-do-sarasota). A repeat on the same anchor inside
    // DOUBLE_ACTIVATION_MS is the same intent and is dropped whole (no
    // emit, no Google forward); a later click (> DOUBLE_ACTIVATION_MS)
    // counts as its own independent click and must mint a fresh click_id
    // against the original base href rather than reusing a prior click's
    // rewritten href.
    const nowMs = Date.now();
    const lastMs = lastActivation.get(a);
    if (lastMs !== undefined && nowMs - lastMs < DOUBLE_ACTIVATION_MS) return;
    const currentHref = a.getAttribute("href");
    if (!owned && !baseHrefByAnchor.has(a) && currentHref) {
      baseHrefByAnchor.set(a, currentHref);
    }
    const planHref = !owned && baseHrefByAnchor.has(a) ? baseHrefByAnchor.get(a) : currentHref;
    const plan = planPartnerClick({
      href: planHref,
      owned,
      locationHost: typeof window !== "undefined" ? window.location.hostname : "",
      fallbackSurface: surface,
      pagePath,
      mint: mintFor(a, recUsed),
    });
    if (!plan) return;
    lastActivation.set(a, nowMs);
    try { syncAdClickCookieFromWindow(typeof window !== "undefined" ? window : null); } catch (e) {}
    if (plan.clickId) {
      try {
        a.setAttribute("data-wf-click-id", plan.clickId);
        a.setAttribute("data-wf-click-ts", String(nowMs));
      } catch (e) {}
    }
    if (plan.rewriteHref) {
      try { a.setAttribute("href", plan.rewriteHref); } catch (e) {}
    } else if (plan.pageHref) {
      // Owned link: only the page is added; the owner's onClick, which runs
      // after this capture listener, still mints and stamps its own click_id.
      try { a.setAttribute("href", plan.pageHref); } catch (e) {}
    }
    if (plan.emitPostHog) {
      try {
        let recAttr = "";
        try { recAttr = a.getAttribute("data-wf-rec-id") || ""; } catch (e) { recAttr = ""; }
        emitCommerce("commerce_cta_clicked", REC_ID_RX.test(recAttr)
          ? { ...plan.ctx, click_id: plan.clickId, rec_id: recAttr }
          : { ...plan.ctx, click_id: plan.clickId });
      } catch (e) {}
    }
    // click_id is NOT in forwardToGoogle's allowed param list
    // (lib/analytics.js ALLOWED_PARAM_KEYS) — it never reaches Google, it
    // only steers the dedupe key so one click cannot convert twice.
    try {
      forwardToGoogle(
        PARTNER_CLICK_EVENT,
        { provider: plan.googleParams.provider, surface: plan.googleParams.surface },
        { dedupeKey: "partner_click|" + plan.clickId },
      );
    } catch (e) {}
    // deal_card_outbound is the countable PostHog event for every partner
    // hand-off. partner_click above stays the only Google Ads conversion
    // (deal_card_outbound is analytics-tier, so track() does not convert
    // twice). A guide deal card already emits the same event from its own
    // click handler; firing it here too would double count.
    if (!(a.getAttribute && a.getAttribute("data-deal-card"))) {
      try {
        const outbound = partnerOutboundEvent(plan, {
          href: plan.rewriteHref || planHref,
          pagePath,
        });
        if (outbound) track("deal_card_outbound", outbound);
      } catch (e) {}
    }
  } catch (e) {}
}

export default function CommerceClickBeacon({ surface }) {
  useEffect(() => {
    const entry = { surface: surface || "" };
    activeBeacons.push(entry);
    if (!sharedAttached && typeof document !== "undefined") {
      document.addEventListener("click", handleDocumentClick, true);
      sharedAttached = true;
    }
    return () => {
      const idx = activeBeacons.indexOf(entry);
      if (idx >= 0) activeBeacons.splice(idx, 1);
      if (activeBeacons.length === 0 && sharedAttached && typeof document !== "undefined") {
        document.removeEventListener("click", handleDocumentClick, true);
        sharedAttached = false;
      }
    };
  }, [surface]);
  return null;
}
