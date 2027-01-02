// lib/placeData.js — SERVER-ONLY, JSX-FREE data + metadata layer for durable place
// pages. Split from the JSX renderer (lib/placePage.js) so this logic — the
// allowlist gate, the details merge, and the content-gated indexability — is unit
// testable without a React runtime.
import { hasFloodClosure } from "./businessStatus.js";
import { cache } from "react";
import { SITE_URL } from "./site";
import { placeIdForSegment, placePath } from "./placePaths.js";
import { socialMeta } from "./socialMeta";
import { getSkeleton, getVerifiedEditorial } from "./placeIndex";
import { getPlaceDetails, peekPlaceDetails } from "./placeDetails";
import { getInventoryIdentity } from "./inventoryIdentity";
import { atlasEditorialName, atlasPlaceFor, mergePlacePage, preferInventorySkeleton, shouldCallGooglePlaceDetails } from "./atlasPlaceAllowlist";
import { ownedGalleryUrls } from "./placePhoto.js";
import { hauntIdsForPlace } from "./halloweenHauntPhotos.js";
import { loadPlaceDetailPhotos } from "./placeDetailGallery.js";
import { guidePlaceFor } from "./guidePlaceIndex";
import { confirmedClosure, isNotPublicPlace } from "./notPublicPlaces";
import { isNeverBookable } from "./affiliates";
// A park that is shut today sells nothing (lib/parkNotices.js).
import { sellablePartnerPick as placePartnerPick } from "./parkNotices";
import { venueOfferFor } from "./venueOffers";
import { TP_PROGRAMS } from "./travelpayouts";
import { cityOf, placeCity, placeCityLabel, placePageTitle } from "./placeCity.js";
import { displayHourLines } from "./placePageFacts.js";
import { isRepresentativePlacePhotoUrl } from "./imageHostPolicy.js";

// Allowlist-gate + details merge, deduped per request (generateMetadata + the page
// both call it). Returns the merged place, or null when the id isn't indexed,
// has no publish-ready Atlas card, AND no GUIDES pick names it. getSkeleton()
// still runs first. Atlas-card ids never call getPlaceDetails (no Google).
// Identity prefers a wf_inventory row we already hold (name / lat / lng /
// signals) over Places. Indexed ids peek the pd1| cache and only spend Places
// when that cache is cold AND there is no Atlas copy to prefer.
// guide is the third allowlist (lib/guidePlaceIndex.js): a curated GUIDES pick
// with a real placeId, checked purely in-memory — no fetch, no Google spend,
// and it never widens shouldCallGooglePlaceDetails's gate below.
export const loadPlace = cache((id) => loadPlaceInner(id, true));

// The SAME gate + merge with Google Places Details never called (cache peek
// only). For callers that only need to know whether /places/{id} exists and
// indexes (the /p share route's canonical) — a share unfurl must never spend
// Places. A cold-cache page may read as not-yet-eligible here; the caller then
// keeps its own canonical, which is the safe direction.
export const loadPlaceNoSpend = cache((id) => loadPlaceInner(id, false));

// Only an editor-published Atlas card or a guide pick pinned to this place
// can recover a share name after the provider identity expires.
export function editorialSharePlaceName(id) {
  if (isNotPublicPlace(id)) return null;
  return atlasEditorialName(id) || guidePlaceFor(id)?.placeName || null;
}

// The durable, INDEXABLE /places/{id} URL for this id, or null. Never throws
// and never spends Places — a lookup failure returns null.
export async function durablePlaceUrl(id) {
  try {
    const p = await loadPlaceNoSpend(id);
    return isIndexable(p) ? SITE_URL + placePath(String(id)) : null;
  } catch (e) {
    return null;
  }
}

async function loadPlaceInner(id, spend) {
  if (!id) return null;
  const closed = confirmedClosure(id);
  if (closed) {
    return {
      id, name: closed.name, address: closed.address, businessStatus: "CLOSED_PERMANENTLY",
      closureNotice: `The ${closed.name} location at ${closed.address} has permanently closed.`,
      sourcingKind: "editorial_sourced", sourcingLabel: closed.reason, durableEligible: false,
    };
  }
  const atlas = atlasPlaceFor(id);
  const guide = guidePlaceFor(id);
  const indexed = await getSkeleton(id);
  // Verified wf_editorial_servable row (NO Google) — Wayfind's own strongest
  // voice, both for durableEligible and for the meta-description priority
  // order (lib/atlasPlaceAllowlist.js mergePlacePage / lib/placeEligibility.js).
  // getVerifiedEditorial() is fail-soft (never throws, returns null on any
  // problem), so this extra read can never turn an otherwise-eligible
  // Atlas/guide page into a 500 or a lost render.
  const editorial = await getVerifiedEditorial(id);
  // An editorial page, like an Atlas page, takes its identity from the
  // wf_inventory row we already hold (every verified editorial id has one),
  // so it opens even when no search has written wf_place_ids yet.
  const inv = (atlas || editorial) ? await getInventoryIdentity(id) : null;
  const skel = preferInventorySkeleton(inv, indexed);
  if (!skel && !atlas && !guide) return null;
  const cached = (skel || atlas) ? await peekPlaceDetails(id) : null;
  let details = cached;
  // A verified-editorial page never spends a Google Places Details call: it
  // is listed in the sitemap, so every crawl would otherwise be a potential
  // metered call. It already carries Wayfind's own copy + inventory identity,
  // and a warm pd1| cache still enriches it.
  if (!editorial && shouldCallGooglePlaceDetails({ skel: indexed, cached, atlas })) {
    if (spend) details = await getPlaceDetails(id); // loadPlaceNoSpend never spends
  }
  const page = mergePlacePage(id, { skel, details, atlas, guide, editorial });
  // The verified city lives on wf_inventory (postal_city = mailing/public city,
  // locality = Census place), but most pages' skeleton is the wf_place_ids
  // index row, which carries neither (2026-11-04: Scream-A-Geddon, Children's
  // Planet and Downtown Wellen Park rendered with no city although their row
  // holds one). Read just those two fields when the skeleton lacked them; the
  // skeleton choice and every other field are unchanged. Fail-soft: a miss
  // leaves the page exactly as before.
  if (page && !page.postalCity && !page.inventoryCity) {
    try {
      const row = inv || await getInventoryIdentity(id);
      if (row) {
        if (!page.postalCity && row.postal_city) page.postalCity = row.postal_city;
        if (!page.inventoryCity && row.locality) page.inventoryCity = row.locality;
        // County, for the title's area fallback only (lib/placeCity.js
        // placeAreaPhrase). Never a city: placeCity() still ignores it.
        if (!page.inventoryCounty && row.county) page.inventoryCounty = row.county;
      }
    } catch { /* identity read is fail-soft */ }
  }
  // wf_inventory is the authority on closure for the durable page: the
  // wf_place_ids skeleton carries no status, so without this read a place
  // our inventory records as CLOSED_PERMANENTLY rendered as open whenever
  // the Google details cache said OPERATIONAL (2026-11-19 audit, GameTime
  // Tampa). Fail-soft, like every identity read above.
  if (page && page.businessStatus !== "CLOSED_PERMANENTLY" && page.businessStatus !== "CLOSED_TEMPORARILY") {
    try {
      const row = inv || await getInventoryIdentity(id);
      // Closure only: wf_inventory.status also carries curation marks
      // (EXCLUDED) and FUTURE_OPENING, which are not closures and must not
      // reach the page's closed label.
      if (row && (row.status === "CLOSED_PERMANENTLY" || row.status === "CLOSED_TEMPORARILY")) page.businessStatus = row.status;
    } catch { /* identity read is fail-soft */ }
  }
  if (page && page.businessStatus !== "CLOSED_PERMANENTLY" && hasFloodClosure({ id })) {
    page.businessStatus = "CLOSED_TEMPORARILY";
    page.closureNoticeUrl = "https://www.floridastateparks.org/parks-and-trails/hontoon-island-state-park/hours-fees";
  }
  // Inventory photos already on the skeleton. No Places call. Omitted when
  // the row has none, so a one-photo page keeps the header's free lookup.
  if (page && skel) {
    const photos = ownedGalleryUrls(skel);
    if (photos.length) page.photos = photos;
  }
  // The same stored set the card shows (vault, galleries, signals.photos).
  // A place two haunts share keeps only untagged photos here.
  if (page) {
    try {
      const firstPhoto = Array.isArray(page.photos) && page.photos[0];
      const coverSrc = typeof firstPhoto === "string" ? firstPhoto : (firstPhoto && firstPhoto.src) || "";
      const gallery = await loadPlaceDetailPhotos(String(id), {
        name: page.name || "",
        signals: skel && skel.signals,
        coverSrc,
      });
      const rows = gallery.map((photo) => {
        const src = photo && typeof photo.src === "string" ? photo.src.trim() : "";
        if (!src || isRepresentativePlacePhotoUrl(src)) return null;
        const credit = typeof photo.credit === "string"
          ? photo.credit.trim()
          : (photo.credit && typeof photo.credit.name === "string" ? photo.credit.name.trim() : "");
        const creditHref = typeof photo.creditHref === "string" ? photo.creditHref.trim() : "";
        return credit ? { src, credit, creditHref } : { src };
      }).filter(Boolean);
      const shared = hauntIdsForPlace(String(id)).length > 1;
      if (shared || rows.length >= 2) page.photos = rows;
      else if (rows.length === 1 && !(page.photos && page.photos.length)) page.photos = rows;
    } catch { /* a gallery miss keeps the skeleton photos already attached */ }
  }
  return page;
}

// cityOf / placeCity live in lib/placeCity.js — a PURE, import-free module,
// so plain-node guards and lib/placeSchema.js can IMPORT AND CALL them (this
// file imports react/Next and cannot be loaded that way). Imported (not a bare
// `export … from`, which creates no local binding) because placePagePartner
// and placePageMetadata below CALL them, then re-exported so every existing
// `from "./placeData"` importer keeps working.
export { cityOf, placeCity, placeCityLabel };

/**
 * The bookable partner for a durable /places/[id] page, or null.
 *
 * LANE C. Before this, lib/placePage.js called placePartnerPick() alone, so a
 * VENUE_OFFERS row (lib/venueOffers.js — geo-gated, e.g. nyc-budget-911-memorial)
 * had no path onto the durable place page even when the Detail sheet could
 * already reach it through bookItTarget(). This is the same two-rung order the
 * sheet's own ladder now uses (lib/detailCta.js): the hand-verified, ungated
 * exact-name registry first, then the geo-gated venue map second.
 *
 * The venueOfferFor rung is refused for a beach / natural_feature identity —
 * VENUE_OFFERS names ticketed admission, never free ground, and this keeps
 * that rung from ever being asked to sell one (isNeverBookable is the SAME
 * predicate lib/affiliates.js already enforces for isTicketyPlace; it is
 * reused here, not re-implemented, so the two surfaces cannot drift). The
 * exact-name registry rung is untouched by this gate — an existing
 * PLACE_PARTNER_PICKS row for a beach-adjacent tour (e.g. the Turtle Beach
 * kayak product) is a founder-verified exception, exactly like step 1 of
 * resolveDetailCta, and this function must not re-litigate that call.
 *
 * @param {{name?:string, id?:string, address?:string, category?:string, types?:string[]}} p
 * @returns {{provider:string, offerId:string, merchant:string}|null}
 */
export function placePagePartner(p) {
  if (!p || !p.name) return null;
  const exact = placePartnerPick({ name: p.name, id: p.id, lat: p.lat, lng: p.lng });
  if (exact) return exact;
  if (isNeverBookable(p)) return null;
  const city = cityOf(p.address);
  if (!city) return null;
  const venue = venueOfferFor(p.name, city);
  if (!venue) return null;
  // VENUE_OFFERS rows carry no display merchant (they exist to resolve a
  // provider + offerId, nothing rendered reads them directly) — the exact
  // registry rows do. Same lookup lib/detailCta.js's "Tickets · {merchant}"
  // label would use for a Travelpayouts-family provider.
  return { ...venue, merchant: (TP_PROGRAMS[venue.provider] && TP_PROGRAMS[venue.provider].brand) || venue.provider };
}

// A page is INDEXABLE only when it is DURABLY ELIGIBLE — see
// lib/placeEligibility.js placeDurableEligibility(), computed once in
// mergePlacePage() (lib/atlasPlaceAllowlist.js) and carried here as
// p.durableEligible. Deliberately NOT p.hasDetails: hasDetails goes true the
// moment a Google Place Details call has ever landed (a 30-day cache), which
// is exactly the churn this predicate exists to remove — a page must never
// index just because Google's cache happened to be warm today.
export function isIndexable(p) {
  return !!(p && p.durableEligible && !isNotPublicPlace(p.id));
}

const TRAILING_DESC_STOPWORDS = new Set([
  "and", "or", "at", "in", "to", "for", "of", "with", "the", "a", "an", "by", "from", "as", "on", "into", "that", "which",
]);

// Trims free text to at most `max` characters for a <meta name="description">,
// breaking at a sentence boundary when one exists inside the budget, else a
// natural clause boundary (", ", "; ", ": ") when deep in the budget, else at
// a word boundary without leaving a dangling stopword — never mid-word, and
// never a bare hard cut that could land inside an entity/HTML-unsafe sequence.
export function trimDescriptionToLimit(text, max = 155) {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  if (!t) return "";
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const lastSentence = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  if (lastSentence >= max * 0.4) return cut.slice(0, lastSentence + 1).trim();
  const lastClause = Math.max(cut.lastIndexOf(", "), cut.lastIndexOf("; "), cut.lastIndexOf(": "));
  if (lastClause >= max * 0.65) {
    const clause = cut.slice(0, lastClause).trim().replace(/[.,;:\-–—]+$/, "");
    if (clause && clause.length + 1 <= max) return clause + ".";
  }
  const candidate = t.slice(0, max - 1);
  const boundary = /\s/.test(t[max - 1]) ? candidate.length : candidate.lastIndexOf(" ");
  if (boundary < 1) return "";
  const words = candidate.slice(0, boundary).trim().split(" ");
  while (words.length > 4 && TRAILING_DESC_STOPWORDS.has(words[words.length - 1].toLowerCase().replace(/[.,;:!?]+$/, ""))) {
    words.pop();
  }
  const base = words.join(" ").replace(/[.,;:\-–—]+$/, "");
  return base ? base + "…" : "";
}

export async function placePageMetadata({ params }) {
  const { id: segment } = await params;
  const id = placeIdForSegment(segment);
  const p = await loadPlace(id);
  if (!p || !p.name) return { title: "Place not found — Wayfind", robots: { index: false, follow: true } };
  const url = SITE_URL + placePath(id);
  if (p.closureNotice) {
    const title = `${p.name} at ${p.address} · Permanently closed`;
    return { title, description: p.closureNotice, robots: { index: false, follow: true },
      alternates: { canonical: url }, openGraph: { title, description: p.closureNotice, url } };
  }
  // One ladder for every place surface (lib/placeCity.js): structured
  // address city -> wf_inventory.postal_city -> locality -> guide city. Never a
  // state, county, ZIP, coverage slug or bare street; null when nothing
  // trustworthy is held, and the title then reads "<Name> | Wayfind".
  const city = placeCity(p);
  // The page lists opening hours only from displayHourLines(p.hours)
  // (lib/placePage.js), so the title names hours only when that list is not empty.
  const title = placePageTitle(p, { hours: displayHourLines(p.hours).length > 0 });
  const bits = [p.category, p.rating != null ? p.rating + "★" : null, p.reviews ? `${p.reviews.toLocaleString()} reviews` : null].filter(Boolean);
  // p.description already carries mergePlacePage's own priority order —
  // verified editorial why_here, then a substantive guide blurb, then a
  // publish-ready Atlas card's description (Google's editorialSummary is
  // last resort there, never first). When real copy exists it is used AS
  // IS, never appended to the generic "See it on Wayfind…" sentence; that
  // sentence is the FACTS-LINE fallback, used only when nothing else is
  // held for this place, and only then does Google's raw editorialSummary
  // ever appear here through p.description's own last-resort rung.
  const factsLine = `${bits.join(" · ")}${p.address ? " · " + p.address : ""}. See it on Wayfind, then open for hours, directions, and what's nearby.`;
  let rawDescription = p.description || factsLine;
  if (p.description && p.description.length < 105) {
    const tailParts = [
      p.isFree === true ? "Free entry" : (p.admission ? String(p.admission).trim() : null),
      city && !p.description.toLowerCase().includes(city.toLowerCase()) ? `in ${city}, FL` : null,
    ].filter(Boolean);
    const suffix = tailParts.length
      ? ` ${tailParts.join(" · ")}. Hours, directions and nearby picks on Wayfind.`
      : " Hours, directions and nearby picks on Wayfind.";
    const base = p.description.replace(/\s+$/, "").replace(/[.\s]+$/, "") + ".";
    if ((base + suffix).length <= 155) rawDescription = base + suffix;
  }
  const description = trimDescriptionToLimit(rawDescription, 155);
  // v9 (owner, 2026-09-23): "the share cards for all … everything on wayfind
  // that is sharable looks premium." /places/[id] used to fall through to
  // socialMeta()'s generic branded fallback (no image argument at all) — the
  // durable place page never got its own preview. The hero route resolves
  // this exact place's FREE, PERMANENT, licensed photo (wf_place_photo via
  // lib/freePhoto.js — never a metered Google Places photo) when one exists,
  // and falls back to the typographic card carrying this place's own name,
  // category, city and rating (never a generic line) when it does not.
  const heroImage = {
    url: `${SITE_URL}/api/og/hero?kind=place&id=${encodeURIComponent(id)}&t=${encodeURIComponent(p.name)}`
      + (p.category ? `&cat=${encodeURIComponent(p.category)}` : "")
      + (city ? `&loc=${encodeURIComponent(city)}` : "")
      + (p.rating != null ? `&r=${encodeURIComponent(p.rating)}` : "")
      + (p.reviews ? `&rev=${encodeURIComponent(p.reviews)}` : ""),
    width: 1200, height: 630, type: "image/jpeg", alt: `${p.name} on Wayfind`,
  };
  return {
    title,
    description,
    alternates: { canonical: url },
    // A closed place (either kind) never indexes: permanently closed pages
    // render only an honest closed notice, and a temporarily closed page
    // must not rank as a visitable attraction until it reopens.
    robots: (p.businessStatus && p.businessStatus !== "OPERATIONAL") ? { index: false, follow: true } : (isIndexable(p) ? undefined : { index: false, follow: true }),
    ...socialMeta({ title, description, url, image: heroImage }),
  };
}

export function placesIndexMetadata() {
  const url = `${SITE_URL}/places`;
  const title = "Places on Wayfind | AI Local Decision Engine";
  const description = "Verified Florida places across Sarasota, Tampa Bay, Orlando, Miami and coastal towns, ranked on real reviews. Hours, directions, and nearby picks.";
  return { title, description, alternates: { canonical: url }, ...socialMeta({ title, description, url }) };
}
