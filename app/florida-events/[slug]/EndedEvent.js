// An event that has finished keeps its page (owner, 2026-11-25). Before this
// its URL answered "page not found" (447 such URLs in Search Console), which
// throws away the ranking next year's edition needs. The page says plainly
// that it ended, offers the organizer's site for future dates, and points to
// what is on next nearby. No Event structured data for a finished event:
// Google wants Event markup only for an upcoming event. A cancelled or
// postponed one keeps minimal markup with its eventStatus (see below).
import { dateRangeLabel, eventWebsiteUrl } from "../../../lib/curatedEvents";
import { eventTitleWithYear } from "../../../lib/eventTitle.js";
import { nextLocalOuting, regionalOuting } from "../../../lib/eventNextOuting.js";
import { christmasTopicForEvent, christmasTopicPath } from "../../../lib/christmasTopicPages.js";
import { addressLine, appleDirectionsUrl } from "../../../lib/placeWhere.js";
import { safeUrl } from "../../../lib/links.js";
import { siteTodayStr } from "../../../lib/siteTime.js";
import EventNearbyPicks from "../../components/EventNearbyPicks.js";
import EventRelatedPicks from "../../components/EventRelatedPicks.js";
import StayNearbyStrip from "../../components/StayNearbyStrip.js";
import { EVENT_ENDED_HEADING, EVENT_ENDED_SURFACE, endedStillOnIntro } from "../../../lib/eventNearbyPicks.js";
import { ENDED_STAY_SURFACE } from "../../../lib/endedEventStay.js";
import { homesSurfaceFor } from "../../../lib/stayNearby.js";

const S = {
  page: { maxWidth: 720, margin: "0 auto", padding: "28px 18px 60px", background: "#0D1117", color: "#E6EDF3", fontFamily: "var(--wf-sans)", lineHeight: 1.65, minHeight: "70vh" },
  crumbs: { fontSize: 13, color: "#8B949E", margin: "0 0 14px" },
  crumbLink: { color: "#8B949E", textDecoration: "none" },
  h1: { fontSize: "clamp(26px,6.5vw,36px)", lineHeight: 1.2, margin: "0 0 10px", color: "#fff", fontFamily: "Georgia,serif" },
  ended: { display: "inline-block", margin: "0 0 14px", padding: "4px 10px", borderRadius: 999, background: "#2a1f12", color: "#fbbf24", fontSize: 13, fontWeight: 800 },
  p: { margin: "0 0 14px", fontSize: 15.5, color: "#cbd5df" },
  btnRow: { display: "flex", flexWrap: "wrap", gap: 10, margin: "6px 0 26px" },
  btn: { display: "inline-flex", alignItems: "center", minHeight: 44, padding: "0 16px", borderRadius: 12, border: "1px solid #2d3743", background: "#151c25", color: "#E6EDF3", fontWeight: 800, fontSize: 14.5, textDecoration: "none" },
  h2: { fontSize: 20, margin: "0 0 10px", color: "#fff" },
  list: { margin: 0, padding: 0, listStyle: "none" },
  item: { padding: "10px 0", borderBottom: "1px solid #1d2630" },
  itemLink: { color: "#fff", fontWeight: 700, textDecoration: "none" },
  itemMeta: { display: "block", fontSize: 13.5, color: "#8B949E" },
};

// Completed rows bypass the live Christmas overrides. Keep the 2026 archive
// factual without reopening directions, tickets or after-event suggestions.
const PARADE_ARCHIVES = {
  "sarasota-holiday-boat-parade-of-lights-2026": {
    venue: "Sarasota Bay",
    summary: "The city listed the 40th annual parade from 6 to 9 p.m. Eastern. Bayfront Island Park, 5 Bayfront Drive, Sarasota, FL 34236, was a free viewing spot. Dinner reservations at Marina Jack were separate.",
  },
  "brandon-parade-of-lights-2026": {
    summary: "The scheduled start was 5:30 p.m. Eastern at Oakfield Drive and South Lakewood Drive. The route crossed Kings Avenue and ended at Oakfield and Vonderburg. The organizer listed closures on South Lakewood from State Road 60 to Brandon Parkway from 2 to 7 p.m., and on Oakfield from South Lakewood to Vonderburg and from Vonderburg to Parsons from 4 to 8:30 p.m. Reopening times were estimates.",
  },
  "manatee-river-boat-parade-2026": {
    summary: "Public viewing was free at the Green Bridge and Palmetto Pier. The organizer listed a sundown departure, with 5:30 p.m. staging and a 6 p.m. Eastern roll call for captains. The organizer gave no exact passage time for either public spot. Private viewing parties were separate.",
  },
};

// 2026-12-05 (SEO engine): the same page also serves an event the organizer
// called off (event_status "cancelled" or "postponed", set by the event truth
// system), so the search answer is "it was cancelled", not "page not found".
export function endedStatusWord(e) {
  const status = String((e && e.event_status) || "").toLowerCase();
  if (status === "cancelled" || status === "canceled") return "Cancelled";
  if (status === "postponed") return "Postponed";
  if (status === "rescheduled") return "Rescheduled";
  return "Ended";
}

export function endedEventDescription(e) {
  const when = dateRangeLabel(e);
  const name = eventTitleWithYear(e.event_name, e.year);
  const word = endedStatusWord(e);
  if (word === "Cancelled") return `${name} in ${e.city || "Florida"}${when ? `, set for ${when},` : ""} has been cancelled. See the organizer's update and what is on next nearby.`.slice(0, 155);
  if (word === "Postponed") return `${name} in ${e.city || "Florida"}${when ? `, set for ${when},` : ""} has been postponed. New dates are not confirmed yet. See what is on next nearby.`.slice(0, 155);
  if (word === "Rescheduled") return `${name} in ${e.city || "Florida"}${when ? `, originally set for ${when},` : ""} has been rescheduled. Check the organizer's updated dates and nearby events.`.slice(0, 155);
  return `${name} in ${e.city || "Florida"} has ended${when ? ` (${when})` : ""}. See the organizer's site for future dates and what is on next nearby.`.slice(0, 155);
}

// Google asks a cancelled, postponed, or rescheduled event to keep its Event
// markup with the matching eventStatus. Only facts the page shows: name, date,
// place, status. A finished event still carries none (Event markup is for upcoming events).
export function calledOffEventJsonLd(e, url) {
  const word = endedStatusWord(e);
  if (word === "Ended" || !e.start_date) return null;
  const where = e.venue || e.city;
  const schemaStatus = word === "Cancelled"
    ? "https://schema.org/EventCancelled"
    : word === "Rescheduled"
      ? "https://schema.org/EventRescheduled"
      : "https://schema.org/EventPostponed";
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: eventTitleWithYear(e.event_name, e.year),
    startDate: e.start_date,
    ...(e.end_date ? { endDate: e.end_date } : {}),
    eventStatus: schemaStatus,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    ...(where ? { location: { "@type": "Place", name: where, address: { "@type": "PostalAddress", ...(e.address ? { streetAddress: e.address } : {}), ...(e.city ? { addressLocality: e.city } : {}), addressRegion: e.state || "FL", addressCountry: "US" } } } : {}),
    ...(url ? { url } : {}),
  };
}

// "Still on this week" only while the row's current window includes today.
// After that the same list stays, with its dates, and the URL is not removed.
export function stillOnHeading(today, until) {
  if (until && String(today) <= String(until)) return "Boat parades still on this week";
  return "Boat parades that week";
}

function paradeLink(url) {
  const href = safeUrl(url);
  if (!href) return null;
  return { href, external: href.startsWith("http") };
}

function paradeMapHref(item) {
  return safeUrl(appleDirectionsUrl({
    venue: item.venue, name: item.venue, address: item.address, city: item.city,
    state: item.state || "FL", lat: item.lat, lng: item.lng,
  }));
}

function paradePlace(item) {
  if (item.address) return addressLine(item);
  return [item.venue, item.city, item.state || "FL"].filter(Boolean).join(", ");
}

// Still happening near you (owner rule 2026-12-16, global): an ended, called
// off or sold out event's page leads, right under its status and dates, with
// live options near it (lib/eventNearbyPicks.js endedEventStillOn): real
// photos, their own dates, and each one's ticket button (partner first, then
// the official page). page.js hands them in; none found means no section.
// nyeNext (SEO engine 2026-12-22): page.js hands in the December New Year's
// Eve region pointer (lib/newYearsEve.nyeNextLinkFor) or null; it leads the
// button row, the reader's next plan in the same area.
// januaryNext (SEO engine 2026-12-24): from Jan 1 to Jan 31 the same slot
// carries the January page pointer (lib/floridaMonthEvents.januaryNextLinkFor).
// stay (2026-12-25): page.js hands in lib/endedEventStay.endedEventStay(e),
// hotels and Vrbo homes around the event's town (or null), shown right after
// the live options so a reader still in the area can book the next night.
export default function EndedEvent({ e, upcoming = [], signup = null, stillOn: liveNearby = [], related = null, nyeNext = null, januaryNext = null, stay = null }) {
  const outing = nextLocalOuting(e, upcoming);
  const region = regionalOuting(e, upcoming, outing);
  const name = eventTitleWithYear(e.event_name, e.year);
  const when = dateRangeLabel(e);
  const site = eventWebsiteUrl(e) || null;
  const topic = christmasTopicForEvent(e);
  const archive = e.event_status === "completed" ? PARADE_ARCHIVES[e.slug] : null;
  const venue = archive?.venue || e.venue;
  const where = [venue && venue !== e.city ? venue : null, e.city].filter(Boolean).join(", ");
  const summary = archive?.summary || e.editorial_summary || e.card_hook || "";
  const word = endedStatusWord(e);
  const ld = calledOffEventJsonLd(e, `https://www.gowayfind.com/florida-events/${e.slug}`);
  const stillOn = Array.isArray(e.still_on) ? e.still_on.filter((item) => item && item.name) : [];
  const stillHeading = stillOn.length ? stillOnHeading(siteTodayStr(), e.status_until) : null;
  const stillOnRows = Array.isArray(liveNearby) ? liveNearby.filter((r) => r && r.id) : [];
  const shownSlugs = new Set(stillOnRows.map((r) => r.slug || String(r.eventHref || "").replace(/^\/florida-events\//, "")).filter(Boolean));
  const nextUp = upcoming.filter((u) => u && !shownSlugs.has(u.slug));
  const sources = Array.isArray(e.source_links) ? e.source_links.map((s) => ({ label: s && s.label, href: safeUrl(s && s.url) })).filter((s) => s.label && s.href) : [];
  return <main className="wf-xmas-canvas" style={S.page} data-ended-event={e.slug} data-event-status={word.toLowerCase()}>
    {ld ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} /> : null}
    <nav style={S.crumbs} aria-label="Breadcrumb"><a href="/" style={S.crumbLink}>Wayfind</a> › <a href="/florida-events" style={S.crumbLink}>Florida Events</a> › {e.event_name}</nav>
    <h1 style={S.h1}>{name}</h1>
    <span style={S.ended}>{word === "Cancelled" ? "This event was cancelled" : word === "Postponed" ? "This event was postponed" : word === "Rescheduled" ? "This event was rescheduled" : "This event has ended"}</span>
    {word === "Cancelled" ? <p style={S.p}>{name}{where ? ` at ${where}` : ""} {when ? `was set for ${when}` : "was on the calendar"}, and the organizer has cancelled it.</p>
      : word === "Postponed" ? <p style={S.p}>{name}{where ? ` at ${where}` : ""} {when ? `was set for ${when}` : "was on the calendar"}, and the organizer has postponed it. New dates are not confirmed yet.</p>
      : word === "Rescheduled" ? <p style={S.p}>{name}{where ? ` at ${where}` : ""} {when ? `was originally set for ${when}` : "was on the calendar"}, and the organizer has rescheduled it. Check the organizer&apos;s site for the updated dates.</p>
      : <p style={S.p}>{name}{where ? ` at ${where}` : ""} {when ? `ran ${when}` : "has finished"}.{stillOnRows.length ? "" : (summary ? " " + summary : "")}</p>}
    {stillOnRows.length ? <EventNearbyPicks
      picks={stillOnRows}
      eventName={e.short_title || e.event_name}
      placement="ended_top"
      heading={EVENT_ENDED_HEADING}
      intro={endedStillOnIntro({ name: e.short_title || e.event_name, city: e.city, word })}
      surface={EVENT_ENDED_SURFACE}
    /> : null}
    {stillOnRows.length && word === "Ended" && summary ? <p style={S.p} data-ended-summary="">{summary}</p> : null}
    {stay && stay.hotels && stay.hotels.href ? <div data-ended-stay="">
      <StayNearbyStrip hotelsHref={stay.hotels.href} homesHref={stay.homes?.href || null} surface={ENDED_STAY_SURFACE} homesSurface={homesSurfaceFor(ENDED_STAY_SURFACE)} contentId={e.event_id || e.slug || null} place={e.city || ""}
        lead="Still in the area?" text={<>Book a room{e.city ? <> near {e.city}</> : " nearby"} for your next night out.</>} />
    </div> : null}
    <p style={S.p}>{word === "Cancelled" && e.cancellation_note ? e.cancellation_note : word === "Ended" ? "When the organizer announces the next dates, Wayfind lists them here." : "If the organizer sets new dates, Wayfind lists them here."}</p>
    {e.distinct_note ? <p style={S.p} data-distinct-event="">{e.distinct_note}</p> : null}
    {stillHeading ? <section aria-label={stillHeading} data-parade-alternatives="">
      <h2 style={S.h2}>{stillHeading}</h2>
      <ul style={S.list}>
        {stillOn.map((item) => {
          const dest = paradeLink(item.href);
          const map = paradeMapHref(item);
          const place = paradePlace(item);
          return <li key={item.href || item.name} style={S.item} data-still-on={item.city || ""}>
            {dest ? <a href={dest.href} style={S.itemLink} {...(dest.external ? { target: "_blank", rel: "nofollow noopener" } : {})}>{item.name}</a> : <span style={S.itemLink}>{item.name}</span>}
            <span style={S.itemMeta}>{[item.city, item.when].filter(Boolean).join(" · ")}</span>
            {map ? <a href={map} target="_blank" rel="noopener nofollow" style={S.itemMeta} aria-label={"Open " + place + " in Apple Maps"}>{place}</a> : (place ? <span style={S.itemMeta}>{place}</span> : null)}
            {item.detail ? <span style={S.itemMeta}>{item.detail}</span> : null}
          </li>;
        })}
      </ul>
    </section> : null}
    <div style={S.btnRow}>
      {nyeNext && nyeNext.href ? <a href={nyeNext.href} style={{ ...S.btn, borderColor: "#fbbf24", color: "#fbbf24" }} data-wf-nye-next={nyeNext.id}>{nyeNext.label} &rsaquo;</a> : null}
      {januaryNext && januaryNext.href ? <a href={januaryNext.href} style={{ ...S.btn, borderColor: "#fbbf24", color: "#fbbf24" }} data-wf-january-next={januaryNext.id}>{januaryNext.label} &rsaquo;</a> : null}
      {sources.length ? sources.map((s) => <a key={s.href} href={s.href} target="_blank" rel="nofollow noopener" style={S.btn}>{s.label}</a>) : (site ? <a href={site} target="_blank" rel="nofollow noopener" style={S.btn}>{word === "Ended" ? "Organizer's site for future dates ↗" : "Organizer's update ↗"}</a> : null)}
      {region ? <a href={region.href} style={S.btn} data-region-calendar="">{region.label}</a> : null}
      {topic ? <a href={christmasTopicPath(topic.slug)} style={S.btn}>{topic.h1}</a> : null}
      <a href="/florida-events" style={S.btn}>Upcoming Florida events</a>
    </div>
    {outing ? <p style={S.p} data-next-local-outing="">
      Also in {e.city} on {outing.day}{" · "}
      <a href={outing.href} style={{ ...S.itemLink, textDecoration: "underline", textUnderlineOffset: 3 }}>{outing.name}</a>
    </p> : null}
    {nextUp.length ? <section aria-label={`Upcoming events in ${e.city}`}>
      <h2 style={S.h2}>{stillOnRows.length ? `Also on next in ${e.city}` : `On next in ${e.city}`}</h2>
      <ul style={S.list}>
        {nextUp.map((u) => <li key={u.slug} style={S.item}>
          <a href={"/florida-events/" + u.slug} style={S.itemLink}>{eventTitleWithYear(u.event_name, u.year)}</a>
          <span style={S.itemMeta}>{[dateRangeLabel(u), u.venue].filter(Boolean).join(" · ")}</span>
        </li>)}
      </ul>
    </section> : null}
    {/* Weekly picks sign-up (owner 2026-12-11, free traffic plan), handed in
        by page.js preset to this event's area. */}
    {signup}
    <EventRelatedPicks picks={related} city={e.city} />
    <aside
      aria-label="Event organizer updates"
      data-event-organizer-door=""
      style={{ marginTop: 26, padding: "14px 16px", borderRadius: 12, background: "#151c25", border: "1px solid #2d3743" }}
    >
      <p style={{ margin: "0 0 4px", fontSize: 14, fontWeight: 750, color: "#fff" }}>
        Organizing this event?
      </p>
      <p style={{ margin: "0 0 6px", fontSize: 13, color: "#94A3B8", lineHeight: 1.55 }}>
        Have next season&apos;s dates or an official schedule update? Send your official event page for free verification on Wayfind.
      </p>
      <a
        href="/press#submit-event"
        style={{ display: "inline-flex", alignItems: "center", minHeight: 44, color: "#FF8A3D", fontSize: 13.5, fontWeight: 750, textDecoration: "none" }}
      >
        Submit updates or request verification →
      </a>
    </aside>
  </main>;
}
