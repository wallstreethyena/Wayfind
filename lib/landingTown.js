// lib/landingTown.js — which town a landing-list place belongs to.
//
// WHY (2026-12-24, Grok in #ai-agent-handoffs): /things-to-do/sarasota opened
// on "#1 Kids Empire Bradenton". The landing pool is a 17-mile box around the
// city centre, so a neighboring town's place could lead another city's page.
// OWNER RULE (2026-12-24, "higher score first", "Globally"): every city page
// keeps ONE list, highest score first, and a place in another town loses
// points by its distance from the city centre (OUT_OF_TOWN_TIERS below). The
// deduction is IN the shown score, so the list still reads highest to lowest.
//
// Facts only, never guesses. A place counts as "another town" only when its
// own record names that town: the verified mailing city, else the Census
// place it sits in (wf_inventory.locality, e.g. "South Bradenton"), else its
// own name ("Kids Empire Bradenton"). Unincorporated places ("Fruitville")
// and anything that names this city stay in the city's list. Only Wayfind's
// own covered towns count, so a Census-place name can never demote a place.
//
// Depends only on the two zero-import town tables, so plain-node guards can
// import and CALL it (scripts/test-landing-own-town-first.mjs).

import { COVERED_CITIES, CITY_ALIASES } from "./landingCities.js";
import { EVERGREEN_CITIES } from "./evergreenCities.js";
import { FAR_MILES, FAR_PENALTY } from "./wayfindScore.js";

/** Lowercase, accents and okina dropped, "Saint" read as "St", words only. */
export function townText(v) {
  return String(v || "")
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\u02bb\u2018\u2019'`.]/g, "")
    .replace(/\bsaint\b/g, "st")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Towns whose places carry other names on the ground. Anna Maria Island is
// three cities (Anna Maria, Holmes Beach, Bradenton Beach); the Big Island's
// Kailua-Kona is the Census place "Kailua".
const EXTRA_FORMS = {
  "anna-maria-island": ["anna maria", "holmes beach", "bradenton beach"],
  "kailua-kona": ["kona"],
};

let _forms = null;
/** Every covered town as { slug, name, forms[] }, built once. */
export function townTable() {
  if (_forms) return _forms;
  const bySlug = new Map();
  const add = (slug, name) => {
    if (!slug || !name) return;
    const row = bySlug.get(slug) || { slug, name, forms: new Set() };
    row.forms.add(townText(name));
    for (const a of CITY_ALIASES[slug] || []) row.forms.add(townText(a));
    for (const a of EXTRA_FORMS[slug] || []) row.forms.add(townText(a));
    bySlug.set(slug, row);
  };
  for (const [slug, c] of Object.entries(COVERED_CITIES)) add(slug, c && c.name);
  for (const [slug, c] of Object.entries(EVERGREEN_CITIES)) add(slug, c && c.name);
  _forms = [...bySlug.values()].map((r) => ({ slug: r.slug, name: r.name, forms: [...r.forms].filter(Boolean) }));
  return _forms;
}

const hasWords = (text, form) => !!form && (" " + text + " ").includes(" " + form + " ");

/** The forms the page's own city answers to (its covered-town forms, else its name). */
export function cityForms(city) {
  const own = townText(city && city.name);
  if (!own) return [];
  const row = townTable().find((t) => t.forms.includes(own) && townText(t.name) === own);
  return row ? row.forms : [own];
}

// "Tampa Bay", "Sarasota Bay": water, not a town.
const stripWater = (text) => text.replace(/\b([a-z]+) bay\b/g, " ").replace(/\s+/g, " ").trim();

/**
 * The covered town a text names, by the LONGEST whole-word form, so
 * "Bradenton Beach" reads as Anna Maria Island and "Miami Beach" as Miami
 * Beach, not Bradenton or Miami. { own: true } when the longest form is one
 * of the page city's own. null when it names no covered town.
 */
function townNamedIn(text, ownForms) {
  if (!text) return null;
  let best = null;
  const consider = (form, hit) => {
    if (hasWords(text, form) && (!best || form.length > best.form.length)) best = { form, ...hit };
  };
  for (const f of ownForms) consider(f, { own: true });
  for (const t of townTable()) for (const f of t.forms) consider(f, { own: ownForms.includes(f), name: t.name });
  return best;
}

/**
 * The name of the OTHER covered town this place's own record puts it in, or
 * null when it belongs to the page's city or no record says. Reads, in this
 * order: postalCity / postal_city, locality, name. Any one naming the city
 * keeps the place in the city's list. A town whose name is part of the
 * city's own ("Kailua" on Kailua-Kona) never counts as another town.
 */
export function otherTownOf(place, city) {
  if (!place || typeof place !== "object" || !city) return null;
  const ownForms = cityForms(city);
  const own = townText(city.name);
  if (!own) return null;
  const texts = [
    townText(place.postalCity || place.postal_city),
    townText(place.locality),
    stripWater(townText(place.name)),
  ];
  const hits = texts.map((t) => townNamedIn(t, ownForms));
  if (hits.some((h) => h && h.own)) return null;
  for (const h of hits) {
    if (!h || !h.name) continue;
    if (hasWords(own, h.form)) continue;
    return h.name;
  }
  return null;
}

// The owner's out-of-town deduction, on the stored 0-100 scale (shown /10,
// so 1 here is 0.1 on the card, the smallest step a score can show):
// past 8 miles, 0.2 from 10 miles out, 0.3 from 15, 0.4 past 25 (owner,
// 2026-12-24; the 25-mile tier confirmed as 0.4). The 8-mile tier is a
// setting: the owner wrote 0.01, which a score shown to one decimal cannot
// carry, so it holds the smallest shown step until he confirms the amount.
// OUT_OF_TOWN_NEAR_MINUS is what a place in another town loses closer in.
export const OUT_OF_TOWN_NEAR_MINUS = 0;
export const OUT_OF_TOWN_8MI_MINUS = 1;
export const OUT_OF_TOWN_TIERS = Object.freeze([
  Object.freeze({ overMi: 25, minus: 4 }),
  Object.freeze({ fromMi: 15, minus: 3 }),
  Object.freeze({ fromMi: 10, minus: 2 }),
  Object.freeze({ overMi: 8, minus: OUT_OF_TOWN_8MI_MINUS }),
]);

/** Total distance deduction (stored scale) for a place in another town. */
export function outOfTownMinus(distMi) {
  const d = Number(distMi);
  if (!Number.isFinite(d) || d < 0) return OUT_OF_TOWN_NEAR_MINUS;
  for (const t of OUT_OF_TOWN_TIERS) {
    if (t.overMi != null ? d > t.overMi : d >= t.fromMi) return Math.max(t.minus, OUT_OF_TOWN_NEAR_MINUS);
  }
  return OUT_OF_TOWN_NEAR_MINUS;
}

/**
 * What a place in another town loses ON TOP of the governed law's own flat
 * 0.2 past 17 miles (lib/wayfindScore.js FAR_MILES / FAR_PENALTY), so the
 * total distance deduction is the owner's tier, never the tier plus the law.
 */
export function outOfTownExtraMinus(distMi) {
  const d = Number(distMi);
  const already = Number.isFinite(d) && d > FAR_MILES ? FAR_PENALTY : 0;
  return Math.max(0, outOfTownMinus(d) - already);
}
