// lib/trendWikiNames.js — which more attractions have their own Wikipedia
// article (owner, 2026-12-31: more beaches, parks and museums). Server only.
//
// The popularity job searches Wikipedia one place at a time and only for places
// with 400 reviews, so many beaches, springs and small museums never got a link.
// Here a place's exact name is asked for as an article title, fifty at a time.
// A link counts only when the article that answers still carries the place's name
// (a name that forwards to a town's article does not) and, in wikiPlaces(), when
// it stands where the place stands. Nothing is searched for and nothing guessed.
//
// Each run reads one page of places and stops for a week once it has seen all.
// The result lives in the job's own stored document; no table is written.
import { WIKI_ATTRACTION_TYPES } from "./popularity.js";

export const NAMES_PER_RUN = 500;
const DAY = 86400000;
const REST_MS = 7 * DAY;
const TRIES = 6; // a page Wikipedia keeps refusing may not hold up all the places after it
const NOT_AN_OUTING = new Set(["library", "university"]);
/** The popularity list, plus the outdoor and landmark types it leaves out. */
export const TREND_WIKI_TYPES = Object.freeze([...WIKI_ATTRACTION_TYPES.filter((t) => !NOT_AN_OUTING.has(t)),
  "park", "garden", "cultural_landmark", "planetarium", "hiking_area", "fishing_pier", "roller_coaster",
  "concert_hall", "opera_house", "amphitheatre", "scenic_spot", "plaza", "sculpture"]);

const words = (s) => (String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’.]/g, "").replace(/&/g, " and ").match(/[a-z0-9]+/g) || []).filter((w) => w !== "the");
/** The article is about this place and not the town it is in. */
export function isPlaceArticle(title, name) {
  if (/, Florida$/.test(title) && !/, Florida$/i.test(name)) return false;
  const bare = words(title.replace(/\s*\([^()]*\)\s*$/, "").replace(/, Florida$/, "")), own = words(name);
  if (own.length < 2 || !bare.length) return false;
  // Same words, or the article spells out one more ("Bok Tower Gardens National Historic Landmark" does not).
  const a = new Set(bare), b = new Set(own);
  const shared = [...a].filter((w) => b.has(w)).length;
  return shared === Math.min(a.size, b.size) && Math.min(a.size, b.size) >= 2 && Math.abs(a.size - b.size) <= 1;
}
// Wikipedia's one line on an article about the town or the whole island.
const TOWN_RX = /^(?:city|town|village|census|unincorporated|human settlement|neighbou?rhood|community|suburb|county (?:in|seat)|barrier island|island)\b/i;
// It has to be somewhere to go, not a band or a series from that city.
const SOMEWHERE_RX = /\b(?:museum|zoo|aquarium|parks?|gardens?|beach|preserve|refuge|fort|fortress|lighthouse|theat(?:er|re)|center|centre|hall|arena|stadium|gallery|house|mansion|estate|site|attraction|springs?|trail|pier|monument|landmark|historic|building|plaza|venue|amphitheat(?:er|re)|planetarium|coaster)\b/i;
/** Can this article be placed at all: a map point, or a line that says Florida? */
export const placedArticle = (art) => Number.isFinite(art?.lat) || /\bFlorida\b/.test(art?.about || "");
/**
 * Many good articles carry no map point (Jacksonville Zoo and Gardens, the Cummer
 * Museum). Such an article is this place only when it has exactly its name and
 * Wikipedia's own line on it puts it in the same Florida city.
 */
export function isNamedHere(art, row) {
  if (Number.isFinite(art?.lat) || !/\bFlorida\b/.test(art?.about || "") || TOWN_RX.test(art.about) || !SOMEWHERE_RX.test(art.about) || /\b(?:former|demolished|defunct|company)\b/i.test(art.about)) return false;
  const line = words(art.about).join(" ");
  const cities = [row?.locality, row?.postal_city].map((c) => words(String(c || "").split(",")[0]).join(" ")).filter(Boolean);
  return words(art.article).join(" ") === words(row?.name).join(" ") && cities.some((c) => ` ${line} `.includes(` in ${c} florida `));
}
/** What to ask for. A title cannot hold these characters, so such a name has none. */
export function titlesFor(name) {
  const n = String(name || "").replace(/\s+/g, " ").trim();
  if (words(n).length < 2 || n.length > 120 || /[|#<>[\]{}]/.test(n)) return [];
  const bare = n.replace(/^the\s+/i, "");
  return bare === n ? [n] : [n, bare];
}

/**
 * One page more of places looked up.
 * @param prev  { cursor, doneAt, links: [{ place_id, external_id }] } or null
 * @param readPage (afterId, limit) => rows, ordered by place_id
 * @param lookup (titles) => Map(asked title -> { title, lat, about })
 */
export async function growWikiNames(prev, { nowMs, readPage, lookup, known = new Set(), perRun = NAMES_PER_RUN }) {
  const state = { cursor: prev?.cursor || "", doneAt: prev?.doneAt || 0, links: Array.isArray(prev?.links) ? prev.links : [], tries: prev?.tries || 0 };
  if (!state.cursor && state.doneAt && nowMs - state.doneAt < REST_MS) return { state, looked: 0, error: "" };
  const rows = await readPage(state.cursor, perRun);
  const ask = rows.filter((r) => !known.has(r.place_id)).map((r) => ({ r, titles: titlesFor(r.name) })).filter((x) => x.titles.length);
  let found = new Map(), error = "";
  if (ask.length) try { found = await lookup([...new Set(ask.flatMap((x) => x.titles))]); } catch (e) {
    error = String(e?.message || e).slice(0, 60);
    if (state.tries + 1 < TRIES) return { state: { ...state, tries: state.tries + 1 }, looked: 0, error };
  }
  const seen = new Set(rows.map((r) => r.place_id));
  const links = state.links.filter((l) => (error || !seen.has(l.place_id)) && !known.has(l.place_id));
  for (const { r, titles } of ask) {
    const article = titles.map((t) => found.get(t)).find((a) => a && placedArticle(a) && !TOWN_RX.test(a.about || "") && isPlaceArticle(a.title, r.name));
    if (article) links.push({ place_id: r.place_id, external_id: article.title });
  }
  const last = rows.length < perRun;
  return { state: { cursor: last ? "" : rows.at(-1).place_id, doneAt: last ? nowMs : state.doneAt, links, tries: 0 }, looked: ask.length, error };
}
