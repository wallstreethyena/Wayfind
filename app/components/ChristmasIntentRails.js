"use client";
import { eventActionFields } from "../../lib/shareContext.js";
import RailGuideSlot from "./RailGuideSlot";
import { hospitalityDateChipLabel } from "../../lib/seasonalHospitalityCopy.js";

// Christmas in Florida: nine intent rails behind one poster tap, modeled on
// FallIntentRails (owner, 2026-10-08). Every card is the STANDARD horizontal
// rail card: no seasonal skin, no spooky skin, no Directions button, score
// badge top right. Each rail pages independently via usePagedRail, seeded from
// the one bulk /api/events/christmas fetch (see lib/railPage.js).
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import RailCard, { RailDots, RailNav } from "./RailCard";
import RailHeading from "./RailHeading";
import RailLoading from "./RailLoading";
import { RailDevError, RailMascotBusy } from "./kit.js";
import { toDisplayScore } from "../../lib/score.js";
import { useCuratorPicks, applyCuratorPicks } from "../../lib/curatorPicks.js";
import { settleRescored, rescoredIds } from "../../lib/lawfulOrder.js";
import { siteTodayStr } from "../../lib/siteTime.js";
import { emitRailDegraded, isRailCancelled, railDeveloperFailure } from "../../lib/railFailure.js";
import { fetchClassifiedPosterJson as fetchRailJson } from "../../lib/posterJson.js";
import { usePagedRail } from "./usePagedRail.js";
import { enqueueMount, innerScrollportOf, mountCommitted, useStagedCards } from "../../lib/stagedMount.js";
import { railRenderState, RAIL_RENDER_STATE } from "../../lib/railVisibility.js";
import useEventClock from "./useEventClock.js";
import { eventVisitStatus, eventRestrictionChips } from "../../lib/eventVisitFacts.js";
import { ownedPlacePhotoSrc } from "../../lib/placePhoto.js";
import { optimizeCardPhotoSrc } from "../../lib/startImageUrl.js";
import { partnerTicketLabel } from "../../lib/partnerCopy.js";
import SeasonalMoviesRail from "./SeasonalMoviesRail.js";
import { withMoviesRail } from "../../lib/moviesRailSlot.js";
import { CHRISTMAS_CARD_LABELS, christmasDistanceLabel, christmasCardChips } from "../../lib/christmasCardCopy.js";
import { eventDiscoveryChips } from "../../lib/experienceDiscoveryHref.js";
import { AFFILIATE_DISCLOSURE_TEXT } from "../../lib/affiliateDisclosure.js";

const TICKET_SURFACE = "christmas_intent_rail";

const COLORS = { text: "#FFF7ED", muted: "#A99FA8" };
export const CHRISTMAS_LOAD_TIMEOUT_MS = 10000;
const RAIL_COUNT = 9;
// Mounting nine rails of ~30 photo cards each in ONE commit was a single 2.5 s main-thread freeze
// on a throttled phone (2026-11-12 profile: ~3,100 components and ~12,000 DOM nodes at once, most of
// them below the fold). The first STAGE_FIRST rails mount at once; the rest follow one per
// STAGE_MS, so no task is longer than one rail and a tap or scroll never waits behind all nine.
// Until its turn a rail shows the same heading and loading line it already shows while its data
// loads, and every rail is on the page within about a second.
export const STAGE_FIRST = 1;
export const STAGE_MS = 140;
const OFFSCREEN_RAIL_ORDER = 1;
const RAIL_INTERACT_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart"];
function useStagedMount(order, sectionRef) {
  const [ready, setReady] = useState(order < STAGE_FIRST);
  useEffect(() => {
    // Ready is in the DOM now (effects run after the commit): the shared queue may start its next job.
    if (ready) { mountCommitted(); return undefined; }
    // The timer says when a rail MAY mount; the shared queue (lib/stagedMount.js) makes sure only one
    // rail or card slice commits per task, so a backlog of expired timers never lands as one freeze.
    let cancel = null;
    let timer = null;
    let io = null;
    let listening = false;
    const detachInteract = () => {
      if (!listening || typeof window === "undefined") return;
      listening = false;
      for (const ev of RAIL_INTERACT_EVENTS) window.removeEventListener(ev, onInteract, true);
    };
    const clearTimer = () => {
      if (timer !== null) { clearTimeout(timer); timer = null; }
    };
    const enqueueNow = () => {
      clearTimer();
      detachInteract();
      if (io) { try { io.disconnect(); } catch {} io = null; }
      if (!cancel) cancel = enqueueMount(() => setReady(true));
    };
    const onInteract = () => {
      detachInteract();
      if (timer === null && !cancel) {
        const delay = (order - OFFSCREEN_RAIL_ORDER + 1) * STAGE_MS;
        timer = setTimeout(enqueueNow, delay);
      }
    };
    const el = sectionRef?.current;
    if (order >= OFFSCREEN_RAIL_ORDER && el && typeof IntersectionObserver === "function") {
      // Root on the real vertical scrollport (e.g. .wf-scrollarea on /?app=1) so
      // rootMargin actually pre-mounts rails 450px before scrolling into view;
      // null falls back to the viewport on document-scrolled pages.
      const scrollRoot = innerScrollportOf(el);
      io = new IntersectionObserver((entries) => {
        if (!entries || !entries.length) return;
        // IO proved alive in a real layout engine: cancel the silent-stub fallback
        // timer and rely on scroll intersection + user input instead of dumping all
        // offscreen rails on an arbitrary idle timer.
        clearTimer();
        if (entries.some((entry) => entry.isIntersecting)) {
          enqueueNow();
          return;
        }
        if (!listening && typeof window !== "undefined") {
          listening = true;
          for (const ev of RAIL_INTERACT_EVENTS) window.addEventListener(ev, onInteract, { once: true, passive: true, capture: true });
        }
      }, { root: scrollRoot, rootMargin: "450px 0px" });
      io.observe(el);
    }
    // Fallback for environments without IntersectionObserver or silent test stubs
    // whose observe() never emits entries.
    timer = setTimeout(enqueueNow, (order - STAGE_FIRST + 1) * STAGE_MS);
    return () => {
      clearTimer();
      detachInteract();
      if (io) { try { io.disconnect(); } catch {} io = null; }
      if (cancel) cancel();
    };
  }, [ready, order, sectionRef]);
  return ready;
}
const compact = (value) => Number(value) >= 1000 ? Math.round(Number(value) / 100) / 10 + "k" : String(Number(value) || 0);

function eventChips(card, { onOpenVenue = null, today = "" } = {}) {
  // The schedule first (which days, what time), then the honesty labels
  // (lib/christmasCardCopy.js): undated season, select nights, price ("Price
  // not announced" when unknown, never Free) and who it is for.
  const chips = christmasCardChips(card, today);
  for (const rule of eventRestrictionChips(card)) if (!chips.some((c) => c.label === rule)) chips.push({ key: rule, icon: "✓", label: rule });
  if (onOpenVenue) chips.push({ key: "venue", icon: "📍", label: "Venue", title: card.venue || card.name, onClick: onOpenVenue });
  return eventDiscoveryChips(chips.slice(0, 4), card);
}

function eventCta(card, onTrack) {
  if (!card.ticket?.href) return null;
  const offerId = card.ticket.offer_id ?? card.ticket.deal_id;
  const provider = card.ticket.provider || "undercover_tourist";
  return {
    // /api/commerce/go, never the partner URL: RailCard synchronously stamps
    // click_id + page on the href before navigation and marks data-commerce-owner.
    label: partnerTicketLabel(card.ticket.via, { product: card.ticket.product, card: true }), href: card.ticket.href, external: true, sponsored: true,
    commerce: { surface: TICKET_SURFACE, content_id: card.id, provider, merchant: card.ticket.via, offer_id: String(offerId), disclosure_version: "fall-intent-v2" },
    onClick: () => {
      try { onTrack?.("tickets_out", { kind: TICKET_SURFACE, id: card.id, name: card.name, deal: offerId }); } catch {}
    },
  };
}

// PERFORMANCE (2026-11-11, home feed INP): one memoized card per rail slot.
// Every state change on the home page re-rendered ~3,000 components, roughly
// 500 of them these cards, because the section below hands each card a fresh
// closure. The card takes only primitives plus the stable `card` row; the
// parent's callbacks travel through `handlers` (a ref read at CALL time, so a
// tap always runs the newest closure and never a stale one). Everything the
// card draws is in its props: saved/liked/disliked arrive as the booleans the
// old inline expressions computed, `today` is the shared clock's day, and
// `eyebrow` is the label. Same markup, same props to RailCard as before.
export const ChristmasRailCard = memo(function ChristmasRailCard({ card, index, eyebrow, today, isSentinel, sentinelRef, saved, liked, disliked, hasOpen, hasSave, hasLike, hasDislike, hasShare, handlers, city, eagerMedia = false }) {
  const onOpenPlace = hasOpen ? (...args) => handlers.current.onOpenPlace(...args) : undefined;
  const onTrack = (...args) => handlers.current.onTrack?.(...args);
  const onSave = hasSave ? (...args) => handlers.current.onSave(...args) : undefined;
  const onLike = hasLike ? (...args) => handlers.current.onLike(...args) : undefined;
  const onDislike = hasDislike ? (...args) => handlers.current.onDislike(...args) : undefined;
  const onShare = hasShare ? (...args) => handlers.current.onShare(...args) : undefined;
  const rank = index + 1;
  const isEvent = card.kind === "event";
  const place = isEvent ? null : { ...card, id: card.id, photo: card.image || null, hook: card.take || null };
  // True distance on every card; farther (top up / day trip) and
  // approximate (city centre) locations say so (christmasDistanceLabel).
  const facts = isEvent
    ? [card.city || null, christmasDistanceLabel(card)].filter(Boolean)
    // Place cards: RailCard appends the device distance (usePlaceDistance) for any card
    // with a `place`, so the server distance is not a second fact here.
    : [card.reviews ? compact(card.reviews) + " reviews" : null].filter(Boolean);
  const placeChips = !isEvent ? [
    card.seasonalWhen || card.seasonChip ? { key: "season", icon: "🗓", label: card.seasonalWhen ? hospitalityDateChipLabel(card.seasonalWhen) : card.seasonChip, title: (card.seasonalWhen || card.seasonChip) + ", " + String(card.take || "").toLowerCase() } : null,
    card.hospitalityEvidence && card.sourceUrl ? { key: "proof", icon: "↗", label: "Source", title: "Open source", onClick: () => window.open(card.sourceUrl, "_blank", "noopener,noreferrer") } : null,
  ].filter(Boolean) : [];
  const openEventVenue = isEvent && card.place_id && onOpenPlace
    ? () => handlers.current.onOpenPlace({ id: card.place_id, name: card.venue || card.name, lat: card.lat, lng: card.lng, types: [], hook: card.hook, ...(Array.isArray(card.venuePhotos) ? { photos: card.venuePhotos } : {}) })
    : null;
  const eventBodyHref = isEvent ? (card.detailHref || (!openEventVenue ? card.url || null : null)) : null;
  const eventBodyExternal = isEvent && !card.detailHref;
  // The photo column is 96px wide but 268px tall, and object-fit:cover crops
  // a landscape photo to that height. A 3x phone needs about 800px of image
  // height, so the request is 1200px wide at quality 75, not 384 at 60.
  const optImage = optimizeCardPhotoSrc(card.image, { width: 1200, quality: 75 });
  const rawImageFallback = optImage && optImage !== card.image ? card.image : null;
  const venuePhotoFallback = isEvent && card.place_id ? ownedPlacePhotoSrc(card.place_id, 1200) : null;
  return <RailCard className="wf-exploding-primary" domRef={isSentinel ? sentinelRef : undefined}
    photo={optImage || null}
    placeholder={isEvent && !card.image ? card.placeholder || null : null}
    photoFallbackCategory="christmas"
    photoFallback={rawImageFallback || venuePhotoFallback}
    photoWidth={96}
    photoHeight={268}
    photoSizes="96px"
    eagerMedia={eagerMedia}
    mediaPriority={eagerMedia && index === 0 ? "high" : "low"}
    visitFacts={isEvent ? card : null}
    photoPosition={card.photoPosition || "50% 50%"}
    photoAttr={card.photoAttr || null} photoAttrHref={card.photoAttrHref || null} place={place}
    title={card.title || card.name} eyebrow={eyebrow} rank={rank}
    score={isEvent ? null : toDisplayScore(Number.isFinite(card.governed_score) ? card.governed_score : card.wfScore)} when={isEvent ? card.when : null}
    facts={facts} chips={isEvent ? eventChips(card, { onOpenVenue: card.detailHref ? openEventVenue : null, today }) : placeChips}
    take={card.hook || card.take || null} cta={isEvent ? eventCta(card, onTrack) : null}
    creatorVideos={isEvent ? card.creatorReels : undefined}
    href={eventBodyHref} external={eventBodyExternal}
    ariaLabel={`Open ${card.title || card.name}`} onOpen={isEvent ? (card.detailHref ? undefined : openEventVenue || undefined) : (place && onOpenPlace ? () => onOpenPlace(place) : undefined)}
    actionItem={isEvent ? { ...eventActionFields(card), id: card.id, placeId: card.place_id || "", type: "event", title: card.title || card.name, image: card.image || null, url: eventBodyHref || card.url || "", provider: card.source || null } : null}
    saved={saved}
    liked={liked}
    disliked={disliked}
    onSave={place && onSave ? (event) => onSave(event, place) : undefined}
    onLike={place && onLike ? (event) => onLike(event, place) : undefined}
    onDislike={place && onDislike ? (event) => onDislike(event, place) : undefined}
    onShare={place && onShare ? () => onShare(place, { city }) : undefined} />;
});

function ChristmasRailSection({ rail, order = 0, lat, lng, onOpenPlace, onTrack, city, isSaved, liked, disliked, isLiked, isDisliked, onSave, onLike, onDislike, onShare }) {
  const seedItems = useMemo(() => rail.cards || [], [rail]);
  const params = useMemo(() => (lat != null && lng != null ? { lat, lng, rail: rail.id, v: "2" } : null), [lat, lng, rail.id]);
  const { items: pagedItems, total, sentinelIndex, sentinelRef, loading, loadingMore, error, fetchMore } = usePagedRail(
    "/api/events/christmas", params, { enabled: !!params, seedItems, seedTotal: Number.isFinite(rail.total) ? rail.total : (rail.cards || []).length, itemsKey: "cards" },
  );
  const curatorPicks = useCuratorPicks();
  const sectionRef = useRef(null);
  const staged = useStagedMount(order, sectionRef);
  const now = useEventClock();
  const nowStamp = now.getTime();
  const today = siteTodayStr(now);
  const handlers = useRef(null);
  handlers.current = { onOpenPlace, onTrack, onSave, onLike, onDislike, onShare };
  // Owner picks on PLACE cards only (events untouched), applied before render.
  const items = useMemo(() => {
    const currentItems = pagedItems.filter((card) => card.kind !== "event" || !eventVisitStatus(card, new Date(nowStamp))?.expired);
    const slots = [], places = [];
    currentItems.forEach((c, i) => { if (c && c.kind !== "event") { slots.push(i); places.push(c); } });
    const next = applyCuratorPicks(places, curatorPicks);
    if (next === places) return currentItems;
    const settled = settleRescored(next, rescoredIds(places, next));
    const out = currentItems.slice();
    slots.forEach((slot, n) => { out[slot] = settled[n]; });
    return out;
  }, [pagedItems, curatorPicks, nowStamp]);
  const cardCount = Number.isFinite(total) ? Math.max(items.length, total - (pagedItems.length - items.length)) : items.length;
  const railId = "christmas-intent-" + rail.id;
  const renderState = railRenderState(items, { loading, error });
  // Card slices (lib/stagedMount.js): a rail draws its first cards at once and the rest one slice
  // per task, only while it is really drawing cards (never behind its skeleton).
  const shown = useStagedCards(items.length, staged && renderState === RAIL_RENDER_STATE.CONTENT);
  if (renderState === RAIL_RENDER_STATE.HIDDEN) return null;
  if (renderState === RAIL_RENDER_STATE.LOADING || !staged) return <section ref={sectionRef} aria-label={rail.title} style={{ marginTop: 22 }}>
    <RailHeading title={rail.title} description={rail.deck} />
    <RailLoading label={`Loading ${rail.title}`} />
  </section>;
  if (renderState === RAIL_RENDER_STATE.ERROR) return <section ref={sectionRef} aria-label={rail.title} style={{ marginTop: 22 }}>
    <RailHeading title={rail.title} description={rail.deck} />
    <p style={{ margin: "8px 0", fontSize: 13, color: COLORS.muted }}>We could not reach this rail&apos;s verified inventory.</p>
    <button type="button" disabled={loadingMore} onClick={fetchMore} style={{ border: "1px solid #7C2D12", borderRadius: 999, background: "#1C1014", color: COLORS.text, padding: "7px 12px", fontWeight: 800 }}>{loadingMore ? "Trying again…" : "Try again"}</button>
  </section>;
  return <section ref={sectionRef} aria-label={rail.title} style={{ marginTop: 22 }}>
    <RailHeading title={rail.title} description={rail.deck}>
      <RailNav railId={railId} count={cardCount} total={cardCount} loaded={items.length} unit={cardCount === 1 ? "ranked option" : "ranked options"} />
    </RailHeading>
    <>
      <div className="wf-rail wf-rail-exploding wf-christmas" data-rail={railId} tabIndex={0} role="region" aria-label={rail.title}><RailGuideSlot railId={rail.id} guide={rail.guide ?? null} onTrack={onTrack}>
        {items.slice(0, shown).map((card, index) => {
          const isEvent = card.kind === "event";
          return <ChristmasRailCard key={card.id} card={card} index={index} eyebrow={CHRISTMAS_CARD_LABELS[rail.id] || rail.title} today={today}
            eagerMedia={order === 0 && index < 2}
            isSentinel={index === Math.min(sentinelIndex, items.length - 1)} sentinelRef={sentinelRef}
            saved={!isEvent && isSaved ? !!isSaved(card.id) : undefined}
            liked={isEvent ? null : (isLiked ? !!isLiked(card.id) : liked ? !!liked[card.id] : undefined)}
            disliked={isEvent ? null : (isDisliked ? !!isDisliked(card.id) : disliked ? !!disliked[card.id] : undefined)}
            hasOpen={!!onOpenPlace} hasSave={!!onSave} hasLike={!!onLike} hasDislike={!!onDislike} hasShare={!!onShare} handlers={handlers} city={city} />;
        })}
        {loadingMore && shown >= items.length ? <div className="wf-rail-card wf-exploding-primary wf-sk" role="status" aria-busy="true" aria-label={`Loading more ${rail.title}`}
          style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 88, color: COLORS.muted, fontSize: 12.5 }}>Loading more…</div> : null}
      </RailGuideSlot></div>
      {items.length > 1 ? <RailDots railId={railId} count={items.length} layoutKey={shown >= items.length ? 1 : 0} /> : null}
    </>
  </section>;
}

// Viator Christmas light tours (owner, 2026-11-04: "Tours under Christmas").
// One small rail right after Lights & Glowing Gardens, fed by the `tours`
// field of /api/events/christmas (lib/christmasTours.js christmasTileTourCards):
// nearest start point first, the same standard rail card, a See availability
// button through /api/commerce/go and the affiliate sentence a phone can read.
// Renders nothing when there are no tours.
export const CHRISTMAS_TOUR_RAIL_ID = "christmas-intent-tours";
export const CHRISTMAS_TOUR_RAIL_TITLE = "Christmas Light Tours";
export const CHRISTMAS_TOUR_RAIL_DECK = "Boat, sailboat and golf cart light tours you can book.";
const TOUR_SURFACE = "christmas_tile_tours";

// One tour card: a memo of the stable `card` row, so the page's per-commit re-render of this rail skips it.
const TourRailCard = memo(function TourRailCard({ card, index, onTrack }) {
  const optImage = optimizeCardPhotoSrc(card.image, { width: 1200, quality: 75 });
  const rawImageFallback = optImage && optImage !== card.image ? card.image : null;
  return <RailCard key={card.id} className="wf-exploding-primary"
    photo={optImage || null} photoFallback={rawImageFallback} photoFallbackCategory="christmas" photoWidth={96} photoHeight={268} photoSizes="96px" eagerMedia={false} mediaPriority="low" optimizePartner
    photoAttr={card.credit || null}
    title={card.title} eyebrow="Light tour" rank={index + 1} score={null}
    facts={[card.city || null, christmasDistanceLabel({ distMi: card.distMi, approxLocation: true }), card.price ? "from " + card.price : null].filter(Boolean)}
    chips={card.chip ? [{ key: "type", icon: "🎄", label: card.chip }] : []}
    take={card.when || null}
    onOpen={(e) => { e?.currentTarget?.querySelector?.("a.wf-rail-card-cta")?.click(); }}
    cta={{
      label: card.label, href: card.href, external: true, sponsored: true,
      commerce: { surface: TOUR_SURFACE, content_id: card.id, provider: "viator", merchant: card.via, offer_id: String(card.code) },
      onClick: () => {
        try { onTrack?.("tickets_out", { kind: TOUR_SURFACE, id: card.id, name: card.title, deal: card.code }); } catch {}
      },
    }}
    ariaLabel={`See availability for ${card.title} on Viator`}
    actionItem={{ id: card.id, type: "experience", title: card.title, image: card.image || null, url: card.href, provider: "viator" }} />;
});

export function ChristmasTourRail({ tours, onTrack, order = 0, stagedCards = false }) {
  const trackRef = useRef(onTrack);
  trackRef.current = onTrack;
  const emitTrack = useCallback((...args) => (trackRef.current ? trackRef.current(...args) : undefined), []);
  const sectionRef = useRef(null);
  const staged = useStagedMount(order, sectionRef);
  const cards = Array.isArray(tours) ? tours.filter((t) => t && t.id && t.href && t.title) : [];
  const shown = useStagedCards(cards.length, staged, { enabled: stagedCards });
  if (!cards.length) return null;
  return <section ref={sectionRef} aria-label={CHRISTMAS_TOUR_RAIL_TITLE} style={{ marginTop: 22 }}>
    <RailHeading title={CHRISTMAS_TOUR_RAIL_TITLE} description={CHRISTMAS_TOUR_RAIL_DECK}>
      {staged ? <RailNav railId={CHRISTMAS_TOUR_RAIL_ID} count={cards.length} total={cards.length} unit={cards.length === 1 ? "tour" : "tours"} /> : null}
    </RailHeading>
    <p style={{ margin: "0 0 8px", fontSize: 13, lineHeight: 1.45, color: COLORS.muted }}>{AFFILIATE_DISCLOSURE_TEXT}</p>
    {!staged ? <RailLoading label={`Loading ${CHRISTMAS_TOUR_RAIL_TITLE}`} /> : null}
    {!staged ? null : <>
    <div className="wf-rail wf-rail-exploding wf-christmas" data-rail={CHRISTMAS_TOUR_RAIL_ID} tabIndex={0} role="region" aria-label={CHRISTMAS_TOUR_RAIL_TITLE}>
      {cards.slice(0, shown).map((card, index) => <TourRailCard key={card.id} card={card} index={index} onTrack={emitTrack} />)}
    </div>
    {cards.length > 1 ? <RailDots railId={CHRISTMAS_TOUR_RAIL_ID} count={cards.length} layoutKey={shown >= cards.length ? 1 : 0} /> : null}
    </>}
  </section>;
}

/** The tour rail goes right after the Lights rail (or first, if Lights is missing). */
export function withChristmasTourRail(nodes, rails, tourNode) {
  const list = Array.isArray(nodes) ? nodes : [];
  if (!tourNode) return list;
  const lights = (Array.isArray(rails) ? rails : []).findIndex((rail) => rail && rail.id === "lights");
  const anchorKey = lights >= 0 ? rails[lights].id : null;
  const at = anchorKey ? list.findIndex((node) => node && typeof node.key === "string" && node.key.endsWith(":" + anchorKey)) : -1;
  const pos = at >= 0 ? at + 1 : 0;
  return [...list.slice(0, pos), tourNode, ...list.slice(pos)];
}

export default function ChristmasIntentRails({
  active = true, center = null, city = "", onOpenPlace = null, onTrack = null,
  isSaved, liked, disliked, isLiked, isDisliked, onSave, onLike, onDislike, onShare,
}) {
  const [payload, setPayload] = useState(null);
  const [failure, setFailure] = useState(null);
  const [retry, setRetry] = useState(0);
  const asked = useRef("");
  const lat = center && Number.isFinite(center.lat) ? center.lat : null;
  const lng = center && Number.isFinite(center.lng) ? center.lng : null;
  const clock = useEventClock(active);
  const today = siteTodayStr(clock);
  const key = useMemo(() => active && lat != null && lng != null ? `${lat.toFixed(2)}|${lng.toFixed(2)}|${today}` : "", [active, lat, lng, today]);

  useEffect(() => {
    const requestKey = key + "|" + retry;
    if (!key || asked.current === requestKey) return;
    asked.current = requestKey;
    setFailure(null);
    let cancelled = false;
    const controller = new AbortController();
    const [queryLat, queryLng] = key.split("|");
    const query = new URLSearchParams({ lat: queryLat, lng: queryLng, v: "2" });
    fetchRailJson("/api/events/christmas?" + query.toString(), { timeoutMs: CHRISTMAS_LOAD_TIMEOUT_MS, signal: controller.signal })
      .then((result) => {
        if (cancelled) return;
        if (!result || !Array.isArray(result.rails) || result.rails.length !== RAIL_COUNT) {
          setPayload(null);
          setFailure(railDeveloperFailure("invalid_payload", { route: "/api/events/christmas" }));
          return;
        }
        setPayload({ ...result, _lat: Number(queryLat), _lng: Number(queryLng) });
        try { onTrack?.("christmas_intent_collection_open", { city, rails: result.rails.map((rail) => rail.id).join(","), cards: result.rails.reduce((sum, rail) => sum + rail.cards.length, 0) }); } catch {}
      })
      .catch((error) => {
        if (cancelled || isRailCancelled(error)) return;
        if (error?.kind === "developer") console.error("[ChristmasIntentRails] request contract failure", error);
        setPayload(null);
        setFailure(error);
      });
    return () => { cancelled = true; controller.abort(); asked.current = ""; };
    // The parent's inline telemetry callback is not request identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, retry]);

  if (!active) return null;
  if (!key) return <p style={{ color: COLORS.muted, fontSize: 13 }}>Share your location to rank Florida&apos;s Christmas options for you.</p>;
  if ((!payload && !failure) || (payload?.today && payload.today !== today)) return <div style={{ minHeight: "85dvh" }}><RailLoading label="Ranking Florida Christmas plans" /></div>;
  if (failure) return failure.kind === "developer" ? <RailDevError /> : <RailMascotBusy rail="christmas" failure={failure} onRetry={() => setRetry((value) => value + 1)} onVisible={() => { void emitRailDegraded(failure, { rail: "christmas" }); }} />;

  const railLat = payload._lat ?? lat;
  const railLng = payload._lng ?? lng;
  // Each rail links its OWN guide (owner, 2026-10-08), carried server side on
  // rail.guide and placed INSIDE that rail as its third card (RailGuideSlot,
  // lib/railGuideSlot.js): nothing renders between the rails.
  return <>{withChristmasTourRail(withMoviesRail(payload.rails.map((rail, order) => <ChristmasRailSection key={`${today}:${rail.id}`} rail={rail} order={order} lat={railLat} lng={railLng} onOpenPlace={onOpenPlace} onTrack={onTrack} city={city}
    isSaved={isSaved} liked={liked} disliked={disliked} isLiked={isLiked} isDisliked={isDisliked}
    onSave={onSave} onLike={onLike} onDislike={onDislike} onShare={onShare} />), <SeasonalMoviesRail key="seasonal-movies" collection="christmas" active={active} onTrack={onTrack} />),
    payload.rails, Array.isArray(payload.tours) && payload.tours.length ? <ChristmasTourRail key="christmas-tours" tours={payload.tours} onTrack={onTrack} order={STAGE_FIRST} stagedCards /> : null)}
  </>;
}
