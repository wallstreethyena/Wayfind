"use client";
// TrendingRails — what the TRENDING NOW poster opens.
//
// TWO THINGS, NEVER MIXED (owner, 2026-12-31: "make sure that the things that
// are trending are really trending"):
//
//   1. Trending now. Only items /api/trending-now/proof returns: each one has a
//      dated measurement that interest rose this week, and passed the admission
//      rule at that moment (lib/trendEvidence.js). Its proof is on the card,
//      and the card leaves by itself when that proof runs out on an open page
//      (lib/trendProofClient.js).
//   2. Five shelves in his order (Food, Festivals, Parties, Shows, More), titled
//      for what they are: what is on now or soon, and well rated places nearby.
//      Nothing on them is called trending, so a card there never pulses.
//
// When nothing near the visitor is proven, the panel says so once and goes
// straight to the shelves. A shelf with nothing on it is not rendered.
import { useEffect, useMemo, useState } from "react";
import RailCard, { RailDots, RailNav } from "./RailCard";
import RailHeading from "./RailHeading";
import RailLoading from "./RailLoading";
import { selectPosterEvents } from "../../lib/posterEvents.js";
import { TRENDING_RAIL_DEFS, localTrendingIntelligence, splitTrendingPlaces, nearbyTrendingAlternatives } from "../../lib/trendingRails.js";
import { openAiTrendSource, selectTrendingAiPicks } from "../../lib/trendingAiPicks.js";
import BuzzingNearYou from "./BuzzingNearYou";
import { fetchJsonWithDeadline } from "../../lib/clientJson.js";
import { createProofSession, liveProof } from "../../lib/trendProofClient.js";
import { NIGHT_OUT_MAX_MI } from "../../lib/nightOutIntent.js";
import { siteTodayStr } from "../../lib/siteTime.js";
import { toHookLine } from "../../lib/editorialHook";
import { shelfCardPhoto } from "../../lib/placePhoto.js";
import { priceLabel } from "../../lib/price.js";
import { toDisplayScore } from "../../lib/score.js";
import { railScoreOf } from "../../lib/railRank.js";
import { useCuratedRows } from "../../lib/curatorPicks.js";

const C = { muted: "#8B93A1" };
const PROVEN_RAIL = "trending-proven";
const nameOfTown = (city) => String(city || "").split(",")[0].trim();
const NEARBY_RAIL = { id: "nearby-alternatives", title: "Nearby things to do", deck: "Local places worth a stop." };
const NO_AI_PICKS = new Map();
const compact = (n) => Number(n) >= 1000 ? Math.round(Number(n) / 100) / 10 + "k" : String(Number(n) || 0);
const prettyType = (value) => {
  const text = String(value || "").replace(/_/g, " ").trim();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "";
};

// The one status line for an EMPTY Trending Now panel. Owner, 2026-12-07:
// "Remove this disclosure globally": a Trending panel that has cards never
// prints a line about AI picks, Grok or weather above them. The line only
// shows when the panel has nothing else to show.
export function TrendingNotice({ status, buzzEmpty }) {
  if (!status && !buzzEmpty) return null;
  return (
    <p role="status" data-trending-ai-status="" style={{ margin: "8px 2px 12px", fontSize: 13, color: C.muted }}>
      {status || "No picks from X near you yet."}
      {buzzEmpty ? <>{" "}<a href="/buzzing" style={{ color: "#FDBA74" }}>See Florida field guides →</a></> : null}
    </p>
  );
}

function TrendingShelf({ rail, lead = false, fallback = false, eventCards, places, whyByPlaceId, aiPickSources, city, onOpenPlace, isSaved, liked, disliked, isLiked, isDisliked, onSave, onLike, onDislike, onShare }) {
  const count = eventCards.length + places.length;
  if (!count) return null;
  const railId = fallback ? rail.id : "trending-" + rail.id;
  return (
    <section aria-label={rail.title} style={{ marginTop: 22 }} data-trending-rail={fallback ? undefined : rail.id} data-nearby-alternatives={fallback ? "" : undefined}>
      <RailHeading title={rail.title} description={rail.deck}>
        <RailNav railId={railId} count={count} total={count} loaded={count} unit={fallback ? (count === 1 ? "place" : "places") : count === 1 ? "pick" : "picks"} />
      </RailHeading>
      <div className="wf-rail wf-rail-exploding" data-rail={railId} tabIndex={0} role="region" aria-label={rail.title}>
        {eventCards}
        {places.map((row, index) => {
          // The pulse is a trending claim, and this shelf does not make one.
          const place = row.trending ? { ...row, trending: false } : row;
          const aiPickSource = aiPickSources.get(place.id);
          const facts = [
            place.reviews ? compact(place.reviews) + " reviews" : null,
            priceLabel(place.priceLevel != null ? place.priceLevel : place.priceNum) || null,
          ].filter(Boolean);
          return <RailCard key={place.id} className="wf-exploding-primary"
            photo={shelfCardPhoto(place) || null} eagerMedia={lead && eventCards.length + index < 2} mediaPriority={lead && eventCards.length + index === 0 ? "high" : "low"} place={place}
            title={place.name} eyebrow={prettyType(place.primaryType || place.primary_type || place.category)}
            rank={eventCards.length + index + 1}
            score={toDisplayScore(railScoreOf(place))}
            facts={facts} take={toHookLine(whyByPlaceId.get(place.id), place.name) || toHookLine(place.editorial, place.name) || null}
            badge={aiPickSource ? (
              <span data-trending-ai-pick="">
                <a href={aiPickSource} target="_blank" rel="noopener noreferrer"
                  aria-label={`Read the source for the AI pick ${place.name}`} style={{ color: "inherit" }}>
                  <span aria-hidden="true">🔥 </span>AI pick <span aria-hidden="true">↗</span>
                </a>
              </span>
            ) : null}
            separateActions={!!aiPickSource}
            cta={null}
            ariaLabel={`Open ${place.name}${aiPickSource ? ", recommended by Wayfind AI" : ""}`}
            onOpen={onOpenPlace ? () => onOpenPlace(place) : undefined}
            saved={isSaved ? !!isSaved(place.id) : undefined}
            liked={isLiked ? !!isLiked(place.id) : liked ? !!liked[place.id] : undefined}
            disliked={isDisliked ? !!isDisliked(place.id) : disliked ? !!disliked[place.id] : undefined}
            onSave={onSave ? (event) => onSave(event, place) : undefined}
            onLike={onLike ? (event) => onLike(event, place) : undefined}
            onDislike={onDislike ? (event) => onDislike(event, place) : undefined}
            onShare={onShare ? () => onShare(place, { city }) : undefined} />;
        })}
      </div>
      {count > 1 ? <RailDots railId={railId} count={count} /> : null}
    </section>
  );
}

/** Only items with a proof, each showing it. */
function ProvenShelf({ items, title, eventSurface, onOpenPlace, city, isSaved, isLiked, isDisliked, onSave, onLike, onDislike, onShare }) {
  const cards = [];
  for (const item of items) {
    const rank = cards.length + 1;
    if (item.kind === "event") {
      const card = typeof eventSurface?.provenCard === "function" ? eventSurface.provenCard(item.event, item.proof, rank) : null;
      if (card) cards.push({ id: card.id, node: card.node });
      continue;
    }
    // The claim belongs to this shelf and runs out with it. A saved, shared or
    // opened copy of the place must not carry it off and repeat it next month.
    const place = item.place, { trending: _t, trend_reason: _r, ...plain } = place;
    cards.push({ id: place.id, node: <RailCard key={place.id} className="wf-exploding-primary"
      photo={shelfCardPhoto(place) || null} eagerMedia={rank < 3} mediaPriority={rank === 1 ? "high" : "low"} place={place}
      title={place.name} eyebrow={prettyType(place.primaryType)} rank={rank}
      score={toDisplayScore(railScoreOf(place))}
      facts={[place.reviews ? compact(place.reviews) + " reviews" : null].filter(Boolean)}
      award={{ tone: 1, icon: "📈", label: item.proof, leads: true }}
      take={toHookLine(place.editorial, place.name) || null} cta={null} ariaLabel={`Open ${place.name}`}
      onOpen={onOpenPlace ? () => onOpenPlace(plain) : undefined}
      saved={isSaved ? !!isSaved(place.id) : undefined}
      liked={isLiked ? !!isLiked(place.id) : undefined}
      disliked={isDisliked ? !!isDisliked(place.id) : undefined}
      onSave={onSave ? (event) => onSave(event, plain) : undefined}
      onLike={onLike ? (event) => onLike(event, plain) : undefined}
      onDislike={onDislike ? (event) => onDislike(event, plain) : undefined}
      onShare={onShare ? () => onShare(plain, { city }) : undefined} /> });
  }
  if (!cards.length) return null;
  return (
    <section aria-label={title} style={{ marginTop: 16 }} data-trending-proven={cards.length}>
      <RailHeading title={title} description="Each card says what went up online this week.">
        <RailNav railId={PROVEN_RAIL} count={cards.length} total={cards.length} loaded={cards.length} unit={cards.length === 1 ? "pick" : "picks"} />
      </RailHeading>
      <div className="wf-rail wf-rail-exploding" data-rail={PROVEN_RAIL} tabIndex={0} role="region" aria-label={title}>
        {cards.map((card) => card.node)}
      </div>
      {cards.length > 1 ? <RailDots railId={PROVEN_RAIL} count={cards.length} /> : null}
    </section>
  );
}

export default function TrendingRails({
  active = true, places = [], nearbyPlaces = [], placesPending = false, placesFailed = false, hasMore = false, loadingMore = false, onLoadMore = null,
  eventsSlot = null, center = null, city = "", buzzTown = "", onOpenPlace = null,
  localTrends = null, isSignedIn = false, weather = null, refreshWeather = null, now,
  isSaved, liked, disliked, isLiked, isDisliked, onSave, onLike, onDislike, onShare,
}) {
  // Owner picks re-score rows before they are split (lib/curatorPicks.js).
  const curated = useCuratedRows(places, { ranked: true });
  const byPlaceRail = useMemo(() => splitTrendingPlaces(curated), [curated]);
  const aiPickSources = useMemo(() => {
    const sources = new Map();
    const picks = selectTrendingAiPicks({
      places: curated,
      trends: localTrends,
      center,
      city,
      weather,
      now: now == null ? new Date() : new Date(now),
    });
    if (!picks.size) return sources;
    for (const row of localTrends.places) {
      if (!picks.has(row?.place_id) || sources.has(row.place_id)) continue;
      const href = openAiTrendSource(row);
      if (href) sources.set(row.place_id, href);
    }
    return sources;
  }, [curated, localTrends, center, city, weather, now]);
  const [intelligence, setIntelligence] = useState(null);
  const [proof, setProof] = useState(null);
  const [buzz, setBuzz] = useState(null);
  const lat = center?.lat;
  const lng = center?.lng;
  const intelUrl = active && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
    ? `/api/intelligence/florida?${new URLSearchParams({ lat, lng, mi: NIGHT_OUT_MAX_MI })}`
    : null;
  const proofUrl = intelUrl ? `/api/trending-now/proof?${new URLSearchParams({ lat, lng })}` : null;
  useEffect(() => {
    if (!proofUrl) return undefined;
    const session = createProofSession({ url: proofUrl, load: (url) => fetchJsonWithDeadline(url, { retries: 1 }), onChange: setProof });
    const wake = () => { if (document.visibilityState !== "hidden") session.wake(); };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("pageshow", wake);
    window.addEventListener("focus", wake);
    return () => {
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("pageshow", wake);
      window.removeEventListener("focus", wake);
      session.close();
      setProof(null); // a reopened panel starts from a new answer, never this one
    };
  }, [proofUrl]);
  useEffect(() => {
    if (intelUrl) refreshWeather?.();
  }, [intelUrl, now, refreshWeather]);
  useEffect(() => {
    if (!active) return undefined;
    let current = true;
    const url = "/api/buzzing/near?" + new URLSearchParams({ city: buzzTown, fallback: "florida" });
    fetchJsonWithDeadline(url)
      .then((data) => {
        if (current) setBuzz({ town: buzzTown, items: Array.isArray(data?.items) ? data.items : [], scope: data?.scope, reason: data?.reason });
      })
      .catch(() => { if (current) setBuzz({ town: buzzTown, items: [], scope: null }); });
    return () => { current = false; };
  }, [active, buzzTown]);

  useEffect(() => {
    setIntelligence(null);
    if (!intelUrl) return undefined;
    let current = true;
    fetchJsonWithDeadline(intelUrl)
      .then((packet) => { if (current) setIntelligence({ url: intelUrl, packet }); })
      .catch(() => { if (current) setIntelligence({ url: intelUrl, packet: null }); });
    return () => { current = false; };
  }, [intelUrl]);

  const today = siteTodayStr();
  const currentIntelligence = intelUrl && intelligence?.url === intelUrl ? intelligence : null;
  const { whyByPlaceId, available } = useMemo(() => localTrendingIntelligence(
    currentIntelligence?.packet,
    { today, radiusMi: NIGHT_OUT_MAX_MI },
  ), [currentIntelligence, today]);
  // Every option, not a first batch: keep pulling ranked pages until the
  // shared pool reports it is finished.
  useEffect(() => {
    if (active && hasMore && !loadingMore && typeof onLoadMore === "function") onLoadMore();
  }, [active, hasMore, loadingMore, onLoadMore, places.length]);

  if (!active) return null;
  const eventSurface = eventsSlot ? eventsSlot("trending", selectPosterEvents) : null;
  const eventsByRail = eventSurface && eventSurface.byRail ? eventSurface.byRail : {};
  const shownProof = proofUrl && proof?.url === proofUrl ? liveProof(proof) : null;
  const currentProof = shownProof?.settled ? shownProof : null;
  // A card proven above is not repeated on a shelf below.
  const provenAll = currentProof?.items || [];
  const provenItems = eventSurface?.pending ? provenAll.filter((item) => item.kind === "place") : provenAll;
  // Events join in FRONT of places when they load. A shelf that is already on
  // screen keeps its place cards in view, so the visitor would start at the
  // third pick. A new key is a new shelf, which starts at its first.
  const provenKey = `${proofUrl} ${currentProof?.asked?.at} ${provenItems.length < provenAll.length ? "places" : "all"}`;
  const provenIds = new Set(provenItems.map((item) => (item.kind === "event" ? item.event?.id : item.id)));
  const shelfEvents = (id) => (Array.isArray(eventsByRail[id]) ? eventsByRail[id] : []).filter((card) => !provenIds.has(card?.key));
  const shelfPlaces = (id) => byPlaceRail[id].filter((place) => !provenIds.has(place.id));
  const hasProven = provenItems.length > 0;
  const town = nameOfTown(city);
  const total = TRENDING_RAIL_DEFS.reduce((n, rail) => n
    + shelfEvents(rail.id).length + shelfPlaces(rail.id).length, 0);

  // Wayfind's own Reels are NOT a shelf of their own (owner, 2026-11-14: "not
  // as its own card"). Each one rides the business card it features, credited
  // @gowayfind.app (lib/creatorVideos.js, lib/eventSocial.js); the
  // reconciliation monitor checks every such post is on its card.
  const pending = placesPending || eventSurface?.pending || (intelUrl && (!currentIntelligence || !currentProof));
  const currentBuzz = buzz?.town === buzzTown ? buzz : null;
  const hasBuzz = currentBuzz?.items.length >= 3;
  const buzzEmpty = !hasBuzz && currentBuzz?.reason === "too_few";
  if (!hasProven && !total && !hasBuzz && (pending || !currentBuzz)) {
    return <RailLoading label="Finding what's trending" />;
  }
  if (!hasProven && !total && !hasBuzz) {
    const nearby = nearbyTrendingAlternatives(nearbyPlaces, center);
    if (nearby.length) return <TrendingShelf rail={NEARBY_RAIL} fallback eventCards={[]} places={nearby}
      whyByPlaceId={NO_AI_PICKS} aiPickSources={NO_AI_PICKS} city={city} onOpenPlace={onOpenPlace}
      isSaved={isSaved} liked={liked} disliked={disliked} isLiked={isLiked} isDisliked={isDisliked}
      onSave={onSave} onLike={onLike} onDislike={onDislike} onShare={onShare} />;
    // An answer that failed or ran out is not a finding that nothing is trending.
    const failed = placesFailed || eventSurface?.failed || (currentIntelligence && !available) || (currentProof && !currentProof.known);
    const emptyStatus = failed
      ? "Trending is temporarily unavailable. Check back soon."
      : "Nothing verified is trending near you yet. Check back soon.";
    return <TrendingNotice status={emptyStatus} buzzEmpty={buzzEmpty} />;
  }

  return <>
    <BuzzingNearYou items={currentBuzz?.items} statewide={currentBuzz?.scope === "florida"} />
    {hasProven ? <ProvenShelf key={provenKey} items={provenItems} title={town ? `Trending now near ${town}` : "Trending now near you"}
      eventSurface={eventSurface} city={city} onOpenPlace={onOpenPlace} isSaved={isSaved}
      isLiked={isLiked || (liked ? (id) => liked[id] : undefined)} isDisliked={isDisliked || (disliked ? (id) => disliked[id] : undefined)}
      onSave={onSave} onLike={onLike} onDislike={onDislike} onShare={onShare} /> : null}
    {total > 0 ? (
      <div style={{ marginTop: 24 }} data-not-trending="">
        <RailHeading title={town ? `Worth a look near ${town}` : "Worth a look near you"}
          description={!provenAll.length && currentProof?.known
            ? "Nothing nearby is proven trending right now."
            : "On now, coming up, or well rated."} />
      </div>
    ) : null}
    {!total && pending ? <RailLoading label="Finding what's trending" /> : null}
    {total > 0 && eventSurface && eventSurface.failed ? <p role="status" style={{ margin: "8px 0 0", fontSize: 13, color: C.muted }}>Wayfind could not reach this week&rsquo;s event inventory. Nearby places are still shown.</p> : null}
    {TRENDING_RAIL_DEFS.map((rail, railIndex) => (
      <TrendingShelf key={rail.id} rail={rail} lead={railIndex === 0}
        eventCards={shelfEvents(rail.id)}
        places={shelfPlaces(rail.id)} whyByPlaceId={whyByPlaceId} aiPickSources={aiPickSources} city={city} onOpenPlace={onOpenPlace}
        isSaved={isSaved} liked={liked} disliked={disliked} isLiked={isLiked} isDisliked={isDisliked}
        onSave={onSave} onLike={onLike} onDislike={onDislike} onShare={onShare} />
    ))}
    {loadingMore ? <p role="status" style={{ margin: "10px 0 0", fontSize: 12.5, color: C.muted }}>Loading more places nearby…</p> : null}
  </>;
}
