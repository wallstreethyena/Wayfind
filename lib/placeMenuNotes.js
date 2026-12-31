// lib/placeMenuNotes.js: which places Wayfind's own notes say serve the food a visitor is allergic to. SERVER ONLY.
//
// Owner rule 2026-12-26 ("yes"): when our menu notes name the allergen, Santa skips that place and fills the spot with
// another; too few left means fewer picks and a plain reason. Seen live: Boca (an American restaurant, so no seafood
// house) was offered for a shellfish allergy while our own notes say "grilled Gulf oysters".
// A place with no such note is UNKNOWN, never safe: the call ahead line (lib/plannerAsk.js allergyNote) still goes out.
import { readFileSync } from "node:fs";
import path from "node:path";
import { sbEnv } from "./serverCache.js";

// next.config.js ships this file with every route that reads it.
const ATLAS_FILE = "data/atlas/editorial-cards.json";
// Fields that say what is served. Not bestFor, watchOut or powerhouseProof: they say what is missing or compare places.
const MENU_FIELDS = ["knownFor", "foodMove", "whyGo", "vibeCheck", "drinkMove", "insiderMove", "funFact"];
const TTL_MS = 60 * 60 * 1000;
const PAGE = 1000, MAX_PAGES = 8;

const SHELL = "shell\\s?fish|sea\\s?food|raw bar|shrimps?|prawns?|crabs?|crabcakes?|lobsters?|langoustines?|oysters?|clams?|mussels?|scallops?|craw\\s?fish|crayfish|conch|calamari|squid|octopus|cioppino|bouillabaisse|gumbo|paella|ceviche|sushi|poke";
const FISH = "fish|sea\\s?food|sushi|sashimi|poke|ceviche|cioppino|bouillabaisse|salmon|tuna|ahi|grouper|snapper|mahi|cod|halibut|swordfish|branzino|trout|catfish|flounder|hogfish|pompano|mullet|sea bass|anchov(?:y|ies)|sardines?|lox";
const DAIRY = "dairy|milk|buttermilk|milkshakes?|cheese|cheeses|cheesecakes?|cheesesteaks?|grilled cheese|butter|cream|creamery|gelato|yogurt|froyo|custard|parmesan|mozzarella|burrata|queso|feta|ricotta|asiago|gouda|brie|cheddar|gruyere|provolone|tres leches|alfredo";
const TREE_NUTS = "tree nuts?|almonds?|cashews?|pecans?|pistachios?|walnuts?|hazelnuts?|macadamias?|pralines?|baklava|marzipan|nutella";
const PEANUTS = "peanuts?|satay|pad thai";
const WHEAT = "wheat|gluten|flour|bread|breads|sourdough|brioche|focaccia|ciabatta|baguettes?|bagels?|croissants?|biscuits?|pancakes?|waffles?|donuts?|doughnuts?|pastry|pastries";
const ALLERGEN_WORDS = {
  shellfish: SHELL, shrimp: SHELL, crab: SHELL, lobster: SHELL, seafood: `${SHELL}|${FISH}`, fish: FISH,
  peanuts: PEANUTS, "tree nuts": TREE_NUTS, nuts: `nuts?|${TREE_NUTS}|${PEANUTS}`,
  dairy: DAIRY, milk: DAIRY, lactose: DAIRY,
  eggs: "eggs?|omelett?es?|frittatas?|quiches?|benedicts?|huevos|shakshuka",
  wheat: WHEAT, gluten: WHEAT,
  soy: "soy|tofu|edamame|miso|tempeh|teriyaki",
  sesame: "sesame|tahini|hummus|halva",
};
// Pasta and pizza count only when our notes name them. Judged on a name, "gluten free pizza" would find no pizzeria.
const NOTES_ONLY = { wheat: "pasta|pizzas?", gluten: "pasta|pizzas?" };
const wordRx = (words) => new RegExp(`\\b(?:${words})\\b`, "i");
const NAME_RX = Object.fromEntries(Object.entries(ALLERGEN_WORDS).map(([k, w]) => [k, wordRx(w)]));
const NOTE_RX = Object.fromEntries(Object.entries(ALLERGEN_WORDS).map(([k, w]) => [k, wordRx(NOTES_ONLY[k] ? `${w}|${NOTES_ONLY[k]}` : w)]));
const ANY_WORD = [...new Set(Object.values(ALLERGEN_WORDS).join("|").split("|"))];

// "dairy free", "no shellfish" and "peanut butter" (for milk) are not that food on the menu.
const NOT_SERVED_RX = /\b(?:[a-z]+(?:\s+nut)?[\s-]+free\b|(?:no|without|never|zero)\s+(?:any\s+)?[a-z]+(?:\s+nuts?)?)/gi;
const PLANT_MILK_RX = /\b(?:peanut|almond|cashew|nut|apple|cocoa|shea)\s+butter\b|\b(?:almond|oat|coconut|soy|cashew|rice)\s+(?:milk|cream|yogurt)\b|\bvegan\s+(?:cheese|cream|butter)\b/gi;
const DAIRY_KEYS = new Set(["dairy", "milk", "lactose"]);
const FOOD_PLACE_RX = /\b(?:restaurants?|food|dining|eatery|cafe|café|coffee|bakery|steak|steakhouse|seafood|sushi|pizza|pizzeria|taco|grill|bistro|kitchen|diner|bbq|barbecue|burger|bar|pub|brewery|winery|tavern|creamery|deli|ice cream|dessert|donut|sandwich|butcher|fishmonger|grocer(?:y|ies)|provisions|confections?|chocolat(?:e|ier)s?|cand(?:y|ies)|fudge|(?:cheese|fish|seafood|(?:pea)?nuts?|sweets?|tea|spice|food|farmers) (?:shop(?:pe)?|store|market|company|co|house|shack|truck))\b/i;

/** True when these words say the allergen is served. PURE. */
export function namesAllergen(text, allergen, { notes = true } = {}) {
  // A food we keep no word list for ("mustard") is matched on its own name.
  const rx = (notes ? NOTE_RX : NAME_RX)[allergen] || (/^[a-z]+$/i.test(allergen) && allergen !== "food" ? wordRx(/ies$/.test(allergen) ? `${allergen.slice(0, -3)}(?:y|ies)` : `${allergen.replace(/(?:es|s)$/, "")}(?:e?s)?`) : null);
  if (!rx || typeof text !== "string" || !text) return false;
  // "Gluten free bread" and "dairy free ice cream" are the dish made without it, which is what this visitor wants.
  const own = DAIRY_KEYS.has(allergen) ? /\bdairy[\s-]+free\s+(?:ice\s+)?\w+/gi : allergen === "gluten" || allergen === "wheat" ? /\b(?:gluten|wheat)[\s-]+free\s+\w+/gi : null;
  const plain = text.replace(/_/g, " ");
  const served = (own ? plain.replace(own, " ") : plain).replace(NOT_SERVED_RX, " ");
  return rx.test(DAIRY_KEYS.has(allergen) ? served.replace(PLANT_MILK_RX, " ") : served);
}

const cardText = (card) => (card && typeof card === "object" ? MENU_FIELDS.map((k) => card[k]).filter((v) => typeof v === "string" && v).join(". ") : "");

// A bar with a kitchen is filed under nightlife: 1592 in Sarasota is known for whole branzino (found live 2026-12-31).
const KITCHENS = new Set(["food", "nightlife"]);

let atlasNotes = null;
function atlas() {
  if (atlasNotes) return atlasNotes;
  try {
    const rows = JSON.parse(readFileSync(path.join(process.cwd(), ATLAS_FILE), "utf8"));
    atlasNotes = new Map(rows.filter((r) => r?.placeId && KITCHENS.has(r.category)).map((r) => [String(r.placeId), cardText(r)]));
  } catch (error) {
    console.error("menu notes unavailable:", error?.message || error); // never silent: an empty list would offer Boca again
    atlasNotes = new Map();
  }
  return atlasNotes;
}

let stored = { at: 0, notes: null }, reading = null;
/** The live database's notes on food places (place id to text). An unreadable database leaves the repo's own notes. */
async function databaseNotes(opts) {
  if (stored.notes && opts.nowMs - stored.at < TTL_MS) return stored.notes;
  if (!opts.env) return new Map();
  // An allergy and a "no seafood" in one chat ask at the same moment and share one read.
  reading ||= readDatabaseNotes(opts).finally(() => { reading = null; });
  return reading;
}
async function readDatabaseNotes({ env, fetchImpl, nowMs }) {
  const base = `${env.url}/rest/v1/wf_inventory?status=eq.OPERATIONAL&category=in.(${[...KITCHENS].join(",")})&order=place_id.asc&limit=${PAGE}`;
  // Every page, because a list cut at the first 1,000 rows could miss an allergen our notes name (#3882 follow up, 2026-12-31).
  const read = async (query) => {
    const all = [];
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const res = await fetchImpl(`${base}&offset=${page * PAGE}${query}`, { headers: { apikey: env.key, Authorization: `Bearer ${env.key}` }, signal: AbortSignal.timeout(1800) });
      if (!res.ok) throw new Error(`menu notes read ${res.status}`);
      const rows = await res.json();
      if (!Array.isArray(rows)) throw new Error("menu notes read was not a list");
      all.push(...rows);
      if (rows.length < PAGE) break;
    }
    return all;
  };
  try {
    const words = ANY_WORD.map((w) => w.replace(/\\s\?/g, " ?").replace(/\(\?:/g, "(")).join("|");
    const [cardRead, proseRead] = await Promise.allSettled([
      read("&editorial_card=not.is.null&select=place_id,editorial_card,editorial"),
      read(`&editorial=imatch.${encodeURIComponent(`\\m(${words})\\M`)}&select=place_id,editorial`),
    ]);
    // One read can fail while the other works. What was read still counts, and only a full read is kept for the hour.
    const failed = [cardRead, proseRead].find((r) => r.status === "rejected");
    if (failed && cardRead.status === proseRead.status) throw failed.reason;
    const cards = cardRead.value || [], prose = proseRead.value || [];
    const notes = new Map(failed ? stored.notes || [] : []);
    for (const row of [...prose, ...cards]) if (row?.place_id) notes.set(String(row.place_id), [cardText(row.editorial_card), row.editorial].filter(Boolean).join(". "));
    if (failed) { console.error("menu notes partly read:", failed.reason?.message || failed.reason); return notes; }
    stored = { at: nowMs, notes };
    return notes;
  } catch (error) {
    console.error("menu notes database read failed:", error?.message || error);
    return stored.notes || new Map();
  }
}

/** For tests: forget what was read. */
export function resetMenuNotes() { stored = { at: 0, notes: null }; atlasNotes = null; }

/**
 * The hard "our notes list it" rule for these allergies, in the shape lib/plannerAsk.js isRefusedPlace reads, or null
 * when no named allergen is held. `lists(place)` is true when the place's name, type, tags, own description or our menu
 * notes (by place id) say it serves one. Only food places are judged: an aquarium is not a menu.
 */
export async function listedAllergenKind(allergies, { env = sbEnv(), fetchImpl = fetch, nowMs = Date.now() } = {}) {
  const held = (Array.isArray(allergies) ? allergies : []).filter((a) => typeof a === "string" && a && a !== "food");
  if (!held.length) return null;
  const read = await menuReader({ env, fetchImpl, nowMs });
  const lists = (c) => {
    const words = read(c);
    return Boolean(words) && held.some((a) => namesAllergen(words.label, a, { notes: false }) || namesAllergen(words.notes, a));
  };
  return { key: "listed_allergen", hard: true, allergies: held, lists };
}

/** What a place calls itself and what our notes say it serves, or null when it is no place to eat. */
async function menuReader(opts) {
  const db = await databaseNotes(opts);
  const own = atlas();
  return (c) => {
    if (!c) return null;
    const id = String(c.id || c.placeId || c.place_id || "");
    const noted = [own.get(id), db.get(id)].filter(Boolean).join(". ");
    const kind = [c.name, c.type, c.primaryType, c.category].filter(Boolean).join(". ").replace(/_/g, " ");
    if (!noted && !c.isFood && !FOOD_PLACE_RX.test(kind)) return null;
    return { label: [kind, ...(Array.isArray(c.tags) ? c.tags : [])].join(". "), notes: [noted, c.take].filter(Boolean).join(". ") };
  };
}

/**
 * The visitor's plain "no seafood" read against our menu notes too, the way an allergy is: 1592 Wood Fired Kitchen, known
 * for whole branzino, was the first pick for "Dinner tonight. No seafood" (found live 2026-12-31). It stays a preference:
 * the kind keeps its key, so asking for seafood later brings those places back, and no allergy line is said. An
 * allergy's own kind is left as it is (listedAllergenKind reads the notes for it). When "no fish" was said beside a
 * shellfish allergy, a second kind that is not hard carries the fish, so nothing calls a grouper place an allergy.
 */
export async function withMenuNotes(refused, { env = sbEnv(), fetchImpl = fetch, nowMs = Date.now() } = {}) {
  const reads = (k) => k?.key === "seafood" && !k.lists && (!k.hard || k.alsoRefused);
  if (!Array.isArray(refused) || !refused.some(reads)) return refused;
  const read = await menuReader({ env, fetchImpl, nowMs });
  const lists = (c) => {
    const words = read(c);
    return Boolean(words) && (namesAllergen(words.label, "seafood", { notes: false }) || namesAllergen(words.notes, "seafood"));
  };
  return refused.flatMap((k) => (!reads(k) ? [k] : k.hard ? [k, { key: "seafood_notes", match: null, lists }] : [{ ...k, lists }]));
}

/** Why the list is short. `dropped` is how many places our notes ruled out. PURE. */
export function listedAllergenNote(dropped, allergies) {
  if (!(dropped > 0) || !allergies?.length) return "";
  const what = allergies.length < 2 ? allergies[0] : `${allergies.slice(0, -1).join(", ")} or ${allergies.at(-1)}`;
  return `I left out ${dropped === 1 ? "a place" : `${dropped} places`} nearby because Wayfind's notes show ${what} on the menu.`;
}
