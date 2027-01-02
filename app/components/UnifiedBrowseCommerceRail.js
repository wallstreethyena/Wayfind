"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { C, PlaceScoreChip } from "./kit";
import CardPhoto from "./CardPhoto.js";
import { SUBFILTERS, wayfindScore, distMeters } from "../../lib/google";
import { rankExperiences, experienceWayfindScore } from "../../lib/experiencesData";
import { chipCommerce, chipSearchQuery } from "../../lib/browseCommerceMap";
import { chipAffinityBonus } from "../../lib/experienceConcepts";
import { discountDepthBonus, timeOfDayBonus } from "../../lib/experienceNowRank";
import { siteHourFloat } from "../../lib/nowContext";
import { commerceHref, emitCommerce, mintClickId, rankBucket } from "../../lib/commerce";
import { openExternal } from "../../lib/links";
import { resolveBrowseExperienceRows, shouldLiveSearchFallback } from "../../lib/browseExperienceLanes";
import { browseBookableMatches } from "../../lib/browseBookableMatch";
// A park that is shut today sells nothing (lib/parkNotices.js).
import { sellablePartnerPick as placePartnerPick } from "../../lib/parkNotices";
import { crossSellKindFor, daypartCrossSellBonus } from "../../lib/daypartCrossSell";
import { usePinQuarantine } from "../../lib/pinQuarantine";
import { interleaveReserved } from "../../lib/menuReserveSlots";
import { AFFILIATE_DISCLOSURE_TEXT } from "../../lib/affiliateDisclosure.js";
import { eventCategoryArt } from "../../lib/eventCategoryArt";
import { railSearchOfferId, viatorRailFallback } from "../../lib/viatorRailFallback";
const NOLOG = () => {};
// Bumped when the disclosure WORDING below (near the end of the rail) changes,
// so consent evidence ties to the exact text shown, not to "some disclosure
// existed" — same convention as FoodTourRail.DISCLOSURE_VERSION.
const RAIL_DISCLOSURE_VERSION = "browse-rail-v2";
export const BOOKABLE_NEAR_LIMIT = 50;
const RESERVE_LIMIT = 100;
// Lane F, 2026-09-16 — see lib/menuReserveSlots.js for the full rationale.
// MENU_RESERVE is BOTH the number of unscored menu rows guaranteed a slot in
// the visible window AND the size of the untouched top-of-list head before
// reservation starts (so the #1 result is never displaced). Reservation is by
// SOURCE (verified registry inventory with no Wayfind score yet), never by
// provider or payout.
const MENU_RESERVE = 6;
const MENU_RESERVE_CADENCE = 4;
const REQUEST_MS = 15000;
const eligibleExperiences = (rows, cat, sub) => (Array.isArray(rows) ? rows : []).filter((row) => row?.image && row.link_ok !== false && (row.code || row.product_code) && browseBookableMatches(row, cat, sub));

export function UnifiedBrowseCommerceRail({ cat: browseCat = "attractions", sub, includeExperiences = true, initialExperiences, categories = [], places = [], lat, lng, onSave, onLog = NOLOG, radiusMi = 60, city, region }) {
  const plan = chipCommerce(browseCat, sub || "all");
  const cat = plan.catalogParam;
  const [experiences, setExperiences] = useState(() => includeExperiences && !plan.noExperiences && Number.isFinite(lat) && Number.isFinite(lng) ? eligibleExperiences(initialExperiences, browseCat, sub || "all") : []);
  const [expSettled, setExpSettled] = useState(false);
  const [viatorAsked, setViatorAsked] = useState(false);
  const [failedImages, setFailedImages] = useState(() => new Set());
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const pinQ = usePinQuarantine();
  const [deals, setDeals] = useState(null);
  const [menuOffers, setMenuOffers] = useState(null);

  useEffect(() => {
    // Reuse #1272's independent source merge: an empty parent is not done.
    if (!includeExperiences || plan.noExperiences || browseCat === "hotels" || browseCat === "shopping" || !Number.isFinite(lat) || !Number.isFinite(lng)) { setExperiences([]); setViatorAsked(false); setExpSettled(true); return; }
    let dead = false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_MS);
    const seed = eligibleExperiences(initialExperiences, browseCat, sub || "all");
    setExperiences(seed);
    setViatorAsked(true);
    setExpSettled(false);
    setError(false);
    const read = async (url) => {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error("Bookable inventory unavailable");
      const data = await response.json();
      if (data?.dark && data.reason !== "empty") throw new Error("Bookable inventory unavailable");
      return data;
    };
    const liveSearch = async () => {
      if (!city) return [];
      const searchText = chipSearchQuery(browseCat, sub || "all", city);
      const live = await read("/api/viator/tours?q=" + encodeURIComponent(searchText) + "&region=" + encodeURIComponent(region || city) + "&lat=" + encodeURIComponent(lat) + "&lng=" + encodeURIComponent(lng) + "&intent=" + encodeURIComponent(sub || "all"));
      return eligibleExperiences(live?.items, browseCat, sub || "all");
    };
    (async () => {
      try {
        const q = new URLSearchParams({ lat: String(lat), lng: String(lng), mi: "60", cat: cat || "all", limit: String(RESERVE_LIMIT), page: "0", browseCat, browseSub: sub || "all" });
        const response = cat === null ? { items: [] } : await read("/api/experiences?" + q.toString());
        const cachedRows = eligibleExperiences(response?.items, browseCat, sub || "all");
        let rows = resolveBrowseExperienceRows({ includeExperiences, noExperiences: plan.noExperiences, initialExperiences: seed, cachedRows });
        if (shouldLiveSearchFallback({ includeExperiences, noExperiences: plan.noExperiences, initialExperiences, cachedCount: cachedRows.length })) rows = await liveSearch();
        if (!dead) setExperiences(rankExperiences(rows).slice(0, RESERVE_LIMIT));
      } catch { if (!dead) { setError(true); setExperiences([]); } }
      finally { clearTimeout(timer); if (!dead) setExpSettled(true); }
    })();
    return () => { dead = true; clearTimeout(timer); controller.abort(); };
  }, [initialExperiences, includeExperiences, cat, browseCat, sub, lat, lng, city, region, retry]);

  useEffect(() => {
    // The deals lane never consulted `plan`. `categories` is a literal and `sub`
    // was not even in the dep array, so every Activities chip fetched the same
    // theme-park tickets and painted them under a heading naming that chip:
    // "SPA & WELLNESS - BOOKABLE NEAR PARRISH" over LEGOLAND and Busch Gardens,
    // on a live screenshot. The heading comment below already called this exact
    // shape "a bug you can SEE". A chip that declares no bookable catalog now
    // sells nothing here rather than the wrong thing under its own name.
    const chipSellsNothing = !!(sub && sub !== "all" && plan.catalogParam === null);
    // plan.noExperiences (Food, 2026-09-07) belt-and-suspenders: Food already
    // passes categories=[] above, which alone short-circuits this effect, but
    // a future call site that adds a `categories` prop for Food must not
    // silently regain the deals lane on a category declared to sell nothing.
    if ((chipSellsNothing && browseCat !== "hotels") || plan.noExperiences || !categories.length || !Number.isFinite(lat) || !Number.isFinite(lng)) { setDeals([]); return; }
    let dead = false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_MS);
    const geo = "&lat=" + lat.toFixed(3) + "&lng=" + lng.toFixed(3);
    Promise.all(categories.map(async (category) => {
      const response = await fetch("/api/deals?category=" + encodeURIComponent(category) + geo, { signal: controller.signal });
      if (!response.ok) throw new Error("Bookable deals unavailable");
      return response.json();
    })).then((payloads) => {
      if (dead) return;
      const rows = [];
      for (const payload of payloads) for (const rail of (payload && Array.isArray(payload.rails) ? payload.rails : [])) for (const deal of (Array.isArray(rail.items) ? rail.items : [])) rows.push(deal);
      setDeals(rows);
    }).catch(() => { if (!dead) setError(true); }).finally(() => clearTimeout(timer));
    return () => { dead = true; clearTimeout(timer); controller.abort(); };
  }, [categories.join("|"), lat, lng, sub, plan.catalogParam, plan.noExperiences, browseCat, retry]);

  // Lane B — the metro-gated MENU_PARTNER_OFFERS rail (lib/menuPartnerOffers.js
  // via /api/partner/menu-offers). UNLIKE the `places` pin loop below, this does
  // NOT depend on `places`, `categories` or `deals` being populated first — it
  // is keyed only on browseCat:sub and the map center, so a Tiqets museum
  // ticket or a TicketNetwork stadium shows under its browse chip whether or
  // not a place card for that exact venue has loaded nearby. `plan.noExperiences`
  // (Food, 2026-09-07 reversal) skips the fetch entirely — Food gets NO
  // partner rail of any kind, not merely an empty one — and the route itself
  // returns `{ items: [] }` immediately for every other empty-by-law chip
  // (Hotels/Shopping/Spa/Speakeasy/Karaoke), so no second copy of that rule
  // lives here.
  useEffect(() => {
    if (plan.noExperiences || !Number.isFinite(lat) || !Number.isFinite(lng)) { setMenuOffers([]); return; }
    let dead = false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_MS);
    (async () => {
      try {
        const q = new URLSearchParams({ cat: browseCat, sub: sub || "all", lat: String(lat), lng: String(lng) });
        const response = await fetch("/api/partner/menu-offers?" + q.toString(), { signal: controller.signal });
        if (!response.ok) throw new Error("Menu partner offers unavailable");
        const data = await response.json();
        if (!dead) setMenuOffers(Array.isArray(data?.items) ? data.items : []);
      } catch { if (!dead) setMenuOffers([]); }
      finally { clearTimeout(timer); }
    })();
    return () => { dead = true; clearTimeout(timer); controller.abort(); };
  }, [browseCat, sub, lat, lng, plan.noExperiences]);

  // v6.90 — owner: "make sure they are displayed by rating and discount,
  // point based on the activity time of today." Same small, capped, order-
  // only bonuses as IntentPartnerPick.js's evidenceScore, kept in sync so the
  // two mixed-provider rails behave consistently — see
  // lib/experienceNowRank.js. Rating/quality10 stays the base term; unrated
  // deals keep the exact -1 sentinel (sorts last, untouched by any bonus).
  const nowHour = siteHourFloat();
  const cards = useMemo(() => {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];
    const rows = [];
    for (const t of (Array.isArray(experiences) ? experiences : [])) {
      if (!t?.image || t.link_ok === false || !(t.code || t.product_code) || !browseBookableMatches(t, browseCat, sub || "all")) continue;
      const offerId = t.code || t.product_code;
      // THE WAYFIND SCORE, not a second opinion (owner: "they are not being
      // displayed by highest to lowest score", 2026-08-05).
      //
      // rankExperiences() had already ordered these correctly — by
      // experienceWayfindScore, the Bayesian blend that weights review DEPTH.
      // This line then re-sorted them by `rating * 2 + log10(reviews)`, where
      // reviews contribute at most 0.4, so rating dominates and the correct
      // order was destroyed immediately after being computed. Measured:
      //
      //   4.7 with 2000 reviews  ->  Score 94, railBase 9.73  (shown 3rd)
      //   5.0 with 3 reviews     ->  Score 79, railBase 10.06 (shown 1st)
      //
      // A 5.0 from three people outranked a 4.7 from two thousand. Divided by
      // 10 so the 0-100 Score shares the 0-10 scale the deal rows and the
      // capped bonuses already use — the bonuses stay proportionally what they
      // were, and merit still decides the order.
      const base = experienceWayfindScore(t) / 10;
      // chipAffinityBonus is ORDER-ONLY and capped at 0.5 on the same ~0-10
      // scale as `base`. It exists because every Food sub-chip draws from one
      // pool of food tours — Viator sells no "dessert catalogue" — so Dessert
      // used to render the identical list as Food/All. This lets a chocolate
      // tour edge past an EQUALLY-rated generic food tour under Dessert without
      // ever leapfrogging a clearly better one, which is what keeps the owner's
      // "ranked from highest score" true.
      rows.push({ key: `viator:${offerId}`, provider: "viator", merchant: "Viator", offerId, title: t.title, image: t.image, rating: Number(t.rating || 0), reviews: Number(t.reviews || 0), price: t.fromPrice ? `from $${Math.round(t.fromPrice)}` : "", duration: t.duration || "", score: base, rankBonus: timeOfDayBonus(String(t.title || ""), nowHour) + chipAffinityBonus(browseCat, sub || "all", t.title), kind: "experience", distMi: null, coordVerified: false });
    }
    for (const d of (Array.isArray(deals) ? deals : [])) {
      const image = d.image || (d.photoRef ? "/api/photo?ref=" + encodeURIComponent(d.photoRef) + "&g=2&w=600" : "");
      if (!image || !d.id) continue;
      if (!browseBookableMatches(d, browseCat, sub || "all", { kind: "deal" })) continue;
      const dBase = Number(d.quality10 || 0);
      const discountText = d.discount || d.badge || "";
      const dScore = dBase > 0 ? dBase + discountDepthBonus(discountText) + timeOfDayBonus(String(d.title || "") + " " + discountText, nowHour) : -1;
      // ATTRIBUTION, not cosmetics. lib/dealsData.js shapes every row with
      // surface:"deal_rail" baked into the href, because that is where deals
      // were first served. Rendering that href here reported every browse-rail
      // deal click as an intent-rail click, so the two surfaces could not be
      // told apart in any revenue comparison. Same provider, same offer id,
      // same redirect — only the surface tag differs, and it is now the tag of
      // the rail that actually rendered it. Falls back to the server's href if
      // the row somehow lacks a provider, so a re-tag can never lose the link.
      const dealHref = commerceHref({ provider: d.provider, offerId: d.id, surface: "browse_partner_rail", contentId: `${browseCat}:${sub || "all"}` }) || d.href;
      // v8.22 (owner: "some of them have no wayfind score"): a deal matched to
      // a scored place (quality10, the SAME number its rank already uses)
      // now SHOWS that score; a national deal with no place keeps no chip —
      // we never invent a score — and still sorts last.
      rows.push({ key: `${d.provider || "deal"}:${d.id}`, provider: d.provider, merchant: d.providerLabel || "Verified partner", offerId: d.id, title: d.title, image, discount: discountText, score: dBase > 0 ? dBase : -1, rankBonus: dScore - (dBase > 0 ? dBase : -1), quality10: dBase > 0 ? dBase : null, href: dealHref, kind: "deal", distMi: d.coordVerified === true && Number.isFinite(d.distMi) ? d.distMi : null, coordVerified: d.coordVerified === true });
    }
    // Exact, already-loaded place pins add Klook/Tiqets without a new search.
    for (const place of places) {
      if (!Number.isFinite(place?.lat) || !Number.isFinite(place?.lng) || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      const meters = distMeters({ lat, lng }, place);
      if (!Number.isFinite(meters) || meters > 60 * 1609.344) continue;
      const pin = placePartnerPick(place, pinQ);
      if (!pin || !["klook", "tiqets"].includes(pin.provider)) continue;
      const types = [place.primaryType, ...(place.types || [])].join(" ");
      const d = { title: place.name, subcategory: /museum|art_gallery/.test(types) ? "museum" : "theme_parks" };
      if (!browseBookableMatches(d, browseCat, sub || "all", { kind: "deal" })) continue;
      const image = typeof place.photo === "string" ? place.photo : place.photo_url || place.photos?.[0]?._directUri || (place.photos?.[0]?.name ? "/api/photo?ref=" + encodeURIComponent(place.photos[0].name) + "&g=2&w=600" : "");
      if (!image) continue;
      const href = commerceHref({ provider: pin.provider, offerId: pin.offerId, surface: "browse_partner_rail", contentId: `${browseCat}:${sub || "all"}` });
      if (!href) continue;
      const quality10 = Number(place.rating) > 0 ? wayfindScore(place.rating, place.reviews || 0) / 10 : null;
      rows.push({ key: `${pin.provider}:${pin.offerId}`, provider: pin.provider, merchant: pin.merchant, offerId: pin.offerId, title: place.name, image, quality10, score: quality10 ?? -1, rankBonus: 0, href, kind: "deal", distMi: meters / 1609.344, coordVerified: true });
    }
    // Lane B — MENU_PARTNER_OFFERS, independent of `places`/`deals`/`categories`
    // (see the fetch effect above). Same key shape (`${provider}:${offerId}`)
    // as the pin loop just above, so the dedup pass below folds a row this
    // rail already surfaced via a loaded place into one card rather than two.
    for (const m of (Array.isArray(menuOffers) ? menuOffers : [])) {
      if (!m?.image || !m.id || !m.provider) continue;
      // No browseBookableMatches() re-check here, deliberately: unlike the
      // Viator `experiences` and UT `deals` loops above (whose rows are fetched
      // BROADLY and re-classified client-side against free text), the server
      // already scoped this row to the exact `${browseCat}:${sub}` chip via
      // MENU_PARTNER_OFFERS' hand-declared `fits` — see lib/menuPartnerOffers.js
      // and app/api/partner/menu-offers/route.js. `m.subcategory` (the same
      // `cat:sub` key) is asserted below only as a sanity check that the row
      // answers the chip the client is actually rendering, not re-classified.
      if (m.subcategory !== `${browseCat}:${sub || "all"}`) continue;
      const href = commerceHref({ provider: m.provider, offerId: m.id, surface: "browse_partner_rail", contentId: `${browseCat}:${sub || "all"}` });
      if (!href) continue;
      // -1, NEVER 0 or invented: the same "no rating never becomes a fake
      // number" sentinel the deals loop and the pin loop both use above.
      const quality10 = Number.isFinite(m.quality10) && m.quality10 >= 0 ? m.quality10 : null;
      // `source: "menu"` is the ONLY signal interleaveReserved() uses to find a
      // reserved-slot candidate (lib/menuReserveSlots.js) — never provider,
      // never merchant. `distMi` (from menuPartnerOffersFor via this route) is
      // the one fact available to order unscored rows among themselves.
      // `merchant` is the SELLER, exactly as the Viator/deals/pin loops above
      // define it — it prints as the card's "via …" badge and rides in every
      // commerce_impression / commerce_cta_clicked payload. The route's `venue`
      // (MOSI, Amalie Arena) is the place, already the card title; it must
      // never land here (2026-09-16 live check: "via The Dalí Museum").
      // Lane D, 2026-09-22 — the one bonus this loop was missing: every other
      // mixed-provider rail (the Viator/deals loops just above, IntentPartnerPick)
      // already leans order toward the current daypart via
      // lib/experienceNowRank.js's timeOfDayBonus; MENU_PARTNER_OFFERS rows
      // never did, so a theme-park all-day ticket or a sunset cruise sat at the
      // same rank at 9pm as at 9am. daypartCrossSellBonus is the SAME small,
      // capped, order-only shape (see lib/daypartCrossSell.js) keyed off the
      // chip (`browseCat`/`sub`) rather than a title guess, since these rows'
      // titles (venue names) rarely carry a time-of-day word at all.
      rows.push({ key: `${m.provider}:${m.id}`, provider: m.provider, merchant: m.providerLabel || "Verified partner", offerId: m.id, title: m.title, image: m.image, quality10, score: quality10 ?? -1, rankBonus: daypartCrossSellBonus(crossSellKindFor({ cat: browseCat, sub: sub || "all", title: m.title, offerId: m.id }), nowHour), href, kind: "deal", source: "menu", distMi: Number.isFinite(m.sortDistMi) ? m.sortDistMi : (m.coordVerified === true && Number.isFinite(m.distMi) ? m.distMi : null), verifiedDistMi: m.coordVerified === true && Number.isFinite(m.distMi) ? m.distMi : null, coordVerified: m.coordVerified === true });
    }
    const seen = new Set();
    const seenOffers = new Set();
    const sorted = rows.filter((row) => {
      if (failedImages.has(row.image)) return false;
      const name = String(row.title || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      if (seen.has(name) || seenOffers.has(row.key)) return false;
      seen.add(name); seenOffers.add(row.key); return true;
    }).sort((a, b) => b.score - a.score || (b.rankBonus || 0) - (a.rankBonus || 0));
    // Every menu row (source: "menu") sorts last by construction — score -1,
    // never invented — so on a busy chip BOOKABLE_NEAR_LIMIT would cut them
    // entirely. interleaveReserved() guarantees up to MENU_RESERVE of them
    // ride along in the visible window, ordered by distance, WITHOUT
    // reordering a single scored row or ranking anything by commission — see
    // lib/menuReserveSlots.js. This runs strictly after the score sort above.
    const ranked = interleaveReserved(sorted, MENU_RESERVE, MENU_RESERVE_CADENCE).slice(0, BOOKABLE_NEAR_LIMIT);
    if (ranked.length || !expSettled || !viatorAsked || deals == null || menuOffers == null) return ranked;
    const choice = viatorRailFallback({ items: [], query: city, providerState: error ? "upstream_error" : "zero_candidates" });
    const offerId = railSearchOfferId(city);
    const href = choice.partner && offerId ? commerceHref({ provider: choice.partner, offerId, surface: "browse_partner_rail", contentId: `${browseCat}:${sub || "all"}` }) : null;
    const image = eventCategoryArt("tours");
    if (!choice.partner || !offerId || !href || !image) return ranked;
    return [{ key: `${choice.partner}:${offerId}`, provider: choice.partner, merchant: choice.label, offerId, title: choice.label, image, score: -1, rankBonus: 0, href, kind: "deal" }];
  }, [experiences, deals, menuOffers, places, pinQ, failedImages, nowHour, sub, browseCat, lat, lng, expSettled, viatorAsked, error, city]);

  // Partition into three strictly honest buckets:
  //   nearCards   — verified attraction coord <= effectiveRadiusMi ("Bookable near <city>", with distance)
  //   driveCards  — verified attraction coord > effectiveRadiusMi && <= 60 ("Worth the drive, within 60 mi", with distance)
  //   marketCards — no verified attraction coord (Viator unlocated, menu centroid, city-center deal)
  //                 ("More bookable within 60 mi", NO distance shown — never labeled near or "Worth the drive")
  const effectiveRadiusMi = Number.isFinite(Number(radiusMi)) && Number(radiusMi) > 0 ? Math.min(60, Number(radiusMi)) : 60;
  const nearCards = [];
  const driveCards = [];
  const marketCards = [];
  for (const card of cards) {
    const verifiedDist = card.source === "menu" ? card.verifiedDistMi : card.distMi;
    if (card.coordVerified === true && Number.isFinite(verifiedDist)) {
      if (verifiedDist <= effectiveRadiusMi) nearCards.push(card);
      else if (verifiedDist <= 60) driveCards.push(card);
    } else {
      marketCards.push(card);
    }
  }

  const asideRef = useRef(null);
  const laneRef = useRef(null);
  const driveLaneRef = useRef(null);
  const marketLaneRef = useRef(null);
  const laneSig = (cards.length && cards[0].key) || "";
  useEffect(() => { const el = laneRef.current; if (el) el.scrollLeft = 0; }, [browseCat, sub, laneSig]);
  useEffect(() => { const el = driveLaneRef.current; if (el) el.scrollLeft = 0; }, [browseCat, sub, laneSig]);
  useEffect(() => { const el = marketLaneRef.current; if (el) el.scrollLeft = 0; }, [browseCat, sub, laneSig]);

  // commerce_impression, once per offer per view — the IntentPartnerPick /
  // FoodTourRail pattern. Every card in this rail is now a measurable funnel
  // row tagged by category:sub (content_id below), so the owner can see which
  // menu area actually pays instead of a flat, unreadable zero. `seenRef`
  // survives re-renders but not a remount, and home.js remounts this component
  // (key={[browseCat, sub, center.lat, center.lng].join(":")}) whenever the
  // chip or submenu changes — so "once per view" naturally means once per
  // category:sub, no manual reset required.
  const seenRef = useRef(new Set());
  useEffect(() => {
    const root = asideRef.current;
    if (!root || !cards.length || typeof IntersectionObserver === "undefined") return;
    const byKey = new Map(cards.map((c) => [c.key, c]));
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting || entry.intersectionRatio < 0.5) continue;
        const key = entry.target.getAttribute("data-offer-id") || "";
        const card = key ? byKey.get(key) : null;
        if (!card || seenRef.current.has(key)) continue;
        seenRef.current.add(key);
        try {
          emitCommerce("commerce_impression", {
            surface: "browse_partner_rail",
            content_id: `${browseCat}:${sub || "all"}`,
            category: browseCat,
            provider: card.provider,
            merchant: card.merchant,
            offer_id: card.offerId,
            rank_bucket: rankBucket(Number(entry.target.getAttribute("data-rank"))),
            disclosure_version: RAIL_DISCLOSURE_VERSION,
          });
        } catch {}
        try { io.unobserve(entry.target); } catch {}
      }
    }, { threshold: [0.5] });
    root.querySelectorAll("[data-offer-id]").forEach((el) => io.observe(el));
    return () => { try { io.disconnect(); } catch {} };
  }, [cards, browseCat, sub]);

  if (!cards.length) return error ? <div style={{ color: C.muted, fontSize: 12, marginBottom: 12 }}>Bookable options couldn’t load. <button type="button" onClick={() => setRetry((n) => n + 1)}>Retry</button></div> : null;
  // The heading NAMES THE FILTER. It used to read "Bookable highlights near
  // {city}" — byte-identical to IntentPartnerPick's heading on the intent
  // pages, so two rails with different inventory, different ranking and
  // different providers were indistinguishable to a user and to anyone reading
  // a screenshot. Naming the active chip also makes a mismatch self-evident:
  // "Spa & wellness — bookable near Sarasota" over a dolphin cruise is a bug
  // you can SEE, where the old generic heading hid exactly that.
  const chipLabel = (() => {
    if (!sub || sub === "all") return null;
    const hit = ((SUBFILTERS[browseCat] || SUBFILTERS.attractions) || []).find((x) => x && x.id === sub);
    return hit ? hit.label : null;
  })();
  const renderCard = (card, index) => {
    const href = card.kind === "experience" ? commerceHref({ provider: "viator", offerId: card.offerId, surface: "browse_partner_rail", contentId: `${browseCat}:${sub || "all"}` }) : card.href;
    if (!href) return null;
    const verifiedDist = card.source === "menu" ? card.verifiedDistMi : card.distMi;
    const distLabel = card.coordVerified === true && Number.isFinite(verifiedDist) && verifiedDist >= 0.5 ? `${Math.round(verifiedDist)} mi` : "";
    return (
      <a key={card.key} data-offer-id={card.key} data-rank={index + 1} href={href} target="_blank" rel="sponsored nofollow noopener" data-commerce-owner="UnifiedBrowseCommerceRail" onClick={(e) => {
        e.preventDefault();
        const clickId = mintClickId();
        const clickHref = commerceHref({ provider: card.provider, offerId: card.offerId, surface: "browse_partner_rail", contentId: `${browseCat}:${sub || "all"}`, clickId }) || href;
        try { e.currentTarget.href = clickHref; } catch {}
        try {
          emitCommerce("commerce_cta_clicked", {
            surface: "browse_partner_rail",
            content_id: `${browseCat}:${sub || "all"}`,
            category: browseCat,
            provider: card.provider,
            merchant: card.merchant,
            offer_id: card.offerId,
            rank_bucket: rankBucket(index + 1),
            click_id: clickId,
            disclosure_version: RAIL_DISCLOSURE_VERSION,
          });
        } catch (er) {}
        const live = (e.currentTarget && e.currentTarget.href) || clickHref;
        try { onLog("tickets_out", null, { kind: "unified_browse_rail", provider: card.provider, id: card.offerId }); } catch (er) {}
        openExternal(live);
      }} style={{ flex: "0 0 200px", scrollSnapAlign: "start", background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, overflow: "hidden", textDecoration: "none", color: "inherit" }}>
        <div style={{ position: "relative", height: 86, overflow: "hidden", borderBottom: `1px solid ${C.border}` }}>
          <CardPhoto inLink src={card.image} alt="" loading="lazy" onError={() => setFailedImages((old) => new Set([...old, card.image]))} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
          <span style={{ position: "absolute", top: 7, right: 7, padding: "3px 7px", borderRadius: 999, background: "rgba(7,12,20,.82)", border: "1px solid rgba(255,255,255,.24)", color: "#fff", fontSize: 8.5, fontWeight: 800 }}>via {card.merchant}</span>
        </div>
        <div style={{ padding: "8px 10px" }}>
          <div style={{ fontSize: 12.5, fontWeight: 750, color: C.text, lineHeight: 1.35, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{card.title}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 7, marginTop: 4, flexWrap: "wrap" }}>
            {card.rating > 0 && card.reviews > 0 ? <PlaceScoreChip p={{ rating: card.rating, reviews: card.reviews }} size={12} />
              : card.quality10 != null ? <PlaceScoreChip p={{ governed_score: Math.round(card.quality10 * 10) }} size={12} /> : null}
            <span style={{ fontSize: 11, fontWeight: card.discount ? 800 : 500, color: card.discount ? "#7DD3A8" : C.muted }}>{card.discount || card.price}{card.duration ? ` · ${card.duration}` : ""}{distLabel ? `${(card.discount || card.price || card.duration) ? " · " : ""}${distLabel}` : ""}</span>
            <button aria-label={"Save " + card.title} onClick={(e) => { e.preventDefault(); e.stopPropagation(); try { onSave && onSave({ item_type: card.kind, item_id: card.offerId, item_title: card.title, item_image: card.image, item_url: href, provider: card.provider }); } catch (er) {} }} style={{ marginLeft: "auto", border: `1px solid ${C.border}`, background: "transparent", borderRadius: 999, color: C.light, fontSize: 12, padding: "3px 8px", cursor: "pointer" }}>♡</button>
          </div>
        </div>
      </a>
    );
  };
  return (
    <aside ref={asideRef} data-unified-browse-commerce-rail style={{ margin: "2px 0 14px" }}>
      {nearCards.length > 0 && (
        <section data-unified-browse-near aria-label={chipLabel ? `${chipLabel} — bookable near ${city || "you"}` : `Bookable near ${city || "you"}`}>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 800, color: C.muted, textTransform: "uppercase", letterSpacing: ".4px" }}>{chipLabel ? `${chipLabel} — bookable near ${city || "you"}` : `Bookable near ${city || "you"}`}</span>
            <span style={{ fontSize: 9.5, color: C.muted }}>{nearCards.length} options · Affiliate links</span>
          </div>
          <p style={{ margin: "0 0 8px", fontSize: 13, lineHeight: 1.45, color: "#E6EDF3" }}>{AFFILIATE_DISCLOSURE_TEXT}</p>
          <div ref={laneRef} style={{ display: "flex", gap: 10, overflowX: "auto", overscrollBehaviorX: "contain", paddingBottom: 4, scrollSnapType: "x proximity" }}>
            {nearCards.map((card, index) => renderCard(card, index))}
          </div>
        </section>
      )}
      {driveCards.length > 0 && (
        <section data-unified-browse-drive aria-label="Worth the drive, within 60 mi" style={{ marginTop: nearCards.length > 0 ? 14 : 0 }}>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 800, color: C.muted, textTransform: "uppercase", letterSpacing: ".4px" }}>Worth the drive, within 60 mi</span>
            <span style={{ fontSize: 9.5, color: C.muted }}>{driveCards.length} options · Affiliate links</span>
          </div>
          {nearCards.length === 0 && <p style={{ margin: "0 0 8px", fontSize: 13, lineHeight: 1.45, color: "#E6EDF3" }}>{AFFILIATE_DISCLOSURE_TEXT}</p>}
          <div ref={driveLaneRef} style={{ display: "flex", gap: 10, overflowX: "auto", overscrollBehaviorX: "contain", paddingBottom: 4, scrollSnapType: "x proximity" }}>
            {driveCards.map((card, index) => renderCard(card, nearCards.length + index))}
          </div>
        </section>
      )}
      {marketCards.length > 0 && (
        <section data-unified-browse-market aria-label="More bookable within 60 mi" style={{ marginTop: (nearCards.length > 0 || driveCards.length > 0) ? 14 : 0 }}>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 800, color: C.muted, textTransform: "uppercase", letterSpacing: ".4px" }}>More bookable within 60 mi</span>
            <span style={{ fontSize: 9.5, color: C.muted }}>{marketCards.length} options · Affiliate links</span>
          </div>
          {nearCards.length === 0 && driveCards.length === 0 && <p style={{ margin: "0 0 8px", fontSize: 13, lineHeight: 1.45, color: "#E6EDF3" }}>{AFFILIATE_DISCLOSURE_TEXT}</p>}
          <div ref={marketLaneRef} style={{ display: "flex", gap: 10, overflowX: "auto", overscrollBehaviorX: "contain", paddingBottom: 4, scrollSnapType: "x proximity" }}>
            {marketCards.map((card, index) => renderCard(card, nearCards.length + driveCards.length + index))}
          </div>
        </section>
      )}
    </aside>
  );
}

export default UnifiedBrowseCommerceRail;
