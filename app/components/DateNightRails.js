"use client";
import RailGuideSlot from "./RailGuideSlot";
import GuideRailCollection from "./GuideRailCollection";
import IntentPartnerPick from "./IntentPartnerPick";

import { selectPosterEvents } from "../../lib/posterEvents.js";

// app/components/DateNightRails.js — THE DATE NIGHT INTENT RAILS, ONE DEFINITION.
//
// v8.92 (owner, 2026-08-30, on the live homepage): "the date night card should
// just open, but now it's opening on a different page. I don't know why it did
// that. I want it to go back and do the same as before … when the user clicks
// on it, it should look exactly like the Exploding Trends and have individual
// rails."
//
// WHAT HAPPENED, and why this is an EXTRACTION rather than a revert.
//
// #1033 built a genuinely good thing: Date Night stopped being a category list
// and became a qualified INTENT — Dinner, Dessert, Speakeasies, Live Music,
// Clubs, Things To Do Together, and Beach XOR Museums, all inside
// DATE_NIGHT_WIDEN_MI, with empty rails hidden, beach failing closed to museums
// when the weather is unknown, dinner refusing counter service (the Shake
// Station bug) and Together refusing kayak tours. That engine is exactly what
// the owner is describing to me now, and it fixed two live complaints of his:
// the "nothing nearby has the room" empty bar and Shake Station ranked #1.
//
// What #1033 got wrong is WHERE it rendered. It wrapped those rails in
// RankedExperiencePage — a full page — and then made the homepage tile a native
// link with `onClick={undefined}` so the in-rail drop could not bind. The tap
// stopped behaving like every other tile on the rail.
//
// Reverting would throw away the engine to fix the destination. So the rails
// move OUT of the page shell into this component, and both surfaces render it:
//
//   the DROP  DaypartRail mounts <DateNightRails> where it mounts
//             <ExplodingNearby> for trending — the precedent the owner named
//             himself, and the one surface in this product that already proves
//             a rich multi-rail answer can live inside a drop.
//   the PAGE  DateNightIntentPage keeps its shell, its share button and its
//             hero, and renders this in the middle.
//
// ONE definition, because two copies of "what is a date night" is how that
// claim came to have three different rules in v8.82. scripts/check-date-night-
// intent-one-surface.mjs fails the build on a second copy.
//
// THE HREF SURVIVES. The tile is still <a href="/date-night?…">, so cmd-click,
// middle-click, a crawler and a shared card all still reach a real page. Only
// the plain left-click changed back to opening the drop — which is what a link
// with an onClick that calls preventDefault has always done on this rail.
import { useEffect, useMemo, useRef, useState } from "react";
import RailCard, { RailNav, RailDots } from "./RailCard";
import RailHeading from "./RailHeading";
import RailLoading from "./RailLoading";
import { directionsUrl } from "./kit";
import { toHookLine } from "../../lib/editorialHook";
import { toDisplayScore } from "../../lib/score.js";
import { useCuratedRows } from "../../lib/curatorPicks.js";
import { railScoreOf } from "../../lib/railRank.js";
import { fetchPosterJson as fetchJsonWithDeadline } from "../../lib/posterJson.js";
import { topPickAward } from "../../lib/topPickAward.js";
import { coarseCat } from "../../lib/ranking.js";
import { priceLabel } from "../../lib/price.js";
import { shelfCardPhoto } from "../../lib/placePhoto.js";
import { usePagedRail } from "./usePagedRail.js";
import PosterEventCard from "./PosterEventCard.js";
import { usePosterEvents } from "./usePosterEvents.js";
import { DATE_NIGHT_RAIL_DEFS, DATE_NIGHT_WIDEN_MI } from "../../lib/dateNightIntent.js";
import { normalizePartnerCity } from "../../lib/intentPartnerPicks.js";
import { METROS, nearestMetro } from "../../lib/orderInFeatured.js";
import { milesBetween } from "../../lib/locationHonesty.js";
import { openShareFlow } from "../../lib/shareFlow.js";
import { placeKinds } from "../../lib/placeKinds.js";

const C = { text: "#F1F5F9", muted: "#8b93a1" };

const compact = (n) => (Number(n) >= 1000 ? Math.round(Number(n) / 100) / 10 + "k" : String(Number(n) || 0));
const prettyType = (t) => {
  const s = String(t || "").replace(/_/g, " ").trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : "";
};

// WO11 (2026-09-02) — one rail, paged. Seeded from the bulk /api/date-night
// fetch <DateNightRails> below already makes (no extra round trip for page
// 0); scrolling past the 8th card fetches page 1 of THIS rail over the same
// contract lib/railPage.js defines for every other poster/rail endpoint. This
// replaces the old "Load every ranked option" button.
function DateNightRailSection({ rail, lead = false, lat, lng, city, hour, eventCards = [], eventsPending = false, eventsFailed = false, isFirstNightOut, onOpenPlace, isSaved, liked, disliked, isLiked, isDisliked, onSave, onLike, onDislike, onShare }) {
  const seedItems = useMemo(() => rail.places || [], [rail]);
  const seedTotal = Number.isFinite(rail.total) ? rail.total : (rail.places || []).length;
  const params = useMemo(() => ({ lat, lng, city, hour: hour == null ? "" : hour, rail: rail.id }), [lat, lng, city, hour, rail.id]);
  const { items: pagedItems, total, sentinelIndex, sentinelRef, loadingMore } = usePagedRail(
    "/api/date-night", params, { seedItems, seedTotal, itemsKey: "places", enabled: seedTotal !== 0 || seedItems.length > 0 },
  );
  // Owner pick applied before the rail is rendered/ranked (lib/curatorPicks.js); moves only re-scored rows into score order.
  const items = useCuratedRows(pagedItems, { ranked: true });
  const placeCount = Number.isFinite(total) ? total : items.length;
  const count = eventCards.length + placeCount;
  const railId = "datenight-" + rail.id;
  if (!count && (eventsPending || eventsFailed)) return (
    <section aria-label={rail.title} style={{ marginTop: 22 }}>
      {isFirstNightOut ? <p style={{ margin: "0 0 6px", fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: C.muted, textTransform: "uppercase" }}>Night Out</p> : null}
      <RailHeading title={rail.title} description={rail.deck} />
      {eventsPending
        ? <RailLoading label="Finding concerts" />
        : <p style={{ margin: "8px 0 0", fontSize: 13, color: C.muted }}>We could not reach current concert listings. That is a service miss, not an empty calendar.</p>}
    </section>
  );
  return (
    <section aria-label={rail.title} style={{ marginTop: 22 }}>
      {isFirstNightOut ? (
        <p style={{ margin: "0 0 6px", fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: C.muted, textTransform: "uppercase" }}>Night Out</p>
      ) : null}
      <RailHeading title={rail.title} description={rail.deck}>
        <RailNav railId={railId} count={count} total={count} loaded={eventCards.length + items.length}
          unit={count === 1 ? "place for " + rail.title.toLowerCase() : "places for " + rail.title.toLowerCase()} />
      </RailHeading>
      <div className="wf-rail wf-rail-exploding" data-rail={railId} tabIndex={0} role="region" aria-label={rail.title}><RailGuideSlot railId={rail.id}>
        {eventCards.map((card, index) => card?.$$typeof
          ? card
          : <PosterEventCard key={`event:${card.id || index}`} event={card} rank={index + 1} surface="date_night_livemusic" />)}
        {items.map((p, i) => {
          const rank = eventCards.length + i + 1;
          const type = prettyType(p.primaryType || p.primary_type || p.category);
          const facts = [
            p.reviews ? compact(p.reviews) + " reviews" : null,
            priceLabel(p.priceLevel != null ? p.priceLevel : p.priceNum) || null,
          ].filter(Boolean);
          const chips = [
            type ? { key: "type", icon: "📍", label: type, title: type } : null,
            {
              key: "ask",
              icon: "♡",
              label: "Ask someone",
              title: "Ask someone to " + p.name,
              onClick: () => openShareFlow({
                title: p.name,
                name: p.name,
                city: p.city || city || "",
                placeId: p.id,
                kind: placeKinds(p),
                surface: "date_night",
                geo: p.lat != null && p.lng != null ? `${p.lat},${p.lng}` : (lat != null && lng != null ? `${lat},${lng}` : ""),
                directInvite: true,
              }),
            },
          ].filter(Boolean);
          const href = directionsUrl(p);
          return (
            <RailCard
              key={p.id}
              className="wf-exploding-primary"
              domRef={i === sentinelIndex ? sentinelRef : undefined}
              photo={shelfCardPhoto(p) || null}
              eagerMedia={lead && i < 2}
              mediaPriority={lead && i === 0 ? "high" : "low"}
              place={p}
              title={p.name}
              eyebrow={type}
              rank={rank}
              score={toDisplayScore(railScoreOf(p))}
              facts={facts}
              award={topPickAward({ category: coarseCat(p) || type || "date night", rank })}
              chips={chips}
              take={toHookLine(p.editorial, p.name) || null}
              cta={null}
              ariaLabel={"Open " + p.name}
              onOpen={onOpenPlace ? () => onOpenPlace(p) : undefined}
              saved={isSaved ? !!isSaved(p.id) : undefined}
              liked={isLiked ? !!isLiked(p.id) : liked ? !!liked[p.id] : undefined}
              disliked={isDisliked ? !!isDisliked(p.id) : disliked ? !!disliked[p.id] : undefined}
              onSave={onSave ? (e) => onSave(e, p) : undefined}
              onLike={onLike ? (e) => onLike(e, p) : undefined}
              onDislike={onDislike ? (e) => onDislike(e, p) : undefined}
              onShare={onShare ? () => onShare(p, { city }) : undefined}
            />
          );
        })}
        {loadingMore ? <div className="wf-rail-card wf-exploding-primary wf-sk" role="status" aria-busy="true" aria-label={`Loading more ${rail.title}`}
          style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 88, color: C.muted, fontSize: 12.5 }}>Loading more…</div> : null}
      </RailGuideSlot></div>
      {eventCards.length + items.length > 1 ? <RailDots railId={railId} count={eventCards.length + items.length} /> : null}
    </section>
  );
}

/**
 * Fetch and render the Date Night intent rails.
 *
 * @param {boolean} active   mount-gate. The drop passes `selRail.id ===
 *                           "datenight"`, so nothing is fetched until the tile
 *                           is actually opened — the same contract
 *                           ExplodingNearby has, and the reason a closed drop
 *                           costs nothing.
 * @param {{lat:number,lng:number}} center
 * @param {string} city
 * @param {number} hour      optional float hour, for a caller that already
 *                           resolved the venue-local clock (lib/nowContext).
 * @param {Function} onOpenPlace  open the detail sheet in place. Absent on the
 *                           page, where a card's own /p/ href is the answer.
 * Card state/handlers are passed straight through, in whichever shape the
 * parent supplies — the v8.29.2 lesson from the trending drop, where a block
 * that forwarded only isSaved/onSave shipped four live-looking dead thumbs.
 */
export default function DateNightRails({
  active = true,
  center = null,
  city = "",
  partnerCity = city,
  hour = null,
  onOpenPlace = null,
  onTrack = null,
  emptyLocation = null,
  isSaved = undefined,
  isOnTrip = undefined,
  liked = undefined,
  disliked = undefined,
  isLiked = undefined,
  isDisliked = undefined,
  onSave = undefined,
  onItinerary = undefined,
  onLike = undefined,
  onDislike = undefined,
  onShare = undefined,
  eventsSlot = null,
}) {
  const [payload, setPayload] = useState(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const asked = useRef("");

  const lat = center && Number.isFinite(center.lat) ? center.lat : null;
  const lng = center && Number.isFinite(center.lng) ? center.lng : null;
  const standaloneEvents = usePosterEvents({
    active, center, city, mode: "date-night", disabled: !!eventsSlot,
  });
  const slotEvents = active && eventsSlot ? eventsSlot("date-night", selectPosterEvents) : null;
  const eventSurface = slotEvents || standaloneEvents;

  // The request key is the request. Re-fetching on every render of a parent
  // that re-renders on scroll is the defect the rail drop has paid for twice
  // (v8.27 beach conditions, v8.79 the memo key), so the effect is keyed on
  // what actually changes the answer and nothing else. The bulk request
  // still runs exactly once per (lat,lng,city,hour) — it hydrates every
  // rail's page-0 SEED (DateNightRailSection above); paging beyond that goes
  // through the shared per-rail contract instead of a second "load
  // everything" request.
  const key = useMemo(
    () => (active && lat != null && lng != null
      ? [lat.toFixed(3), lng.toFixed(3), city || "", hour == null ? "" : String(hour), retry].join("|")
      : ""),
    [active, lat, lng, city, hour, retry],
  );

  useEffect(() => {
    if (!key || asked.current === key) return;
    asked.current = key;
    let dead = false;
    setPayload(null);
    setFailed(false);
    const q = new URLSearchParams({ lat: String(lat), lng: String(lng) });
    if (city) q.set("city", city);
    if (hour != null && Number.isFinite(hour)) q.set("hour", String(hour));
    (async () => {
      try {
        const j = await fetchJsonWithDeadline("/api/date-night?" + q.toString(), { retries: 1 });
        if (dead) return;
        if (!j || !Array.isArray(j.rails)) { setFailed(true); return; }
        setPayload(j);
        if (onTrack) {
          try {
            onTrack("date_night_intent_open", {
              city, rails: j.rails.map((x) => x.id).join(","),
              hidden: (j.hidden || []).join(","), beach_ok: !!j.beachOk,
            });
          } catch (e) {}
        }
      } catch (e) {
        if (!dead) setFailed(true);
      }
    })();
    return () => { dead = true; asked.current = ""; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!active) return null;
  if (!key) return emptyLocation || <p>Choose a location to build your date night.</p>;

  // The label alone cannot authorize a Florida offer: URL coordinates remain
  // authoritative, and the raw label retains an explicit state from the page.
  const market = normalizePartnerCity(partnerCity);
  const localPartner = !!market && nearestMetro(lat, lng) === market
    && milesBetween({ lat, lng }, METROS[market]) <= DATE_NIGHT_WIDEN_MI;
  const partnerRail = localPartner ? <IntentPartnerPick city={partnerCity} intent="date-night" lat={lat} lng={lng} curatedOnly photoNoSpend /> : null;
  // Curated future-event browsing is independent of the owned venue read.
  // Keep the existing loading, empty and failure explanations alongside it.
  const withPartners = (content) => <>{partnerRail}{content}</>;

  let rails = (payload && payload.rails) || [];
  const liveMusicEvents = Array.isArray(eventSurface?.byRail?.livemusic) ? eventSurface.byRail.livemusic : [];
  // The place composer correctly omits healthy-empty rails. Dated concerts are
  // a second, complete source, so restore Live Music at its declared position
  // when concerts make that rail nonempty on their own.
  if ((liveMusicEvents.length || eventSurface?.pending || eventSurface?.failed) && !rails.some((rail) => rail.id === "livemusic")) {
    const definition = DATE_NIGHT_RAIL_DEFS.find((rail) => rail.id === "livemusic");
    const order = new Map(DATE_NIGHT_RAIL_DEFS.map((rail, index) => [rail.id, index]));
    rails = [...rails, { ...definition, places: [], total: 0 }]
      .sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999));
  }
  const firstNightOutId = (rails.find((rail) => rail.group === "nightlife") || {}).id;

  const hasLiveMusicAnswer = liveMusicEvents.length > 0;
  if (payload == null && !failed && !hasLiveMusicAnswer) {
    return withPartners(
      <div style={{ marginTop: 4 }}><RailLoading label="Building tonight's date" /></div>
    );
  }
  if (failed && !hasLiveMusicAnswer) {
    return withPartners(
      <div><p style={{ marginTop: 4, fontSize: 13, color: C.muted }}>
        We could not build tonight&apos;s date from owned inventory. That is a miss on our side, not an empty town.
      </p><button type="button" onClick={() => setRetry((value) => value + 1)}>Try again</button></div>
    );
  }
  if (!rails.length) {
    return withPartners(
      <p style={{ marginTop: 4, fontSize: 13, color: C.muted }}>
        Nothing near you clears the bar for a date-night journey right now — that honesty is the product.
      </p>
    );
  }

  // v8.93 (owner, 2026-08-30): the rail is <RailNav> + `.wf-rail` +
  // <RailCard> + <RailDots> — the exact structure ExplodingNearby's
  // TrendBlock builds — and each one now pages independently through
  // DateNightRailSection above (WO11), seeded from this same bulk fetch so
  // first paint is unchanged.
  return (
    <>
      {partnerRail}
      {payload == null && !failed ? (
        <p role="status" style={{ margin: "4px 0 12px", fontSize: 13, color: C.muted }}>
          Concerts are ready. Still building the rest of tonight&apos;s date…
        </p>
      ) : null}
      {failed ? (
        <p role="alert" style={{ margin: "4px 0 12px", fontSize: 13, color: C.muted }}>
          Concerts are ready, but we could not reach the venue collection.
        </p>
      ) : null}
      <GuideRailCollection rails={rails} collectionId="date-night">{rails.map((rail, railIndex) => (
        <DateNightRailSection key={rail.id} rail={rail} lead={railIndex === 0} lat={lat} lng={lng} city={city} hour={hour}
          eventCards={rail.id === "livemusic" ? liveMusicEvents : []} isFirstNightOut={rail.id === firstNightOutId} onOpenPlace={onOpenPlace}
          eventsPending={rail.id === "livemusic" && !!eventSurface?.pending} eventsFailed={rail.id === "livemusic" && !!eventSurface?.failed}
          isSaved={isSaved} liked={liked} disliked={disliked} isLiked={isLiked} isDisliked={isDisliked}
          onSave={onSave} onLike={onLike} onDislike={onDislike} onShare={onShare} />
      ))}</GuideRailCollection>
    </>
  );
}
