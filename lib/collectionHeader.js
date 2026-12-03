// One small contract for every collection header: one complete headline, one
// one-sentence deck, and an eyebrow only when it adds information. Callers own
// the words; this helper owns the assembly so a city cannot be appended twice.

const esc = (s) => String(s || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function cityOnce(title, city) {
  let out = String(title || "").trim();
  const place = String(city || "").trim();
  if (!out || !place || place === "your town") return out;
  const rx = new RegExp(`\\b${esc(place)}\\b`, "gi");
  let seen = false;
  out = out.replace(rx, (match) => {
    if (seen) return "";
    seen = true;
    return match;
  });
  return out.replace(/\s{2,}/g, " ").replace(/\s+([,.;:!?])/g, "$1").trim();
}

export function firstSentence(text) {
  const value = String(text || "").trim();
  if (!value) return "";
  const hit = value.match(/^.*?[.!?](?:\s|$)/);
  return (hit ? hit[0] : value).trim();
}

export function headingMeaning(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function collectionHeading({ title, deck, city }) {
  return { title: cityOnce(title, city), deck: firstSentence(deck) };
}

export function buildCollectionHeader({ eyebrow, title, deck, city }) {
  const heading = collectionHeading({ title, deck, city });
  const brow = headingMeaning(eyebrow) === headingMeaning(heading.title) ? "" : String(eyebrow || "").trim();
  return { eyebrow: brow, ...heading };
}

// Join the sheet promise to Wayfind's vetted city context without growing a
// second city-copy database. One sentence, one idea: what this collection does
// and the local lens it uses. Unknown cities keep the authored promise alone.
export function localizedCollectionDeck(deck, localContext) {
  const promise = String(deck || "").trim().replace(/[.!?]+$/, "");
  const culture = String(localContext || "").trim().replace(/[.!?]+$/, "");
  if (!culture) return promise ? promise + "." : "";
  const lower = culture.charAt(0).toLowerCase() + culture.slice(1);
  return `${promise} — ${lower}.`;
}

// Editorial intent sheets answer two questions at once: what kind of outing is
// this, and what does that mean HERE? The experience owns the promise while the
// vetted area context supplies local texture. These describe possibilities;
// they do not tell a visitor what they must do.
const INTENT_EDITORIAL = {
  nearby: {
    title: (city) => `What is hiding in plain sight around ${city}`,
    deck: (city) => `A closer read on ${city}, across food, culture and the places that make an ordinary day feel less ordinary`,
  },
  "best-of": {
    title: (city) => `What ${city} is actually known for`,
    deck: (city) => `A focused shortlist of the places that give ${city} its identity`,
  },
  "hidden-gems": {
    title: (city) => `The ${city} most people walk right past`,
    deck: () => `Quietly excellent places that reward curiosity, without turning every local favorite into a secret`,
  },
  "date-night": {
    title: (city) => `${city}, made for two`,
    deck: (city) => `A more intimate side of ${city}, where the room, the walk afterward and the pace matter as much as the reservation`,
  },
  family: {
    title: (city) => `${city} without the family compromise`,
    deck: (city) => `${city} outings with enough wonder for kids and enough substance for the adults who brought them`,
  },
  tonight: {
    title: (city) => `${city} after dark, without the guesswork`,
    deck: (city) => `Tables, stages and last stops that fit ${city} at this hour, with what is open and nearby carrying more weight than daytime fame`,
  },
  "worth-the-drive": {
    title: (city) => `What is worth leaving ${city} for`,
    deck: (city) => `Day trips and destination places that earn the extra miles from ${city}, with the tradeoff stated plainly`,
  },
  budget: {
    title: (city) => `The lower-cost side of ${city}`,
    deck: (city) => `Free and affordable ways into ${city} that keep the character and the reason for going`,
  },
  seasonal: {
    title: (city) => `${city}, in its element`,
    deck: (city) => `Places and plans around ${city} whose appeal is strongest in this stretch of the year`,
  },
};

function contextFields(localContext) {
  if (localContext && typeof localContext === "object") {
    return {
      known: String(localContext.area_known_for || "").trim(),
      seasonal: String(localContext.headline_context || "").trim(),
    };
  }
  return { known: String(localContext || "").trim(), seasonal: "" };
}

// A local color fact (TOWN_PROFILES[town].one in culture.js, or a seasonal
// headline in areaSeasonalContext.js) is already ONE complete, hand-authored
// sentence — see those files' own header comments. It is not a two-clause
// "setup + discardable payoff" pair, so trimming it must never guess which
// half is "the point" and drop the other. That guess (the removed
// culturalCounterpoint() and the old clause-splitting shortLocalFact())
// produced two live, non-sequitur intent-page headers (owner review, real
// 390px screenshots, 2026-08-02): for Parrish's `nearby` page, dropping "A
// tiny old rail town where you don't watch the trains" left "you climb
// aboard" meaning nothing on its own ("Close to home: you climb aboard");
// for Parrish's `seasonal` page, keeping only the first clause of "Storms
// build over the river most afternoons, and the railroad museum's shaded
// platform and the Fort Hamer ramp are what locals plan around them." left
// an unexplained caution glued onto an unrelated sentence about the season's
// appeal. Both authored sentences were already fine — the bug was in the
// extraction, not the content. The only safe transform is (a) convert an
// internal em-dash to a semicolon so the sentence still reads as one
// flowing clause once it's embedded inside another, and (b) trim by total
// word count ONLY if the sentence is genuinely longer than fits — cut from
// the end, never the middle, and only past a generous cap so this is rare
// in practice (the longest hand-authored entries across both files run
// ~25 words).
function trimLocalFact(value, maxWords) {
  const clean = String(value || "").trim().replace(/[.!?]+$/, "").replace(/\s+[—–]\s+/g, "; ");
  const words = clean.split(/\s+/);
  return words.length > maxWords ? words.slice(0, maxWords).join(" ") : clean;
}
function shortLocalFact(value, maxWords = 32) {
  return trimLocalFact(value, maxWords);
}
function compactLocalFact(value, maxWords = 32) {
  return trimLocalFact(value, maxWords);
}

function localIntentLens(intent, place, localContext) {
  const { known, seasonal } = contextFields(localContext);
  const local = compactLocalFact(known);
  const season = shortLocalFact(seasonal);
  if (intent === "tonight" && season) return `After dark locally: ${season.charAt(0).toLowerCase() + season.slice(1)}`;
  if (intent === "seasonal" && season) return season;
  if (!local) return "";
  const lenses = {
    nearby: `Close to home: ${local}`,
    "best-of": `Locally, ${local.charAt(0).toLowerCase() + local.slice(1)}`,
    "hidden-gems": `The quieter local thread: ${local}`,
    "date-night": `The more local evening: ${local}`,
    family: `Beyond the all-day attraction: ${local}`,
    "worth-the-drive": `The benchmark back in ${place}: ${local}`,
    budget: `${place}'s character already lives in ${local}`,
  };
  return lenses[intent] || `Around ${place}, ${local}`;
}

export function editorialIntentHeader(intent, city, localContext = "") {
  const place = String(city || "your town").split(",")[0].trim() || "your town";
  const spec = INTENT_EDITORIAL[intent] || INTENT_EDITORIAL.nearby;
  const local = localIntentLens(intent, place, localContext);
  const authoredDeck = spec.deck(place).replace(/[.!?]+$/, "");
  const deck = local
    ? `${authoredDeck} — ${local.charAt(0).toLowerCase() + local.slice(1)}.`
    : authoredDeck + ".";
  return collectionHeading({ title: spec.title(place), deck, city: place });
}

const EXPERIENCE_COPY = {
  outdoors: {
    deck: (city) => `The beaches, parks, trails and waterfront that make ${city} worth stepping outside for.`,
  },
  seasonal: {
    deck: (city) => `The places and plans around ${city} that genuinely fit this season.`,
  },
  hiddengems: {
    deck: (city) => `The quietly excellent places in ${city} most people walk right past.`,
  },
  bucketlist: {
    deck: (city) => `The signature ${city} experiences worth planning a day around.`,
  },
  familyfun: {
    deck: (city) => `The ${city} outings that work for kids without boring the adults.`,
  },
  friends: {
    deck: (city) => `The best group plans in ${city}, from daytime adventures to late-night energy.`,
  },
  datenight: {
    deck: (city) => `The best of ${city} for two, from intimate tables to after-dark charm.`,
  },
  nightout: {
    deck: (city) => `Where ${city} comes alive after dinner: cocktails, music and late kitchens.`,
  },
  eatnow: {
    deck: (city) => `The ${city} tables that fit this exact hour, from local staples to the next good bite.`,
  },
  cozyindoor: {
    deck: (city) => `The museums, cafés and rain-proof corners that make a day inside ${city} feel intentional.`,
  },
  brunch: {
    deck: (city) => `The ${city} brunches worth giving up a slow morning for.`,
  },
};

const EXPERIENCE_TITLES = {
  outdoors: (c) => `${c}, with more sky around it`,
  hiddengems: (c) => `The quieter side of ${c}`,
  bucketlist: (c) => `The ${c} experiences that stay with you`,
  familyfun: (c) => `${c} without the family compromise`,
  friends: (c) => `${c} is better with the group chat`,
  datenight: (c) => `${c}, made for two`,
  nightout: (c) => `${c} after dark`,
  eatnow: (c) => `What ${c} tastes like right now`,
};

export function experienceHeader(key, exp, city, localContext = "") {
  const place = String(city || "your area").split(",")[0].trim() || "your area";
  const spec = EXPERIENCE_COPY[key] || {};
  let title = EXPERIENCE_TITLES[key]?.(place) || String((exp && exp.title) || (exp && exp.label) || "Wayfind picks").trim();
  title = title.replace(/\bnear you\b/gi, "in " + place);
  if (place !== "your area" && !new RegExp(`\\b${esc(place)}\\b`, "i").test(title)) title += " in " + place;
  const { known } = contextFields(localContext);
  return collectionHeading({
    title,
    deck: localizedCollectionDeck(spec.deck ? spec.deck(place) : ((exp && exp.lead) || `A focused shortlist for ${place}.`), known),
    city: place,
  });
}
