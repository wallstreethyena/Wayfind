// lib/dayparts.js
//
// The hour decides what LEADS. It never decides what EXISTS.
//
// Every rail renders in every daypart — an off-peak card is parked on the right,
// one swipe away, never removed. Hiding a card the user came for is worse than
// showing it late. `orderFor()` enforces that: the band's priority list first,
// then everything else in its canonical order, deduped.
//
// Extracted from the rail prototype (public/lab/menu.html) so the V8 rail and
// the prototype cannot drift. Pure functions, no DOM — safe to call from a
// server component, a client component, or a test.
//
// THE HOUR COMES FROM lib/nowContext.js, ALWAYS. This module never reads a
// clock; callers pass the float hour in from siteHourFloat(now, tzForPoint(...)),
// which is venue-local and DST-aware. See scripts/check-one-clock.mjs for the
// incident that rule exists for: 38 private bucketings that all disagreed.
//
// AND THE FOUR BANDS ARE A REFINEMENT OF THE THREE CANONICAL BUCKETS, not a
// rival to them. nowContext's TIME_BUCKETS stay morning / afternoon / night.
// This module splits afternoon into lunch 11.5–13 and afternoon 13–17.5,
// because those windows order the FIRST poster differently (break vs tonight).
// From 13:00 the night poster leads in both remaining bands — afternoon
// (still the afternoon *bucket*) and night. Every `from`/`to` is asserted
// equal to BUCKET_EDGES in scripts/test-dayparts.mjs — no private hour.
// That file also proves BAND_TO_BUCKET for all 1,440 minutes of the day.

import { beachMetroForCity } from "./locationHonesty.js";
import { LANDING_CITIES } from "./landingCities.js";

/** Which canonical nowContext bucket each band lives inside. */
export const BAND_TO_BUCKET = {
  morning: 'morning',
  lunch: 'afternoon',
  afternoon: 'afternoon',
  night: 'night',
};

/** Shared tonight-leads order. Afternoon (1pm–5:30) and night (5:30–6am)
 *  show the same first tile — owner, 2026-08-29 12:25 ET: the night poster
 *  takes over at 1pm. One list so the two bands cannot drift. */
// v8.93 (owner, 2026-08-30): "make sure that the Date Night card is next to
// Tonight's Move, to the right of Tonight's Move."
//
// It is the pairing that makes sense of the two: Tonight's Move is what is ON,
// Date Night is who you are going with.
//
// v8.93.1, same night, later: "I want the position of this to be to the right
// of Tonight's Move" — of TRENDING, with its new poster. So the immediate-right
// slot is trending and Date Night follows it, which keeps his first
// instruction intact (Date Night sits with Tonight's Move, not off in the
// category tail) while honouring the newer one about which card owns slot two.
// The three of them are one thought in order: what is on, what people are
// actually doing, and who you are going with. season gives up one more place;
// it still never leads, and test-seasonal-picks holds that rule.
// The consolidated Today surface must remain in the first visible desktop
// group.  It replaced three separate posters; parking it at slot 13 made the
// consolidation technically present but functionally invisible.
const NIGHT_ORDER = ['augtober', 'halloween', 'christmas', 'tonight', 'trending', 'datenight', 'season', 'today', 'openings', 'lunchcity', 'events', 'eat', 'chef', 'locals', 'drive', 'birthday', 'family', 'beach', 'break', 'breakfast', 'newyear', 'cindy', 'blog'];

/** Daypart bands, in FLOAT hours. `to` is exclusive; `night` wraps midnight. */
// Owner, 2026-12-10: the Grand Openings poster is news. Every band keeps its
// approved opening run (through Trending, Date Night, Summer Picks and Today)
// and seats it right after; in the Christmas window orderFor() carries it up
// to sit behind Trending.
export const DAYPARTS = {
  // THE TOP THREE ARE A TEMPLATE: [the band's own axis] [trending] [season].
  // Slot 1 is what a phone shows (~1.3 tiles). From 13:00 that slot is
  // tonight in both remaining bands — that is the 1pm instruction, not drift.
  //
  // v8.91 (owner, 2026-08-29, 12:25 ET): "Nonnight poster should takenover
  // at 1pm" — tonight FIRST from 13:00 through 06:00.
  //   morning  06:00–11:30  breakfast (yellow BEST BREAKFAST PICKS)
  //   lunch    11:30–13:00  the lunch poster (break), not breakfast, not tonight
  //   afternoon 13:00–17:30 tonight first (still the afternoon bucket)
  //   night    17:30–06:00  tonight first
  morning: {
    label: 'Morning', from: 6, to: 11.5,
    why: 'Fall in Florida leads, then breakfast and what is moving.',
    order: ['augtober', 'halloween', 'christmas', 'breakfast', 'trending', 'season', 'today', 'openings', 'lunchcity', 'eat', 'cindy', 'chef', 'beach', 'birthday', 'family', 'drive', 'locals', 'break', 'datenight', 'tonight', 'newyear', 'events', 'blog'],
  },
  lunch: {
    label: 'Lunch', from: 11.5, to: 13,
    why: 'Fall in Florida leads, then a quick lunch and the afternoon.',
    order: ['augtober', 'halloween', 'christmas', 'break', 'trending', 'season', 'today', 'openings', 'lunchcity', 'eat', 'beach', 'chef', 'cindy', 'family', 'birthday', 'locals', 'drive', 'events', 'tonight', 'datenight', 'breakfast', 'newyear', 'blog'],
  },
  // Owner, 2026-10-08: Christmas is the 2nd poster in the morning and at
  // night, the 3rd in the afternoon (behind tonight), and the 1st all day
  // from Nov 1 (owner, 2026-11-01; christmasLeads below).
  afternoon: {
    label: 'Afternoon', from: 13, to: 17.5,
    why: 'Fall in Florida leads, with tonight right behind it.',
    order: ['augtober', 'halloween', 'tonight', 'christmas', 'trending', 'datenight', 'season', 'today', 'openings', 'lunchcity', 'events', 'eat', 'chef', 'locals', 'drive', 'birthday', 'family', 'beach', 'break', 'breakfast', 'newyear', 'cindy', 'blog'],
  },
  night: {
    label: 'Night', from: 17.5, to: 6,
    why: 'Fall in Florida leads, with tonight and dinner behind it.',
    order: NIGHT_ORDER,
  },
};

export const DAYPART_IDS = ['morning', 'lunch', 'afternoon', 'night'];

/**
 * Which band a FLOAT hour falls in. Night wraps: 17:30 → 05:59.
 *
 * Takes a float, not getHours(), for the same reason bucketForHour does: an
 * integer hour cannot express 11:30, and several edges sit there.
 *
 * @param {number} h float hour, from siteHourFloat()
 */
export function partForHour(h) {
  const n = Number(h);
  if (!Number.isFinite(n)) return 'afternoon';
  const hh = ((n % 24) + 24) % 24;
  // Derived from DAYPARTS.from/to so a band edge cannot disagree with the
  // function that consumes it. Night wraps midnight (from > to).
  for (const id of DAYPART_IDS) {
    const { from, to } = DAYPARTS[id];
    const inside = from < to ? (hh >= from && hh < to) : (hh >= from || hh < to);
    if (inside) return id;
  }
  return 'afternoon';
}

/**
 * Full rail order for a band. The band's priority list first, then every
 * remaining rail in canonical order. Nothing is ever dropped.
 *
 * @param {string} part          daypart id
 * @param {string[]} allRailIds  every rail that exists, in canonical order
 * @returns {string[]}           complete ordered list, deduped
 */
export function orderFor(part, allRailIds, today = "") {
  const dp = DAYPARTS[part] || DAYPARTS.afternoon;
  const all = Array.isArray(allRailIds) ? allRailIds : [];
  const known = new Set(all);
  const seen = new Set();
  const out = [];
  // Priority list, but only ids that actually exist — a stale id must not
  // render a card that isn't there.
  for (const id of dp.order) {
    if (known.has(id) && !seen.has(id)) { seen.add(id); out.push(id); }
  }
  // Everything else, canonical order.
  for (const id of all) {
    if (!seen.has(id)) { seen.add(id); out.push(id); }
  }
  // Christmas in Florida takes the first slot from Nov 1 through Dec 25.
  // Fall stays visible through Nov 10. Callers that pass no date keep the
  // static order, where Fall leads and Christmas sits right behind it.
  if (christmasLeads(today)) {
    const c = out.indexOf('christmas');
    if (c > 0) { out.splice(c, 1); out.unshift('christmas'); }
  }
  // Owner, 2026-10-14 & 2026-10-25: from Oct 25 through Oct 31 every year,
  // Halloween moves ahead of Fall in Florida (with Fall in Florida immediately
  // to the right of the Halloween postcard); earlier in the season Halloween
  // sits immediately right of Fall. Whether it shows at all is
  // lib/posterSeasons.js (the track filter), not this order.
  const h = out.indexOf('halloween');
  const a = out.indexOf('augtober');
  if (h >= 0 && a >= 0) {
    if (halloweenLeads(today)) {
      if (a !== h + 1) {
        out.splice(h, 1);
        out.splice(out.indexOf('augtober'), 0, 'halloween');
      }
    } else if (h !== a + 1) {
      out.splice(h, 1);
      out.splice(out.indexOf('augtober') + 1, 0, 'halloween');
    }
  }
  // Owner, 2026-11-06 (updates 2026-11-05 "second, next to Christmas"): for
  // the whole Christmas window the TRENDING NOW poster sits immediately to the
  // right of the Fall in Florida poster. Once Fall leaves the track (after
  // Thanksgiving) the season filter drops it and Trending is right next to
  // Christmas again. Runs last so no later move can split Fall and Trending.
  if (christmasLeads(today) && out[0] === 'christmas') {
    const t = out.indexOf('trending');
    if (t > 0) {
      out.splice(t, 1);
      const fall = out.indexOf('augtober');
      out.splice(fall > 0 ? fall + 1 : 1, 0, 'trending');
    }
    // Grand Openings (owner 2026-12-10) follows Trending to its Christmas seat.
    const g = out.indexOf('openings');
    if (g > 0) { out.splice(g, 1); out.splice(out.indexOf('trending') + 1, 0, 'openings'); }
  }
  // From Dec 12 through Dec 25, New Year's sits beside Christmas.
  // Earlier in December it sits beside Trending until the switch.
  if (christmasLeads(today) && today.slice(5) >= "11-30") {
    const nye = out.indexOf("newyear");
    if (nye !== -1) {
      const neighbor = today.slice(5) >= "12-12" && out[0] === "christmas" ? "christmas" : "trending";
      out.splice(nye, 1);
      const neighborIndex = out.indexOf(neighbor);
      out.splice(neighborIndex >= 0 ? neighborIndex + 1 : 1, 0, "newyear");
    }
  }
  // From Dec 26 until Jan 1, the existing NYE poster leads. A market
  // without the NYE rail keeps its ordinary order; never synthesize a rail.
  if (newYearLeads(today)) {
    const nye = out.indexOf("newyear");
    if (nye > 0) { out.splice(nye, 1); out.unshift("newyear"); }
  }
  // From Jan 2 through Feb 14 the pink LOVE poster (Date Night) leads: owner
  // 2026-12-29, "I want the Valentine's, the love place card to be moved closer
  // to the left", the same days the home page wears the Valentine's sky
  // (lib/homeSeasonBackdrop.js). Order only; the card and its drop are unchanged.
  // A paid sponsor tile (DaypartRail) still keeps its slot in front, so with a
  // sponsor the LOVE poster is the first card right after it.
  if (valentinesLeads(today)) {
    const love = out.indexOf("datenight");
    if (love > 0) { out.splice(love, 1); out.unshift("datenight"); }
  }
  return out;
}

export const HALLOWEEN_LEADS_START_MD = '10-25';
export const HALLOWEEN_LEADS_END_MD = '10-31';

/**
 * True from Oct 25 through Oct 31 every year (owner, 2026-10-25), the annual
 * window where the Halloween poster moves ahead of Fall in Florida (with Fall
 * in Florida sitting immediately to the right of the Halloween postcard).
 */
export function halloweenLeads(today) {
  if (typeof today !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(today)) return false;
  const md = today.slice(5);
  return md >= HALLOWEEN_LEADS_START_MD && md <= HALLOWEEN_LEADS_END_MD;
}

/**
 * True from Nov 1 through Dec 25 every year (owner, 2026-11-01), when
 * Christmas is the first poster all day. Visibility remains posterSeasons.js's
 * separate annual rule; Fall can still appear behind Christmas in November.
 */
export function christmasLeads(today) {
  if (typeof today !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(today)) return false;
  const md = today.slice(5);
  return md >= '11-01' && md <= '12-25';
}

/** The annual New Year's lead window begins after Christmas Day. */
export function newYearLeads(today) {
  if (typeof today !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(today)) return false;
  const md = today.slice(5);
  return md >= '12-26' && md <= '12-31';
}

export const VALENTINES_LEADS_START_MD = '01-02';
export const VALENTINES_LEADS_END_MD = '02-14';

/** True from Jan 2 through Feb 14 every year (owner, 2026-12-29): the Date Night LOVE poster leads. */
export function valentinesLeads(today) {
  if (typeof today !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(today)) return false;
  const md = today.slice(5);
  return md >= VALENTINES_LEADS_START_MD && md <= VALENTINES_LEADS_END_MD;
}

/** Convenience: order straight from an hour. */
export function orderForHour(h, allRailIds, today = "") {
  return orderFor(partForHour(h), allRailIds, today);
}

// ── Regional card art ────────────────────────────────────────────────────────
// Some rails ship different artwork by region. Bounds are generous rectangles,
// checked most-specific first.

const ORLANDO = { latMin: 28.20, latMax: 28.85, lngMin: -81.75, lngMax: -80.95 };
const FLORIDA = { latMin: 24.40, latMax: 31.05, lngMin: -87.70, lngMax: -79.90 };

const inBox = (lat, lng, b) =>
  lat >= b.latMin && lat <= b.latMax && lng >= b.lngMin && lng <= b.lngMax;

/**
 * 'orlando' | 'fl' | 'other'. Returns 'other' for missing/invalid coords so a
 * card always has art to render.
 */
export function regionFor(lat, lng) {
  const la = Number(lat), ln = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln)) return 'other';
  if (inBox(la, ln, ORLANDO)) return 'orlando';
  if (inBox(la, ln, FLORIDA)) return 'fl';
  return 'other';
}

/**
 * Some routes have NO index page — only a dynamic segment — so a bare href is a
 * soft-404, not a redirect. Verified against the route tree 2026-08-15:
 *
 *   /best-beaches  -> [metro], keys in lib/beaches.js BEACH_METROS
 *                     ("manatee-sarasota" | "tampa" | "orlando")
 *   /things-to-do  -> [city],  keys in lib/landing.js LANDING_CITIES
 *   /restaurants   -> [city],  same keys
 *
 * The beach map used to say "sarasota-bradenton", which is not a BEACH_METROS
 * key. app/best-beaches/[metro]/page.js documents exactly what an unknown metro
 * does: HTTP 200, indexable, canonical inherited from the layout ("/") — an
 * unbounded indexable URL space telling Google every one is a duplicate of the
 * homepage. A rail card pointed there would have shipped that from the homepage
 * itself, on the highest-traffic surface the site has.
 */
export const METRO_FOR_REGION = {
  orlando: 'orlando',
  fl: 'manatee-sarasota',
  other: 'manatee-sarasota',
};

/** Default LANDING_CITIES slug per region, used when no city is supplied. */
export const CITY_FOR_REGION = {
  orlando: 'orlando',
  fl: 'sarasota',
  other: 'sarasota',
};

export function metroFor(region) {
  return METRO_FOR_REGION[region] || METRO_FOR_REGION.other;
}

export function cityFor(region) {
  return CITY_FOR_REGION[region] || CITY_FOR_REGION.other;
}

/** Routes that cannot be linked bare. Value resolves the missing segment. */
const SEGMENTED = {
  '/best-beaches': (region) => metroFor(region),
  '/things-to-do': (region, citySlug) => citySlug || cityFor(region),
  '/restaurants': (region, citySlug) => citySlug || cityFor(region),
  // v8.3: the homepage category tabs navigate now, and Night out points here.
  // It shares the LANDING_CITIES key set with the two above, so it degrades the
  // same way — cityFor() is never null, which is what stops a bare /nightlife
  // (an indexable soft-404 canonicalised to "/", see check-rail-routes).
  '/nightlife': (region, citySlug) => citySlug || cityFor(region),
};

/** Every route a rail can point at, for the guard that proves none 404s. */
export const SEGMENTED_ROUTES = Object.keys(SEGMENTED);

/**
 * Resolve a rail's destination to a URL that actually exists.
 * @param {object} rail      a RAILS entry
 * @param {string} region    'orlando' | 'fl' | 'other'
 * @param {string} [citySlug] a LANDING_CITIES key the caller already ranked for
 */
export function railHref(rail, region, citySlug) {
  if (!rail || !rail.href) return null;
  const seg = SEGMENTED[rail.href];
  if (!seg) return rail.href;
  // Never invent a city. A missing slug used to fall through cityFor(region)
  // to Sarasota, so Boston / New York / unknown still emitted
  // /restaurants/sarasota and /best-beaches/manatee-sarasota.
  if (rail.href === "/best-beaches") {
    const metro = beachMetroForCity(citySlug);
    return metro ? `${rail.href}/${metro}` : null;
  }
  if (!citySlug) return null;
  // A covered market (MARKET_CITIES) has a feed but no published page:
  // /restaurants/jacksonville is a 404 (dynamicParams=false). No link beats a
  // dead one; the rail itself still renders.
  if (!LANDING_CITIES[citySlug]) return null;
  return `${rail.href}/${citySlug}`;
}

/**
 * Homepage Date Night poster → the qualified-intent page, not the in-rail drop.
 * City / lat / lng ride as query params the page already reads. Never invent a city.
 */
export function dateNightIntentHref({ href, cityLabel, lat, lng } = {}) {
  const dest = href || "/date-night";
  const params = new URLSearchParams();
  const city = String(cityLabel || "").split(",")[0].trim();
  if (city) params.set("city", city);
  const la = Number(lat), ln = Number(lng);
  if (Number.isFinite(la) && Number.isFinite(ln)) {
    params.set("lat", String(la));
    params.set("lng", String(ln));
  }
  const q = params.toString();
  return dest + (q ? "?" + q : "");
}

// ── Analytics ────────────────────────────────────────────────────────────────
// The hero swipe rail these cards replace fires these names today. Keep emitting
// them alongside `rail_open` for one release so existing dashboards and funnels
// don't flatline at cutover. Delete this map once the new series has history.
export const LEGACY_HERO_EVENT = {
  beach: 'beach_hero_open',
  datenight: 'datenight_hero_open',
  family: 'family_hero_open',
  trending: 'buzz_hero_open',
  season: 'seasonal_hero_open',
  locals: 'creator_video_hero_open',
  today: 'discovery_hero_open',
};
