"use client";
import RailGuideSlot from "./RailGuideSlot";
import GuideRailCollection from "./GuideRailCollection";

import { selectPosterEvents } from "../../lib/posterEvents.js";

// WO11 (2026-09-02): each rail pages independently via usePagedRail, seeded
// from the one bulk /api/today-discovery fetch below (no extra round trip
// for page 0) — see app/components/NightOutRails.js for the identical
// pattern and lib/railPage.js for the shared server contract.
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import RailCard, { RailDots, RailNav } from "./RailCard";
import RailHeading from "./RailHeading";
import RailLoading from "./RailLoading";
import PosterEventCard from "./PosterEventCard.js";
import { usePosterEvents } from "./usePosterEvents.js";
import { directionsUrl, RailDevError, RailMascotBusy } from "./kit.js";
import { toHookLine } from "../../lib/editorialHook";
import { priceLabel } from "../../lib/price.js";
import { toDisplayScore } from "../../lib/score.js";
import { topPickAward } from "../../lib/topPickAward.js";
import { useCuratedRows } from "../../lib/curatorPicks.js";
import { railScoreOf } from "../../lib/railRank.js";
import { beachDecisionReason, beachWaterBand } from "../../lib/beachDecision.js";
import { emitRailDegraded, isRailCancelled, railDeveloperFailure } from "../../lib/railFailure.js";
import { fetchClassifiedPosterJson as fetchRailJson } from "../../lib/posterJson.js";
import { usePagedRail } from "./usePagedRail.js";
import { railRenderState, RAIL_RENDER_STATE } from "../../lib/railVisibility.js";
import { attractionTicketOffer } from "../../lib/attractionTickets.js";
import { commerceHref } from "../../lib/commerce.js";
import { shelfCardPhoto } from "../../lib/placePhoto.js";
import { railPlacementCode } from "../../lib/railCampaign.js";

const ATTRACTION_TICKET_RAILS = new Set(["activities", "water", "parks"]);

const COLORS = { text: "#F1F5F9", muted: "#8b93a1" };
const compact = (value) => Number(value) >= 1000 ? Math.round(Number(value) / 100) / 10 + "k" : String(Number(value) || 0);
const WATER_LABEL = { good: "Good water quality", moderate: "Moderate water quality", poor: "Poor water quality", advisory: "Health advisory" };

export function TodayEntertainmentRail({ eventSurface }) {
  const events = Array.isArray(eventSurface?.byRail?.entertainment) ? eventSurface.byRail.entertainment.slice(0, 10) : [];
  const railId = "today-discovery-entertainment";
  if (!events.length && !eventSurface?.pending && !eventSurface?.failed) return null;
  return <section aria-label="Concerts & Comedy" style={{ marginTop: 22 }}>
    <RailHeading title="Concerts & Comedy" description="The best live music and comedy happening near you.">
      {events.length
        ? <RailNav railId={railId} count={events.length} total={events.length} unit={events.length === 1 ? "ranked event" : "ranked events"} />
        : null}
    </RailHeading>
    {eventSurface?.pending && !events.length ? (
      <RailLoading label="Loading Concerts & Comedy" />
    ) : <>
      {eventSurface?.failed ? <p role="alert" style={{ margin: "8px 0", fontSize: 13, color: COLORS.muted }}>We could not reach all current concert and comedy inventory.</p> : null}
      {events.length ? <>
        <div className="wf-rail wf-rail-exploding" data-rail={railId} tabIndex={0} role="region" aria-label="Concerts & Comedy">
          {events.map((event, index) => event?.$$typeof
            ? <Fragment key={event.key || `event-node:${index}`}>{event}</Fragment>
            : <PosterEventCard key={`event:${event?.id || index}`} event={event} rank={index + 1} surface="today_entertainment" />)}
        </div>
        {events.length > 1 ? <RailDots railId={railId} count={events.length} /> : null}
      </> : null}
    </>}
  </section>;
}

function TodayRailSection({ rail, lead = false, lat, lng, city, onOpenPlace, isSaved, liked, disliked, isLiked, isDisliked, onSave, onLike, onDislike, onShare }) {
  const seedItems = useMemo(() => rail.places || [], [rail]);
  const seedTotal = Number.isFinite(rail.total) ? rail.total : (rail.places || []).length;
  const params = useMemo(() => ({ lat, lng, city, rail: rail.id }), [lat, lng, city, rail.id]);
  const { items: pagedItems, total, sentinelIndex, sentinelRef, loading, loadingMore, error, fetchMore } = usePagedRail(
    "/api/today-discovery", params, { seedItems, seedTotal, itemsKey: "places" },
  );
  // Owner pick applied before the rail is rendered/ranked (lib/curatorPicks.js); moves only re-scored rows into score order.
  const items = useCuratedRows(pagedItems, { ranked: true });
  const count = Number.isFinite(total) ? total : items.length;
  const railId = "today-discovery-" + rail.id;
  const renderState = railRenderState(items, { loading, error });
  if (renderState === RAIL_RENDER_STATE.HIDDEN) return null;
  if (renderState === RAIL_RENDER_STATE.LOADING) return <section aria-label={rail.title} style={{ marginTop: 22 }}>
    <RailHeading title={rail.title} description={rail.deck} />
    <RailLoading label={`Loading ${rail.title}`} />
  </section>;
  if (renderState === RAIL_RENDER_STATE.ERROR) return <section aria-label={rail.title} style={{ marginTop: 22 }}>
    <RailHeading title={rail.title} description={rail.deck} />
    <p style={{ margin: "8px 0", fontSize: 13, color: COLORS.muted }}>We could not reach this rail&apos;s verified inventory.</p>
    <button type="button" disabled={loadingMore} onClick={fetchMore} style={{ border: "1px solid #4B5563", borderRadius: 999, background: "#111827", color: COLORS.text, padding: "7px 12px", fontWeight: 800 }}>{loadingMore ? "Trying again…" : "Try again"}</button>
  </section>;
  return <section aria-label={rail.title} style={{ marginTop: 22 }}>
    <RailHeading title={rail.title} description={rail.deck}>
      <RailNav railId={railId} count={count} total={count} loaded={items.length} unit={count === 1 ? "ranked place" : "ranked places"} />
    </RailHeading>
    <>
      <div className="wf-rail wf-rail-exploding" data-rail={railId} tabIndex={0} role="region" aria-label={rail.title}><RailGuideSlot railId={rail.id}>
        {items.map((place, index) => {
          const rank = index + 1;
          const photo = shelfCardPhoto(place) || null;
          const facts = [place.reviews ? compact(place.reviews) + " reviews" : null, priceLabel(place.priceLevel != null ? place.priceLevel : place.priceNum) || null].filter(Boolean);
          const band = rail.id === "beaches" ? beachWaterBand(place.water) : "unknown";
          const chips = band !== "unknown" ? [{ key: "water", icon: "💧", label: WATER_LABEL[band], title: beachDecisionReason(place.water) || WATER_LABEL[band] }] : [];
          const directions = directionsUrl(place);
          const ticket = ATTRACTION_TICKET_RAILS.has(rail.id) ? attractionTicketOffer(place) : null;
          const ticketSurface = "today_" + rail.id;
          const ticketHref = ticket ? commerceHref({ provider: ticket.provider, offerId: ticket.offerId, surface: ticketSurface, contentId: place.id }) : null;
          const ticketRail = railPlacementCode(ticketSurface);
          return <RailCard key={place.id} className="wf-exploding-primary" domRef={index === sentinelIndex ? sentinelRef : undefined}
            photo={photo} eagerMedia={lead && index < 2} mediaPriority={lead && index === 0 ? "high" : "low"} photoAttr={place.photo === photo ? place.photoAttr || undefined : undefined} photoAttrHref={place.photo === photo ? place.photoAttrHref || undefined : undefined} place={place} title={place.name} eyebrow={rail.title} rank={rank}
            score={toDisplayScore(railScoreOf(place))} facts={facts} chips={chips}
            award={topPickAward({ category: rail.title.toLowerCase(), rank })}
            take={place.water && beachDecisionReason(place.water) ? beachDecisionReason(place.water) : (toHookLine(place.editorial, place.name) || null)}
            cta={ticketHref ? {
              label: "Tickets",
              href: ticketHref,
              external: true,
              sponsored: true,
              disclose: true,
              commerce: { surface: ticketSurface, ...(ticketRail ? { rail: ticketRail } : {}), provider: ticket.provider, offer_id: ticket.offerId, content_id: place.id, merchant: ticket.merchant },
            } : null}
            ariaLabel={"Open " + place.name} onOpen={onOpenPlace ? () => onOpenPlace(place) : undefined}
            saved={isSaved ? !!isSaved(place.id) : undefined}
            liked={isLiked ? !!isLiked(place.id) : liked ? !!liked[place.id] : undefined}
            disliked={isDisliked ? !!isDisliked(place.id) : disliked ? !!disliked[place.id] : undefined}
            onSave={onSave ? (event) => onSave(event, place) : undefined}
            onLike={onLike ? (event) => onLike(event, place) : undefined}
            onDislike={onDislike ? (event) => onDislike(event, place) : undefined}
            onShare={onShare ? () => onShare(place, { city }) : undefined} />;
        })}
        {loadingMore ? <div className="wf-rail-card wf-exploding-primary wf-sk" role="status" aria-busy="true" aria-label={`Loading more ${rail.title}`}
          style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 88, color: COLORS.muted, fontSize: 12.5 }}>Loading more…</div> : null}
      </RailGuideSlot></div>
      {items.length > 1 ? <RailDots railId={railId} count={items.length} /> : null}
    </>
  </section>;
}

export default function TodayDiscoveryRails({
  active = true, center = null, city = "", onOpenPlace = null, onTrack = null,
  eventsSlot = null,
  isSaved, liked, disliked, isLiked, isDisliked, onSave, onLike, onDislike, onShare,
}) {
  const [payload, setPayload] = useState(null);
  const [failure, setFailure] = useState(null);
  const [retry, setRetry] = useState(0);
  const asked = useRef("");
  const lat = center && Number.isFinite(center.lat) ? center.lat : null;
  const lng = center && Number.isFinite(center.lng) ? center.lng : null;
  const key = useMemo(() => active && lat != null && lng != null ? `${lat.toFixed(2)}|${lng.toFixed(2)}` : "", [active, lat, lng]);
  const standaloneEvents = usePosterEvents({ active, center, city, mode: "today-entertainment", disabled: !!eventsSlot });
  const slotEvents = active && eventsSlot ? eventsSlot("today-entertainment", selectPosterEvents) : null;
  const eventSurface = slotEvents || standaloneEvents;

  useEffect(() => {
    const requestKey = key + "|" + city + "|" + retry;
    if (!key || asked.current === requestKey) return;
    asked.current = requestKey;
    setPayload(null);
    setFailure(null);
    let dead = false;
    const controller = new AbortController();
    const [queryLat, queryLng] = key.split("|");
    const query = new URLSearchParams({ lat: queryLat, lng: queryLng, city, v: "1" });
    fetchRailJson("/api/today-discovery?" + query.toString(), { timeoutMs: 10000, signal: controller.signal })
      .then((result) => {
        if (dead) return;
        if (!result || !Array.isArray(result.rails)) {
          setFailure(railDeveloperFailure("invalid_payload", { route: "/api/today-discovery" }));
          return;
        }
        setPayload(result);
        try { onTrack?.("today_discovery_open", { city, rails: result.rails.map((rail) => rail.id).join(","), places: result.rails.reduce((sum, rail) => sum + rail.places.length, 0) }); } catch {}
      })
      .catch((error) => {
        if (dead || isRailCancelled(error)) return;
        if (error?.kind === "developer") console.error("[TodayDiscoveryRails] request contract failure", error);
        setFailure(error);
      });
    return () => { dead = true; controller.abort(); asked.current = ""; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, city, retry]);

  if (!active) return null;
  if (!key) return <p style={{ color: COLORS.muted, fontSize: 13 }}>Share your location to rank today&apos;s best discoveries near you.</p>;
  if (!payload && !failure) return <RailLoading label="Ranking today's best discoveries" />;
  if (failure) return failure.kind === "developer" ? <RailDevError /> : <RailMascotBusy rail="today" failure={failure} onRetry={() => setRetry((value) => value + 1)} onVisible={() => { void emitRailDegraded(failure, { rail: "today" }); }} />;

  return <><GuideRailCollection rails={payload.rails} collectionId="today">{payload.rails.map((rail, railIndex) => (
    <TodayRailSection key={rail.id} rail={rail} lead={railIndex === 0} lat={lat} lng={lng} city={city} onOpenPlace={onOpenPlace}
      isSaved={isSaved} liked={liked} disliked={disliked} isLiked={isLiked} isDisliked={isDisliked}
      onSave={onSave} onLike={onLike} onDislike={onDislike} onShare={onShare} />
  ))}</GuideRailCollection><TodayEntertainmentRail eventSurface={eventSurface} /></>;
}
