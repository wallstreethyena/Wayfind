// Plan stop fit (owner 2026-12-16, after a live New Year's Eve plan came back
// as three coffee shops and an evening hike): every planned stop has to make
// sense for its time of day and its date.
//
//   coffee  one morning coffee, bakery or breakfast stop per day, at most
//   day     outdoor and daylight places (trails, parks, beaches, gardens,
//           zoos, theme parks, museums): before sunset, never at night
//   meal    restaurants: lunch or dinner
//   night   shows, concerts, fireworks, lights, nightlife: evening
//   any     everything else
//
// It also keeps a day from repeating the same kind of place, and marks which
// candidates carry a real Wayfind book button so the planners can put them
// first (they are the stops that earn). PURE: no I/O, no imports from the
// planner itself, so both planners and the guard share one rulebook.

export const FIT_KINDS = Object.freeze(["coffee", "day", "meal", "night", "any"]);

// Preferred start and allowed start window, in minutes after midnight.
export const FIT_WINDOWS = Object.freeze({
  coffee: { preferred: 9 * 60, earliest: 7 * 60, latest: 11 * 60 },
  day: { preferred: 11 * 60, earliest: 8 * 60 + 30, latest: 16 * 60 },
  meal: { preferred: 18 * 60 + 30, earliest: 11 * 60 + 30, latest: 21 * 60 },
  night: { preferred: 19 * 60 + 30, earliest: 17 * 60, latest: 23 * 60 + 30 },
  any: { preferred: 14 * 60, earliest: 9 * 60, latest: 19 * 60 },
});

// The slots a planner may offer, in day order.
const SLOT_GRID = [];
for (let m = 7 * 60 + 30; m <= 23 * 60; m += 30) SLOT_GRID.push(m);

const COFFEE_TYPE = /^(?:coffee_shop|cafe|coffee|bakery|juice_shop|donut_shop|bagel_shop|tea_house|breakfast_restaurant|brunch_restaurant)$/i;
const COFFEE_WORD = /\b(?:coffee|espresso|caf[eé]s?|roast(?:er|ery|ers|ing)|bakery|bakehouse|bake shop|donuts?|doughnuts?|bagels?|tea ?house|juice bar|breakfast|brunch|pancakes?|waffles?)\b/i;
const MEAL_TYPE = /(?:^|_)(?:restaurant|steak_house|bistro|diner|food_court|bar_and_grill|pizza|seafood|sushi|grill|brewpub|gastropub)(?:_|$)|^(?:restaurant|food|dining)$/i;
const MEAL_WORD = /\b(?:restaurant|kitchen|bistro|grill|steak ?house|seafood|tacos?|taqueria|pizzeria|pizza|ramen|sushi|bbq|barbecue|eatery|trattoria|osteria|cantina|chophouse|oyster|fish camp|supper club|dinner|dining|tavern|brasserie)\b/i;
const NIGHT_WORD = /\b(?:fireworks?|new year'?s|nye|countdown|ball drop|concerts?|live music|symphony|orchestra|philharmonic|ballet|opera|nutcracker|theat(?:er|re)|broadway|musical|comedy|improv|stand ?up|cabaret|pub crawl|bar crawl|bar hop|drag show|dinner show|magic show|nightlife|night ?club|lounge|cocktail|speakeasy|rooftop bar|jazz|lights?|illuminations?|glow|lanterns?|light show|drone show|dazzling|after dark|sunset cruise|dinner cruise|ghost tour)\b/i;
const NIGHT_TYPE = /^(?:night_club|bar|pub|cocktail_bar|wine_bar|lounge|performing_arts_theater|concert_hall|comedy_club|live_music_venue|opera_house|amphitheatre|amphitheater)$/i;
const DAY_TYPE = /^(?:park|state_park|national_park|city_park|dog_park|hiking_area|beach|garden|botanical_garden|zoo|aquarium|museum|art_museum|history_museum|science_museum|childrens_museum|amusement_park|water_park|theme_park|nature_preserve|wildlife_park|wildlife_refuge|farm|playground|golf_course|marina|campground|visitor_center|historical_landmark|tourist_attraction_outdoor)$/i;
const DAY_WORD = /\b(?:trails?|hik(?:e|es|ing)|preserve|state park|national park|county park|regional park|nature (?:center|park|walk)|beach(?:es)?|springs|botanical|gardens?|arboretum|zoo|safari|wildlife|sanctuary|rookery|aquarium|museum|science center|planetarium|kayak(?:ing)?|paddle ?board(?:ing)?|canoe(?:ing)?|snorkel(?:ing)?|airboat|dolphin|manatee|farm|u-?pick|playground|splash pad|water park|theme park|amusement park|golf|mini golf|boardwalk|pier|lighthouse|bike|biking|cycling|fishing|eco ?tour|scenic drive|state forest)\b/i;
const THEME_PARK = /\b(?:disney|magic kingdom|epcot|animal kingdom|hollywood studios|universal|islands of adventure|volcano bay|epic universe|seaworld|busch gardens|legoland|aquatica|adventure island)\b/i;

function textOf(c) {
  return [c && c.name, c && c.type, c && c.category, c && c.primaryType,
    ...(Array.isArray(c && c.tags) ? c.tags : []),
    c && c.experienceProfile && c.experienceProfile.category,
    c && c.experienceProfile && c.experienceProfile.subcategory]
    .filter(Boolean).join(" ");
}

/** Minutes after midnight for "7:30 PM", "19:30" or "7 PM"; null when unreadable. */
export function clockMinutes(label) {
  const m = String(label || "").trim().match(/^(\d{1,2})(?::(\d{2}))?\s*([ap])?\.?\s*m?\.?$/i);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] || 0);
  if (h > 23 || min > 59) return null;
  const ap = m[3] ? m[3].toLowerCase() : null;
  if (ap === "p" && h < 12) h += 12;
  if (ap === "a" && h === 12) h = 0;
  if (!ap && !m[2]) return null;
  return h * 60 + min;
}

/** "7:30 PM" for 1170. */
export function clockLabel(minutes) {
  const h24 = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  const h = h24 % 12 || 12;
  return `${h}:${String(m).padStart(2, "0")} ${h24 < 12 ? "AM" : "PM"}`;
}

/** The time-of-day kind of one grounded candidate. */
export function stopFitKind(c) {
  if (!c || typeof c !== "object") return "any";
  const blob = textOf(c);
  const primary = String(c.primaryType || "");
  if (c.itemType === "event") {
    const start = clockMinutes(c.startTime);
    if (start != null) return start >= 17 * 60 ? "night" : start < 11 * 60 && COFFEE_WORD.test(blob) ? "coffee" : "any";
    if (NIGHT_WORD.test(blob)) return "night";
    if (DAY_WORD.test(blob) || THEME_PARK.test(blob)) return "day";
    return "any";
  }
  if (COFFEE_TYPE.test(primary)) return "coffee";
  if (NIGHT_TYPE.test(primary)) return "night";
  // A restaurant's own type wins over a name like "Cafe Ponte".
  if (MEAL_TYPE.test(primary)) return "meal";
  if ((COFFEE_WORD.test(c.name || "") && !MEAL_WORD.test(c.name || "")) || (!primary && COFFEE_WORD.test(blob) && !MEAL_WORD.test(blob))) return "coffee";
  if (DAY_TYPE.test(primary) || THEME_PARK.test(blob)) return "day";
  if (/^(?:dessert_shop|ice_cream_shop|candy_store|chocolate_shop)$/i.test(primary)) return "any";
  if (NIGHT_WORD.test(c.name || "")) return "night";
  if (MEAL_WORD.test(blob) || c.category === "food" || (c.experienceProfile && c.experienceProfile.category === "food")) return "meal";
  if (DAY_WORD.test(blob)) return "day";
  if (NIGHT_WORD.test(blob)) return "night";
  return "any";
}

/** True when a planned start minute is a sensible time for this candidate. */
export function fitsTimeOfDay(c, minute) {
  if (minute == null) return true;
  const kind = stopFitKind(c);
  const w = FIT_WINDOWS[kind];
  if (kind === "meal") return (minute >= 11 * 60 + 30 && minute <= 14 * 60 + 30) || (minute >= 17 * 60 && minute <= w.latest);
  return minute >= w.earliest && minute <= w.latest;
}

/** What "the same kind of place" means for the no-repeat rule. Events never repeat-block. */
export function repeatKey(c) {
  if (!c || c.itemType === "event") return null;
  const kind = stopFitKind(c);
  if (kind === "coffee") return "coffee";
  const primary = String(c.primaryType || "").toLowerCase();
  if (primary && primary !== "point_of_interest" && primary !== "establishment" && primary !== "tourist_attraction") return primary;
  const sub = c.experienceProfile && c.experienceProfile.subcategory;
  if (sub) return String(sub).toLowerCase();
  const type = String(c.type || c.category || "").toLowerCase().trim();
  return type && type !== "place" ? type : null;
}

/** True when the candidate carries a real Wayfind book or ticket button. */
export function isBookable(c) {
  return Boolean(c && c.bookable === true);
}

/** Score bonus that puts bookable stops first when quality is close. */
export const BOOKABLE_BOOST = 8;

/**
 * Whether `c` may join a day that already holds `dayCands` (in planned order,
 * the last one being the stop just before it). Enforces one coffee per day,
 * no two of the same kind of place in one day, and no second daytime or
 * flexible outing on a theme park day.
 */
/** A theme or water park takes the whole day. */
export function isAllDayPark(c) {
  if (!c) return false;
  return /^(?:amusement_park|theme_park|water_park)$/i.test(String(c.primaryType || "")) || THEME_PARK.test(String(c.name || ""));
}

export function canJoinDay(c, dayCands = []) {
  if (!c) return false;
  const kind = stopFitKind(c);
  if (kind === "coffee" && dayCands.some((d) => stopFitKind(d) === "coffee")) return false;
  // A theme park day (the park itself or its holiday event) has no second
  // daytime or flexible outing (a church or a museum after Universal);
  // morning coffee, dinner and evening plans are fine.
  const outing = (k) => k === "day" || k === "any";
  if (outing(kind) && dayCands.some((d) => isAllDayPark(d))) return false;
  if (isAllDayPark(c) && dayCands.some((d) => outing(stopFitKind(d)))) return false;
  const key = repeatKey(c);
  if (key && dayCands.some((d) => repeatKey(d) === key)) return false;
  return true;
}

/** Order rank for a day: morning coffee, daylight places, flexible, meal, night. */
const RANK = { coffee: 0, day: 1, any: 2, meal: 3, night: 4 };
export function fitRank(c) {
  return RANK[stopFitKind(c)] ?? 2;
}

/**
 * Start times for one day's stops. `stops` is [{ place, fixed }] where
 * `fixed` is a clock label that must stay (a real event start or a verified
 * slot). Unfixed stops get the free slot nearest their kind's preferred
 * time, at least 90 minutes from every other stop (the plan validator's
 * spacing) and clear of any timed event (`overlaps`). Returns labels by index.
 */
export function fitSlotLabels(stops, { overlaps = null } = {}) {
  const out = new Array(stops.length).fill(null);
  const taken = [];
  stops.forEach((s, i) => {
    const m = clockMinutes(s.fixed);
    if (m != null) { out[i] = s.fixed; taken.push({ place: s.place, minute: m }); }
  });
  const meals = stops.filter((s) => !s.fixed && stopFitKind(s.place) === "meal").length;
  const order = stops
    .map((s, i) => ({ s, i }))
    .filter(({ i }) => out[i] == null)
    .sort((a, b) => fitRank(a.s.place) - fitRank(b.s.place) || a.i - b.i);
  let mealSeen = 0;
  for (const { s, i } of order) {
    const kind = stopFitKind(s.place);
    const w = FIT_WINDOWS[kind];
    // Two meals in a day: the first is lunch, the second dinner.
    let preferred = w.preferred;
    if (kind === "meal" && meals > 1 && mealSeen === 0) preferred = 12 * 60 + 30;
    if (kind === "meal") mealSeen += 1;
    // At least 90 minutes apart, and never inside a timed event or its travel.
    const free = (m) => taken.every((t) => Math.abs(t.minute - m) >= 90
      && !(overlaps && overlaps({ candidate: s.place, minute: m }, { candidate: t.place, minute: t.minute })));
    const inWindow = SLOT_GRID.filter((m) => fitsTimeOfDay(s.place, m) && free(m));
    const pool = inWindow.length ? inWindow : SLOT_GRID.filter(free);
    if (!pool.length) continue;
    pool.sort((a, b) => Math.abs(a - preferred) - Math.abs(b - preferred));
    taken.push({ place: s.place, minute: pool[0] });
    out[i] = clockLabel(pool[0]);
  }
  return out;
}

/**
 * Clears a model-suggested time that does not fit its stop (an evening hike,
 * a 3 PM coffee) so the slotter picks a sensible one. A real event start is
 * never cleared. `catalog` maps id -> candidate.
 */
export function clearMisfitSlots(stops, catalog) {
  return (Array.isArray(stops) ? stops : []).map((stop) => {
    const c = catalog.get(String(stop && (stop.id || stop.entityId)));
    if (!c) return stop;
    const minute = clockMinutes(stop.slotLabel);
    const eventStart = c.itemType === "event" ? clockMinutes(c.startTime) : null;
    return minute != null && eventStart == null && !fitsTimeOfDay(c, minute) ? { ...stop, slotLabel: null } : stop;
  });
}

/**
 * Drops a second coffee stop and a repeat of the same kind of place from a
 * day whose stops are already in time order (the earlier one stays). Run it
 * after times are checked, so a stop that could not be scheduled never
 * pushes out one that could. Never empties a day.
 */
export function dedupeDayStops(stops, catalog) {
  const list = Array.isArray(stops) ? stops : [];
  const kept = [];
  const keptCands = [];
  for (const stop of list) {
    const c = catalog.get(String(stop && (stop.id || stop.entityId)));
    if (!c) { kept.push(stop); continue; }
    if (keptCands.length && !canJoinDay(c, keptCands)) continue;
    kept.push(stop);
    keptCands.push(c);
  }
  return kept.length ? kept : list.slice(0, 1);
}

/** The fit word the model sees for each candidate. */
export function fitHint(c) {
  return { coffee: "morning", day: "daytime", meal: "lunch_or_dinner", night: "evening", any: "any" }[stopFitKind(c)];
}
