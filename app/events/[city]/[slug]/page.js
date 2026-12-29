// Events pipeline integrity, Phases 2-3 (EVENTS_PIPELINE_DIAGNOSIS.md) —
// the internal event detail page, and the preferred primary destination
// for every event from a resolvable provider. Server-rendered from a fresh
// by-id provider lookup (lib/eventResolve.js) so a shared or reloaded URL
// shows real, current data; an id that no longer resolves 404s via
// notFound() — never a silent redirect to the homepage. This implements
// the /events/[city]/[event-slug] leg of the audit prompt's URL scheme.
import EventSignIn from "../../../components/EventSignIn.js";
import EventPlacePhoto from "../../../components/EventPlacePhoto.js";
import { EventHeroPhotoProvider, EventHeroCredit } from "../../../components/EventHeroPhotoContext.js";
import { loadEventHeroPhoto } from "../../../../lib/eventHeroPhotoServer.js";
import { eventImageIsVenue } from "../../../../lib/eventImageProvenance.js";
import EventDetailShell from "../../../components/EventDetailShell.js";
import EventSectionNav from "../../../components/EventSectionNav.js";
import EventExperienceStyles from "../../../components/EventExperienceStyles.js";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { resolveEventById, idFromSlug } from "../../../../lib/eventResolve.js";
import { isTicketmasterFamily, isFeverUrl, feverOutUrl } from "../../../../lib/affiliates.js";
import { isEventWindow, EVENT_WINDOWS, windowRange, filterByWindow, spreadAcrossDays } from "../../../../lib/eventsList.js";
import { fitSeoTitle } from "../../../../lib/seoTitleFit.js";
import { LANDING_CITIES } from "../../../../lib/landing.js";
import { cityListFeedQuery } from "../../../../lib/eventsFeedKey.js";
import TicketButton from "./TicketButton.js";
import { ticketDecisionLine } from "../../../../lib/ticketDecisionLine.js";
import { upcomingListedDays } from "../../../../lib/eventStaySchedule.js";
import { siteTodayStr } from "../../../../lib/siteTime.js";
import { easternEndMs } from "../../../../lib/feedbackQueue.js";
import { FeedbackSlot } from "../../../components/FeedbackSlot.js";
import { addressLine, appleDirectionsUrl, websiteUrl } from "../../../../lib/placeWhere.js";
import { eventPairings, pairingHref } from "../../../../lib/eventPairings.js";
import { timeEventPairings } from "../../../../lib/eventOutingTiming.js";
import { anchorEventVenue } from "../../../../lib/venueAnchor.js";
import EventWhere from "../../../components/EventWhere.js";
import StayNearbyStrip from "../../../components/StayNearbyStrip.js";
import { stayOptions, homesSurfaceFor } from "../../../../lib/stayNearby.js";
import EventStory from "./EventStory.js";
import EventPlan from "./EventPlan.js";
import EventActions from "./EventActions.js";
import { eventStoryEvidence, eventStoryFallback } from "../../../../lib/eventStory.js";
import RailCard, { RailDots, RailNav } from "../../../components/RailCard.js";
import { WF_PLACE_CARD_CSS } from "../../../components/css.js";
import ShareButton from "../../../components/ShareButton.js";
import { pageShareUrl } from "../../../../lib/pageShareUrl.js";
import { eventPlaceholder } from "../../../../lib/eventPlaceholder.js";
import { providerEventJsonLd } from "../../../../lib/providerEventJsonLd.js";
import { applyStoredStartCorrection } from "../../../../lib/eventStartRefresh.js";
import { styleHtml } from "../../../../lib/styleHtml.js";
import { weekendVisit, showCalendar } from "../../../../lib/weekendVisit.js";
import { eventCostSummary, eventHoursOnDay, eventMonthDay } from "../../../../lib/eventVisitFacts.js";
import { eventInWeekendRegion, regionalWeekendPicks, weekendRegion } from "../../../../lib/regionalWeekend.js";
import { readWeekendEvents } from "../../../../lib/weekendEventsRead.js";
import NewsletterSignup from "../../../components/NewsletterSignup";
import { regionForCity } from "../../../../lib/newsletter.js";
import EventFaq from "../../../components/EventFaq.js";
import SaveToCalendar from "../../../components/SaveToCalendar.js";
import { buildEventFaq, eventFaqKind } from "../../../../lib/eventFaq.js";
import { reminderFactsFor } from "../../../../lib/eventReminderFacts.js";
import EventAlertSignup from "../../../components/EventAlertSignup.js";
import EventNearbyPicks from "../../../components/EventNearbyPicks.js";
import { loadEventNearbyPicks, loadEndedEventStillOn, eventMoreIntro, EVENT_MORE_HEADING, EVENT_MORE_SURFACE, EVENT_MORE_MAX, EVENT_SHELF_MIN } from "../../../../lib/eventNearbyPicks.js";
import EventTonightNearby from "../../../components/EventTonightNearby.js";
import { loadEventTonightNearby } from "../../../../lib/eventTonightNearby.js";
import { loadPartnerRates } from "../../../../lib/partnerRatesServer.js";
import { EVENT_PAGE_NEARBY_DEPS } from "../../../../lib/eventPageCatalog.js";
import PlanWithFriends from "../../../components/PlanWithFriends.js";
import EventNextSteps from "../../../components/EventNextSteps.js";
import { forrestFrankShow } from "../../../../lib/forrestFrank2027.js";
import { ticketmasterSnapshot } from "../../../../lib/eventAlerts.js";
import { optimizeLocalPhotoSrc } from "../../../../lib/startImageUrl.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CANON = "https://www.gowayfind.com";

// v5.62 (audit Phase 5): the [slug] segment is shared — a known time-window
// slug (this-weekend/tonight/this-month) renders the server-side event LIST
// for the city; anything else is an event-detail id (below). Two dynamic
// params can't share a route position in Next, so they branch here.

async function fetchCityEvents(citySlug) {
  const city = LANDING_CITIES[citySlug];
  if (!city) return null;
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") || h.get("host");
    const proto = h.get("x-forwarded-proto") || (host && host.startsWith("localhost") ? "http" : "https");
    const base = host ? `${proto}://${host}` : CANON;
    // v6.55: the cacheable GET twin (indexable pages must never let crawl
    // traffic trigger live provider aggregations — the edge answers repeats).
    // The query comes from lib/eventsFeedKey.js so the Ticketmaster detail
    // fallback derives the exact feed cache key this request writes.
    const q = cityListFeedQuery(city);
    const r = await fetch(`${base}/api/events?lat=${q.lat}&lng=${q.lng}&radius=${q.radius}&city=${encodeURIComponent(q.city)}`, {
      next: { revalidate: 900 },
    });
    if (!r.ok) return { city, events: [] };
    const data = await r.json();
    return { city, events: (data && Array.isArray(data.events) ? data.events : []).filter((e) => e && e.dest) };
  } catch (e) {
    return { city, events: [] };
  }
}

function fmtDate(dateStr, timeStr) {
  try {
    const d = new Date(dateStr + "T" + (timeStr ? timeStr.slice(0, 5) : "12:00") + ":00");
    const date = d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
    if (!timeStr) return date;
    const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    return `${date} · ${time}`;
  } catch { return dateStr; }
}

async function getEvent(params) {
  const id = idFromSlug(params.slug);
  if (!id) return null;
  const e = await resolveEventById(id);
  // The by-id Ticketmaster read above is already live. One stored start
  // correction still applies when that feed's clock is the placeholder.
  // The helper may replace the clock and title. A null result is not a
  // missing event: notFound() stays reserved for an id that did not resolve.
  //
  // 2026-10-22 — a Ticketmaster venue point is a ZIP/city centroid often
  // enough (Tropicana Field 3.5 km off) that everything this page ranks from
  // it was wrong. When Wayfind owns the venue's row, anchor the event on it
  // BEFORE picks, stays and the plan are computed (lib/venueAnchor.js: strict
  // name, 30 km, unique; fails closed to the row as resolved). It lives here,
  // not in the resolver, so the resolver's provider-authority contract (one
  // read, never a stale fallback) stays exactly as locked.
  return anchorEventVenue(applyStoredStartCorrection(e) || e);
}

export async function generateMetadata({ params }) {
  params = await params;
  if (isEventWindow(params.slug)) {
    const city = LANDING_CITIES[params.city];
    if (!city) return { title: "Events · Wayfind", robots: { index: false, follow: true } };
    const win = EVENT_WINDOWS[params.slug];
    const region = weekendRegion(params.city, params.slug);
    const heading = region
      ? `Things to Do in ${region.name} This Weekend`
      : params.slug === "this-weekend"
        ? `Things to Do in ${city.name}, ${city.state} This Weekend`
        : params.slug === "tonight"
          ? `Things to Do Tonight in ${city.name}, ${city.state}: Events`
          : `Events ${win.title} in ${city.name}, ${city.state}: Live Picks`;
    const shortHeading = region ? `Things to Do in ${region.name} This Weekend` : params.slug === "this-weekend" ? `Things to Do in ${city.name} This Weekend` : params.slug === "tonight" ? `Events Tonight in ${city.name}, ${city.state}` : `Events ${win.title} in ${city.name}`;
    // One title experiment. Keep Tampa and other regions as comparisons.
    const range = params.city === "sarasota" && params.slug === "this-weekend" && region
      ? windowRange(params.slug, new Date()) : null;
    const dates = range && (range.start === range.end ? eventMonthDay(range.start)
      : eventMonthDay(range.start) + "–" + (range.start.slice(0, 7) === range.end.slice(0, 7)
        ? Number(range.end.slice(-2)) : eventMonthDay(range.end)));
    const title = dates
      ? fitSeoTitle([region.name + " This Weekend, " + dates, heading, shortHeading], { budget: 50 })
      : fitSeoTitle([heading, shortHeading], { budget: 50 });
    const description = region
      ? `Plan this weekend in ${region.name}: verified local event picks, free options and family outings with start times, admission and parking.`
      : `Concerts, live sports, festivals and things to do ${win.label.toLowerCase()} in ${city.name}, ${city.state}: verified local events with start times, venues and tickets.`;
    const ogImg = `${CANON}/api/og?t=${encodeURIComponent(heading)}&loc=${encodeURIComponent((region?.name || city.name) + ", " + city.state)}`;
    return {
      title, description,
      alternates: { canonical: `${CANON}/events/${params.city}/${params.slug}` },
      openGraph: { title, description, url: `${CANON}/events/${params.city}/${params.slug}`, type: "website", images: [{ url: ogImg, width: 1200, height: 630 }] },
      twitter: { card: "summary_large_image", title, description, images: [ogImg] },
      // v6.55 (owner, 2026-07-22): the evergreen WINDOW LISTS enter the index —
      // stable URLs, SSR'd real inventory, ItemList+Event schema. Dated event
      // DETAIL pages stay noindexed below (infinite, rotting inventory).
      robots: { index: true, follow: true },
    };
  }
  const e = await getEvent(params);
  if (!e) return { title: "Event not found · Wayfind", robots: { index: false, follow: true } };
  const where = [e.venue, e.city].filter(Boolean).join(", ");
  const story = eventStoryFallback(e);
  const ogTitle = `${e.name} · Wayfind Events`;
  const ogDesc = `${e.name} on ${fmtDate(e.date, e.time)}`;
  // v9 (owner, 2026-09-23): "everything on wayfind that is sharable looks
  // premium." This used to point straight at e.image (an aggregator-supplied
  // photo, no width/height, and no openGraph.images key at all — so no
  // twitter card either — when it was absent). The hero route resolves an
  // OWNED, consent-cleared photo for this event id when one exists
  // (lib/eventPhotos.js — none of this live aggregator's ids match that
  // curated registry today, so this always lands on the typographic
  // fallback for now) and otherwise falls back to a card carrying this
  // event's own name and venue, never a hole and never an unlicensed photo.
  const og = `${CANON}/api/og/hero?kind=event&id=${encodeURIComponent(e.id)}`
    + `&t=${encodeURIComponent(e.name)}&cat=Event&loc=${encodeURIComponent(where || e.city || "")}`;
  return {
    title: `${e.name}${where ? " at " + where : ""} · Wayfind Events`,
    description: `${story.whyGo} ${e.name} is scheduled for ${fmtDate(e.date, e.time)}${where ? " at " + where : ""}.`,
    alternates: { canonical: `${CANON}/events/${params.city}/${params.slug}` },
    openGraph: { title: ogTitle, description: ogDesc, images: [{ url: og, width: 1200, height: 630, type: "image/jpeg", alt: ogTitle }] },
    twitter: { card: "summary_large_image", title: ogTitle, description: ogDesc, images: [og] },
    robots: { index: false, follow: true }, // noindex until the owner decides event pages should enter the crawl budget (infinite, dated inventory)
  };
}

// "20:08:00" -> "8:08 PM". The card used to print the raw 24-hour feed value.
function fmtClock(timeStr) {
  const m = String(timeStr || "").match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = Number(m[1]);
  if (h > 23) return null;
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
}

function fmtDay(dateStr) {
  try { return new Date(dateStr + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }); } catch { return dateStr; }
}

// A list item is a full Event when the row supports one, else a plain
// url ListItem (valid on its own; never an Event missing its location).
function listEventItem(e) {
  const url = e.destKind === "internal" ? `${CANON}${e.dest}` : e.dest;
  if (e.windowAvailability) return { name: e.name, url };
  const item = providerEventJsonLd(e, { pageUrl: url });
  return item ? { item } : { name: e.name, url };
}

async function EventListPage({ params }) {
  const win = EVENT_WINDOWS[params.slug];
  const region = weekendRegion(params.city, params.slug);
  const now = new Date();
  const range = windowRange(params.slug, now);
  const [res, curated] = await Promise.all([
    fetchCityEvents(params.city),
    region ? readWeekendEvents(range.start, range.end).catch((error) => {
      console.error("Regional weekend picks unavailable", params.city, error);
      return null;
    }) : null,
  ]);
  if (!res) notFound();
  const { city } = res;
  const picks = curated ? regionalWeekendPicks(curated, region, now) : [];
  const pickSlugs = new Set(picks.map(({ href }) => href));
  const heading = region ? `Things to Do in ${region.name} This Weekend` : params.slug === "this-weekend" ? `Things to Do in ${city.name}, ${city.state} This Weekend` : `Events ${win.title} in ${city.name}, ${city.state}`;
  const dateLabel = range.start === range.end ? fmtDay(range.start) : `${fmtDay(range.start)} to ${fmtDay(range.end)}`;
  // Every day in the window gets a slot before any day gets a second one
  // (a plain slice(0, 60) of the date-ordered feed made this-month == this-weekend).
  const events = spreadAcrossDays(filterByWindow(res.events, params.slug, now).filter((event) =>
    !pickSlugs.has(event.dest) && (!region || eventInWeekendRegion(event, region))), 60);
  const A = "#2EC9A6";
  const canonBase = `${CANON}/events/${params.city}/${params.slug}`;
  // ItemList + per-item Event schema (Phase 5). Only real, validated events.
  const listElements = [...picks.map(({ event, href }, i) => ({
    "@type": "ListItem", position: i + 1, name: event.event_name, url: `${CANON}${href}`,
  })), ...events.map((e, i) => ({
    "@type": "ListItem", position: picks.length + i + 1,
    ...listEventItem(e),
  }))];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: heading,
    url: canonBase,
    numberOfItems: listElements.length,
    itemListElement: listElements,
  };
  const collectionLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": canonBase,
    url: canonBase,
    name: heading,
    isPartOf: { "@type": "WebSite", name: "Wayfind", url: CANON },
  };
  // 2026-11-27: the trail Google shows above the result (Wayfind > Events >
  // this list). /events/<city> itself redirects, so the list is level 3.
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Wayfind", item: CANON },
      { "@type": "ListItem", position: 2, name: "Events", item: `${CANON}/events` },
      { "@type": "ListItem", position: 3, name: heading, item: canonBase },
    ],
  };
  return (
    <div className="wf-page-canvas" style={{ background: "#0D1117", minHeight: "100dvh", color: "#CBD5E1", fontFamily: "var(--wf-sans)" }}>
      <style dangerouslySetInnerHTML={styleHtml(WF_PLACE_CARD_CSS)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionLd).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd).replace(/</g, "\\u003c") }} />
      <div style={{ maxWidth: 720, margin: "0 auto", padding: "20px 20px 48px" }}>
        <a href="/events" style={{ color: A, fontWeight: 800, textDecoration: "none", fontSize: 13.5 }}>‹ All events</a>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: "#F1F5F9", lineHeight: 1.2, margin: "16px 0 4px" }}>{heading}</h1>
        {region ? (
          <p style={{ fontSize: 14, color: "#CBD5E1", lineHeight: 1.6, marginBottom: 8 }}>
            <strong>{dateLabel}</strong> · {region.cities}. Pick an outing and check the time, admission and parking before you go.
          </p>
        ) : (
          <p style={{ fontSize: 14, color: "#94A3B8", lineHeight: 1.6, marginBottom: 8 }}>Concerts, games, festivals and things to do {win.label.toLowerCase()} near {city.name} — real, bookable events ranked by Wayfind.</p>
        )}
        <div style={{ margin: "4px 0 10px" }}>
          <ShareButton
            url={pageShareUrl(`/events/${params.city}/${params.slug}`)}
            title={heading}
            text={heading}
            label="Share"
            tone="dark"
            event="page_share"
            meta={{ surface: "events_window", city: params.city, window: params.slug, placement: "header" }}
          />
        </div>
        {/* Time-window nav (durable, shareable URLs). */}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "6px 0 18px" }}>
          {Object.keys(EVENT_WINDOWS).map((w) => (
            <a key={w} href={`/events/${params.city}/${w}`} style={{ padding: "7px 14px", borderRadius: 999, fontSize: 13, fontWeight: 700, textDecoration: "none", border: `1px solid ${w === params.slug ? A : "#263041"}`, color: w === params.slug ? "#0D1117" : "#CBD5E1", background: w === params.slug ? A : "transparent" }}>{EVENT_WINDOWS[w].label}</a>
          ))}
        </div>
        {region && (
          <section aria-labelledby="weekend-picks-title" style={{ margin: "24px 0 28px" }}>
            <h2 id="weekend-picks-title" style={{ fontSize: 20, color: "#F1F5F9" }}>Weekend picks</h2>
            {picks.length ? (
              <ul style={{ padding: 0, listStyle: "none" }}>
                {picks.map(({ event, day, href, label }) => (
                  <li key={href} style={{ borderTop: "1px solid #263041", padding: "12px 0" }}>
                    <span style={{ color: A, fontWeight: 700, fontSize: 13 }}>{label} · {event.city}</span>
                    <h3 style={{ fontSize: 17, lineHeight: 1.4, margin: "2px 0" }}>
                      <a href={href} style={{ color: "#F1F5F9", display: "inline-flex", alignItems: "center", minHeight: 44 }}>{event.event_name}</a>
                    </h3>
                    <p style={{ margin: "0 0 6px", fontSize: 14 }}>{event.card_hook}</p>
                    <p style={{ margin: 0, color: "#A8B6CA", fontSize: 13, lineHeight: 1.6 }}>
                      {fmtDay(day)} · {weekendVisit(event, day)?.hours || eventHoursOnDay({ ...event, occurrence_dates: [day] }, day) || "Check hours"} · {weekendVisit(event, day)?.price || eventCostSummary(event)}
                    </p>
                    {event.parking_tip && <p style={{ margin: "4px 0 0", fontSize: 13 }}>{event.parking_tip}</p>}
                  </li>
                ))}
              </ul>
            ) : <p>{curated ? "More verified picks will appear here as dates are announced." : "The shortlist is temporarily unavailable."}</p>}
            <a href={region.guide} style={{ color: A, fontWeight: 700 }}>More things to do in {region.name}</a>
          </section>
        )}
        {events.length === 0 && !picks.length ? (
          <div style={{ textAlign: "center", padding: "48px 16px", color: "#94A3B8" }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: "#CBD5E1" }}>No events {win.label.toLowerCase()} in {city.name} yet</div>
            <p style={{ fontSize: 13.5, margin: "8px auto 16px", maxWidth: 360, lineHeight: 1.55 }}>We searched {range.start === range.end ? "today" : `${fmtDay(range.start)} – ${fmtDay(range.end)}`}. Try another window or browse everything nearby.</p>
            <a href="/events" style={{ display: "inline-block", background: A, color: "#0D1117", fontWeight: 800, fontSize: 14, borderRadius: 12, padding: "11px 20px", textDecoration: "none" }}>Browse all events</a>
          </div>
        ) : events.length ? (
          <div>
            <RailNav railId={`event-window-${params.city}-${params.slug}`} count={events.length} total={events.length} unit="events" />
            <div className="wf-rail" data-rail={`event-window-${params.city}-${params.slug}`} role="region" tabIndex={0} aria-label={`Events ${win.label.toLowerCase()} in ${city.name}`}>
            {events.map((e, idx) => {
              const internal = e.destKind === "internal";
              // A Fever page leaves through Fever's Impact link (owner 2026-12-18).
              const fever = !internal && isFeverUrl(e.dest);
              const out = fever ? feverOutUrl(e.dest, "events_window") : e.dest;
              const visit = internal ? weekendVisit(e, e.date) : null;
              const calendar = showCalendar(e);
              // Preserve explicit times and all-day listings. Supplement only missing hours.
              const when = {
                label: fmtDay(e.date).toUpperCase(),
                value: fmtClock(e.time) || (e.allDay ? "All day" : "Check times"),
                tone: "later",
              };
              if (when.value === "Check times") {
                if (visit?.hours) when.value = visit.hours;
                else if (calendar) when.value = "Select a time";
              }
              const actionLabel = e.windowAvailability === "sold_out" ? "Sold out" : e.windowAvailability === "off_sale" ? "Off sale" :
                e.windowSeries && e.ticketed ? "See showtimes" : e.ticketed ? "Get tickets ↗" : "Explore event";
              // 2026-10-08 (owner): no stock photo stands in for an event.
              const image = e.image || "";
              const cardPhoto = image ? optimizeLocalPhotoSrc(image, { width: 640, quality: 65 }) : "";
              return <RailCard
                key={e.id}
                photo={cardPhoto}
                photoFallback={cardPhoto && cardPhoto !== image ? image : undefined}
                eagerMedia={idx === 0}
                mediaPriority={idx === 0 ? "high" : "low"}
                placeholder={eventPlaceholder(e.segment || e.genre || "events", e)}
                title={e.name}
                eyebrow="Event"
                when={when}
                facts={[e.venue || city.name, visit?.price || e.price || null].filter(Boolean)}
                href={out}
                external={!internal}
                actionItem={{ id: e.id, type: "event", title: e.name, image, url: e.dest, provider: e.source || null }}
                cta={calendar && !e.ticketed
                  ? { label: "Official schedule ↗", href: calendar, external: true, sponsored: false }
                  : { label: actionLabel, href: out, external: !internal, sponsored: e.ticketed || fever }}
                ariaLabel={`Open ${e.name}`}
              />;
            })}
            </div>
            <RailDots railId={`event-window-${params.city}-${params.slug}`} count={events.length} />
            {events.some(e => e.ticketed && showCalendar(e)) && (
              <details style={{ marginTop: 14 }}>
                <summary style={{ cursor: "pointer", minHeight: 44 }}>Official show calendars</summary>
                {events.filter(e => e.ticketed && showCalendar(e)).map(e => (
                  <a key={e.id} href={showCalendar(e)} style={{ display: "flex", alignItems: "center", minHeight: 44, color: A }}>
                    {e.name} · {fmtDay(e.date)} ↗
                  </a>
                ))}
              </details>
            )}
          </div>
        ) : null}
        <section aria-label={`More ways to explore ${city.name}`} data-event-window-links="" style={{ margin: "20px 0 0", display: "flex", flexWrap: "wrap", gap: "4px 16px", fontSize: 14 }}>
          <a href={`/things-to-do/${params.city}`} style={{ color: A, fontWeight: 700, display: "inline-flex", alignItems: "center", minHeight: 44 }}>Best things to do in {city.name}, any weekend</a>
          <a href={`/restaurants/${params.city}`} style={{ color: A, fontWeight: 700, display: "inline-flex", alignItems: "center", minHeight: 44 }}>Restaurants in {city.name}</a>
          <a href="/florida/this-weekend" style={{ color: A, fontWeight: 700, display: "inline-flex", alignItems: "center", minHeight: 44 }}>This weekend across Florida</a>
          <a href="/grand-openings" style={{ color: A, fontWeight: 700, display: "inline-flex", alignItems: "center", minHeight: 44 }}>Florida grand openings</a>
          <a href="/guides" style={{ color: A, fontWeight: 700, display: "inline-flex", alignItems: "center", minHeight: 44 }}>Local Florida guides</a>
        </section>
        <NewsletterSignup source="events_list" region={regionForCity(params.city)} back={`/events/${params.city}/${params.slug}`} style={{ padding: 0 }} />
        <div style={{ marginTop: 18, fontSize: 11.5, color: "#64748B" }}>Every listing is a real, validated event — no dead links, no past dates. Times can change; confirm before you go.</div>
      </div>
    </div>
  );
}

// 2026-10-22 — WHERE THE POINT CAME FROM decides whether the browser map may
// move it. Ticketmaster venue records often carry a ZIP/city centroid
// (Tropicana Field sat 3.5 km south of the stadium; 51 of 146 live Florida
// venues are over 150 m off), so their point is a "provider" hint that
// lib/appleVenueLocation.js verifies against Apple before the pin, the
// parking search and the walk/drive links are drawn. Staples (ls_*) carry
// owner-set coordinates and stay "verified": never queried, never moved.
function eventLocationTrust(e) {
  // No venue name, or a placeholder ("TBA"), gives Apple nothing to match:
  // the page would otherwise search the CITY name as a venue.
  if (!e || e.source !== "Ticketmaster" || !String(e.venue || "").trim() || /^(tba|tbd|to be announced|to be determined)\b/i.test(String(e.venue).trim())) return { trust: "verified" };
  return { trust: "provider", street: e.address || "", city: e.city || "", state: e.stateCode || e.state || "", segment: e.segment || "" };
}

export default async function EventPage({ params }) {
  params = await params;
  if (isEventWindow(params.slug)) return EventListPage({ params });
  const resolved = await getEvent(params);
  if (!resolved) notFound();
  const show = forrestFrankShow(resolved);
  const e = show ? {
    ...resolved,
    address: show.streetAddress,
    stateCode: "FL",
    postalCode: show.postalCode,
    driving_destination: { venue: show.venue, address: show.fullAddress },
    price: null,
  } : resolved;
  const cancelled = /cancelled|canceled|postponed/i.test(e.status || "");
  const where = [e.venue, e.city].filter(Boolean).join(", ");
  // v8.88 — ONE RULE FOR WHERE (lib/placeWhere.js). This built a Maps SEARCH
  // on the string `venue + " " + city` while the row it was describing already
  // carried `address`, `lat` and `lng` from the provider — so the most precise
  // fields on the object were the ones the link ignored, and the reader landed
  // on a search result they then had to tap Directions on themselves.
  //
  // maps/dir instead of maps/search removes that second tap; the ladder in
  // placeWhere picks the exact destination, and returns null when the row
  // genuinely cannot name one, in which case no button renders at all.
  //
  // 2026-09-08 — Apple, permanently (owner). The in-page map is Apple MapKit
  // (#1144); the outbound link now is too, so the event surface is one map
  // vocabulary end to end. Same ladder, same null-means-no-button rule.
  const mapsUrl = appleDirectionsUrl(e);
  const streetLine = show?.fullAddress || addressLine(e);
  // Pass the official URL. TicketButton wraps Ticketmaster-family through
  // /api/ticketmaster/go so the Impact URL never sits in the DOM (founder P0).
  const external = e.url || null;
  // v8.99 — the "Official site" button in <EventWhere>. A Ticketmaster-family
  // URL is an AFFILIATE destination and must only ever leave through
  // TicketButton's /api/ticketmaster/go wrapper (founder P0 above), so it is
  // never handed to the plain website button; the organiser sites the local
  // seeds carry (frrm.org, mywatersideplace.com) are.
  // A Fever page leaves through Fever's Impact link here too (owner 2026-12-18).
  const siteRaw = external && !isTicketmasterFamily(external) ? websiteUrl({ url: external }) : null;
  const site = siteRaw ? feverOutUrl(siteRaw, "event_detail_site") : null;
  // Ranked nearby places for the map pins + numbered cards — [] when there is
  // nothing honestly nearby (lib/eventPairings.js), and then no shelf at all.
  const lat = e.lat == null || e.lat === "" ? NaN : Number(e.lat);
  const lng = e.lng == null || e.lng === "" ? NaN : Number(e.lng);
  // Hotels + Vrbo homes right under the ticket button (owner 2026-12-16).
  const stayTop = cancelled ? null : stayOptions({
    surface: "event_page_stay_top", homesSurface: homesSurfaceFor("event_page_stay_top"), content: e.id,
    start: e.date, end: e.end_date || e.endDate || null,
    lat: Number.isFinite(lat) ? lat : null, lng: Number.isFinite(lng) ? lng : null,
    address: [e.venue || e.city || "", streetLine].filter(Boolean).join(", "), city: e.city,
  });
  // name/date/time/segment/genre feed lib/eventOuting.js's classifyEvent so
  // the picks below are BEFORE/AFTER this specific event (a symphony, a
  // ballgame, a kids' matinee), not a generic top-rated shelf near the point.
  const picks = Number.isFinite(lat) && Number.isFinite(lng)
    ? timeEventPairings(e, await eventPairings({ lat, lng, city: e.city, place_id: e.place_id || e.placeId, name: e.name, date: e.date, time: e.time, segment: e.segment, genre: e.genre }, {}).catch(() => [])).map((p) => ({ ...p, href: pairingHref(p) }))
    : [];
  // Things to book nearby (owner 2026-12-11, every event page): up to three
  // picks from the approved ticket partners (lib/eventNearbyPicks.js). [] on
  // a failed read, a cancelled event or no point, and then no section.
  const eventDay = (v) => (/^\d{4}-\d{2}-\d{2}/.test(String(v || "")) ? String(v).slice(0, 10) : null);
  const nearbyPicks = (!cancelled && Number.isFinite(lat) && Number.isFinite(lng)
    ? await loadEventNearbyPicks({ id: e.id, city: e.city, slug: params.slug, start_date: eventDay(e.date), end_date: eventDay(e.end_date || e.endDate) }, { lat, lng }, siteTodayStr(), EVENT_PAGE_NEARBY_DEPS)
    : null) || [];
  // A thin partner shelf shows the wider list instead (official ticket pages
  // and database events too), the same rule as /florida-events/[slug].
  const morePicks = (!cancelled && Number.isFinite(lat) && Number.isFinite(lng) && nearbyPicks.length < EVENT_SHELF_MIN
    ? await loadEndedEventStillOn({ id: e.id, city: e.city, slug: params.slug, start_date: eventDay(e.date), end_date: eventDay(e.end_date || e.endDate) }, { lat, lng }, siteTodayStr(), { surface: EVENT_MORE_SURFACE, max: EVENT_MORE_MAX, ...EVENT_PAGE_NEARBY_DEPS })
    : null) || [];
  const showMore = morePicks.length > nearbyPicks.length;
  const shelfPicks = showMore ? morePicks : nearbyPicks;
  // More near here tonight (owner, voice 2026-12-23): up to three real next
  // steps for the event's night, right under When and Where (lib/eventTonightNearby.js).
  const tonightRow = cancelled ? null : await loadEventTonightNearby({
    event: {
      city: e.city, name: e.name, id: e.id, slug: params.slug,
      start_date: eventDay(e.date), end_date: eventDay(e.end_date || e.endDate),
      start_time: e.time || null, end_time: e.end_time || e.endTime || null,
    },
    at: Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null,
    today: siteTodayStr(), pairings: picks, rates: await loadPartnerRates(),
    exclude: (Array.isArray(shelfPicks) ? shelfPicks : []).map((p) => p && p.name).filter(Boolean),
  }, EVENT_PAGE_NEARBY_DEPS);
  // A Google place hero photo is read here, free and bounded, so it is in the
  // first HTML (lib/eventHeroPhotoServer.js). null keeps the browser lookup.
  const heroPhoto = e.image ? await loadEventHeroPhoto(e.image) : null;
  const storyEvent = eventStoryEvidence(e);
  const initialStory = show ? {
    whyGo: "Forrest Frank headlines The Jesus Generation World Tour with Phil Wickham and Chris Tomlin.",
    expect: "Doors open at 5 p.m. Eastern. The concert starts at 7 p.m. Eastern.",
  } : eventStoryFallback(storyEvent);
  const organizerNotes = String(e.description || "").slice(0, 600).trim();
  // One builder for provider Event markup (lib/providerEventJsonLd.js): full
  // PostalAddress, real end/price only, url = this page. null (no place or no
  // start) publishes nothing rather than a broken Event.
  const jsonLd = providerEventJsonLd(e, { pageUrl: `${CANON}/events/${params.city}/${params.slug}` });
  // A sale window gives its opening time, not current ticket inventory.
  if (show && jsonLd?.offers) delete jsonLd.offers.availability;
  const A = "#F97316";
  // Event page standards (owner 2026-12-04): every event page gets Save to
  // calendar and a FAQ built only from this event's verified fields
  // (lib/eventCalendar.js, lib/eventFaq.js; locked by
  // scripts/test-event-page-standards.mjs). A provider event has no researched
  // items, so its FAQ is the facts above, asked the way people search them.
  const pagePath = `/events/${params.city}/${params.slug}`;
  const calendarFacts = cancelled ? null : reminderFactsFor({ ...e, slug: "provider-event" });
  const faq = buildEventFaq({
    name: e.name,
    kind: eventFaqKind({ name: e.name, category: e.segment, subcategory: e.genre }),
    when: e.date ? fmtDate(e.date, e.time) : null,
    where: [where, streetLine && streetLine !== where ? streetLine : null].filter(Boolean).join(", ") || null,
    cost: show ? null : e.price || null,
    ticketVia: e.ticketed && external ? (isTicketmasterFamily(e.url) ? "Ticketmaster" : (e.source || null)) : null,
    status: cancelled ? (/postponed/i.test(e.status) ? "postponed" : "cancelled") : null,
  });
  return (
    <div className="wf-event-experience"><EventExperienceStyles />
      {jsonLd ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} /> : null}
      <div className="wf-event-wrap">
        <nav style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, marginBottom: 18 }}>
          <a href="/" aria-label="Wayfind home" style={{ display: "inline-flex", alignItems: "center" }}><img src="/brand/wayfind-official-white.svg" alt="Wayfind" width="132" height="38" decoding="async" fetchPriority="low" style={{ width: 132, height: "auto", display: "block" }} /></a>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 12, flexWrap: "wrap", justifyContent: "flex-end" }}>
            <a href="/events" style={{ color: "#FDBA74", fontWeight: 850, textDecoration: "none", fontSize: 13.5 }}>‹ All events</a>
            <EventSignIn returnPath={`/events/${encodeURIComponent(params.city)}/${encodeURIComponent(params.slug)}`} />
          </span>
        </nav>
        <EventSectionNav />
      <EventHeroPhotoProvider src={e.image || ""} initialPhoto={heroPhoto}>
      <EventDetailShell
          afterTitle={(e.id ? <FeedbackSlot itemId={e.id} name={e.name} kind="event" eventEnd={(e.end_date || e.endDate) ? easternEndMs(e.end_date || e.endDate, e.end_time || e.endTime || null) : null} aliases={[e.id, e.place_id, e.placeId].filter(Boolean)} /> : null)}
          title={e.name}
          status={cancelled ? (
          <div style={{ marginTop: 14, background: "rgba(239,68,68,.12)", border: "1px solid rgba(239,68,68,.5)", borderRadius: 12, padding: "11px 14px", color: "#FCA5A5", fontWeight: 800, fontSize: 13.5 }}>
            This event has been {/postponed/i.test(e.status) ? "postponed" : "cancelled"} by the organizer. Check the official listing before making plans.
          </div>
        ) : null}
          facts={[
            { label: "When", value: fmtDate(e.date, e.time) },
            { label: "Where", value: (where || streetLine) ? <>{where ? <div>{where}</div> : null}{streetLine && streetLine !== where ? <div>{streetLine}</div> : null}</> : null },
            { label: "Cost", value: show ? "Check Ticketmaster for current prices and availability." : e.price || "See the organiser for admission details" },
          ]}
          scheduleNote={show?.saleSchedule ? <><h2>Ticket sale dates</h2><p>December 2026. All times Eastern.</p><p>{show.saleSchedule}</p></> : null}
          afterFacts={tonightRow ? <EventTonightNearby row={tonightRow} pageType="provider_event" slug={params.slug} /> : null}
          quickAction={!cancelled && external ? (
            <>
              {/* SEO audit 2026-11-27 (conversion): the one ticket button sits
                  under the facts, on the first phone screen, above the story. */}
              <TicketButton
                url={external}
                label={show ? "Check tickets on Ticketmaster ↗" : e.ticketed ? "Get tickets ↗" : "Official site ↗"}
                eventId={e.id}
                provider={isTicketmasterFamily(e.url) ? "ticketmaster" : "event_official"}
                lead={ticketDecisionLine(e, siteTodayStr(), { days: upcomingListedDays({ ...e, start_date: e.start_date || e.date, end_date: e.end_date || e.endDate }, siteTodayStr()) })}
              />
            </>
          ) : null}
          story={<EventStory eventId={e.id} initialStory={initialStory} organizerNotes={organizerNotes} />}
          actions={<>
            {stayTop ? <StayNearbyStrip hotelsHref={stayTop.hotels.href} homesHref={stayTop.homes?.href || null} surface="event_page_stay_top" homesSurface={homesSurfaceFor("event_page_stay_top")} contentId={e.id} place={e.venue || e.city || ""} /> : null}
            <EventActions event={{ ...e, url: `${CANON}/events/${params.city}/${params.slug}` }} />
            {calendarFacts ? <div style={{ marginTop: 10 }}><SaveToCalendar facts={calendarFacts} pagePath={pagePath} surface="provider_event_page" eventId={e.id} block /></div> : null}
          </>}
          note={e.ticketed ? "Confirm availability and booking terms with the ticket provider before paying." : "Confirm dates and availability on the official listing."}
          credit={e.image ? <EventHeroCredit eventName={e.name} isVenue={eventImageIsVenue(e, e.image)} style={{ fontSize: 12.5, color: "#8B949E", margin: "0 0 22px" }} linkStyle={{ color: "#FF8A3D", textDecoration: "none", fontWeight: 700 }} /> : null}
          media={e.image ? <div className="wf-event-photo"><EventPlacePhoto hero priority src={e.image} name={e.name} /></div> : <div className="wf-event-photo wf-event-photo-fallback" role="img" aria-label={`${e.name}: no photo available yet`}><span>{String(e.name || "WF").split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]).join("").toUpperCase()}</span></div>}
        />
      </EventHeroPhotoProvider>
        {/* Reading order (owner 2026-12-23, lib/eventPageFlow.js): more to do
            nearby, then the map, then the FAQ; every ask waits for
            <EventNextSteps> at the end. */}
        {shelfPicks.length ? <div id="event-more-nearby" data-event-section="More to do" tabIndex={-1}>
          <EventNearbyPicks picks={shelfPicks} eventName={e.name} isFree={e.is_free === true} placement="before_where"
            {...(showMore ? { heading: EVENT_MORE_HEADING, surface: EVENT_MORE_SURFACE, intro: eventMoreIntro({ name: e.name, city: e.city, isFree: e.is_free === true }) } : {})} />
        </div> : null}
        {/* v8.99 — the shared WHERE block (address, official site, map with
            your route, nearby picks). Same component as /florida-events. */}
        {(where || (Number.isFinite(lat) && Number.isFinite(lng))) && (
          <EventWhere
            venue={e.venue || e.city || "Event venue"}
            address={streetLine}
            directionsHref={mapsUrl}
            website={site}
            lat={lat}
            lng={lng}
            picks={picks}
            location={eventLocationTrust(e)}
            nearbyQuery={{ city: e.city, name: e.name, date: e.date, time: e.time, endDate: e.end_date || e.endDate, endTime: e.end_time || e.endTime, segment: e.segment, genre: e.genre, placeId: e.place_id || e.placeId }}
            stay={cancelled ? null : { surface: "event_page_stay", start: e.date, end: e.end_date || e.endDate || null, content: e.id }}
          />
        )}
        {organizerNotes && (
          <details id="event-notes" data-event-section="Organizer notes" tabIndex={-1} style={{ marginTop: 14, borderTop: "1px solid #263041", paddingTop: 12 }}>
            <summary style={{ color: "#CBD5E1", fontSize: 13, fontWeight: 800, cursor: "pointer" }}>Organizer notes</summary>
            <p style={{ fontSize: 13, lineHeight: 1.6, color: "#94A3B8", margin: "9px 0 0" }}>{organizerNotes}</p>
          </details>
        )}
        {!cancelled && <EventPlan lat={e.lat} lng={e.lng} city={e.city} venue={e.venue} time={e.time} anchorName={e.venue || e.city || "Event venue"} awaitVenue={eventLocationTrust(e).trust === "provider" && !(e.venueAnchor && e.venueAnchor.source === "wayfind-inventory")} />}
        <EventFaq items={faq} name={e.name} pageUrl={`${CANON}${pagePath}`} />
        <EventNextSteps>
          {/* Plan this with friends (owner 2026-12-11): Group Vote on the venue. */}
          {!cancelled ? <PlanWithFriends surface="provider_event_page" placeId={/^(ChIJ|wfadd_)/.test(String(e.place_id || e.placeId || "")) ? (e.place_id || e.placeId) : ""} name={e.venue || ""} searchName={e.venue && !/^(tba|tbd|to be announced|to be determined)\b/i.test(String(e.venue).trim()) ? e.venue : ""} /> : null}
          {/* Get alerts (owner 2026-12-04, the event page standard). */}
          <EventAlertSignup providerId={e.id} path={`/events/${params.city}/${params.slug}`} snapshot={ticketmasterSnapshot(e)} region={regionForCity(params.city)} name={e.name} />
          <NewsletterSignup source="event" region={regionForCity(params.city)} back={`/events/${params.city}/${params.slug}`} heading="Get next weekend's picks too" style={{ padding: 0 }} />
        </EventNextSteps>
        <div style={{ marginTop: 16, fontSize: 11.5, color: "#64748B" }}>
          Listing from {e.source}. Times and availability can change — confirm on the {e.ticketed ? "ticket page" : "official site"} before you go.
        </div>
        <a href="/events" style={{ display: "inline-block", marginTop: 20, color: A, fontWeight: 800, fontSize: 13.5, textDecoration: "none" }}>‹ Back to all events</a>
      </div>
    </div>
  );
}
