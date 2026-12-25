// app/components/EventWhere.js — THE ONE "WHERE" BLOCK FOR EVERY EVENT PAGE.
//
// Owner, 2026-09-06: "the events page does not have the address nor the
// website for the place … a map … showing the location of the place and the
// direction already mapped out … the recommendation of nearby worth it to be
// display in the map also make this look premium … this will be the rule
// globally to every event page."
//
// So there is one block, and both event surfaces render it:
//   /florida-events/[slug]   (curated wf_events rows)
//   /events/[city]/[slug]    (live provider rows)
// It takes the fields lib/placeWhere.js already derives — the human address
// line, the directions URL, the website — plus the ranked nearby places from
// lib/eventPairings.js, and draws: venue name, FULL address, the two buttons
// a reader actually needs (directions, official site), the interactive map
// (EventVenueMap) and the numbered "Nearby & worth it" cards whose numbers
// match the pins. A page that only knows the city (no coordinates) still gets
// the address card and the buttons; the map simply is not drawn, because a
// pin in the middle of a city is a claim we cannot back.
//
// Server component. The map is client-only behind EventVenueMapLoader.
import EventVenueMapLoader from "./EventVenueMapLoader.js";
import EventRouteJump from "./EventRouteJump.js";
import EventNearbyCards from "./EventNearbyCards.js";
import EventStays from "./EventStays.js";
import StayNearbyBox, { ScheduledEventStay } from "./StayNearbyBox.js";
import { stayNearbyLink, stayNightLabel, vacationHomesLink, homesSurfaceFor } from "../../lib/stayNearby.js";
import AirportRides from "./AirportRides.js";
import { nearestAirports } from "../../lib/airports.js";
import EventMapPlaces from "./EventMapPlaces.js";
import EventNearbyReanchor from "./EventNearbyReanchor.js";
import { WF_PLACE_CARD_CSS } from "./css.js";
import { websiteHost } from "../../lib/placeWhere.js";
import { isFeverImpactLink } from "../../lib/affiliates.js";
import { APPROXIMATE_LOCATION_LINE } from "../../lib/eventLocation.js";
import { Suspense } from "react";
import { eventNearbyPlaces } from "../../lib/eventNearbyPlaces.js";
import { styleHtml } from "../../lib/styleHtml.js";

const ACCENT = "#F97316";
const PICK = "#2EC9A6";

const CSS = `
.wfw,.wfw *{box-sizing:border-box}
.wfw{min-width:0;margin:22px 0 8px}
.wfw-card{position:relative;border-radius:22px;border:1px solid rgba(148,163,184,.18);background:linear-gradient(180deg,rgba(23,32,46,.92),rgba(13,19,28,.96));box-shadow:0 24px 60px rgba(0,0,0,.4),0 0 0 1px rgba(249,115,22,.06);overflow:hidden}
.wfw-card:before{content:"";position:absolute;inset:0 0 auto 0;height:1px;background:linear-gradient(90deg,transparent,rgba(249,115,22,.7),transparent);pointer-events:none}
.wfw-head{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:14px 18px;padding:18px 18px 14px}
.wfw-k{font-size:11px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;color:${ACCENT};margin:0 0 6px}
.wfw-name{font-size:clamp(19px,2.6vw,24px);font-weight:850;letter-spacing:-.3px;color:#F8FAFC;line-height:1.15;margin:0}
.wfw-addr{margin:6px 0 0;font-size:14.5px;line-height:1.5;color:#CBD5E1}
.wfw-addr a{color:inherit;text-decoration:none;border-bottom:1px dotted rgba(203,213,225,.45)}
.wfw-addr a:hover{color:#FDBA74;border-bottom-color:#FDBA74}
.wfw-acts{min-width:0;max-width:100%;display:flex;flex:1 1 320px;flex-wrap:wrap;justify-content:flex-end;gap:10px}
.wfw-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-width:0;padding:12px 18px;border-radius:13px;font-size:14.5px;font-weight:800;text-decoration:none;max-width:100%;white-space:normal;overflow-wrap:anywhere;line-height:1.4;transition:transform .15s ease,box-shadow .15s ease}
.wfw-btn:hover{transform:translateY(-1px)}
.wfw-dir{background:${ACCENT};border:1px solid ${ACCENT};color:#0D1117;box-shadow:0 10px 26px rgba(249,115,22,.28)}
.wfw-site{background:rgba(148,163,184,.08);border:1px solid rgba(148,163,184,.3);color:#F1F5F9}
.wfw-site:hover{border-color:rgba(249,115,22,.6);color:#FDBA74}
.wfw-official{flex-direction:column;gap:1px}
.wfw-official small{display:block;max-width:100%;font-weight:700;color:#94A3B8;font-size:12px;line-height:1.35;overflow-wrap:anywhere}
.wfw-map{padding:0 10px 10px}
.wfw-nearcard{margin:18px 14px 0;min-width:0}
.wfw-nearcard:has(.wfw-near:empty){display:none}
.wfw-near{padding:0}

.wf-event-nearby-rail{margin:0;padding-block:4px 12px}
.wfw-foot{display:flex;gap:16px;align-items:center;padding:0 18px 8px;font-size:12px;line-height:1.4;color:#94A3B8}.wfw-foot span{display:inline-flex;align-items:center;gap:6px}.wfw-key-venue{color:${ACCENT}}.wfw-key-nearby{color:${PICK}}
@media (max-width:560px){.wfw-head{align-items:stretch;padding:16px 14px 12px}.wfw-acts{width:100%;flex:1 1 100%;display:grid;grid-template-columns:minmax(0,1fr)}.wfw-btn{width:100%}.wfw-map{padding:0 6px 6px}.wfw-near{padding:0}}
`;

// The admission rule (one ordered array feeds both the cards and the map pins)
// lives in lib/eventNearbyPlaces.js so the browser re-anchor runs the same one.
export { eventNearbyPlaces };

/**
 * @param {{
 *   venue: string,                 // venue name (falls back to the event name)
 *   address: string,               // lib/placeWhere.addressLine(row)
 *   drivingDestination?: { name: string, address: string, lat: number, lng: number },
 *   directionsHref: string|null,   // lib/placeWhere.appleDirectionsUrl(row)
 *   website: string|null,          // gated URL, or null
 *   lat?: number, lng?: number,
 *   picks?: object[],              // lib/eventPairings rows + href
 *   sponsoredWebsite?: boolean,    // rel=sponsored when the link earns
 *   ticketLink?: boolean,          // mark the official-site hop for Crown outbound tracking
 *   location?: {                   // where lat/lng came from; default { trust: "verified" }
 *     trust: "provider" | "verified", // "provider" = a feed's own point (Ticketmaster ZIP centroids
 *                                     // can sit kilometres off), so the browser map asks Apple for
 *                                     // the venue's true point before pinning, searching parking
 *                                     // or routing; "verified" = editorially/owner checked, never moved
 *     street?: string, city?: string, state?: string, // address parts Apple matches the venue against
 *     segment?: string,            // provider segment (e.g. "Sports"), a matching hint only
 *   },
 *   nearbyQuery?: {                // the event's own facts, sent with the corrected point when the browser's
 *     name?: string, date?: string, time?: string, segment?: string, genre?: string, placeId?: string,
 *     endDate?: string, endTime?: string, // optional end for after-event timing
 *     city?: string,               // Apple check moves a "provider" point (app/components/EventNearbyReanchor.js)
 *   },
 *   stay?: {                       // EVENT PAGES ONLY (owner, 2026-12-04): the "Stay nearby" hotel box,
 *     surface: string,             // lib/stayNearby.js. surface = Stay22 campaign + PostHog surface,
 *     start?: string, end?: string, // event dates (YYYY-MM-DD) prefill the night,
 *     content?: string,            // the event id. Every event template passes it; guides/movies do not.
 *   },
 * }} props
 */
export default function EventWhere({ venue, address, drivingDestination, directionsHref, website, lat, lng, picks = [], sponsoredWebsite = false, approximate = false, ticketLink = false, location = { trust: "verified" }, nearbyQuery = {}, placeId = "", stay = null, skipPlaceCardCss = false }) {
  const hasPoint = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
  if (!venue && !address) return null;
  const host = website ? websiteHost(website) : "";
  const driveName = drivingDestination?.name || venue || address;
  const addressText = drivingDestination ? drivingDestination.name + ", " + drivingDestination.address : address;
  const pins = eventNearbyPlaces(picks, hasPoint);
  // The area hotel link (lib/stayNearby.js): null when no point and no written
  // place exist, and then no box at all rather than a link to nowhere.
  const stayInput = stay ? { ...stay, lat: hasPoint ? lat : null, lng: hasPoint ? lng : null, near: venue || address, address: [venue, address].filter(Boolean).join(", "), approximate } : null;
  const stayLink = stayInput ? stayNearbyLink(stayInput) : null;
  // Vrbo whole homes beside the hotels (owner 2026-12-16), only where a
  // verified market covers the venue (lib/stayNearby.vacationHomesLink).
  const homesSurface = stay ? homesSurfaceFor(stay.surface) : null;
  const homesLink = stayLink ? vacationHomesLink({ lat: stayInput.lat, lng: stayInput.lng, city: nearbyQuery.city || location.city, approximate, surface: homesSurface, content: stay.content, dates: stayLink.dates }) : null;
  const stayBox = stayLink ? { href: stayLink.href, venue: venue || address, nights: stayNightLabel(stayLink.dates), surface: stay.surface, contentId: stay.content || null, homes: homesLink, homesSurface } : null;
  return (
    <section id="event-location" data-event-section="Map & directions" tabIndex={-1} className="wfw" aria-label="Where it is and how to get there">
      <style dangerouslySetInnerHTML={styleHtml(CSS + (skipPlaceCardCss ? "" : `${WF_PLACE_CARD_CSS}`))} />
      <EventMapPlaces key={`${lat}:${lng}`}><div className="wfw-card">
        <div className="wfw-head">
          <div style={{ minWidth: 0, flex: "1 1 260px" }}>
            <p className="wfw-k">Where it is</p>
            <h2 className="wfw-name">{venue || address}</h2>
            {addressText && addressText !== venue ? (
              <p className="wfw-addr">{drivingDestination ? "Spectator directions · " : ""}{directionsHref
                ? <a href={directionsHref} target="_blank" rel="noopener nofollow" aria-label={"Open " + addressText + " in Apple Maps"}>{addressText}</a>
                : addressText}</p>
            ) : null}
            {approximate ? <p className="wfw-addr" data-location-precision="approximate">{APPROXIMATE_LOCATION_LINE}</p> : null}
          </div>
          {hasPoint || directionsHref || website ? (
            <div className="wfw-acts">
              {hasPoint ? (
                <EventRouteJump>→ Plan your drive{drivingDestination ? " to " + driveName : ""}</EventRouteJump>
              ) : directionsHref ? (
                <a className="wfw-btn wfw-dir" href={directionsHref} target="_blank" rel="noopener nofollow" aria-label={"Get directions to " + driveName}>{"→ Get directions"}</a>
              ) : null}
              {hasPoint && directionsHref ? (
                <a className="wfw-btn wfw-site" href={directionsHref} target="_blank" rel="noopener nofollow" aria-label={"Open in Apple Maps for " + driveName}>Open in Apple Maps <span aria-hidden="true">↗</span></a>
              ) : null}
              {website ? (
                <a className="wfw-btn wfw-site wfw-official" href={website} target="_blank" rel={(sponsoredWebsite || isFeverImpactLink(website) ? "sponsored " : "") + "nofollow noopener"} {...(ticketLink ? { "data-wf-ticket": "1" } : {})}>
                  <span>Official site <span aria-hidden="true">↗</span></span>{host ? <>{" "}<small>{host}</small></> : null}
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
        {hasPoint ? (
          <div className="wfw-map">
            <EventVenueMapLoader key={`${venue || address}:${lat}:${lng}:${drivingDestination?.lat || ""}:${drivingDestination?.lng || ""}`} venue={{ name: venue || address, lat, lng, locationTrust: location.trust, street: location.street, city: location.city, state: location.state, segment: location.segment, id: placeId || undefined, drivingDestination }} picks={pins} directionsHref={directionsHref} parkingEnabled={!approximate} />
          </div>
        ) : null}
        {hasPoint ? <div className="wfw-foot" aria-label="Map key"><span><b className="wfw-key-venue" aria-hidden="true">★</b> Event</span>{pins.length > 0 ? <>{" "}<span><b className="wfw-key-nearby" aria-hidden="true">●</b> Places</span></> : null}</div> : null}
        {/* v9.01 (owner, 2026-09-11): map results belong inside the map
            panel as the standard horizontal IconicPlaceCard rail. They remain
            unmistakably separate from the ticketed venue through the teal
            pin key, shared rail heading, and explicit accessible region label. The prior portrait-photo grid and its second standalone
            panel are gone. */}
        {pins.length > 0 ? (
          <section id="event-nearby" data-event-section="Nearby places" tabIndex={-1} className="wfw-nearcard" aria-label={"Other places near " + (venue || "the venue") + " — not the venue itself"}>
            <div className="wfw-near">
              <EventNearbyCards places={pins} />
            </div>
          </section>
        ) : null}
        {/* A "provider" point can be a ZIP centroid. When the map's Apple check
            moves it by more than 300 m, this re-ranks the picks above, the stays
            below and the map pins from the corrected point. Verified points
            (curated rows, staples, place pages) never mount it. */}
        {location.trust === "provider" && hasPoint ? <EventNearbyReanchor venue={{ name: venue || address, lat, lng }} city={nearbyQuery.city || location.city} name={nearbyQuery.name} date={nearbyQuery.date} time={nearbyQuery.time} endDate={nearbyQuery.endDate} endTime={nearbyQuery.endTime} segment={nearbyQuery.segment || location.segment} genre={nearbyQuery.genre} placeId={nearbyQuery.placeId} hasNearby={pins.length > 0} /> : null}
        <ScheduledEventStay input={stayLink && stayInput.eligibleDates?.length ? stayInput : null}>
          {/* ONE stay section (owner 2026-12-24, docs/event-detail-page-standard.md):
              the hotel cards render INSIDE the stay box, never as a second
              block beside it. No point means no cards, just the box. */}
          {stayLink && hasPoint ? (
            <Suspense fallback={<StayNearbyBox {...stayBox} sectionId="event-stays" sectionName="Nearby stays" />}>
              <EventStays lat={lat} lng={lng} venue={venue} stayDates={stayLink.dates || null} skipPlaceCardCss box={stayBox} />
            </Suspense>
          ) : stayLink ? <StayNearbyBox {...stayBox} sectionId="event-stays" sectionName="Nearby stays" />
            : hasPoint ? <Suspense fallback={null}><EventStays lat={lat} lng={lng} venue={venue} stayDates={null} skipPlaceCardCss /></Suspense> : null}
        </ScheduledEventStay>
        {/* Flying in? (owner 2026-12-16): event pages only (they pass `stay`),
            the nearest airports to the venue point, car rental and rides. */}
        {stay && hasPoint && !approximate ? <AirportRides airports={nearestAirports(lat, lng)} surface="event_page_airports" title="Flying in for this?" sub="Rent a car or book your ride from the nearest airports before you fly." showAll /> : null}
      </div></EventMapPlaces>
    </section>
  );
}
