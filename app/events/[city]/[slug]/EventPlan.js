"use client";

import { useEffect, useState } from "react";
import { RailDots, RailNav } from "../../../components/RailCard";
import IconicPlaceCard from "../../../components/IconicPlaceCard.js";
import BookingCTA, { hasBookingCTA } from "../../../components/BookingCTA.js";
import { WF_PLACE_CARD_CSS } from "../../../components/css";
import { orderPlaceRecommendations } from "../../../../lib/placeRecommendationOrder.js";
import { eligibleEventPlaces } from "../../../../lib/eventPlaceEligibility.js";
import { hookTextOf } from "../../../../lib/editorialHook.js";
import { placeCardDetailHref } from "../../../../lib/placeCardRoute.js";
import { fetchJsonWithDeadline } from "../../../../lib/clientJson";
import { useResolvedVenuePoint } from "../../../components/useResolvedVenuePoint.js";
import { styleHtml } from "../../../../lib/styleHtml.js";
import { openWayfindPlanner } from "../../../../lib/plannerCompanionBridge.js";

// How long a provider-venue plan waits for the map's Apple answer before it
// requests its rails from the provider point anyway. The rails behind
// /api/places/search are METERED (Google Text Search through the spend gate):
// one request from the best point beats one from the centroid plus a second
// from the corrected point. The map resolves well inside this on a normal
// load; a reader who never scrolls near the map still gets the plan.
export const EVENT_PLAN_VENUE_WAIT_MS = 8000;

const EVENT_PLAN_RAILS = [
  { kind: "food", title: "Eat nearby", deck: "Check meal service hours for your visit.", benefit: "A nearby meal" },
  { kind: "after", title: "Keep the night going", deck: "Check closing times before choosing your next stop.", benefit: "A well-rated next stop close by" },
  { kind: "stay", title: "Stay nearby", deck: "Top stays for an easier night.", benefit: "A top-rated nearby base" },
];

function textName(place) {
  const d = place && place.displayName;
  return String((place && place.name) || (typeof d === "string" ? d : d && d.text) || "").trim();
}

function point(place) {
  const loc = (place && place.location) || {};
  const lat = Number(place && (place.lat ?? loc.latitude));
  const lng = Number(place && (place.lng ?? loc.longitude));
  return isFinite(lat) && isFinite(lng) ? { lat, lng } : null;
}

function reviews(place) {
  return Math.max(0, Number(place && (place.reviews ?? place.userRatingCount)) || 0);
}

function rating(place) {
  return Math.max(0, Number(place && (place.rating ?? place.signals?.rating)) || 0);
}

function milesBetween(a, b) {
  if (!a || !b) return null;
  const rad = (n) => n * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function chooseEventPlanPlaces(rows, origin, venueName, excluded = new Set(), limit = 8) {
  const venue = String(venueName || "").toLowerCase();
  const admitted = eligibleEventPlaces(rows)
    .filter((p) => !excluded.has(p.id) && textName(p) && textName(p).toLowerCase() !== venue)
    .map((p) => ({ ...p, name: textName(p), rating: rating(p), reviews: reviews(p),
      photo: p.photo || (!p.photoNoSpend && (p.photoUrl || p.photo_url || p.image)) || null,
      wfScore: p.wfScore ?? p.score, _miles: milesBetween(origin, point(p)) }))
    .filter((p) => p._miles == null || p._miles <= 12);
  return orderPlaceRecommendations(admitted).slice(0, limit);
}

// `anchorName` is the venue label the map was given (EventWhere), which is how
// the browser's Apple answer for this venue is found; it falls back to `venue`.
// `awaitVenue` (the live event page passes it for provider points): hold the
// metered rail requests until the map's Apple answer lands or the bounded wait
// runs out, so they are made ONCE from the best point. `venueWaitMs` exists for
// the guards only.
export default function EventPlan({ lat, lng, city, venue, time, anchorName, awaitVenue = false, venueWaitMs = EVENT_PLAN_VENUE_WAIT_MS }) {
  const [rails, setRails] = useState(null);
  // The provider point until the map's Apple check corrects it by more than
  // 300 m for THIS venue, then Apple's point: the rails below are requested
  // from it. Nothing else about the effect changes.
  const { point, resolved } = useResolvedVenuePoint({ name: anchorName || venue, lat, lng });
  const originLat = point.lat;
  const originLng = point.lng;
  const [waited, setWaited] = useState(false);
  const ready = !awaitVenue || resolved || waited;
  useEffect(() => {
    if (ready) return undefined;
    const timer = setTimeout(() => setWaited(true), Math.max(0, Number(venueWaitMs) || 0));
    return () => clearTimeout(timer);
  }, [ready, venueWaitMs]);

  useEffect(() => {
    if (!ready) return undefined;
    const origin = { lat: originLat, lng: originLng };
    if (!isFinite(origin.lat) || !isFinite(origin.lng)) return;
    let dead = false;
    setRails(EVENT_PLAN_RAILS.map((rail) => ({ ...rail, places: null })));
    const publish = (kind, places) => {
      if (dead) return;
      setRails((current) => current && current.map((rail) => rail.kind === kind ? { ...rail, places } : rail));
    };
    const base = `lat=${origin.lat.toFixed(4)}&lng=${origin.lng.toFixed(4)}&radius=12000&n=10`;
    const search = async (q, cat) => {
      try {
        const j = await fetchJsonWithDeadline(`/api/places/search?${base}&q=${encodeURIComponent(q)}&cat=${encodeURIComponent(cat)}`);
        return j && Array.isArray(j.places) ? j.places : [];
      } catch { return []; }
    };
    (async () => {
      const eventHour = Number(String(time || "").slice(0, 2));
      const afterQuery = isFinite(eventHour) && eventHour < 16 ? "coffee dessert local attraction" : "cocktail bar dessert live music";
      // Launch all three inventory reads together, then paint each rail as its
      // result becomes usable. Hotels can be slower without hiding food and
      // after-event choices or the section itself.
      const foodRequest = search("best local restaurant", "food");
      const afterRequest = search(afterQuery, isFinite(eventHour) && eventHour < 16 ? "food" : "nightlife");
      const stayRequest = fetchJsonWithDeadline(`/api/hotels?lat=${origin.lat.toFixed(4)}&lng=${origin.lng.toFixed(4)}&city=${encodeURIComponent(city || "")}&limit=12`)
        .then((j) => j && Array.isArray(j.hotels) ? j.hotels : []).catch(() => []);
      const used = new Set();

      const foodRows = await foodRequest;
      const food = chooseEventPlanPlaces(foodRows, origin, venue, used);
      food.forEach((place) => used.add(place.id));
      publish("food", food);

      const afterRows = await afterRequest;
      const after = chooseEventPlanPlaces(afterRows, origin, venue, used);
      after.forEach((place) => used.add(place.id));
      publish("after", after);

      let stayRows = await stayRequest;
      if (!stayRows.length) stayRows = await search(`best hotel near ${venue || city || "the event"}`, "hotels");
      const stay = chooseEventPlanPlaces(stayRows, origin, venue, used);
      publish("stay", stay);
    })();
    return () => { dead = true; };
  }, [ready, originLat, originLng, city, venue, time]);

  const plannerCity = typeof city === "string" ? city.trim() : "";
  if (!rails && !plannerCity) return null;
  return (
    <section aria-label="Complete the plan" style={{ marginTop: 32 }}>
      <div style={{ fontSize: 12, fontWeight: 900, letterSpacing: "1.4px", textTransform: "uppercase", color: "#FB923C" }}>Complete the plan</div>
      <h2 style={{ margin: "6px 0 0", color: "#F8FAFC", fontSize: 25, lineHeight: 1.1, letterSpacing: "-.35px" }}>Build the rest of your night.</h2>
      {plannerCity && (
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => openWayfindPlanner({ surface: "event_plan", city: plannerCity })}
          style={{ marginTop: 12, minHeight: 44, padding: "0 16px", borderRadius: 12, border: "1px solid rgba(249,115,22,.5)", background: "rgba(249,115,22,.14)", color: "#FDBA74", fontSize: 13, fontWeight: 850, cursor: "pointer" }}
        >
          Plan {plannerCity}
        </button>
      )}
      {rails && <>
        <style dangerouslySetInnerHTML={styleHtml(WF_PLACE_CARD_CSS)} />
        <div style={{ fontSize: 14, lineHeight: 1.5, color: "#94A3B8", marginTop: 7 }}>Ranked from the event location — not paid placement.</div>
      </>}
      {rails?.map(({ kind, title, deck, places }) => {
        const railId = `event-plan-${kind}`;
        return <section key={kind} aria-labelledby={`${railId}-title`} style={{ marginTop: 24 }}>
          <h3 id={`${railId}-title`} style={{ margin: 0, color: "#F8FAFC", fontSize: 19, lineHeight: 1.2 }}>{title}</h3>
          <p className="wf-rail-deck" style={{ marginTop: 4, color: "#A8B2C2" }}>{deck}</p>
          {places === null ? <div role="status" style={{ color: "#7F8A9C", fontSize: 12.5, padding: "14px 0" }}>Finding nearby picks…</div> : !places.length ? <p style={{ color: "#7F8A9C", fontSize: 12.5 }}>No nearby option clears Wayfind&apos;s quality bar yet.</p> : <>
            <RailNav railId={railId} count={places.length} total={places.length} unit="ranked options" />
            <ol className="wf-rail" data-rail={railId} tabIndex={0} aria-label={title} style={{ marginBlock: 0, listStyle: "none" }}>
              {places.map((place, index) => {
                const surface = `event_plan_${kind}`;
                const stayAction = kind === "stay" && hasBookingCTA(place, "hotels")
                  ? <BookingCTA variant="primary" detail={place} kind="hotels" label="Check rates" commerceSurface={surface} />
                  : null;
                return <IconicPlaceCard
                  key={place.id}
                  place={place}
                  href={placeCardDetailHref(place.id)}
                  rank={index + 1}
                  showRating
                  distanceLabel={place._miles == null ? null : place._miles < .2 ? "Steps away" : `${place._miles.toFixed(1)} mi`}
                  editorial={hookTextOf(place.editorial) || (kind === "stay" ? place.blurb : null)}
                  editorialTier="known"
                  surface={surface}
                  cta={stayAction}
                  detailActionLabel="View place"
                  eagerMedia={index < 3}
                />;
              })}
            </ol>
            <RailDots railId={railId} count={places.length} />
          </>}
        </section>;
      })}
      {rails?.some((rail) => rail.kind === "stay" && Array.isArray(rail.places) && rail.places.length) && <div style={{ color: "#64748B", fontSize: 10.5, lineHeight: 1.4, marginTop: 12 }}>We may earn a commission when you book through partner links. It never changes our rankings.</div>}
    </section>
  );
}
