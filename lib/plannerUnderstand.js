// lib/plannerUnderstand.js: the chat never drops a word it does not know (owner 2027-01-01: asked for "something
// brazilian and affordable near me" in Kissimmee and got an ice cream shop: "still not acting like true intelligence").
//
// Root cause this file removes. The word readers (lib/plannerAsk.js) know a fixed list. A word outside it was thrown
// away without a sign, the search ran on what was left ("food"), and the cards filled up with whatever was close. Now:
//   1. unreadWords() says which words of an ask no reader understood;
//   2. any left over sends the ask to the model, which reads the whole thread and says what a place must carry;
//   3. understoodCraving() turns that into the same rule a known dish uses: a place carries it, or it is not offered.
// PURE: no network, no clock. The route makes the one model call.
import { CRAVINGS, SUBJECTS, askedCraving, normalizeAskText } from "./plannerAsk.js";
import { experienceFacetsForQuery } from "./experienceCatalog.js";
import { parsePlannerCity, withoutTownNames } from "./plannerParse.js";

// Words that carry no requirement of their own, or that another reader already took (how many, when, how close, price).
const READ = new Set(("a an the and or but so to of for in on at by from with near nearby around close closer closest by is are was be it its im ive id ill i me my we us our you your they them he she "
  + "want wants wanna need needs like love looking look find get give show tell recommend suggest recommendation recommendations suggestions ideas idea options option pick picks choose know take try trying craving crave feel feeling mood "
  + "go going grab eat eats eating food foods drink drinks place places spot spots somewhere someplace anywhere something anything some any one two three four five six seven eight nine ten couple few more most other another else "
  + "good great best nice cool top amazing awesome decent solid favorite favourite new local really very super pretty please pls thanks hey hi hello yo ok okay bro dude man lol "
  + "what whats which where wheres when who how can could should would will do does did have has had there here that this these those thing things stuff "
  + "now right today tonight tomorrow later january february march april may june july august september october november december morning afternoon evening night weekend week day days monday tuesday wednesday thursday friday saturday sunday open late early time hour hours "
  + "cheap cheaper cheapest affordable inexpensive budget bargain expensive pricey price prices dollars bucks under quick fast hungry starving bite meal meals area town city florida fl miles mile minutes minute walking distance far not too "
  + "kid kids child children family families rain raining rainy shop shops st saint pete petersburg ft fort people person adults us both all just only also maybe else then up out if as than kind type types sort real actually about restaurant restaurants").split(" "));

const plain = (text) => String(text || "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’']/g, "");

/** The words of an ask that no reader understood. Empty means the fast path is safe. PURE. */
export function unreadWords(text) {
  const said = normalizeAskText(text);
  // A nickname ("St Pete") empties the town reader's answer; the ask itself must survive it.
  let t = (withoutTownNames(said) || said).toLowerCase();
  const town = parsePlannerCity(said);
  const townWords = new Set(plain([town?.name, town?.neighborhood, town?.neighborhoodPoint?.name].filter(Boolean).join(" ")).split(/[^a-z0-9]+/));
  const facets = experienceFacetsForQuery(t);
  for (const reader of [...CRAVINGS, ...SUBJECTS]) t = t.replace(new RegExp(reader.ask.source, "g"), " ");
  const facetWords = new Set(facets.flatMap((id) => plain(id.replace(/^\w+:/, "")).split(/[^a-z]+/)));
  return [...new Set(plain(t).split(/[^a-z0-9]+/))]
    .filter((w) => w.length > 2 && !/^\d+$/.test(w) && !READ.has(w) && !townWords.has(w) && ![...facetWords].some((f) => f.length > 2 && (w.startsWith(f) || f.startsWith(w))));
}

const MAX_TERMS = 4;
const escapeRx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// A word this broad is a kind of outing, not something a place must carry.
const TOO_BROAD = /^(?:food|restaurants?|places?|spots?|things?|fun|activit(?:y|ies)|attractions?|entertainment|dinner|lunch|cheap|affordable|nearby|open|good|best|local|florida|nice|family|kids?|outdoors?|indoors?)$/;

/** The model's `must` list cleaned: short plain words, most specific first. PURE. */
export function cleanTerms(must) {
  return [...new Set((Array.isArray(must) ? must : []).filter((t) => typeof t === "string")
    .map((t) => plain(t).replace(/[^a-z0-9& ]+/g, " ").replace(/\s+/g, " ").trim()))]
    .filter((t) => t.length > 2 && t.length <= 30 && t.split(" ").length <= 3 && !TOO_BROAD.test(t)).slice(0, MAX_TERMS);
}

const termRx = (terms) => new RegExp(`\\b(?:${terms.map((t) => escapeRx(t).replace(/ /g, "[\\s-]")).join("|")})(?:s|es)?\\b`);

/**
 * The rule for what a place must carry, from the model's own reading, or null when it named nothing. PURE.
 * `exact` is the first term, the thing itself; `match` also takes the wider kind, so a feijoada ask can be answered with
 * Brazilian kitchens and said as exactly that. A term the fixed list knows brings that list's own match words.
 */
export function understoodCraving(must) {
  const terms = cleanTerms(must);
  if (!terms.length) return null;
  const known = terms.map((t) => askedCraving(t)).find(Boolean) || null;
  if (known && (terms.length === 1 || askedCraving(terms[0])?.key === known.key) && known.match.test(terms[0])) return known;
  const any = termRx(terms);
  const label = terms[0];
  return {
    key: label.replace(/ /g, "_"), understood: true, terms, wide: known?.noun?.[1] || terms[1] || null,
    exact: termRx([label]),
    match: known ? new RegExp(`${any.source}|${known.match.source}`) : any,
    not: known?.not, primaryOnly: known?.primaryOnly,
    q: known ? known.q : terms.slice(0, 2).join(" "),
    noun: [`${label} spot`, `${label} spots`],
  };
}
