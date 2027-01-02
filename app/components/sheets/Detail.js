"use client";
import CreatorVideoAction from "../CreatorVideoAction";
import { creatorPostActionLabel } from "../../../lib/videoEmbed";
import PlaceDistance, { usePlaceDistance } from "../PlaceDistance.js";
// Extracted from app/home.js (G3, July 2026 decomposition). Render-only.
// The place-detail bottom sheet — Wayfind's core, most-used UI surface.
// Five helpers used exclusively here move in too (galleryBtn, InfoChip,
// WorthTheDriveWidget, compass); why-picked body is lib/insightWhy.js.
// everything else (including
// betterAlternatives/similarPlaces/relatedPicks, which close over the
// module-scope EXPERIENCES table) stays in home.js and flows through ctx,
// same as every other extraction phase.
import { pilotForPlace } from "../../../lib/beachPlanning";
import { placeDayOffer } from "../../../lib/plannerProactive.js";
import { openWayfindPlanner } from "../../../lib/plannerCompanionBridge.js";
import { AFFILIATE_DISCLOSURE_TEXT, detailCreditCommissionLine } from "../../../lib/affiliateDisclosure.js";
import { useEffect, useRef, useState } from "react";
import { FeedbackSlot } from "../FeedbackSlot.js";
import dynamic from "next/dynamic";
import { safeUrl } from "../../../lib/links.js";
import AwardsRail from "../AwardsRail";
import PlaceParkingMap from "../PlaceParkingMap.js";
import useVenueNearby from "../useVenueNearby.js";
import { C, sheetBg, sheet, SHEET_EASE, Grabber, directionsUrl, offerLabel, scoreLabel, stars, PlaceScoreChip, PriceBadge, TRENDING_POPULARITY_THRESHOLD } from "../kit";
import { priceLevelOf } from "../../../lib/price";
import { WAYFIND_NOTES, CURATED_NOTES } from "./curatedDetailNotes.js";
import PlaceContact from "../PlaceContact.js";
import { insidePark, parkNotice, placeAboutText } from "../../../lib/placeAbout.js";

const _wfNormNote = (s) => (s || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "");
function _defaultWayfindNotes(name) {
  const n = String(name || "").toLowerCase().trim();
  if (!n) return null;
  for (const k in WAYFIND_NOTES) { if (n.startsWith(k) || (n.length >= 8 && k.startsWith(n))) return WAYFIND_NOTES[k]; }
  if (n.indexOf("disney") >= 0) return WAYFIND_NOTES["walt disney world"];
  if (n.indexOf("universal") >= 0) return WAYFIND_NOTES["universal orlando resort"];
  return null;
}
function _defaultCuratedNote(p) {
  if (!p || !p.name) return null;
  const note = CURATED_NOTES[_wfNormNote(p.name)];
  if (!note) return null;
  if (note.match && p.lat != null && p.lng != null) {
    const dLat = p.lat - note.match.lat, dLng = p.lng - note.match.lng;
    const approxMi = Math.sqrt(dLat * dLat + dLng * dLng) * 69;
    if (approxMi > (note.match.radiusMi || 3)) return null;
  }
  return note;
}
// v8.82 — the season travels with the share (see lib/fallSkin.fallShareLine).
import { fallShareLine } from "../../../lib/fallSkin.js";
import { siteTodayStr } from "../../../lib/siteTime";
import { couponForPlace, couponIsLive, couponEndsLabel } from "../../../lib/coupons";
import { eventWhenLabel } from "../../../lib/eventTime";
import { detailLocationLine, localityFromFormattedAddress, placeHeaderLabel } from "../../../lib/locationHonesty.js";
import { displayHourLine } from "../../../lib/placePageFacts.js";
import { placeCity } from "../../../lib/placeCity.js";
import { experienceDiscoveryHref } from "../../../lib/experienceDiscoveryHref.js";
import * as Dining from "../../../lib/dining";
import * as Ranking from "../../../lib/ranking";
import * as Tags from "../../../lib/tags";
import * as Aff from "../../../lib/affiliates";
import { supabase } from "../../../lib/supabase";
import { blockedMembers, reportedPosts, blockMember, markReported, visiblePosts } from "../../../lib/reviewBlocks.js";
import { REPORT_REASONS, REVIEW_CONTACT_EMAIL } from "../../../lib/reviewSafetyCopy.js";
import { isNative, nativePickPhoto } from "../../../lib/native";
import BookingCTA, { hasBookingCTA } from "../BookingCTA";
import BookItLink from "../BookItLink";
import { creatorVideosFor, PLATFORM, PLATFORM_RGB } from "../../../lib/creatorVideos";
import { captionFor } from "../../../lib/creatorCaptions";
import { resolveDetailCta, primaryCtaGap, CTA_GAP_REASONS, detailVerdict, detailCtaLabel, DETAIL_CTA_TYPES } from "../../../lib/detailCta";
import { placeEvidence } from "../../../lib/bookingResolve";
import { emitCommerce, commerceHref, mintClickId } from "../../../lib/commerce";
import { withClickId, isEarningGoHref } from "../../../lib/hubConversion";
import { funnelProps } from "../../../lib/funnel";
import { useCommerceImpression } from "../useCommerceImpression";
import { nearbyTourListAllowed } from "../../../lib/placePartnerPicks";
// A park that is shut today sells nothing (lib/parkNotices.js).
import { sellablePartnerPick as placePartnerPick } from "../../../lib/parkNotices";
import { usePinQuarantine } from "../../../lib/pinQuarantine";
import { useReserveEntry } from "../../../lib/reserveClient.js";
import ReserveSurfaceEntry from "../ReserveSurfaceEntry.js";
import { openReserveSheet } from "../../../lib/reserveOpen.js";
import { pairsWellWith } from "../../../lib/pairsWellWith";
import { chooseDetailNextStep, DETAIL_NEXT_STEP_OPEN, DETAIL_NEXT_STEP_SHOWN } from "../../../lib/detailNextStep.js";
import { detailNearbyPool, detailDistanceMi, DETAIL_NEARBY_RADIUS_MI } from "../../../lib/detailNearby.js";
import { askShareIntent } from "../shareIntentSheet";
import { placeKinds } from "../../../lib/placeKinds";
import { hasRealPlacePhoto, detailHeroLayout } from "../../../lib/detailHero";
import { PLACE_DETAIL_PHOTO_STANDARD } from "../../../lib/placeDetailPhotoStandard.js";
import { railPhotoSrc } from "../../../lib/cardPhotoRequest.js";
import CreatorPlaceCover from "../CreatorPlaceCover.js";
import { acquireDetailPhoto, isLivePlaceId, detailGalleryPhotos, liveCreditFor } from "../../../lib/livePhoto";
import useDetailPhotoCredits from "../useDetailPhotoCredits";
import PhotoCredit from "../PhotoCredit";
import { editorialRequestQuery, carriedEditorial, hasSourcedEditorialFields } from "../../../lib/editorialLookup";
import { whyWayfindPickedBody } from "../../../lib/insightWhy";
import { isOwnerPick } from "../../../lib/ownerBump";
import { ATTRACTION_DISCOVERY_IDS } from "../../../lib/tripAttractions.js";
import CommunityFooter from "../CommunityFooter";
import PlacePhotoContribution from "../PlacePhotoContribution";
import { buildGamePlan, hydrateDetailHours, isVerifiedFreePlace } from "../../../lib/gamePlan.js";
import { isMunicipalSplashOrPublicPark } from "../../../lib/ownedPlaceTruth.js";

// An internal redirect can still be an affiliate handoff; origin is not the
// sponsorship signal. Free operator offers retain ordinary link semantics.
export function offerLinkRel(offer, href) {
  return offer?.commerce || offer?.affiliate_url || isEarningGoHref(href)
    ? "noreferrer sponsored nofollow" : "noreferrer";
}

// This rail brings the full shared place card with it. Keep that code outside
// the homepage's eager detail bundle and request it only for plausible hotel
// or flagship-attraction details; the server still verifies the exact ID.
const TripConnections = dynamic(() => import("../TripConnections"), { ssr: false, loading: () => null });
// Review quick take (2026-11-27): its own chunk, fetched only when the reviews panel opens.
const ReviewSummary = dynamic(() => import("../ReviewSummary.js"), { ssr: false, loading: () => null });
// Log your visit (2026-11-25). Lazy; the placeholder reserves the collapsed card's height so nothing below it moves when the chunk lands.
const LogVisitCard = dynamic(() => import("../LogVisitCard"), { ssr: false, loading: () => <div aria-hidden="true" style={{ minHeight: 92, marginBottom: 14 }} /> });

// Community takes (v6.54, owner: "the review is capped on characters we
// should be able to allow the user to have more characters and write it
// longer" + "allow the user to also post pictures on the review"). These are
// the client-side companions to the DB-level backstops in
// supabase/comment-photos.sql (char_length(body) <= COMMENT_MAX_CHARS,
// jsonb_array_length(photos) <= COMMENT_MAX_PHOTOS) — the write goes straight
// from the browser to Supabase with the user's own session (no server route
// in between, same as the rest of this comment feature), so a client-side cap
// alone would be trivially bypassed by anyone calling the REST API directly
// with a valid token. Both layers enforce the SAME numbers so a real user
// never sees the client accept something the database then silently rejects.
const COMMENT_MAX_CHARS = 4000;
const COMMENT_MAX_PHOTOS = 4;
const COMMENT_MAX_PHOTO_MB = 8;
const COMMENT_PHOTO_BUCKET = "comment-photos";

function galleryBtn(side) {
  return {
    position: "absolute", top: "50%", transform: "translateY(-50%)", [side]: 8,
    width: 34, height: 34, borderRadius: "50%", border: "1px solid rgba(255,255,255,.25)",
    background: "rgba(13,17,23,.55)", color: "#fff", fontSize: 20, lineHeight: 1,
    cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
  };
}


function InfoChip({ label, value }) {
  return (
    <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: "8px 10px" }}>
      <div style={{ fontSize: 10, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 2 }}>{label}</div>
      <div style={{ fontSize: 13, fontWeight: 600, color: C.text }}>{value}</div>
    </div>
  );
}

// v6.57: short "Jul 20"-style date for a water-quality/red-tide sample
// timestamp — same formatting rule as the Best Beaches page's BeachLiveChips.
function fmtBeachDay(d) {
  try { return new Date(d).toLocaleDateString([], { month: "short", day: "numeric" }); } catch { return d; }
}

// v4.52: AI insight text guard. The insight model occasionally returns meta
// commentary about categorization ("this is a performing arts theater, not a
// food establishment...") instead of a real verdict. That must never reach a
// user. Applied at render time so poisoned cache entries are neutralized too.
function insightSane(t) {
  return whyWayfindPickedBody({ why_wayfind_picked_this: t });
}

function WorthTheDriveWidget({ place, myVote, votes, onVote }) {
  const hasVoted = !!myVote;
  const total = votes ? (votes.yes || 0) + (votes.no || 0) : 0;
  const yesPct = total > 0 ? Math.round(((votes.yes || 0) / total) * 100) : 0;
  return (
    <div style={{ background: "rgba(56,189,248,.08)", border: "1.5px solid rgba(56,189,248,.35)", borderRadius: 16, padding: "16px 16px", marginBottom: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
        <span style={{ fontSize: 22 }}>🚗</span>
        <div>
          <div style={{ fontSize: 15, fontWeight: 800, color: "#E2E8F0" }}>Worth the drive?</div>
          <PlaceDistance place={place} suffix=" miles from you — weigh in" style={{ display: "block", fontSize: 12, color: "#64748B" }} />
        </div>
      </div>
      {!hasVoted ? (
        <div style={{ display: "flex", gap: 10 }}>
          <button
            onClick={() => onVote("yes")}
            style={{ flex: 1, padding: "13px 0", borderRadius: 12, border: "1.5px solid #22C55E", background: "rgba(34,197,94,.12)", color: "#22C55E", fontSize: 14, fontWeight: 800, cursor: "pointer" }}
          >
            🚗 Yes, worth it
          </button>
          <button
            onClick={() => onVote("no")}
            style={{ flex: 1, padding: "13px 0", borderRadius: 12, border: "1.5px solid #64748B", background: "transparent", color: "#94A3B8", fontSize: 14, fontWeight: 700, cursor: "pointer" }}
          >
            🤷 Not really
          </button>
        </div>
      ) : (
        <div>
          {total > 0 ? (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
                <span style={{ fontSize: 18, fontWeight: 800, color: yesPct >= 50 ? "#22C55E" : "#EF4444" }}>{yesPct}%</span>
                <span style={{ fontSize: 12, color: "#64748B" }}>say yes · {total} vote{total === 1 ? "" : "s"} total</span>
              </div>
              <div style={{ height: 9, background: "#2D3748", borderRadius: 999, overflow: "hidden", marginBottom: 10 }}>
                <div style={{ height: "100%", width: `${yesPct}%`, background: yesPct >= 50 ? "#22C55E" : "#EF4444", borderRadius: 999, transition: "width 0.6s ease" }} />
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5 }}>
                <span style={{ color: "#22C55E", fontWeight: 700 }}>🚗 {votes.yes || 0} say worth it</span>
                <span style={{ color: "#64748B" }}>{votes.no || 0} say not really</span>
              </div>
              <div style={{ marginTop: 10, fontSize: 12, color: "#64748B", borderTop: "1px solid #2D3748", paddingTop: 8 }}>
                You voted: <span style={{ fontWeight: 700, color: myVote === "yes" ? "#22C55E" : "#EF4444" }}>{myVote === "yes" ? "✓ Worth the drive" : "✗ Not really"}</span>
              </div>
            </>
          ) : (
            <div style={{ textAlign: "center", padding: "6px 0" }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: myVote === "yes" ? "#22C55E" : "#94A3B8", marginBottom: 4 }}>
                {myVote === "yes" ? "🚗 You said it's worth the drive!" : "You said not really. Fair enough."}
              </div>
              <div style={{ fontSize: 12, color: "#64748B" }}>Results will show as others weigh in.</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// The Wayfind take — a peek-carousel of labeled cards (owner, 2026-07-22).
// One aspect per card; the next peeks in and the dots track the swipe, so the
// reader always sees there is more and what it is. Body is near-white and
// regular-weight for readability.
export function WayfindTakeRail({ editorial, alreadyShown = null }) {
  const railRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const SPEC = [
    ["why", "Why go", "🧭", C.accent], ["knownFor", "Known for", "⭐", C.gold],
    ["insiderMove", "Insider move", "🔑", C.gold], ["proMove", "Pro move", "⚡", C.green],
    ["proof", "Why it stands out", "💎", C.green],
    ["goodToKnow", "Good to know", "💡", "#7DD3FC"], ["watchOut", "Heads up", "⚠️", "#E8B84B"],
    ["bestFor", "Who it's for", "🎯", C.accent], ["move", "A good move", "✨", C.accent],
    ["foodMove", "Food move", "🍽️", C.gold], ["drinkMove", "Drink move", "🍸", C.gold],
    ["story", "The story", "📖", "#7DD3FC"], ["vibe", "Vibe check", "🎭", C.accent],
    ["funFact", "Fun fact", "💡", C.gold],
  ];
  // Owner (2026-10-04): "don't waste the reader's time by saying the same
  // thing over and over". A card whose text is already on the page (the "Why
  // Wayfind picked this" block above renders editorial.why) or already in an
  // earlier card is dropped, so each sentence shows once.
  const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const seen = new Set([norm(alreadyShown)].filter(Boolean));
  const items = SPEC.map(([k, label, icon, color]) => ({ label, icon, color, body: editorial[k] }))
    .filter((x) => { const n = norm(x.body); if (!n || seen.has(n)) return false; seen.add(n); return true; });
  if (!items.length) return null;
  const active = Math.min(activeIndex, items.length - 1);
  const multi = items.length > 1;
  const onScroll = () => {
    const el = railRef.current;
    const firstCard = el?.firstElementChild;
    if (!el || !firstCard) return;
    const w = firstCard.getBoundingClientRect().width + 12;
    setActiveIndex(Math.max(0, Math.min(items.length - 1, Math.round(el.scrollLeft / w))));
  };
  const showCard = (index) => {
    const el = railRef.current;
    const card = el?.children[index];
    if (!card) return;
    el.scrollTo({
      left: card.offsetLeft - el.firstElementChild.offsetLeft,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  };
  return (
    <section aria-label="Wayfind editorial" style={{ marginBottom: 18, padding: "16px 0 14px", borderTop: "1px solid rgba(255,122,24,.22)", borderBottom: "1px solid rgba(255,255,255,.08)", background: "linear-gradient(180deg, rgba(255,122,24,.035), rgba(255,255,255,.012))" }}>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, marginBottom: 12, padding: "0 2px" }}>
        <div>
          <div style={{ fontSize: 9.5, fontWeight: 900, color: C.accent, letterSpacing: "1.5px", textTransform: "uppercase", marginBottom: 4 }}>Wayfind editorial</div>
          <div style={{ fontSize: 17, fontWeight: 850, color: C.text, letterSpacing: "-.25px" }}>The local take, distilled.</div>
        </div>
          {multi ? <div style={{ flexShrink: 0, padding: "6px 9px", borderRadius: 999, border: "1px solid rgba(255,255,255,.12)", background: "rgba(8,12,18,.72)", fontSize: 10.5, fontWeight: 800, color: C.muted }}>{active + 1} / {items.length} · <span style={{ color: C.accent }}>Swipe →</span></div> : null}
      </div>
      <div ref={railRef} onScroll={onScroll} style={{ display: "flex", gap: 12, overflowX: "auto", overscrollBehaviorX: "contain", scrollSnapType: "x mandatory", WebkitOverflowScrolling: "touch", scrollbarWidth: "none", padding: "0 2px 3px" }}>
        {items.map((it) => (
          <article key={it.label} style={{ position: "relative", overflow: "hidden", flex: multi ? "0 0 86%" : "0 0 100%", scrollSnapAlign: "start", background: "linear-gradient(145deg, rgba(28,34,44,.98), rgba(10,14,21,.96))", border: "1px solid rgba(255,255,255,.12)", borderRadius: 18, padding: "17px 18px 18px", minHeight: 126, boxSizing: "border-box", boxShadow: "0 14px 28px rgba(0,0,0,.22)" }}>
            <span aria-hidden="true" style={{ position: "absolute", inset: "0 auto 0 0", width: 3, background: `linear-gradient(180deg, ${it.color}, transparent 84%)` }} />
            <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 12 }}>
              <span style={{ width: 30, height: 30, borderRadius: 10, display: "inline-flex", alignItems: "center", justifyContent: "center", background: "rgba(255,255,255,.065)", border: "1px solid rgba(255,255,255,.1)", fontSize: 15 }}>{it.icon}</span>
              <span style={{ fontSize: 10, fontWeight: 900, letterSpacing: "1.25px", textTransform: "uppercase", color: it.color }}>{it.label}</span>
            </div>
            <div style={{ maxWidth: "34ch", fontSize: 14, fontWeight: 400, color: "#E6EDF3", lineHeight: 1.55, letterSpacing: "-.04px" }}>{it.body}</div>
          </article>
        ))}
      </div>
      {multi ? (
        <div role="group" aria-label="Editorial cards" style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", marginTop: 4 }}>
          {items.map((it, i) => (
            <button key={it.label} type="button" aria-label={`Show ${it.label}`} aria-current={i === active ? "true" : undefined} title={it.label} onClick={() => showCard(i)} style={{ display: "grid", placeItems: "center", width: 24, height: 24, padding: 0, border: 0, borderRadius: 4, background: "transparent", cursor: "pointer" }}>
              <span aria-hidden="true" style={{ width: i === active ? 20 : 5, height: 5, borderRadius: 999, background: i === active ? C.accent : "rgba(255,255,255,.35)", transition: "width .2s ease, background .2s ease" }} />
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}

// v6.72 — FTC disclosure for the detail-sheet primary CTA. Rendered adjacent to
// any monetized action (tickets, rates, deals, tracked delivery).
function FTCDisclosure() {
  return (
    <div style={{ fontSize: 13, color: "#E6EDF3", margin: "7px 2px 0", textAlign: "center", lineHeight: 1.45 }}>
      {AFFILIATE_DISCLOSURE_TEXT} It never changes our rankings.
    </div>
  );
}

// v6.72 — the primary action button rendered by the detail-sheet CTA ladder.
// Tickets and rates still route through BookingCTA (preserving the booking-
// integrity contract and keeping <BookingCTA variant="primary"> in Detail.js),
// with a label override so the verb matches the ladder spec.
function PrimaryActionButton({ primaryCta, detail, kind, viaTours, locName, logEvent, addReservation, openExternal, ctaRef, onClick, onFallbackPlan }) {
  const style = {
    minWidth: 0, height: 48, padding: "0 15px", background: C.accent, borderRadius: 12, color: "#0D1117",
    fontSize: 14.5, fontWeight: 800, textDecoration: "none", display: "inline-flex", alignItems: "center",
    justifyContent: "center", gap: 8, whiteSpace: "nowrap", cursor: "pointer", border: "none", flex: 1,
  };
  const earnClickId = useRef(null);
  if (earnClickId.current === null) earnClickId.current = mintClickId();
  const [earnHydrated, setEarnHydrated] = useState(false);
  useEffect(() => { setEarnHydrated(true); }, []);

  // v8.29.3 — AN EXACT, VERIFIED PRODUCT LINKS TO ITSELF (owner: "where is the
  // viator link"). <BookingCTA> re-resolves the place from scratch, which is
  // right when all we have is a category probe and wrong when lib/detailCta.js
  // already matched this venue to one hand-verified product code — that match
  // is what the place card promised, and it must be what the sheet delivers.
  // Same commerceHref / mintClickId / emitCommerce shape and the same
  // rel="sponsored noopener" as the card's ticket chip.
  if (primaryCta.exact && primaryCta.href) {
    // Stamp the client click_id onto the painted href after hydration.
    // Trust 2026-08-25: the exact-pin Book on Shell Key had target=_blank
    // and no click_id in the href — a same-tab hop through /api/commerce/go
    // reminted and could not join provider_redirect_started. Same-tab native
    // leave (founder P0); reuse the painted id, never remint on click.
    const exactHref = earnHydrated ? withClickId(primaryCta.href, earnClickId.current) : primaryCta.href;
    return (
      <a
        ref={ctaRef}
        href={exactHref}
        rel="sponsored nofollow noreferrer"
        data-commerce-owner="PrimaryActionButton"
        aria-label={`${primaryCta.product === "tour" ? "Tours" : primaryCta.product === "storage" ? "Luggage storage" : primaryCta.product === "transfer" ? "Transfers" : "Tickets"} for ${detail.name} via ${primaryCta.merchant}`}
        title="Partner link. Wayfind may earn a commission; rankings never change."
        style={style}
        onClick={() => {
          const clickId = earnClickId.current;
          try { emitCommerce("commerce_cta_clicked", { surface: "detail_primary", provider: primaryCta.provider, merchant: primaryCta.merchant, offer_id: primaryCta.offerId, content_id: detail.id, click_id: clickId, disclosure_version: "partner-place-v1" }); } catch (err) {}
          onClick();
        }}
      >
        <span>{primaryCta.label}</span><span aria-hidden="true">↗</span>
      </a>
    );
  }

  // Wayfind table request: opens the lazy sheet when href is "#reserve"; verified external https:// reservation URLs fall through to the outbound <a> below.
  if (primaryCta.type === DETAIL_CTA_TYPES.reserve && primaryCta.href === "#reserve") {
    return (
      <button ref={ctaRef} type="button" data-reserve-cta="1" data-reserve-lane={primaryCta.reserveLane || ""} aria-label={`${primaryCta.label} at ${detail.name}`} onClick={() => { onClick(); openReserveSheet(detail, { surface: "detail", lane: primaryCta.reserveLane }); }} style={style}>
        <span>{primaryCta.label}</span>
      </button>
    );
  }

  if (primaryCta.monetized && (primaryCta.type === DETAIL_CTA_TYPES.tickets || primaryCta.type === DETAIL_CTA_TYPES.rates)) {
    if (hasBookingCTA(detail, kind, viaTours, locName)) {
      return (
        <BookingCTA
          variant="primary"
          detail={detail}
          kind={kind}
          viaTours={viaTours}
          logEvent={logEvent}
          addReservation={addReservation}
          openExternal={openExternal}
          locName={locName}
          label={primaryCta.label}
          placeId={detail.id}
          city={locName ? locName.split(",")[0] : ""}
          onPrimaryClick={onClick}
        />
      );
    }
    const fallbackHref = primaryCta.mapsUrl || directionsUrl(detail) || detail.mapsUrl || "#";
    const openFallback = (url) => { try { (openExternal || window.open)(url, "_blank", "noopener"); } catch (e) {} };
    return (
      <a ref={ctaRef} href={fallbackHref} target="_blank" rel="noreferrer" data-commerce-owner="PrimaryActionButton" onClick={(e) => { e.preventDefault(); onClick(); openFallback(fallbackHref); }} style={style}>
        <span>{detailCtaLabel(DETAIL_CTA_TYPES.directions)}</span><span aria-hidden="true">↗</span>
      </a>
    );
  }

  // Founder P0: earning go-route hrefs (deals, etc.) are native same-tab.
  // Directions / plan / menu / conditions are not Book — they keep the
  // existing openExternal path and must not look like a commerce click.
  const earningHref = (primaryCta.monetized && isEarningGoHref(primaryCta.href)) ? primaryCta.href : null;
  if (earningHref) {
    const href = earnHydrated ? withClickId(earningHref, earnClickId.current) : earningHref;
    return (
      <a
        ref={ctaRef}
        href={href}
        rel="sponsored nofollow noreferrer"
        data-commerce-owner="PrimaryActionButton"
        onClick={() => {
          try {
            emitCommerce("commerce_cta_clicked", {
              surface: "detail_primary",
              provider: primaryCta.provider || null,
              offer_id: primaryCta.offerId || detail.id || "unknown",
              canonical_place_id: detail.id || null,
              click_id: earnClickId.current,
            });
          } catch (e) {}
          onClick();
        }}
        style={style}
      >
        <span>{primaryCta.label}</span><span aria-hidden="true">↗</span>
      </a>
    );
  }

  const open = (url) => { try { (openExternal || window.open)(url, "_blank", "noopener"); } catch (e) {} };

  if (primaryCta.type === DETAIL_CTA_TYPES.conditions) {
    return (
      <a ref={ctaRef} href="#beach-conditions" onClick={(e) => { e.preventDefault(); try { document.getElementById("beach-conditions")?.scrollIntoView({ behavior: "smooth", block: "start", inline: "nearest" }); } catch (e) {} onClick(); }} style={style}>
        <span>{primaryCta.label}</span><span aria-hidden="true">↗</span>
      </a>
    );
  }

  if (primaryCta.type === DETAIL_CTA_TYPES.plan) {
    return (
      <button ref={ctaRef} onClick={onClick} style={style}>
        <span>{primaryCta.label}</span><span aria-hidden="true">+</span>
      </button>
    );
  }

  const resolvedHref = primaryCta.href || primaryCta.mapsUrl || directionsUrl(detail) || (detail && detail.mapsUrl) || null;
  if (!resolvedHref) {
    return (
      <button ref={ctaRef} type="button" data-primary-plan-fallback="1" onClick={onFallbackPlan || onClick} style={style}>
        <span>{detailCtaLabel(DETAIL_CTA_TYPES.plan)}</span><span aria-hidden="true">+</span>
      </button>
    );
  }

  return (
    <a ref={ctaRef} href={resolvedHref} target="_blank" rel={primaryCta.monetized ? "sponsored nofollow noopener" : "noreferrer"} data-commerce-owner="PrimaryActionButton" onClick={(e) => { e.preventDefault(); const live = (e.currentTarget && e.currentTarget.href) || resolvedHref; onClick(); open(live); }} style={style}>
      <span>{primaryCta.label}</span><span aria-hidden="true">↗</span>
    </a>
  );
}

// Same first-party earning handoff and measurement used by other detail CTAs.
function VacationRentalLink({ href, contentId, city }) {
  const offerId = new URLSearchParams(href.split("?")[1]).get("offer");
  const context = { surface: "detail_vacation_rentals", provider: "vrbo", merchant: "Vrbo", offer_id: offerId, content_id: contentId, city_id: city || null };
  const impressionRef = useCommerceImpression(context);
  return <div>
    <a ref={impressionRef} href={href} rel="noreferrer sponsored nofollow" data-commerce-owner="VacationRentalLink" title="Partner link. Wayfind may earn a commission." onClick={(e) => {
      const clickId = mintClickId();
      e.currentTarget.href = withClickId(href, clickId);
      try { emitCommerce("commerce_cta_clicked", { ...context, click_id: clickId }); } catch (err) {}
    }} style={{ display: "block", textAlign: "center", fontSize: 12, fontWeight: 800, color: C.light, textDecoration: "none", margin: "8px 2px 0" }}>Prefer a whole place? Vacation rentals on Vrbo ↗</a>
    <p style={{ margin: "6px 2px 0", fontSize: 13, lineHeight: 1.45, color: "#E6EDF3", textAlign: "center" }}>{AFFILIATE_DISCLOSURE_TEXT}</p>
  </div>;
}

// v6.72 — "Go now / wait" verdict pill rendered above the primary CTA.
function VerdictPill({ verdict }) {
  const isGo = verdict.tone === "go";
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 10, padding: "6px 12px", borderRadius: 999, background: isGo ? "rgba(34,197,94,.12)" : "rgba(239,68,68,.12)", border: `1px solid ${isGo ? "rgba(34,197,94,.35)" : "rgba(239,68,68,.35)"}`, color: isGo ? "#22C55E" : "#EF4444", fontSize: 12.5, fontWeight: 800 }}>
      <span>{isGo ? "●" : "◐"}</span>
      <span>{verdict.text}</span>
    </div>
  );
}

// Compact, truth-gated decision brief rendered directly below the action dock.
// Shows up to 3 high-value rows immediately, tucks rows 4+ behind one tap, and
// disappears completely when no verified decision rows exist.
export function YourGamePlan({ plan, expanded, onToggleExpand, onOpenPlace, openExternal, isEvent, onTrip, onAddToItinerary, onAskSomeone, suppressVerdict = false }) {
  if (!plan || !Array.isArray(plan.rows) || plan.rows.length === 0) return null;
  const visibleRows = expanded ? plan.rows : plan.rows.slice(0, plan.visibleCount);
  const vTone = plan.verdict ? plan.verdict.tone : null;
  const runRowAction = (action) => {
    if (!action) return;
    if (action.type === "place" && action.place && typeof onOpenPlace === "function") {
      onOpenPlace(action.place);
      return;
    }
    if (action.type === "scroll_parking") {
      try { document.getElementById("wf-place-parking-map")?.scrollIntoView({ behavior: "smooth", block: "start", inline: "nearest" }); } catch (e) {}
      return;
    }
    if (action.type === "url" && action.href) {
      if (action.sameOrigin && typeof window !== "undefined") {
        window.location.href = action.href;
        return;
      }
      try { (openExternal || window.open)(action.href, "_blank", "noopener"); } catch (e) {}
    }
  };
  return (
    <section
      data-game-plan
      aria-label="Your Game Plan"
      style={{
        marginBottom: 16,
        padding: "12px 14px 13px",
        borderRadius: 15,
        background: "linear-gradient(155deg, rgba(22,30,42,.96), rgba(11,16,24,.98))",
        border: "1px solid rgba(255,255,255,.1)",
        boxShadow: "0 10px 24px rgba(0,0,0,.18)",
        minWidth: 0,
        overflowWrap: "anywhere",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 9 }}>
        <span style={{ fontSize: 10, fontWeight: 900, letterSpacing: "1.25px", textTransform: "uppercase", color: C.accent }}>Your Game Plan</span>
        {plan.verdict && !suppressVerdict ? (
          <span data-game-plan-verdict style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, fontWeight: 750, color: vTone === "go" ? "#4ADE80" : "#FBBF24", lineHeight: 1.2 }}>
            <span aria-hidden="true">{vTone === "go" ? "●" : "◐"}</span>
            <span>{plan.verdict.text}</span>
          </span>
        ) : null}
      </div>
      <div>
        {visibleRows.map((row, idx) => (
          <div
            key={row.key}
            data-game-plan-row={row.key}
            style={{
              paddingTop: idx === 0 ? 0 : 8,
              marginTop: idx === 0 ? 0 : 8,
              borderTop: idx === 0 ? "none" : "1px solid rgba(255,255,255,.07)",
              minWidth: 0,
            }}
          >
            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8, marginBottom: 2 }}>
              <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.7px", textTransform: "uppercase", color: C.muted }}>{row.label}</span>
              {row.action ? (
                <button
                  type="button"
                  data-game-plan-row-action={row.key}
                  onClick={() => runRowAction(row.action)}
                  style={{ background: "transparent", border: "none", padding: 0, color: C.accent, fontSize: 11.5, fontWeight: 800, cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0 }}
                >
                  {row.action.label}
                </button>
              ) : null}
            </div>
            <div style={{ fontSize: 13.5, fontWeight: 550, color: "#E6EDF3", lineHeight: 1.42 }}>{row.text || row.value}</div>
          </div>
        ))}
      </div>
      {plan.hasMore ? (
        <button
          type="button"
          data-game-plan-toggle
          aria-expanded={expanded}
          onClick={onToggleExpand}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            marginTop: 9,
            padding: "4px 0",
            background: "transparent",
            border: "none",
            color: C.light,
            fontSize: 12,
            fontWeight: 750,
            cursor: "pointer",
          }}
        >
          <span>{expanded ? "Fewer details ▴" : `More before you go (${plan.hiddenCount}) ▾`}</span>
        </button>
      ) : null}
      {!isEvent ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 11, paddingTop: 10, borderTop: "1px solid rgba(255,255,255,.07)" }}>
          <button
            type="button"
            data-game-plan-itinerary
            onClick={onAddToItinerary}
            aria-label={onTrip ? "On your itinerary" : "Add to itinerary"}
            style={{
              flex: "1 1 148px",
              minWidth: 0,
              minHeight: 38,
              padding: "0 11px",
              borderRadius: 10,
              background: onTrip ? C.adim : "rgba(255,255,255,.04)",
              border: `1px solid ${onTrip ? C.light : C.border}`,
              color: onTrip ? C.light : C.text,
              fontSize: 12,
              fontWeight: 800,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 5,
              whiteSpace: "nowrap",
            }}
          >
            <span>{onTrip ? "✓ On itinerary" : "+ Add to itinerary"}</span>
          </button>
          <button
            type="button"
            data-game-plan-ask
            onClick={onAskSomeone}
            aria-label="Ask someone to go"
            style={{
              flex: "1 1 132px",
              minWidth: 0,
              minHeight: 38,
              padding: "0 11px",
              borderRadius: 10,
              background: "rgba(255,255,255,.04)",
              border: `1px solid ${C.border}`,
              color: C.text,
              fontSize: 12,
              fontWeight: 750,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 5,
              whiteSpace: "nowrap",
            }}
          >
            <span aria-hidden="true">✉</span>
            <span>Ask someone</span>
          </button>
        </div>
      ) : null}
    </section>
  );
}

// 2026-08-01 (owner: "recommend affiliate attractions nearby ... search the
// card's location and see major attractions nearby that we offer"). One row
// of "Where to go next" — a REAL nearby place (from the same suggested/places
// pool "More like this" already reads, so this adds no new geo source) that
// ALSO clears lib/placePartnerPicks.js's exact-name registry, i.e. a place we
// already have a verified partner ticket for. Same registry, same
// commerceHref/mintClickId/emitCommerce call shape as IconicPlaceCard's
// "🎟️ Partner tickets via X" pill — ONE partner-place lookup, not a second
// one invented for this rail. Tapping the row opens OUR detail page for that
// place (consistent with every other nearby rail on this sheet); the pill is
// the one monetized affordance, exactly like IconicPlaceCard's card.
function WhereToGoNextRow({ p, partner, reason, pairDistMi, openDetail, liveOpen, FallbackImg, ctaCity }) {
  const commerceCtx = partner ? { surface: "detail_where_next", provider: partner.provider, merchant: partner.merchant, offer_id: partner.offerId, canonical_place_id: p.id, city_id: ctaCity || null } : null;
  const impressionRef = useCommerceImpression(commerceCtx);
  const baseHref = partner ? commerceHref({ provider: partner.provider, offerId: partner.offerId, surface: "detail_where_next", contentId: p.id }) : null;
  return (
    <div ref={impressionRef} style={{ display: "flex", gap: 12, alignItems: "center", background: "linear-gradient(145deg,rgba(25,31,41,.98),rgba(11,15,22,.98))", border: `1px solid ${C.border}`, borderRadius: 16, padding: 11, marginBottom: 9, boxShadow: "0 10px 24px rgba(0,0,0,.2)" }}>
      <div onClick={() => openDetail(p)} style={{ display: "flex", gap: 12, alignItems: "center", flex: 1, minWidth: 0, cursor: "pointer" }}>
        <FallbackImg src={railPhotoSrc(p)} icon="📍" style={{ width: 74, height: 74, borderRadius: 12, objectFit: "cover", flexShrink: 0 }} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 14.5, fontWeight: 800, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</div>
          {reason ? <div style={{ fontSize: 12, color: C.light, fontWeight: 650, lineHeight: 1.35, marginTop: 3 }}>{reason}</div> : null}
          <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap", marginTop: 2 }}>
            <PlaceScoreChip p={p} size={12} />
            {(() => { const lo = typeof liveOpen === "function" ? liveOpen(p) : p.openNow; return lo === true ? <span style={{ fontSize: 11.5, fontWeight: 700, color: C.green }}>· Open</span> : lo === false ? <span style={{ fontSize: 11.5, fontWeight: 700, color: C.red }}>· Closed</span> : null; })()}
            <PlaceDistance place={p} prefix="· " style={{ fontSize: 11.5, color: C.muted }} />
          </div>
          <ReserveSurfaceEntry place={p} surface="detail_where_next" />
        </div>
      </div>
      {baseHref ? (
        <a
          href={baseHref}
          target="_blank"
          rel="sponsored nofollow noopener"
          data-commerce-owner="WhereToGoNextRow"
          aria-label={`${partner.product === "tour" ? "Tours" : partner.product === "storage" ? "Luggage storage" : partner.product === "transfer" ? "Transfers" : "Tickets"} for ${p.name} via ${partner.merchant}`}
          title="Partner link. Wayfind may earn a commission; rankings never change."
          onClick={(e) => {
            e.stopPropagation();
            const clickId = mintClickId();
            const live = commerceHref({ provider: partner.provider, offerId: partner.offerId, surface: "detail_where_next", contentId: p.id, clickId });
            if (live && e.currentTarget) e.currentTarget.href = live;
            try { emitCommerce("commerce_cta_clicked", { ...commerceCtx, click_id: clickId }); } catch (er) {}
          }}
          style={{ flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 5, padding: "8px 12px", borderRadius: 10, background: C.adim, border: `1px solid ${C.border}`, color: "#FDBA74", textDecoration: "none", fontSize: 11.5, fontWeight: 800, whiteSpace: "nowrap" }}
        >{partner.product === "tour" ? "🛶 Tours ↗" : partner.product === "storage" ? "🧳 Storage ↗" : partner.product === "transfer" ? "🚐 Transfers ↗" : "🎟️ Tickets ↗"}</a>
      ) : (
        <span style={{ fontSize: 18, color: C.muted, flexShrink: 0 }}>›</span>
      )}
    </div>
  );
}

export function detailFeedbackPath(detail) {
  const id = String(detail && detail.id || "").trim();
  return id ? "/p/" + encodeURIComponent(id) : "/p";
}

export default function DetailSheet({ ctx }) {
  const { detail, setDetail, detailExtra, setLightbox, reviewsOpen, setReviewsOpen, venueEvents, venueEventsLoading, venueEventsOpen, setVenueEventsOpen, videos, videosLoading, beachCond, beachCondLoading, insight, insightLoading, insightFull, insightFullLoading, showMore, viaTours, debugOn, placeComments, setPlaceComments, commentType, setCommentType, placePosts, setPlacePosts, confirmDel, setConfirmDel, taInfo, insider, detailContext, myVotes, communityVotes, galleryRef, noteRef, scrollGallery, loadFullInsight, addReservation, handleVote, loadVenueEvents, placeShareUrl, FeaturedTag, curatedNote, curatedFor, wayfindNotes, betterAlternatives, similarPlaces, relatedPicks, detailGuides, placeKind, isBeach, suggested, places, offers, locName, blurbs, blurbLine, liked, disliked, user, authReady, sheetDragStart, sheetDragMove, sheetDragEnd, quickSaveFavorite, isSaved, toggleLike, toggleDislike, addShared, giveawayMark, logEvent, openExternal, openCuisine, openExperience, openDetail, setAuthOpen, ticketUrl, formatEventDate, shareLink, showToast, dedupePlaces, primaryCategory, experienceBadges, Critter, FallbackImg, liveOpen, weather, isSharedPlaceArrival, isOnTrip, addToItinerary, BUILD_ID } = ctx;
  const userDistance = usePlaceDistance(detail);
  const venueNearby = useVenueNearby(detail, [...(suggested || []), ...(places || [])], !detail?._event);
  const [lunchChallengeView, setLunchChallengeView] = useState(false);
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      const fromLunch = url.searchParams.get("challenge") === "lunch";
      const openReview = fromLunch && url.searchParams.get("review") === "1";
      setLunchChallengeView(fromLunch);
      if (!openReview) return;
      setCommentType("Review");
      window.setTimeout(() => {
        try { document.getElementById("wf-community-takes")?.scrollIntoView({ behavior: "smooth", block: "start", inline: "nearest" }); } catch {}
        try { noteRef.current?.focus({ preventScroll: true }); } catch {}
      }, 450);
      url.searchParams.delete("review");
      window.history.replaceState({}, "", url.pathname + (url.search ? url.search : "") + url.hash);
    } catch {}
  }, [detail && detail.id, noteRef, setCommentType]);

  // v6.37 — the owner's editorial voice (Vibe Check / Why Go / Best Move),
  // fetched per opened place from /api/editorial so the 288-place data module
  // stays server-side (zero client-bundle bytes; same pattern as insider).
  //
  // Owner lock 2026-08-20: DETAIL is the exception to the list-surface events
  // exclusion. Event-shaped cards (detail._event from Events Near You /
  // openVenue) still fetch and still paint when the response has a sourced
  // field. Unsourced stays empty-slot. No filler, no LLM-on-render.
  const [editorial, setEditorial] = useState(() => (ctx.initialEditorial && hasSourcedEditorialFields(ctx.initialEditorial)) ? ctx.initialEditorial : carriedEditorial(detail));
  const [curatedEvents, setCuratedEvents] = useState(() => Array.isArray(ctx.initialCuratedEvents) ? ctx.initialCuratedEvents : []);
  const [firstPartyActions, setFirstPartyActions] = useState(() => ctx.initialFirstPartyActions || null);
  const [ownedTruthMeta, setOwnedTruthMeta] = useState(() => ctx.initialOwnedTruthMeta || null);
  const [editorialLoaded, setEditorialLoaded] = useState(false);
  const [gamePlanExpanded, setGamePlanExpanded] = useState(false);
  useEffect(() => {
    let dead = false;
    setEditorial(carriedEditorial(detail));
    setCuratedEvents([]);
    setFirstPartyActions(null);
    setOwnedTruthMeta(null);
    setEditorialLoaded(false);
    setGamePlanExpanded(false);
    if (!detail) return;
    const q = editorialRequestQuery(detail);
    const apply = (ed, evs, fpa = null, truthMeta = null) => {
      if (dead) return;
      if (ed && hasSourcedEditorialFields(ed)) setEditorial(ed);
      else setEditorial(carriedEditorial(detail));
      setCuratedEvents(Array.isArray(evs) ? evs : []);
      setFirstPartyActions(fpa && typeof fpa === "object" ? fpa : null);
      setOwnedTruthMeta(truthMeta && (truthMeta.ownedHours || truthMeta.admissionTruth) ? truthMeta : null);
      setEditorialLoaded(true);
    };
    if (!q) { apply(null, [], null, null); return; }
    fetch("/api/editorial?" + q) // v6.42: place_id so a richer Atlas card wins; event/venue aliases ride in `also`
      .then((r) => r.json())
      .then((j) => apply(
        j && j.editorial,
        j && j.curatedEvents,
        j && j.firstPartyActions,
        j ? { ownedHours: j.ownedHours || null, admissionTruth: j.admissionTruth || null } : null
      ))
      .catch(() => apply(null, [], null, null));
    return () => { dead = true; };
  }, [detail && detail.id, detail && detail.name, detail && detail._event && detail._event.name]);

  // 2026-09-02 (hijacked-domain incident): the venue website Google hands us
  // is a third-party destination we have never read. It renders ONLY after
  // /api/outbound/verdict has fetched and classified the page (cached 14d in
  // wf_link_verdicts) and answered "alive". Quarantined / hijacked / parked /
  // dead / unknown -> no button. safeUrl still runs first (the quarantine
  // ledger short-circuits without a network call).
  const effectiveEditorial = editorial || (detail && detail.editorial && hasSourcedEditorialFields(detail.editorial) ? detail.editorial : (detail ? carriedEditorial(detail) : null));
  const effectiveEditorialForTruth = effectiveEditorial
    ? (ownedTruthMeta ? { ...ownedTruthMeta, ...effectiveEditorial } : effectiveEditorial)
    : (ownedTruthMeta && (ownedTruthMeta.ownedHours || ownedTruthMeta.admissionTruth) ? ownedTruthMeta : null);
  const openFacts = (detailExtra && detailExtra.facts) || null;
  const websiteCandidate = detailExtra ? safeUrl(detailExtra.website || (openFacts && openFacts.website)) : null;
  const fallbackWebsiteCandidate = websiteCandidate || safeUrl(
    (detailExtra && detailExtra.websiteUri)
    || (detail && (detail.website || detail.websiteUri))
  );
  const fpaSiteCandidate = firstPartyActions && firstPartyActions.officialWebsite ? safeUrl(firstPartyActions.officialWebsite.url) : null;
  const fpaPrimaryCandidate = firstPartyActions ? safeUrl(
    (firstPartyActions.ticket_url && firstPartyActions.ticket_url.url)
    || (firstPartyActions.admission_url && firstPartyActions.admission_url.url)
    || (firstPartyActions.reservation_url && firstPartyActions.reservation_url.url)
    || (firstPartyActions.menu_url && firstPartyActions.menu_url.url)
    || fpaSiteCandidate
  ) : null;
  const verdictTargetUrl = fallbackWebsiteCandidate || fpaPrimaryCandidate || (effectiveEditorial ? safeUrl(effectiveEditorial.officialWebsite) : null);
  const [websiteOk, setWebsiteOk] = useState(null); // null = pending / none
  useEffect(() => {
    setWebsiteOk(null);
    if (!verdictTargetUrl) return undefined;
    let dead = false;
    const ctrl = new AbortController();
    fetch("/api/outbound/verdict", {
      method: "POST", signal: ctrl.signal,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: verdictTargetUrl, names: [detail && detail.name].filter(Boolean) }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((v) => { if (!dead) setWebsiteOk(!!(v && v.ok)); })
      .catch(() => { if (!dead) setWebsiteOk(false); });
    return () => { dead = true; ctrl.abort(); };
  }, [verdictTargetUrl, detail && detail.id]);
  const websiteHref = websiteOk === true ? websiteCandidate : null;
  const verifiedOfficialUrl = websiteOk === true
    ? (fallbackWebsiteCandidate || fpaSiteCandidate || (effectiveEditorial ? safeUrl(effectiveEditorial.officialWebsite) : null))
    : (websiteOk !== false ? fpaSiteCandidate : null);
  const verifiedFirstPartyActions = websiteOk !== false ? firstPartyActions : null;

  // v6.31: open/closed must match the list card — compute live from the
  // hours periods (hydrated with detailExtra.oh or owned editorial hours when
  // the place arrived from wf_inventory without cached periods), never a stale cached openNow.
  const hydratedDetail = hydrateDetailHours(detail, detailExtra, Date.now(), effectiveEditorialForTruth);
  const recordStreet = [detail && detail.address, detail && detail.formattedAddress, detail && detail.formatted_address, detail && detail.officialAddress, detail && detail.official_address, detailExtra && detailExtra.formattedAddress, detailExtra && detailExtra.address]
    .map((v) => (typeof v === "string" ? v.trim() : ""))
    .find((v) => v && /\d/.test(v)) || "";
  const hourLines = (() => {
    const extra = detailExtra && Array.isArray(detailExtra.hours) && detailExtra.hours.length > 0 ? detailExtra.hours : null;
    const fromDetail = detail && detail.oh && Array.isArray(detail.oh.weekdayDescriptions) && detail.oh.weekdayDescriptions.length > 0 ? detail.oh.weekdayDescriptions : null;
    const fromHydrated = hydratedDetail && hydratedDetail.oh && Array.isArray(hydratedDetail.oh.weekdayDescriptions) && hydratedDetail.oh.weekdayDescriptions.length > 0 ? hydratedDetail.oh.weekdayDescriptions : null;
    const fromEditorial = effectiveEditorial && typeof effectiveEditorial.hoursText === "string" && effectiveEditorial.hoursText.trim() ? [effectiveEditorial.hoursText.trim()] : null;
    const lines = extra || fromDetail || fromHydrated || fromEditorial;
    if (!lines) return null;
    const seen = new Set();
    const out = [];
    for (const raw of lines) {
      const line = displayHourLine(raw);
      const key = line.toLowerCase();
      if (!line || seen.has(key)) continue;
      seen.add(key);
      out.push(line);
    }
    return out.length ? out : null;
  })();
  const rawOpenState = (typeof liveOpen === "function" ? (liveOpen(hydratedDetail) ?? liveOpen(detail)) : (detail && detail.openNow != null ? detail.openNow : null));
  const resolveWayfindNotes = typeof wayfindNotes === "function" ? wayfindNotes : _defaultWayfindNotes;
  const resolveCuratedNote = typeof curatedNote === "function" ? curatedNote : _defaultCuratedNote;
  const curatedNotesList = detail && !detail._event ? resolveWayfindNotes(detail.name) : null;
  const curatedObj = detail ? resolveCuratedNote(detail) : null;
  const curatedNoteText = curatedObj && Array.isArray(curatedObj.items)
    ? curatedObj.items.map((it) => [it && it.head, it && it.body].filter(Boolean).join(": ")).filter(Boolean).join(" ")
    : null;

  // v6.72 — detail-sheet CTA ladder (Kimi revenue lane). One primary action,
  // place-type-aware, with a live "go now / wait" verdict above it.
  // LIVE QUARANTINE (2026-09-10). A pinned product that dies in the
  // catalogue must stop painting a Book button without waiting for a
  // deploy. The snapshot is always a usable catalog and quarantines
  // nothing until the server has named a specific code dead, so passing
  // it is unconditionally safe. Declared with the other top-level hooks,
  // above every early return. See lib/pinQuarantine.js.
  const pinQ = usePinQuarantine();
  // "Reserve a table" parity with the place card: the same partner list decides both.
  const reserveEntry = useReserveEntry(hydratedDetail);
  // The place's own city first. The Viator search term, the list lookup, hotel
  // address hydration and the commerce city are about THIS place, not about
  // where the visitor is: a Parrish visitor opening an Orlando museum sent
  // Viator "The Charles Hosmer Morse Museum of American Art Parrish" (live,
  // 2026-11-11), and a verified hotel opened via /?place= before locName
  // resolved fell to lodging_no_link when detail.address was empty.
  const ctaCity = placeCity(detail) || (locName ? locName.split(",")[0] : "");
  const ctaLocName = ctaCity || locName;
  const ctaDetail = hydratedDetail && ((!hydratedDetail.address && recordStreet) || (!hydratedDetail.city && ctaCity))
    ? {
        ...hydratedDetail,
        ...(hydratedDetail.address || !recordStreet ? {} : { address: recordStreet }),
        ...(hydratedDetail.city || !ctaCity ? {} : { city: ctaCity }),
      }
    : hydratedDetail;
  const parkAround = detail && !detail._event ? insidePark(detail) : null;
  const closedParkLine = detail && !detail._event ? parkNotice(detail, siteTodayStr()) : null;
  const aboutText = placeAboutText(detail, detailExtra);
  const primaryCta = resolveDetailCta({
    detail: ctaDetail,
    kind: placeKind(detail),
    viaTours,
    locName: ctaLocName,
    offers,
    openState: rawOpenState,
    catalog: pinQ,
    websiteHref: verifiedOfficialUrl,
    editorial: effectiveEditorialForTruth,
    curatedNotes: curatedNotesList,
    reserveLane: reserveEntry ? reserveEntry.lane : null,
    firstPartyActions: verifiedFirstPartyActions,
  });
  const gamePlan = detail ? buildGamePlan({
    detail: hydratedDetail,
    detailExtra,
    editorial: effectiveEditorialForTruth,
    curatedEvents,
    weather,
    openState: rawOpenState,
    insider,
    primaryCta,
    websiteHref: verifiedOfficialUrl,
    curatedNotes: curatedNotesList,
    curatedNoteText,
    nearbyPlaces: venueNearby.places || [],
    nearbyParking: venueNearby.parking || [],
    viaTours,
    offers,
  }) : null;
  const openState = (gamePlan && gamePlan.openState != null) ? gamePlan.openState : rawOpenState;
  // The one disclosure line under the primary action. When it renders, the
  // BookingCTA disclosure lower in the sheet stays off (one line per sheet).
  const ftcNearPrimary = !!(detail && !detail._event && primaryCta && primaryCta.monetized && (primaryCta.exact || (primaryCta.type !== DETAIL_CTA_TYPES.tickets && primaryCta.type !== DETAIL_CTA_TYPES.rates)));
  // The commission joins the credit under the place name, before the booking
  // button. Use the same predicate and partner as the near-button disclosure.
  const creditCommission = ftcNearPrimary ? detailCreditCommissionLine(primaryCta.provider) : null;
  const verdict = (gamePlan && gamePlan.verdict) || detailVerdict({
    detail: hydratedDetail,
    weather,
    openState,
    business: gamePlan && gamePlan.business,
    hasIndoorBackup: Boolean(gamePlan && gamePlan.indoorBackup),
  });
  const ctaCategory = Dining.cuisineLabel(detail) || primaryCategory(detail) || placeKind(detail) || "";
  const commerceCtx = primaryCta.monetized ? {
    ...funnelProps("commerce_impression", { metro: ctaCity, cuisine: ctaCategory, placeId: detail.id }),
    surface: "detail",
    provider: primaryCta.provider,
    offer_id: primaryCta.offerId,
  } : null;
  const ctaRef = useCommerceImpression(commerceCtx);

  // Guard event: if the ladder ever fails to produce a primary CTA, record it.
  useEffect(() => {
    if (!primaryCta || !primaryCta.type) {
      try { logEvent("primary_cta_null", detail, { surface: "detail", gap_reason: "no_primary_cta", city: ctaCity, category: ctaCategory }); } catch (e) {}
    }
  }, [detail && detail.id, primaryCta, ctaCity, ctaCategory, logEvent]);

  const primaryActionShownRef = useRef({ id: null, type: null });
  useEffect(() => {
    if (!detail || !detail.id || !primaryCta || !primaryCta.type) return;
    const prev = primaryActionShownRef.current;
    if (prev.id === detail.id && !(prev.type === "directions" && primaryCta.type !== "directions")) return;
    const upgraded = prev.id === detail.id;
    primaryActionShownRef.current = { id: detail.id, type: primaryCta.type };
    try {
      logEvent("primary_action_shown", detail, {
        cta_type: primaryCta.type,
        label: primaryCta.label || "",
        monetized: !!primaryCta.monetized,
        exact: !!primaryCta.exact,
        action_source: primaryCta.actionSource || null,
        open_state: openState,
        upgraded,
      });
    } catch (e) {}
  }, [detail && detail.id, primaryCta && primaryCta.type, primaryCta && primaryCta.label, primaryCta && primaryCta.monetized, primaryCta && primaryCta.exact, primaryCta && primaryCta.actionSource, openState, logEvent]);

  const gamePlanShownFor = useRef(null);
  useEffect(() => {
    if (!detail || !detail.id || !gamePlan || !Array.isArray(gamePlan.rows) || gamePlan.rows.length === 0) return undefined;
    if (gamePlanShownFor.current === detail.id) return undefined;
    const emit = () => {
      if (gamePlanShownFor.current === detail.id) return;
      gamePlanShownFor.current = detail.id;
      try {
        logEvent("game_plan_shown", detail, {
          row_count: gamePlan.rows.length,
          visible_count: gamePlan.visibleCount,
          keys: gamePlan.rows.map((r) => r.key).join(","),
          verdict_code: (gamePlan.verdict && gamePlan.verdict.code) || null,
        });
      } catch (e) {}
    };
    if (editorialLoaded) { emit(); return undefined; }
    const timer = setTimeout(emit, 500);
    return () => clearTimeout(timer);
  }, [detail && detail.id, editorialLoaded, gamePlan, logEvent]);

  function handlePrimaryCtaClick() {
    // monetized/exact (2026-10-02): the Command Center partner-click count needs
    // to tell a partner CTA (an exact pin, a deal, a tracked delivery) from a
    // plan/directions/menu tap; both arrive here as primary_cta_clicked.
    try { logEvent("primary_cta_clicked", detail, { cta_type: primaryCta.type, provider: primaryCta.provider, monetized: !!primaryCta.monetized, exact: !!primaryCta.exact, action_source: primaryCta.actionSource || null }); } catch (e) {}
    if (primaryCta.type === "directions") {
      try { logEvent("directions", detail, { src: "primary" }); } catch (e) {}
    }
    // One intentional click, one commerce_cta_clicked. The exact-pin button,
    // BookingCTA primary, and earning-go links already emit that event with a
    // click_id, then call this handler.
    const buttonOwnsClick = !!((primaryCta.exact && primaryCta.href) || (primaryCta.monetized && (primaryCta.type === "tickets" || primaryCta.type === "rates" || (typeof isEarningGoHref === "function" && isEarningGoHref(primaryCta.href)))));
    if (primaryCta.monetized && commerceCtx && !buttonOwnsClick) {
      try { emitCommerce("commerce_cta_clicked", commerceCtx); } catch (e) {}
    }
    if (primaryCta.type === DETAIL_CTA_TYPES.plan) {
      addToTripOnly();
    }
  }

  // "Add to my trip" is ADD-ONLY. quickSaveFavorite is a toggle (it is the
  // Favorites heart's handler), so calling it on an already-saved place
  // deleted the favorite and its server row. Never route a plan CTA through
  // the toggle when the place is saved already.
  function addToTripOnly() {
    if (isSaved(detail.id)) { try { showToast("Already in your trip"); } catch (e) {} return; }
    quickSaveFavorite(detail);
  }

  // v7.08: wired into the dock below (it had NO caller since the v6.72 dock
  // rework — the #486 defined-but-uncalled class). One handler for the trip
  // CTA whether it renders as the primary (closed place) or the dock row.
  function addToPlan() {
    try { logEvent("primary_cta_clicked", detail, { cta_type: "add_to_plan", monetized: false }); } catch (e) {}
    addToTripOnly();
  }

  function handleGamePlanToggle() {
    setGamePlanExpanded((prev) => {
      const next = !prev;
      if (next && gamePlan) {
        try { logEvent("game_plan_expanded", detail, { row_count: gamePlan.rows.length, hidden_count: gamePlan.hiddenCount }); } catch (e) {}
      }
      return next;
    });
  }

  function handleGamePlanItinerary() {
    if (typeof addToItinerary === "function") {
      addToItinerary(detail, "game_plan");
      return;
    }
    addToPlan();
  }

  function openDetailShare(startInInvite = false) {
    if (!startInInvite && lunchChallengeView) {
      const url = typeof window !== "undefined" ? window.location.origin + "/lunch-challenge" : "https://www.gowayfind.com/lunch-challenge";
      shareLink("You’ve been challenged: Lunch in My City", url, () => showToast("Challenge link copied"), `Hey! I challenge you to Lunch in My City. I got ${detail.name}. Tap the question block and let Wayfind choose one standout lunch near you.`, () => { try { logEvent("lunch_challenge_share", detail, { kind: "place" }); } catch (e) {} });
      return;
    }
    try { logEvent("share_intent_open", detail, { kind: "place", src: startInInvite ? "game_plan_ask" : "detail_dock" }); } catch (e) {}
    const placeGeo = detail && Number.isFinite(Number(detail.lat)) && Number.isFinite(Number(detail.lng))
      ? [Number(detail.lat), Number(detail.lng)]
      : null;
    const detailEventDate = (detail._event && detail._event.date) || "";
    askShareIntent({
      name: detail.name,
      city: ctaCity || locName,
      id: detail.id,
      kind: placeKinds(detail),
      when: detailEventDate,
      eventDate: detailEventDate,
      surface: "place_detail",
      geo: placeGeo,
      startInInvite: !!startInInvite,
      directInvite: !!startInInvite,
      onPlain: () => shareLink(detail.name, placeShareUrl(detail, locName, blurbLine(blurbs[detail.id])), () => showToast("Link copied"), fallShareLine(`Want to go to ${detail.name} together? Found it on Wayfind`, detail.id, siteTodayStr()), () => { try { logEvent("share", detail, { kind: "place" }); } catch (e) {} giveawayMark(detail.id); addShared(detail); }),
      onInvite: (u, t) => shareLink("A question for you", u, null, t, () => { try { logEvent("share", detail, { kind: "invite", from: startInInvite ? "game_plan" : "place" }); } catch (e) {} giveawayMark(detail.id); addShared(detail); }),
    });
  }

  // v6.44 (owner-reported, with a photo): the hero showed TWO identical
  // circular left-chevron buttons down the left edge — the Back button at the
  // top and the gallery's "previous photo" arrow at the vertical centre — which
  // reads as a duplicate/broken control. Root cause: both arrows rendered
  // unconditionally, so on photo 1 (i.e. every time the sheet opens) a
  // "previous" affordance existed with nothing behind it. Track the live slide
  // and render each arrow only when it has somewhere to go; on open that
  // removes the left arrow entirely, and the ambiguity with it. A "2 / 7"
  // counter replaces it as the orientation cue, which is also what tells a
  // first-time user the gallery is swipeable at all.
  const [galleryIdx, setGalleryIdx] = useState(0);
  useEffect(() => { setGalleryIdx(0); }, [detail && detail.id]);

  // Community-take photos (v6.54). pendingPhotos are freshly-picked files not
  // uploaded yet (local object-URL previews only — nothing hits the network
  // until Save). existingPhotoUrls are storage PATHS (not full URLs — a path
  // survives a bucket/project URL change and needs no parsing to delete)
  // already attached to the signed-in user's own post for this place, so
  // editing the text never silently drops photos that were never touched.
  const [pendingPhotos, setPendingPhotos] = useState([]);
  const [existingPhotoUrls, setExistingPhotoUrls] = useState([]);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [noteLen, setNoteLen] = useState(0);
  const photoInputRef = useRef(null);
  // Community takes safety (App Store guideline 1.2, 2026-12-16): each person's
  // own Block list and the posts they reported, plus the open Report / Block
  // chooser on one post at a time.
  const [safety, setSafety] = useState({ blocked: [], reported: [] });
  const [reportFor, setReportFor] = useState(null);
  const [blockFor, setBlockFor] = useState(null);
  useEffect(() => { setSafety({ blocked: blockedMembers(user), reported: reportedPosts() }); }, [user && user.id]);
  useEffect(() => { setReportFor(null); setBlockFor(null); }, [detail && detail.id]);
  async function reportPost(cp, reason) {
    setReportFor(null);
    setSafety((s0) => ({ ...s0, reported: markReported(cp.id) }));
    try { logEvent("review_report", detail, { reason }); } catch (e) {}
    try {
      const r = await fetch("/api/reviews/report", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ comment_id: cp.id, reason, userId: user ? user.id : null }) });
      showToast(r.ok ? "Thanks. We hid it and will review it within 24 hours." : "Hidden for you. Email " + REVIEW_CONTACT_EMAIL + " if it needs a closer look.");
    } catch (e) { showToast("Hidden for you. Email " + REVIEW_CONTACT_EMAIL + " if it needs a closer look."); }
  }
  async function blockPoster(cp) {
    setBlockFor(null);
    const blocked = await blockMember(cp.user_id, { user, supabase });
    setSafety((s0) => ({ ...s0, blocked }));
    try { logEvent("review_block", detail, {}); } catch (e) {}
    showToast("Blocked. You won't see posts from " + (cp.author || "this member") + ".");
  }
  useEffect(() => {
    // Reset on a place change — an attached-but-unsaved photo from the last
    // place shouldn't silently ride along to this one.
    setPendingPhotos((prev) => { prev.forEach((p) => { try { URL.revokeObjectURL(p.previewUrl); } catch (e) {} }); return []; });
    const mine = user && Array.isArray(placePosts) ? placePosts.find((p) => p.user_id === user.id) : null;
    setExistingPhotoUrls((mine && Array.isArray(mine.photos) ? mine.photos : []).slice(0, COMMENT_MAX_PHOTOS));
    setNoteLen(((placeComments[detail && detail.id] && placeComments[detail.id].text) || "").length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail && detail.id, placePosts]);
  function photoUrlFor(path) {
    if (!supabase || !path) return null;
    try { return supabase.storage.from(COMMENT_PHOTO_BUCKET).getPublicUrl(path).data.publicUrl; } catch (e) { return null; }
  }
  function onPickPhotos(fileList) {
    const room = COMMENT_MAX_PHOTOS - existingPhotoUrls.length - pendingPhotos.length;
    if (room <= 0) { showToast(`Up to ${COMMENT_MAX_PHOTOS} photos per post`); return; }
    const files = Array.from(fileList || []).filter((f) => f && /^image\//.test(f.type));
    const tooBig = files.some((f) => f.size > COMMENT_MAX_PHOTO_MB * 1024 * 1024);
    if (tooBig) showToast(`Photos must be under ${COMMENT_MAX_PHOTO_MB}MB`);
    const accepted = files.filter((f) => f.size <= COMMENT_MAX_PHOTO_MB * 1024 * 1024).slice(0, room);
    if (!accepted.length) return;
    setPendingPhotos((prev) => [...prev, ...accepted.map((file) => ({ file, previewUrl: URL.createObjectURL(file) }))]);
  }
  // Native camera/photo-library picker (iOS wrapper only — nativePickPhoto
  // resolves to null on the website, and onPickPhotos below already knows
  // how to take a plain array of File objects, so this is a drop-in
  // alternate SOURCE for the exact same upload path, not a parallel one).
  async function onPickPhotoNative() {
    const room = COMMENT_MAX_PHOTOS - existingPhotoUrls.length - pendingPhotos.length;
    if (room <= 0) { showToast(`Up to ${COMMENT_MAX_PHOTOS} photos per post`); return; }
    const file = await nativePickPhoto({ source: "PROMPT" });
    if (file) onPickPhotos([file]);
  }
  function removeExistingPhoto(path) { setExistingPhotoUrls((prev) => prev.filter((p) => p !== path)); }
  function removePendingPhoto(previewUrl) {
    setPendingPhotos((prev) => { const hit = prev.find((p) => p.previewUrl === previewUrl); if (hit) { try { URL.revokeObjectURL(hit.previewUrl); } catch (e) {} } return prev.filter((p) => p.previewUrl !== previewUrl); });
  }
  // Uploads every pending file under the user's OWN folder — storage.objects'
  // RLS policy (supabase/comment-photos.sql) only allows an authenticated user
  // to write under `${auth.uid()}/...`, so this path shape is load-bearing,
  // not cosmetic. Best-effort: one failed upload doesn't drop the rest.
  async function uploadPendingPhotos() {
    if (!supabase || !user || !pendingPhotos.length) return [];
    setPhotoBusy(true);
    const uploaded = [];
    try {
      for (const p of pendingPhotos) {
        const ext = (p.file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "jpg";
        const path = `${user.id}/${detail.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        try {
          const { error } = await supabase.storage.from(COMMENT_PHOTO_BUCKET).upload(path, p.file, { upsert: false, contentType: p.file.type || "image/jpeg" });
          if (!error) uploaded.push(path);
        } catch (e) {}
      }
    } finally { setPhotoBusy(false); }
    return uploaded;
  }
  // Extracted from an inline JSX one-liner (v6.53 and earlier) so photo
  // upload could be inserted as a real async step before the upsert without
  // becoming unreadable. Behavior for text-only saves is unchanged: clearing
  // the box still only clears the LOCAL draft (never deletes an already-
  // posted comment — that's what the separate Delete button is for).
  // 2026-08-01: the composer itself is now gated behind sign-in (see the
  // authReady && !user branch below), so a signed-out visitor can no longer
  // reach this function with real content — the `!posting` "saved on this
  // device" branch is a defensive backstop (e.g. a session dropping between
  // render and this click), not the primary path it used to be.
  async function handleSaveComment() {
    const v = (noteRef.current && noteRef.current.value ? noteRef.current.value : "").trim().slice(0, COMMENT_MAX_CHARS);
    const next = { ...placeComments };
    if (v) next[detail.id] = { type: commentType, text: v }; else delete next[detail.id];
    setPlaceComments(next);
    try { localStorage.setItem("wf_place_comments", JSON.stringify(next)); } catch (e) {}

    const hasNewContent = !!(v || pendingPhotos.length);
    const posting = !!(supabase && user && hasNewContent);
    if (hasNewContent && supabase && !user) setAuthOpen(true);
    try { logEvent("user_comment", detail, { type: commentType, len: v.length, posted: posting, photos: existingPhotoUrls.length + pendingPhotos.length }); } catch (e) {}
    if (!hasNewContent) { showToast("Cleared"); return; }
    if (!posting) { showToast(commentType + " saved on this device — sign in to post to everyone"); return; }

    showToast(pendingPhotos.length ? "Uploading…" : "Saving…");
    try {
      const { data: _sd } = await supabase.auth.getSession();
      const _u = _sd && _sd.session && _sd.session.user;
      if (!_u) { setAuthOpen(true); showToast("Session expired — sign in and tap Save again"); return; }
      const uploaded = await uploadPendingPhotos();
      const photos = [...existingPhotoUrls, ...uploaded].slice(0, COMMENT_MAX_PHOTOS);
      const author = ((_u.email || "member").split("@")[0] || "member").slice(0, 24);
      // Posts go through the content filter on the server (App Store guideline
      // 1.2): /api/reviews/post checks the text and photos, then saves.
      const _tok = _sd && _sd.session && _sd.session.access_token;
      const resp = await fetch("/api/reviews/post", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer " + _tok },
        body: JSON.stringify({ place_id: detail.id, place_name: detail.name || "", author, type: commentType, body: v, photos }),
      });
      const res = await resp.json().catch(() => null);
      if (!resp.ok || !res || !res.ok) {
        // A post the filter turned away keeps none of the photos it just uploaded.
        if (resp.status === 422 && uploaded.length) { try { supabase.storage.from(COMMENT_PHOTO_BUCKET).remove(uploaded).then(() => {}, () => {}); } catch (e3) {} }
        showToast(((res && res.error) || "Couldn't post right now.") + (resp.status === 422 ? "" : " Saved on this device."));
        try { console.error("[wayfind comment]", resp.status, res && res.code); } catch (e2) {}
      } else {
        showToast(commentType + (uploaded.length < pendingPhotos.length ? " posted (some photos failed to upload)" : " posted"));
        setPlacePosts((pp) => [{ id: res.post && res.post.id, place_id: detail.id, user_id: _u.id, author, type: commentType, body: v, photos, created_at: new Date().toISOString() }, ...(pp || []).filter((x) => x.user_id !== _u.id)]);
        // 2026-08-01 (owner: "after the user posts it pushes but it looks like
        // it remained in the editorial"). A successful post used to leave the
        // draft box showing the SAME text and photos that now also appear in
        // the posted entry below it — reading as "did this actually save, or
        // is it just sitting here unposted?" The post itself lives in
        // placePosts (with its own Edit, which repopulates this box from the
        // real posted row) so the draft mirror is no longer needed once it
        // has actually posted — clear it back to an empty composer.
        setExistingPhotoUrls([]);
        setPendingPhotos((prev) => { prev.forEach((p) => { try { URL.revokeObjectURL(p.previewUrl); } catch (e) {} }); return []; });
        if (noteRef.current) noteRef.current.value = "";
        setNoteLen(0);
        { const cleared = { ...placeComments }; delete cleared[detail.id]; setPlaceComments(cleared); try { localStorage.setItem("wf_place_comments", JSON.stringify(cleared)); } catch (e) {} }
      }
    } catch (err) {
      showToast("Couldn't reach the server — saved on this device");
      try { console.error("[wayfind comment]", err); } catch (e2) {}
    }
  }
  function handleDeleteComment() {
    try { supabase.from("comments").delete().eq("user_id", user.id).eq("place_id", detail.id).then(() => {}, () => {}); } catch (e) {}
    // Best-effort storage cleanup — orphaning a few small images on failure is
    // harmless (no cost/quota concern at this scale), so this never blocks
    // the comment delete itself.
    if (existingPhotoUrls.length) { try { supabase.storage.from(COMMENT_PHOTO_BUCKET).remove(existingPhotoUrls).then(() => {}, () => {}); } catch (e) {} }
    setPlacePosts((pp) => (pp || []).filter((x) => x.user_id !== user.id));
    const next = { ...placeComments }; delete next[detail.id]; setPlaceComments(next);
    try { localStorage.setItem("wf_place_comments", JSON.stringify(next)); } catch (e) {}
    if (noteRef.current) noteRef.current.value = "";
    setNoteLen(0);
    setExistingPhotoUrls([]);
    setPendingPhotos((prev) => { prev.forEach((p) => { try { URL.revokeObjectURL(p.previewUrl); } catch (e) {} }); return []; });
    setConfirmDel(false);
    showToast("Deleted");
    try { logEvent("user_comment_delete", detail, {}); } catch (e) {}
  }
  // Measured off the children's real offsetLeft rather than clientWidth, so the
  // 6px inter-slide gap can't accumulate into an off-by-one on long galleries.
  const onGalleryScroll = (e) => {
    const el = e.currentTarget;
    if (!el || !el.children || !el.children.length) return;
    const x = el.scrollLeft;
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < el.children.length; i++) {
      const d = Math.abs(el.children[i].offsetLeft - x);
      if (d < bestD) { bestD = d; best = i; }
    }
    setGalleryIdx(best);
  };

  // v6.44: does the booking CTA actually render? The dock's grid template
  // depends on it — see hasBookingCTA in components/BookingCTA.js.
  const hasBooking = detail ? hasBookingCTA(detail, placeKind(detail), viaTours, locName) : false;
  // ── THE PRIMARY CTA MATRIX (v6.77) ─────────────────────────────────────────
  // ONE primary per sheet, verb-labeled, resolved in a fixed order:
  //     deal > bookable(tickets) > delivery > directions
  //
  // Before this, DIRECTIONS was the orange primary and the monetized CTA sat in
  // the second cell — the decision surface led with the one action that earns
  // nothing. The order below is the inversion, and it is resolved ONCE here so
  // the button, the layout and the instrumentation cannot disagree.
  //
  // Every monetized rung reads the SAME predicate the disclosure reads
  // (hasBookingCTA -> bookingTargets). No parallel resolution: that is what let
  // an earning link render with no FTC line once, and it is what makes the
  // CityPASS/TicketSmarter registration a drop-in — when PROVIDERS exposes a
  // covered city + attraction kind as a verified-class target, the `bookable`
  // rung picks it up with zero change here.
  //
  // ONE PROVIDER PER CARD (owner's hard rule): exactly one rung wins, so exactly
  // one monetized href can occupy the primary slot.
  // commerce_impression below fires for every sheet with its cta_type, so the
  // "sheets with no monetized CTA" denominator is commerce_impression where
  // cta_type is not a partner type. primary_cta_null is NOT that count any more;
  // see the primaryCtaGap block after this effect.
  const ctaFiredFor = useRef(null);
  useEffect(() => {
    if (!detail || !detail.id) return;
    if (ctaFiredFor.current === detail.id) return;
    ctaFiredFor.current = detail.id;
    try {
      logEvent("commerce_impression", detail, { place_type: placeKind(detail), cta_type: primaryCta.type });
    } catch (e) {}
  }, [detail && detail.id, primaryCta.type, primaryCta.monetized]);

  // primary_cta_null (redefined 2026-11-20, lib/detailCta.js primaryCtaGap): a place
  // that SHOULD have a partner action showed only the Directions fallback, judged
  // AFTER the inputs that can upgrade it have resolved (editorial / first-party
  // actions, the website verdict, the Viator evidence for attractions). It used to
  // fire on mount for every non-monetized sheet, before those landed, and so counted
  // Official site, See admission and Ask about a table as "nothing". Dining waits
  // for the timeout because its upgrade (the reserve list) has no separate done flag.
  const ctaGap = primaryCtaGap({ detail: hydratedDetail, primaryCta, editorial: effectiveEditorialForTruth });
  const [ctaSettleLate, setCtaSettleLate] = useState(false);
  useEffect(() => {
    setCtaSettleLate(false);
    if (!detail || !detail.id) return undefined;
    const t = setTimeout(() => setCtaSettleLate(true), 6000);
    return () => clearTimeout(t);
  }, [detail && detail.id]);
  const ctaInputsSettled = ctaSettleLate || (
    editorialLoaded
    && (!verdictTargetUrl || websiteOk !== null)
    && (ctaGap !== CTA_GAP_REASONS.attraction || placeEvidence(viaTours, detail && detail.id).resolved)
    && ctaGap !== CTA_GAP_REASONS.dining
  );
  const ctaGapFiredFor = useRef(null);
  useEffect(() => {
    if (!detail || !detail.id || !ctaGap || !ctaInputsSettled) return;
    if (ctaGapFiredFor.current === detail.id) return;
    ctaGapFiredFor.current = detail.id;
    try { logEvent("primary_cta_null", detail, { surface: "detail", place_type: placeKind(detail), terminal: primaryCta.type, gap_reason: ctaGap }); } catch (e) {}
  }, [detail && detail.id, ctaGap, ctaInputsSettled]);


  // Shared credited answer, with bounded free-only recovery for a transient
  // acquisition failure before an image has mounted.
  const liveId = detail && !detail._event ? (detail.placeId || detail.id) : null;
  useEffect(() => {
    if (!detail || !isLivePlaceId(liveId)) return undefined;
    if (detail._live || detail._liveDone) return undefined;
    const id = detail.id;
    return acquireDetailPhoto(liveId, (live, meta) => {
      const validLive = live && live.placeId === liveId && typeof live.src === "string" && live.src.trim() ? live : null;
      const liveState = validLive ? "decoded" : (meta?.removed ? "removed" : "terminal-unavailable");
      setDetail((d) => (d && d.id === id && (d.placeId || d.id) === liveId
        ? (validLive ? { ...d, _live: validLive, _liveDone: true, _liveState: liveState } : { ...d, _liveDone: true, _liveState: liveState })
        : d));
    });
    // The settled flag is a dependency: a second open of the same place swaps in a
    // fresh object without it, and the lookup must run again or the hero says
    // "Loading photo…" forever (owner report 2026-12-09, Casa Origen).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail && detail.id, liveId, !!(detail && (detail._live || detail._liveDone))]);
  // detailGalleryPhotos normalizes storage object and render/image URLs so the
  // vault file and the /api/photo resize of that same file count once.
  useDetailPhotoCredits(detail);
  const galleryPhotos = detailGalleryPhotos(detail);
  const hasSamePlaceLive = !!(detail && detail._live && (!detail._live.placeId || !liveId || detail._live.placeId === liveId));
  const showHero = galleryPhotos.length > 0 && (hasRealPlacePhoto(detail) || hasSamePlaceLive);
  const photoPending = !showHero && isLivePlaceId(liveId) && !detail._liveDone;
  const heroLayoutRef = useRef(null);
  heroLayoutRef.current = detailHeroLayout(
    heroLayoutRef.current,
    detail.id,
    showHero,
    photoPending,
    detail && detail._liveState === "removed" ? "removed" : null,
  );
  const { expanded: expandedHero, compact: compactHero } = heroLayoutRef.current;
  // Pending acquisition keeps the short strip. A visible photo uses the full
  // frame, edge to edge, with one credit line on the picture.
  const arrowTop = compactHero ? "calc(76px + env(safe-area-inset-top))" : "calc(26px + env(safe-area-inset-top))";
  const rawHeroCredit = showHero ? liveCreditFor(detail, galleryPhotos[Math.min(galleryIdx, galleryPhotos.length - 1)]) : null;
  const heroCredit = rawHeroCredit ? {
    ...rawHeroCredit,
    name: String(rawHeroCredit.name || "")
      .replace(/^Photo(?:\s+by)?\s*:\s*|^Photo\s+by\s+/i, "")
      .replace(/\s+on\s+Google\s+Maps$/i, "")
      .replace(/\s*[·•]\s*Google\s+Maps$/i, "")
      .replace(/\s+Google\s+Maps$/i, "")
      .trim() || rawHeroCredit.name,
  } : null;

  // One closer after the rails that are already on the sheet. A guide that
  // names this place shows immediately. Anything else waits until the venue
  // pool has places, or the nearby read has finished, so the index link does
  // not flash and then get replaced.
  let nextStep = null;
  if (detail && !detail._event) {
    try {
      const pool = venueNearby.places || [];
      const badgesOf = (x) => { try { return new Set(experienceBadges(x, null, 99).map((b) => b.key)); } catch (er) { return new Set(); } };
      const excludeIds = [];
      for (const pick of pairsWellWith(detail, pool, { max: 3, radiusMi: DETAIL_NEARBY_RADIUS_MI })) if (pick && pick.p && pick.p.id) excludeIds.push(pick.p.id);
      const shownSimilar = typeof similarPlaces === "function" ? similarPlaces(pool, detail, 4, badgesOf) : [];
      for (const row of shownSimilar || []) if (row && row.id) excludeIds.push(row.id);
      const alts = typeof betterAlternatives === "function" ? betterAlternatives(detail, pool, 3) : [];
      if (alts && alts.length) {
        for (const alt of alts) if (alt && alt.p && alt.p.id) excludeIds.push(alt.p.id);
      } else if (typeof relatedPicks === "function") {
        for (const row of relatedPicks(pool, detail, 4).filter((row) => row && row.id !== detail.id).slice(0, 3)) excludeIds.push(row.id);
      }
      const ranked = typeof similarPlaces === "function" ? similarPlaces(pool, detail, 12, badgesOf) : [];
      const nearbyStatus = venueNearby.status;
      nextStep = chooseDetailNextStep({
        place: detail,
        guides: detailGuides,
        similar: ranked,
        excludeIds,
        similarReady: nearbyStatus === "ready" || nearbyStatus === "error" || nearbyStatus === "unavailable" || pool.length > 0,
        cityNames: [detail.postalCity, detail.locality, detail.city, localityFromFormattedAddress(detail.address), placeHeaderLabel(detail)].filter(Boolean),
      });
    } catch (e) {
      // Literal on purpose. test-detail-photo-acquisition evals this slice
      // without the module scope, so this catch cannot call an import.
      nextStep = { kind: "guides", match: "next_step_failed", target: "guides", href: "/guides", title: "Wayfind guides", teaser: "", mins: null, region: "", kicker: "See the guides" };
    }
  }
  const nextStepKey = nextStep && detail ? detail.id + "|" + nextStep.match + "|" + nextStep.target : "";
  const nextStepShown = useRef("");
  useEffect(() => {
    if (!nextStepKey || !nextStep) return;
    if (nextStepShown.current === nextStepKey) return;
    nextStepShown.current = nextStepKey;
    if (nextStep.match === "guides_unconfigured" || nextStep.match === "next_step_failed") {
      try { console.error("[wf] detail next step used the guides index", nextStep.match); } catch (e) {}
    }
    try { logEvent(DETAIL_NEXT_STEP_SHOWN, detail, { match: nextStep.match, kind: nextStep.kind, target: nextStep.target }); } catch (e) {}
  }, [nextStepKey]);

  return (
        <div style={isSharedPlaceArrival ? { ...sheetBg, background: "#050608" } : sheetBg} onClick={() => window.history.back()}>
          <div style={{ ...sheet, overscrollBehaviorY: "contain", transition: SHEET_EASE }} onClick={(e) => e.stopPropagation()} onTouchStart={(e) => sheetDragStart(e, () => window.history.back())} onTouchMove={sheetDragMove} onTouchEnd={sheetDragEnd}>
            <Grabber />
            <div data-detail-hero data-detail-hero-state={showHero ? "decoded" : expandedHero ? "pending" : (detail && detail._liveState === "removed" ? "removed" : "terminal-unavailable")} style={{ position: "relative" }}>
              <button onClick={() => window.history.back()} aria-label="Back" style={{ position: "absolute", top: "max(8px, env(safe-area-inset-top))", left: 12, zIndex: 6, display: "inline-flex", alignItems: "center", justifyContent: "center", width: 44, height: 44, borderRadius: "50%", border: showHero ? "1px solid rgba(255,255,255,.28)" : `1px solid ${C.border}`, background: showHero ? "rgba(13,17,23,.55)" : C.card, backdropFilter: showHero ? "blur(6px)" : "none", color: showHero ? "#fff" : C.text, cursor: "pointer" }}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg></button>
              {expandedHero ? (
                <div data-detail-photo-gallery style={{ position: "relative", paddingTop: compactHero ? "env(safe-area-inset-top)" : "calc(52px + env(safe-area-inset-top))", minHeight: compactHero ? `calc(${PLACE_DETAIL_PHOTO_STANDARD.compactFrame.height}px + env(safe-area-inset-top))` : undefined }}>
                  <div data-detail-photo-media style={{ ...(compactHero ? PLACE_DETAIL_PHOTO_STANDARD.compactFrame : PLACE_DETAIL_PHOTO_STANDARD.frame), position: "relative", overflow: "hidden", background: C.bg }}>
                    {showHero ? <div ref={galleryRef} onScroll={onGalleryScroll} style={{ position: "absolute", inset: 0, display: "flex", gap: 0, overflowX: "auto", overscrollBehaviorX: "contain", scrollSnapType: "x mandatory", WebkitOverflowScrolling: "touch", scrollbarWidth: "none" }}>
                    {galleryPhotos.map((src, i) => (
                      <FallbackImg portraitFit defer={i >= 2} hideCredit={!!heroCredit} fit={PLACE_DETAIL_PHOTO_STANDARD.image.objectFit} alt={detail.name} key={src} src={src} icon={detail._event ? "🎟️" : undefined} category={primaryCategory(detail)} onClick={() => { setLightbox(src); try { logEvent("photo_viewer_open", detail, { surface: "place_sheet", photo_index: i + 1, photo_count: galleryPhotos.length }); } catch (e) {} }} style={{ width: "100%", flexShrink: 0, height: "100%", boxSizing: "border-box", paddingInline: 0, background: C.bg, scrollSnapAlign: "start", scrollSnapStop: "always", cursor: "zoom-in" }} />
                    ))}
                    </div> : <div data-detail-photo-pending style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: C.muted, fontSize: 12 }}>Loading photo…</div>}
                    {heroCredit ? <PhotoCredit onPhoto credit={heroCredit} /> : null}
                  </div>
                  {galleryPhotos.length > 1 && (
                    <>
                      {galleryIdx > 0 && (
                        <button onClick={() => scrollGallery(-1)} aria-label="Previous photo" style={{ ...galleryBtn("left"), top: arrowTop, left: compactHero ? 17 : 68 }}>‹</button>
                      )}
                      {galleryIdx < galleryPhotos.length - 1 && (
                        <button onClick={() => scrollGallery(1)} aria-label="Next photo" style={{ ...galleryBtn("right"), top: arrowTop, right: compactHero ? 17 : "auto", left: compactHero ? "auto" : 110 }}>›</button>
                      )}
                      <div aria-hidden="true" style={{ position: "absolute", top: "max(12px, calc(env(safe-area-inset-top) + 4px))", right: 12, zIndex: 6, padding: "3px 9px", borderRadius: 999, background: "rgba(13,17,23,.62)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)", border: "1px solid rgba(255,255,255,.16)", color: "#fff", fontSize: 11, fontWeight: 700, letterSpacing: ".02em", lineHeight: 1.5, pointerEvents: "none" }}>{galleryIdx + 1} / {galleryPhotos.length}</div>
                    </>
                  )}
                </div>
              ) : null}
              <div data-detail-headline style={{ padding: expandedHero ? "14px 18px 0" : "calc(52px + env(safe-area-inset-top)) 18px 0", minWidth: 0, overflowWrap: "anywhere" }}>
                  {(() => { const pc = primaryCategory(detail); return pc ? <div style={{ fontSize: 11, fontWeight: 800, color: C.light, textTransform: "uppercase", letterSpacing: "0.9px", marginBottom: 5 }}>{pc}</div> : null; })()}
                  <div style={{ fontSize: 27, fontWeight: 800, color: C.text, lineHeight: 1.13, letterSpacing: "-0.5px" }}>{detail.name}</div>
                  {expandedHero && creditCommission ? <div style={PLACE_DETAIL_PHOTO_STANDARD.creditSpace}>
                    <div data-detail-credit-line style={{ fontSize: 12, lineHeight: 1.45, color: "#C9D1D9" }}>
                      {creditCommission}
                    </div>
                  </div> : null}
                  <FeedbackSlot itemId={detail.id} name={detail.name} kind={detail._event ? "event" : "place"} eventEnd={detail._event && (detail._event.end || detail._event.eventEnd) || null} aliases={detail._event ? [detail._event.id, detail.id] : [detail.id]} />
              </div>
            </div>
            <div data-detail-body style={{ padding: "16px 16px calc(30px + env(safe-area-inset-bottom))", paddingTop: expandedHero ? 8 : 16 }}>
              {/* 1. Basics */}

              {(() => {
                // Events keep the venue address. A place shows a street from
                // its own record, then the shared location line.
                const line = detail._event ? (detail.address || "") : (recordStreet || detailLocationLine(detail));
                // A ride says which park it stands in before it names a town.
                const where = parkAround ? [`Inside ${parkAround.name}`, line].filter(Boolean).join(" · ") : line;
                return where ? (
                <a href={detail.mapsUrl} target="_blank" rel="noreferrer" style={{ display: "block", fontSize: 12.5, color: C.muted, textDecoration: "none", marginBottom: 14, lineHeight: 1.4 }}>{where}</a>
              ) : null; })()}
              {/* Verdict: one consistent row of the things that decide whether to go */}
              <div style={{ display: "flex", alignItems: "center", gap: 9, flexWrap: "wrap", marginBottom: 14, fontSize: 13, fontWeight: 700 }}>
                <PlaceScoreChip p={detail} size={13} />
                {isOwnerPick(detail) ? <span style={{ color: C.gold, fontWeight: 800, fontSize: 11 }}>✦ Curator's pick</span> : null}
                {(() => { const a = new Set((placePosts || []).map((x) => x.user_id)).size; if (!a) return null; return (<><span style={{ color: C.border }}>·</span><span style={{ color: C.muted, fontWeight: 700, fontSize: 11 }}>{a} member take{a === 1 ? "" : "s"}{a >= 3 ? " · in score" : ""}</span></>); })()}
                {detail.reviews > 0 && (<>
                  <span style={{ color: C.border }}>·</span>
                  <span onClick={() => { const n = !reviewsOpen; setReviewsOpen(n); if (n) loadFullInsight(detail, detailExtra); }} style={{ display: "inline-flex", alignItems: "center", gap: 4, color: C.muted, fontWeight: 700, fontSize: 11.5, cursor: "pointer" }}>{detail.reviews.toLocaleString()} review{detail.reviews === 1 ? "" : "s"}</span>
                </>)}
                {(() => { const _ta = taInfo[detail.id]; if (!_ta || _ta.none || _ta.rating == null) return null; return (<><span style={{ color: C.border }}>·</span><span style={{ display: "inline-flex", alignItems: "center", gap: 4, color: C.muted, fontSize: 12.5, fontWeight: 600 }}><span style={{ color: "#34E0A1", fontWeight: 800 }}>●</span>{_ta.rating}{_ta.reviews ? ` (${_ta.reviews.toLocaleString()})` : ""} on Tripadvisor</span></>); })()}
                {detail._event ? (() => {
                  const ef = formatEventDate(detail._event.date, detail._event.time);
                  const d = detail._event.date ? new Date(detail._event.date + "T00:00:00") : null;
                  const t0 = new Date(); t0.setHours(0, 0, 0, 0);
                  const diff = d && !isNaN(d) ? Math.round((d - t0) / 86400000) : null;
                  const when = ef.wd ? (ef.wd + ", " + ef.mo + " " + ef.day + (ef.time ? " · " + ef.time : "")) : (detail._event.time || "");
                  const rel = eventWhenLabel(detail._event); const label = diff != null && diff < 0 ? "Ended" : rel ? (rel + (ef.time ? " · " + ef.time : "")) : (when || "Event"); // v6.13: same-day label reflects the real hour
                  return (<>
                    <span style={{ color: C.border }}>·</span>
                    <span style={{ fontWeight: 800, color: diff != null && diff < 0 ? C.muted : C.accent }}>{label}</span>
                    {hourLines && (<span style={{ fontWeight: 600, fontSize: 11.5, color: C.muted }}>Venue hours</span>)}
                  </>);
                })() : openState == null ? null : (<>
                  <span style={{ color: C.border }}>·</span>
                  <span style={{ fontWeight: 800, color: openState ? C.green : C.red }}>{openState ? "Open now" : "Closed"}</span>
                </>)}
                {userDistance != null && (<><span style={{ color: C.border }}>·</span><a href={directionsUrl(detail) || detail.mapsUrl} target="_blank" rel="noreferrer" onClick={() => { try { logEvent("directions", detail, { src: "meta" }); } catch (e) {} }} style={{ color: C.light, fontWeight: 700, textDecoration: "none" }}>{userDistance.toFixed(1)} mi ▸</a></>)}
                {(() => { const cz = Dining.cuisineLabel(detail) || primaryCategory(detail); return cz ? (<><span style={{ color: C.border }}>·</span><button onClick={() => { try { logEvent("cuisine_link", detail, { cz }); } catch (e) {} openCuisine(cz, detail); }} style={{ background: "transparent", border: "none", padding: 0, color: C.light, fontWeight: 700, fontSize: "inherit", cursor: "pointer" }}>{cz} ›</button></>) : null; })()}
                {(() => { if (detail._event) return null; const isD = ["Food", "Nightlife"].includes(Ranking.coarseCat(detail) || ""); const cost = isD ? Dining.costForTwo(detail) : null; /* PriceBadge reads the NUMBER, not the glyph string: detail.price was pre-rendered "$$" with no word, and a glyph without its label is exactly the half-signal that let "$$$$" and "Moderate" disagree. costForTwo stays ahead of it — a real dollar range for two is more specific than a band. */ const lvl = priceLevelOf(detail.priceNum != null ? detail.priceNum : (detail.price_level != null ? detail.price_level : detail.priceLevel)); if (cost && cost.listed) return (<><span style={{ color: C.border }}>·</span><span style={{ color: C.green, fontWeight: 800 }}>{cost.text}</span></>); if (lvl) return (<><span style={{ color: C.border }}>·</span><PriceBadge level={lvl} /></>); return null; })()}
              </div>
              <AwardsRail place={detail} colors={C} />
              {/* What the place is, before anything to tap (2026-12-31, owner: "why do
                  places like this not have any information"). This text used to print near
                  the very bottom of the sheet, so a card that held a description opened
                  blank. Never headed as a Wayfind opinion: it is a description or a plain
                  fact sentence (lib/placeAbout.js). */}
              {aboutText ? (
                <p data-detail-about style={{ margin: "0 0 12px", fontSize: 14.5, lineHeight: 1.5, color: C.text, overflowWrap: "anywhere" }}>{aboutText}</p>
              ) : null}
              {parkAround || closedParkLine ? (
                <div data-detail-park style={{ marginBottom: 12, padding: "9px 12px", borderRadius: 12, background: C.card, border: `1px solid ${C.border}`, fontSize: 13, lineHeight: 1.45, color: C.light }}>
                  {closedParkLine || `You need ${parkAround.ticket} to get in.`}
                </div>
              ) : null}
              {!detail._event && !parkAround && !closedParkLine && Tags.requiresParkAdmission(detail.types) && !isVerifiedFreePlace(hydratedDetail, effectiveEditorialForTruth) && !isMunicipalSplashOrPublicPark(hydratedDetail, effectiveEditorialForTruth) && (
                <div style={{ fontSize: 11.5, fontWeight: 600, color: C.muted, marginTop: -4, marginBottom: 12 }}>May require park admission.</div>
              )}

              <div data-detail-feedback style={{ margin: "0 2px 10px" }}>
                <CommunityFooter key={detailFeedbackPath(detail)} compact path={detailFeedbackPath(detail)} loc={locName || ""} build={BUILD_ID || ""} userId={user?.id || null} />
              </div>

              {/* Premium action dock (v6.72): verdict pill + Add to plan + primary CTA ladder. */}
              <div style={{ marginBottom: 16, padding: 10, background: "linear-gradient(145deg, rgba(25,34,47,.98), rgba(12,18,27,.98))", border: `1px solid ${C.border}`, borderRadius: 16, boxShadow: "0 16px 34px rgba(0,0,0,.24)" }}>

                {!detail._event && verdict && <VerdictPill verdict={verdict} />}
                {/* v6.44: the second column exists only if BookingCTA will actually
                    render into it. Previously this was always 2 columns, so a place
                    with no booking target left "Directions" at half width beside an
                    empty cell (owner-reported, with a photo). */}
                {/* v6.77: ONE primary, resolved by primaryCta above. The orange
                    slot now belongs to whatever EARNS — it used to belong to
                    Directions, which earns nothing, while the booking CTA sat in
                    a second cell. Directions moved to the secondary row unless it
                    IS the resolved primary (the honest terminal). Single column
                    always, so the v6.44 "half-width Directions beside a hole"
                    bug cannot return by way of an empty second cell. */}
                <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 8 }}>
                  <PrimaryActionButton
                    primaryCta={primaryCta}
                    detail={ctaDetail || detail}
                    kind={placeKind(detail)}
                    viaTours={viaTours}
                    locName={ctaLocName}
                    logEvent={logEvent}
                    addReservation={addReservation}
                    openExternal={openExternal}
                    ctaRef={ctaRef}
                    onClick={handlePrimaryCtaClick}
                    onFallbackPlan={addToPlan}
                  />
                </div>
                {ftcNearPrimary && !(expandedHero && creditCommission) && <FTCDisclosure />}
                {/* One balanced secondary bar. Directions used to occupy a row
                    by itself above reactions, which made the dock look like two
                    unrelated button systems. Keep every secondary action on the
                    same baseline; the earning/decision CTA remains the sole
                    full-width primary above.

                    IT WRAPS, AND IT HAS TO. Five children with hard minimum
                    widths on one non-wrapping line came to 92+44+44+104+88 plus
                    four 8px gaps = 404px of irreducible width, inside about
                    338px of content on a 390px phone. Flex cannot shrink past a
                    min-width, so the row simply hung 66px out of the sheet and
                    took the sheet's scroll position with it — the owner's photo
                    of a title reading "y's Jamaican Grill".

                    The three labelled buttons are now 46% each, which is the
                    number that makes the wrap point independent of the viewport:
                    two of them plus the pair of 44px icons can never share a
                    line at any width this sheet reaches, so it always lands as
                    [Directions][+][-] / [Add][Share] instead of overflowing at
                    some widths and not others. */}
                <div data-detail-secondary-actions style={{ display: "flex", flexWrap: "wrap", alignItems: "stretch", gap: 8, marginTop: 8 }}>
                  {primaryCta.type !== "directions" && (
                    <a data-detail-directions href={directionsUrl(detail) || detail.mapsUrl} target="_blank" rel="noreferrer" onClick={() => { try { logEvent("directions", detail); } catch (e) {} }} style={{ flex: "1 1 46%", minWidth: 92, height: 44, padding: "0 10px", background: "rgba(255,255,255,.06)", border: `1px solid ${C.border}`, borderRadius: 12, color: C.accent, fontSize: 12.5, fontWeight: 800, textDecoration: "none", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, whiteSpace: "nowrap" }} aria-label="Directions">
                      <span>Directions</span><span aria-hidden="true">↗</span>
                    </a>
                  )}
                  {!detail._event && (<>
                    <button onClick={(e) => toggleLike(e, detail)} aria-label={liked[detail.id] ? "Remove like" : "Like"} aria-pressed={!!liked[detail.id]} style={{ flexShrink: 0, width: 44, height: 44, background: liked[detail.id] ? C.adim : "rgba(255,255,255,.035)", border: `1px solid ${liked[detail.id] ? C.light : C.border}`, borderRadius: 12, color: liked[detail.id] ? C.light : C.text, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><svg width="17" height="17" viewBox="0 0 24 24" fill={liked[detail.id] ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 10v11" /><path d="M7 10l4-7c1.5 0 2.5 1 2.5 2.5V10h4.6a2 2 0 0 1 2 2.4l-1.2 6A2 2 0 0 1 17 20H7" /></svg></button>
                    <button onClick={(e) => toggleDislike(e, detail)} aria-label="Not for me" style={{ flexShrink: 0, width: 44, height: 44, background: "rgba(255,255,255,.035)", border: `1px solid ${disliked[detail.id] ? C.red : C.border}`, borderRadius: 12, color: disliked[detail.id] ? C.red : C.text, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transform: "rotate(180deg)" }}><path d="M7 10v11" /><path d="M7 10l4-7c1.5 0 2.5 1 2.5 2.5V10h4.6a2 2 0 0 1 2 2.4l-1.2 6A2 2 0 0 1 17 20H7" /></svg></button>
                  </>)}
                  <button data-add-to-trip onClick={addToPlan} aria-label={isSaved(detail.id) ? "In your trip" : "Add to my trip"} style={{ flex: "1 1 46%", minWidth: 104, height: 44, padding: "0 10px", background: isSaved(detail.id) ? C.adim : "rgba(255,255,255,.06)", border: `1px solid ${isSaved(detail.id) ? C.light : C.border}`, borderRadius: 12, color: isSaved(detail.id) ? C.light : C.text, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 12.5, fontWeight: 800, whiteSpace: "nowrap" }}>{isSaved(detail.id) ? "\u2713 In my trip" : "\u2661 Add to my trip"}</button>
                  <button onClick={() => openDetailShare(false)} aria-label={lunchChallengeView ? "Challenge someone for Lunch in My City" : "Share"} style={{ flex: "1 1 46%", minWidth: 88, height: 44, padding: "0 10px", background: lunchChallengeView ? "linear-gradient(135deg,#F97316,#FBBF24)" : "rgba(255,255,255,.035)", border: `1px solid ${lunchChallengeView ? "#F8D447" : C.border}`, borderRadius: 12, color: lunchChallengeView ? "#10151B" : C.text, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 12.5, fontWeight: lunchChallengeView ? 900 : 750, whiteSpace: "nowrap" }}><span aria-hidden="true">{lunchChallengeView ? "⚡" : "↗"}</span><span>{lunchChallengeView ? "Challenge" : "Share"}</span></button>
                  {!lunchChallengeView && (
                    <button data-detail-ask-someone onClick={() => openDetailShare(true)} aria-label={`Ask someone to ${detail.name}`} style={{ flex: "1 1 100%", minWidth: 120, height: 44, padding: "0 12px", background: "rgba(249,115,22,.1)", border: `1px solid rgba(249,115,22,.38)`, borderRadius: 12, color: C.light, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 12.5, fontWeight: 800, whiteSpace: "nowrap" }}><span aria-hidden="true">♡</span><span>{detail._event ? "Ask someone to go" : "Ask someone"}</span></button>
                  )}
                </div>
              </div>
              {(() => { /* Verified Florida vacation-rental browsing, through the tracked commerce route only. */
                const _ty = ((detail.types || []).join(" ")).toLowerCase();
                if (!/lodging|hotel|resort|motel|bed_and_breakfast|guest_house/.test(_ty)) return null;
                const _vu = Aff.vrboUrl(locName);
                if (!_vu || !isEarningGoHref(_vu)) return null;
                return <VacationRentalLink href={_vu} contentId={detail.id} city={locName} />;
              })()}

              {/* 2026-09-23 (owner): ONE disclosure line per detail sheet. When the
                  line already rendered under the primary action, this one stays off. */}
              {!ftcNearPrimary && <BookingCTA variant="disclosure" detail={detail} kind={placeKind(detail)} viaTours={viaTours} />}

              <PlaceContact
                phone={(detailExtra && detailExtra.phone) || (openFacts && openFacts.phone) || null}
                websiteHref={websiteHref}
                hoursKnown={!!hourLines || !!detail._event}
                settled={!!detailExtra}
                onTap={(action) => { try { logEvent(action, detail, { src: "detail_contact" }); } catch (e) {} }}
              />

              <YourGamePlan
                plan={gamePlan}
                expanded={gamePlanExpanded}
                onToggleExpand={handleGamePlanToggle}
                onOpenPlace={openDetail}
                openExternal={openExternal}
                isEvent={!!detail._event}
                onTrip={typeof isOnTrip === "function" ? isOnTrip(detail) : isSaved(detail.id)}
                onAddToItinerary={handleGamePlanItinerary}
                onAskSomeone={() => openDetailShare(true)}
                suppressVerdict={!detail._event && Boolean(verdict)}
              />

              {hourLines && (
                <div data-detail-hours="1" style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: "10px 12px", marginBottom: 14 }}>
                  {(() => {
                    // v6.31: hours come from whichever source we already have — the
                    // detail fetch (detailExtra.hours), the weekday text captured
                    // at search time (detail.oh.weekdayDescriptions), or Wayfind's
                    // owned editorial hours (hydratedDetail.oh.weekdayDescriptions).
                    const isOwnedHours = !(detailExtra && Array.isArray(detailExtra.hours) && detailExtra.hours.length > 0 && detailExtra.source !== "owned_snapshot")
                      && (Boolean(detail && detail.oh && (detail.oh._source === "atlas_editorial" || detail.oh.source === "wayfind_editorial_hours" || detail.oh.source === "wayfind_owned_truth"))
                        || (!(detail.oh && Array.isArray(detail.oh.weekdayDescriptions) && detail.oh.weekdayDescriptions.length > 0)
                          && (Boolean(hydratedDetail && hydratedDetail.oh && (hydratedDetail.oh.source === "wayfind_editorial_hours" || hydratedDetail.oh.source === "wayfind_owned_truth" || hydratedDetail.oh._source === "atlas_editorial"))
                            || Boolean(effectiveEditorial && typeof effectiveEditorial.hoursText === "string" && effectiveEditorial.hoursText.trim()))));
                    const lines = hourLines;
                    if (lines) {
                      return (<>
                        {lines.map((line, i) => {
                          const parts = line.split(": ");
                          return (
                            <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 12.5, color: C.light, padding: "2px 0" }}>
                              <span style={{ fontWeight: 600, color: C.text }}>{parts[0]}</span>
                              <span style={{ textAlign: "right" }}>{parts.slice(1).join(": ")}</span>
                            </div>
                          );
                        })}
                        {/* v6.34: attribution renders only under real hours. It used
                            to sit under an empty hours panel too, crediting Google
                            for hours we don't have. */}
                        {(() => {
                          const asOfMs = typeof hydratedDetail?.hoursAsOf === "number"
                            ? hydratedDetail.hoursAsOf
                            : typeof hydratedDetail?.hoursAsOf === "string"
                              ? Date.parse(hydratedDetail.hoursAsOf)
                              : (typeof detail?.hoursAsOf === "number"
                                  ? detail.hoursAsOf
                                  : typeof detail?.hoursAsOf === "string"
                                    ? Date.parse(detail.hoursAsOf)
                                    : null);
                          const isHoursStale = Boolean(isOwnedHours && asOfMs && Number.isFinite(asOfMs) && (Date.now() - asOfMs > 90 * 86400000));
                          return (
                            <>
                              <div
                                {...(isHoursStale ? { "data-hours-stale": "true" } : {})}
                                style={{ fontSize: 10.5, color: C.muted, opacity: 0.7, marginTop: 8 }}
                              >
                                {isOwnedHours ? "Verified hours from Wayfind." : "Hours from Google."}
                              </div>
                              {isHoursStale && (
                                <div style={{ fontSize: 10, color: C.muted, opacity: 0.6, marginTop: 2 }}>
                                  Hours confirmed over 90 days ago · seasonal hours may vary.
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </>);
                    }
                    return null;
                  })()}
                </div>
              )}

              {Array.isArray(detail._children) && detail._children.length ? (
                <section data-contained-venues style={{ margin: "10px 0 16px", padding: "13px 14px", background: "rgba(255,255,255,.025)", border: `1px solid ${C.border}`, borderRadius: 14 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 800, color: C.light, letterSpacing: ".6px", textTransform: "uppercase" }}>Inside {detail.name}</div>
                  <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.45, marginTop: 4 }}>Included highlights at this destination — not separate places to visit.</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginTop: 9 }}>
                    {detail._children.slice(0, 6).map((child) => (
                      <span key={child.id || child.name} style={{ display: "inline-flex", alignItems: "center", gap: 5, maxWidth: "100%", padding: "6px 10px", borderRadius: 999, background: C.bg, border: `1px solid ${C.border}`, color: C.text, fontSize: 12, fontWeight: 700 }}>
                        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{child.name}</span>
                        {child.rating != null ? <span style={{ color: C.gold, flexShrink: 0 }}>{child.rating}★</span> : null}
                      </span>
                    ))}
                  </div>
                </section>
              ) : null}

              {/* Why Wayfind picked this: the soul of the page. One grounded paragraph, written and validated as a single unit — never stitched together from separate loose fields. */}
              {/* v6.60 (owner, brand integrity — the Ryan's Coffee House bug):
                  "Why Wayfind picked this" is a Wayfind OPINION. It renders ONLY
                  when we actually have one — a review-grounded insight or a
                  curated editorial. It must NEVER stamp that header over generic
                  filler ("A highly reviewed nearby option..."). When there is no
                  real opinion the block is omitted; the neutral Google summary
                  still renders below, clearly sourced. */}
              {(() => {
                // v8.91 (owner): never paint the
                // heading, an LLM loading shell, or an empty paragraph.
                // insightLoading used to flash "Why Wayfind picked this" +
                // "Reading the reviews", then write nothing when the model
                // returned blank. Empty is a valid answer — hide the chrome.
                // v6.9x: /api/insight compact returns one field, already
                // through validateWhyParagraph. This gate is the render
                // contract: whitespace / filler / error / still-loading
                // all become "" and the block is omitted.
                  const body = whyWayfindPickedBody(insight) || whyWayfindPickedBody({ why_wayfind_picked_this: editorial?.why });
                  if (!body) return null;
                return (
                  <div style={{ marginBottom: 16, background: `linear-gradient(160deg, ${C.adim} 0%, ${C.card} 62%)`, border: `1px solid ${C.border}55`, borderRadius: 14, padding: "13px 14px" }}>
                    <div style={{ fontSize: 10.5, fontWeight: 800, color: C.light, letterSpacing: "0.6px", textTransform: "uppercase" }}>{detail._event ? "Why this venue" : "Why Wayfind picked this"}</div>
                    <div style={{ fontSize: 14.5, color: C.text, lineHeight: 1.6, marginTop: 8, fontWeight: 500 }}>{body}</div>
                  </div>
                );
              })()}
              {/* v6.9x (owner, editorial-quality audit 2026-08-01): the ONLY
                  what-to-order block on the page — the duplicate "Must try"
                  render that used to live inside "Tips, videos & more" below
                  is gone. Reads insightFull.what_to_order (validated via
                  filterSupportedItems, ranked by distinctiveness rather than
                  raw mention frequency) plus the new pairs_well and caveat
                  fields — nothing here rides along unvalidated. */}
              {!detail._event && insightFull && Array.isArray(insightFull.what_to_order) && insightFull.what_to_order.filter((x) => x && String(x).trim()).length > 0 && (
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: C.text, marginBottom: 8 }}>{Tags.sectionLabel(Tags.resolveIdentity(detail.types || []))}</div>
                  {insightFull.what_to_order.filter((x) => x && String(x).trim()).slice(0, 5).map((d, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "baseline", gap: 9, marginBottom: 5 }}>
                      <span style={{ color: C.light, fontWeight: 800, fontSize: 12, flexShrink: 0 }}>{i + 1}</span>
                      <span style={{ fontSize: 13.5, fontWeight: 600, color: C.text, lineHeight: 1.4 }}>{d}</span>
                    </div>
                  ))}
                  {insightFull.pairs_well && String(insightFull.pairs_well).trim() && <div style={{ fontSize: 12.5, color: C.muted, marginTop: 6, lineHeight: 1.4 }}><span style={{ color: C.light, fontWeight: 700 }}>Pairs well: </span>{insightFull.pairs_well}</div>}
                  {insightFull.caveat && String(insightFull.caveat).trim() && <div style={{ fontSize: 12.5, color: C.muted, marginTop: 4, lineHeight: 1.4 }}><span style={{ color: C.light, fontWeight: 700 }}>Good to know: </span>{insightFull.caveat}</div>}
                  <div style={{ fontSize: 10.5, color: C.muted, opacity: 0.7, marginTop: 7 }}>The signature picks, not just what gets mentioned most.</div>
                </div>
              )}

              {/* 3. Insider tip */}
              {/* v6.60 (owner) — the Wayfind take as a PEEK-CAROUSEL of labeled
                  cards: the swipe-one-at-a-time feel, but the next card peeks in
                  and every card wears its label, so nothing is hidden. Order:
                  Why go -> Known for -> Insider move -> Why it stands out ->
                  Good to know -> Heads up (remaining aspects appended so nothing
                  is dropped). Body is near-white, 14px, REGULAR weight — larger
                  and lighter than the label, the readability fix the owner asked
                  for. */}
              {editorial ? <WayfindTakeRail editorial={editorial} alreadyShown={whyWayfindPickedBody(insight) || whyWayfindPickedBody({ why_wayfind_picked_this: editorial?.why })} /> : null}

              {(() => { const _wn = !detail._event ? resolveWayfindNotes(detail.name) : null; if (!_wn) return null; return (
                <div style={{ marginBottom: 16, background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: "12px 14px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 7 }}>
                    <span style={{ fontSize: 10.5, fontWeight: 800, color: C.light, letterSpacing: "0.6px", textTransform: "uppercase" }}>Insider notes</span>
                    <span style={{ fontSize: 9.5, color: C.muted }}>Curated by Wayfind</span>
                  </div>
                  {_wn.map((n, i) => { const o = typeof n === "string" ? { text: n } : n; return (
                    <div key={i} style={{ marginTop: i ? 8 : 0 }}>
                      <div style={{ fontSize: 13, color: C.text, lineHeight: 1.55 }}>{o.text}</div>
                      {o.url && (
                        <a href={o.url} target="_blank" rel="noreferrer" onClick={() => { try { logEvent("note_link", detail, { label: o.label || "" }); } catch (e) {} }} style={{ display: "inline-flex", alignItems: "center", gap: 7, marginTop: 7, padding: "9px 15px", borderRadius: 999, background: C.adim, border: `1.5px solid ${C.border}`, color: C.light, fontSize: 12.5, fontWeight: 800, textDecoration: "none" }}>🎟 {o.label || "Open link"} ↗</a>
                      )}
                    </div>
                  ); })}
                </div>
              ); })()}

              {(() => { const _ins = insider[detail.id]; if (!_ins || _ins.none) return null; const _cf = curatedFor && curatedFor(detail); const rows = [["🗝️", "Insider tip", _ins.tip], ["🕐", "When to go", _ins.bestTime], ["⭐", "Don't miss", _ins.dontMiss], ["💡", "Fun fact", (_cf && _cf.funFact) || _ins.funFact]].filter((r) => r[2]); if (!rows.length) return null; return (
                <div style={{ marginBottom: 16, background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: "12px 14px" }}>
                  <div style={{ fontSize: 10.5, fontWeight: 800, color: C.gold, letterSpacing: "0.6px", textTransform: "uppercase", marginBottom: 8 }}>🔑 Insider intel</div>
                  {_ins.special ? <div style={{ fontSize: 13.5, fontWeight: 700, color: C.text, marginBottom: 8, lineHeight: 1.4 }}>{_ins.special}</div> : null}
                  {rows.map(([ic, lb, tx], i) => (
                    <div key={lb} style={{ display: "flex", gap: 9, padding: "6px 0", borderTop: i ? `1px solid ${C.border}` : "none" }}>
                      <span style={{ flexShrink: 0, fontSize: 14 }}>{ic}</span>
                      <div style={{ fontSize: 12.5, color: C.light, lineHeight: 1.45 }}><b style={{ color: C.text }}>{lb}:</b> {tx}</div>
                    </div>
                  ))}
                </div>
              ); })()}

              {/* Place-specific discovery loop. Distance is measured from the
                  current venue, not from the reader, and role-fit changes with
                  the current place. Partner inventory decorates a good match;
                  it never decides which match earns a slot. */}
              {!detail._event && (() => {
                const nextPool = venueNearby.places;
                const picks = pairsWellWith(detail, nextPool, { max: 3, radiusMi: DETAIL_NEARBY_RADIUS_MI })
                  .map((pick) => ({ ...pick, partner: placePartnerPick(pick.p, pinQ) }));
                if (!picks.length) return null;
                return (
                  <div style={{ marginBottom: 16 }} data-where-to-go-next>
                    <div style={{ fontSize: 10, fontWeight: 900, letterSpacing: "1.25px", textTransform: "uppercase", color: C.accent, marginBottom: 4 }}>Keep the day going</div>
                    <div style={{ fontSize: 17, fontWeight: 850, color: C.text, marginBottom: 3 }}>Where to go next</div>
                    <div style={{ fontSize: 12.5, color: C.muted, lineHeight: 1.45, marginBottom: 10 }}>Matched to this stop. Distances are from your current location.</div>
                    {picks.map(({ p, partner, reason, pairDistMi }) => (
                      <WhereToGoNextRow key={"next-" + p.id} p={p} partner={partner} reason={reason} pairDistMi={pairDistMi} openDetail={openDetail} liveOpen={liveOpen} FallbackImg={FallbackImg} ctaCity={ctaCity} />
                    ))}
                    {picks.some((pick) => pick.partner) ? <FTCDisclosure /> : null}
                  </div>
                );
              })()}

              {/* Build a day around this place: a card IN the page, never a
                  floating bar (owner 2026-12-07: "I don't like the way this
                  floats"). It follows "Where to go next", where planning the
                  rest of the day is the natural next thought. */}
              {!detail._event && (() => {
                const offer = placeDayOffer({ name: detail.name, city: ctaCity });
                return (
                  <div data-build-a-day="" style={{ marginBottom: 16, background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: "14px" }}>
                    <div style={{ fontSize: 15, fontWeight: 800, color: C.text, lineHeight: 1.35, marginBottom: 10 }}>{offer.message}</div>
                    <button type="button" data-build-a-day-cta=""
                      onClick={() => {
                        try { logEvent("build_a_day_tap", detail, { surface: "detail_inline" }); } catch (e) {}
                        openWayfindPlanner({ surface: "detail_build_a_day", city: offer.city || "", seedPlace: detail, prompt: offer.seedPrompt, pathname: typeof window !== "undefined" ? window.location.pathname : "/" });
                      }}
                      style={{ display: "block", width: "100%", minHeight: 46, padding: "0 16px", borderRadius: 999, border: "none", background: C.accent, color: "#0D1117", fontSize: 15, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>
                      {offer.ctaLabel}
                    </button>
                  </div>
                );
              })()}

              <div id="wf-place-parking-map">
                <PlaceParkingMap place={detail} nearby={venueNearby} deviceLoc={!ctx.locApprox ? (ctx.deviceLoc || null) : null} />
              </div>

              <div style={{ marginBottom: 16 }}>
              {!detail._event && nearbyTourListAllowed(detail, pinQ) && ["museum", "wildlife", "entertainment", "scenic", "beach", "nature", "landmark", "waterfront"].includes(placeKind(detail)) && (() => {
                const _hasNoteUrl = (() => { const _n = resolveWayfindNotes(detail.name); return !!(_n && _n.some((x) => x && typeof x === "object" && x.url)); })();
                // Affiliate leak closure (2026-10-22, The Ringling): a tickety
                // place (museum/attraction) whose primary honestly cannot be
                // a Book button — no verified product sells its admission —
                // keeps its official-site/Directions links, but the tracked
                // tickets CTA (BookingCTA's Search Viator fallback through
                // /api/viator/go) must still render. The editorial-note
                // suppression may not remove the only tracked outbound on a
                // tickety sheet, so it applies only to non-tickety places.
                return <BookingCTA variant="list" detail={detail} kind={placeKind(detail)} viaTours={viaTours} logEvent={logEvent} addReservation={addReservation} openExternal={openExternal} locName={locName} suppressFallback={(_hasNoteUrl && !Aff.isTicketyPlace(detail)) || primaryCta.actionSource === "partner_park"} placeId={detail.id} city={ctaCity} />;
              })()}
              {/* Travelpayouts "Book it" complement (ships dark; renders nothing until an owner sets program ids + NEXT_PUBLIC_BOOK_IT=on). Never duplicates the Viator CTA above. Scoped to non-events, which have their own ticket flow. */}
              {!detail._event && <BookItLink detail={detail} city={locName ? locName.split(",")[0] : ""} logEvent={logEvent} addReservation={addReservation} />}

              {/* Creator credit and official embeds follow the place logistics. */}
              {!detail._event && (() => {
                const posts = creatorVideosFor(detail, locName).map((post) => ({ post, actionLabel: creatorPostActionLabel(post.platform, post.url) }));
                const cvs = posts.filter(({ actionLabel }) => actionLabel);
                const unavailable = posts.find(({ post, actionLabel }) => post.creator && !actionLabel);
                if (!cvs.length && !unavailable) return null;
                return (
                  <div style={{ marginBottom: 16 }}>
                    {cvs.map(({ post: v, actionLabel }, i) => {
                      const p = PLATFORM[v.platform] || PLATFORM.tiktok;
                      const handle = v.creator ? "@" + v.creator : null;
                      const instagramPost = actionLabel === "View post";
                      const headline = instagramPost
                        ? (handle ? `View ${handle}'s post about ${detail.name}` : `View ${detail.name} on Instagram`)
                        : (handle ? `Watch ${handle}'s video about ${detail.name}` : `See ${detail.name} on ${p.label}`);
                      return (
                        <CreatorVideoAction key={"cvid" + i} platform={v.platform} url={v.url} label={`${headline} in Wayfind`}
                           onClick={() => { try { logEvent("creator_video", detail, { platform: v.platform, creator: v.creator || "" }); } catch (e) {} }}
                           className="wf-social-glow"
                           style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, textDecoration: "none", background: `linear-gradient(160deg, ${p.color}1f 0%, ${C.card} 60%)`, border: `1.5px solid ${p.color}`, borderRadius: 14, padding: 12, marginBottom: i < cvs.length - 1 ? 10 : 0, minHeight: 44, "--glow-rgb": PLATFORM_RGB[v.platform] || PLATFORM_RGB.tiktok }}>
                          <div style={{ position: "relative", flexShrink: 0, width: 88, height: 88, borderRadius: 11, overflow: "hidden", background: `linear-gradient(135deg, ${p.color} 0%, #0D1117 130%)`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                            {v.thumbnail ? <FallbackImg src={v.thumbnail} icon={instagramPost ? "▧" : "▶️"} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
                              : <CreatorPlaceCover placeId={detail.id} alt={detail.name || ""} compact />}
                            {!instagramPost ? <span aria-hidden="true" style={{ position: "relative", width: 36, height: 36, borderRadius: "50%", background: "rgba(13,17,23,.66)", border: "1.5px solid rgba(255,255,255,.92)", color: "#fff", fontSize: 15, display: "flex", alignItems: "center", justifyContent: "center", paddingLeft: 3 }}>▶</span> : null}
                          </div>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: "0.6px", textTransform: "uppercase", color: p.color, marginBottom: 3 }}>Featured on {p.label}</div>
                            <div style={{ fontSize: 14.5, fontWeight: 800, color: C.text, lineHeight: 1.25 }}>{headline}</div>
                            {captionFor(v) && <div style={{ fontSize: 12, color: C.muted, marginTop: 4, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", lineHeight: 1.35 }}>{captionFor(v)}</div>}
                            <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 7 }}>
                              <span style={{ fontSize: 12.5, fontWeight: 800, color: p.color }}>{actionLabel}</span>
                              {handle && <span style={{ fontSize: 11.5, color: C.muted }}>· by {handle}</span>}
                            </div>
                          </div>
                        </CreatorVideoAction>
                      );
                    })}
                    {unavailable ? <p data-creator-post-unavailable="" style={{ color: C.muted, fontSize: 12.5, margin: cvs.length ? "10px 0 0" : 0 }}>
                      @{unavailable.post.creator}&apos;s {PLATFORM[unavailable.post.platform]?.label || unavailable.post.platform} post is unavailable in Wayfind.
                    </p> : null}
                  </div>
                );
              })()}

              {!detail._event && (
                <PlacePhotoContribution
                  place={detail}
                  user={user}
                  authReady={authReady}
                  setAuthOpen={setAuthOpen}
                  showToast={showToast}
                  logEvent={logEvent}
                />
              )}

              {/* Review/photo nudge (2026-08-01, owner: "recommend the user to
                  post a review and share photos"). The Community takes box
                  below already accepts both — a review-typed note plus up to
                  4 photos — this just turns that into an actively-recommended
                  action instead of a passive box the reader has to notice on
                  their own. Scrolls to and focuses the SAME textarea/upload
                  control, not a second entry point. */}
              {!detail._event && (
                <button
                  onClick={() => {
                    try { noteRef.current && noteRef.current.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" }); } catch (e) {}
                    try { setCommentType("Review"); } catch (e) {}
                    try { noteRef.current && noteRef.current.focus({ preventScroll: true }); } catch (e) {}
                    try { logEvent("review_prompt_tap", detail, {}); } catch (e) {}
                  }}
                  style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, width: "100%", marginBottom: 16, padding: "12px 14px", background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, cursor: "pointer", textAlign: "left" }}
                >
                  <span style={{ display: "flex", alignItems: "center", gap: 9 }}>
                    <span style={{ fontSize: 18 }}>⭐</span>
                    <span>
                      <span style={{ display: "block", fontSize: 13.5, fontWeight: 800, color: C.text }}>Been here?</span>
                      <span style={{ display: "block", fontSize: 12, color: C.muted, marginTop: 1 }}>Leave a review and share your photos</span>
                    </span>
                  </span>
                  <span style={{ fontSize: 18, color: C.muted, flexShrink: 0 }}>›</span>
                </button>
              )}

              {!detail._event && (
                <div id="wf-community-takes" style={{ marginBottom: 16, background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: "12px 14px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 9 }}>
                    <span style={{ fontSize: 10.5, fontWeight: 800, color: C.light, letterSpacing: "0.6px", textTransform: "uppercase" }}>Community takes</span>
                    {placePosts.length > 0 && <span style={{ fontSize: 10, color: C.muted }}>{placePosts.length}</span>}
                  </div>
                  <div style={{ marginBottom: placePosts.length ? 12 : 0, paddingBottom: placePosts.length ? 12 : 0, borderBottom: placePosts.length ? `1px solid ${C.border}` : "none" }}>
                    <div style={{ fontSize: 12.5, fontWeight: 800, color: C.text, marginBottom: 2 }}>Add yours</div>
                    {/* 2026-08-01 (owner: a signed-out visitor wrote a full
                        review with 4 photos, was prompted to sign in only at
                        Save, and lost the photos — signInWithProvider does a
                        real browser redirect to the OAuth provider and back
                        (supabase.auth.signInWithOAuth), which wipes every
                        in-memory pendingPhotos File/blob-URL; there was never
                        anywhere else they lived. Text alone survived via the
                        wf_place_comments localStorage mirror, which is why it
                        looked like "everything" vanished but really only the
                        untransferable part did. Gating sign-in to the FIRST
                        tap — before a single character or photo is added —
                        removes the loss window entirely instead of trying to
                        make an OAuth redirect survive unsaved blobs. Mirrors
                        the authReady && !user pattern already used to gate
                        Favorites/Itinerary (AuthWall), so there is no flash of
                        an editable box before the real signed-out state is
                        known. */}
                    {authReady && !user ? (
                      <div style={{ textAlign: "center", padding: "16px 8px" }}>
                        <div style={{ fontSize: 12.5, fontWeight: 700, color: C.text, marginBottom: 4 }}>Sign in to add a tip, review, or photos</div>
                        <div style={{ fontSize: 11, color: C.muted, marginBottom: 12, lineHeight: 1.4 }}>So your write-up and photos never get lost mid-post, sign in first — then write.</div>
                        <button onClick={() => setAuthOpen(true)} style={{ minHeight: 38, padding: "8px 20px", borderRadius: 12, background: C.accent, border: "none", color: "#0D1117", fontSize: 12.5, fontWeight: 800, cursor: "pointer" }}>Sign in</button>
                      </div>
                    ) : (<>
                    <div style={{ fontSize: 10.5, color: C.muted, marginBottom: 8 }}>Posts to this page for everyone to see.</div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
                      {["Tip", "Best dish", "Warning", "Review"].map((t) => (
                        <button key={t} onClick={() => setCommentType(t)} style={{ padding: "5px 11px", borderRadius: 999, border: `1px solid ${commentType === t ? C.light : C.border}`, background: commentType === t ? C.adim : "transparent", color: commentType === t ? C.light : C.muted, fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}>{t}</button>
                      ))}
                    </div>
                    <textarea key={detail.id} ref={noteRef} defaultValue={(placeComments[detail.id] && placeComments[detail.id].text) || ""} onChange={(e) => setNoteLen(e.target.value.length)} maxLength={COMMENT_MAX_CHARS} placeholder={"Share your " + commentType.toLowerCase() + " for this place."} rows={4} style={{ width: "100%", resize: "vertical", background: "rgba(22,27,34,.75)", border: `1px solid ${C.border}`, borderRadius: 10, padding: "10px 12px", color: C.text, fontSize: 16, lineHeight: 1.45, fontFamily: "inherit", boxSizing: "border-box", outline: "none" }} />
                    <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 3 }}>
                      <span style={{ fontSize: 10.5, color: noteLen >= COMMENT_MAX_CHARS ? "#F26D6D" : C.muted }}>{noteLen.toLocaleString()} / {COMMENT_MAX_CHARS.toLocaleString()}</span>
                    </div>

                    {/* Photos (v6.54, owner: "allow the user to also post pictures on
                        the review"). Previews are free (local object URLs) — nothing
                        uploads until Save, same moment text is posted. */}
                    {(existingPhotoUrls.length > 0 || pendingPhotos.length > 0) && (
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
                        {existingPhotoUrls.map((path) => (
                          <div key={path} style={{ position: "relative", width: 64, height: 64 }}>
                            <FallbackImg src={photoUrlFor(path)} icon="🖼️" style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 10, border: `1px solid ${C.border}` }} />
                            <button onClick={() => removeExistingPhoto(path)} aria-label="Remove photo" style={{ position: "absolute", top: -6, right: -6, width: 20, height: 20, borderRadius: "50%", background: "#0D1117", border: `1px solid ${C.border}`, color: C.light, fontSize: 12, lineHeight: 1, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>×</button>
                          </div>
                        ))}
                        {pendingPhotos.map((p) => (
                          <div key={p.previewUrl} style={{ position: "relative", width: 64, height: 64 }}>
                            <img src={p.previewUrl} alt="" style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 10, border: `1px solid ${C.border}`, opacity: photoBusy ? 0.5 : 1 }} />
                            <button onClick={() => removePendingPhoto(p.previewUrl)} aria-label="Remove photo" style={{ position: "absolute", top: -6, right: -6, width: 20, height: 20, borderRadius: "50%", background: "#0D1117", border: `1px solid ${C.border}`, color: C.light, fontSize: 12, lineHeight: 1, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>×</button>
                          </div>
                        ))}
                      </div>
                    )}
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 8 }}>
                      <input ref={photoInputRef} type="file" accept="image/*" multiple onChange={(e) => { onPickPhotos(e.target.files); e.target.value = ""; }} style={{ display: "none" }} />
                      <button
                        onClick={() => isNative() ? onPickPhotoNative() : (photoInputRef.current && photoInputRef.current.click())}
                        disabled={existingPhotoUrls.length + pendingPhotos.length >= COMMENT_MAX_PHOTOS}
                        style={{ padding: "8px 14px", background: "transparent", border: `1.5px solid ${C.border}`, borderRadius: 12, color: existingPhotoUrls.length + pendingPhotos.length >= COMMENT_MAX_PHOTOS ? C.muted : C.light, fontSize: 13, fontWeight: 700, cursor: existingPhotoUrls.length + pendingPhotos.length >= COMMENT_MAX_PHOTOS ? "default" : "pointer" }}
                      >
                        📷 Add photo
                      </button>
                      <button onClick={handleSaveComment} disabled={photoBusy} style={{ padding: "8px 18px", background: "transparent", border: `1.5px solid ${C.border}`, borderRadius: 12, color: C.light, fontSize: 13, fontWeight: 800, cursor: photoBusy ? "default" : "pointer" }}>{photoBusy ? "Uploading…" : "Save"}</button>
                      {placeComments[detail.id] && <span style={{ fontSize: 11, color: C.muted }}>Saved as <span style={{ color: C.light, fontWeight: 700 }}>{placeComments[detail.id].type}</span></span>}
                    </div>
                    </>)}
                  </div>
                  {(() => { const shown = visiblePosts(placePosts, { blocked: safety.blocked, reported: safety.reported, userId: user ? user.id : null }); return shown.length > 0 ? (<>{shown.slice(0, 6).map((cp, i) => (
                    <div key={cp.id || i} style={{ paddingTop: 10, marginTop: i ? 10 : 0, borderTop: `1px solid ${C.border}` }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 3 }}>
                        <span style={{ fontSize: 11.5, fontWeight: 800, color: C.light }}>{cp.author || "member"}</span>
                        <span style={{ fontSize: 9, fontWeight: 800, color: C.light, background: C.adim, border: `1px solid ${C.border}44`, borderRadius: 999, padding: "2px 8px", textTransform: "uppercase", letterSpacing: "0.4px" }}>{cp.type}</span>
                        {user && cp.user_id === user.id && (
                          <span style={{ marginLeft: "auto", display: "inline-flex", gap: 10 }}>
                            <button onClick={() => { setCommentType(cp.type || "Tip"); if (noteRef.current) { noteRef.current.value = cp.body || ""; noteRef.current.focus({ preventScroll: true }); } setNoteLen((cp.body || "").length); }} style={{ background: "transparent", border: "none", color: C.muted, fontSize: 10.5, fontWeight: 700, cursor: "pointer", padding: 0 }}>Edit</button>
                            {confirmDel ? (
                              <button onClick={handleDeleteComment} style={{ background: "transparent", border: "none", color: "#F26D6D", fontSize: 10.5, fontWeight: 800, cursor: "pointer", padding: 0 }}>Confirm delete</button>
                            ) : (
                              <button onClick={() => { setConfirmDel(true); setTimeout(() => setConfirmDel(false), 3500); }} style={{ background: "transparent", border: "none", color: C.muted, fontSize: 10.5, fontWeight: 700, cursor: "pointer", padding: 0 }}>Delete</button>
                            )}
                          </span>
                        )}
                        {!(user && cp.user_id === user.id) && cp.id && (
                          <span style={{ marginLeft: "auto", display: "inline-flex", gap: 12 }}>
                            <button onClick={() => { setBlockFor(null); setReportFor(reportFor === cp.id ? null : cp.id); }} aria-expanded={reportFor === cp.id} style={{ background: "transparent", border: "none", color: C.muted, fontSize: 10.5, fontWeight: 700, cursor: "pointer", padding: 0 }}>Report</button>
                            <button onClick={() => { setReportFor(null); setBlockFor(blockFor === cp.id ? null : cp.id); }} aria-expanded={blockFor === cp.id} style={{ background: "transparent", border: "none", color: C.muted, fontSize: 10.5, fontWeight: 700, cursor: "pointer", padding: 0 }}>Block</button>
                          </span>
                        )}
                      </div>
                      {reportFor === cp.id && (
                        <div role="group" aria-label="Why are you reporting this post?" style={{ margin: "6px 0 8px", padding: "10px 12px", background: C.adim, border: `1px solid ${C.border}`, borderRadius: 12 }}>
                          <div style={{ fontSize: 12, fontWeight: 800, color: C.light, marginBottom: 8 }}>What's wrong with this post?</div>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                            {Object.entries(REPORT_REASONS).map(([k, label]) => (
                              <button key={k} onClick={() => reportPost(cp, k)} style={{ padding: "6px 11px", background: "transparent", border: `1px solid ${C.border}`, borderRadius: 999, color: C.text, fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}>{label}</button>
                            ))}
                          </div>
                          <div style={{ fontSize: 10.5, color: C.muted, marginTop: 8 }}>We hide it right away and review it within 24 hours.</div>
                        </div>
                      )}
                      {blockFor === cp.id && (
                        <div style={{ margin: "6px 0 8px", padding: "10px 12px", background: C.adim, border: `1px solid ${C.border}`, borderRadius: 12, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                          <span style={{ fontSize: 12, color: C.text, flex: "1 1 160px" }}>Block {cp.author || "this member"}? You won't see their posts anywhere on Wayfind.</span>
                          <button onClick={() => blockPoster(cp)} style={{ padding: "6px 12px", background: "transparent", border: "1px solid #F26D6D", borderRadius: 999, color: "#F26D6D", fontSize: 11.5, fontWeight: 800, cursor: "pointer" }}>Block</button>
                          <button onClick={() => setBlockFor(null)} style={{ padding: "6px 10px", background: "transparent", border: "none", color: C.muted, fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}>Cancel</button>
                        </div>
                      )}
                      <div style={{ fontSize: 12.5, color: C.text, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{cp.body}</div>
                      {Array.isArray(cp.photos) && cp.photos.length > 0 && (
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                          {cp.photos.map((path) => (
                            <FallbackImg key={path} src={photoUrlFor(path)} icon="🖼️" onClick={() => setLightbox(photoUrlFor(path))} style={{ width: 72, height: 72, objectFit: "cover", borderRadius: 10, border: `1px solid ${C.border}`, cursor: "zoom-in" }} />
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                    <div style={{ fontSize: 10.5, color: C.muted, marginTop: 12 }}>Posts are checked before they go up. Questions about a post? <a href={"mailto:" + REVIEW_CONTACT_EMAIL} style={{ color: C.muted }}>{REVIEW_CONTACT_EMAIL}</a></div>
                  </>) : (
                    <div style={{ fontSize: 11.5, color: C.muted, marginTop: 10 }}>Be the first to share a tip for this place.</div>
                  ); })()}
                </div>
              )}
              {/* v7.15 (owner, 2026-08-11): the experience-tag bubble row is
                  gone from the detail sheet too — same law as every card.
                  experienceBadges still powers the audit telemetry and the
                  similarity engine below. */}
              <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginBottom: 16 }}>
                <FeaturedTag p={detail} />
              </div>

              {detail._event && (() => {
                const ef = formatEventDate(detail._event.date, detail._event.time);
                const human = ef.wd ? (ef.wd + ", " + ef.mo + " " + ef.day + (ef.time ? " · " + ef.time : "")) : (ef.time || [detail._event.date, detail._event.time].filter(Boolean).join(" · "));
                const url = detail._event.url || "";
                const hasTickets = /ticket|seatgeek|stubhub|axs|livenation|eventbrite/i.test(url);
                const why = [];
                const _sl = scoreLabel(detail.wfScore); why.push(_sl ? _sl.s + "/10 venue" : "at " + detail.name);
                if (userDistance != null) why.push(userDistance.toFixed(1) + " mi from you");
                return (
                  <div style={{ border: `1.5px solid ${C.border}`, borderRadius: 16, overflow: "hidden", marginBottom: 14, background: `linear-gradient(160deg, ${C.adim} 0%, ${C.card} 70%)` }}>
                    <div style={{ padding: "14px 15px" }}>
                      <div style={{ fontSize: 10.5, fontWeight: 800, color: C.light, letterSpacing: "0.6px", textTransform: "uppercase" }}>Know before you go</div>
                      <div style={{ fontSize: 10.5, color: C.muted, marginTop: 3, marginBottom: 8 }}>Event time from the venue listing.</div>
                      <div style={{ fontSize: 10.5, fontWeight: 800, color: C.light, textTransform: "uppercase", letterSpacing: "0.7px", marginBottom: 6 }}>🎟️ Upcoming event</div>
                      <div style={{ fontSize: 19, fontWeight: 800, color: C.text, lineHeight: 1.25 }}>{detail._event.name}</div>
                      {human && <div style={{ fontSize: 14, fontWeight: 800, color: C.light, marginTop: 7 }}>{human}</div>}
                      <div style={{ fontSize: 13, color: C.light, marginTop: 5 }}>📍 {detail.name}{userDistance != null ? " · " + userDistance.toFixed(1) + " mi" : ""}</div>
                      {why.length > 0 && <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.45, marginTop: 7 }}>{why.join(", ") + "."}</div>}
                      {url && <a href={url} target="_blank" rel="noreferrer" style={{ display: "block", textAlign: "center", marginTop: 12, padding: 12, background: C.accent, borderRadius: 12, color: "#0D1117", fontSize: 14.5, fontWeight: 800, textDecoration: "none" }}>{hasTickets ? "Get tickets ↗" : "View event ↗"}</a>}
                    </div>
                  </div>
                );
              })()}
              {reviewsOpen && (
                <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: "12px 14px", marginBottom: 14 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: C.text, marginBottom: 10 }}>What people say</div>
                  {/* v6.9x (owner, editorial-quality audit 2026-08-01): the
                      loves/keywords AI chip block that used to render here is
                      gone — DETAIL_EDITORIAL's full mode no longer generates
                      those fields (they were unvalidated and redundant with
                      the "why" paragraph and what-to-order block above). Raw
                      Google reviews below are the real "what people say". */}
                  {detailExtra && Array.isArray(detailExtra.reviews) && detailExtra.reviews.length >= 3 ? <ReviewSummary placeId={detail.id} name={detail.name} reviews={detailExtra.reviews} /> : null}
                  <div style={{ fontSize: 11, fontWeight: 800, color: C.muted, textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 8 }}>Reviews</div>
                  {detailExtra && detailExtra.reviews && detailExtra.reviews.length > 0 ? (
                    detailExtra.reviews.map((r, i) => (
                      <div key={i} style={{ marginBottom: i < detailExtra.reviews.length - 1 ? 12 : 0, paddingBottom: i < detailExtra.reviews.length - 1 ? 12 : 0, borderBottom: i < detailExtra.reviews.length - 1 ? `1px solid ${C.border}` : "none" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4, flexWrap: "wrap" }}>
                          {r.rating && <span style={{ color: "#F59E0B", fontSize: 12 }}>{stars(r.rating)}</span>}
                          {r.author && <span style={{ fontSize: 11, color: C.muted }}>{r.author}</span>}
                          {r.when && <span style={{ fontSize: 11, color: C.muted }}>· {r.when}</span>}
                        </div>
                        <div style={{ fontSize: 13, color: C.light, lineHeight: 1.5 }}>{r.text}</div>
                      </div>
                    ))
                  ) : (
                    <div style={{ fontSize: 13, color: C.muted }}>No review text available for this place.</div>
                  )}
                  <div style={{ fontSize: 10, color: C.muted, marginTop: 10 }}>Reviews from Google, which shares up to five per place. The good, the bad, and everything between. No invented numbers.</div>
                  <a href={`https://search.google.com/local/reviews?placeid=${detail.id}`} target="_blank" rel="noreferrer" style={{ display: "inline-block", marginTop: 10, fontSize: 12.5, fontWeight: 800, color: C.light, textDecoration: "none" }}>Read all reviews on Google ↗</a>
                </div>
              )}

              {openFacts && !detail._event && (openFacts.street || openFacts.phone || openFacts.park) ? (
                <div data-open-facts-credit style={{ fontSize: 10.5, color: C.muted, opacity: 0.75, marginBottom: 14 }}>Place data: Overture Maps, © OpenStreetMap contributors.</div>
              ) : null}

              {/* Log your visit: real Google places only (never an event card or a synthetic id). */}
              {detail && !detail._event && isLivePlaceId(detail.id) && (
                <LogVisitCard
                  refKind="place"
                  refId={detail.id}
                  placeName={detail.name || ""}
                  user={user}
                  onSignIn={() => setAuthOpen(true)}
                  logEvent={(action, extra) => logEvent(action, detail, extra)}
                />
              )}

              {/* Worth the Drive? widget — shows for far-away places or when opened from the drive hook */}
              {detail && (detailContext === "drive" || (detail.distMi != null && detail.distMi >= 20)) && (
                <WorthTheDriveWidget
                  place={detail}
                  myVote={(myVotes || {})[detail.id]}
                  votes={(communityVotes || {})[detail.id]}
                  onVote={(v) => handleVote(detail, v)}
                />
              )}

              {/* v6.25: founder curated note, shown only for properties in CURATED_NOTES. Hand-written, leads the page. */}
              {(() => { const cn = resolveCuratedNote(detail); if (!cn) return null; return (
                <div style={{ background: `linear-gradient(135deg, ${C.adim} 0%, ${C.card} 55%)`, border: `1px solid ${C.border}55`, borderRadius: 14, padding: "14px 15px", marginBottom: 14 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: cn.intro ? 3 : 10 }}>
                    <span style={{ fontSize: 15 }}>📌</span>
                    <span style={{ fontSize: 11, fontWeight: 800, color: C.light, letterSpacing: "0.6px", textTransform: "uppercase" }}>{cn.title}</span>
                  </div>
                  {cn.intro && <div style={{ fontSize: 12.5, color: C.muted, lineHeight: 1.45, marginBottom: 11 }}>{cn.intro}</div>}
                  {cn.items.map((it, i) => (
                    <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: i < cn.items.length - 1 ? 11 : 0 }}>
                      <span style={{ fontSize: 16, flexShrink: 0, lineHeight: 1.3 }}>{it.icon}</span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13.5, fontWeight: 800, color: C.text, lineHeight: 1.35 }}>{it.head}</div>
                        <div style={{ fontSize: 12.5, color: C.light, lineHeight: 1.5, marginTop: 2 }}>{it.body}</div>
                      </div>
                    </div>
                  ))}
                </div>
              ); })()}

              {/* 2. Why Wayfind picked it — a judgment-driven decision reason, not a formula. No expand button; the deeper context lives in the insider tip and Tips, videos & more. */}
              {/* Viator experiences: shown only for activity-type places Viator actually sells (attractions, museums, nature, scenic, etc.), never restaurants, bars, or hotels. This is an affiliate link, disclosed in Terms; it is tracked once a Partner ID is set in AFFIL and works untracked until then. */}
              <div style={{ marginTop: 14, paddingTop: 12, borderTop: `1px solid ${C.border}` }}>
                {showMore && (
                  <div style={{ marginTop: 10 }}>
                    {/* v6.9x (owner, editorial-quality audit 2026-08-01): the
                        goodFor/mustTry(again)/tips/vibe block that used to
                        render here is gone. DETAIL_EDITORIAL's full mode no
                        longer generates those fields — what_to_order and
                        pairs_well/caveat already render once, above, in
                        their own canonical block; there is nothing left
                        here to show unvalidated. */}
                    {(videosLoading || (videos && videos.length > 0)) && (
                      <div style={{ marginTop: 14 }}>
                        <div style={{ fontSize: 12, fontWeight: 800, color: C.text, marginBottom: 2, display: "flex", alignItems: "center", gap: 7 }}><span style={{ color: "#FF0000", fontSize: 14 }}>▶</span> Video reviews</div>
                        <div style={{ fontSize: 11, color: C.muted, marginBottom: 10 }}>Creators who covered this place on YouTube.</div>
                        {videosLoading && !videos ? (
                          <div style={{ fontSize: 13, color: C.muted }}>Finding videos…</div>
                        ) : (
                          videos.map((v) => (
                            <CreatorVideoAction key={v.id} platform="youtube" url={v.url} label={`Watch ${v.title} in Wayfind`} style={{ width: "100%", display: "flex", gap: 10, marginBottom: 10, textDecoration: "none", background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, overflow: "hidden" }}>
                              {v.thumb && <FallbackImg src={v.thumb} icon="▶️" style={{ width: 120, height: 68, objectFit: "cover", flexShrink: 0 }} />}
                              <div style={{ padding: "7px 8px 7px 0", minWidth: 0 }}>
                                <div style={{ fontSize: 12.5, fontWeight: 600, color: C.text, lineHeight: 1.35, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{v.title}</div>
                                <div style={{ fontSize: 11, color: C.muted, marginTop: 3 }}>{v.channel}</div>
                              </div>
                            </CreatorVideoAction>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>


              {/* 5. Optional collapsed */}
              <div style={{ borderTop: `1px solid ${C.border}`, paddingTop: 12, marginBottom: 4 }}>
                <div onClick={() => { const n = !venueEventsOpen; setVenueEventsOpen(n); if (n && venueEvents === null && !venueEventsLoading) loadVenueEvents(detail); }} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer", fontSize: 13, fontWeight: 700, color: C.text }}>
                  <span>What's happening nearby</span>
                  <span style={{ fontSize: 12, color: C.light, fontWeight: 800 }}>{venueEventsOpen ? "▴" : "▾"}</span>
                </div>
                {venueEventsOpen && (
                  <div style={{ marginTop: 10 }}>
                    {venueEventsLoading && <div style={{ fontSize: 13, color: C.muted }}>Checking Ticketmaster…</div>}
                    {!venueEventsLoading && venueEvents && venueEvents.length > 0 && (
                      <>
                        {venueEvents.filter((e) => e && e.dest).map((e) => {
                          const f = formatEventDate(e.date, e.time);
                          const _internal = e.destKind === "internal";
                          const _href = _internal ? e.dest : ticketUrl(e.dest);
                          return (
                            <a key={e.id} href={_href} {...(_internal ? {} : { target: "_blank", rel: isEarningGoHref(_href) ? "noreferrer sponsored nofollow" : "noreferrer" })} style={{ display: "flex", gap: 10, alignItems: "center", textDecoration: "none", background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: "9px 11px", marginBottom: 7 }}>
                              <div style={{ flexShrink: 0, textAlign: "center", minWidth: 34 }}>
                                <div style={{ fontSize: 9, fontWeight: 800, color: C.light, textTransform: "uppercase" }}>{f.mo}</div>
                                <div style={{ fontSize: 15, fontWeight: 800, color: C.text, lineHeight: 1 }}>{f.day}</div>
                              </div>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontSize: 12.5, fontWeight: 700, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{e.name}</div>
                                <div style={{ fontSize: 11, color: C.muted, marginTop: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{e.venue ? `📍 ${e.venue} · ` : ""}{f.wd}{f.time ? ` · ${f.time}` : ""}{e.price ? ` · ${e.price}` : ""}</div>
                              </div>
                              <span style={{ flexShrink: 0, fontSize: 11.5, fontWeight: 800, color: C.light }}>{e.ticketed === false ? "Details ↗" : "Tickets ↗"}</span>
                            </a>
                          );
                        })}
                        <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>Ticketed events at or near this location, from Ticketmaster. Check the venue on each before you go.</div>
                      </>
                    )}
                    {!venueEventsLoading && venueEvents && venueEvents.length === 0 && (
                      <div style={{ fontSize: 12.5, color: C.muted }}>No ticketed events found near here right now. Casual or free live music will not show up here, since only ticketed events are listed.</div>
                    )}
                  </div>
                )}
              </div>
              </div>

              {/* v6.34 — owner-curated coupon (lib/coupons): the card's Deal
                  pill promised a deal; the sheet now keeps that promise.
                  Renders only when no Supabase offer covers this place
                  (offers win the slot, same rule as the card pill). */}
              {detail && !detail._event && !offers[detail.id] && (() => {
                const cpn = couponForPlace(detail);
                if (!cpn || !couponIsLive(cpn)) return null;
                const ends = couponEndsLabel(cpn);
                return (
                  <div className="wf-deal-glow" style={{ marginBottom: 16, background: C.card, border: `1.5px solid ${C.border}`, borderRadius: 14, padding: "12px 14px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                      <span style={{ fontSize: 11, fontWeight: 800, color: "#0D1117", background: C.accent, borderRadius: 999, padding: "2px 9px" }}>🏷️ Deal</span>
                      {ends && <span style={{ fontSize: 11.5, fontWeight: 700, color: C.muted }}>{ends}</span>}
                    </div>
                    <div style={{ fontSize: 15.5, fontWeight: 800, color: C.text }}>{cpn.title}</div>
                    {cpn.details && <div style={{ fontSize: 13, color: C.light, lineHeight: 1.5, marginTop: 5 }}>{cpn.details}</div>}
                    {cpn.url && <a href={cpn.url} target="_blank" rel={offerLinkRel(cpn, cpn.url)} onClick={() => { try { logEvent("offer_redeem", detail, { offer_id: cpn.id, source: "curated" }); } catch (e) {} }} style={{ display: "block", textAlign: "center", marginTop: 10, padding: 12, background: C.accent, borderRadius: 12, color: "#0D1117", fontSize: 14.5, fontWeight: 800, textDecoration: "none" }}>{cpn.code ? "Show code" : "View deal ↗"}</a>}
                    {cpn.code && <div style={{ textAlign: "center", fontSize: 13, fontWeight: 800, color: C.light, marginTop: 8, letterSpacing: "0.5px" }}>Code: {cpn.code}</div>}
                  </div>
                );
              })()}

              {detail && offers[detail.id] && (() => {
                const o0 = offers[detail.id];
                const o = { ...o0, offer_title: o0.offer_title || o0.title, offer_description: o0.offer_description || o0.description, affiliate_url: o0.affiliate_url || o0.url, expiration_date: o0.expiration_date || (o0.expires_at ? String(o0.expires_at).slice(0, 10) : null) };
                return (
                  <div className="wf-deal-glow" style={{ background: `linear-gradient(150deg, ${C.adim} 0%, ${C.card} 70%)`, border: `1px solid ${C.border}`, borderRadius: 14, padding: 14, marginBottom: 16 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                      <span style={{ fontSize: 11, fontWeight: 800, color: "#0D1117", background: C.accent, borderRadius: 999, padding: "2px 9px" }}>{offerLabel(o)}</span>
                      {o.last_verified_at && <span style={{ fontSize: 11, fontWeight: 700, color: C.green }}>✓ Verified</span>}
                    </div>
                    <div style={{ fontSize: 15.5, fontWeight: 800, color: C.text }}>{o.offer_title}</div>
                    {o.offer_description && <div style={{ fontSize: 13, color: C.light, lineHeight: 1.5, marginTop: 5 }}>{o.offer_description}</div>}
                    {o.terms && <div style={{ fontSize: 11.5, color: C.muted, marginTop: 6, lineHeight: 1.4 }}>{o.terms}</div>}
                    {o.expiration_date && <div style={{ fontSize: 11.5, color: C.muted, marginTop: 4 }}>Through {o.expiration_date}</div>}
                    {(o.affiliate_url || o.direct_url) && <a href={o.affiliate_url || o.direct_url} target="_blank" rel={offerLinkRel(o0, o.affiliate_url || o.direct_url)} onClick={() => logEvent("offer_redeem", detail, { offer_id: o.id, source: o.source })} style={{ display: "block", textAlign: "center", marginTop: 10, padding: 12, background: C.accent, borderRadius: 12, color: "#0D1117", fontSize: 14.5, fontWeight: 800, textDecoration: "none" }}>{o.coupon_code ? "Show code" : "View offer ↗"}</a>}
                    {o.coupon_code && <div style={{ textAlign: "center", fontSize: 13, fontWeight: 800, color: C.light, marginTop: 8, letterSpacing: "0.5px" }}>Code: {o.coupon_code}</div>}
                    <div onClick={() => { logEvent("offer_report", detail, { offer_id: o.id }); showToast("Thanks, we will take a look"); }} style={{ textAlign: "center", fontSize: 11, color: C.muted, marginTop: 10, cursor: "pointer", textDecoration: "underline" }}>Report an issue</div>
                  </div>
                );
              })()}

              {isBeach(detail) && (
                // v6.90 — owner: "let's do an orange glow on this also... i love
                // these little coupons, they are such a hidden gem." Same
                // wf-deal-glow treatment already shipped on the Deal card
                // (Detail.js:1270/1287, app/components/css.js) — this panel is a
                // revenue-adjacent discovery surface too (it's the reason people
                // scroll a beach's sheet at all), same register: slow orange
                // box-shadow breathing, no scale/transform, respects
                // prefers-reduced-motion via the shared .wf-deal-glow rule.
                <div id="beach-conditions" className="wf-deal-glow" style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: 14, marginBottom: 14 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
                    <div style={{ fontSize: 15, fontWeight: 800, color: "#2DD4BF" }}>🏖️ Beach conditions</div>
                    {/* v6.57: the same "Trending" flame as the card (kit.js's
                        TRENDING_POPULARITY_THRESHOLD keeps the bar identical). */}
                    {!beachCondLoading && beachCond && beachCond.popularityPct != null && beachCond.popularityPct >= TRENDING_POPULARITY_THRESHOLD && (
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 800, color: "#FB923C", background: "rgba(251,146,60,.12)", border: "1px solid rgba(251,146,60,.4)", borderRadius: 999, padding: "3px 9px" }}>🔥 Trending</span>
                    )}
                  </div>
                  {pilotForPlace(detail) ? <a href={"/beach-conditions?beach=" + pilotForPlace(detail).slug} style={{ display: "block", color: "#2DD4BF", padding: "10px 0", fontSize: 14 }}>View official reports, weather alerts and sample dates ↗</a> : null}
                  {beachCondLoading && <div style={{ fontSize: 13, color: C.muted }}>Checking wind, water and water quality…</div>}
                  {/* v6.57: water quality (wf_beach_water) + red tide (FWC) now ride
                      along with wind/wave/water-temp — previously this panel was
                      wind/wave only via two raw client Open-Meteo calls; see
                      loadBeachConditions (home.js) for the root-cause fix. Both
                      DB-keyed signals (water quality, popularity) resolve by
                      place_id alone, so they still show up even when the place
                      was opened from a list with no lat/lng (e.g. ThingsToDoList). */}
                  {!beachCondLoading && beachCond && (() => {
                    const bc = beachCond;
                    const wq = bc.water ? (bc.water.advisory ? { t: "Advisory — check before swimming", c: C.red } : bc.water.result === "Good" ? { t: "Good", c: C.green } : bc.water.result === "Moderate" ? { t: "Moderate", c: "#E8B84B" } : { t: "Poor", c: C.red }) : null;
                    const hasAny = bc.wind != null || bc.waveHeight != null || bc.waterTemp != null || wq || bc.redTide;
                    return (
                      <div>
                        {bc.waterTemp != null && <div style={{ fontSize: 13.5, color: C.text, marginBottom: 6 }}>🌡️ Water {Math.round(bc.waterTemp)}°F</div>}
                        {bc.wind != null && <div style={{ fontSize: 13.5, color: C.text, marginBottom: 6 }}>💨 Wind {bc.wind} mph{bc.windDir ? " from the " + bc.windDir : ""}</div>}
                        {bc.waveHeight != null && <div style={{ fontSize: 13.5, color: C.text, marginBottom: 6 }}>🌊 Waves about {bc.waveHeight} ft</div>}
                        {wq && <div style={{ fontSize: 13.5, fontWeight: 700, color: wq.c, marginBottom: 6 }}>🧪 Water quality: {wq.t}{bc.water.sampled_at ? " · tested " + fmtBeachDay(bc.water.sampled_at) : ""}</div>}
                        {bc.redTide && <div style={{ fontSize: 13.5, fontWeight: 700, color: bc.redTide.tone === "bad" ? C.red : bc.redTide.tone === "warn" ? "#E8B84B" : C.green, marginBottom: 6 }}>🔬 Red tide: {bc.redTide.label}{bc.redTide.mi != null ? " · " + bc.redTide.mi + " mi away" : ""}</div>}
                        {!hasAny && <div style={{ fontSize: 13, color: C.muted }}>Live conditions are not available for this spot right now.</div>}
                      </div>
                    );
                  })()}
                  {!beachCondLoading && !beachCond && <div style={{ fontSize: 13, color: C.muted }}>Live conditions aren't available right now.</div>}
                </div>
              )}



              {/* Hours now expand from the Open/Closed status badge near the title. */}

              {debugOn && !detail._event && (() => {
                const audit = {};
                experienceBadges(detail, null, 99, audit);
                // v6.9x (owner, editorial-quality audit 2026-08-01): the
                // DETAIL_EDITORIAL contract collapsed to compact ->
                // { why_wayfind_picked_this } and full -> { what_to_order,
                // pairs_well, caveat }. The debug row now audits both.
                const ai = insight && !insight.error && !insight.unavailable ? insight : {};
                const full = insightFull && !insightFull.error && !insightFull.unavailable ? insightFull : {};
                const aiRow = (obj) => (k) => { const v = obj[k]; const has = Array.isArray(v) ? v.filter(Boolean).length > 0 : !!(v && String(v).trim()); return k + ": " + (has ? "shown" : "empty/hidden"); };
                return (
                  <div style={{ marginBottom: 16, padding: "10px 12px", background: "#0A0E14", border: "1px dashed #30363D", borderRadius: 10, fontFamily: "ui-monospace, monospace", fontSize: 10.5, color: "#8B949E", lineHeight: 1.6, overflowWrap: "anywhere" }}>
                    <div style={{ color: "#CBD5E1", fontWeight: 800 }}>TRUST AUDIT</div>
                    <div>identity: {audit.identity}</div>
                    <div>types: {(detail.types || []).join(", ") || "none"}</div>
                    <div>candidates: {(audit.candidates || []).join(", ") || "none"}</div>
                    <div>shown: {(audit.shown || []).join(", ") || "none"}</div>
                    <div>blocked: {(audit.blocked || []).map((b) => b.key + " (" + b.reason + ")").join("; ") || "none"}</div>
                    <div>park admission cue: {String(Tags.requiresParkAdmission(detail.types))}</div>
                    <div>compact fields: {["why_wayfind_picked_this"].map(aiRow(ai)).join(" · ")}</div>
                    <div>full fields: {["what_to_order", "pairs_well", "caveat"].map(aiRow(full)).join(" · ")}</div>
                  </div>
                );
              })()}
              {/* v6.25: "More like this" — similar experience among loaded places, matched on shared traits. */}
              {!detail._event && (ATTRACTION_DISCOVERY_IDS.includes(detail.id) || ["hotel", "entertainment", "wildlife", "museum"].includes(placeKind(detail))) ? (
                <TripConnections place={detail} onOpenPlace={(place) => openDetail(place, "trip_connections")} />
              ) : null}
              {!detail._event && (() => {
                const simPool = venueNearby.places;
                const badgesOf = (x) => { try { return new Set(experienceBadges(x, null, 99).map((b) => b.key)); } catch (er) { return new Set(); } };
                const sim = similarPlaces(simPool, detail, 4, badgesOf);
                const discovery = experienceDiscoveryHref({ title: detail.name, similar: detail.id });
                if (!discovery && sim.length === 0) return null;
                return (
                  <div style={{ marginBottom: 16 }}>
                    {sim.length > 0 && <div style={{ fontSize: 15, fontWeight: 800, color: C.text, marginBottom: 3 }}>More like {detail.name}</div>}
                    {discovery && <a href={discovery} style={{ display: "inline-block", marginBottom: 10, fontSize: 13, fontWeight: 800, color: C.accent }}>Explore similar places ›</a>}
                    {sim.map((p) => (
                      <div key={"sim-" + p.id} onClick={() => openDetail(p)} style={{ display: "flex", gap: 11, alignItems: "center", background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: 10, marginBottom: 8, cursor: "pointer" }}>
                        <FallbackImg src={railPhotoSrc(p)} icon="📍" style={{ width: 58, height: 58, borderRadius: 10, objectFit: "cover", flexShrink: 0 }} />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontSize: 14.5, fontWeight: 800, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</div>
                          <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap", marginTop: 2 }}>
                            {(() => { const cz = Dining.cuisineLabel(p); return cz ? <span style={{ fontSize: 11.5, fontWeight: 700, color: C.light }}>{cz}</span> : null; })()}
                            <PlaceScoreChip p={p} size={12} />
                            {(() => { const lo = typeof liveOpen === "function" ? liveOpen(p) : p.openNow; return lo === true ? <span style={{ fontSize: 11.5, fontWeight: 700, color: C.green }}>· Open</span> : lo === false ? <span style={{ fontSize: 11.5, fontWeight: 700, color: C.red }}>· Closed</span> : null; })()}
                            <PlaceDistance place={p} prefix="· " style={{ fontSize: 11.5, color: C.muted }} />
                          </div>
                          <ReserveSurfaceEntry place={p} surface="detail_similar" />
                        </div>
                        <span style={{ fontSize: 18, color: C.muted, flexShrink: 0 }}>›</span>
                      </div>
                    ))}
                  </div>
                );
              })()}

              {(() => {
                const altPool = venueNearby.places;
                const alts = betterAlternatives(detail, altPool, 3);
                const Row = (p, reasons, knownFor) => (
                  <div key={"alt-" + p.id} onClick={() => openDetail(p)} style={{ display: "flex", gap: 11, alignItems: "center", background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: 10, marginBottom: 8, cursor: "pointer" }}>
                    <FallbackImg src={railPhotoSrc(p)} icon="📍" style={{ width: 58, height: 58, borderRadius: 10, objectFit: "cover", flexShrink: 0 }} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: 14.5, fontWeight: 800, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</div>
                      <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap", marginTop: 2 }}>
                        <PlaceScoreChip p={p} size={12} />
                        {(() => { const lo = typeof liveOpen === "function" ? liveOpen(p) : p.openNow; return lo === true ? <span style={{ fontSize: 11.5, fontWeight: 700, color: C.green }}>· Open</span> : lo === false ? <span style={{ fontSize: 11.5, fontWeight: 700, color: C.red }}>· Closed</span> : null; })()}
                        <PlaceDistance place={p} prefix="· " style={{ fontSize: 11.5, color: C.muted }} />
                      </div>
                      {reasons && reasons.length > 0 && <div style={{ fontSize: 12, color: C.light, fontWeight: 600, lineHeight: 1.4, marginTop: 3 }}>{reasons.map((reason) => reason.replace(/^closer, .*$/, "closer to the search area")).join(" · ")}</div>}
                      {knownFor ? <div style={{ fontSize: 11.5, color: C.muted, lineHeight: 1.4, marginTop: 2 }}>{knownFor.charAt(0).toUpperCase() + knownFor.slice(1)}</div> : null}
                      <ReserveSurfaceEntry place={p} surface="detail_compare" />
                    </div>
                    <span style={{ fontSize: 18, color: C.muted, flexShrink: 0 }}>›</span>
                  </div>
                );
                if (alts.length > 0) {
                  return (
                    <div style={{ marginBottom: 16 }}>
                      <div style={{ fontSize: 15, fontWeight: 800, color: C.text, marginBottom: 3 }}>Worth comparing nearby</div>
                      <div style={{ fontSize: 12.5, color: C.muted, lineHeight: 1.45, marginBottom: 10 }}>Other strong spots nearby, in case you want to compare.</div>
                      {alts.map(({ p, reasons, knownFor }) => Row(p, reasons, knownFor))}
                    </div>
                  );
                }
                const others = relatedPicks(altPool, detail, 4).filter((p) => p && p.id !== detail.id).slice(0, 3);
                if (others.length === 0) return null;
                return (
                  <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 15, fontWeight: 800, color: C.text, marginBottom: 3 }}>One of the strongest nearby</div>
                    <div style={{ fontSize: 12.5, color: C.muted, lineHeight: 1.45, marginBottom: 10 }}>Nothing close by clearly beats this pick right now. If you still want to compare, these are the next best in the same vein.</div>
                    {others.map((p) => Row(p, null))}
                  </div>
                );
              })()}
              {nextStep ? (
                <div data-detail-next-step={nextStep.match} style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: C.muted, marginBottom: 8 }}>{nextStep.kicker}</div>
                  {nextStep.kind === "place" ? (
                    <WhereToGoNextRow p={nextStep.place} partner={null} reason={nextStep.reason} pairDistMi={null} openDetail={(p) => { try { logEvent(DETAIL_NEXT_STEP_OPEN, detail, { match: nextStep.match, kind: nextStep.kind, target: nextStep.target }); } catch (e) {} openDetail(p); }} liveOpen={liveOpen} FallbackImg={FallbackImg} ctaCity={ctaCity} />
                  ) : (
                    <div style={{ border: "1px solid " + C.border, borderRadius: 14, background: "#0B0E15", overflow: "hidden" }}>
                      <a href={nextStep.href} onClick={() => { try { logEvent(DETAIL_NEXT_STEP_OPEN, detail, { match: nextStep.match, kind: nextStep.kind, target: nextStep.target }); } catch (e) {} }} style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: "12px 13px", textDecoration: "none" }}>
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <span style={{ display: "block", fontSize: 14, fontWeight: 700, color: C.text, lineHeight: 1.3 }}>{nextStep.title}</span>
                          {nextStep.teaser ? <span style={{ display: "block", fontSize: 12, color: "#8D9AAB", lineHeight: 1.4, marginTop: 3 }}>{nextStep.teaser}</span> : null}
                        </span>
                        {nextStep.mins ? <span style={{ flexShrink: 0, fontSize: 11, color: C.muted, whiteSpace: "nowrap", paddingTop: 2 }}>{nextStep.mins} min</span> : null}
                      </a>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </div>
  );
}
