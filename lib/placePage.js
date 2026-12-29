// lib/placePage.js — SERVER-ONLY JSX renderers for the durable /places/[id] pages
// and the /places directory. The data + metadata (allowlist gate, details merge,
// content-gated indexability) live in the JSX-free lib/placeData.js so they stay
// unit-testable; this file is presentation only.
//
// A place page is Wayfind's crawlable home for a single place (name, category,
// rating, address, hours, an honest description, map + "Open in Wayfind" deep link);
// the full interactive sheet is one tap away in the app.
import { styleHtml } from "./styleHtml.js";
import { notFound } from "next/navigation";
import { SITE_URL } from "./site";
import { pageShareUrl } from "./pageShareUrl";
import { placePath } from "./placePaths.js";
import ShareButton from "../app/components/ShareButton";
import ReturnToWayfind from "../app/components/ReturnToWayfind";
import PlacePageTake from "../app/components/PlacePageTake";
import { loadPlace, placePagePartner, placeCity, isIndexable } from "./placeData";
import { badgeEligible } from "./topRatedBadge";
import { topRatedLine } from "./topRatedLine.js";
import { listEligiblePlaces } from "./placeIndex";
import { featuredInFor } from "./placeFeaturedIn";
import PlacePageBookLink from "../app/components/PlacePageBookLink";
import PlaceParkingMap from "../app/components/PlaceParkingMap.js";
import { placeLocalBusinessLd } from "./placeSchema";
import PlaceDetailPhotoHeader from "../app/components/PlaceDetailPhotoHeader.js";
import PlaceDealOffer from "../app/components/PlaceDealOffer.js";
import { placeDealFor, PLACE_PAGE_DEAL_SURFACE } from "./placeDeal.js";
import StayNearbyBox from "../app/components/StayNearbyBox.js";
import { placeStayOptions, PLACE_STAY_SURFACE, PLACE_STAY_HOMES_SURFACE } from "./placeStay.js";
import { displayHourLines, guideChromeLabel, phoneHref, safeWebsite, websiteHost } from "./placePageFacts.js";
import { placeSourcingProvenance, placeUsefulnessSummary, placeGuideLinks } from "./placeUsefulness.js";
import PlaceNearbyTickets from "../app/components/PlaceNearbyTickets.js";
import { placeNearbyTicketsFor, placeNearbyToursFor } from "./placeNearbyCatalog.js";
import PlaceNearbyTours from "../app/components/PlaceNearbyTours.js";
import { jannusLiveUpcomingShows } from "./floridaPulse20261223.js";

// Re-export the data/metadata so the route files import everything from here.
export { placePageMetadata, placesIndexMetadata, loadPlace } from "./placeData";

const S = {
  wrap: { maxWidth: 720, margin: "0 auto", padding: "28px 18px 64px", color: "#F1F5F9", fontFamily: "system-ui, -apple-system, sans-serif" },
  crumb: { fontSize: 12.5, color: "#94A3B8", marginBottom: 14 },
  crumbLink: { color: "#94A3B8", textDecoration: "none" },
  h1: { fontSize: 27, fontWeight: 800, lineHeight: 1.15, letterSpacing: "-0.5px", margin: "0 0 6px" },
  meta: { fontSize: 13.5, color: "#CBD5E1", margin: "0 0 4px", display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" },
  addr: { fontSize: 13, color: "#94A3B8", textDecoration: "none", display: "inline-block", margin: "2px 0 16px" },
  desc: { fontSize: 15, color: "#E2E8F0", lineHeight: 1.6, margin: "0 0 18px" },
  actions: { display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", margin: "4px 0 0" },
  cta: { display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: 44, padding: "0 20px", borderRadius: 999, background: "#F97316", color: "#0D1117", fontWeight: 800, fontSize: 14.5, textDecoration: "none", whiteSpace: "nowrap" },
  topRated: { margin: "0 0 10px", fontSize: 14, fontWeight: 800, color: "#F1F5F9" },
  cta2: { display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: 44, padding: "0 18px", borderRadius: 999, background: "#161B22", border: "1px solid #26303B", color: "#F1F5F9", fontWeight: 700, fontSize: 14, textDecoration: "none", whiteSpace: "nowrap" },
  hh: { fontSize: 13, fontWeight: 800, color: "#94A3B8", textTransform: "uppercase", letterSpacing: "0.5px", margin: "26px 0 8px" },
  hrow: { fontSize: 13.5, color: "#CBD5E1", lineHeight: 1.9 },
  guideNote: { background: "#161B22", border: "1px solid #26303B", borderRadius: 12, padding: "14px 16px", margin: "4px 0 18px" },
  guideKicker: { display: "block", fontSize: 11.5, fontWeight: 800, color: "#F97316", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 6 },
  guideText: { fontSize: 14, color: "#E2E8F0", lineHeight: 1.6, margin: "0 0 8px" },
  guideLink: { fontSize: 13, fontWeight: 700, color: "#F97316", textDecoration: "none" },
  guideAlso: { fontSize: 13, color: "#94A3B8", lineHeight: 1.6, margin: "8px 0 0" },
  featRow: { fontSize: 13.5, color: "#CBD5E1", lineHeight: 1.9, margin: "0 0 6px" },
  featNearby: { fontSize: 13.5, color: "#CBD5E1", lineHeight: 1.7, display: "flex", justifyContent: "space-between", gap: 10, padding: "6px 0", borderBottom: "1px solid #1c232c" },
  featCat: { fontSize: 12, color: "#8B949E", flexShrink: 0 },
  ownerDoor: { fontSize: 13.5, color: "#CBD5E1", lineHeight: 1.6, margin: "28px 0 0", padding: "12px 14px", background: "#161B22", border: "1px solid #26303B", borderRadius: 12 },
  usefulBox: { background: "#161B22", border: "1px solid #26303B", borderRadius: 12, padding: "14px 16px", margin: "20px 0 4px", minWidth: 0 },
  usefulTitle: { fontSize: 13, fontWeight: 800, color: "#F8FAFC", textTransform: "uppercase", letterSpacing: "0.5px", margin: "0 0 10px" },
  usefulList: { margin: 0, padding: 0, display: "grid", gap: 8 },
  usefulRow: { margin: 0, paddingTop: 8, borderTop: "1px solid #1E2733", minWidth: 0 },
  usefulTerm: { fontSize: 11.5, fontWeight: 800, color: "#94A3B8", textTransform: "uppercase", letterSpacing: "0.4px", margin: "0 0 2px" },
  usefulVal: { margin: 0, fontSize: 13.5, color: "#E2E8F0", lineHeight: 1.55, overflowWrap: "anywhere" },
  usefulProv: { margin: "12px 0 0", paddingTop: 10, borderTop: "1px solid #26303B", fontSize: 12, color: "#94A3B8", lineHeight: 1.5 },
  provNote: { margin: "18px 0 0", fontSize: 12, color: "#94A3B8", lineHeight: 1.5 },
  disc: { fontSize: 11.5, color: "#6E7681", marginTop: 32, lineHeight: 1.5, borderTop: "1px solid #26303B", paddingTop: 16 },
};

function jsonLd(obj) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(obj) }} />;
}

export async function PlacePage({ id }) {
  const p = await loadPlace(id);
  if (!p || !p.name) notFound(); // allowlist gate -> real 404 (no Google call was made)

  // Permanently closed: an honest closed page, never a trip invitation.
  // No booking, directions, hours, or LocalBusiness schema — the business
  // no longer exists (2026-11-19 audit: 10 of 12 CLOSED_PERMANENTLY rows
  // rendered as normal open places).
  if (p.businessStatus === "CLOSED_PERMANENTLY") {
    const city = placeCity(p);
    const closedProvenance = placeSourcingProvenance(p);
    return (
      <div style={S.wrap}>
        <nav style={S.crumb}><ReturnToWayfind style={S.crumbLink} /> › <a href="/places" style={S.crumbLink}>Places</a> › {p.name}</nav>
        <h1 style={{ ...S.h1, marginTop: 14 }}>{p.name}</h1>
        <p style={{ fontSize: 15, color: "#EF4444", fontWeight: 700, margin: "0 0 10px" }}>Permanently closed</p>
        {p.closureNotice ? <p style={S.desc}>{p.closureNotice}</p> : <p style={S.desc}>
          {p.name}{city ? ` in ${city}` : ""} has permanently closed, so we&apos;ve removed its hours,
          directions and booking links. It stays in our records only so old links don&apos;t break.
        </p>}
        <a href="/places" style={S.cta}>Browse open places →</a>
        <p style={S.disc} data-place-provenance={closedProvenance.kind}>
          {closedProvenance.label}
        </p>
      </div>
    );
  }

  const shareUrl = SITE_URL + placePath(id);
  const mapHref = p.mapsUri || (p.lat != null ? `https://www.google.com/maps/search/?api=1&query=${p.lat}%2C${p.lng}` : null);
  const openHref = "/?place=" + encodeURIComponent(id);
  const saveHref = "/?place=" + encodeURIComponent(id) + "&action=save";
  const partner = placePagePartner(p);
  // A temporarily closed place keeps its page (it may reopen) but sells
  // nothing and invites no trip until it does.
  // Only a real closure gets a red label. Any other non-OPERATIONAL value
  // (an inventory curation mark such as EXCLUDED, or FUTURE_OPENING) used to
  // fall through to "Permanently closed" on an open, bookable place.
  const closedLabel = p.businessStatus === "CLOSED_TEMPORARILY" ? "Temporarily closed" : null;
  const bookable = p.businessStatus !== "CLOSED_TEMPORARILY" && !!(partner && partner.provider && partner.offerId);
  // The business's own verified deal (Clipp certificate or venue offer), by
  // Place ID only — same resolver as the card's Deal pill. A temporarily
  // closed place sells nothing, same rule as the Book button above.
  const deal = p.businessStatus === "CLOSED_TEMPORARILY" ? null : placeDealFor(id, { surface: PLACE_PAGE_DEAL_SURFACE, contentId: id });
  // When the guide blurb IS the page's only description (mergePlacePage had
  // nothing else), don't print it twice — once plain, once in the attributed
  // guide box below. A page that also has its own Google/Atlas description
  // still gets the guide box (its own text, a real internal link back).
  const usingGuideDescription = !!(p.guide && p.guide.blurb && p.description === p.guide.blurb);
  // "On Wayfind" — real, verified internal connections built ONLY from facts
  // Wayfind already holds (lib/placeFeaturedIn.js): a creator's video, a
  // culture-hub mention, a city hub link, and up to six other durably
  // eligible places nearby. null when none of it applies to this place, so
  // no empty heading ever renders. City is computed here (not inside
  // placeFeaturedIn.js) so that module stays importable by plain `node` —
  // see its own header for why.
  // The same ladder as the <title> and the PostalAddress (lib/placeCity.js).
  const placeCityName = placeCity(p);
  const featured = featuredInFor(p, { city: placeCityName });
  // Hotels and Vrbo homes near a Florida attraction, beach or park (owner
  // 2026-12-22: the stay picks "in more places"); null for hotels, food,
  // nightlife, closed or out-of-state places (lib/placeStay.js).
  const stay = placeStayOptions(p, { id, city: placeCityName });
  // Curated "next page of the trip" links ride on featuredInFor as `trip` (built in
  // lib/placeFeaturedIn.js from lib/tripCrossLinks.js, keyed by the canonical
  // /places/<slug> path). Merit only: no ranking input. Empty list renders nothing,
  // so no empty heading. The "On Wayfind" block below shows only when one of its own
  // four parts is real, so a trip-only place does not get an empty heading there.
  const tripLinks = (featured && featured.trip) || [];
  const hasOnWayfind = !!featured && (
    (featured.creators && featured.creators.length > 0) || (featured.culture && featured.culture.length > 0) ||
    !!featured.city || (featured.nearby && featured.nearby.length > 0)
  );
  // "Things to book near here" (owner 2026-12-22): ticketed events near this
  // place in the next two weeks, from the hub's shared hourly event list.
  const nearbyTickets = await placeNearbyTicketsFor(p, placeCityName);
  // "Tours near here" (benchmark finding 2026-12-24): year round Viator tours
  // near a trip spot, so a busy market's event shelf never hides every tour.
  // Same shared source as the shelf above; a tour already on it is skipped.
  const nearbyTours = await placeNearbyToursFor(p, placeCityName, nearbyTickets.map((t) => t && t.name));
  const jannusShows = jannusLiveUpcomingShows({ id });
  const hourLines = displayHourLines(p.hours);
  const site = safeWebsite(p.website);
  const usefulness = placeUsefulnessSummary(p, { featured });
  const provenance = usefulness.provenance || placeSourcingProvenance(p);
  const ld = placeLocalBusinessLd(p, shareUrl);
  const crumb = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
    { "@type": "ListItem", position: 2, name: "Places", item: `${SITE_URL}/places` },
    { "@type": "ListItem", position: 3, name: p.name, item: shareUrl },
  ] };

  return (
    <div style={S.wrap}>
      {jsonLd(ld)}
      {jsonLd(crumb)}
      <nav style={S.crumb}><ReturnToWayfind style={S.crumbLink} /> › <a href="/places" style={S.crumbLink}>Places</a> › {p.name}</nav>
      <PlaceDetailPhotoHeader placeId={id} name={p.name} photos={p.photos} titleStyle={{ ...S.h1, marginTop: 14 }} />
      <div style={S.meta}>
        {p.category && <span style={{ fontWeight: 700, color: "#F97316" }}>{p.category}</span>}
        {p.category && (p.rating != null || p.priceSummary || p.price || closedLabel) ? " " : null}
        {p.rating != null && <span><span style={{ color: "#F59E0B" }}>★</span> {p.rating}{p.reviews ? <span style={{ color: "#8B949E" }}> ({p.reviews.toLocaleString()})</span> : null}</span>}
        {p.rating != null && (p.priceSummary || p.price || closedLabel) ? " " : null}
        {(p.priceSummary || p.price) && <span style={{ color: "#CBD5E1", fontWeight: 700 }}>{p.priceSummary || p.price}</span>}
        {(p.priceSummary || p.price) && closedLabel ? " " : null}
        {closedLabel && <span style={{ color: "#EF4444", fontWeight: 700 }}>{closedLabel}</span>}
      </div>
      {p.address && (mapHref ? <a href={mapHref} target="_blank" rel="noopener" style={S.addr}>{p.address} ↗</a> : <div style={{ ...S.addr, textDecoration: "none" }}>{p.address}</div>)}
      {p.businessStatus === "CLOSED_TEMPORARILY" && (
        <p style={{ background: "#2A1518", border: "1px solid #7F1D2D", borderRadius: 12, padding: "12px 14px", fontSize: 14, color: "#FCA5A5", lineHeight: 1.6, margin: "0 0 18px" }}>
          {p.closureNoticeUrl ? <>Florida State Parks reported a flood closure. Checked Dec 11, 2026. <a style={{ color: "inherit" }} href={p.closureNoticeUrl} target="_blank" rel="noopener noreferrer">Check the park alert before you go</a>.</> :
            <>This place is temporarily closed. We&apos;ve paused its booking links until it reopens. Check back soon.</>}
        </p>
      )}
      {p.description && !usingGuideDescription && <p style={S.desc}>{p.description}</p>}
      {p.guide && (
        <div style={S.guideNote}>
          <span style={S.guideKicker}>From the Wayfind guide</span>
          {p.guide.blurb && <p style={S.guideText}>{p.guide.blurb}</p>}
          <a href={placeGuideLinks(p.guide).primary.href} style={S.guideLink}>
            Read {guideChromeLabel(p.guide.title, p.guide.slug)} →
          </a>
          {placeGuideLinks(p.guide).also.length > 0 && (
            <p style={S.guideAlso}>
              Also featured in{" "}
              {placeGuideLinks(p.guide).also.map((g, i) => (
                <span key={g.slug}>
                  {i > 0 ? ", " : ""}
                  <a href={g.href} style={S.guideLink}>{guideChromeLabel(g.title, g.slug)}</a>
                </span>
              ))}
            </p>
          )}
        </div>
      )}
      {deal ? <PlaceDealOffer deal={deal} /> : null}
      {/* Owner 2026-11-25: a short Top rated line beside the booking button,
          merit only (lib/topRatedLine.js, the badge's own 9.0 bar, no number). */}
      {bookable && topRatedLine(p) ? (
        <p style={S.topRated} data-top-rated-line=""><span aria-hidden="true" style={{ color: "#F59E0B" }}>★</span> {topRatedLine(p)}</p>
      ) : null}
      <div data-place-actions="" style={S.actions}>
        {bookable ? (
          <PlacePageBookLink
            provider={partner.provider}
            offerId={partner.offerId}
            contentId={id}
            merchant={partner.merchant}
            product={partner.product}
            style={S.cta}
          />
        ) : null}
        <a href={openHref} style={bookable || deal ? S.cta2 : S.cta}>Open in Wayfind →</a>
        {mapHref && <a data-place-directions="" href={mapHref} target="_blank" rel="noopener" style={S.cta2}>Directions ↗</a>}
        {p.businessStatus !== "CLOSED_TEMPORARILY" && (
          <a data-place-save="" href={saveHref} style={S.cta2}>Save to trip</a>
        )}
        {!bookable && site && p.businessStatus !== "CLOSED_TEMPORARILY" && (
          <a data-place-website="" href={site} target="_blank" rel="noopener" style={S.cta2}>Official site ↗</a>
        )}
        <span style={{ display: "inline-flex", alignItems: "center" }}>
          <ShareButton url={shareUrl} title={p.name + " on Wayfind"}
            text={p.name + (placeCityName ? " in " + placeCityName : "") + ". Found on Wayfind."}
            label="Share" tone="dark" event="page_share" meta={{ surface: "place_page", place_id: id, placement: "actions" }}
            invite={{
              name: p.name,
              city: placeCityName || "",
              placeId: id,
              category: p.category || "",
              geo: p.lat != null && p.lng != null ? `${p.lat},${p.lng}` : "",
              surface: "place_detail",
              label: "Ask someone",
            }} />
        </span>
      </div>
      {bookable || (deal && deal.commerce) ? (
        <p style={{ fontSize: 11.5, color: "#94A3B8", margin: "10px 0 0" }}>
          We may earn a commission when you book through partner links. It never changes our rankings.
        </p>
      ) : null}
      {usefulness.items.length > 0 ? (
        <section aria-label="Know before you go" data-place-usefulness="" style={S.usefulBox}>
          <h2 style={S.usefulTitle}>Know before you go</h2>
          <dl style={S.usefulList}>
            {usefulness.items.map((item, idx) => (
              <div key={item.key} data-usefulness-item={item.key} style={idx === 0 ? { margin: 0, minWidth: 0 } : S.usefulRow}>
                <dt style={S.usefulTerm}>{item.label}</dt>
                <dd style={S.usefulVal}>
                  {item.links && item.links.length > 0 ? (
                    item.links.map((l, i) => (
                      <span key={l.href || l.label}>
                        {i > 0 ? ", " : ""}
                        {l.href ? <a href={l.href} style={S.guideLink}>{l.label}</a> : l.label}
                      </span>
                    ))
                  ) : item.text}
                </dd>
              </div>
            ))}
          </dl>
          <p style={S.usefulProv} data-place-provenance={provenance.kind}>
            {provenance.shortLabel}
          </p>
        </section>
      ) : (
        <p style={S.provNote} data-place-provenance={provenance.kind}>
          {provenance.shortLabel}
        </p>
      )}
      <PlaceParkingMap place={p} />
      {jannusShows.length > 0 && (
        <section data-jannus-upcoming-shows="">
          <div style={S.hh}>Upcoming shows</div>
          <ul style={{ margin: "0 0 18px", padding: 0, listStyle: "none" }}>
            {jannusShows.map((show) => (
              <li key={show.href} style={S.featNearby}>
                <a href={show.href} style={{ color: "#F1F5F9", textDecoration: "none" }}>{show.name}</a>
                <span style={S.featCat}>{show.date} · {show.time}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <PlaceNearbyTickets picks={nearbyTickets} name={p.name} city={placeCityName || ""} />
      <PlaceNearbyTours picks={nearbyTours} name={p.name} city={placeCityName || ""} />
      <PlacePageTake id={id} name={p.name} knownFor={p.knownFor} description={p.description}
        address={p.address} titleStyle={S.hh} textStyle={S.guideText} />
      {p.standout && (
        <>
          <div style={S.hh}>What makes it unique</div>
          <p style={S.guideText}>{p.standout}</p>
        </>
      )}
      {p.vibeCheck && (
        <>
          <div style={S.hh}>The vibe</div>
          <p style={S.guideText}>{p.vibeCheck}</p>
        </>
      )}
      {(p.foodMove || p.drinkMove) && (
        <>
          <div style={S.hh}>What to order</div>
          {p.foodMove && <p style={S.guideText}><strong>Food:</strong> {p.foodMove}</p>}
          {p.drinkMove && <p style={S.guideText}><strong>Drink:</strong> {p.drinkMove}</p>}
        </>
      )}
      {p.seasonalClosure && (
        <p style={{ background: "#2A1518", border: "1px solid #7F1D2D", borderRadius: 12, padding: "12px 14px", fontSize: 14, color: "#FCA5A5", lineHeight: 1.6, margin: "18px 0 0" }}>{p.seasonalClosure}</p>
      )}
      {p.bestTime && (
        <>
          <div style={S.hh}>When to go</div>
          <p style={S.guideText}>{p.bestTime}</p>
        </>
      )}
      {(p.admission || p.isFree === true || p.priceBand || p.duration) && (
        <>
          <div style={S.hh}>Practical details</div>
          {(p.admission || p.isFree === true || p.priceBand) && (
            <p style={S.guideText}>
              <strong>Typical budget:</strong>{" "}
              {String(p.admission || (p.isFree === true ? "Free entry" : p.priceBand)).replace(/\s*[-\u2013\u2014]\s*/g, " to ")}
            </p>
          )}
          {p.duration && (
            <p style={S.guideText}>
              <strong>Typical visit:</strong>{" "}
              {String(p.duration).replace(/\s*[-\u2013\u2014]\s*/g, " to ")}
            </p>
          )}
        </>
      )}
      {p.localTip && (
        <>
          <div style={S.hh}>Local tip</div>
          <p style={S.guideText}>{p.localTip}</p>
        </>
      )}
      {p.bestFor && (
        <>
          <div style={S.hh}>Who it&apos;s for</div>
          <p style={S.guideText}>{p.bestFor}</p>
        </>
      )}
      {p.watchOut && (
        <>
          <div style={S.hh}>Good to know</div>
          <p style={S.guideText}>{p.watchOut}</p>
        </>
      )}
      {hourLines.length > 0 && (
        <>
          <div style={S.hh}>Hours</div>
          {hourLines.map((h, i) => (<div key={i} style={S.hrow}>{h}</div>))}
        </>
      )}
      {(p.phone || site) && (
        <>
          <div style={S.hh}>Contact</div>
          {p.phone && phoneHref(p.phone) ? <div style={S.hrow}><a href={phoneHref(p.phone)} style={S.guideLink}>{p.phone}</a></div> : null}
          {site ? <div style={S.hrow}><a href={site} target="_blank" rel="noopener" style={S.guideLink}>{websiteHost(p.website)}</a></div> : null}
        </>
      )}
      {hasOnWayfind && (
        <>
          <div style={S.hh}>On Wayfind</div>
          {featured.creators.length > 0 && (
            <p style={S.featRow}>
              Featured by{" "}
              {featured.creators.map((c, i) => (
                <span key={c.handle}>
                  {i > 0 ? ", " : ""}
                  <a href={"/creators/" + encodeURIComponent(c.handle)} style={S.guideLink}>@{c.handle}</a>
                </span>
              ))}
            </p>
          )}
          {featured.culture.length > 0 && (
            <p style={S.featRow}>
              In the local edit for{" "}
              {featured.culture.map((c, i) => (
                <span key={c.metro}>
                  {i > 0 ? ", " : ""}
                  <a href={"/culture/" + encodeURIComponent(c.metro)} style={S.guideLink}>{c.title}</a>
                </span>
              ))}
            </p>
          )}
          {featured.city && featured.city.landing && (
            <p style={S.featRow}><a href={featured.city.landing.href} style={S.guideLink}>{featured.city.landing.label} ›</a></p>
          )}
          {featured.city && featured.city.florida && (
            <p style={S.featRow}><a href={featured.city.florida.href} style={S.guideLink}>{featured.city.florida.label} ›</a></p>
          )}
          {featured.nearby.length > 0 && (
            <>
              <p style={S.featRow}>Nearby on Wayfind</p>
              {featured.nearby.map((n) => (
                <a key={n.id} href={placePath(n.id)} style={{ ...S.featNearby, textDecoration: "none", color: "#F1F5F9" }}>
                  <span>{n.name}</span>{" "}
                  <span style={S.featCat}>{n.category ? `${n.category} ›` : "›"}</span>
                </a>
              ))}
            </>
          )}
        </>
      )}
      {stay ? <StayNearbyBox href={stay.hotels.href} venue={p.name} surface={PLACE_STAY_SURFACE} contentId={id} homes={stay.homes} homesSurface={PLACE_STAY_HOMES_SURFACE} kicker="Make it a trip" title={`Where to stay near ${p.name}`} /> : null}
      {tripLinks.length > 0 && (
        <section aria-label="Plan the rest of the trip" data-trip-cross-links="">
          <div style={S.hh}>Plan the rest of the trip</div>
          {tripLinks.map((l) => (
            <p key={l.to} style={S.featRow}>
              <a href={l.to} style={{ ...S.guideLink, display: "flex", alignItems: "center", minHeight: 44 }}>{l.anchor} ›</a>
              <span style={{ display: "block", fontSize: 12.5, color: "#8B949E", lineHeight: 1.5 }}>{l.reason}</span>
            </p>
          ))}
        </section>
      )}
      {/* Owner door to the free "Top rated on Wayfind" badge (lib/topRatedBadge.js).
          Merit only: shown when the base Wayfind Score clears the bar AND this
          page indexes, the same test app/badge/[id] uses before handing out code. */}
      {badgeEligible({ indexable: isIndexable(p), rating: p.rating, reviews: p.reviews }) && (
        <aside style={S.ownerDoor} aria-label="Wayfind Top Rated venue badge" data-owner-badge-door="">
          <p style={{ margin: "0 0 4px", fontWeight: 750, color: "#F8FAFC" }}>Own or manage {p.name}?</p>
          <p style={{ margin: "0 0 6px", fontSize: 13, color: "#94A3B8", lineHeight: 1.55 }}>
            This spot qualifies on verified review merit for a free, zero JavaScript Wayfind Top Rated website badge.
          </p>
          <a
            href={"/badge/" + encodeURIComponent(id)}
            style={{ ...S.guideLink, display: "inline-flex", alignItems: "center", minHeight: 44 }}
            rel="nofollow"
          >
            Get your free Wayfind Top Rated badge →
          </a>
        </aside>
      )}
      <p style={S.disc}>
        {provenance.label}
      </p>
    </div>
  );
}

const PLACES_INDEX_CSS = ".wf-pidx-nav{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 22px}.wf-pidx-nav a{display:inline-flex;align-items:center;gap:5px;padding:6px 11px;border-radius:999px;background:#161B22;border:1px solid #26303B;color:#E2E8F0;font-size:12.5px;font-weight:600;text-decoration:none}.wf-pidx-nav span{color:#8B949E;font-weight:500}.wf-pidx-sec{margin:0 0 26px;scroll-margin-top:18px}.wf-pidx-h2{font-size:16px;font-weight:800;color:#F8FAFC;margin:0 0 6px;display:flex;align-items:baseline;justify-content:space-between;gap:8px;padding-bottom:6px;border-bottom:1px solid #26303B}.wf-pidx-h2 span{font-size:12px;font-weight:600;color:#8B949E}.wf-pidx a{display:flex;justify-content:space-between;gap:12px;padding:11px 2px;border-bottom:1px solid #1c232c;text-decoration:none;color:#F1F5F9}.wf-pidx b{font-size:14.5px;font-weight:600}.wf-pidx i{font-style:normal;font-size:12.5px;color:#8B949E;flex-shrink:0}";

const CITY_CANON = {
  "st pete beach": "St. Pete Beach",
  "st petersburg": "St. Petersburg",
  "st augustine": "St. Augustine",
  "st armands": "Sarasota",
  "st cloud": "St. Cloud",
};

function directoryCityLabel(raw) {
  const s = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  if (!s) return "More Florida";
  const mapped = CITY_CANON[s.toLowerCase()];
  return mapped || s;
}

function directoryCityAnchor(city) {
  const slug = String(city || "more-florida")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return "city-" + (slug || "florida");
}

function groupDirectoryPlaces(places) {
  const map = new Map();
  for (const item of Array.isArray(places) ? places : []) {
    if (!item || !item.place_id || !item.name) continue;
    const city = directoryCityLabel(item.city);
    let bucket = map.get(city);
    if (!bucket) {
      bucket = [];
      map.set(city, bucket);
    }
    bucket.push(item);
  }
  return Array.from(map.entries())
    .map(([city, items]) => ({
      city,
      anchor: directoryCityAnchor(city),
      items: items.sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => {
      if (a.city === "More Florida" && b.city !== "More Florida") return 1;
      if (b.city === "More Florida" && a.city !== "More Florida") return -1;
      if (b.items.length !== a.items.length) return b.items.length - a.items.length;
      return a.city.localeCompare(b.city);
    });
}

export async function PlacesIndexPage() {
  // Only DURABLY ELIGIBLE places (see lib/placeEligibility.js) grouped by
  // Florida city with jump anchors instead of an ungrouped flat list.
  const places = await listEligiblePlaces(5000);
  const groups = groupDirectoryPlaces(places);
  const namedCityCount = groups.filter((g) => g.city !== "More Florida").length;
  return (
    <div style={S.wrap}>
      <nav style={S.crumb}><a href="/" style={S.crumbLink}>Wayfind</a> › Places</nav>
      <h1 style={S.h1}>Places on Wayfind</h1>
      <p style={S.desc}>
        Real Florida places, ranked on real reviews. Not ads. Open any one for hours, directions, and nearby pairings.
        {places.length > 0 && namedCityCount > 0 ? ` ${places.length.toLocaleString()} places across ${namedCityCount} cities.` : ""}
      </p>
      <div style={{ margin: "0 0 16px" }}>
        <ShareButton url={pageShareUrl("/places")} title="Places on Wayfind"
          text="Real places, ranked on real reviews, not ads. On Wayfind."
          label="Share" tone="dark" event="page_share" meta={{ surface: "places_index", placement: "header" }} />
      </div>
      {places.length === 0 ? (
        <p style={{ fontSize: 14, color: "#8B949E" }}>The place directory fills as people search. Check back soon.</p>
      ) : (
        <div>
          <style dangerouslySetInnerHTML={styleHtml(PLACES_INDEX_CSS)} />
          {groups.length > 1 && (
            <nav aria-label="Jump to city" className="wf-pidx-nav">
              {groups.map((g) => (
                <a key={g.anchor} href={"#" + g.anchor}>
                  {g.city} <span>({g.items.length})</span>
                </a>
              ))}
            </nav>
          )}
          {groups.map((g) => (
            <section key={g.anchor} id={g.anchor} className="wf-pidx-sec">
              <h2 className="wf-pidx-h2">
                {g.city} <span>{g.items.length} {g.items.length === 1 ? "place" : "places"}</span>
              </h2>
              <div className="wf-pidx">
                {g.items.map((x) => (
                  <a key={x.place_id} href={placePath(x.place_id)}>
                    <b>{x.name}</b>{" "}
                    <i>{x.category ? `${x.category} ›` : "›"}</i>
                  </a>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
      <p style={S.disc}>Wayfind is an independent guide, not affiliated with the places listed.</p>
    </div>
  );
}
