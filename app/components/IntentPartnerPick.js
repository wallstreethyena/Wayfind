"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { commerceHref, emitCommerce, mintClickId, pageKeyFromPath } from "../../lib/commerce";
import { safeLocalStorage } from "../../lib/safeStorage.js";
import { resolvedIntentPartnerPicks, fetchPartnerInventory, qualifyPartnerInventory, PARTNER_INVENTORY_CANDIDATE_COUNT, PARTNER_RAIL_RENDER_LIMIT } from "../../lib/intentPartnerPicks";
import { rankExperiences, experienceWayfindScore } from "../../lib/experiencesData";
import { C, PlaceScoreChip } from "./kit";
import { discountDepthBonus, timeOfDayBonus } from "../../lib/experienceNowRank";
import { siteHourFloat } from "../../lib/nowContext";
import { usePhotoSrcFilter } from "./photoPolicyContext";
import CardPhoto from "./CardPhoto.js";
import { AFFILIATE_DISCLOSURE_TEXT } from "../../lib/affiliateDisclosure.js";
import { eventCategoryArt } from "../../lib/eventCategoryArt";
import { railSearchOfferId, viatorRailFallback } from "../../lib/viatorRailFallback";

const disclosureVersion = "partner-rail-v2";

const DEAL_CATEGORIES = Object.freeze({
  "date-night": ["more"],
  family: ["attractions"],
  tonight: ["more"],
  "worth-the-drive": ["attractions"],
  "hidden-gems": [],
  budget: ["more", "attractions"],
  "best-of": ["attractions", "more"],
});

// noSpend (evergreen landing towns): a deal's own Google ref is read as a free probe (nospend=1), never bought.
const dealImage = (deal, noSpend) => deal?.image || (deal?.photoRef ? `/api/photo?ref=${encodeURIComponent(deal.photoRef)}&g=2&w=600${noSpend ? "&nospend=1" : ""}` : "");
// v6.90 — owner: "make sure they are displayed by rating and discount, point
// based on the activity time of today — something great that is not the best
// time of the day should show lower in ranking." Rating/quality stays the
// base term (untouched below); discountDepthBonus and timeOfDayBonus are
// small, capped, order-only additions layered on top — see
// lib/experienceNowRank.js for why they're safe next to the pay-for-
// placement rule and scripts/test-experience-now-rank.mjs for the proof.
// Unrated inventory (base < 0) is left exactly as unrated: no bonus can pull
// a card with no real evidence ahead of one that has it.
const evidenceScore = (pick, hour) => {
  const explicit = Number(pick?.quality10 || 0);
  const base = explicit > 0 ? explicit : (() => {
    const rating = Number(pick?.rating || 0);
    const reviews = Number(pick?.reviews || 0);
    // Same defect the browse rail had (2026-08-05): `rating * 2 + log10(reviews)`
    // lets rating dominate, so a 5.0 from three reviewers outranked a 4.7 from
    // two thousand. experienceWayfindScore is the Bayesian blend that weights
    // review DEPTH; /10 puts it on the same 0-10 scale as quality10 above and
    // the capped bonuses below. Unrated inventory keeps its -1 sentinel.
    return rating > 0 && reviews > 0 ? experienceWayfindScore({ rating, reviews }) / 10 : -1;
  })();
  if (base < 0) return base;
  const text = [pick?.title, pick?.eyebrow, pick?.discount, pick?.badge].filter(Boolean).join(" ");
  return base + discountDepthBonus(pick?.discount || pick?.badge || pick?.eyebrow || "") + timeOfDayBonus(text, hour);
};

export default function IntentPartnerPick({ city, intent, inventory, initialInventory, accent = "#F97316", lat, lng, couponIntent, onOpenCoupons, onLog, photoNoSpend, curatedOnly = false, curatedOfferIds, compactStyles = false, priorityFirst = false }) {
  const [networkDeals, setNetworkDeals] = useState([]);
  // HYDRATION-SAFE TIME-OF-DAY (2026-09-29). The order below folds in
  // siteHourFloat() — the hour it is RIGHT NOW. Once this rail is server-rendered
  // (ISR: rendered hours before the visitor arrives) the server's hour and the
  // browser's hour differ, so ordering by the live hour on the first render would
  // hand React different markup than the HTML it is hydrating. The first render
  // (server AND hydration) therefore orders with NO hour (`null` -> no bonus), and
  // the time-of-day term is applied right after mount, which is when this rail
  // used to order anyway (it was empty until its fetch landed).
  const [hour, setHour] = useState(null);
  useEffect(() => { setHour(siteHourFloat()); }, []);
  // 2026-09-30 — under a PhotoPolicyProvider (guides) a card whose only image
  // is a Google photo (a network deal's venue photo via /api/photo) is left
  // out, exactly like any other imageless pick: the card has no room for
  // Google's required visible credit. Partner-supplied product images are
  // unaffected.
  const photoSrcFilter = usePhotoSrcFilter();
  // SELF-SUPPLY (2026-08-02, audit F2). `inventory` is where every pick's IMAGE
  // comes from, and a pick without an image is dropped below — so a caller that
  // could not run IntentPageClient's fetch got a rail that resolved its curated
  // picks correctly and then rendered nothing at all. Measured before this
  // existed: 18 of 18 guide pages. Mounting the rail on the surfaces that
  // actually carry traffic required the component to be able to feed itself.
  //
  // A caller that DOES supply inventory is untouched: IntentPageClient still
  // wins and this fetch never fires, so the capability is added without
  // changing the path that already worked.
  //
  // `initialInventory` (2026-09-29) is the SERVER seed from lib/landingRails.js:
  // the OWNED wf_experiences leg of that same fetch (free Supabase read — the
  // live /api/viator/tours + curated legs are paid provider calls and are NOT run
  // at render). It is a first-paint seed only: the fetch below still runs and its
  // answer wins, so the settled rail is what it always was; if that refresh comes
  // back empty the seed is kept rather than blanking a rail that already
  // rendered. Links are unchanged (commerceHref -> /api/commerce/go).
  const seededInventory = Array.isArray(initialInventory) && initialInventory.length ? initialInventory : null;
  const [selfInventory, setSelfInventory] = useState(seededInventory);
  const [inventorySettled, setInventorySettled] = useState(false);
  const suppliedInventory = Array.isArray(inventory) && inventory.length ? inventory : null;
  useEffect(() => {
    if (curatedOnly || suppliedInventory || !city || !intent) return;
    let dead = false;
    setInventorySettled(false);
    fetchPartnerInventory(city, intent).then((rows) => {
      if (dead) return;
      if (!(seededInventory && !(Array.isArray(rows) && rows.length))) setSelfInventory(rows);
      setInventorySettled(true);
    }).catch(() => { if (!dead) setInventorySettled(true); });
    return () => { dead = true; };
  }, [city, intent, suppliedInventory, curatedOnly]); // seededInventory is a mount-time prop; deliberately not a dependency
  // Curated placements use only reviewed products with their own artwork.
  // Switching modes must also exclude already-loaded enrichment immediately.
  const activeInventory = curatedOnly ? [] : suppliedInventory || selfInventory || [];

  useEffect(() => {
    const categories = DEAL_CATEGORIES[intent] || [];
    if (curatedOnly || !categories.length || !Number.isFinite(lat) || !Number.isFinite(lng)) { setNetworkDeals([]); return; }
    let dead = false;
    const geo = `&lat=${Number(lat).toFixed(3)}&lng=${Number(lng).toFixed(3)}`;
    Promise.all(categories.map((category) => fetch(`/api/deals?category=${encodeURIComponent(category)}${geo}`).then((response) => response.ok ? response.json() : null, () => null)))
      .then((payloads) => {
        if (dead) return;
        const rows = [];
        for (const payload of payloads) {
          for (const rail of (payload && Array.isArray(payload.rails) ? payload.rails : [])) {
            for (const deal of (Array.isArray(rail.items) ? rail.items : [])) {
              const image = dealImage(deal, photoNoSpend);
              if (!image) continue;
              rows.push({
                offerId: String(deal.id || ""), provider: deal.provider || "undercover_tourist",
                merchant: deal.providerLabel || "Undercover Tourist", eyebrow: deal.discount || deal.badge || rail.label || "Verified offer",
                title: deal.title, image, discount: deal.discount || "", badge: deal.badge || "",
                quality10: Number(deal.quality10 || 0) || 0, kind: "network-deal",
                // v8.29.4 — the venue's own rating/reviews, resolved server-side
                // from wf_inventory (lib/dealsData.js mergeVenueScores). Without
                // these the Undercover Tourist cards next to a Viator card had
                // no score, no price and no duration, so the whole metadata row
                // was suppressed and they rendered with a blank gap.
                rating: Number(deal.rating || 0) || 0, reviews: Number(deal.reviews || 0) || 0,
              });
            }
          }
        }
        setNetworkDeals(rows);
      });
    return () => { dead = true; };
  }, [intent, lat, lng, curatedOnly]);

  const [localCoupons, setLocalCoupons] = useState([]);
  useEffect(() => {
    if (curatedOnly || !couponIntent) { setLocalCoupons([]); return; }
    let dead = false;
    const known = Number.isFinite(lat) && Number.isFinite(lng);
    Promise.all([
      import("../../lib/coupons"),
      known ? import("../../lib/dealSheet") : Promise.resolve(null),
      known ? import("../../lib/orderInFeatured") : Promise.resolve(null),
    ]).then(([couponsMod, dealSheetMod, orderMod]) => {
      if (dead) return;
      const metro = known && orderMod ? orderMod.nearestMetro(lat, lng) : null;
      const items = couponsMod.couponsForIntent(couponIntent).filter((coupon) => {
        if (!known || !dealSheetMod) return true;
        const scope = dealSheetMod.dealScope(coupon);
        return scope.kind !== "metro" || scope.metro === metro;
      }).map((coupon) => ({
        offerId: coupon.id, provider: coupon.commerce?.provider || "clipp", merchant: coupon.business,
        eyebrow: coupon.badge || "Verified deal", title: coupon.title, image: coupon.image || "",
        discount: coupon.badge || "", coupon, kind: "coupon",
      })).filter((pick) => pick.image);
      setLocalCoupons(items);
    }).catch(() => { if (!dead) setLocalCoupons([]); });
    return () => { dead = true; };
  }, [couponIntent, lat, lng, curatedOnly]);

  const picks = useMemo(
    // One rail carries both the editor-curated products and the remaining
    // verified local inventory. The selector dedupes offer ids and titles;
    // the shared score ordering puts the strongest evidence first and leaves
    // unrated products after every score-bearing product. Ask for a 40–50
    // candidate window, then keep the best PARTNER_RAIL_RENDER_LIMIT after
    // qualification so a dead/imageless/duplicate row cannot pad the rail.
    () => {
      const bookable = rankExperiences(resolvedIntentPartnerPicks(city, intent, qualifyPartnerInventory(activeInventory), PARTNER_INVENTORY_CANDIDATE_COUNT));
      const seen = new Set();
      return [...bookable, ...(curatedOnly ? [] : networkDeals), ...localCoupons].filter((pick) => {
        if (curatedOnly && Array.isArray(curatedOfferIds) && !curatedOfferIds.includes(pick.offerId)) return false;
        const key = `${pick.provider}:${pick.offerId}`;
        const titleKey = String(pick.title || "").trim().toLowerCase();
        if (!pick.image || !photoSrcFilter(pick.image)) return false;
        if (!pick.offerId || !pick.provider || pick.link_ok === false) return false;
        if (seen.has(key) || (titleKey && seen.has(titleKey))) return false;
        seen.add(key);
        if (titleKey) seen.add(titleKey);
        return true;
      }).sort((a, b) => evidenceScore(b, hour) - evidenceScore(a, hour)).slice(0, PARTNER_RAIL_RENDER_LIMIT);
    },
    [city, intent, activeInventory, networkDeals, localCoupons, hour, photoSrcFilter, curatedOnly, curatedOfferIds]
  );
  const shown = useMemo(() => {
    if (picks.length || curatedOnly || !inventorySettled) return picks;
    const choice = viatorRailFallback({ items: [], query: city, providerState: "zero_candidates" });
    const offerId = railSearchOfferId(city);
    const image = eventCategoryArt("tours");
    if (!choice.partner || !offerId || !image || !photoSrcFilter(image)) return picks;
    return [{ offerId, provider: choice.partner, merchant: choice.label, title: choice.label, image, eyebrow: "Bookable experience", kind: "experience" }];
  }, [picks, curatedOnly, inventorySettled, city, photoSrcFilter]);
  const rootRef = useRef(null);
  const railRef = useRef(null);
  const seenRef = useRef(new Set());

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    rail.scrollLeft = 0;
  }, [city, intent]);

  useEffect(() => {
    const root = rootRef.current;
    if (!shown.length || !root || typeof IntersectionObserver === "undefined") return;
    const byId = new Map(shown.map((pick) => [pick.offerId, pick]));
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const offerId = entry.target?.getAttribute?.("data-offer-id") || "";
        const pick = byId.get(offerId);
        if (!pick || !entry.isIntersecting || entry.intersectionRatio < 0.5 || seenRef.current.has(offerId)) continue;
        seenRef.current.add(offerId);
        const ctx = {
          surface: "intent_partner_rail",
          provider: pick.provider,
          merchant: pick.merchant,
          offer_id: pick.offerId,
          city_id: city,
          category: intent,
          content_id: intent,
          disclosure_version: disclosureVersion,
        };
        try { emitCommerce("commerce_impression", ctx); } catch {}
        try { emitCommerce("disclosure_viewed", ctx); } catch {}
        try { io.unobserve(entry.target); } catch {}
      }
    }, { threshold: [0.5] });
    root.querySelectorAll("[data-offer-id]").forEach((card) => io.observe(card));
    return () => { try { io.disconnect(); } catch {} };
  }, [shown, city, intent]);

  if (!shown.length) return null;

  return (
    <aside ref={rootRef} data-intent-partner-pick data-intent-partner-rail className={compactStyles ? "wf-ipp-wrap" : undefined} style={compactStyles ? undefined : { margin: "4px 0 14px" }}>
      <div className={compactStyles ? "wf-ipp-head" : undefined} style={compactStyles ? undefined : { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, marginBottom: 8 }}>
        <span className={compactStyles ? "wf-ipp-kicker" : undefined} style={compactStyles ? undefined : { color: C.muted, fontSize: 12, fontWeight: 800, letterSpacing: ".4px", textTransform: "uppercase" }}>Bookable highlights near {city}</span>
        <span className={compactStyles ? "wf-ipp-aff" : undefined} style={compactStyles ? undefined : { color: C.muted, fontSize: 9.5, whiteSpace: "nowrap" }}>Affiliate links</span>
      </div>
      <p className={compactStyles ? "wf-ipp-disc" : undefined} style={compactStyles ? undefined : { margin: "0 0 8px", fontSize: 13, lineHeight: 1.45, color: "#E6EDF3" }}>{AFFILIATE_DISCLOSURE_TEXT}</p>
      <div ref={railRef} aria-label={`Bookable highlights near ${city}`} className={compactStyles ? "wf-ipp-rail" : undefined} style={compactStyles ? { overflowX: "auto", overscrollBehaviorX: "contain" } : { display: "flex", gap: 10, overflowX: "auto", overscrollBehaviorX: "contain", overscrollBehaviorInline: "contain", scrollSnapType: "x proximity", paddingBottom: 4 }}>
        {shown.map((pick, index) => {
          const href = pick.kind === "coupon"
            ? `/coupons?view=clipped&focus=${encodeURIComponent(pick.offerId)}`
            : commerceHref({ provider: pick.provider, offerId: pick.offerId, surface: "intent_partner_rail", contentId: intent });
          if (!href) return null;
          return (
            <a
              key={pick.offerId}
              data-offer-id={pick.offerId}
              data-rank={index + 1}
              data-commerce-owner="IntentPartnerPick"
              href={href}
              target="_blank"
              rel="sponsored noopener nofollow"
              onClick={(event) => {
                if (pick.kind === "coupon") {
                  event.preventDefault();
                  const finish = (saved) => {
                    try { onLog && onLog("coupon_strip_tap", null, { id: pick.offerId, theme: couponIntent, clipped: saved.clipped }); } catch {}
                    if (onOpenCoupons) onOpenCoupons(pick.coupon, { wallet: true, clipped: saved.clipped });
                  };
                  if (typeof window === "undefined") { finish({ clipped: false }); return; }
                  import("../../lib/couponWallet").then((walletMod) => {
                    finish(walletMod.clipCouponToWallet(pick.coupon, safeLocalStorage()));
                  }).catch(() => finish({ clipped: false }));
                  return;
                }
                const clickId = mintClickId();
                // Public discovery routes only (pageKeyFromPath allowlists public
                // routes and never forwards search, hashes, account paths or
                // group/session IDs in a partner campaign).
                const pageKey = typeof window !== "undefined" && window.location && window.location.pathname
                  ? pageKeyFromPath(window.location.pathname)
                  : undefined;
                const clickHref = commerceHref({ provider: pick.provider, offerId: pick.offerId, surface: "intent_partner_rail", contentId: intent, clickId, page: pageKey || undefined });
                if (clickHref && event.currentTarget) event.currentTarget.setAttribute("href", clickHref);
                try {
                  emitCommerce("commerce_cta_clicked", {
                    surface: "intent_partner_rail",
                    provider: pick.provider,
                    merchant: pick.merchant,
                    offer_id: pick.offerId,
                    city_id: city,
                    category: intent,
                    content_id: intent,
                    click_id: clickId,
                    disclosure_version: disclosureVersion,
                  });
                } catch {}
              }}
              className={compactStyles ? "wf-ipp-card" : undefined}
              style={compactStyles ? { flex: "0 0 200px" } : { flex: "0 0 200px", scrollSnapAlign: "start", borderRadius: 12, overflow: "hidden", border: `1px solid ${C.border}`, background: C.card, color: "inherit", textDecoration: "none" }}
            >
              <div data-bookable-card-media aria-hidden="true" className={compactStyles ? "wf-ipp-media" : undefined} style={compactStyles ? { height: 86 } : { position: "relative", height: 86, overflow: "hidden", borderBottom: `1px solid ${C.border}` }}>
                <CardPhoto
                  inLink
                  src={pick.image}
                  alt=""
                  width={200}
                  height={86}
                  loading={priorityFirst && index < 2 ? "eager" : "lazy"}
                  fetchPriority={priorityFirst && index === 0 ? "high" : index >= 2 ? "low" : undefined}
                  decoding={priorityFirst && index === 0 ? "sync" : "async"}
                  onError={(event) => { const card = event.currentTarget.closest("a"); if (card) card.style.display = "none"; }}
                  className={compactStyles ? "wf-ipp-img" : undefined}
                  style={compactStyles ? undefined : { position: "absolute", inset: 0, width: "100%", height: "100%", display: "block", objectFit: "cover" }}
                />
                <span data-partner-badge className={compactStyles ? "wf-ipp-badge" : undefined} style={compactStyles ? undefined : { position: "absolute", top: 7, right: 7, zIndex: 1, padding: "3px 6px", borderRadius: 999, border: "1px solid rgba(255,255,255,.24)", background: "rgba(7,12,20,.82)", backdropFilter: "blur(8px)", color: "#fff", fontSize: 8.5, fontWeight: 800, lineHeight: 1.1, whiteSpace: "nowrap" }}>via {pick.merchant}</span>
              </div>
              <div className={compactStyles ? "wf-ipp-body" : undefined} style={compactStyles ? undefined : { padding: "8px 10px" }}>
                <div className={compactStyles ? "wf-ipp-eyerow" : undefined} style={compactStyles ? undefined : { display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
                  <span className={compactStyles ? "wf-ipp-eye" : undefined} style={compactStyles ? (accent !== "#F97316" ? { color: accent } : undefined) : { color: accent, fontSize: 8.5, fontWeight: 850, letterSpacing: ".45px", textTransform: "uppercase", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{pick.eyebrow}</span>
                </div>
                <div className={compactStyles ? "wf-ipp-title" : undefined} style={compactStyles ? undefined : { color: C.text, fontSize: 12.5, lineHeight: 1.35, fontWeight: 750, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{pick.title}</div>
                {/* v8.29.4 — THE ROW ALWAYS RENDERS. It used to be gated on
                    having a price, a duration or a score, and an Undercover
                    Tourist card has none of the three, so LEGOLAND and Busch
                    Gardens drew a title and then nothing at all. Every card in
                    this rail now states what is true about it: the Wayfind
                    score when the venue is confirmed in inventory, "Bookable"
                    when it is not, and the discount or price beside it. */}
                <div className={compactStyles ? "wf-ipp-meta" : undefined} style={compactStyles ? undefined : { display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap", marginTop: 4 }}>
                    {pick.rating > 0 && pick.reviews > 0 ? <PlaceScoreChip p={{ rating: pick.rating, reviews: pick.reviews }} size={12} /> : <span className={compactStyles ? "wf-ipp-bookable" : undefined} style={compactStyles ? undefined : { fontSize: 10.5, fontWeight: 700, color: C.muted }}>Bookable</span>}
                    {pick.fromPrice || pick.duration || pick.discount ? <span className={compactStyles ? (pick.discount ? "wf-ipp-discprice" : "wf-ipp-price") : undefined} style={compactStyles ? undefined : { color: pick.discount ? "#7DD3A8" : C.muted, fontSize: 11, fontWeight: pick.discount ? 800 : 400 }}>{pick.discount || (pick.fromPrice ? `from $${Math.round(pick.fromPrice)}` : "")}{pick.duration ? ` · ${pick.duration}` : ""}</span> : null}
                </div>
              </div>
            </a>
          );
        })}
      </div>
    </aside>
  );
}
