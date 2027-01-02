// lib/siteFinds.js: the chat knows what the search box knows (owner 2026-12-31: "bring that chat into the search
// function because the search function already has a lot of things plugged into it").
//
// The chat already searched places. It never saw the rest of a search answer: a place by its own name, guides, dated
// events, section pages and live coupons. This file reads which of those a message asks for, and keeps only the search
// rows that really answer it. No second search and no paid call: the route hands in /api/search's own rows.
//
// PURE: no network, no clock.
import { COVERED_CITIES } from "./landingCities.js";
import { parsePlannerCity } from "./plannerParse.js";
import { normalizeSearchText } from "./searchText.js";
import { singularQuery } from "./searchRank.js";
import { CRAVINGS, SUBJECTS, allergyNote, isRefusedPlace } from "./plannerAsk.js";

const DAY_AFTER = /\b(this|next|on|for|festivals?|events?|parades?|concerts?|shows?|tickets?|fireworks)\s+(?:mon|tues|wednes|thurs|fri|satur|sun)days?\b/g;
export const MAX_FINDS = 3;
const KINDS = new Set(["guide", "event", "page", "coupon"]);
const WANTS = [
  ["coupon", /\b(?:coupons?|deals?|discounts?|promo(?:\s+codes?)?|vouchers?)\b/],
  ["guide", /\b(?:guides?|articles?|blogs?|tips|know before)\b/],
  ["event", /\b(?:tickets?|events?|festivals?|parades?|fireworks|concerts?)\b/],
];

// Words people put around a name or a topic. They are trimmed from both ends only, so "The Bishop" and "Mote" keep
// everything between their first and last real word.
const FILLER = new Set(("a an the and or so ok okay hey hi hello please pls can could would will should do does did is are was were am be i im id ill we our us my me you your u it its "
  + "there here this that these those what whats which who when where wheres why how much many long far late early about of for to at in on near by around from with get go going see visit "
  + "find show tell give look looking search need want like know info information details more some any anything something have has got page wayfind website link links open opens opened close closes closed "
  + "closing opening hours hour time today tonight tomorrow now right currently still week weekend weekends morning afternoon evening night cost costs price prices priced ticket tickets coupon coupons deal deals discount discounts "
  + "promo code codes voucher vouchers guide guides article articles blog blogs tips read before after good great best worth nearby address phone number directions parking park menu thanks thank bye yes yeah yep nope lol haha cool nice awesome perfect").split(" "));
// Words that belong to a KIND of place, never to one place's name on their own.
const KIND_WORDS = new Set(("place places spot spots thing things activity activities event events festival show shows restaurant restaurants food eat eats dinner lunch breakfast brunch supper coffee cafe cafes bar bars pub pubs drinks "
  + "beach beaches park parks trail trails museum museums hotel hotels shop shops shopping store stores music live kids kid family families date romantic cheap free fun quick quiet outdoor outdoors indoor indoors seafood pizza "
  + "tacos taco sushi burger burgers steak bbq italian mexican cuban thai chinese dessert ice cream bakery brewery breweries pool boat tour tours fishing kayak kayaking golf zoo aquarium spa gym market markets nightlife dog friendly "
  + "waterfront rooftop sunset nature springs spring water rain rainy day days holiday christmas new year years eve").split(" "));
const JOINERS = new Set(["the", "and", "of", "at", "on", "in", "de", "by"]);
// A sentence about the visitor, or one that describes what they want, is never a name.
const PERSONAL = /\b(?:i|im|ive|id|we|were|my|our|us)\b/;
const NOT_A_NAME = /\b(?:me|you|no|kids|someone|somewhere|someplace|anywhere|with|without|under|cheap|best|good|top|near|closest|ideas?|recommend|suggest|plan|itinerary|trip|weekend|not|dont|less|instead|too|or|then)\b/;

// "Is Mote Aquarium good for toddlers" is about Mote Aquarium: the name ends where the question starts.
const NAME_ENDS = new Set("good for worth like with busy crowded expensive family kid kids toddler toddlers stroller strollers wheelchair pet pets dog dogs friendly free safe fun".split(" "));

const words = (text) => normalizeSearchText(text).split(" ").filter(Boolean);

function trimmed(list) {
  let from = 0, to = list.length;
  while (from < to && FILLER.has(list[from])) from += 1;
  while (to > from && FILLER.has(list[to - 1])) to -= 1;
  return list.slice(from, to);
}

/** "mote aquarium in sarasota" -> "mote aquarium". A message that is only a town keeps nothing. */
function withoutTown(list) {
  const text = list.join(" ");
  if (parsePlannerCity(text)) {
    for (let at = list.length - 1; at > 0; at -= 1) {
      if (!["in", "near", "at", "around"].includes(list[at - 1])) continue;
      const tail = list.slice(at).join(" ");
      const town = parsePlannerCity(tail);
      if (town && normalizeSearchText(town.neighborhood || town.name) === tail.replace(/ (?:fl|florida)$/, "")) return list.slice(0, at - 1);
    }
    // "mote aquarium sarasota": people leave the "in" out. The longest town at the end goes, never the whole ask.
    for (let at = 1; !onlyATown(list) && at < list.length; at += 1) {
      // "Cafe Venice" is a name: a town goes only when what is left could still be one.
      if (onlyATown(list.slice(at)) && list.slice(0, at).some((word) => !FILLER.has(word) && !KIND_WORDS.has(word))) return list.slice(0, at);
    }
  }
  return list;
}

// Known areas that are one attraction with a gate, not a part of town: asked for alone, they are a place.
const ATTRACTION_AREA = /\b(?:gardens|world|studios|zoo|seaworld|legoland|resort|stadium|arena)\b/;

function onlyATown(list) {
  const text = list.join(" ").replace(/ (?:fl|florida)$/, "").replace(/^(?:st|saint) pete$|^saint petersburg$/, "st petersburg").replace(/^ft /, "fort ");
  const town = parsePlannerCity(text);
  if (!town) return false;
  if (normalizeSearchText(town.name) === text) return true;
  return Boolean(town.neighborhood) && normalizeSearchText(town.neighborhood) === text && !ATTRACTION_AREA.test(text);
}

const contentWords = (list) => list.filter((word) => !JOINERS.has(word) && word.length > 1);

/**
 * What a message looks up, or null when it looks up nothing by name or topic. PURE.
 *   topic  the words a search should carry ("mote aquarium", "manatees"); "" only for a bare "any coupons?"
 *   want   "coupon", "guide" or "event" when they asked for that kind, else null
 *   named  true when the words could be one place's own name, so the place itself is the answer
 *   asks   true when the message asks about the topic (a question, a command or just the words themselves)
 */
export function readSiteAsk(text) {
  const plain = normalizeSearchText(text);
  // "Gasparilla festival Saturday" names a day. "Ruby Tuesday" is a restaurant, so a day goes only after "this", "on" or an event.
  const all = plain.replace(DAY_AFTER, "$1 ").split(" ").filter(Boolean);
  if (!all.length || all.length > 16) return null;
  const want = WANTS.find(([, rx]) => rx.test(plain))?.[0] || null;
  let core = trimmed(withoutTown(trimmed(all)));
  const ends = /^(?:is|are|does|do|how|can|will|was)\b/.test(plain) ? core.findIndex((word, i) => i >= 2 && NAME_ENDS.has(word)) : -1;
  if (ends > 0) core = trimmed(core.slice(0, ends));
  if (core.length > 7) return null;
  // "coupons near Sarasota" asks for every deal there; the town only says where.
  if (want === "coupon" && core.length && onlyATown(core)) core = [];
  if (!core.length) return want === "coupon" ? { topic: "", want, named: false, asks: true } : null;
  if (onlyATown(core) && !want) return null;
  const content = contentWords(core);
  if (!content.length) return null;
  // "peruvian food" and "korean bbq" are kinds of food, not one place's name (live 2027-01-01: each came back as "2 places
  // by that name" and the rest were never shown).
  const rest = content.filter((word) => !KIND_WORDS.has(word) && !isCuisineWord(word));
  // "anna maria oyster bar" holds a town and a kind of place, and is still one restaurant's name.
  const phrase = core.join(" ");
  const named = (!want || want === "event") && core.length >= 2 && core.length <= 6 && !NOT_A_NAME.test(phrase) && !PERSONAL.test(plain) && rest.length > 0;
  const question = /\?\s*$/.test(String(text || "")) || /^(?:what|where|when|who|which|how|is|are|does|do|can|could|tell|show|find|give|any|look|search|info)\b/.test(plain);
  return { topic: phrase, want, named, asks: Boolean(question || want || (!PERSONAL.test(plain) && !NOT_A_NAME.test(phrase))) };
}

function isCuisineWord(word) { return CRAVINGS.some((kind) => kind.ask.test(word)); }
const stem = (word) => singularQuery(word);
const hasWord = (haystack, word) => haystack.some((other) => other === word || stem(other) === stem(word) || (word.length >= 5 && other.startsWith(stem(word))));

/** True when every real word of the ask is in this name. One shared word is a guess, not an answer. PURE. */
export function nameAnswers(topic, name) {
  const ask = contentWords(words(topic));
  const have = words(name);
  return ask.length > 0 && ask.every((word) => hasWord(have, word));
}

// "Gasparilla festival" and "Gasparilla" are the same page, so the noun for an event is not required of its title.
const EVENT_NOUNS = /\b(?:festivals?|events?|parades?|concerts?|shows?|tickets?)\b/g;
/** The topic without the noun for an event, which a page's title rarely repeats. PURE. */
export const titleTopic = (topic) => topic.replace(EVENT_NOUNS, " ").replace(/\s+/g, " ").trim() || topic;

const LOCAL_KM = 45;
function townKm(slug, origin) {
  const town = slug ? COVERED_CITIES[slug] : null;
  if (!town || !Number.isFinite(origin?.lat) || !Number.isFinite(origin?.lng)) return null;
  return Math.hypot((town.lat - origin.lat) * 111.2, (town.lng - origin.lng) * 111.2 * Math.cos((town.lat * Math.PI) / 180));
}
function tooFar(slug, origin) {
  const km = townKm(slug, origin);
  return km != null && km > LOCAL_KM;
}

/**
 * The live coupons near the visitor, closest first, from the search catalog's own coupon rows. PURE.
 * A deal whose town Wayfind cannot place is left out, so "near you" is never a guess; a nationwide one counts anywhere.
 */
export function nearbyDeals(docs, { origin = null } = {}) {
  return (Array.isArray(docs) ? docs : []).filter((doc) => doc?.kind === "coupon")
    .map((doc) => ({ doc, km: townKm(doc.city_slug, origin) ?? (/\bnationwide\b/i.test(doc.secondary || "") ? LOCAL_KM : null) }))
    .filter((row) => (origin ? row.km != null && row.km <= LOCAL_KM : true))
    .sort((a, b) => (a.km ?? 0) - (b.km ?? 0)).map((row) => row.doc);
}

/** The town, when the whole message is one town's name ("Sarasota", "Tampa, FL"), else null. PURE. */
export function townAlone(text) {
  const list = words(text);
  return list.length > 0 && list.length <= 5 && onlyATown(list) ? parsePlannerCity(list.join(" ")) : null;
}

function safeHref(href) {
  return typeof href === "string" && /^\/(?![/\\])[\x21-\x7e]*$/.test(href) && href.length <= 240 ? href : null;
}

/**
 * The guides, events, pages and coupons from one search answer that match the ask, best first. PURE.
 * A row counts only when it carries every real word of the topic, so an answer never drags in a loose match.
 */
export function pickFinds(results, ask, { max = MAX_FINDS, origin = null, allow = () => true } = {}) {
  if (!ask) return [];
  // A kind of place ("coffee", "beaches", "any coupons") is a local ask, so another city's page or deal stays out. A name
  // or a real topic ("Gasparilla", "manatees") is not: that is the page they asked for, wherever it is.
  const local = !ask.topic || isKindAsk(ask.topic);
  const out = [];
  const seen = new Set();
  for (const row of Array.isArray(results) ? results : []) {
    const href = safeHref(row?.href);
    const title = String(row?.title || "").trim();
    if (!href || !title || !KINDS.has(row.kind) || seen.has(href)) continue;
    if (ask.want === "coupon" && row.kind !== "coupon" && href.split("#")[0] !== "/coupons") continue;
    if (ask.want === "guide" && row.kind !== "guide") continue;
    if (ask.topic && !nameAnswers(isKindAsk(ask.topic) ? ask.topic : titleTopic(ask.topic), title)) continue;
    if (local && tooFar(row.city_slug, origin)) continue;
    if (!allow({ kind: row.kind, title, href, secondary: row.secondary })) continue;
    seen.add(href);
    out.push({ kind: row.kind, title: title.slice(0, 120), href, secondary: String(row.secondary || "").slice(0, 120) || null });
  }
  if (ask.want) out.sort((a, b) => Number(b.kind === ask.want) - Number(a.kind === ask.want));
  return out.slice(0, max);
}

// What the chat holds (allergies, ruled out kinds) covers these links too (Skynet review of #3955, 2026-12-31: a seafood
// guide or a food coupon went out past the pick filter). A link that names the allergen or a refused kind stays out. A
// food deal stays out while any allergy is held, because Wayfind cannot say what that kitchen serves: only a deal that is
// plainly for something else ("museum admission", "go-kart session") is kept. A general food page is a neutral link and
// carries the call ahead line.
const FOOD_WORDS = /\b(?:foods?|foodie|eats?|eatery|dining|diners?|dinner|supper|lunch|brunch|breakfast|restaurants?|caf[eé]s?|coffee|cawfee|tea|bakery|pizz\w+|pie|tacos?|burgers?|bbq|steak\w*|sushi|seafood|bars?|pubs?|grill|bistro|kitchen|brew\w*|ale|beer|wine|cocktails?|drinks?|beverages?|bottles|happy hour|thirsty|menu|meals?|eatz|smoothies?|toast|donuts?|doughnuts?|cobbler|ice cream|cinna\w+|kava|greek|cuisine|culinary|taste|market)\b/i;
const NOT_FOOD_DEAL = /\b(?:tickets?|(?:city)?pass|admission|museums?|karts?|axe throwing|smash sessions?|membership|rentals?|waterpark|attractions?|day free)\b/i;
const findWords = (find) => `${find?.title || ""} ${String(find?.href || "").replace(/[^a-z0-9]+/gi, " ")}`;

/** True when a link fits what the chat holds. `refused` is chatConstraints().refused plus the menu notes rule. PURE. */
export function findFits(find, { allergies = [], refused = [] } = {}) {
  if (isRefusedPlace({ name: findWords(find), take: find?.secondary, isFood: true }, refused)) return false;
  return !(allergies.length && find?.kind === "coupon") || (NOT_FOOD_DEAL.test(find.title) && !FOOD_WORDS.test(find.title));
}

const listed = (allergies) => { const named = allergies.filter((a) => a !== "food"); return named.length < 2 ? named.join("") : `${named.slice(0, -1).join(", ")} and ${named.at(-1)}`; };

/** Why a matching link was left out: "allergy", "refused", or null when none was. PURE. */
export function leftOutReason(found, { allergies = [], refused = [] } = {}) {
  const out = (found || []).filter((find) => !findFits(find, { allergies, refused }));
  if (!out.length) return null;
  return allergies.length && out.some((find) => !findFits(find, { allergies, refused: refused.filter((kind) => kind.hard) })) ? "allergy" : "refused";
}

/** What the chat says about links it left out. PURE. */
export function leftOutLine(reason, { allergies = [], want = null, some = false } = {}) {
  if (reason !== "allergy") return "I found something on that, but it's a kind of place you ruled out, so I left it out. Want something else?";
  const what = listed(allergies);
  if (want === "coupon") return `${some ? "I left out the food deals" : "The deals I found are for food, so I left them out"}, because I can't check a kitchen for ${what || "the allergy"}.`;
  return `I left out what I found, because it doesn't fit the ${what ? `${what} ` : ""}${allergies.length > 1 ? "allergies" : "allergy"} you told me about. Want something else?`;
}

/** The last check on the links of any answer, whichever path built it. PURE. */
export function withHeldFinds(payload, { allergies = [], refused = [] } = {}) {
  if (!Array.isArray(payload?.finds)) return payload;
  const finds = payload.finds.filter((find) => findFits(find, { allergies, refused }));
  const { finds: before, ...rest } = payload;
  if (!finds.length) return payload.answerKind === "finds" && before.length ? { ...rest, reply: leftOutLine(leftOutReason(before, { allergies, refused }), { allergies }) } : rest;
  const note = allergies.length && finds.some((find) => FOOD_WORDS.test(findWords(find))) ? allergyNote(allergies) : "";
  return { ...rest, finds, reply: note && !String(rest.reply || "").includes(note) ? `${rest.reply || ""} ${note}`.trim() : rest.reply };
}

/** The one or few places whose own name is the ask. An exact name beats a longer one that only holds it. PURE. */
export function namedPlaces(candidates, ask, { max = MAX_FINDS } = {}) {
  if (!ask?.named) return [];
  const rows = (Array.isArray(candidates) ? candidates : []).filter((c) => c && c.itemType !== "event" && nameAnswers(ask.topic, c.name));
  const exact = rows.filter((c) => normalizeSearchText(c.name) === ask.topic || contentWords(words(c.name)).join(" ") === contentWords(words(ask.topic)).join(" "));
  return (exact.length ? exact : rows).slice(0, max);
}

const HOURS_LINE = {
  open: "It's open now.",
  closed: "It's closed right now, so check its hours before you go.",
  scheduled: "Its hours are on the card.",
  usual: "Holiday hours are not confirmed, so check before you go.",
};

/** The words for a place they asked for by name. Every fact comes from the card. PURE. */
export function namedReply(picks, { areaName = null } = {}) {
  if (!picks.length) return "";
  if (picks.length > 1) return `Wayfind has ${picks.length} places by that name${areaName ? ` around ${areaName}` : ""}. Tap the one you mean.`;
  const [pick] = picks;
  const where = pick.city ? ` in ${pick.city}` : "";
  return `Here's ${pick.name}${where}. ${HOURS_LINE[pick.status] || "Its hours are not listed, so check before you go."}`;
}

/** The words above a list of guides, events, pages or coupons. PURE. */
export function findsReply(finds, ask) {
  const one = finds.length === 1;
  const every = (kind) => finds.every((f) => f.kind === kind);
  if (every("coupon")) return one ? "I found one deal on Wayfind for that. Tap it for the details." : "These are the live deals I found on Wayfind. Tap one for the details.";
  if (every("guide")) return one ? "Wayfind has a guide on exactly that." : "Wayfind has guides on that.";
  if (every("event")) return one ? "Here's that event, with its date and ticket details on the page." : "These events match. Each page has the date and ticket details.";
  return ask?.want === "coupon" ? "Here are Wayfind's live deals." : "Here's what Wayfind has on that.";
}

/** True for a kind of place the picks reader already answers ("dinner", "beaches"), so a lookup never replaces picks. PURE. */
export function isKindAsk(topic) {
  const list = contentWords(words(topic)).filter((word) => !FILLER.has(word));
  return list.length > 0 && list.every((word) => KIND_WORDS.has(word) || isCuisineWord(word) || SUBJECTS.some((s) => s.ask.test(word)));
}
