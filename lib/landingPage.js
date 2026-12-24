// lib/landingPage.js — the RENDER half of the /things-to-do, /restaurants,
// /beaches and /nightlife landing pages, split out of lib/landing.js (2026-10-01).
//
// WHY THIS IS ITS OWN FILE. lib/landing.js is also the ranking/data module the
// homepage (app/page.js, lib/railsData.js), /go/[city], /culture/[metro] and
// /florida/[town] import for rankedFor/whyLine. Next's flight client-entry
// loader turns every "use client" module reachable from a route's SERVER module
// graph into an eager client entry for that route. While LandingPage lived in
// lib/landing.js, its client components (IconicPlaceCard, IntentPartnerPick,
// TourStrip, ThemeParkRail, plus PremiumIntentHero's client imports) — and
// IconicPlaceCard's ~34KB-gz creator-video registry — shipped in route "/"'s
// initial JS although the home page only ever loads IconicPlaceCard lazily
// (DaypartRail's next/dynamic).
// Measured (local next build, check-bundle's level-6 gzip): 509,653 -> 449,596
// gz bytes on route "/" (-60,057). The full registry now loads lazily with the
// detail sheet / daypart drop, as WO9 (2026-09-02) intended.
//
// So: lib/landing.js imports NO client component, and only the four category
// route files import this module. scripts/check-landing-data-client-free.mjs
// enforces both directions.
import { placePath } from "./placePaths.js";
import { wayfindScore, governedWayfindScore } from "./wayfindScore.js";
import ReturnToWayfind from "../app/components/ReturnToWayfind.js";
import { readPlaceCardCopy } from "./readPlaceCardCopy.js";
import DiscoveryPaths from "../app/components/DiscoveryPaths.js";
import { hasScoringCreatorVideoAt, hasFeaturedCreatorVideoAt } from "./creatorBoost.js";
import { childrenLabel } from "./venueContainment";
import { landingRailSeeds } from "./landingRails.js";
import IntentPartnerPick from "../app/components/IntentPartnerPick";
import { landingRailIntent } from "./railPlacement";
import { resolveMetro } from "./culture";
import { CULTURE } from "./cultureCorpus";
import { SITE_URL } from "./site";
import { landingCardHref } from "./placeCardRoute.js";
import TourStrip from "../app/components/TourStrip";
import StayNearbyBox from "../app/components/StayNearbyBox.js";
import { stayOptions, homesSurfaceFor } from "./stayNearby.js";
import IconicPlaceCard from "../app/components/IconicPlaceCard";
import ThemeParkRail from "../app/components/ThemeParkRail";
import RailHeading from "../app/components/RailHeading.js";
import "../app/components/wfPlaceCard.css";
import "../app/components/stayNearby.css";
import "../app/components/cityLanding.css";
// 2026-10-22 (founder request): Orlando / Merritt Island partner offers are
// off-niche on the Tampa things-to-do page. Cards whose ticket pick is one of
// these are dropped from Tampa's park rail; Orlando's own pages are unchanged.
export const TAMPA_OFF_NICHE_OFFERS = Object.freeze([
  "orlando-hook-discovery-cove", "orlando-hook-gatorland", "orlando-hook-seaworld",
  "merritt-island-klook-kennedy-admission", "orlando-klook-universal-admission",
]);
import { hasPlaceViewEditorial, landingCardLine, landingWhyFits } from "./rankingWhy.js";
import { landingCardPhotoSrc } from "./placePhoto.js";
import { fetchDeadline } from "./fetchDeadline.js";
import { listIndexedIds } from "./placeIndex.js";
import { selectEligiblePlaceLinks } from "./hubPlaceLinks.js";
import { notFound } from "next/navigation.js";
import { LANDING_CATS, LANDING_CITIES, cityProfile, landingPair, landingRanked, landingEligibility, landingScope } from "./landing.js";
import { EVERGREEN_CITIES, evergreenSlugsFor } from "./evergreenCities.js";
import { COVERED_CITIES } from "./landingCities.js";
import { RAILS } from "./rails.js";
import { cityWeekendRegion, regionalWeekendPicks } from "./regionalWeekend.js";
import { windowRange } from "./eventsList.js";
import { readWeekendEvents } from "./weekendEventsRead.js";
import { weekendVisit } from "./weekendVisit.js";
import { eventCostSummary, eventHoursOnDay } from "./eventVisitFacts.js";
import NewsletterSignup from "../app/components/NewsletterSignup.js";
import FieldVitals from "../app/components/FieldVitals.js";
import { regionForCity } from "./newsletter.js";
import { placePostalAddress, placeSchemaType } from "./placeSchema.js";
import { nyeRegionCrossLinkFor } from "./newYearsEve.js";
import { siteTodayStr } from "./siteTime.js";
import FeaturedSpot from "../app/components/FeaturedSpot.js";
import { featuredSpotsFor } from "./featuredSpots.js";
import AirportRides from "../app/components/AirportRides.js";
import { nearestAirports } from "./airports.js";

const S = {
  link: { color: "#F97316", textDecoration: "none", fontWeight: 700 },
  note: { fontSize: 12, color: "#94A3B8", margin: "18px 0 0", padding: "10px 14px", background: "#161B22", borderRadius: 10 },
};

function landingPhoto(p) {
  return landingCardPhotoSrc(p);
}

// Keep the RSC client boundary for <IconicPlaceCard> lean: strip internal
// ranking/debug fields (score_explanation, _wfInventory, trend_score,
// trend_sources, _s, creator_video, distMi) and null/empty defaults so every
// card serializes only the fields IconicPlaceCard and its helpers actually read.
function slimLandingCardPlace(p, { evergreen, governed, cardCategory, photo }) {
  const out = {
    id: p.id,
    name: p.name,
    cardCategory,
  };
  if (p.place_id && p.place_id !== p.id) out.place_id = p.place_id;
  if (p.rating != null) out.rating = p.rating;
  if (p.reviews != null) out.reviews = p.reviews;
  if (p.address) out.address = p.address;
  if (p.city) out.city = p.city;
  if (p.neighborhood) out.neighborhood = p.neighborhood;
  if (Array.isArray(p.types) && p.types.length) out.types = p.types;
  if (p.primaryType) out.primaryType = p.primaryType;
  if (p.primary_type) out.primary_type = p.primary_type;
  if (p.category) out.category = p.category;
  if (p.subcategory) out.subcategory = p.subcategory;
  if (Array.isArray(p.cuisines) && p.cuisines.length) out.cuisines = p.cuisines;
  if (p.cuisine) out.cuisine = p.cuisine;
  if (Array.isArray(p.tags) && p.tags.length) out.tags = p.tags;
  if (p.status) out.status = p.status;
  if (p.businessStatus) out.businessStatus = p.businessStatus;
  if (p.oh) out.oh = p.oh;
  if (p.regularOpeningHours) out.regularOpeningHours = p.regularOpeningHours;
  if (p.utcOffset != null) out.utcOffset = p.utcOffset;
  if (p.utcOffsetMinutes != null) out.utcOffsetMinutes = p.utcOffsetMinutes;
  if (p.lat != null) out.lat = p.lat;
  if (p.lng != null) out.lng = p.lng;
  if (p.priceLevel != null) out.priceLevel = p.priceLevel;
  if (p.price_level != null) out.price_level = p.price_level;
  if (p.priceNum != null) out.priceNum = p.priceNum;
  if (p.trending) out.trending = true;
  if (p.trend_reason) out.trend_reason = p.trend_reason;
  if (p.whenFact) out.whenFact = p.whenFact;
  if (p.photoWithheld) out.photoWithheld = true;
  if (p._event) out._event = p._event;
  if (p._members) out._members = p._members;
  if (Number.isFinite(governed)) out.governed_score = governed;
  else if (p.wfScore != null) out.wfScore = p.wfScore;
  if (evergreen) out.photoNoSpend = true;
  if (photo) out.photo = photo;
  return out;
}

// Read the same exact-place copy as the main feed, including its existing summary cache.
async function landingEditorials(places) {
  const list = places.filter(p => p?.id);
  const ids = list.map(p => p.id);
  const { lines, tiers, verifiedRows, facts, summaries, degraded } = await readPlaceCardCopy(ids, { includeSavedSummary: true, fetchInit: { next: { revalidate: 3600 } } });
  const out = {};
  for (const p of list) {
    out[p.id] = {
      ...verifiedRows?.[p.id],
      cardLine: lines[p.id],
      fact: facts?.[p.id],
      tier: tiers?.[p.id] || "wayfind",
      cachedSummary: summaries?.[p.id] || null,
      lookupComplete: !degraded,
    };
  }
  return out;
}


// v6.71 (Wave 2): the same wf_beach_water / wf_place_popularity_scored reads
// every other beach surface uses (PlaceCard, Detail sheet, Best Beaches, Best
// Nearby, Things To Do, date-night/family), server-baked here exactly like
// landingEditorials() above rather than client-hydrated — this route is a
// 1-day ISR page and the rest of its "live" content (rankings, editorials)
// already lives on that same cadence, so a client fetch would buy freshness
// this page doesn't otherwise have while adding a hydration mismatch risk to
// a page whose whole point is being crawlable server HTML. Called ONLY for
// catSlug === "beaches" below — the other three categories never have rows
// in either table, so skip the request rather than firing it for nothing.
async function landingBeachSignals(ids) {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const anon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  if (!url || !anon || !ids.length) return {};
  const idList = ids.map(encodeURIComponent).join(",");
  try {
    const [wRes, pRes] = await Promise.all([
      fetchDeadline(url + "/rest/v1/wf_beach_water?select=beach_place_id,result,advisory,sampled_at&beach_place_id=in.(" + idList + ")", { headers: { apikey: anon, Authorization: "Bearer " + anon }, next: { revalidate: 3600 } }),
      fetchDeadline(url + "/rest/v1/wf_place_popularity_scored?select=place_id,tier2_popularity&place_id=in.(" + idList + ")", { headers: { apikey: anon, Authorization: "Bearer " + anon }, next: { revalidate: 3600 } }),
    ]);
    const out = {};
    if (wRes.ok) { for (const r of await wRes.json()) out[r.beach_place_id] = { ...(out[r.beach_place_id] || {}), water: r }; }
    if (pRes.ok) { for (const r of await pRes.json()) out[r.place_id] = { ...(out[r.place_id] || {}), popularityPct: r.tier2_popularity }; }
    return out;
  } catch (e) { return {}; }
}

// shareAction: the page's Share control, built by lib/landingShare.js and
// passed in by each route. It is NOT imported here: this module is reachable
// from the homepage (app/page.js -> lib/railsData.js -> here), and every client
// component imported by it ships in the homepage bundle whether or not the
// homepage renders it (measured 2026-09-23: ShareButton added ~4.4KB gz).
// rankOpts is for guards only (scripts/check-evergreen-landing-zero-spend.mjs
// feeds fixture inventory through it); the routes never pass it.
// 2026-11-27 (owner-approved city pages mission): "things to do in <city> this
// weekend" is the query these pages should answer. The section shows the same
// verified weekend shortlist /events/<region>/this-weekend shows (one pick per
// kind of outing: options, not orders), from curated wf_events rows only. A
// region with nothing verified this weekend shows no picks, never filler; a
// failed read hides the section. The weekend window is computed at render
// time, so a cached landing page still names the current weekend.
function weekendDay(dateStr) {
  try { return new Date(dateStr + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }); } catch { return dateStr; }
}

async function landingWeekend(catSlug, citySlug, now = new Date()) {
  if (catSlug !== "things-to-do") return null;
  const region = cityWeekendRegion(citySlug);
  if (!region) return null;
  const range = windowRange("this-weekend", now);
  try {
    const rows = await readWeekendEvents(range.start, range.end);
    return { region, range, picks: regionalWeekendPicks(Array.isArray(rows) ? rows : [], region, now) };
  } catch (e) {
    return null;
  }
}

function LandingWeekend({ weekend, city }) {
  if (!weekend) return null;
  const { region, range, picks } = weekend;
  if (!picks.length && !region.eventsHref) return null;
  const dates = range.start === range.end ? weekendDay(range.start) : `${weekendDay(range.start)} to ${weekendDay(range.end)}`;
  return (
    <section aria-labelledby="landing-weekend-title" data-landing-weekend className="wf-cl-weekend">
      <div className="wf-cl-kicker">This weekend · {dates}</div>
      <h2 id="landing-weekend-title" className="wf-cl-weekend-h2">Things to do in {city.name} this weekend</h2>
      <p className="wf-cl-weekend-sub">
        {picks.length ? `A few verified options around ${region.cities}. Pick what fits your weekend, then check times and admission before you go.` : `Nothing verified for this weekend around ${region.cities} yet.`}
      </p>
      {picks.length ? (
        <ul className="wf-cl-weekend-list">
          {picks.map(({ event, day, href, label }) => (
            <li key={href} className="wf-cl-weekend-item">
              <span className="wf-cl-weekend-cat">{label}{event.city ? ` · ${event.city}` : ""}</span>
              <h3 className="wf-cl-weekend-h3">
                <a href={href}>{event.event_name}</a>
              </h3>
              {event.card_hook ? <p className="wf-cl-weekend-hook">{event.card_hook}</p> : null}
              <p className="wf-cl-weekend-meta">
                {weekendDay(day)} · {weekendVisit(event, day)?.hours || eventHoursOnDay({ ...event, occurrence_dates: [day] }, day) || "Check hours"} · {weekendVisit(event, day)?.price || eventCostSummary(event)}
              </p>
            </li>
          ))}
        </ul>
      ) : null}
      {region.eventsHref ? (
        <p className="wf-cl-weekend-all">
          <a href={region.eventsHref} className="wf-cl-link-tap">Everything on this weekend in {region.name} →</a>
        </p>
      ) : null}
    </section>
  );
}

// 2026-12-07 (SEO audit P0-2): render the full ranked shortlist synchronously
// inside <main> for every city (both LANDING_CITIES and evergreen towns). The
// old <Suspense fallback="Loading the ranked shortlist."> boundary streamed
// the real list after the footer in hidden S:* chunks, leaving crawlers'
// first-pass HTML parser with only a 4-word loading placeholder.
export function LandingRoute({ catSlug, citySlug, shareAction = null, rankOpts = undefined }) {
  const pair = landingPair(catSlug, citySlug);
  if (!pair || !LANDING_CATS[catSlug]) notFound();
  return LandingPage({ catSlug, citySlug, shareAction, rankOpts });
}

export async function LandingPage({ catSlug, citySlug, shareAction = null, rankOpts = undefined }) {
  const pair = landingPair(catSlug, citySlug);
  const cat = LANDING_CATS[catSlug], city = pair && pair.city;
  // A real 404, not a 200 "Not found" page. These routes render dynamically in
  // production (cache-control: private, no-store), and Next only enforces
  // dynamicParams=false for statically generated paths, so an unknown city or a
  // WITHHELD evergreen pair (/beaches/naples) answered 200 — a soft 404, measured
  // live 2026-10-01. notFound() returns 404 in both render modes.
  if (!cat || !city) notFound();
  // Evergreen towns are zero-spend: inventory-only ranking (landingRanked),
  // no insider generation, and no-spend card photos (below).
  const evergreen = pair.evergreen;
  const url = `${SITE_URL}/${catSlug}/${citySlug}`;
  const prof = cityProfile(citySlug);
  const metro = resolveMetro(city.name + ", " + city.state);
  const culture = metro && CULTURE[metro] ? CULTURE[metro] : null;
  const profLine = prof && prof[cat.townKey] && prof[cat.townKey].line;
  // Declared per category in lib/railPlacement.js — null for nightlife, which
  // has no bookable partner inventory in any program we hold.
  const railIntent = landingRailIntent(catSlug);
  // Start all independent server reads concurrently (non-caching LCP fix:
  // collapses 4 serial SSR round-trips on /things-to-do/[city] & /restaurants/[city]
  // without altering ISR/cache settings). Never throws on fail-soft helpers.
  const listRead = landingRanked(catSlug, citySlug, rankOpts);
  const weekendRead = landingWeekend(catSlug, citySlug);
  const railSeedsRead = (async () => await landingRailSeeds({ catSlug, city, metro: evergreen ? null : metro, railIntent }))();
  const list = await listRead;
  // A missing server key/upstream response intentionally returns null so the
  // landing page can render its honest live-rankings fallback. Keep the
  // editorial, beach-signal, and place-index lookups parallel and fail-soft.
  const [eds, beachSignals, indexedIds, railSeeds, weekend] = await Promise.all([
    landingEditorials(list || []),
    catSlug === "beaches" ? landingBeachSignals((list || []).map((p) => p.id).filter(Boolean)) : Promise.resolve({}),
    (list && list.length) ? listIndexedIds(500, { fetchInit: { next: { revalidate: 86400 } } }) : Promise.resolve([]),
    railSeedsRead,
    weekendRead,
  ]);
  const eligiblePlaceIds = new Set(indexedIds || []);
  // One destination, one card. Rides/shops inside a theme park render INSIDE
  // that park's card instead of as peer rows — a ride is not somewhere you can
  // go, it is a reason to pick the park. Ranking is untouched; this is purely
  // how the ranked list is presented.
  // Same groups the cards render from (landingRenderedGroups). An evergreen
  // pair below the floor is withheld: 404, at build and on every regen alike —
  // it is also absent from the sitemap and from internal links only while
  // EVERGREEN_CITIES says so, which scripts/audit-evergreen-evidence.mjs checks.
  const eligibility = landingEligibility(pair, list);
  if (!eligibility.eligible) notFound();
  const topLevel = eligibility.groups;
  const scope = landingScope(catSlug, citySlug);
  const today = siteTodayStr();
  const nyeRegionLink = city.state === "FL" ? nyeRegionCrossLinkFor(citySlug, today) : null;
  const ld = [];
  // Three levels: Home -> Category hub (/${catSlug}) -> City page (unique URLs).
  ld.push({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
    { "@type": "ListItem", position: 2, name: cat.label, item: `${SITE_URL}/${catSlug}` },
    { "@type": "ListItem", position: 3, name: `${cat.label} in ${city.name}, ${city.state}`, item: url },
  ] });
  if (list && list.length) {
    ld.push({
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: `Best ${cat.label} ${scope.where}, ${city.state}`,
      url,
      numberOfItems: topLevel.length,
      itemListElement: topLevel.map(({ place: p }, i) => {
        const item = { "@type": placeSchemaType(p), name: p.name };
        if (p.id && eligiblePlaceIds.has(p.id)) item.url = SITE_URL + placePath(p.id);
        const address = typeof p.address === "string" && p.address ? placePostalAddress(p) : undefined;
        if (address) item.address = address;
        if (p.lat != null && p.lng != null) item.geo = { "@type": "GeoCoordinates", latitude: p.lat, longitude: p.lng };
        return { "@type": "ListItem", position: i + 1, item };
      }),
    });
    ld.push({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [
      { "@type": "Question", name: `What is the best ${cat.singular} in ${city.name}, ${city.state}?`, acceptedAnswer: { "@type": "Answer", text: `${list[0].name} currently ranks #1${list[0].rating != null ? ` with a ${list[0].rating}★ rating across ${(list[0].reviews || 0).toLocaleString()} reviews` : ""}, based on Wayfind's merit-only ranking (rating, review volume, and proximity). Rankings are never for sale.` } },
      { "@type": "Question", name: `What are the top 5 ${cat.label.toLowerCase()} in ${city.name}?`, acceptedAnswer: { "@type": "Answer", text: list.slice(0, 5).map((p, i) => `${i + 1}. ${p.name}`).join(" ") } },
    ] });
  }
  const cityStay = catSlug === "things-to-do" && city.state === "FL" ? stayOptions({ surface: "city_page_stay", homesSurface: homesSurfaceFor("city_page_stay"), content: citySlug, lat: city.lat, lng: city.lng, address: `${city.name}, FL`, city: city.name }) : null;
  const hasTripadvisorSeed = Array.isArray(railSeeds?.partnerInventory) && railSeeds.partnerInventory.some((row) => /media-cdn\.tripadvisor\.com/i.test(String(row?.image || "")));
  // One card slot of the ranked list. Shared by the city's own list and
  // the "Nearby, outside <city>" list below it (lib/landingTown.js).
  const renderSlot = ({ place: p, children }, i) => {
    const q = wayfindScore(p.rating, p.reviews);
    const mi = p.distMi || 0;
    const governed = Number.isFinite(p.governed_score)
      ? p.governed_score
      : q == null ? null : governedWayfindScore(q, { hasCreatorVideo: hasScoringCreatorVideoAt(p, city.name), hasFeaturedCreatorVideo: hasFeaturedCreatorVideoAt(p, city.name), distanceMi: isFinite(mi) && mi > 0 ? mi : null, trending: !!p.trending });
    // Evergreen: the card may ONLY show a no-spend photo. The raw refs
    // are stripped because IconicPlaceCard prefers a photoRef over
    // `photo` and its onError retry builds a spendable place URL;
    // photoNoSpend switches both of those to the nospend=1 form.
    const photo = evergreen ? landingCardPhotoSrc(p, { noSpend: true }) : landingPhoto(p);
    const cardPlace = slimLandingCardPlace(p, { evergreen, governed, cardCategory: cat.label, photo });
    // 2026-10-01 (owner, /nightlife/parrish: "it does not look premium
    // … make it to the point and place it on the card"). The ranked
    // list carries ONE line per place, ON the card: the sourced hook,
    // else the sourced why compressed by the card's own toHookLine.
    // The full read (Why go / Insider move / Fun fact …) lives one tap
    // away in the place detail's Wayfind editorial rail, so the loose
    // "Why it fits" paragraph + Insider line under each card are gone.
    const why = landingWhyFits(p, eds[p.id]);
    const hook = eds[p.id]?.cardLine;
    const take = landingCardLine(hook, p.name) || landingCardLine(why, p.name) || null;
    return <li className="wf-place-card-slot" key={p.id || i}>
      <ul className="wf-place-card-slot-list">
        <IconicPlaceCard place={cardPlace} rank={i + 1} href={landingCardHref(p)}
          editorial={take} placeFact={eds[p.id]?.fact} aiSummary={eds[p.id]?.cachedSummary} copyResolved={eds[p.id]?.lookupComplete}
          editorialTier={eds[p.id]?.tier || "known"} editorialMore={take && hasPlaceViewEditorial(p, eds[p.id]) ? "Why Wayfind picked it" : null} surface="seo_landing" />
      </ul>
      {(() => {
        const sig = beachSignals[p.id];
        // 2026-08-08: the 🔥 is the UNIFIED trend signal (lib/trendSignal.js,
        // attached in rankedFor) and the disclosure for the +0.6 governed
        // component; the beach-only popularity flame is folded into it.
        // Water quality stays a beach-signal read.
        // v8.19 — the same plain-language vocabulary as lib/beachChip.js
        // WATER_PLAIN (owner: a first-time reader must know what the
        // band MEANS for a swim; bare "Moderate" told them nothing).
        const wq = sig && sig.water ? (sig.water.advisory ? { t: "Water advisory — no swimming today", cls: "wf-cl-wq-bad" } : sig.water.result === "Good" ? { t: "Water: clear — great for swimming", cls: "wf-cl-wq-good" } : sig.water.result === "Moderate" ? { t: "Water: fair — fine for a swim", cls: "wf-cl-wq-fair" } : sig.water.result ? { t: "Water: poor — skip the swim", cls: "wf-cl-wq-bad" } : null) : null;
        const trending = !!(p.trending && p.trend_reason);
        if (!wq && !trending) return null;
        return (
          <p className="wf-cl-signals">
            {trending ? <span className="wf-cl-trend" title={"Trending — " + p.trend_reason}>🔥 {p.trend_reason}</span> : null}
            {wq ? <span className={wq.cls}>🏖️ {wq.t}</span> : null}
          </p>
        );
      })()}
      {p.address ? <p className="wf-cl-addr">{p.address}</p> : null}
    {!p.address && p.outOfTown ? <p className="wf-cl-addr" data-landing-town="">In {p.outOfTown}</p> : null}
      {/* 2026-08-26: the delivery link that lived here is gone with
          the Uber Eats removal (owner directive; lib/affiliates.js
          REMOVED note) — it redirected to an untracked partner search. */}
      {children && children.length ? (
        <div className="wf-cl-children">
          <p className="wf-cl-children-label">
            {childrenLabel(p, children)}
          </p>
          <div className="wf-cl-children-row">
            {children.map((c) => (
              <span key={c.id || c.name} className="wf-cl-child">
                {c.name}
                {c.rating != null ? <span className="wf-cl-child-rating">{c.rating}{"\u2605"}</span> : null}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </li>;
  };
  // Own town first: places whose own record names another covered town
  // (outOfTown, set in lib/landing.js) render after the city's own, under
  // their own heading, numbered on. When none of the list is the city's
  // own (a small town), it stays one list, as before.
  const ownGroups = topLevel.filter((g) => !(g.place && g.place.outOfTown));
  const nearbyGroups = ownGroups.length ? topLevel.filter((g) => g.place && g.place.outOfTown) : [];
  const firstGroups = nearbyGroups.length ? ownGroups : topLevel;
  return (
    <main className="wf-page-canvas wf-cl-page">
      {hasTripadvisorSeed ? <link rel="preconnect" href="https://media-cdn.tripadvisor.com" /> : null}
      <FieldVitals />
      {ld.map((x, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(x) }} />)}
      <section className="wf-cl-wrap">
      <ReturnToWayfind style={{ ...S.link, display: "inline-flex", alignItems: "center", minHeight: 44, marginBottom: 8 }} />
      <h1 className="wf-cl-title">{`${cat.label} ${scope.where}, ${city.state}`}</h1>
      {catSlug === "things-to-do" && COVERED_CITIES[citySlug]?.state === "FL" && (
        <a href={`/plan-my-day?from=city&area=${encodeURIComponent(citySlug)}`} className="wf-cl-link-tap">
          Plan a day in {city.name} →
        </a>
      )}
      {/* FEATURED SPOTS (2026-12-16): a labeled slot a business holds, rendered
          above the ranked list and outside it. No score, no rank, and nothing
          here feeds the ranking (lib/featuredSpots.js). Renders nothing unless
          a business has accepted and its dates include today. */}
      <FeaturedSpot spots={featuredSpotsFor(catSlug, citySlug, today)} />
      {citySlug === "sarasota" && <LandingWeekend weekend={weekend} city={city} />}
      {/* AUDIT F3 (2026-08-02) — this template had ZERO commerce. Not a thin
          rail, not a dark one: `grep -c commerceHref|experienceGoUrl|
          BookingCTA|isTicketyPlace lib/landing.js` returned 0. It renders
          /things-to-do/[city], the most commercially-intended URL shape the
          site owns, on 31 visitors in 30 days, while Orlando alone had 193
          link-checked Viator products and 10 theme-park deals behind it.

          Placed BEFORE the ranked list and outside it on purpose. These picks
          never enter rankRows(), the Wayfind Score, or the durable place
          order — they are a separate partner layer, exactly as on the intent
          pages, and the component carries its own commission disclosure. The
          intent is declared per category in lib/railPlacement.js; nightlife
          resolves to null and renders nothing, because no partner program
          sells bar inventory. */}
      {railIntent ? (
        <IntentPartnerPick
          city={city.name}
          intent={railIntent}
          inventory={[]}
          initialInventory={railSeeds.partnerInventory}
          lat={city.lat}
          lng={city.lng}
          couponIntent={cat.townKey === "food" ? "cheapeats" : null}
          photoNoSpend={evergreen}
          compactStyles
          priorityFirst
        />
      ) : null}
      {/* Theme parks are Florida's single biggest attractions draw and this is
          the attractions landing page (gateCat "attractions"), yet before this
          the only theme-park surfaces were app/home.js's browse tab and
          FamilyDayPage — a visitor who lands here straight from search never
          saw a park. Orlando and Tampa are the two markets that actually hold
          major parks (see lib/themeParks.js `market`), so the rail only
          renders where it is true, never a generic filler on every city. The
          rail is entirely self-contained (its own /api/theme-parks fetch,
          its own resolver-backed ticket CTA via placePartnerPick) so it adds
          zero Places calls to this route's own SSR budget. */}
      {catSlug === "things-to-do" && !evergreen && (metro === "orlando" || metro === "tampa") ? (
        <ThemeParkRail mode={metro === "orlando" ? "orlando" : "flagship"} initialItems={railSeeds.themeParks} excludeOfferIds={metro === "tampa" ? TAMPA_OFF_NICHE_OFFERS : null} />
      ) : null}
      {profLine ? <p className="wf-cl-callout"><b className="wf-cl-callout-orange">{city.name}, decoded:</b> {profLine}</p> : null}
      {prof && prof.one ? <p className="wf-cl-callout wf-cl-callout-one"><b className="wf-cl-callout-gold">The one thing to know:</b> {prof.one}</p> : null}
      {catSlug === "things-to-do" && citySlug === "bradenton" && today <= "2027-05-30" && (
        <p className="wf-cl-callout">
          <b className="wf-cl-callout-orange">Sunday at Mixon Farms</b>{" "}
          Start with the market at 2525 27th Street East, Bradenton, FL 34208, then head downtown for a walk along the river.
          The old citrus shop closed in 2023. Manatee County bought the farm in July 2025 and now hosts a{" "}
          <a className="wf-cl-link" href="https://www.mymanatee.org/mixon-farms">Sunday market</a> from 9 a.m. to 2 p.m. Eastern through May 30, 2027.
          {today <= "2026-12-20" && <> The{" "}
            <a className="wf-cl-link" href="https://www.mymanatee.org/connect/meetings-and-events/event-detail/2026/12/20/special-events/mixon-farms-fall-harvest-market">December 20 Holiday Market</a>{" "}
            adds seasonal treats and a visit from Santa at the gazebo. The county hasn’t given a time for Santa’s visit.
          </>}
        </p>
      )}
      {citySlug !== "sarasota" && <LandingWeekend weekend={weekend} city={city} />}
      {list === null ? (
        <p id="wayfind-shortlist" tabIndex={-1} className="wf-cl-target wf-cl-empty">Live rankings are loading — open <a href="/" className="wf-cl-link">Wayfind</a> for the current list near you.</p>
      ) : list.length === 0 ? (
        <p id="wayfind-shortlist" tabIndex={-1} className="wf-cl-target wf-cl-empty">{city.name} is a thin market for {cat.label.toLowerCase()} — <a href="/" className="wf-cl-link">Wayfind</a> widens the search honestly and labels every distance.</p>
      ) : (
        <>
          {scope.note ? <p data-landing-scope className="wf-cl-scope">{scope.note}</p> : null}
          <div id="wayfind-shortlist" tabIndex={-1} className="wf-cl-target">
            <RailHeading title="The ranked list" />
          </div>
          <ul className="wf-place-card-list wf-rail" data-rail={`${catSlug}-${citySlug}`} role="region" aria-label={`Ranked ${cat.label.toLowerCase()} in ${city.name}`}>
          {firstGroups.map((g, i) => renderSlot(g, i))}
          </ul>
          {nearbyGroups.length ? (
            <>
              <div data-landing-nearby="">
                <RailHeading title={`Nearby, outside ${city.name}`} />
              </div>
              <ul className="wf-place-card-list wf-rail" data-rail={`${catSlug}-${citySlug}-nearby`} role="region" aria-label={`${cat.label} near ${city.name}, in other towns`}>
                {nearbyGroups.map((g, i) => renderSlot(g, firstGroups.length + i))}
              </ul>
            </>
          ) : null}
          {(() => {
            // Task A (SEO recovery) — plain server-rendered links into the
            // durable /places/{id} pages for ids that are ACTUALLY in this
            // list and ACTUALLY in the durable-eligible set (the same set
            // the sitemap lists). No client JS, no change to the cards
            // above. Zero eligible ids -> render nothing.
            const { ids: navIds, names: navNames } = selectEligiblePlaceLinks(list, eligiblePlaceIds);
            if (!navIds.length) return null;
            return (
              <nav aria-label="Place pages in this list" className="wf-cl-nav">
                <h2 className="wf-cl-h2">Place pages in this list</h2>
                <p className="wf-cl-links wf-cl-links-sm">
                  {navIds.map((id, i) => (
                    <span key={id}>
                      <a href={placePath(id)}>{navNames.get(id)}</a>
                      {i < navIds.length - 1 ? " · " : ""}
                    </span>
                  ))}
                </p>
              </nav>
            );
          })()}
        </>
      )}
      {/* Tours mount ONLY where the tour inventory genuinely matches the page.
          things-to-do: attractions are what Viator sells. beaches: the same
          waterOnly strip already live on /best-beaches/[metro]. Restaurants get
          Order In per card instead (above); nightlife gets NOTHING — a generic
          day-tour rail on a bar page is the entity mismatch we refuse to ship,
          and a wrong recommendation costs more than the click is worth. */}
      {catSlug === "things-to-do" ? <TourStrip lat={city.lat} lng={city.lng} initialItems={railSeeds.tourItems} excludeCodes={railSeeds.railCodes} title={"Book an experience in " + city.name} subtitle="Bookable, top-reviewed things to do nearby — ranked by the same Wayfind Score." /> : null}
      {/* Where to stay (owner 2026-12-16): hotels (Stay22) and, where a verified
          market covers the town, Vrbo homes. Florida things-to-do pages only. */}
      {catSlug === "things-to-do" && city.state === "FL" && cityStay ? <StayNearbyBox href={cityStay.hotels.href} venue={city.name} surface="city_page_stay" contentId={citySlug} homes={cityStay.homes} homesSurface={homesSurfaceFor("city_page_stay")} kicker="Make it a trip" title={`Where to stay in ${city.name}`} cssLoaded /> : null}
      {catSlug === "beaches" ? <TourStrip lat={city.lat} lng={city.lng} initialItems={railSeeds.tourItems} excludeCodes={railSeeds.railCodes} title={"Make it a beach day in " + city.name} subtitle="Bookable on-the-water experiences near these beaches — ranked by the same Wayfind Score." waterOnly /> : null}
      {/* Flying in? (owner 2026-12-16): rental cars and airport rides for the
          airports nearest this Florida city. Things-to-do only, never a list. */}
      {catSlug === "things-to-do" && COVERED_CITIES[citySlug]?.state === "FL" ? <AirportRides airports={nearestAirports(city.lat, city.lng)} surface="city_page_airports" title={"Flying into " + city.name + "?"} /> : null}
      <a href="/" className="wf-cl-cta">See live hours, photos &amp; today&apos;s picks on Wayfind →</a>
      <p className="wf-cl-subnote">Free to start. Your taste stays yours and is never sold.</p>
      <h2 className="wf-cl-h2">More in {city.name}</h2>
      <p className="wf-cl-links">
        {Object.keys(LANDING_CATS).filter((c) => c !== catSlug && landingPair(c, citySlug)).map((c, i, arr) => (<span key={c}><a href={`/${c}/${citySlug}`}>{LANDING_CATS[c].label} in {city.name}</a>{i < arr.length - 1 ? " · " : ""}</span>))}
        {" "}· <a href={`/${catSlug}`}>All Florida {cat.label.toLowerCase()}</a>
        {culture ? <> · <a href={`/culture/${metro}`}>What {culture.title} is known for</a></> : null}
        {nyeRegionLink ? <> · <a href={nyeRegionLink.href} data-landing-nye-region={nyeRegionLink.id}>{nyeRegionLink.label}</a></> : null}
      </p>
      <h2 className="wf-cl-h2">{cat.label} in nearby cities</h2>
      <p className="wf-cl-links">
        {(evergreen ? evergreenSlugsFor(catSlug) : Object.keys(LANDING_CITIES)).filter((c) => c !== citySlug).map((c, i, arr) => (<span key={c}><a href={`/${catSlug}/${c}`}>{(evergreen ? EVERGREEN_CITIES[c] : LANDING_CITIES[c]).name}</a>{i < arr.length - 1 ? " · " : ""}</span>))}
      </p>
      {/* Inbound links INTO the evergreen towns from the established pages of
          the SAME category (only published pairs, via evergreenSlugsFor). Its own
          row because these are not "nearby" to every LANDING_CITIES town. */}
      {!evergreen && evergreenSlugsFor(catSlug).length ? (
        <>
          <h2 className="wf-cl-h2">More Florida {cat.label.toLowerCase()} rankings</h2>
          <p className="wf-cl-links">
            {evergreenSlugsFor(catSlug).map((c, i, arr) => (<span key={c}><a href={`/${catSlug}/${c}`}>{cat.label} in and near {EVERGREEN_CITIES[c].name}</a>{i < arr.length - 1 ? " · " : ""}</span>))}
          </p>
        </>
      ) : null}
      <div style={S.note}>We weigh ratings by review volume, then consider proximity. Rankings are updated daily. Wayfind never sells placement on this list. Wayfind may earn a commission from partner links.</div>
      <div className="wf-cl-actions">
        <a href={"/?intent=" + encodeURIComponent(cat.query + " in " + city.name)} className="wf-cl-link">Personalize this shortlist</a>
        {shareAction}
      </div>
      <NewsletterSignup source="city" region={regionForCity(citySlug)} back={`/${catSlug}/${citySlug}`} style={{ padding: 0 }} />
      {/* The rail intents were reachable from the homepage and nowhere
          else — 0 intent links on every page type, measured. */}
      {/* A rail whose href is a landing category resolves to /<cat>/<citySlug>.
          Every LANDING_CITIES slug publishes all four categories, but an
          evergreen town publishes only its qualifying ones, so drop any rail
          that would link a withheld pair (e.g. /things-to-do/st-augustine). */}
      <DiscoveryPaths region={metro === "orlando" ? "orlando" : "fl"} citySlug={citySlug} cityLabel={city.name} compactStyles
        exclude={RAILS.filter((r) => r && LANDING_CATS[String(r.href || "").slice(1)] && !landingPair(String(r.href).slice(1), citySlug)).map((r) => r.id)} />
      </section>
    </main>
  );
}
