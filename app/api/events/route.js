export const runtime = "nodejs";

// Unified local-events feed. Calls every configured provider in parallel,
// normalizes each to one shape, then hands EVERYTHING to
// lib/eventsPipeline.js (Phase 1, EVENTS_PIPELINE_DIAGNOSIS.md):
// validation -> cross-provider dedup (title+venue+start) -> geo guard ->
// destination check -> sort/cap. An event without a working destination is
// excluded there, so the returned list IS the usable list and the client
// can count what it renders. Every provider is optional (own env key),
// isolated behind its own timeout, and fail-soft: one provider timing out
// or erroring never touches another provider's events. "unavailable" is
// only true when NO provider is configured at all.

import { processEvents, siteTodayStr, lastEventDay } from "../../../lib/eventsPipeline.js";
import { siteAnchorDate } from "../../../lib/siteTime.js";
import { localStaplesFor, isNoRunStaple, parseLibCalICS, parseICSDate, libcalId, LIBCAL_FEED } from "../../../lib/eventResolve.js";
import { getBusinessFeeds, businessEventsFrom } from "../../../lib/businessFeeds.js";
import { creatorEventsFor } from "../../../lib/creatorEvents.js";
import { FALL_FEED_CACHE_VERSION } from "../../../lib/curatedFallFeed.js";
import { currentCuratedFeed, replaceCachedCurated, withCuratedEventPhotos } from "../../../lib/curatedEventsFeed.js";
import { fetchCuratedEvents, CURATED_REACH_MI, CURATED_SOURCE, refreshCuratedDayFields } from "../../../lib/curatedEvents.js";
import { cget, cset, DAY } from "../../../lib/serverCache";
import { breakerOpen, tripBreaker, classifyProviderFailure, BREAKER_COOLDOWN_MS } from "../../../lib/providerHealth.js";
import { eventProviderCap, eventProviderSpendAllow } from "../../../lib/eventProviderSpend.js";
import { applyStoredStartCorrection, applyFreshTicketmasterStarts, applyStoredStartCorrections, needsTicketmasterStartRefresh, ticketmasterStartFields, TICKETMASTER_START_REFRESH_TTL_MS } from "../../../lib/eventStartRefresh.js";

function isoNowZ() {
  return new Date().toISOString().slice(0, 19) + "Z";
}
function today() {
  // Venue-local (US Eastern) calendar day, not the server's UTC day -- otherwise the
  // stale-cache `upcoming()` filter drops tonight's events after ~8 PM ET. See
  // siteTodayStr in lib/eventsPipeline.js.
  return siteTodayStr();
}

// v4.87 — full Discovery API breadth. A single date-sorted query skews to
// whatever is soonest (usually sports); fanning out per segment (Music,
// Sports, Arts & Theatre, Family, Film, Miscellaneous) plus one unfiltered
// pass guarantees every classification is represented. Seven parallel calls
// per unique geo, so results are memory-cached 10 minutes to protect the
// Discovery API daily quota.
const TM_SEGMENTS = ["Music", "Sports", "Arts & Theatre", "Family", "Film", "Miscellaneous"];
const _tmMem = new Map();
const TM_TTL = 10 * 60 * 1000;
async function fromTicketmaster(lat, lng, radius, keyword, opts = {}) {
  const key = process.env.TICKETMASTER_API_KEY;
  if (!key) return { configured: false, events: [] };
  try {
    // startsOnly is the same unfiltered Discovery query (one call, same spend
    // gate). It must not share the full seven-segment memory entry.
    const ck = [Number(lat).toFixed(2), Number(lng).toFixed(2), radius || "", keyword || "", opts.startsOnly ? "starts" : "full"].join("|");
    const hit = _tmMem.get(ck);
    if (hit && hit.exp > Date.now()) return { configured: true, events: hit.events };
    const baseParams = (extra) => {
      const p = new URLSearchParams({
        apikey: key, latlong: `${lat},${lng}`, radius: String(radius || 60),
        unit: "miles", sort: "date,asc", size: extra ? "100" : "200", startDateTime: isoNowZ(),
      });
      if (keyword) p.set("keyword", keyword);
      if (extra) p.set("classificationName", extra);
      return p;
    };
    if (!eventProviderCap("ticketmaster")) return { configured: true, ok: false, reason: "spend cap unavailable", events: [] };
    let requested = false;
    const calls = [null, ...((keyword || opts.startsOnly) ? [] : TM_SEGMENTS)].map(async (seg) => {
      if (!(await eventProviderSpendAllow("ticketmaster"))) return null;
      requested = true;
      return fetch(`https://app.ticketmaster.com/discovery/v2/events.json?${baseParams(seg).toString()}`)
        .then((r) => (r.ok ? r.json() : null)).catch(() => null)
    });
    const pages = await Promise.all(calls);
    const seen = new Set();
    const raw = [];
    for (const data of pages) {
      for (const e of (data && data._embedded && data._embedded.events) || []) {
        if (e && e.id && !seen.has(e.id)) { seen.add(e.id); raw.push(e); }
      }
    }
    const events = raw.map((e) => {
      const dates = e.dates && e.dates.start ? e.dates.start : {};
      const venue = e._embedded && e._embedded.venues && e._embedded.venues[0] ? e._embedded.venues[0] : null;
      const vloc = venue && venue.location ? venue.location : null;
      let img = null, thumb = null;
      if (Array.isArray(e.images) && e.images.length) {
        // v6.43 LCP: this used to sort widest-FIRST and take [0], which shipped
        // Ticketmaster's 2048x1152 / ~503KB JPEG into a hero slot that is 388px
        // wide on mobile and ~780px on desktop — a 5x oversized download that
        // measured as the mobile LCP element at 8.4s on a throttled connection.
        // Take the SMALLEST 16:9 variant that still covers the slot at ~2x DPR
        // (1024x576 is ~168KB, a 67% saving with no visible quality loss at
        // these sizes); fall back to the largest available if none reach it.
        const HERO_MIN_W = 1024;
        const wide = e.images.filter((i) => i.ratio === "16_9").sort((a, b) => (a.width || 0) - (b.width || 0));
        img = (wide.find((i) => (i.width || 0) >= HERO_MIN_W) || wide[wide.length - 1] || e.images[0]).url;
        // v6.99 (P1 speed): the rail CARDS are ~110-250px wide but reused the
        // 1024px hero pick — a 4-10x oversized download per card, measured live
        // by the owner. Ticketmaster ships smaller 16:9 variants in the same
        // payload; take the smallest ≥ 320 (2x DPR for the card slot) as
        // `thumb`. Falls back to the hero pick so no card ever loses its image.
        const THUMB_MIN_W = 320;
        thumb = (wide.find((i) => (i.width || 0) >= THUMB_MIN_W) || wide[0] || null)?.url || img;
      }
      // 2026-09-16 (lib/eventPoster.js, the live-poster image engine): TM
      // ships 16_9, 3_2 and 4_3 variants of the SAME photo in this exact
      // payload -- nothing new fetched, nothing new requested. The poster
      // engine's crop-reject/retry chain needs more than the single `img`
      // pick above, since 3_2/4_3 are taller relative to width and are
      // sometimes the only variant that can pass a clean 9:16 attention
      // crop. Purely additive: `img`/`thumb` above are computed exactly as
      // before and every existing reader of event.image/event.thumb is
      // unaffected. Capped and deduped so a payload with many sizes per
      // ratio doesn't bloat the response.
      let imageVariants = [];
      if (Array.isArray(e.images) && e.images.length) {
        const KEEP_RATIOS = new Set(["16_9", "3_2", "4_3"]);
        const byUrl = new Map();
        for (const i of e.images) {
          if (!i || !i.url || !KEEP_RATIOS.has(i.ratio)) continue;
          if (!byUrl.has(i.url)) byUrl.set(i.url, { url: i.url, ratio: i.ratio, width: i.width || 0, height: i.height || 0 });
        }
        imageVariants = Array.from(byUrl.values()).slice(0, 8);
      }
      const cls = Array.isArray(e.classifications) && e.classifications[0] ? e.classifications[0] : null;
      const seg = cls && cls.segment ? cls.segment.name : "";
      const genre = cls && cls.genre ? cls.genre.name : "";
      // v6.43 Sports rail (§2): the SPORT is in `genre` (Baseball/Football/...), but the
      // LEAGUE (MLB vs NCAA baseball, NFL vs College) is only in subGenre. Without it
      // lib/sportsRail.leagueOf() degrades to the sport name — honest, but imprecise.
      // Additive: nothing reads this field yet except the v2 rail.
      const subGenre = cls && cls.subGenre ? cls.subGenre.name : "";
      let price = null;
      if (Array.isArray(e.priceRanges) && e.priceRanges.length) {
        const pr = e.priceRanges[0];
        const cur = pr.currency === "USD" ? "$" : (pr.currency ? pr.currency + " " : "");
        if (pr.min != null && pr.max != null) price = pr.min === pr.max ? `${cur}${Math.round(pr.min)}` : `${cur}${Math.round(pr.min)} to ${cur}${Math.round(pr.max)}`;
      }
      return applyStoredStartCorrection({
        id: "tm_" + e.id, name: e.name || "", date: (dates.dateTBA === true || dates.dateTBD === true) ? "" : (dates.localDate || ""), time: dates.localTime || "",
        subGenre,
        venue: venue ? venue.name || "" : "", city: venue && venue.city ? venue.city.name || "" : "",
        state: venue && venue.state && venue.state.stateCode ? venue.state.stateCode : "",
        lat: vloc && vloc.latitude != null ? Number(vloc.latitude) : null,
        lng: vloc && vloc.longitude != null ? Number(vloc.longitude) : null,
        segment: seg, genre, image: img, thumb: thumb || img, imageVariants, price, url: e.url || "", ticketed: true, source: "Ticketmaster",
        // Phase 1: cancelled/postponed events used to flow into cards
        // unchecked -- the pipeline now excludes on this field.
        status: e.dates && e.dates.status && e.dates.status.code ? e.dates.status.code : "",
        // Discovery's own uncertainty flags. A later cache read uses these,
        // plus "TBD" / "If Necessary" in the title, to decide the start is not
        // safe to keep for 21 days.
        timeTBA: dates.timeTBA === true,
        dateTBA: dates.dateTBA === true,
        dateTBD: dates.dateTBD === true,
        noSpecificTime: dates.noSpecificTime === true,
      });
    });
    // A denied budget did not ask Ticketmaster, so it must not poison the
    // provider's warm cache and suppress a later ledger-authorized request.
    if (requested) _tmMem.set(ck, { events, exp: Date.now() + TM_TTL });
    return { configured: true, events };
  } catch (e) { return { configured: true, ok: false, reason: String(e && e.message || e).slice(0, 160), events: [] }; }
}

function seatgeekSegment(type) {
  const t = (type || "").toLowerCase();
  if (t.includes("comedy")) return { segment: "Arts & Theatre", genre: "Comedy" };
  if (t.includes("concert") || t.includes("music")) return { segment: "Music", genre: "" };
  if (t.includes("theater") || t.includes("theatre") || t.includes("broadway") || t.includes("dance") || t.includes("classical") || t.includes("opera")) return { segment: "Arts & Theatre", genre: "" };
  if (t.includes("mlb") || t.includes("nba") || t.includes("nfl") || t.includes("nhl") || t.includes("ncaa") || t.includes("soccer") || t.includes("sport") || t.includes("mls") || t.includes("wnba") || t.includes("tennis") || t.includes("golf") || t.includes("racing")) return { segment: "Sports", genre: "" };
  if (t.includes("family") || t.includes("circus")) return { segment: "Family", genre: "" };
  if (t.includes("film") || t.includes("movie")) return { segment: "Film", genre: "" };
  return { segment: "", genre: "" };
}

async function fromSeatGeek(lat, lng, radius, keyword) {
  const id = process.env.SEATGEEK_CLIENT_ID;
  if (!id) return { configured: false, events: [] };
  if (!eventProviderCap("seatgeek")) return { configured: true, ok: false, reason: "spend cap unavailable", events: [] };
  try {
    const p = new URLSearchParams({
      client_id: id, lat: String(lat), lon: String(lng), range: `${radius || 60}mi`,
      per_page: "100", sort: "datetime_asc", // v4.87: maximize the feed
    });
    p.set("datetime_utc.gte", new Date().toISOString().slice(0, 19));
    if (keyword) p.set("q", keyword);
    const secret = process.env.SEATGEEK_CLIENT_SECRET;
    if (secret) p.set("client_secret", secret);
    if (!(await eventProviderSpendAllow("seatgeek"))) return { configured: true, ok: false, reason: "budget limit reached: events_seatgeek", events: [] };
    const r = await fetch(`https://api.seatgeek.com/2/events?${p.toString()}`);
    if (!r.ok) return { configured: true, ok: false, status: r.status, reason: "http " + r.status, events: [] };
    const data = await r.json();
    const raw = data.events || [];
    const events = raw.map((e) => {
      const v = e.venue || {};
      const loc = v.location || {};
      const dl = (e.datetime_local || "").split("T");
      const perf = Array.isArray(e.performers) && e.performers[0] ? e.performers[0] : null;
      let img = null;
      if (perf) img = perf.image || (perf.images && (perf.images.huge || perf.images.large)) || null;
      const stats = e.stats || {};
      const lo = stats.lowest_price, hi = stats.highest_price;
      let price = null;
      if (lo != null && hi != null) price = lo === hi ? `$${Math.round(lo)}` : `$${Math.round(lo)} to $${Math.round(hi)}`;
      else if (lo != null) price = `From $${Math.round(lo)}`;
      const sm = seatgeekSegment(e.type);
      return {
        id: "sg_" + e.id, name: e.short_title || e.title || "", date: dl[0] || "", time: dl[1] || "",
        venue: v.name || "", city: v.city || "", state: v.state || "",
        lat: loc.lat != null ? loc.lat : null, lng: loc.lon != null ? loc.lon : null,
        segment: sm.segment, genre: sm.genre, image: img, price, url: e.url || "", ticketed: true, source: "SeatGeek",
        status: (e.status || "") === "normal" ? "" : (e.status || ""),
      };
    });
    return { configured: true, events };
  } catch (e) { return { configured: true, ok: false, reason: String(e && e.message || e).slice(0, 160), events: [] }; }
}

function phqSegment(category) {
  const c = (category || "").toLowerCase();
  if (c === "concerts") return "Music";
  if (c === "festivals") return "Festival";
  if (c === "performing-arts") return "Arts & Theatre";
  if (c === "sports") return "Sports";
  if (c === "community") return "Community";
  if (c === "expos") return "Expo";
  return "";
}

async function fromPredictHQ(lat, lng, radius, keyword) {
  const token = process.env.PREDICTHQ_TOKEN;
  if (!token) return { configured: false, events: [] };
  if (!eventProviderCap("predicthq")) return { configured: true, ok: false, reason: "spend cap unavailable", events: [] };
  try {
    const p = new URLSearchParams({
      within: `${radius || 50}mi@${lat},${lng}`,
      "active.gte": today(), sort: "start", limit: "100",
      category: "concerts,festivals,performing-arts,sports,community,expos",
    });
    if (keyword) p.set("q", keyword);
    if (!(await eventProviderSpendAllow("predicthq"))) return { configured: true, ok: false, reason: "budget limit reached: events_predicthq", events: [] };
    const r = await fetch(`https://api.predicthq.com/v1/events/?${p.toString()}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    });
    if (!r.ok) return { configured: true, ok: false, status: r.status, reason: "http " + r.status, events: [] };
    const data = await r.json();
    const raw = data.results || [];
    const events = raw.map((e) => {
      const start = e.start || "";
      const ds = start.split("T");
      const date = ds[0] || "";
      const time = (ds[1] || "").slice(0, 8);
      const loc = Array.isArray(e.location) && e.location.length === 2 ? e.location : null;
      let venue = "";
      if (Array.isArray(e.entities)) { const ven = e.entities.find((x) => x.type === "venue"); if (ven) venue = ven.name || ""; }
      // Phase 1 (EVENTS_PIPELINE_DIAGNOSIS.md): this provider used to ship a
      // fabricated google.com/search URL as the "destination" -- the exact
      // banned pattern. PredictHQ's API genuinely carries no public event
      // URL at this tier, so these events have NO destination and the
      // pipeline excludes them. If PredictHQ coverage matters, that's a
      // data-enrichment conversation (owner), not a fake link.
      return {
        id: "phq_" + e.id, name: e.title || "", date, time,
        venue, city: "", lat: loc ? loc[1] : null, lng: loc ? loc[0] : null,
        segment: phqSegment(e.category), genre: "", image: null, price: null, url: "", ticketed: false, source: "PredictHQ",
        status: (e.state || "") === "deleted" ? "cancelled" : "",
        // 2026-08-07: the demand fields this tier is PAID for — previously
        // discarded. rank/local_rank are PredictHQ's 0–100 scales,
        // phq_attendance the predicted headcount. They feed the unified
        // trend signal (lib/trendSignal.js nearbyEventScore: a place near a
        // major event inherits a disclosed trending boost) and, later, the
        // "Big near you" rail. Demand data only — no URL is fabricated here
        // (the Phase-1 rule above is unchanged).
        rank: isFinite(e.rank) ? e.rank : null,
        local_rank: isFinite(e.local_rank) ? e.local_rank : null,
        phq_attendance: isFinite(e.phq_attendance) ? e.phq_attendance : null,
        labels: Array.isArray(e.labels) ? e.labels.slice(0, 8) : [],
      };
    });
    return { configured: true, events };
  } catch (e) { return { configured: true, ok: false, reason: String(e && e.message || e).slice(0, 160), events: [] }; }
}

// Bandsintown Partner Search API. Location-based concert discovery, gated by a
// partner key requested from api@bandsintown.com. Built to the documented shape
// at artists.bandsintown.com/support/partner-search-api. Stays inert until the
// key exists, and fails soft on any error so it never breaks the feed.
async function fromBandsintown(lat, lng, radius) {
  const key = process.env.BANDSINTOWN_PARTNER_KEY;
  if (!key) return { configured: false, events: [] };
  if (!eventProviderCap("bandsintown")) return { configured: true, ok: false, reason: "spend cap unavailable", events: [] };
  try {
    const q = {
      entities: [{ type: "event", order: "start_date", limit: 50, offset: 0 }],
      region: { latitude: Number(lat), longitude: Number(lng), radius: Math.min(Number(radius) || 50, 200) },
    };
    const url = `https://search.bandsintown.com/search?query=${encodeURIComponent(JSON.stringify(q))}`;
    if (!(await eventProviderSpendAllow("bandsintown"))) return { configured: true, ok: false, reason: "budget limit reached: events_bandsintown", events: [] };
    const r = await fetch(url, { headers: { "x-api-key": key, Accept: "application/json" } });
    if (!r.ok) return { configured: true, ok: false, status: r.status, reason: "http " + r.status, events: [] };
    const data = await r.json();
    const rawEvents = data.events || (Array.isArray(data) ? data : []) || [];
    const venuesById = {};
    (data.venues || []).forEach((v) => { if (v && v.id != null) venuesById[v.id] = v; });
    const artistsById = {};
    (data.artists || []).forEach((a) => { if (a && a.id != null) artistsById[a.id] = a; });
    const events = rawEvents.map((e) => {
      const v = e.venue_id != null && venuesById[e.venue_id] ? venuesById[e.venue_id] : (e.venue || null);
      const artist = e.artist_id != null && artistsById[e.artist_id] ? artistsById[e.artist_id] : null;
      const ds = (e.starts_at || "").split("T");
      return {
        id: "bit_" + e.id,
        name: e.title || (artist && artist.name) || "Live music",
        date: ds[0] || "",
        time: (ds[1] || "").slice(0, 8),
        venue: v ? v.name || "" : "",
        city: v ? v.location || "" : "",
        state: v && v.region ? v.region : "",
        lat: v && v.latitude != null ? Number(v.latitude) : null,
        lng: v && v.longitude != null ? Number(v.longitude) : null,
        segment: "Music", genre: "",
        image: e.image_url || (artist && artist.image_url) || null,
        price: null,
        url: e.ticket_url || e.event_url || "",
        ticketed: !!e.ticket_available,
        source: "Bandsintown",
        status: "",
      };
    });
    return { configured: true, events };
  } catch (e) { return { configured: true, ok: false, reason: String(e && e.message || e).slice(0, 160), events: [] }; }
}


// v4.31 — Eventbrite, organizer-scoped. Eventbrite retired public event search
// in 2020, so the only sanctioned path is naming organizations you follow.
// EVENTBRITE_PRIVATE_TOKEN + EVENTBRITE_ORG_IDS (comma-separated organization
// ids) light this up; local orgs (museums, markets, chambers) are the win.
async function fromEventbriteOrgs(lat, lng, radius) {
  const token = (process.env["EVENTBRITE_PRIVATE_TOKEN"] || "").trim();
  const orgIds = (process.env["EVENTBRITE_ORG_IDS"] || "").split(",").map((x) => x.trim()).filter(Boolean);
  if (!token || !orgIds.length) return { configured: false, events: [] };
  if (!eventProviderCap("eventbrite")) return { configured: true, ok: false, reason: "spend cap unavailable", events: [] };
  try {
    const lists = await Promise.all(orgIds.slice(0, 10).map(async (org) => {
      try {
        if (!(await eventProviderSpendAllow("eventbrite"))) return [];
        const r = await fetch(`https://www.eventbriteapi.com/v3/organizations/${encodeURIComponent(org)}/events/?status=live&order_by=start_asc&expand=venue&page_size=50`, { headers: { Authorization: `Bearer ${token}` } });
        if (!r.ok) return [];
        const data = await r.json();
        return Array.isArray(data.events) ? data.events : [];
      } catch { return []; }
    }));
    const horizon = Date.now() + 60 * 86400000;
    const events = lists.flat().map((e) => {
      const startLocal = e.start && e.start.local ? e.start.local : "";
      const [date, time] = startLocal.split("T");
      const v = e.venue || null;
      const evLat = v && v.latitude != null ? Number(v.latitude) : null;
      const evLng = v && v.longitude != null ? Number(v.longitude) : null;
      return {
        id: "eb_" + e.id,
        name: e.name && e.name.text ? e.name.text : "",
        date: date || "", time: (time || "").slice(0, 8),
        venue: v && v.name ? v.name : "",
        city: v && v.address && v.address.city ? v.address.city : "",
        state: v && v.address && v.address.region ? v.address.region : "",
        lat: evLat, lng: evLng,
        segment: "Community", genre: "",
        image: e.logo && e.logo.url ? e.logo.url : null,
        price: e.is_free ? "Free" : null,
        url: e.url || "",
        ticketed: !e.is_free,
        source: "Eventbrite",
        status: "",
      };
    }).filter((e) => {
      if (!e.name || !e.date) return false;
      const t = new Date(e.date + "T12:00:00").getTime();
      if (!(t >= Date.now() - 86400000 && t <= horizon)) return false;
      if (e.lat != null && e.lng != null && lat != null && lng != null) {
        return haversineMiLocal(lat, lng, e.lat, e.lng) <= Math.max(Number(radius) || 60, 60);
      }
      return true;
    });
    return { configured: true, events };
  } catch (e) { return { configured: true, ok: false, reason: String(e && e.message || e).slice(0, 160), events: [] }; }
}

// Google Events via SerpAPI. This is the long tail: markets, festivals, free
// community events, bar gigs, art walks, pulled from how Google aggregates local
// listings. Query based, so it needs a city string. Gated by SERPAPI_KEY, fail-soft.
function parseSerpDate(s) {
  if (!s) return "";
  const months = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  const m = String(s).toLowerCase().match(/([a-z]{3,})\s+(\d{1,2})(?:,?\s*(\d{4}))?/);
  if (!m) return "";
  const mo = months[m[1].slice(0, 3)];
  if (mo == null) return "";
  const day = parseInt(m[2], 10);
  const now = new Date();
  const year = m[3] ? parseInt(m[3], 10) : now.getFullYear();
  let dt = new Date(year, mo, day);
  if (!m[3] && dt < siteAnchorDate(now)) dt = new Date(year + 1, mo, day);
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${dt.getFullYear()}-${mm}-${dd}`;
}
// PARKED 2026-09-03 — Google retired the Events experience this engine scraped,
// so `engine=google_events` now answers HTTP 400 on every call. Measured that
// day on the live health block in four cities at once: Sarasota, Tampa, Orlando
// and Naples all returned `status: 400`.
//
// That is a DEAD PAID CALL on every uncached /api/events request — SerpApi bills
// per search, and it also costs a round trip and leaves a permanently red
// provider in the log. Parking returns `configured: false`, which keeps it OUT
// of the health block entirely: an intentionally parked provider is not a
// failing one, and logging it as failing is how a team learns to ignore real
// provider failures.
//
// A kill switch, not a deletion — SerpApi have said they are working on a
// replacement source, and when it lands this is a one-line revert.
const SERP_EVENTS_PARKED = true;
const SERP_EVENTS_PARKED_REASON =
  "google_events engine retired upstream; measured HTTP 400 in 4 cities 2026-09-03";

async function fromSerpEvents(lat, lng, keyword, city) {
  if (SERP_EVENTS_PARKED) {
    return { configured: false, parked: true, reason: SERP_EVENTS_PARKED_REASON, events: [] };
  }
  const key = process.env.SERPAPI_KEY;
  if (!key) return { configured: false, events: [] };
  if (!city) return { configured: true, events: [] };
  if (!eventProviderCap("serpapi")) return { configured: true, ok: false, reason: "spend cap unavailable", events: [] };
  try {
    const q = (keyword ? keyword + " events" : "events") + " in " + city;
    const p = new URLSearchParams({ engine: "google_events", q, hl: "en", gl: "us", api_key: key });
    if (!(await eventProviderSpendAllow("serpapi"))) return { configured: true, ok: false, reason: "budget limit reached: events_serpapi", events: [] };
    const r = await fetch(`https://serpapi.com/search.json?${p.toString()}`);
    if (!r.ok) return { configured: true, ok: false, status: r.status, reason: "http " + r.status, events: [] };
    const data = await r.json();
    // v8.29.9 — SERPAPI REPORTS FAILURE WITH HTTP 200 (2026-08-21). Out of
    // searches, bad key, invalid engine — all of them come back 200 with an
    // `error` STRING in the body and no events_results. `data.events_results ||
    // []` then produced an empty array and this provider reported
    // `{ ok: true, received: 0 }` into the health block: a dead integration
    // wearing a green tick.
    //
    // Measured 2026-08-21 against production, immediately after the owner bought
    // a plan: Bradenton, Tampa, Orlando and Sarasota ALL returned ok=true,
    // received=0. Tampa and Orlando have enormous Google Events coverage, so
    // "no results" was never a credible reading — but nothing in the response
    // said otherwise, so a paid provider could sit dead indefinitely and the
    // health block would keep calling it healthy.
    if (data && data.error) return { configured: true, ok: false, error: String(data.error).slice(0, 140), events: [] };
    const raw = data.events_results || [];
    const events = raw.map((e, i) => {
      const dd = e.date || {};
      const date = parseSerpDate(dd.start_date || dd.when || "");
      const addr = Array.isArray(e.address) ? e.address : [];
      const venue = (e.venue && e.venue.name) || addr[0] || "";
      const cityStr = addr.length > 1 ? addr[addr.length - 1] : "";
      let url = e.link || "";
      let ticketed = false;
      if (Array.isArray(e.ticket_info) && e.ticket_info.length) {
        const t = e.ticket_info.find((x) => (x.link_type || "").toLowerCase().includes("ticket")) || e.ticket_info[0];
        if (t && t.link) { url = t.link; ticketed = true; }
      }
      return {
        id: "ge_" + i + "_" + (date || "x"),
        name: e.title || "", date, time: "",
        venue, city: cityStr, lat: null, lng: null,
        segment: "Event", genre: "", image: e.thumbnail || e.image || null,
        price: null, url, ticketed, source: "Google",
        status: "",
      };
    }).filter((e) => e.name && e.date);
    return { configured: true, events };
  } catch (e) { return { configured: true, ok: false, reason: String(e && e.message || e).slice(0, 160), events: [] }; }
}

// A METERED PROVIDER THAT ANSWERED DETERMINISTICALLY MUST NOT BE ASKED AGAIN
// ON THE VERY NEXT REQUEST. OpenWebNinja answered 429 in every city tested on
// 2026-09-03 — Sarasota, Tampa, Orlando and Naples, same second. That rules out
// a per-second rate limit and it rules out a bad key (an invalid key answers
// 401, verified against the live endpoint): the account's QUOTA is spent, and
// no retry inside the window can succeed. Without a breaker the route re-asks
// on every uncached request: it spends a round trip of the reader's latency
// budget it can never repay, and on a per-request plan it keeps the counter
// pinned so the quota cannot recover.
//
// This reuses lib/providerHealth — the breaker written for the Anthropic
// billing incident (579 identical 400s) — rather than a second, parallel
// mechanism. It persists in the SHARED server cache, so one instance's
// discovery is honoured by every warm lambda and the cooldown survives a cold
// start. Fail-soft in both directions: an unreachable cache fails OPEN toward
// calling the provider, because a broken cache must never take a healthy
// provider offline.
const DETERMINISTIC_HTTP = new Set([401, 402, 403, 429]);
const OWN_BREAKER = "openwebninja";

async function breakerNote(provider) {
  const open = await breakerOpen(provider);
  if (!open) return null;
  // No `status` here on purpose: nothing was asked, so there is no HTTP status
  // to report. The reason carries the code that tripped it.
  return { configured: true, ok: false, reason: `breaker open (${open.kind}) — ${open.reason}`.slice(0, 200), events: [] };
}
async function tripOnDeterministic(provider, status, body) {
  if (!DETERMINISTIC_HTTP.has(status)) return;
  const kind = classifyProviderFailure(status, body) || (status === 429 ? "quota" : "auth");
  await tripBreaker(provider, kind, `http ${status} — not retried for ${Math.round(BREAKER_COOLDOWN_MS / 60000)} min`);
}

async function fromOpenWebNinja(lat, lng, keyword, city) {
  const key = process.env.OPENWEBNINJA_KEY;
  if (!key) return { configured: false, events: [] };
  if (!city) return { configured: true, events: [] };
  if (!eventProviderCap("openwebninja")) return { configured: true, ok: false, reason: "spend cap unavailable", events: [] };
  const held = await breakerNote(OWN_BREAKER);
  if (held) return held;
  try {
    const q = (keyword ? keyword + " events" : "events") + " in " + city;
    const p = new URLSearchParams({ query: q, date: "month", is_virtual: "false" });
    if (!(await eventProviderSpendAllow("openwebninja"))) return { configured: true, ok: false, reason: "budget limit reached: events_openwebninja", events: [] };
    const r = await fetch(`https://api.openwebninja.com/realtime-events-data/search-events?${p.toString()}`, { headers: { "x-api-key": key } });
    if (!r.ok) {
      await tripOnDeterministic(OWN_BREAKER, r.status, await r.text().catch(() => ""));
      return { configured: true, ok: false, status: r.status, reason: "http " + r.status, events: [] };
    }
    const data = await r.json();
    const raw = data.data || data.events || (Array.isArray(data) ? data : []) || [];
    const events = raw.map((e, i) => {
      const start = e.start_time || e.start_time_utc || "";
      let date = "";
      let time = "";
      if (/\d{4}-\d{2}-\d{2}/.test(String(start))) {
        const parts = String(start).split(/[ T]/);
        date = parts[0];
        time = (parts[1] || "").slice(0, 8);
      } else {
        date = parseSerpDate(e.date_human_readable || start);
      }
      const ven = e.venue || {};
      let url = e.link || "";
      let ticketed = false;
      if (Array.isArray(e.ticket_links) && e.ticket_links.length && e.ticket_links[0].link) { url = e.ticket_links[0].link; ticketed = true; }
      return {
        id: "own_" + (e.event_id || i) + "_" + (date || "x"),
        name: e.name || "", date, time,
        venue: ven.name || "", city: ven.city || "", state: ven.state_code || ven.state || "",
        lat: ven.latitude != null ? Number(ven.latitude) : null,
        lng: ven.longitude != null ? Number(ven.longitude) : null,
        segment: "Event", genre: "", image: e.thumbnail || null,
        price: null, url, ticketed, source: "Google",
        status: "",
      };
    }).filter((e) => e.name && e.date);
    return { configured: true, events };
  } catch (e) { return { configured: true, ok: false, reason: String(e && e.message || e).slice(0, 160), events: [] }; }
}

// --- Manatee County Public Library (LibCal) ---------------------------------
// Public iCal feed, no key required (cid 14834). Parsed, curated, and gated by
// proximity so we never show Manatee events to someone exploring elsewhere.
// Fail-soft like every other source: any error yields an empty list.
// (ICS parsing + staples generation live in lib/eventResolve.js since Phase 1
// so the /events/[city]/[slug] detail page resolves the same records.)
function haversineMiLocal(lat1, lng1, lat2, lng2) {
  const R = 3958.8;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
// Routine recurring programs we curate OUT, so the card surfaces discovery-worthy
// events (author talks, special programs, all-ages) rather than a wall of repeats.
const LIBCAL_ROUTINE = ["story time", "storytime", "baby", "toddler", "lapsit", "mother goose", "tech help", "one-on-one", "one on one", "drop-in", "drop in", "playgroup", "open play", "stay and play", "study hall", "tax aide", "tax-aide", "book a librarian", "sensory", "homework help"];
function libcalIsRoutine(title) {
  const t = (title || "").toLowerCase();
  return LIBCAL_ROUTINE.some((k) => t.includes(k));
}
async function fromLibCal(lat, lng) {
  if (lat == null || lng == null) return { configured: false, events: [] };
  // Bradenton, center of Manatee County. Only serve this feed inside the region.
  const inRegion = haversineMiLocal(lat, lng, 27.4799, -82.5748) <= 35;
  if (!inRegion) return { configured: true, events: [] };
  try {
    const r = await fetch(LIBCAL_FEED, { headers: { "User-Agent": "Wayfind/1.0 (+https://www.gowayfind.com)" } });
    if (!r.ok) return { configured: true, ok: false, status: r.status, reason: "http " + r.status, events: [] };
    const text = await r.text();
    const raw = parseLibCalICS(text);
    const now = new Date();
    const horizon = new Date(now.getTime() + 60 * 86400000); // v4.87: generous window
    const parsed = raw
      .map((e) => ({ e, ds: e.start ? parseICSDate(e.start) : null }))
      .filter((x) => x.ds && x.ds.dt);
    parsed.sort((a, b) => a.ds.dt - b.ds.dt);
    const seen = new Set();
    const out = [];
    for (const { e, ds } of parsed) {
      if (ds.dt < now || ds.dt > horizon) continue;
      if (!e.summary) continue;
      if (/^cancelled/i.test(e.summary)) continue;
      const title = e.summary.replace(/^cancelled:?\s*/i, "").trim();
      if (!title || libcalIsRoutine(title)) continue;
      const norm = title.toLowerCase();
      if (seen.has(norm)) continue;
      seen.add(norm);
      out.push({
        id: libcalId(e.uid, norm),
        name: title,
        date: ds.date,
        time: ds.time,
        venue: e.location || "",
        city: "",
        // Every branch in this feed is a Manatee County, FL library (region-fenced above), so the
        // venue state is known even though iCal carries no city. Without it the Florida venue rule
        // would drop 10 legitimate library events per Parrish request (measured 2026-10-15).
        state: "FL",
        segment: "Community",
        genre: e.categories || "",
        image: null,
        price: null,
        url: e.url || "https://manateelibrary.libcal.com/calendar/events",
        ticketed: false,
        civic: true,
        source: "Manatee County Library",
        status: "",
      });
      if (out.length >= 40) break; // v4.87: raised from 12
    }
    return { configured: true, events: out };
  } catch (e) { return { configured: true, ok: false, reason: String(e && e.message || e).slice(0, 160), events: [] }; }
}

// --- Business events (v6.21) ------------------------------------------------
// Local businesses that publish a public calendar (iCal preferred, RSS best-
// effort). Fail-soft like every other provider, and configured:false when no
// feed exists yet, so the "unavailable" logic is unaffected until the owner
// adds the first business. Each feed is geo-fenced to its own coordinates.
async function fromBusinessFeeds(lat, lng, radius) {
  const feeds = getBusinessFeeds();
  if (!feeds.length) return { configured: false, events: [] };
  const R = Math.max(Number(radius) || 25, 25) + 10; // small buffer past the search radius
  const near = feeds.filter((f) => haversineMiLocal(lat, lng, Number(f.lat), Number(f.lng)) <= R);
  if (!near.length) return { configured: true, events: [] };
  const now = new Date();
  try {
    const lists = await Promise.all(near.map(async (f) => {
      try {
        const r = await fetch(f.url, { headers: { "User-Agent": "Wayfind/1.0 (+https://www.gowayfind.com)" } });
        if (!r.ok) return [];
        return businessEventsFrom(f, await r.text(), now);
      } catch { return []; }
    }));
    return { configured: true, events: [].concat(...lists) };
  } catch (e) { return { configured: true, ok: false, reason: String(e && e.message || e).slice(0, 160), events: [] }; }
}

// Phase 1: partial-failure isolation. Each provider runs behind its own
// deadline; a hung provider yields { timedOut } after `ms` instead of
// stalling the whole response, and never touches the other providers.
const PROVIDER_TIMEOUT_MS = 6000;
const MAX_CITY_LENGTH = 80;
const MAX_KEYWORD_LENGTH = 80;

function invalidInput(message) {
  return { error: message };
}

// Keep the public route's request shape small and numeric.  In particular, do
// not let a giant search string create a distinct provider/cache key or let an
// unbounded radius amplify a paid provider query.
function normalizeEventInput(value, { query = false } = {}) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return invalidInput("invalid request");
  const numeric = (name, min, max, fallback = null) => {
    const raw = value[name];
    if (raw == null) return { value: fallback };
    const n = query ? Number(raw) : raw;
    if ((query ? !Number.isFinite(n) : typeof n !== "number" || !Number.isFinite(n)) || n < min || n > max) {
      return invalidInput(`invalid ${name}`);
    }
    return { value: n };
  };
  const lat = numeric("lat", -90, 90);
  if (lat.error) return lat;
  const lng = numeric("lng", -180, 180);
  if (lng.error) return lng;
  const radius = numeric("radius", 1, 100, 25);
  if (radius.error) return radius;
  const text = (name, max) => {
    const raw = value[name];
    if (raw == null) return { value: "" };
    if (typeof raw !== "string" || raw.length > max) return invalidInput(`invalid ${name}`);
    return { value: raw.trim() };
  };
  const city = text("city", MAX_CITY_LENGTH);
  if (city.error) return city;
  const keyword = text("keyword", MAX_KEYWORD_LENGTH);
  if (keyword.error) return keyword;
  return { lat: lat.value, lng: lng.value, radius: radius.value, city: city.value, keyword: keyword.value || null };
}
// ── WAYFIND CURATED (v8.29.16) ──────────────────────────────────────────────
//
// The owner, handing over the new tile art: "wire this card into the events we
// have from the schedule." This is that wire.
//
// wf_events holds eighteen servable, hand-verified, Tier-1 events, each with an
// editorial hook and a checked date — and until now the only surface that could
// see them was /florida-events. The home rail was fed exclusively by the live
// aggregators, and the 2026-08-20 upstream audit found SerpApi returning ZERO
// for Bradenton, Tampa and Orlando. A full pantry and a starving rail.
//
// It joins as ONE MORE PROVIDER, exactly as creator picks did in v6.96d, so it
// inherits this route's validation, cross-provider dedup, proximity guard,
// destination check and cap instead of growing a second path with its own idea
// of what an event is.
//
// THE PHOTO (revised 2026-10-08, owner): "Do not display unrelated
// photography in a way that suggests it depicts the actual event." A curated
// event shows its own image (the organizer's photo, or a labelled venue photo
// through curatedFeedEventsWithFall) or NOTHING here, and the card draws a
// designed category tile (lib/eventPlaceholder.js). The Pexels "scene" stock
// photo this function used to attach is retired: it read as a picture of the
// event on the card even though it was not.
async function fromCuratedEvents(lat, lng) {
  const photoDeadline = Date.now() + PROVIDER_TIMEOUT_MS - 300;
  if (lat == null || lng == null) return { configured: false, events: [] };
  try {
    // fresh: this feed is live. It reads a different PostgREST URL than the
    // ISR pages (its own filtered URL) and so was accidentally immune; the flag makes
    // that a decision instead of a coincidence.
    // Every row still running today, paged in full. A first-200-by-date read
    // ended on Oct 9 once the table grew, and hid the whole Halloween season
    // from this feed (2026-10-08). See upcomingFilter in lib/curatedEvents.js.
    const rows = await fetchCuratedEvents({ fresh: true, upcomingFrom: today() });
    const near = currentCuratedFeed(rows).filter((e) =>
      e.lat != null && e.lng != null && haversineMiLocal(lat, lng, e.lat, e.lng) <= CURATED_REACH_MI);
    if (!near.length) return { configured: true, events: [] };
    // A row without its own image is never dropped: the card shows the
    // designed placeholder. The image is an upgrade, never a gate.
    return { configured: true, events: await withCuratedEventPhotos(near, { deadlineMs: Math.max(0, photoDeadline - Date.now()) }) };
  } catch (err) { return { configured: true, ok: false, reason: String(err && err.message || err).slice(0, 160), events: [] }; }
}

async function withDeadline(provider, promise, ms = PROVIDER_TIMEOUT_MS) {
  const started = Date.now();
  let timer;
  try {
    return await Promise.race([
      Promise.resolve(promise).then((r) => ({ provider, ...r, ms: Date.now() - started })),
      new Promise((resolve) => { timer = setTimeout(() => resolve({ provider, configured: true, ok: false, timedOut: true, reason: "deadline " + ms + "ms", events: [], ms }), ms); }),
    ]);
  } catch (err) {
    return { provider, configured: true, ok: false, reason: String(err && err.message || err).slice(0, 160), events: [], ms: Date.now() - started };
  } finally {
    clearTimeout(timer);
  }
}

// v5.90: shared cache. Events are time-sensitive, so we ALWAYS prefer a fresh
// aggregation and only fall back to the cache when the live providers come back
// empty (e.g. SerpApi hit its cap). On any cache serve we FILTER OUT past events
// (never show an event whose date has passed) — that date filter is the
// freshness guard, so the TTL can be generous (21 days).
// v6.55: the aggregation body is shared between POST (interactive/keyworded,
// always fresh) and GET (the LCP-critical primer/default-feed call, which the
// CDN may cache for 15 min per rounded center — see GET below).
// Bumped whenever the feed's own inclusion rules change (not its data), so a
// cached payload built under the old rule is never served. running-v1
// (2026-10-08): running events kept until their last day; curated twins of
// aggregator rows absorbed.
// florida-v1 (2026-10-15): lib/floridaVenue.js — only Florida venues leave this
// feed (the Columbus, OH poster). Cached payloads built before the rule may hold
// out-of-state rows, so the key moves.
// trending-20261105: curated rows now carry `tags` (Trending Now shelves), so no cached feed may lack them.
const EVENTS_FEED_RULES = "florida-v4-holiday-discovery-affiliates-20261106";
// One Discovery re-read per geo cell. Not the 21-day feed cache, and not a
// place/photo TTL: those rules stay where they are.
function ticketmasterStartKey(lat, lng, radius) {
  return "evtmstart|" + Number(lat).toFixed(1) + "|" + Number(lng).toFixed(1) + "|" + (radius || 25);
}
// 2026-10-19 — a 21-day cached row kept Ticketmaster's "If Necessary"
// placeholder (17:00) after the feed had moved on. Events that start within
// 72 hours, or that are flagged TBD / placeholder / "If Necessary", take
// their start from a fresh Discovery read. One call, same spend gate, and a
// one-hour shared map so a cache hit does not fan out seven segment queries.
// The 21-day feed TTL is unchanged. A denied grant leaves the cached row.
async function refreshCachedTicketmasterStarts(events, { lat, lng, radius }) {
  const now = new Date();
  if (!events.some((e) => needsTicketmasterStartRefresh(e, now))) return applyStoredStartCorrections(events);
  const hit = await cget(ticketmasterStartKey(lat, lng, radius));
  let fresh = hit && hit.v && typeof hit.v === "object" && !Array.isArray(hit.v) ? Object.values(hit.v) : null;
  if (!fresh) {
    const tm = await fromTicketmaster(lat, lng, radius, null, { startsOnly: true });
    fresh = tm && Array.isArray(tm.events) ? tm.events : [];
    if (fresh.length) {
      const map = {};
      for (const e of fresh) {
        const fields = ticketmasterStartFields(e);
        if (fields && fields.id) map[fields.id] = fields;
      }
      await cset(ticketmasterStartKey(lat, lng, radius), map, TICKETMASTER_START_REFRESH_TTL_MS);
    }
  }
  return applyStoredStartCorrections(applyFreshTicketmasterStarts(events, fresh, now));
}
async function aggregateEvents(input) {
  const payload = await aggregateEventsRaw(input);
  if (!payload || !Array.isArray(payload.events) || !payload.events.length) return payload;
  if (payload.cached) {
    // Aggregator fallback stays available for 21 days, but must never freeze
    // our own confirmed events/photos for that long. No paid provider call.
    const key = `events-owned:v1:${FALL_FEED_CACHE_VERSION}:${today()}:${Number(input.lat).toFixed(1)}:${Number(input.lng).toFixed(1)}`;
    const hit = await cget(key);
    const current = hit && Array.isArray(hit.v)
      ? { configured: true, events: hit.v }
      : await withDeadline(CURATED_SOURCE, fromCuratedEvents(input.lat, input.lng));
    if (current.ok !== false) {
      if (!hit) await cset(key, current.events, 5 * 60 * 1000);
      payload.events = processEvents([{ provider: "Cached providers", configured: true,
        events: replaceCachedCurated(payload.events, current.events) }], input).events;
      payload.usableCount = payload.events.length;
    } else {
      payload.degraded = true;
      payload.health = [...(payload.health || []), { provider: CURATED_SOURCE, ok: false, reason: current.reason }];
    }
    payload.events = await refreshCachedTicketmasterStarts(payload.events, input);
  }
  else payload.events = applyStoredStartCorrections(payload.events);
  return payload;
}
async function aggregateEventsRaw({ lat, lng, keyword, radius, city }) {
  let evK = null;
  const todayStr = today();
  // Same rule as validateEvent: a running event stays until its LAST day.
  // Curated rows get their day fields re-derived at serve time (lib/curatedEvents.js
  // refreshCuratedDayFields), so a cached feed never serves a stale day rule.
  // A cached staple row on an organizer-confirmed no-run day is dropped too.
  const upcoming = (evs) => (evs || []).map(refreshCuratedDayFields).filter((e) => e && !isNoRunStaple(e) && (!e.date || lastEventDay(e) >= todayStr));
  const staleEvents = async () => {
    if (!evK) return null;
    const s = await cget(evK, { staleMs: 30 * DAY });
    if (!s) return null;
    const up = upcoming(s.v);
    return up.length ? { events: up, cached: true, stale: true, sources: [], counts: {}, health: [] } : null;
  };
  try {
    if (lat == null || lng == null) return { events: [] };
    // v8.29.9 — THE CACHE KEY WAS SPENDING THE SERPAPI BUDGET (2026-08-21).
    // Two decimals of latitude is ~1.1km, so two visitors a kilometre apart
    // missed each other's cache entry and each triggered a fresh aggregation —
    // including a fresh billable SerpApi google_events search. Production has
    // 2,051 devices; the Starter plan is 1,000 searches/MONTH. At 1.1km cells
    // that budget is days, not a month, and the symptom is events silently
    // going empty again (fromSerpEvents is fail-soft, so it returns [] rather
    // than erroring — nothing would have told us).
    //
    // One decimal is ~11km. The aggregation's own radius is 25 MILES, so every
    // visitor inside one cell was always going to receive substantially the
    // same event set; the finer key bought nothing and billed for it. Same bug
    // shape as the city-unlock metro fallback fixed in v8.29.8, different meter.
    evK = "ev2|" + FALL_FEED_CACHE_VERSION + "|" + EVENTS_FEED_RULES + "|" + Number(lat).toFixed(1) + "|" + Number(lng).toFixed(1) + "|" + (radius || 25) + "|" + String(city || "").toLowerCase().slice(0, MAX_CITY_LENGTH) + "|" + String(keyword || "").toLowerCase().slice(0, MAX_KEYWORD_LENGTH);
    // A normal/default feed is shared, so the 21-day fresh cache is the first
    // source consulted.  Interactive keyword searches deliberately continue
    // to refresh, while still retaining the existing stale fallback below.
    if (!keyword) {
      const fresh = await cget(evK);
      if (fresh && Array.isArray(fresh.v)) {
        const events = upcoming(fresh.v);
        if (events.length) return { events, cached: true, sources: [], counts: {}, health: [] };
      }
    }
    if (keyword === "__forceErr__") { const s = await staleEvents(); return s || { events: [] }; } // test hook

    const results = await Promise.all([
      withDeadline("Ticketmaster", fromTicketmaster(lat, lng, radius, keyword)),
      withDeadline("SeatGeek", fromSeatGeek(lat, lng, radius, keyword)),
      withDeadline("PredictHQ", fromPredictHQ(lat, lng, radius, keyword)),
      withDeadline("Bandsintown", fromBandsintown(lat, lng, radius, keyword)),
      withDeadline("Google (SerpAPI)", fromSerpEvents(lat, lng, keyword, city)),
      withDeadline("Google (OpenWebNinja)", fromOpenWebNinja(lat, lng, keyword, city)),
      withDeadline("Manatee County Library", fromLibCal(lat, lng)),
      withDeadline("Eventbrite", fromEventbriteOrgs(lat, lng, radius)),
      withDeadline("Business", fromBusinessFeeds(lat, lng, radius)),
      withDeadline("Local staples", Promise.resolve(localStaplesFor(lat, lng))),
      // v6.96d — events a creator surfaced (lib/creatorEvents.js). Joins here,
      // as one more provider, so it inherits this route's validation, dedup,
      // geo guard and cap rather than growing a parallel path. Synchronous and
      // pure: it emits ONLY entries whose research is still in date, so an
      // expired festival contributes nothing instead of last year's dates.
      withDeadline("Creator picks", Promise.resolve(creatorEventsFor(lat, lng))),
      // v8.29.16 — the hand-verified schedule (lib/curatedEvents.js). Listed
      // last in the fan-out and first in the reader's rail: lib/frontEvents.js
      // eventStature scores curation, so a checked event with an editorial hook
      // outranks a listing nobody read.
      withDeadline(CURATED_SOURCE, fromCuratedEvents(lat, lng)),
    ]);

    const configuredCount = results.filter((r) => r.configured).length;
    if (configuredCount === 0) { const s = await staleEvents(); return s || { unavailable: true, events: [], sources: [] }; }

    const { events, usableCount, health, excludedByReason } = processEvents(results, { lat, lng, radius, city });

    // Provider health where the owner can see trends (Vercel function logs).
    try { console.log(JSON.stringify({ tag: "events_provider_health", health: health.filter((h) => h.configured), excludedByReason, usableCount })); } catch (e) {}

    const sources = [...new Set(results.filter((r) => r.configured).map((r) => r.provider))];
    // Per-source USABLE counts (post-validation/dedup/destination) -- the
    // old field reported raw provider totals, which never matched the feed.
    const counts = {};
    for (const e of events) counts[e.source] = (counts[e.source] || 0) + 1;
    // Fresh aggregation with events -> cache it (dates included) for the fallback, then return.
    if (events.length) { await cset(evK, events, 21 * DAY); return { events, usableCount, sources, counts, health: health.filter((h) => h.configured) }; }
    // Live returned nothing (providers limited/failed) -> serve cached UPCOMING events.
    const s = await staleEvents();
    return s || { events, usableCount, sources, counts, health: health.filter((h) => h.configured) };
  } catch (e) {
    const s = await staleEvents();
    return s || { error: true, events: [] };
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    const input = normalizeEventInput(body || {});
    if (input.error) return Response.json({ error: input.error, events: [] }, { status: 400 });
    return Response.json(await aggregateEvents(input), { status: 200 });
  } catch (e) {
    return Response.json({ error: "invalid request", events: [] }, { status: 400 });
  }
}

// v6.55 perf: the edge-cacheable twin for the DEFAULT feed only (no keyword —
// the test hook and interactive searches stay on POST, always fresh). Callers
// round coords to 2dp (~1.1 km — the SAME granularity the server cache key
// already used), so nearby visitors share one CDN entry and a cold homepage
// gets its LCP-critical events without a function invocation. Past-event
// safety holds: 15 min s-maxage can never resurrect a finished event because
// the payload is date-filtered and TTL << a day.
export async function GET(req) {
  const sp = new URL(req.url).searchParams;
  const input = normalizeEventInput({
    lat: sp.get("lat"), lng: sp.get("lng"), radius: sp.get("radius"),
    city: sp.get("city"), keyword: null,
  }, { query: true });
  if (input.error) return Response.json({ error: input.error, events: [] }, { status: 400 });
  const payload = await aggregateEvents(input);
  return Response.json(payload, {
    status: 200,
    headers: { "cache-control": "public, s-maxage=900, stale-while-revalidate=3600" },
  });
}
