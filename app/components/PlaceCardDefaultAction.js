"use client";

import dynamic from "next/dynamic";
import { hotelGoUrl } from "../../lib/affiliates.js";
import ViatorCommerceLink from "./ViatorCommerceLink.js";
import { RAIL_CARD_COMMISSION_LINE } from "../../lib/affiliateDisclosure.js";
import { isTrueLodging } from "../../lib/lodging.js";
import { usePlaceProduct } from "../../lib/placeProduct.js";
import { bookablePlaceProductCode } from "../../lib/placeProductHref.js";
import { normalizePlaceCardHref, placeCardDetailHref } from "../../lib/placeCardRoute.js";

// Keep the full booking UI off ordinary place pages while supporting server rendering.
const BookingCTA = dynamic(() => import("./BookingCTA.js"));

function placeDetailTarget(place, href) {
  const detail = placeCardDetailHref(place?.id);
  if (!detail || place.mapsOnly) return null;
  const target = normalizePlaceCardHref(href || detail, place.id);
  // Sponsor pages, external maps and other caller-owned destinations have their own controls.
  return target.split(/[?#]/, 1)[0] === detail ? target : null;
}

export function PlaceCardDetailAction({ place, href, onOpen, label = "View place" }) {
  const target = placeDetailTarget(place, href);
  if (!target) return null;
  return <a className="wf-place-card-book wf-rail-card-cta" href={target} style={{ pointerEvents: "auto" }}
    onClick={(event) => {
      event.stopPropagation();
      if (!onOpen || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      onOpen(event);
    }}>{label}</a>;
}

// Explicit caller actions and reservations are resolved by the card first.
// Only a verified hotel handoff or an exact product can replace the detail link.
export default function PlaceCardDefaultAction({ place, href, onOpen, label, surface, rank, disclosed = false }) {
  const target = placeDetailTarget(place, href);
  const hotel = target && isTrueLodging(place);
  const product = usePlaceProduct(target && !hotel ? place.id : null);
  if (!target) return null;
  let action;
  if (hotel && hotelGoUrl(place)) {
    action = <div className="wf-place-card-cta" onClick={(event) => event.stopPropagation()}>
      <BookingCTA variant="primary" detail={place} kind="hotels" label="Check rates" commerceSurface={surface} />
    </div>;
  } else {
    const code = bookablePlaceProductCode(place, product);
    if (!code) return <PlaceCardDetailAction place={place} href={target} onOpen={onOpen} label={label} />;
    action = <ViatorCommerceLink className="wf-place-card-book wf-rail-card-cta" t={{ ...place, code }}
      exactProductUrl={product.url} city={place.city} surface={surface} contentId={place.id} rank={rank}
      onClick={(event) => event.stopPropagation()}>Book on Viator ↗</ViatorCommerceLink>;
  }
  return <>{action}{!disclosed && <p className="wf-rail-earn">{RAIL_CARD_COMMISSION_LINE}</p>}</>;
}
