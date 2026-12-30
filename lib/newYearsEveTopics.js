// lib/newYearsEveTopics.js: New Year's Eve in Florida pages for the searches
// people type in the last two weeks of December (owner, 2026-12-16: "start
// building some guides ... that will get us free Google lookups ... make sure
// those pages are highly optimized for conversions").
//
// The hub (/new-years-in-florida) answers "new years eve florida" and the area
// pages answer "new years eve tampa". Nothing answered the plan people search
// for: "new years eve fireworks near me", "noon years eve", "new years eve
// party", "new years eve dinner cruise", "ball drop florida". Each topic page
// lists every matching listing from the SAME statewide model the hub reads
// (lib/newYearsEve.js nyeModel), rendered in the hub's own frame, so its
// cards, ticket buttons and photos are the hub's.
//
// Facts come only from the listings. A topic is decided by the listing's own
// flags (fireworks), its rail (lib/newYearsEveRails.js railIdsFor, the rule the
// hub's themed rows use) or words in its own name. Questions are answered from
// the matching listings; a question with no backing listing is left out.
import { eventClockLabel, eventClockMinutes } from "./eventVisitFacts.js";
import { NYE_HUB_PATH } from "./newYearsEve.js";
import { railIdsFor } from "./newYearsEveRails.js";

// A topic needs this many real listings across Florida before it gets a page.
export const NYE_MIN_TOPIC_EVENTS = 4;

const CRUISE_WORDS = /\b(?:cruise|cruises|yacht|boat|water taxi|pirate ship)\b/i;
const DROP_WORDS = /\b(?:pineapple|oyster|conch shell|red shoe|shrimp|strawberry|beach ball|anchor|tangerine ball|orange ball|ball|mirror ball|wench) drop\b/i;
const hasRail = (card, id) => railIdsFor(card).includes(id);
const kindOf = (card) => String(card.kind || "").toLowerCase();

const TOPICS = [
  {
    slug: "fireworks",
    noun: "fireworks shows",
    label: "Fireworks",
    nav: "Fireworks",
    h1: (y) => `New Year's Eve Fireworks in Florida ${y}`,
    title: (y) => `New Year's Eve Fireworks in Florida ${y}: Times & Free Shows`,
    description: (y) => `Every New Year's Eve ${y} fireworks show in Florida we could verify: free beach and downtown shows, early 8 and 9 p.m. family fireworks, midnight shows and fireworks cruises, by area.`,
    intro: "Every Dec 31 listing in Florida that lists a fireworks show, from early family fireworks at 6:30 to 9 p.m. to the midnight shows over the bays and beaches. Free shows are marked Free. Check the start time on each card, since some towns fire early.",
    keywords: ["new years eve fireworks florida", "new years eve fireworks near me", "free new years eve fireworks", "nye fireworks tampa", "new years eve fireworks orlando", "new years eve fireworks miami"],
    match: (card) => card.fireworks === true,
  },
  {
    slug: "family",
    noun: "family and Noon Year's Eve events",
    label: "Family and Noon Year's Eve",
    nav: "Family & Noon Year's Eve",
    h1: (y) => `Noon Year's Eve & Family New Year's Eve in Florida ${y}`,
    title: (y) => `Noon Year's Eve & Kids' New Year's Eve in Florida ${y}`,
    description: (y) => `Family New Year's Eve ${y} in Florida: Noon Year's Eve countdowns, kids' ball drops, early fireworks and theme park celebrations, with start times and prices.`,
    intro: "Daytime Noon Year's Eve countdowns at museums, zoos and plazas, kids' ball drops and early fireworks that end before bedtime. Each card shows the start time and whether it is free or included with admission.",
    keywords: ["noon years eve", "noon years eve near me", "family new years eve florida", "kid friendly new years eve", "new years eve for kids"],
    // The one family rule (nyeIsFamily, lib/newYearsEve.js), as the Family filter and FAQ count it.
    match: (card, row) => card.family === true || row?.family === true,
  },
  {
    slug: "parties",
    noun: "parties",
    label: "Parties",
    nav: "Parties",
    h1: (y) => `New Year's Eve Parties in Florida ${y}`,
    title: (y) => `New Year's Eve Parties in Florida ${y}: Tickets & Times`,
    description: (y) => `New Year's Eve ${y} parties in Florida: rooftop and hotel parties, club nights, masquerades and street parties in Tampa, Orlando, Miami and Sarasota, with ticket links.`,
    intro: "Rooftop parties, hotel ballrooms, club nights, masquerades and the big free street parties. Many sell out of their cheapest tickets in the last week, so buy early where a ticket is needed. Ages 21+ is marked on the card.",
    keywords: ["new years eve parties florida", "new years eve party near me", "nye party tampa", "new years eve party orlando", "new years eve party miami"],
    match: (card) => hasRail(card, "nightlife") || kindOf(card) === "party",
  },
  {
    slug: "cruises",
    noun: "cruises",
    label: "Cruises and boats",
    nav: "Cruises & boats",
    h1: (y) => `New Year's Eve Cruises in Florida ${y}`,
    title: (y) => `New Year's Eve Cruises in Florida ${y}: Fireworks & Dinner Cruises`,
    description: (y) => `New Year's Eve ${y} cruises in Florida: fireworks cruises, dinner cruises with a midnight toast and countdown boat rides in Tampa, St. Augustine and more, with departure times.`,
    intro: "Watch the fireworks from the water. These are the Dec 31 dinner cruises, fireworks cruises and countdown boat rides we could verify, with their departure times. Boats have fixed seats, so book ahead.",
    keywords: ["new years eve cruise", "new years eve dinner cruise", "new years eve fireworks cruise", "new years eve cruise tampa", "new years eve boat party"],
    match: (card) => CRUISE_WORDS.test([card.name, card.venue].filter(Boolean).join(" ")),
  },
  {
    slug: "dinners",
    noun: "dinners and galas",
    label: "Dinners and galas",
    nav: "Dinners & galas",
    h1: (y) => `New Year's Eve Dinners & Galas in Florida ${y}`,
    title: (y) => `New Year's Eve Dinners in Florida ${y}: Galas, Prix Fixe & Toasts`,
    description: (y) => `New Year's Eve ${y} dinners in Florida: prix fixe menus, galas with a champagne toast and dinner parties by area, with seating times and prices where posted.`,
    intro: "Prix fixe dinners, black tie galas and dinner parties with a midnight toast. Seatings are timed, so check each card for the seating you want and reserve directly with the venue or the ticket seller.",
    keywords: ["new years eve dinner", "new years eve dinner near me", "new years eve gala florida", "new years eve prix fixe"],
    match: (card) => hasRail(card, "food"),
  },
  {
    slug: "concerts-and-shows",
    noun: "concerts and shows",
    label: "Concerts and shows",
    nav: "Concerts & shows",
    h1: (y) => `New Year's Eve Concerts & Shows in Florida ${y}`,
    title: (y) => `New Year's Eve Concerts in Florida ${y}: Shows & Comedy`,
    description: (y) => `New Year's Eve ${y} concerts and shows in Florida: DJs, symphonies, comedy and magic shows on Dec 31 with start times and ticket links.`,
    intro: "Concerts, DJs, symphony nights, comedy and magic shows on Dec 31. Early shows let you see a show and still make a midnight countdown.",
    keywords: ["new years eve concerts florida", "new years eve concert 2026", "new years eve comedy show", "new years eve shows orlando"],
    match: (card) => hasRail(card, "concerts") || /\b(?:concert|show|sports)\b/.test(kindOf(card)),
  },
  {
    slug: "drops",
    noun: "drops",
    label: "Drops",
    nav: "Ball & pineapple drops",
    h1: (y) => `New Year's Eve Drops in Florida ${y}`,
    title: (y) => `New Year's Eve Drops in Florida ${y}: Pineapple, Conch & Ball Drops`,
    description: (y) => `Florida's New Year's Eve ${y} drops: the Sarasota pineapple, Key West conch shell and red shoe, Fernandina shrimp and beach ball drops, with times.`,
    intro: "Florida does not drop a ball, it drops a pineapple, a conch shell, a red shoe and a shrimp. These are the Dec 31 drops we could verify, with the time each one comes down.",
    keywords: ["ball drop florida", "new years eve ball drop near me", "pineapple drop sarasota", "conch shell drop key west", "shrimp drop fernandina"],
    match: (card) => hasRail(card, "drops") || DROP_WORDS.test([card.name, card.hook].filter(Boolean).join(" ")),
  },
];

export const NYE_TOPICS = Object.freeze(TOPICS.map((t) => Object.freeze(t)));
export const NYE_TOPIC_SLUGS = Object.freeze(NYE_TOPICS.map((t) => t.slug));
export const nyeTopic = (slug) => NYE_TOPICS.find((t) => t.slug === slug) || null;
export const nyeTopicPath = (slug) => NYE_HUB_PATH + "/" + slug;

/** The model cards a topic keeps. `rowsById` lets the holiday row's family flag count. */
export function nyeTopicCards(topic, model, rowsById = null) {
  if (!topic || !Array.isArray(model?.all)) return [];
  return model.all.filter((card) => topic.match(card, rowsById ? rowsById.get(card.id) : null));
}

/** Topics with enough listings for a page, with their counts (for links and the site map). */
export function nyeLiveTopics(model, rowsById = null) {
  return NYE_TOPICS.map((topic) => ({ topic, count: nyeTopicCards(topic, model, rowsById).length }))
    .filter((t) => t.count >= NYE_MIN_TOPIC_EVENTS)
    .map(({ topic, count }) => ({ slug: topic.slug, label: topic.nav, path: nyeTopicPath(topic.slug), count }));
}

const listNames = (cards, n = 4) => cards.slice(0, n).map((c) => `${c.name} (${c.city})`).join(", ");

/** One line built only from the matching listings. */
export function nyeTopicSummary(topic, cards) {
  if (!cards.length) return topic.intro;
  const free = cards.filter((c) => c.price === "Free").length;
  const areas = new Set(cards.map((c) => c.region).filter(Boolean)).size;
  const count = `Wayfind lists ${cards.length} Dec 31 ${topic.noun}${areas > 1 ? ` across ${areas} parts of Florida` : ""}${free ? `, ${free} of them free` : ""}.`;
  return count + " " + topic.intro;
}

/** Visible + FAQPage questions, answered only from the matching listings. */
export function nyeTopicFaq(topic, cards, model) {
  const year = model?.year || 2026;
  if (!cards.length) return [];
  const faq = [];
  const free = cards.filter((c) => c.price === "Free");
  const timed = cards.filter((c) => eventClockMinutes(c.time) != null)
    .sort((a, b) => eventClockMinutes(a.time) - eventClockMinutes(b.time));
  const early = timed.filter((c) => eventClockMinutes(c.time) < 20 * 60);
  const midnight = cards.filter((c) => c.midnightCountdown === true);
  const byRegion = new Map();
  for (const c of cards) if (c.region) byRegion.set(c.region, (byRegion.get(c.region) || 0) + 1);
  const regionLabels = (Array.isArray(model?.regions) ? model.regions : [])
    .filter((r) => byRegion.has(r.id)).map((r) => `${r.label} (${byRegion.get(r.id)})`);
  const what = topic.noun;

  faq.push({
    q: `Where are the New Year's Eve ${year} ${what} in Florida?`,
    a: `Wayfind lists ${cards.length} December 31, ${year} ${what} in Florida${regionLabels.length ? `: ${regionLabels.join(", ")}` : ""}. They include ${listNames(cards)}. Each listing links to its organizer or ticket seller.`,
  });
  if (free.length) {
    faq.push({
      q: `Which New Year's Eve ${year} ${what} in Florida are free?`,
      a: `${free.length} of them list free admission: ${listNames(free)}. Parking, rides and reserved seats can still cost extra, so check the organizer's page.`,
    });
  }
  if (early.length && topic.slug !== "dinners") {
    const first = early[0];
    faq.push({
      q: `Are there early New Year's Eve ${what} in Florida before 8 p.m.?`,
      a: `Yes. ${early.length} start before 8 p.m. The earliest is ${first.name} in ${first.city} at ${eventClockLabel(first.time)}. Times are local and come from each organizer's page.`,
    });
  }
  if (midnight.length && topic.slug !== "family") {
    faq.push({
      q: `Which Florida New Year's Eve ${what} have a midnight countdown?`,
      a: `${midnight.length} list a midnight countdown or show for the start of January 1, ${year + 1}, including ${listNames(midnight, 3)}.`,
    });
  }
  return faq;
}
