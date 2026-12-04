"use client";

import { useMemo } from "react";
import IconicPlaceCard from "../../components/IconicPlaceCard";
import EventPlaceRail from "../../components/EventPlaceRail";
import useEditorialHooks from "../../components/useEditorialHooks.js";
import { orderPlaceRecommendations } from "../../../lib/placeRecommendationOrder.js";
import { WF_PLACE_CARD_CSS } from "../../components/css";
import { styleHtml } from "../../../lib/styleHtml.js";

// Dinner options on a weekend itinerary: the standard place card (score badge
// top right, no Directions button), three per area, best Wayfind Score first.
export default function WeekendDinnerRail({ label, places }) {
  const ordered = useMemo(() => orderPlaceRecommendations(places || []), [places]);
  const hooks = useEditorialHooks(ordered);
  if (!ordered.length) return null;
  return <>
  <style dangerouslySetInnerHTML={styleHtml(WF_PLACE_CARD_CSS)} />
  <EventPlaceRail railClassName="wf-weekend-dinner-rail" title={`Dinner picks: ${label}`} description="Top rated, close by. Pick the one that fits your night." label={`Dinner picks ${label}`} count={ordered.length}>
    {ordered.map((place, index) => <li className="wf-event-stay wf-place-card-slot" key={place.id}>
      <ul className="wf-event-stay-card">
        <IconicPlaceCard eagerMedia={index < 2} place={place} rank={index + 1} href={place.detailHref}
          editorial={hooks[place.id] || place.blurb || null} editorialTier={(hooks.tiers && hooks.tiers[place.id]) || "known"} surface="weekend_itinerary_dinner" />
      </ul>
    </li>)}
  </EventPlaceRail>
  </>;
}
