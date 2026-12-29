// lib/eventPageUpdated.js: the sitemap date (<lastmod>) for /florida-events/<slug>.
//
// 2026-12-05 (Search Console, Christmas pages at spots 8 to 20): an event
// page's sitemap date used to be only its own row's last check. 289 of the
// 335 Christmas research listings were last checked on 2026-10-13, so the
// sitemap told Google those pages had not changed since October. Google
// believed it: Brooksville's Christmas parade (530 searches a month at spot 8)
// was last crawled Oct 15, Port Orange's on Oct 15, so the new search titles,
// the FAQ, the Stay nearby box and the topic and region links that every event
// page gained between Nov 20 and Dec 4 never reached Google for them.
//
// A page changes when its row changes OR when the shared event page changes
// for every event. The sitemap date is now the later of the two. Bump
// EVENT_PAGE_TEMPLATE_UPDATED (YYYY-MM-DD, US Eastern) in the same PR as any
// change that alters what every event page shows a reader or a search engine
// (title, description, visible sections, structured data). Never bump it for a
// change readers and search engines cannot see: a date Google learns to
// distrust stops working for every page.
//
// 2026-12-04 changes behind the current date: titles that fit a phone (#3150),
// the FAQ and Save to calendar (event page standards), the Stay nearby box,
// links to the Christmas topic and region pages (#3146), and the Event
// structured data without nameless organizers.
//
// 2026-12-07: every one day event's search description opens with its
// weekday, date and start time, and search titles drop ordinals ("52nd
// Annual"); three parades lead with their searched town words.
//
// 2026-12-11: every event page gains "Things to book nearby", up to three
// picks from the approved ticket partners (lib/eventNearbyPicks.js); the
// weekly picks sign-up moved up the page (right after the map, nearby picks
// and hotel box), and finished events' pages gained one.
// 2026-12-12: nearby picks name their next night from the event's own first
// night, so no pick shows a night that already passed.
// 2026-12-16: the weekly picks sign-up moved up again, right under the ticket
// picks and before the map, and names the event's area.
// 2026-12-16 (owner rule, global): an ended, called off or sold out event's
// page leads with "Still happening near you", live options near it with real
// photos, their own dates and ticket buttons (lib/eventNearbyPicks.js).
// Same day: hotels and Vrbo homes under the ticket button and in the stay box
// after the map (lib/stayNearby.stayOptions). Later the same day the Vrbo
// option reached 21 more Florida markets (lib/vrboMarkets.js).
// 2026-12-18 (owner, drop-off study): every event page gains the "This
// weekend" + holiday link row at the top (lib/siteQuickNav.js), and a live
// event page with no partner picks shows "More to do near here, with tickets"
// (lib/eventNearbyPicks.js EVENT_MORE_SURFACE).
// 2026-12-22 (owner, "any more opportunities to do this globally?"): the
// "Things to book nearby" shelf fills with year round Viator tours near the
// event (lib/eventYearRoundPicks.js), so it keeps its picks after Christmas.
// 2026-12-23 (owner, voice: "Three more things happening near this ...
// tonight"): every live event page gains "More near here tonight" right under
// When and Where, up to three real next steps for the event's night: other
// events that night nearby, then outing places (lib/eventTonightNearby.js).
// 2026-12-23 (owner): give first, ask last. Tips, nearby picks, map and FAQ
// come before every signup (lib/eventPageFlow.js), and nearby shelves are fuller.
// 2026-12-24 (owner, "this details page feels crowded"): the event detail page
// standard (docs/event-detail-page-standard.md). The hotel cards and the stay
// box are one section with one heading, and the header keeps one way home.
// 2026-12-24 (Gemini live audit, owner "Yes, fix it"): the schedule note no
// longer prints the researcher's reading notes ("none are stored", "until that
// conflict is resolved", "not printed on the page read"), and the source line
// reads "Last checked".
// 2026-12-25 (also): finished events' pages gained the hotels and Vrbo homes
// strip ("Still in the area?", lib/endedEventStay.js).
// 2026-12-26: "Coming up near" cards show the event's own hosted photo (the
// photos its own page shows, with their credits) before the blank tile.
// 2026-12-27: "More near here" drops events closed on the target night and
// stops calling daytime or unconfirmed holiday meals "Dinner before".
export const EVENT_PAGE_TEMPLATE_UPDATED = "2026-12-27";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

function templateDate(day = EVENT_PAGE_TEMPLATE_UPDATED) {
  if (!ISO_DAY.test(String(day))) return null;
  const d = new Date(`${day}T12:00:00Z`);
  return Number.isFinite(d.getTime()) ? d : null;
}

// The later of the row's own date (a Date, an ISO string or null) and the
// shared page's date. A missing or unreadable row date falls back to the
// shared page's date, which is when that page last changed for every reader.
export function eventPageLastModified(rowDate, { templateDay = EVENT_PAGE_TEMPLATE_UPDATED } = {}) {
  const tpl = templateDate(templateDay);
  const own = rowDate == null || rowDate === "" ? null : new Date(rowDate);
  const ownOk = own && Number.isFinite(own.getTime()) ? own : null;
  if (!ownOk) return tpl;
  if (!tpl) return ownOk;
  return ownOk.getTime() >= tpl.getTime() ? ownOk : tpl;
}
