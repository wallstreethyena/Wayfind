// Events pipeline integrity, Phase 1 (EVENTS_PIPELINE_DIAGNOSIS.md).
// The one rule, enforced here and nowhere else: an event may be displayed
// if and only if it passed validation AND has a working primary
// destination. No destination -> not in the output array -> not rendered
// and not counted. Every card surface renders from this pipeline's output,
// so the displayed count IS the usable count by construction.
//
// Pure module (no fetch, no env) so scripts/test-events-contract.mjs can
// exercise every rule against fixtures. The API route owns provider I/O
// and passes results in.
import { siteTodayStr } from "./siteTime.js";
import { floridaVenueVerdict, OUT_OF_STATE } from "./floridaVenue.js";
import { stripPlaceholderTicketmasterImages } from "./ticketmasterEventImage.js";

export function slugifyEvent(s) {
  return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

// Providers whose events can be re-resolved by id on a cold page load
// (lib/eventResolve.js): Ticketmaster (by-id API), Manatee LibCal (iCal
// UID scan), Local staples (recomputed from code). Only these get an
// internal detail page as their primary destination -- an internal URL we
// could not re-resolve later would 404 the moment it's shared, which is
// worse than an honest external link.
export const RESOLVABLE_ID = /^(tm_|lib_|ls_)/;

export function isSafeHttpUrl(u) {
  if (!u || typeof u !== "string") return false;
  let parsed;
  try { parsed = new URL(u); } catch { return false; }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
  return true;
}

// Our own commerce redirect (lib/commerce.js commerceHref). A curated event
// whose ticket is sold by an affiliate carries THIS as its ticket URL
// (lib/curatedEvents.js) — app-relative by design, so the partner URL never
// reaches the DOM. It is the one non-http shape a ticket URL may take; any
// other relative path is still rejected below.
export const COMMERCE_GO_RX = /^\/api\/commerce\/go\?(?:[\w.-]+=[\w.%:-]*&?)+$/;
export function isCommerceGoUrl(u) {
  return typeof u === "string" && COMMERCE_GO_RX.test(u);
}

// The banned destination pattern (see the Phase 0 diagnosis: PredictHQ
// used to fabricate these): a search-engine results page is not an event
// destination, it's an admission that we don't have one.
export function isFabricatedSearchUrl(u) {
  return /(?:^|\.)google\.[a-z.]+\/search|(?:^|\.)bing\.com\/search|duckduckgo\.com\/\?q=/i.test(String(u || ""));
}

// Destination precedence, resolved at normalization time:
// (1) internal /events/[city]/[slug] detail page (resolvable providers);
// (2) the event's validated official/source or ticket URL.
// Returns null when nothing works -- the caller must then EXCLUDE the
// event, never render a dead card.
export function resolveDestination(e) {
  const citySlug = slugifyEvent(e.city) || "nearby";
  // A curated row already HAS a page — /florida-events/<slug>, server-rendered
  // with the why-go, the parking, the insider tip and the JSON-LD. Sending the
  // reader straight out to the partner would throw away the only layer a
  // calendar cannot have. The ticket URL is not lost: the card keeps it as the
  // CTA (app/home.js EventRailCard: internal dest + e.url -> a real ticket
  // button), so the reader gets our page AND one tap to buy.
  if (e.curatedSlug) {
    return { dest: "/florida-events/" + e.curatedSlug, destKind: "internal", slug: e.curatedSlug, citySlug };
  }
  if (RESOLVABLE_ID.test(e.id || "")) {
    const slug = (slugifyEvent(e.name) || "event") + "--" + encodeURIComponent(e.id);
    return { dest: `/events/${citySlug}/${slug}`, destKind: "internal", slug, citySlug };
  }
  const url = String(e.url || "").trim();
  if (isSafeHttpUrl(url) && !isFabricatedSearchUrl(url)) {
    return { dest: url, destKind: e.ticketed ? "ticket" : "official", slug: null, citySlug };
  }
  return null;
}

// "Today" is anchored to the venue-local (US Eastern) calendar day, never the
// server's UTC day (see lib/siteTime.js). siteTodayStr is the app-wide single
// source of "today"; re-exported here so existing importers (app/api/events/route.js)
// keep working unchanged.
export { siteTodayStr };

// Boundary validation. Returns { ok: true } or { ok: false, reason }.
// `now` is injectable for tests; date/time strings are provider-LOCAL and treated as
// opaque -- the only tz-aware step is deriving TODAY (siteTodayStr) so the past-cutoff
// matches the venue's local day, never the server's UTC day.
// The last calendar day an event runs: endDate when it is a real later day,
// otherwise the start date. Exported so every past-filter uses one rule.
export function lastEventDay(e) {
  const start = String((e && e.date) || "");
  const end = String((e && e.endDate) || "");
  return /^\d{4}-\d{2}-\d{2}$/.test(end) && end > start ? end : start;
}

export function validateEvent(e, now = new Date()) {
  if (!e || typeof e !== "object") return { ok: false, reason: "malformed" };
  if (!e.name || !String(e.name).trim()) return { ok: false, reason: "no_title" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date || "")) return { ok: false, reason: "invalid_date" };
  const y = +e.date.slice(0, 4), mo = +e.date.slice(5, 7), d = +e.date.slice(8, 10);
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return { ok: false, reason: "invalid_date" };
  // A RUNNING EVENT IS NOT PAST (2026-10-08). The cutoff used the START date,
  // so every season-long event that opened before today (Howl-O-Scream, Halloween
  // Horror Nights, the haunted trolley, pumpkin patches) vanished from the
  // Events tab while still open. An event is past only when its LAST day is.
  if (lastEventDay(e) < siteTodayStr(now)) return { ok: false, reason: "past" };
  const status = String(e.status || "").toLowerCase();
  if (status === "cancelled" || status === "canceled" || status === "postponed") return { ok: false, reason: "cancelled" };
  if (e.url && !isSafeHttpUrl(e.url) && !isCommerceGoUrl(e.url)) return { ok: false, reason: "invalid_url" };
  if (e.url && isFabricatedSearchUrl(e.url)) return { ok: false, reason: "fabricated_url" };
  return { ok: true };
}

// Cross-provider dedup on normalized title + venue + start (date+time) --
// NOT provider id: the same concert arrives from two providers with two
// ids. Provider rank picks the richer record; missing coords/image/price
// are borrowed from the loser so the surviving card is the best of both.
// "Wayfind curated" outranks every aggregator because it is the only source
// here a person actually checked: a Tier-1 citation, a verification date, and
// an editorial hook. When the same event arrives from Ticketmaster too, the
// borrow rules below still take TM's buy URL if ours is missing — we keep the
// record, not the gaps.
const PROVIDER_RANK = { "Wayfind curated": 7, Ticketmaster: 6, SeatGeek: 5, Eventbrite: 4, Bandsintown: 3, "Manatee County Library": 3, "Local staples": 3, PredictHQ: 2, Google: 1 };
function dedupKey(e) {
  const n = String(e.name || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 40);
  const v = String(e.venue || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 40);
  return n + "|" + v + "|" + (e.date || "") + "|" + (e.time || "");
}
// SAME SHOW, TWO NAMES (2026-10-08). Ticketmaster's "The Vampire Circus" and
// our curated "The Vampire Circus at the Van Wezel" share the venue and the
// day but not the exact title or time, so the exact key kept both cards. A
// curated row also absorbs an aggregator row on the same day at the same venue
// when one normalized title starts with the other (at least 8 characters).
// Curated keeps its card and borrows only what it lacks (the buy URL).
const normTitle = (s) => String(s || "").toLowerCase().replace(/^the\s+/, "").replace(/[^a-z0-9]/g, "");
const normVenue = (s) => String(s || "").toLowerCase().replace(/^the\s+/, "").replace(/[^a-z0-9]/g, "").slice(0, 24);
function titleForMatching(event) {
  // The curated editor may suffix a headline with its city ("Ed Sheeran in
  // Tampa") while the provider suffixes the tour. Remove only the row's
  // explicit city, never arbitrary title words or a different location.
  let title = String(event.name || "");
  const city = String(event.city || "").trim();
  if (city) {
    const suffix = " in " + city;
    if (title.toLowerCase().endsWith(suffix.toLowerCase())) title = title.slice(0, -suffix.length);
  }
  return normTitle(title);
}
function sameShow(a, b) {
  if (!a || !b || a.date !== b.date) return false;
  const va = normVenue(a.venue), vb = normVenue(b.venue);
  if (!va || !vb || !(va.startsWith(vb) || vb.startsWith(va))) return false;
  const na = titleForMatching(a), nb = titleForMatching(b);
  const short = na.length <= nb.length ? na : nb, long = short === na ? nb : na;
  // A short name ("Styx") must match whole; a longer one may carry a tour or hall.
  return short !== "" && short === long || short.length >= 8 && long.startsWith(short);
}
/** The curated row that is this same show, or null. */
export const curatedTwinOf = (curated, e) => (curated || []).find((c) => sameShow(c, e)) || null;
function borrowEventImage(keep, other) {
  if (keep.image || keep.imageBlocked || !(other.thumb || other.image)) return;
  keep.image = other.image || other.thumb;
  keep.thumb = other.thumb || other.image;
  keep.imageProvider = other.imageProvider || other.source || null;
  keep.imageIsVenue = other.imageIsVenue === true;
  keep.photoAttr = other.photoAttr || null;
  keep.photoAttrHref = other.photoAttrHref || null;
  if (keep.visitFacts) keep.visitFacts = { ...keep.visitFacts, hero_image: keep.image,
    hero_image_kind: keep.imageIsVenue ? "venue" : "event", image_is_venue: keep.imageIsVenue,
    photoAttr: keep.photoAttr, photoAttrHref: keep.photoAttrHref };
}
export function absorbCuratedTwins(list) {
  const curated = (list || []).filter((e) => e && e.curated);
  if (!curated.length) return list || [];
  return (list || []).filter((e) => {
    if (!e || e.curated) return true;
    const twin = curatedTwinOf(curated, e);
    if (!twin) return true;
    if (!twin.url && e.url) { twin.url = e.url; twin.ticketed = e.ticketed; }
    if (!twin.price && e.price) twin.price = e.price;
    borrowEventImage(twin, e);
    return false;
  });
}

export function dedupeAcrossProviders(list) {
  const map = new Map();
  for (const e of list || []) {
    if (!e) continue;
    const k = dedupKey(e);
    const ex = map.get(k);
    if (!ex) { map.set(k, e); continue; }
    const keep = (PROVIDER_RANK[e.source] || 0) > (PROVIDER_RANK[ex.source] || 0) ? e : ex;
    const other = keep === e ? ex : e;
    if (keep.lat == null && other.lat != null) { keep.lat = other.lat; keep.lng = other.lng; }
    borrowEventImage(keep, other);
    if (!keep.price && other.price) keep.price = other.price;
    if (!keep.url && other.url) { keep.url = other.url; keep.ticketed = other.ticketed; }
    // 2026-08-07 — "enrich, don't compete" (EVENTS_PIPELINE_DIAGNOSIS §5 /
    // trend-signal spec): when the same event arrives from Ticketmaster (has
    // the buy URL) and PredictHQ (has the demand data), the TM record wins
    // the dedup and BORROWS the demand fields — rank / local_rank /
    // phq_attendance — so a bookable event also knows how big it is. These
    // feed lib/trendSignal.js (a place near a major event trends, disclosed)
    // and never touch the destination URL.
    if (keep.rank == null && other.rank != null) keep.rank = other.rank;
    if (keep.local_rank == null && other.local_rank != null) keep.local_rank = other.local_rank;
    if (keep.phq_attendance == null && other.phq_attendance != null) keep.phq_attendance = other.phq_attendance;
    map.set(k, keep);
  }
  return Array.from(map.values());
}

export function haversineMi(lat1, lng1, lat2, lng2) {
  const R = 3958.8;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function stateOf(s) {
  if (!s) return "";
  const parts = String(s).split(",").map((x) => x.trim()).filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i--) {
    const m = parts[i].match(/^([A-Za-z]{2})$/);
    if (m) return m[1].toUpperCase();
  }
  return "";
}

// The whole pipeline: validate -> dedup -> geo-guard -> destination-check
// -> sort -> cap. `results` is the per-provider array the route collected:
// [{ provider, configured, ok, ms, timedOut, events: [raw normalized] }].
// One provider failing (ok:false / timedOut / empty) only affects its own
// entries -- the others' events flow through untouched.
export function processEvents(results, { lat, lng, radius, city, now = new Date(), cap = 250 } = {}) {
  const health = [];
  const excludedByReason = {};
  let raw = [];
  const providerOf = new Map(); // event object -> provider, so a drop is counted against its source
  for (const r of results || []) {
    const evs = (r && Array.isArray(r.events)) ? r.events : [];
    // A FAILING PROVIDER MUST SAY WHY (2026-09-03). Until this line, every
    // provider collapsed its failure to `ok: false` and the reason was thrown
    // away — so OpenWebNinja sat broken in production reporting `ok=false,
    // received=0` and nothing anywhere recorded whether that was a bad key, a
    // quota, or a moved endpoint. Diagnosing it meant guessing. `status` and
    // `reason` ride along when the provider supplies them, and are simply
    // absent otherwise, so a healthy entry keeps its exact old shape.
    const entry = {
      provider: r.provider,
      configured: !!r.configured,
      ok: r.ok !== false,
      timedOut: !!r.timedOut,
      ms: r.ms != null ? r.ms : null,
      received: evs.length,
    };
    if (r && r.status != null) entry.status = r.status;
    if (r && r.reason) entry.reason = String(r.reason).slice(0, 200);
    else if (r && r.error) entry.reason = String(r.error).slice(0, 200);
    health.push(entry);
    for (const ev of evs) if (ev && typeof ev === "object") providerOf.set(ev, entry);
    raw = raw.concat(evs);
  }

  const valid = [];
  for (const e of raw) {
    const v = validateEvent(e, now);
    if (!v.ok) { excludedByReason[v.reason] = (excludedByReason[v.reason] || 0) + 1; continue; }
    valid.push(e);
  }

  let merged = absorbCuratedTwins(dedupeAcrossProviders(valid));

  // FLORIDA VENUE RULE (2026-10-15, lib/floridaVenue.js). Decided by where the
  // venue is (state, coordinates, Florida city text), never by team name and
  // never by the reader's centre: a visitor whose IP-geo centre sits in Ohio got
  // an honest-looking Columbus feed. Runs after dedup so coordinates borrowed
  // from a twin record count. Every drop is counted: excludedByReason.out_of_state
  // overall and `outOfState` on the dropping provider's health entry.
  merged = merged.filter((e) => {
    if (floridaVenueVerdict(e).ok) return true;
    excludedByReason[OUT_OF_STATE] = (excludedByReason[OUT_OF_STATE] || 0) + 1;
    const h = providerOf.get(e);
    if (h) h.outOfState = (h.outOfState || 0) + 1;
    return false;
  });

  // Proximity guard (unchanged behavior from the pre-Phase-1 route): civic
  // sources are geo-fenced upstream; coord-bearing events must be in
  // radius; coord-less ones must share the user's state.
  const userState = stateOf(city);
  const maxMi = Math.min(Math.max(Number(radius) || 30, 5), 100);
  // v8.29.16 — PER-EVENT REACH. The feed's radius is tuned for "what is on
  // near me tonight", where 25 miles is generous. A DATED one-off is a
  // different question: Gasparilla happens once a year and a Parrish reader
  // wants to know about it even though Tampa is thirty-odd miles away. The
  // product already prices that difference elsewhere (DRIVE_REACH_MI,
  // EVENTS_NEAR_MI = 40), so a provider may declare its own honest reach on
  // the row (lib/curatedEvents.js CURATED_REACH_MI) and this guard honours the
  // larger of the two. It can only ever WIDEN, never narrow, and the card
  // still prints the city and the distance — so nothing can read as
  // round-the-corner that is not.
  const reachFor = (e) => {
    const own = Number(e && e.reachMi);
    return Number.isFinite(own) && own > maxMi ? Math.min(own, 100) : maxMi;
  };
  merged = merged.filter((e) => {
    if (e.civic) return true;
    if (e.lat != null && e.lng != null && lat != null && lng != null) return haversineMi(lat, lng, e.lat, e.lng) <= reachFor(e);
    const es = stateOf(e.city);
    return userState && es ? es === userState : false;
  });

  // Destination check LAST: an event that survives everything above but
  // has no working destination is excluded, not rendered defanged.
  const out = [];
  for (const e of merged) {
    const d = resolveDestination(e);
    if (!d) { excludedByReason.no_destination = (excludedByReason.no_destination || 0) + 1; continue; }
    out.push({ ...e, dest: d.dest, destKind: d.destKind, slug: d.slug, citySlug: d.citySlug });
  }

  out.sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
  // v8.29.18 — THE CAP MUST NOT DELETE A HAND-VERIFIED ROW. The list is sorted
  // by date and cut at `cap`, which is right for aggregator listings: a metro
  // can return thousands and the near-term ones are the useful ones. But the
  // curated schedule (lib/curatedEvents.js) is deliberately MONTHS out — the
  // whole point of it is "put this in your calendar" — so a date sort put six of
  // seven curated events past position 250 and the cap silently ate them.
  // Measured on production the day it shipped: the events screen shelf rendered
  // ONE card out of seven, and nothing said why.
  //
  // There are at most a couple of dozen curated rows in existence, each one
  // checked by a person, so they are lifted out before the cut and merged back.
  // The cap still governs everything an aggregator sends.
  const curatedRows = out.filter((e) => e && e.curated);
  const rest = curatedRows.length ? out.filter((e) => !(e && e.curated)) : out;
  const events = (curatedRows.length ? rest.slice(0, cap).concat(curatedRows) : out.slice(0, cap))
    .sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")))
    .map(stripPlaceholderTicketmasterImages);
  return { events, usableCount: events.length, health, excludedByReason };
}
