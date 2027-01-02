// lib/plannerRecommend.js — the site AI answers exactly what was asked
// (owner 2026-11-28: "I ask for recommendations for one recommendation. It
// gives me three. It builds an itinerary for me without me even asking ... the
// worst thing you can do is for someone asking for one thing and you provide
// them with completely something else").
//
// readAsk() reads WHAT the visitor wants: a plan, or picks (and how many). A
// plan is built only when they ask for one; picks come back in exactly the
// count asked, three when no count is given (owner 2026-10-24: people like
// options). rankRecommendations() picks them from real Wayfind places, knowing
// the local time, the weather and whether each place is open right now:
//   - a place closed right now is never offered for "now"
//   - a place with no verified hours is labeled "Hours not listed", never
//     called open
//   - rain or a storm favors indoor picks, evening favors dinner and
//     nightlife, morning favors breakfast and coffee
// PURE: no network, no clock reads. Every input is an argument.
import { canScheduleOnDate } from "./plannerGeo.js";
import { townKmFrom, weekdayOfYmd } from "./plannerParse.js";
import { eventLocalClock } from "./eventVisitFacts.js";
import { EVENING_START, openStatusAt, plannerHoliday, sameDaySlots } from "./plannerSameDay.js";
import { experienceFacet, experienceProfile, matchesExperienceFacets } from "./experienceCatalog.js";
import { CRAVINGS, askedCraving, isNamedFor, DEFAULT_PICKS, MAX_PICKS, SUBJECTS, askedCount, askedSubject, readAsk, dayPart, askedWhen, asksToEditPlan, askedModifiers, normalizeAskText, cravingHit as readCravingHit, isSweetCounter } from "./plannerAsk.js";
import { isStrongQuickService } from "./quickService.js";
import { displayedWfScore } from "./creatorBoost.js";
import { toDisplayScore } from "./score.js";

export { CRAVINGS, askedCraving, DEFAULT_PICKS, SUBJECTS, askedCount, askedSubject, readAsk, dayPart, askedWhen, asksToEditPlan, askedModifiers, normalizeAskText };

// ── ranking ──────────────────────────────────────────────────────────────

const OUTDOOR_RX = /\b(park|beach|trail|garden|preserve|nature|springs?|zoo|boat|kayak|paddle|cruise|tour|outdoor|golf|marina|pier|campground|farm|market)\b/;
const INDOOR_RX = /\b(museum|restaurant|bar|pub|cafe|coffee|aquarium|theater|theatre|cinema|movie|mall|bowling|arcade|escape|gallery|brewery|lounge|bakery|spa|indoor|kitchen|bistro|grill)\b/;
const EVENING_RX = /\b(restaurant|bar|pub|brewery|cocktail|lounge|nightlife|night_club|steak|seafood|italian|sushi|bistro|grill|live music|theater|theatre|comedy|wine)\b/;
const MORNING_RX = /\b(breakfast|brunch|coffee|cafe|bakery|diner|donut)\b/;
// What a kids ask is looking for: something to DO. A family restaurant is not an activity (live 2026-12-12: "fun for
// kids Saturday morning" got a Chili's and a Cuban grill beside one drive in).
const KIDS_ACTIVITY_RX = /\b(zoo|aquarium|playground|museum|trampoline|arcade|bowling|park|amusement|farm|splash|mini golf|miniature golf|skating|rink|science|library|theater|theatre|cinema|movie|nature|beach|pool|climbing|go kart|karting|laser tag|petting|carousel|planetarium|garden|springs?|playhouse|fun center|adventure)\b/;
const FOOD_TYPE_RX = /\b(restaurant|food|dining|eatery|cafe|bakery|steak|seafood|sushi|pizza|pizzeria|taco|grill|bistro|kitchen|diner|bbq|burger|bar|pub|brewery)\b/;
const FOOD_RX = /\b(restaurant|food|dining|eatery|cafe|bakery|steak|seafood|sushi|pizza|taco|grill|bistro|kitchen|diner|bbq|burger)\b/;

function bag(c) {
  return [c.type, c.category, c.primaryType, ...(Array.isArray(c.tags) ? c.tags : []), c.name].filter(Boolean).join(" ").toLowerCase().replace(/_/g, " ");
}

// The Wayfind Score is stored 0 to 100 (lib/wayfindScore.js); a Google rating is 0 to 5. Both become 0 to 10 here, so
// open now, distance, weather and time of day can actually move a pick (owner 2026-12-01: an 18 mile seafood room
// with a high score outranked every close, quick, open place because the score was read on the 0 to 100 scale and
// every other signal was worth a point or two). Null stays null upstream ("Score pending"); here it is a neutral 6.
export function qualityOutOfTen(c) {
  const s = Number(c && c.wfScore);
  if (Number.isFinite(s) && s > 0) return s > 10 ? s / 10 : s;
  const r = Number(c && c.rating);
  if (Number.isFinite(r) && r > 0) return r * 2;
  return 6;
}

/**
 * The Wayfind Score a chat card shows, out of 10, or null ("no badge"). PURE.
 * The same rule as the site's score chip (app/components/kit.js PlaceScoreChip): a stamped governed score first, else
 * the official displayed score (base, creator video, trending, distance). Never a second formula, never the raw
 * Google rating, and never a number for an event or an unrated place.
 */
export function shownScoreOutOfTen(c, km = null) {
  if (!c || c.itemType === "event") return null;
  if (Number.isFinite(c.governedScore) && c.governedScore > 0) return toDisplayScore(c.governedScore);
  const s = Number(c.wfScore);
  if (!Number.isFinite(s) || s <= 0) return null;
  const distMi = Number.isFinite(km) ? km * 0.621371 : undefined;
  return toDisplayScore(displayedWfScore({
    id: c.id, name: c.name, address: c.address, city: c.city, wfScore: s > 10 ? s : s * 10,
    creator_video: c.creatorVideo === true, featured_creator_video: c.featuredCreatorVideo === true,
    trending: c.trending === true, distMi,
  }, c.city || undefined));
}

/**
 * Did the visitor ask for MORE of what they just got ("show me 3 more dinner spots", "what else", "other options")?
 * Only then are the picks already on their screen left out, so "more" never hands back the same three. PURE.
 */
// "More dinner ideas?" counts too: it brought back the same three places (found live 2026-12-31).
const MORE_RX = /\b(?:\d+\s+more|more\s+(?:like|of|options?|ideas?|spots?|places?|picks?|choices?)|(?:^|(?!(?:with|has|have|having|got|offers?|serves?)\b)\b[a-z']+[\s,]+|[.!?,]\s*)more\s+(?!(?:than|about|info|information|details?|time|popular|hours|parking|for)\b)(?:[a-z]+\s+){0,2}(?:ideas?|spots?|places?|picks?|restaurants?|bars?|breweries|dinners?|lunch|brunch|breakfast|tacos?|coffee|hotels?|museums?|parks?|beach(?:es)?|things?\s+to\s+do)|show\s+me\s+more|any\s*more|what\s+else|something\s+else|anything\s+else|other\s+(?:options?|ideas?|spots?|places?|picks?|choices?)|different\s+(?:ones?|options?|spots?|places?))\b/i;
export function asksForMore(text) {
  return MORE_RX.test(String(text || ""));
}

/**
 * What Santa offers under an answer, so the visitor is never left to think of the next question (owner 2026-12-11:
 * "ask if the user wants more or change the vibe/category ... don't wait for the user to engage us"). PURE.
 * First "More like these" (the same ask again; the server leaves out what is already shown), then five other vibes,
 * never the one just answered. Every sentence is one the planner's own reader takes as a request for picks, and it
 * names the same area so a tap never asks "which city?". No prices, no dashes.
 */
const FOLLOW_UP_VIBES = Object.freeze([
  Object.freeze({ id: "dinner", label: "Dinner", text: "Dinner spots", keys: ["dinner", "food", "lunch"] }),
  Object.freeze({ id: "drinks", label: "Drinks", text: "Cocktail bars", keys: ["bars"] }),
  Object.freeze({ id: "dessert", label: "Dessert", text: "Dessert spots", keys: ["dessert"] }),
  Object.freeze({ id: "fun", label: "Something fun", text: "Fun things to do", keys: ["fun", "events"] }),
  Object.freeze({ id: "music", label: "Live music", text: "Live music spots", keys: ["live_music"] }),
  Object.freeze({ id: "coffee", label: "Coffee", text: "Coffee shops", keys: ["coffee", "brunch", "breakfast"] }),
  Object.freeze({ id: "kids", label: "With kids", text: "Things to do with kids", keys: ["kids"] }),
]);
export function followUpPrompts({ subject, focus, areaName, count = DEFAULT_PICKS } = {}) {
  const area = String(areaName || "").trim();
  if (!area) return [];
  const n = Math.min(Math.max(Number(count) || DEFAULT_PICKS, 1), DEFAULT_PICKS);
  const noun = String(focus || "").trim();
  const out = [];
  if (noun) out.push({ id: "more", label: "More like these", text: `Show me ${n} more ${noun} in ${area}` });
  for (const v of FOLLOW_UP_VIBES) {
    if (out.length >= 6) break;
    if (v.keys.includes(subject)) continue;
    out.push({ id: v.id, label: v.label, text: `${v.text} in ${area}` });
  }
  return out;
}

/** Is this place quick service by what it IS (Google primary type or its own name), the /quick-bite rule. PURE. */
export function isQuickPick(c) {
  if (!c || c.itemType === "event") return false;
  const snake = (v) => String(v || "").toLowerCase().trim().replace(/[\s-]+/g, "_");
  const types = (Array.isArray(c.tags) ? c.tags : []).map(snake);
  const row = { name: c.name, primaryType: snake(c.primaryType || c.type) || null, types };
  // A name like "Rocco's Tacos & Tequila Bar" passes the shared name test on "tacos", but a bar, cantina or
  // tavern in the name means table service. Only a quick primary type outranks it.
  const plainName = String(c.name || "").replace(COUNTER_BAR, " ");
  if (SIT_DOWN_NAME.test(plainName) && !QUICK_PRIMARY.has(row.primaryType)) return false;
  if (isStrongQuickService(row)) return true;
  return c.experienceProfile?.subcategory === "quickbites" && isStrongQuickService({ ...row, primaryType: row.primaryType || "meal_takeaway" });
}

// Names and types suggest daytime service. Confirmed evening hours take precedence.
const DAYTIME_NAME = /\b(breakfast|brunch|lunch|luncheonette|cr[eê]perie|waffles?|pancakes?|bagels?|donuts?|doughnuts?)\b/i;
const DAYTIME_PRIMARY = new Set(["breakfast_restaurant", "brunch_restaurant", "coffee_shop", "bagel_shop", "donut_shop", "bakery", "cafe"]);
export function isDaytimeOnly(c, { dates = [], nowMs } = {}) {
  if (!c || c.itemType === "event") return false;
  const primary = String(c.primaryType || c.type || "").toLowerCase().trim().replace(/[\s-]+/g, "_");
  if (!DAYTIME_NAME.test(String(c.name || "")) && !DAYTIME_PRIMARY.has(primary)) return false;

  const timezone = c.timeZone || c.timezone || c.ownedHours?.timezone;
  const clock = !dates.length && Number.isFinite(nowMs) ? eventLocalClock({ ...c, timezone }, new Date(nowMs)) : null;
  const serviceDates = clock ? [clock.day] : dates;
  return !serviceDates.some((date) => sameDaySlots(c, { date, earliestMinute: EVENING_START }).length > 0);
}

const SIT_DOWN_NAME = /\b(bar|tequila|cantina|tavern|pub|brewery|brewpub|taproom|bistro|brasserie|trattoria|osteria|grille?)\b/i;
// A juice, smoothie, poke or coffee "bar" is a counter, not a bar.
const COUNTER_BAR = /\b(juice|smoothie|poke|salad|acai|açaí|espresso|coffee|snack|bowl)\s+bar\b/gi;
const QUICK_PRIMARY = new Set(["fast_food_restaurant", "sandwich_shop", "deli", "meal_takeaway", "food_court", "bagel_shop", "donut_shop", "coffee_shop", "cafe", "bakery", "juice_shop", "ice_cream_shop", "dessert_shop", "acai_shop"]);

// Distance rings for a "near" ask, in km: about 5 miles, then 10, then 15. A close confirmed-open place comes first,
// then a farther confirmed-open one, and only then a place whose hours are not listed.
const NEAR_RINGS_KM = [8, 16, 24];
export const NEAR_MAX_KM = NEAR_RINGS_KM[NEAR_RINGS_KM.length - 1];

function kmBetween(a, b) {
  if (!a || !b || !Number.isFinite(a.lat) || !Number.isFinite(b.lat)) return null;
  const r = (x) => (x * Math.PI) / 180, dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** A plain label for a place's type: "Coffee shop", not "coffee_shop". PURE. */
export function plainType(c) {
  if (c.itemType === "event") return "Event";
  const raw = String(c.primaryType || c.category || c.type || "").replace(/_/g, " ").trim();
  if (!raw || /^place$/i.test(raw)) return null;
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
}

// How long a visit has to fit for a place that is open now but has no slot left before midnight.
const LATE_VISIT_MS = 60 * 60 * 1000;

/**
 * Pick exactly `count` places from grounded candidates. PURE.
 * @returns {{ picks: Array<{id,name,href,city,type,status,statusLabel,take,isFood,distanceMi}>, closedSkipped: number, matched: number }}
 */
export function rankRecommendations(candidates, {
  count = DEFAULT_PICKS, subject = "fun", nowMs, localHour, weather = null, origin = null,
  when = { when: "now" }, maxKm = 40, targetDate = null, indoors = false, dayWindow = null, dayWindowStrict = true,
  dates = [], facets = [], similar = false, near = false, cheap = false, late = false,
  exclude = null, craving = null, areaKm = null, nearestFirst = false,
} = {}) {
  const subj = SUBJECTS.find((s) => s.key === subject) || SUBJECTS.find((s) => s.key === "fun");
  const quick = Boolean(subj.quick);
  // A quick bite is near by nature: nobody on a lunch break drives 18 miles.
  const close = near || quick;
  // A named neighborhood ("on St Armands Circle", "in Ybor") is searched in rings around its own point: the first ring,
  // then twice and three times that only when too few picks are inside (live Dec 26: picks 9 to 10 mi away).
  const areaRings = Number.isFinite(areaKm) && areaKm > 0 ? [areaKm, areaKm * 2, areaKm * 3] : null;
  // A named dish or cuisine is worth a longer drive than "anything close": the nearest real one wins, however far the ring.
  const radiusKm = areaRings ? Math.min(maxKm, areaRings[2]) : close && !craving ? Math.min(maxKm, NEAR_MAX_KM) : maxKm;
  const part = dayPart(localHour);
  const wet = Boolean(weather && weather.wet);
  const askedDate = dayWindow?.date || targetDate || (Number.isFinite(nowMs) ? eventLocalClock({ timezone: "America/New_York" }, new Date(nowMs))?.day : null);
  const holiday = askedDate ? plannerHoliday(askedDate) : null;
  const eligibilityDates = dates.length ? dates : [targetDate].filter(Boolean);
  const dateNight = facets.includes("datenight");
  const serviceDates = dayWindow?.date ? [dayWindow.date] : eligibilityDates;
  const probeMs = when.when === "tonight" && Number.isFinite(nowMs) && Number.isFinite(localHour)
    ? nowMs + Math.max(0, (when.hour - localHour) * 3600 * 1000)
    : nowMs;
  const seen = new Set();
  let closedSkipped = 0, matched = 0;
  const scored = [];
  // Picks already on the visitor's screen, left out only when they asked for more (see asksForMore).
  const shown = new Set((Array.isArray(exclude) ? exclude : []).map(String));
  for (const c of Array.isArray(candidates) ? candidates : []) {
    if (!c || !c.id || !c.name) continue;
    if (shown.has(String(c.id))) continue;
    const nameKey = String(c.name).toLowerCase().replace(/\s*\(.*?\)\s*/g, "").trim();
    if (seen.has(nameKey)) continue;
    const text = bag(c);
    // They named a thing: a place that does not carry it is not an answer, so it never fills a card (owner 2027-01-01,
    // "Those are not brazilian dude").
    const hit = craving ? readCravingHit(c, craving) : null;
    if (craving && !hit) continue;
    if (subj.kind && c.itemType !== subj.kind) continue;
    const profile = c.experienceProfile || (facets.length ? experienceProfile(c) : null);
    if (facets.length && !matchesExperienceFacets(profile, facets)) continue;
    // A date night is a sit-down evening, never a counter (live Dec 1: a poke counter for "date night St Pete").
    if (dateNight && isQuickPick(c)) continue;
    if (quick) {
      if (!isQuickPick(c)) continue;
    } else if (subj.match && !(craving && ["food", "dinner", "lunch", "fun"].includes(subj.key)) && !subj.match.test(text)) {
      const evidence = profile?.facets.map((id) => experienceFacet(id)?.label).filter(Boolean).join(" ").toLowerCase();
      if (!evidence || !subj.match.test(evidence)) continue;
    }
    if (eligibilityDates.length && !eligibilityDates.some((date) => canScheduleOnDate(c, date).allowed)) continue;
    const indoorMatch = INDOOR_RX.test(text) && !OUTDOOR_RX.test(text);
    if (indoors && !indoorMatch) continue;
    if (subj.key === "fun" && !similar && !craving && !facets.length && c.itemType !== "event" && FOOD_RX.test(text) && !/\b(arcade|bowling|escape|amusement|attraction|museum|theater|zoo|aquarium|park|tour)\b/.test(text)) continue;
    const km = origin ? kmBetween(origin, c) : null;
    // No map point: judge by its town, and an unknown town waits behind close places. Never shown as a distance.
    const rankKm = km ?? (origin && c.itemType !== "event" ? townKmFrom(c.city, origin) ?? 20 : null);
    if (rankKm != null && rankKm > radiusKm) continue;
    // Inside a neighborhood only a real map point proves the place is there; a town guess does not.
    if (areaRings && km == null) continue;
    if ((dateNight || subj.key === "dinner") && isDaytimeOnly(c, { dates: serviceDates, nowMs })) continue;
    // A place known to be pricey is not a cheap pick. For food, "cheap" means a $ place, or a counter-service place
    // at $$ or unlisted price; a $$ sit-down room (live Dec 1: Columbia, Cooper's Hawk for "cheap eats") is not cheap.
    const priceNum = Number.isFinite(c.priceNum) ? c.priceNum : null;
    if (cheap && priceNum != null && priceNum >= 3) continue;
    // With a cuisine named, price orders the list instead of emptying it: a $$ Brazilian kitchen beats a $ cake shop.
    if (cheap && subj.food && !craving && c.itemType !== "event" && !(priceNum != null && priceNum <= 1) && !isQuickPick(c)) continue;
    matched += 1;
    const verifiedSlot = dayWindow ? sameDaySlots(c, dayWindow)[0] : null;
    // Holiday with unconfirmed hours: the slot, if any, comes from the ordinary week. Offered after every confirmed place.
    const holidaySlot = !verifiedSlot && holiday && dayWindow ? sameDaySlots(c, { ...dayWindow, usualHours: true })[0] : null;
    // A typed "tonight" wants verified hours. A place without a slot is held back, and used only when no place nearby
    // has verified hours left tonight (live Dec 2, 10:09 PM: "dinner tonight in Sarasota" came back empty).
    let noSlot = Boolean(dayWindow && dayWindowStrict && !verifiedSlot && !holidaySlot);
    const lateProbe = late && Number.isFinite(nowMs) && Number.isFinite(localHour) && localHour < 22
      ? nowMs + (22 - localHour) * 3600 * 1000 : null;
    // For a named day, known hours answer it: closed that day (or before dinner) is left out, open that day says so.
    const laterDate = when.when === "later" && !dates.length && c.itemType !== "event" && c.ownedHours ? targetDate : null;
    const laterWindow = { date: laterDate, earliestMinute: subj.key === "dinner" || dateNight ? EVENING_START : 0 };
    const laterConfirmed = laterDate ? sameDaySlots(c, laterWindow).length > 0 : false;
    const laterSlots = laterDate ? (laterConfirmed ? [true] : sameDaySlots(c, { ...laterWindow, usualHours: true })) : null;
    if (laterSlots && !laterSlots.length) { closedSkipped += 1; continue; }
    let status = when.when === "later" ? "later" : openStatusAt(c, lateProbe ?? probeMs);
    if (c.itemType === "event" && when.when !== "later") {
      const clock = eventLocalClock(c, new Date(nowMs));
      const nextSlots = clock && sameDaySlots(c, {
        date: clock.day, earliestMinute: Math.max(clock.minute + 10, when.when === "tonight" ? 17 * 60 : 0),
      });
      if (!nextSlots?.length) continue;
      status = "today";
    }
    // A place open right now says "Open now"; the slot label is for a place that opens later tonight (live Dec 1,
    // 8:39 PM: "Open at 9:00 PM tonight" on places already open read as if they opened at 9).
    const slot = verifiedSlot && status !== "open" ? verifiedSlot : null;
    if (slot) status = "scheduled";
    else if (holidaySlot) status = "usual";
    if (status === "closed") { closedSkipped += 1; continue; }
    // Slots stop at midnight, so late in the evening a place open now whose verified hours still hold an hour later (a
    // 24 hour diner at 11:30 PM) is a real open pick, not a held back one.
    const lateWindowNow = Number.isFinite(dayWindow?.earliestMinute) && dayWindow.earliestMinute + 180 > 24 * 60
      && Number.isFinite(localHour) && localHour * 60 >= dayWindow.earliestMinute - 30;
    if (noSlot && lateWindowNow && status === "open" && Number.isFinite(probeMs) && openStatusAt(c, probeMs + LATE_VISIT_MS) === "open") noSlot = false;
    // Known hours with no slot left means it closes too soon for a visit; only a place with no listed hours waits.
    if (noSlot && status !== "unknown" && status !== "usual") { closedSkipped += 1; continue; }
    seen.add(nameKey);
    let score = qualityOutOfTen(c);
    if (status === "open" || status === "today") score += 2;
    if (status === "usual") score += 1;
    if (wet && OUTDOOR_RX.test(text) && !INDOOR_RX.test(text)) score -= 4;
    // Food is indoors either way; rain only reorders activities.
    if (wet && !subj.food && INDOOR_RX.test(text)) score += 1;
    if ((part === "evening" || part === "late" || when.when === "tonight") && EVENING_RX.test(text)) score += 1.5;
    if (part === "morning" && when.when === "now" && MORNING_RX.test(text)) score += 1.5;
    if (cheap && priceNum != null) score += priceNum <= 1 ? (craving ? 2 : 1) : priceNum === 2 ? 0 : -1;
    if (cheap && craving && priceNum == null && isQuickPick(c)) score += 1;
    // Distance: a close ask weighs every mile (about 1 point per 2 miles); an ordinary ask still prefers closer.
    if (rankKm != null) score -= close || areaRings ? rankKm / 3 : rankKm / 10;
    // The dish or cuisine they named: a place that carries it comes first, by a wide margin.
    const cravingHit = hit;
    // A place that only carries a tag for it waits behind one that is it by name or main type, unless it is much better.
    if (craving && isNamedFor(c, craving)) score += 1.5;
    // Asked for a meal, a cake or coffee counter that shares the cuisine waits behind every real kitchen.
    const counter = Boolean(craving && subj.food && !["coffee", "dessert", "breakfast", "brunch", "quick"].includes(subj.key) && c.itemType !== "event" && isSweetCounter(c)
      && !/^(?:donuts|ice_cream|tacos|poke)$/.test(craving.key) && !craving.understood);
    // A kids ask wants an activity. A place that is only food waits behind every real activity.
    const typeText = [c.type, c.category, c.primaryType].filter(Boolean).join(" ").toLowerCase().replace(/_/g, " ");
    const kidsActivity = subj.key === "kids" && c.itemType !== "event" ? KIDS_ACTIVITY_RX.test(text) && !FOOD_TYPE_RX.test(typeText) : null;
    if (kidsActivity) score += 2;
    scored.push({ c, score: laterConfirmed ? score + 3 : laterSlots ? score + 1 : score, status, km: rankKm, shownKm: km, text, laterHours: laterConfirmed ? "confirmed" : laterSlots ? "usual" : null, verifiedSlot: slot, noSlot, cravingHit, counter, offAsk: kidsActivity === false });
  }
  // Held back places come in only when nothing nearby has verified hours left. They still say "Hours not listed".
  // The thing itself beats the kind it belongs to: a place that lists feijoada comes alone, before any Brazilian kitchen.
  if (scored.some((row) => row.cravingHit === "exact")) for (let i = scored.length - 1; i >= 0; i -= 1) if (scored[i].cravingHit !== "exact") scored.splice(i, 1);
  if (scored.some((row) => !row.offAsk)) for (let i = scored.length - 1; i >= 0; i -= 1) if (scored[i].offAsk) scored.splice(i, 1);
  const hoursFallback = scored.length > 0 && scored.every((row) => row.noSlot);
  if (!hoursFallback) for (let i = scored.length - 1; i >= 0; i -= 1) if (scored[i].noSlot) scored.splice(i, 1);
  // The catalog already ordered similarity. Ordinary picks still use the
  // local time, weather, distance and Wayfind quality checks above.
  if (!similar) scored.sort((a, b) => b.score - a.score || String(a.c.name).localeCompare(String(b.c.name)));
  // "Anything closer?" asks for one thing: distance. A place with no known distance goes last.
  if (nearestFirst && !similar) scored.sort((a, b) => (a.shownKm ?? Infinity) - (b.shownKm ?? Infinity) || b.score - a.score);
  const want = Math.max(1, Math.min(MAX_PICKS, count));
  const meals = scored.filter((row) => !row.counter);
  const chosen = similar ? scored.slice(0, want) : nearestFirst ? meals.slice(0, want) : choosePicks(meals, want, { close, rings: areaRings });
  if (!similar && chosen.length < want) chosen.push(...choosePicks(scored.filter((row) => row.counter), want - chosen.length, { close, rings: areaRings }));
  const picks = chosen.map(({ c, status, shownKm: km, text, verifiedSlot, cravingHit, laterHours }) => ({
    id: String(c.id),
    name: String(c.name),
    href: c.detailHref || null,
    city: c.city || null,
    type: plainType(c),
    status,
    statusLabel: verifiedSlot ? `Open at ${verifiedSlot} ${dayWindow.tonight ? "tonight" : "today"}` : status === "open" && when.when === "tonight" ? "Open this evening" : status === "later" && laterHours === "usual" ? STATUS_LABEL.usual : status === "later" && laterHours === "confirmed" ? `Open ${holiday || WEEKDAY[weekdayOfYmd(targetDate)]}` : STATUS_LABEL[status],
    take: c.take || null,
    fitReason: quick && km != null
      ? `Quick service, about ${Math.round(km * 0.621371 * 10) / 10} mi away.`
      : (indoors || (wet && !subj.food)) && INDOOR_RX.test(text) && !OUTDOOR_RX.test(text)
      ? `An indoor ${plainType(c)?.toLowerCase() || "stop"} fits ${indoors ? "your indoor preference" : "a rainy day"}.`
      : c.take || (km != null && origin?.name ? `About ${Math.round(km * 0.621371 * 10) / 10} mi from ${origin.name}.` : null),
    isFood: c.itemType !== "event" && (Boolean(subj.food) || FOOD_RX.test(text)),
    distanceMi: km != null ? Math.round(km * 0.621371 * 10) / 10 : null,
    // The card's photo and score badge (owner 2026-12-08: chat picks had neither). The photo is the place's own, as
    // search returned it; no photo and no score both stay null, and the card then draws without them.
    score: shownScoreOutOfTen(c, km),
    photo: typeof c.photo === "string" && c.photo.trim() ? c.photo.trim().slice(0, 500) : null,
    lat: Number.isFinite(c.lat) ? c.lat : null,
    lng: Number.isFinite(c.lng) ? c.lng : null,
    // What Wayfind holds about this place, for the host's own words (lib/plannerPickVoice.js). Server only: the
    // planner route strips `facts` before the reply leaves.
    facts: {
      price: c.price || null,
      free: c.isFree === true,
      tags: [...new Set((c.tags || []).map((t) => String(t).replace(/_/g, " ")).filter((t) => t && !/^(?:point of interest|establishment|place|food|store)$/.test(t)))].slice(0, 8),
      trending: c.trending === true,
      // True only when this place's own name, type or tags carry the dish or cuisine they asked for.
      matchesAsk: craving ? (cravingHit === "exact" ? craving.key.replace(/_/g, " ") : false) : null,
      // They named a dish and this place carries only the kind it belongs to. The host says exactly that.
      closestKind: craving && cravingHit === "wide" ? craving.wide || "the closest kind" : null,
      startTime: c.itemType === "event" ? c.startTime || null : null,
      scheduleNote: c.itemType === "event" ? c.scheduleNote || null : null,
    },
  }));
  return { picks, closedSkipped, matched, hoursFallback: hoursFallback && picks.length > 0 };
}

const CONFIRMED = new Set(["open", "today", "scheduled", "later"]);

/**
 * Take `want` picks from the scored list. PURE.
 * A place confirmed open (or on today) always comes before one whose hours are not listed, so an unknown never fills a
 * slot a good open place could have had. A close ask also walks out in rings: confirmed open within 5 miles, then 10,
 * then 15, and only then unknown hours, closest ring first.
 */
export function choosePicks(scored, want, { close = false, rings = null } = {}) {
  const taken = new Set();
  const out = [];
  const take = (pred) => {
    for (const row of scored) {
      if (out.length >= want) return;
      if (taken.has(row) || !pred(row)) continue;
      taken.add(row);
      out.push(row);
    }
  };
  const confirmed = (row) => CONFIRMED.has(row.status);
  const within = (km) => (row) => row.km == null || row.km <= km;
  // A neighborhood walks out from its own point: everything inside the first ring (confirmed first) before the next.
  if (Array.isArray(rings) && rings.length) {
    for (const ring of rings) {
      take((row) => confirmed(row) && row.km != null && row.km <= ring);
      take((row) => row.km != null && row.km <= ring);
    }
    return out;
  }
  if (close) {
    for (const ring of NEAR_RINGS_KM) take((row) => confirmed(row) && within(ring)(row));
    for (const ring of NEAR_RINGS_KM) take((row) => within(ring)(row));
  }
  take(confirmed);
  take(() => true);
  return out;
}

export const STATUS_LABEL = Object.freeze({
  open: "Open now",
  today: "On today",
  unknown: "Hours not listed, check before you go",
  later: "Check hours for your day",
  usual: "Usual hours, call first",
  usualNoPhone: "Holiday hours not confirmed",
});

// ── the reply ────────────────────────────────────────────────────────────

const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function clockWords(hour) {
  const h = Math.floor(hour), m = Math.round((hour - h) * 60);
  const hh = h % 12 || 12, mm = m >= 60 ? 59 : m;
  return `${hh}:${String(mm).padStart(2, "0")} ${h >= 12 && h < 24 ? "PM" : "AM"}`;
}

/** The one or two plain sentences above the picks. PURE. No dashes. */
export function recommendReply({ picks, count, countGiven, subject, areaLabel, localHour, dayIndex, weather, when = { when: "now" }, closedSkipped = 0, facets = [], similar = false, near = false, cheap = false, hoursFallback = false, craving = null }) {
  const subj = SUBJECTS.find((s) => s.key === subject) || SUBJECTS.find((s) => s.key === "fun");
  const n = picks.length;
  const where = areaLabel ? ` near ${areaLabel}` : "";
  const openCount = picks.filter((p) => p.status === "open").length;
  const timeWord = when.when === "tonight" ? " for tonight" : when.when === "later" ? "" : (n && openCount === n ? " that's open now" : "");
  // "one good place for tacos" reads "a taco spot", but only when the picks really are that.
  const widePicks = Boolean(craving && n && picks.every((p) => p.facts?.closestKind));
  const cravingNouns = craving && (!n || picks.every((p) => p.facts?.matchesAsk)) ? craving.noun
    : widePicks && /spots$/.test(craving.wide || "") ? [craving.wide.replace(/s$/, ""), craving.wide] : null;
  const baseNouns = similar ? ["similar experience", "similar experiences"] : cravingNouns || subj.noun;
  // A facet that only repeats the subject ("coffee shops matching Coffee") says nothing, so it is left out.
  const criteria = facets.map((id) => experienceFacet(id)?.label).filter(Boolean)
    .filter((label) => !baseNouns.some((noun) => noun.toLowerCase().includes(label.toLowerCase()))).join(" and ");
  // "date night St Pete" reads as "3 date night spots", not "3 fun spots matching Date night".
  const vibeNouns = !similar && subj.key === "fun" && criteria ? [`${criteria.toLowerCase()} spot`, `${criteria.toLowerCase()} spots`] : null;
  // "Cheap" is said only when every pick is known to be: a cuisine ask also takes $$ and unlisted prices.
  const allCheap = !craving || picks.every((p) => /^(?:\$|Free)$/.test(p.facts?.price || ""));
  const nouns = vibeNouns || (cheap && subj.food && allCheap ? baseNouns.map((n) => `cheap ${n}`.replace("cheap quick", "cheap, quick")) : baseNouns);
  const lines = [];
  if (!n) {
    if (craving && !closedSkipped) return `I don't have any ${craving.noun[1]}${where} on Wayfind yet, and I won't pass off something else as one. Want a different kind of ${subj.food ? "food" : "place"}, or should I try another town?`;
    const noun = count === 1 ? `${/^[aeiou]/i.test(nouns[0]) ? "an" : "a"} ${nouns[0]}` : nouns[1];
    lines.push(`I couldn't find ${noun}${where}${when.when === "now" && closedSkipped ? " open right now" : ""}${criteria && !vibeNouns ? ` matching ${criteria}` : ""} on Wayfind yet.`);
    if (closedSkipped && when.when !== "later") lines.push("The ones I know are closed at this hour. Try asking for later today or tomorrow.");
    return lines.join(" ");
  }
  const matching = criteria && !vibeNouns ? ` matching ${criteria}` : "";
  if (n === 1) lines.push(`Here's one ${nouns[0]}${where}${matching}${timeWord}.`);
  else lines.push(`Here are ${n} ${nouns[1]}${where}${matching}${timeWord.replace("that's", "that are")}.`);
  if (widePicks) lines.push(`None of them lists ${craving.terms?.[0] || craving.key} by name, so ask before you go.`);
  if (countGiven && n < count) lines.push(`You asked for ${count}, and these are the ${n} I can stand behind right now.`);
  if (!timeWord && when.when === "now" && openCount && openCount < n) lines.push(`${openCount === 1 ? "One is" : `${openCount} are`} open now.`);
  const ctx = [];
  if (Number.isFinite(dayIndex) && Number.isFinite(localHour)) ctx.push(`It's ${WEEKDAY[dayIndex]} ${clockWords(localHour)}`);
  if (weather && (weather.tempF != null || weather.words)) ctx.push(`${weather.tempF != null ? `${weather.tempF}°` : ""}${weather.tempF != null && weather.words ? " and " : ""}${weather.words || ""}`.trim());
  const leanIndoors = weather && weather.wet && !similar && !subj.food && !facets.includes("outdoor");
  if (ctx.length) lines.push(ctx.join(", ") + (leanIndoors && !weather.saidWet ? ", so I leaned indoors." : "."));
  if (leanIndoors && weather.saidWet) lines.push("You said it's raining, so I leaned indoors.");
  const miles = picks.map((p) => p.distanceMi).filter(Number.isFinite);
  if ((near || subj.quick) && miles.length === n && n > 1) lines.push(`All within ${Math.max(1, Math.ceil(Math.max(...miles)))} mi.`);
  if (cheap && subj.food && picks.some((p) => p.facts && !p.facts.price)) lines.push(n === 1 ? "I don't have its price, so check the menu." : "Not all of these list a price, so check the menu.");
  if (hoursFallback) lines.push(`None of the ${nouns[1]} I know list hours for the rest of tonight, so call ahead before you go.`);
  else if (picks.some((p) => p.status === "unknown")) lines.push(n === 1 ? "Its hours aren't listed, so check before you go." : "Where hours aren't listed I say so, so check those before you go.");
  return lines.join(" ").replace(/[—–]/g, ",");
}

// ── many-part asks ───────────────────────────────────────────────────────

/** The plural noun one part answers with, e.g. "cheap dinner spots" or "family friendly fun spots". PURE. */
export function partNoun({ subject, cheap = false, facets = [] }, n = 2) {
  const subj = SUBJECTS.find((s) => s.key === subject) || SUBJECTS.find((s) => s.key === "fun");
  const word = subj.noun[n === 1 ? 0 : 1];
  const base = cheap && subj.food ? `cheap ${word}`.replace("cheap quick", "cheap, quick") : word;
  const vibe = facets.map((id) => experienceFacet(id)?.label).filter(Boolean).map((l) => l.toLowerCase()).join(" and ");
  return vibe ? `${vibe} ${base}` : base;
}

/**
 * The plain sentences above a many-part answer: the steps, the time and weather once, unknown hours once. PURE.
 * parts: [{ subject, picks, cheap, facets, anchorName }] in the order asked. No dashes.
 */
export function recommendPartsReply({ parts, areaLabel, localHour, dayIndex, weather, when = { when: "now" }, dateLabel = null }) {
  const where = areaLabel ? ` near ${areaLabel}` : "";
  const steps = parts.map((part, i) => {
    if (!part.picks.length) return `no ${partNoun(part)} I can stand behind${when.when === "now" ? " open right now" : ""}`;
    const near = i > 0 && part.anchorName ? ` near ${part.anchorName}` : "";
    return `${part.picks.length} ${partNoun(part, part.picks.length)}${near}`;
  });
  const lines = [];
  const timeWord = dateLabel ? ` for ${dateLabel}` : when.when === "tonight" ? " for tonight" : "";
  if (parts.every((part) => !part.picks.length)) {
    return `I couldn't find ${parts.map((part) => partNoun(part)).join(" or ")}${where}${timeWord || (when.when === "now" ? " open right now" : "")} on Wayfind yet.`;
  }
  lines.push(`Here's your outing${where}${timeWord} in ${parts.length} steps: ${steps.slice(0, -1).join(", ")}, then ${steps[steps.length - 1]}.`);
  const ctx = [];
  if (Number.isFinite(dayIndex) && Number.isFinite(localHour)) ctx.push(`It's ${WEEKDAY[dayIndex]} ${clockWords(localHour)}`);
  if (weather && (weather.tempF != null || weather.words)) ctx.push(`${weather.tempF != null ? `${weather.tempF}°` : ""}${weather.tempF != null && weather.words ? " and " : ""}${weather.words || ""}`.trim());
  const leaned = weather && weather.wet && parts.some((p) => !(SUBJECTS.find((s) => s.key === p.subject) || {}).food && !(p.facets || []).includes("outdoor"));
  if (ctx.length) lines.push(ctx.join(", ") + (leaned && !weather.saidWet ? ", so I leaned indoors for the fun part." : "."));
  if (leaned && weather.saidWet) lines.push("You said it's raining, so I leaned indoors for the fun part.");
  if (parts.some((p) => p.picks.some((x) => x.status === "unknown"))) lines.push("Where hours aren't listed I say so, so check those before you go.");
  return lines.join(" ").replace(/[—–]/g, ",");
}
