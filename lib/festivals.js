// lib/festivals.js: Festivals in Florida (/festivals-in-florida).
//
// Owner 2026-12-31, after a Reel on six big 2027 events: "make sure we have these
// and perhaps having its own page like Valentine's, New Year's Eve". Wayfind held
// over 200 dated 2027 festivals and fairs with no page that gathers them, while
// "festivals in florida", "florida festivals" and "music festivals in florida" get
// about 2,400 US searches a month each and "strawberry festivals in florida" about
// 22,200 (Ubersuggest, 2026-12-31).
//
// Real data only, the same rules as the spring break and January pages:
// - Rows are curated wf_events that pass the /florida-events trust gates
//   (isEligible + isFloridaEvent) and start inside the next twelve months.
// - Dates, prices and ticket buttons come from the row. Nothing is invented and
//   nothing is called sold out here.
// - Options, not orders: the statewide names lead, then the rest runs by date.
//   Commission never orders anything.
// The address keeps no year, so the page keeps its rank from one year to the next.
import { dateRangeLabel, eventDetailTicketAction, eventJsonLd, eventWebsiteUrl, isEligible, isFloridaEvent } from "./curatedEvents.js";
import { eventDatesLabel } from "./eventOccurrences.js";
import { JANUARY_REGIONS, januaryRegionFor } from "./floridaMonthEvents.js";
import { cityStayPicks } from "./stayCities.js";
import { fitSeoTitle } from "./seoTitleFit.js";

export const FESTIVALS_PATH = "/festivals-in-florida";
export const FESTIVALS_SURFACE = "festivals_hub";
export const FESTIVALS_CONTENT_UPDATED = "2026-12-31";
// Below this many real listings the page is not offered to search engines.
export const FESTIVALS_MIN_EVENTS = 25;
// A month gets its own button with this many listings.
export const FESTIVALS_MIN_MONTH = 3;

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const pad = (n) => String(n).padStart(2, "0");
const monthDay = (d) => `${M[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;

/** The year in the title: this year, or next year once December starts. */
export function festivalsYear(today) {
  if (!ISO_DAY.test(String(today || ""))) throw new Error("festivalsYear requires an Eastern calendar date");
  return Number(today.slice(0, 4)) + (today.slice(5, 7) === "12" ? 1 : 0);
}

/** The twelve months the page covers, starting with this one: [{ id: "2027-01", label, from, to }]. */
export function festivalMonths(today) {
  festivalsYear(today);
  const y0 = Number(today.slice(0, 4));
  const m0 = Number(today.slice(5, 7)) - 1;
  return Array.from({ length: 12 }, (_, i) => {
    const y = y0 + Math.floor((m0 + i) / 12);
    const m = (m0 + i) % 12;
    const id = `${y}-${pad(m + 1)}`;
    return { id, label: MONTH_LONG[m], year: y, from: id + "-01", to: `${id}-${pad(new Date(Date.UTC(y, m + 1, 0)).getUTCDate())}` };
  });
}

// What a row is, read only from its own name, category and subcategory.
const text = (row) => ({
  name: String(row?.event_name || ""),
  sub: String(row?.subcategory || "").replace(/[-_]/g, " "),
  cat: String(row?.category || ""),
});
const FEST = /fest\b|festival|\bfairs?\b|\bfaire\b|fiesta|carnival|mardi gras|\bparade\b|pow ?wow|\bblock party\b|\bderby\b|art deco weekend|highland games/i;
const SHOW = /boat show|sailboat show|air show|air & sea show|airshow|fly ?in|sun 'n fun|car show|bike week|art(?:s)? (?:&|and) crafts? show|craft show|fine arts? show|art show|art expo|shell show|art classic|aerospace expo/i;
const BIG_SPORT = /golf|motorsport|supercross|stock car|nascar|sports car/i;
// A single concert, play or tour date is not a festival, whatever its category says.
const NOT_FEST = /candlelight|the jazz room|ballet of lights|\btour\b|\bat (?:the )?[A-Z][\w']* (?:Performing Arts|Theat)|new year'?s eve|\bnoon year|christmas|\bsanta\b|holiday lights|holiday festival|festival of lights|parade of trees|winter festival at/i;

/** True for a festival, fair, parade, big show or one of Florida's big sports weekends. */
export function isFestival(row) {
  const { name, sub, cat } = text(row);
  if (!name || NOT_FEST.test(name)) return false;
  if (cat === "sports" || cat === "motorsports") return BIG_SPORT.test(sub) || (row.tags || []).includes("tentpole") || SHOW.test(name) || FEST.test(name);
  if (/^(?:concert|jazz|comedy|theatre|dance|musical|film screening)$/i.test(sub)) return FEST.test(name);
  return FEST.test(name) || SHOW.test(name) || /fest|\bfair\b|faire|parade|boat show|air ?show|car show|art show|rally/i.test(sub);
}

export const FESTIVAL_TYPES = Object.freeze([
  { id: "music", label: "Music festivals", chip: "Music festival" },
  { id: "strawberry", label: "Strawberry festivals", chip: "Strawberry festival" },
  { id: "seafood", label: "Seafood festivals", chip: "Seafood festival" },
  { id: "food", label: "Food, wine and beer", chip: "Food and drink" },
  { id: "arts", label: "Art and film festivals", chip: "Arts festival" },
  { id: "fairs", label: "State and county fairs", chip: "Fair" },
  { id: "culture", label: "Renaissance and culture", chip: "Culture" },
  { id: "parades", label: "Parades and Mardi Gras", chip: "Parade" },
  { id: "shows", label: "Boat, air and bike shows", chip: "Show" },
  { id: "sports", label: "Big sports weekends", chip: "Sports weekend" },
  { id: "community", label: "Hometown festivals", chip: "Festival" },
]);
const RX = {
  strawberry: /strawberry/i,
  seafood: /seafood|shrimp|crab|oyster|mullet|lobster|lionfish|\bclam\b/i,
  parades: /\bparade|mardi gras|gasparilla pirate|street party|calle ocho/i,
  shows: /boat show|sailboat show|air ?show|air & sea show|car show|bike week|spring rally|aerospace|sun 'n fun/i,
  culture: /renaissance|medieval|greek|celtic|scottish|irish|st\.? patrick|latin|folk|heritage|pow ?wow|tribal|juneteenth|pride|asian|lantern|italian|fiesta|zora|mardi gras|jane austen|cuban|cultur|sugar festival|olustee/i,
  arts: /\barts?\b|artfest|artigras|\bcrafts?\b(?! (?:beer|brew))|film|sidewalk|street painting|sculpture|fringe|book/i,
  food: /food|wine|\bbeer|brew|bbq|barbecue|taco|whiskey|bourbon|spirits|gumbo|paella|sandwich|sausage|pepper|pickle|blueberry|kumquat|tangerine|watermelon|orange|wingfest|\bwings\b(?! over)|pigfest|pigz|cane|sugar|frog leg|cabbage|soda|strawberry/i,
  music: /music|blues|jazz|songwriter|bluegrass|\bfolk\b|porchfest|ultra|rockville|tortuga|reggae|country fest|forbidden kingdom/i,
};

/** Every kind a festival belongs to, most telling first. */
export function festivalTypes(row) {
  const { name, sub, cat } = text(row);
  const all = `${name} ${sub}`;
  const out = [];
  if ((cat === "sports" || cat === "motorsports") && !RX.shows.test(all)) out.push("sports");
  if (RX.strawberry.test(name)) out.push("strawberry");
  if (RX.seafood.test(all)) out.push("seafood");
  if (/^(?:fair|county fair|state fair)$/i.test(sub) || /\b(?:county|state|florida|collier|youth) fair\b/i.test(name)) out.push("fairs");
  if (RX.shows.test(all)) out.push("shows");
  if (RX.parades.test(all)) out.push("parades");
  if (cat === "music" || RX.music.test(name)) out.push("music");
  if (RX.culture.test(all)) out.push("culture");
  if (cat === "arts" || cat === "film" || RX.arts.test(all)) out.push("arts");
  if (cat === "food" || RX.food.test(name)) out.push("food");
  return out.length ? [...new Set(out)] : ["community"];
}

// The statewide names people plan a trip around lead the page. The first six are
// the ones in Wayfind's own December 31 Reel, so someone who taps through from the
// video sees them first. The other statewide names follow, then every row by date.
export const FESTIVAL_LEADS = Object.freeze([
  "gasparilla-pirate-fest-2027", "florida-state-fair-2027", "florida-strawberry-festival-2027",
  "the-players-championship-ponte-vedra-beach-2027", "ultra-miami-2027", "rockville-2027",
]);

function priceLabel(row) {
  if (row.is_free === true) return "Free";
  const min = row.price_min == null ? null : Number(row.price_min);
  return Number.isFinite(min) && min > 0 ? "From $" + (Number.isInteger(min) ? min : min.toFixed(2)) : null;
}

function card(row, today, months) {
  const end = row.end_date || row.start_date;
  const ticket = eventDetailTicketAction(row, { surface: FESTIVALS_SURFACE, today });
  const types = festivalTypes(row);
  return {
    key: "wf:" + row.event_id, source: "curated", id: row.event_id, name: row.event_name, city: row.city, venue: row.venue || null,
    region: januaryRegionFor(row), start: row.start_date, end, types,
    chip: FESTIVAL_TYPES.find((t) => t.id === types[0]).chip,
    months: months.filter((m) => row.start_date <= m.to && end >= m.from).map((m) => m.id),
    big: Array.isArray(row.tags) && row.tags.includes("tentpole"),
    badge: { top: monthDay(row.start_date), bottom: end !== row.start_date ? "to " + monthDay(end) : row.start_date.slice(0, 4) },
    when: eventDatesLabel(row, dateRangeLabel(row)), price: priceLabel(row), hook: row.card_hook || null, fireworks: false,
    detailHref: row.slug ? "/florida-events/" + encodeURIComponent(row.slug) : null,
    officialHref: eventWebsiteUrl(row) || null,
    ticket: ticket ? { href: ticket.href, label: ticket.label, rel: ticket.kind === "affiliate" ? "sponsored noopener" : "noopener nofollow", seller: null } : null,
    centralTime: false, jsonLd: eventJsonLd(row),
  };
}

export function festivalsModel(rows, today, { now = new Date() } = {}) {
  const months = festivalMonths(today);
  const last = months[months.length - 1].to;
  const seen = new Set();
  const lead = (c) => { const i = FESTIVAL_LEADS.indexOf(c.id); return i < 0 ? FESTIVAL_LEADS.length : i; };
  const byDate = (a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name);
  const all = (Array.isArray(rows) ? rows : [])
    .filter((row) => row && ISO_DAY.test(String(row.start_date || "")) && row.start_date <= last && isEligible(row, { now }) && isFloridaEvent(row) && isFestival(row))
    .filter((row) => (seen.has(row.event_id) ? false : (seen.add(row.event_id), true)))
    .map((row) => card(row, today, months))
    .sort(byDate);
  const ordered = [...all].sort((a, b) => lead(a) - lead(b) || b.big - a.big || byDate(a, b));
  const liveMonths = months.map((m) => ({ ...m, cards: all.filter((c) => c.months.includes(m.id)) })).filter((m) => m.cards.length >= FESTIVALS_MIN_MONTH);
  return {
    today, year: festivalsYear(today), all, ordered, months: liveMonths,
    regions: JANUARY_REGIONS.map((r) => ({ id: r.id, label: r.label, count: all.filter((c) => c.region === r.id).length })),
    indexable: all.length >= FESTIVALS_MIN_EVENTS,
  };
}

export const festivalsOfType = (model, type) => model.all.filter((c) => c.types.includes(type));
const freeCount = (cards) => cards.filter((c) => c.price === "Free").length;
const words = (when) => String(when || "").replace(/\s*[‒-―−]\s*/g, " to ");
const listed = (names) => (names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names[names.length - 1] : names[0] || "");
const named = (cards, n) => [...cards].sort((a, b) => b.big - a.big || a.start.localeCompare(b.start)).slice(0, n);

export const festivalsTitle = (year) => `Festivals in Florida ${year}: Dates, Fairs and Tickets`;
export const festivalsSearchTitle = (year) => fitSeoTitle([`Festivals in Florida ${year}: Dates, Fairs and Tickets`, `Festivals in Florida ${year}: Dates and Tickets`, `Festivals in Florida ${year}`], { budget: 50 });
export const festivalsDescription = (model) => `Florida festivals ${model.year}: ${model.all.length} music, strawberry, seafood and art festivals and fairs with checked dates, areas and tickets.`;

/** Answer first, built only from the listings on the page. */
export function festivalsQuickSummary(model) {
  const top = named(model.all.filter((c) => c.start.startsWith(String(model.year))), 5);
  const free = freeCount(model.all);
  return `Wayfind lists ${model.all.length} Florida festivals, fairs and big event weekends${free ? `, ${free} of them free` : ""}. ${top.length ? `Among the biggest in ${model.year}: ${listed(top.map((c) => `${c.name} (${words(c.when)})`))}. ` : ""}Each date is checked against the organizer. Pick a month, a kind of festival or your part of Florida.`;
}

export function festivalsMonthRows(model) {
  return model.months.map((m) => ({ id: m.id, label: `${m.label} ${m.year}`, href: `${FESTIVALS_PATH}?when=${m.id}#browse`, cells: [m.cards.length, freeCount(m.cards), named(m.cards, 1)[0].name] }));
}

/** One kind of festival as a dated table (strawberry, music). */
export function festivalsTypeRows(model, type) {
  return festivalsOfType(model, type).map((c) => ({ id: c.id, label: c.name, href: c.detailHref, cells: [words(c.when), c.city] }));
}

// Hotels and homes for the weekends people travel for (owner rule: a stay pick
// wherever people plan a trip). One card per city; it shows that city's next big
// weekend, with its first night filled in, and leaves when the last one is over.
export const FESTIVALS_STAY_SURFACE = "festivals_stay";
const stay = (id, name, lat, lng, events) => Object.freeze({ id, name, lat, lng, events: Object.freeze(events) });
export const FESTIVAL_STAYS = Object.freeze([
  stay("tampa", "Tampa", 27.9506, -82.4572, ["gasparilla-pirate-fest-2027", "florida-state-fair-2027", "gasparilla-arts-2027"]),
  stay("daytona-beach", "Daytona Beach", 29.2108, -81.0228, ["daytona-500-2027", "daytona-bike-week-2027", "rockville-2027"]),
  stay("miami-beach", "Miami Beach", 25.7907, -80.13, ["miami-boat-show-2027", "sobewff-2027"]),
  stay("miami", "Miami", 25.7617, -80.1918, ["calle-ocho-2027", "ultra-miami-2027"]),
  stay("ponte-vedra-beach", "Ponte Vedra Beach", 30.2397, -81.3856, ["the-players-championship-ponte-vedra-beach-2027"]),
  stay("fort-lauderdale", "Fort Lauderdale", 26.1224, -80.1373, ["tortuga-2027"]),
  stay("st-petersburg", "St. Petersburg", 27.7676, -82.6403, ["tampa-bay-blues-2027"]),
]);
export function festivalsStays(model) {
  const byId = new Map(model.all.map((c) => [c.id, c]));
  return FESTIVAL_STAYS.flatMap((base) => {
    const next = base.events.map((id) => byId.get(id)).filter((c) => c && c.start > model.today).sort((a, b) => a.start.localeCompare(b.start))[0];
    return next ? cityStayPicks({ surface: FESTIVALS_STAY_SURFACE, start: next.start, today: model.today, bases: [{ ...base, why: `${next.name}, ${words(next.when)}` }] }) : [];
  });
}

export function festivalsFaq(model) {
  const y = model.year;
  const ofYear = model.all.filter((c) => c.start.startsWith(String(y)));
  const berry = festivalsOfType(model, "strawberry");
  const music = festivalsOfType(model, "music").filter((c) => c.big);
  const free = model.all.filter((c) => c.price === "Free");
  const busiest = [...model.months].sort((a, b) => b.cards.length - a.cards.length)[0];
  const plant = berry.find((c) => c.id.startsWith("florida-strawberry-festival-"));
  const out = [];
  const top = named(ofYear, 6);
  if (top.length >= 3) out.push({ q: `What are the biggest festivals in Florida in ${y}?`, a: `${listed(top.map((c) => `${c.name} in ${c.city} (${words(c.when)})`))} are among the biggest names on the ${y} calendar.` });
  if (berry.length) out.push({ q: `When are the strawberry festivals in Florida in ${y}?`, a: `${plant ? `The Florida Strawberry Festival in ${plant.city} runs ${words(plant.when)}, ${y}. ` : ""}Wayfind lists ${berry.length} strawberry festival${berry.length === 1 ? "" : "s"} in all: ${listed(berry.map((c) => `${c.city} (${words(c.when)})`))}.` });
  if (music.length) out.push({ q: `Which big music festivals are in Florida in ${y}?`, a: `${listed(music.slice(0, 6).map((c) => `${c.name} in ${c.city} (${words(c.when)})`))}.` });
  if (busiest) out.push({ q: "What month has the most festivals in Florida?", a: `On Wayfind's list right now it is ${busiest.label} ${busiest.year}, with ${busiest.cards.length} festivals, fairs and big event weekends. The list grows as organizers post new dates.` });
  if (free.length) out.push({ q: "Are there free festivals in Florida?", a: `Yes. ${free.length} of the ${model.all.length} listings here are free to enter, including ${listed(named(free, 3).map((c) => `${c.name} (${words(c.when)})`))}. Parking, food and rides can still cost extra.` });
  return out;
}

export function festivalsFaqSchema(faq) {
  return { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) };
}
