// /stay/[area] — the guest stay guide a vacation rental QR card opens
// (owner request 2026-12-16; why and what it never shows: lib/guestStay.js).
//
// One cached render per area (revalidate below); the only personal bit, the
// ?home= label, is read on the client by StayGreeting. Ranking, cards, tours and
// weekend picks are the same owned-inventory reads /things-to-do/[city] uses, so
// a QR scan never turns into a live Places search.
import { Suspense } from "react";
import { notFound } from "next/navigation.js";
import IconicPlaceCard from "../../components/IconicPlaceCard";
import TourStrip from "../../components/TourStrip";
import { landingRanked, landingRenderedGroups } from "../../../lib/landing.js";
import { LANDING_CITIES } from "../../../lib/landingCities.js";
import { landingRailSeeds } from "../../../lib/landingRails.js";
import { landingCardHref } from "../../../lib/placeCardRoute.js";
import { landingCardPhotoSrc } from "../../../lib/placePhoto.js";
import { readPlaceCardCopy } from "../../../lib/readPlaceCardCopy.js";
import { landingCardLine, landingWhyFits } from "../../../lib/rankingWhy.js";
import { cityWeekendRegion, regionalWeekendPicks } from "../../../lib/regionalWeekend.js";
import { windowRange } from "../../../lib/eventsList.js";
import { readWeekendEvents } from "../../../lib/weekendEventsRead.js";
import { weekendVisit } from "../../../lib/weekendVisit.js";
import { eventCostSummary, eventHoursOnDay } from "../../../lib/eventVisitFacts.js";
import { SITE_URL } from "../../../lib/site";
import { STAY_AREAS, STAY_SECTION_SIZE, stayArea, stayAreaParams } from "../../../lib/guestStay.js";
import StayGreeting from "./StayGreeting.js";
import ShareStay from "./ShareStay.js";
import PhotoCreditLink from "../../components/PhotoCreditLink.js";
import { WF_PLACE_CARD_CSS } from "../../components/css.js";
import { styleHtml } from "../../../lib/styleHtml.js";
import "../../components/wfPlaceCard.css";
import "../../components/cityLanding.css";
import "../stay.css";

export const revalidate = 3600;
export const dynamicParams = false;
export function generateStaticParams() { return stayAreaParams(); }

const LOGO = "/brand/wayfind/logo/wayfind-logo-white-orange-transparent-a.png";

export function generateMetadata({ params }) {
  const area = stayArea(params.area);
  if (!area) return {};
  const title = `Things to do near your stay in ${area.name} | Wayfind`;
  const description = `Your guest guide to ${area.name}: things to do, where to eat, beaches, this weekend's events and tours, picked by Wayfind.`;
  const image = SITE_URL + area.photo.src;
  return {
    title, description,
    // Per-property guide: the indexable version of this content is /things-to-do/[city].
    robots: { index: false, follow: true },
    alternates: { canonical: `${SITE_URL}/things-to-do/${params.area}` },
    openGraph: { title, description, url: `${SITE_URL}/stay/${params.area}`, images: [{ url: image, width: area.photo.width, height: area.photo.height, alt: area.photo.alt }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

function shortDay(dateStr) {
  try { return new Date(dateStr + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }); } catch { return dateStr; }
}

async function weekendFor(slug) {
  const region = cityWeekendRegion(slug);
  if (!region) return null;
  const range = windowRange("this-weekend", new Date());
  try {
    const rows = await readWeekendEvents(range.start, range.end);
    return { region, picks: regionalWeekendPicks(Array.isArray(rows) ? rows : [], region, new Date()).slice(0, 4) };
  } catch (e) {
    return null;
  }
}

// The fields IconicPlaceCard reads, nothing internal (same lean boundary the
// city pages keep for this client component).
function cardPlace(p, cardCategory) {
  const keep = ["id", "place_id", "name", "rating", "reviews", "address", "city", "neighborhood", "types", "primaryType", "primary_type",
    "category", "subcategory", "cuisines", "cuisine", "tags", "status", "businessStatus", "oh", "regularOpeningHours", "utcOffset",
    "utcOffsetMinutes", "lat", "lng", "priceLevel", "price_level", "priceNum", "wfScore", "governed_score", "photoWithheld"];
  const out = { cardCategory };
  for (const k of keep) { const v = p[k]; if (v != null && !(Array.isArray(v) && !v.length)) out[k] = v; }
  const photo = landingCardPhotoSrc(p);
  if (photo) out.photo = photo;
  return out;
}

async function section(catSlug, slug) {
  const list = await landingRanked(catSlug, slug).catch(() => null);
  const groups = landingRenderedGroups(list || []).groups.slice(0, STAY_SECTION_SIZE[catSlug]);
  const places = groups.map((g) => g.place).filter((p) => p && p.id);
  let copy = {};
  if (places.length) {
    try {
      const { lines, facts, summaries, tiers, degraded } = await readPlaceCardCopy(places.map((p) => p.id), { includeSavedSummary: true });
      for (const p of places) copy[p.id] = { line: lines?.[p.id], fact: facts?.[p.id], summary: summaries?.[p.id] || null, tier: tiers?.[p.id] || "wayfind", complete: !degraded };
    } catch (e) { copy = {}; }
  }
  return { places, copy };
}

function CardList({ places, copy, label }) {
  return (
    <ul className="wf-place-card-list">
      {places.map((p, i) => {
        const c = copy[p.id] || {};
        const take = landingCardLine(c.line, p.name) || landingCardLine(landingWhyFits(p, null), p.name) || null;
        return (
          <li className="wf-place-card-slot" key={p.id}>
            <ul className="wf-place-card-slot-list">
              <IconicPlaceCard place={cardPlace(p, label)} rank={i + 1} href={landingCardHref(p)} editorial={take}
                placeFact={c.fact} aiSummary={c.summary} copyResolved={!!c.complete} editorialTier={c.tier || "known"} surface="seo_landing" />
            </ul>
          </li>
        );
      })}
    </ul>
  );
}

export default async function Page({ params }) {
  const slug = params.area;
  const area = stayArea(slug);
  const city = LANDING_CITIES[slug];
  if (!area || !city) notFound();
  const [todo, eat, beaches, weekend, rails] = await Promise.all([
    section("things-to-do", slug),
    section("restaurants", slug),
    section("beaches", slug),
    weekendFor(slug),
    landingRailSeeds({ catSlug: "things-to-do", city, metro: null, railIntent: null }).catch(() => ({})),
  ]);
  const ph = area.photo;
  const jumps = [
    todo.places.length && ["stay-todo", "Things to do"],
    eat.places.length && ["stay-eat", "Where to eat"],
    beaches.places.length && ["stay-beaches", "Beaches"],
    weekend && (weekend.picks.length || weekend.region.eventsHref) && ["stay-weekend", "This weekend"],
    ["stay-tours", "Tours"],
  ].filter(Boolean);
  return (
    <main className="wf-page-canvas wf-cl-page wf-stay" data-stay-area={slug}>
      <style dangerouslySetInnerHTML={styleHtml(WF_PLACE_CARD_CSS)} />
      <header className="wf-stay-hero">
        <img className="wf-stay-hero-img" src={ph.src} width={ph.width} height={ph.height} alt={ph.alt} fetchPriority="high" decoding="async" />
        <div className="wf-stay-hero-shade" aria-hidden="true" />
        <div className="wf-stay-hero-copy">
          <img className="wf-stay-logo" src={LOGO} alt="Wayfind" width="132" height="44" />
          <p className="wf-stay-kicker"><Suspense fallback={<span className="wf-stay-near">Near your stay</span>}><StayGreeting /></Suspense></p>
          <h1 className="wf-stay-title">Welcome to {area.name}</h1>
          <p className="wf-stay-line">{area.line}</p>
        </div>
        <p className="wf-stay-credit">
          Photo: <PhotoCreditLink href={ph.creditHref} rel="nofollow">{ph.credit}</PhotoCreditLink>, <PhotoCreditLink href={ph.licenseUrl} rel="nofollow license">{ph.license}</PhotoCreditLink>
        </p>
      </header>

      <section className="wf-cl-wrap wf-stay-wrap">
        <nav aria-label="Jump to" className="wf-stay-jumps">
          {jumps.map(([id, label]) => <a key={id} href={`#${id}`} className="wf-stay-jump">{label}</a>)}
        </nav>
        <p className="wf-stay-intro">A short list of the best nearby options, ranked by Wayfind on ratings and review volume. Nobody pays to be on it. Pick what fits your day.</p>

        {todo.places.length ? (<>
          <h2 id="stay-todo" className="wf-cl-h2 wf-cl-target">Things to do near you</h2>
          <CardList places={todo.places} copy={todo.copy} label="Things to Do" />
        </>) : null}

        {weekend && (weekend.picks.length || weekend.region.eventsHref) ? (
          <section id="stay-weekend" className="wf-cl-weekend wf-cl-target" aria-labelledby="stay-weekend-h">
            <div className="wf-cl-kicker">This weekend</div>
            <h2 id="stay-weekend-h" className="wf-cl-weekend-h2">What's on around {weekend.region.name}</h2>
            {weekend.picks.length ? (
              <ul className="wf-cl-weekend-list">
                {weekend.picks.map(({ event, day, href, label }) => (
                  <li key={href} className="wf-cl-weekend-item">
                    <span className="wf-cl-weekend-cat">{label}{event.city ? ` · ${event.city}` : ""}</span>
                    <h3 className="wf-cl-weekend-h3"><a href={href}>{event.event_name}</a></h3>
                    <p className="wf-cl-weekend-meta">{shortDay(day)} · {weekendVisit(event, day)?.hours || eventHoursOnDay({ ...event, occurrence_dates: [day] }, day) || "Check hours"} · {weekendVisit(event, day)?.price || eventCostSummary(event)}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="wf-cl-weekend-sub">Nothing verified for this weekend yet. The full list updates as events are confirmed.</p>}
            {weekend.region.eventsHref ? <p className="wf-cl-weekend-all"><a href={weekend.region.eventsHref} className="wf-cl-link-tap">Everything on this weekend →</a></p> : null}
          </section>
        ) : null}

        {eat.places.length ? (<>
          <h2 id="stay-eat" className="wf-cl-h2 wf-cl-target">Where to eat</h2>
          <CardList places={eat.places} copy={eat.copy} label="Restaurants" />
        </>) : null}

        {beaches.places.length ? (<>
          <h2 id="stay-beaches" className="wf-cl-h2 wf-cl-target">Beaches</h2>
          <CardList places={beaches.places} copy={beaches.copy} label="Beaches" />
        </>) : null}

        <div id="stay-tours" className="wf-cl-target">
          <TourStrip lat={city.lat} lng={city.lng} initialItems={rails.tourItems} excludeCodes={rails.railCodes} title={"Book a tour or experience near " + area.name} subtitle="Top reviewed, bookable experiences nearby. Free cancellation varies by tour." />
        </div>

        <div className="wf-stay-actions">
          <a href={`/plan-my-day?from=stay&area=${encodeURIComponent(slug)}`} className="wf-cl-cta">Plan my day in {area.name} →</a>
          <ShareStay title={`Things to do near our stay in ${area.name}`} />
        </div>
        <p className="wf-stay-more">
          More: <a href={`/things-to-do/${slug}`}>All things to do</a> · <a href={`/restaurants/${slug}`}>All restaurants</a> · <a href={`/beaches/${slug}`}>All beaches</a>
          {Object.keys(STAY_AREAS).filter((s) => s !== slug).length ? <> · Nearby: {Object.keys(STAY_AREAS).filter((s) => s !== slug).map((s, i, a) => <span key={s}><a href={`/stay/${s}`}>{STAY_AREAS[s].name}</a>{i < a.length - 1 ? ", " : ""}</span>)}</> : null}
        </p>
        <p className="wf-stay-note">Wayfind ranks places on merit and never sells placement. Wayfind may earn a commission from tour and ticket links, at no extra cost to you.</p>
      </section>
    </main>
  );
}
