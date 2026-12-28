"use client";

// app/components/HotelResults.js — the hotel cards on /hotels-nearby. The same
// place card as every other hotel rail; the button opens that exact hotel for
// the visitor's night (lib/affiliates.hotelGoUrl, app/api/hotels/go).
import IconicPlaceCard from "./IconicPlaceCard";
import BookingCTA, { hasBookingCTA } from "./BookingCTA";
import useEditorialHooks from "./useEditorialHooks.js";
import { orderPlaceRecommendations } from "../../lib/placeRecommendationOrder.js";
import { eligibleEventPlaces } from "../../lib/eventPlaceEligibility.js";

const SURFACE = "hotels_nearby";

function miles(d) {
  if (!Number.isFinite(d)) return null;
  return d < 0.1 ? "Steps away" : `${d.toFixed(1)} mi away`;
}

export default function HotelResults({ places, stayDates = null, label }) {
  const shown = orderPlaceRecommendations(eligibleEventPlaces(places));
  const hooks = useEditorialHooks(shown);
  return <ul className="wf-hn-list" aria-label={label}>
    {shown.map((place, index) => (
      <li className="wf-place-card-slot wf-hn-slot" key={place.id}>
        <ul className="wf-hn-card">
          <IconicPlaceCard hideMissingPhoto place={place} rank={index + 1} href={place.detailHref} distanceLabel={miles(place.distMi)}
            editorial={hooks[place.id] || place.blurb || null} editorialTier={(hooks.tiers && hooks.tiers[place.id]) || "known"} surface={SURFACE}
            cta={hasBookingCTA(place, "hotels") ? <BookingCTA variant="primary" detail={place} kind="hotels" label="Check rates" commerceSurface={SURFACE} stayDates={stayDates} /> : null} />
        </ul>
      </li>
    ))}
  </ul>;
}
