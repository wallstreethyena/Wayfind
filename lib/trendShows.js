// lib/trendShows.js — ticketed shows, concerts and games that may be proven
// trending (owner, 2026-12-31: "is there a way to add more trending things",
// then "Add them"). Server only.
//
// WHAT IS MEASURED: reads of the performer's or team's OWN Wikipedia article,
// this week against last week, by the same rule as a place (lib/trendEvidence.js).
//
// WHOSE ARTICLE: only the one Ticketmaster itself links on that performer, and
// only when the article, the performer and the event all carry the same name. A
// tribute night, a themed party or a parking pass borrows a famous name, so none
// of them may borrow its rise. No link or any doubt means no pick.
//
// WHAT IT COSTS: one free Ticketmaster list of Florida's next days, read again
// after SHOWS_REREAD_MS inside the job that already runs, each request through
// the same spend ledger as the events feed. No new schedule.
import { eventProviderSpendAllow } from "./eventProviderSpend.js";
import { curatedTwinOf, resolveDestination } from "./eventsPipeline.js";
import { inFloridaBounds } from "./floridaVenue.js";
import { siteTodayStr } from "./siteTime.js";
import { pickTicketmasterFeedImages } from "./ticketmasterEventImage.js";
import { SHOW_MAX_AGE_MS } from "./trendEvidence.js";
import { TRENDING_EVENT_WINDOW_DAYS, inTrendingWindow } from "./trendingRails.js";

const HOUR = 3600000, DAY = 24 * HOUR;
export const SHOWS_REREAD_MS = 4 * HOUR;
const PAGE = 200;
const PAGES = 5; // Ticketmaster serves no result past the first 1,000 of a query
const SEGMENTS = new Set(["Music", "Sports", "Arts & Theatre"]);

const plain = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "").replace(/&/g, " and ");
const nameWords = (s) => (plain(s).match(/[a-z0-9]+/g) || []).filter((w) => w !== "the" && w !== "and");
const key = (s) => nameWords(s).join(" ");
/** "Hamilton (musical)" is the article for Hamilton. */
const articleName = (title) => String(title || "").replace(/\s*\([^()]*\)\s*$/, "");
export const isSamePerformer = (article, performer) => key(performer) !== "" && key(articleName(article)) === key(performer);

// Read on the event name with the performer's own name taken out of it.
// key() has already dropped "the" and "and". A real game keeps its theme night.
const BORROWED_RX = /\b(?:tributes?|candlelight|(?:music|songs|sounds|spirit|best|legacy) of|salute|celebrat\w*|honou?ring|inspired|experience|party|night|karaoke|trivia|film|screening)\b/;
const ADD_ON_RX = /\b(?:parking|vip|upgrades?|packages?|lounge|suites?|club|pass(?:es)?|hospitality|add ?on|tailgate|pre ?show|pre ?game|meet greet|not a concert|vouchers?|deposit)\b/;
// Wikipedia's own one line on the article has to call it something that performs or
// plays. "Kansas" the state and "Heart" the organ carry a band's exact name.
const PERFORMS_RX = /\b(?:bands?|singers?|songwriters?|rappers?|musicians?|vocalists?|composers?|conductors?|pianists?|guitarists?|violinists?|cellists?|saxophonists?|trumpeters?|drummers?|bassists?|djs?|disc jockeys?|record producers?|duos?|trios?|quartets?|quintets?|(?:boy|girl|vocal|musical|music|hip hop|rock|pop|dance|theat(?:re|er)|performance|performing) groups?|orchestras?|symphony|choirs?|ensembles?|comedians?|comics?|comedy|entertainers?|performers?|magicians?|illusionists?|ventriloquists?|musicals?|plays?|operas?|ballets?|circus|stage|show|troupe|dance company|teams?|franchise|football club|basketball|hockey|baseball|softball|soccer|volleyball|wrestling|mixed martial arts|motorsports?|racing|monster truck|rodeo)\b/i;

// "(1951–2026)": reads rise when someone dies, and that is not a reason to go.
const DIED_RX = /[–-]\s?(?:19|20)\d\d\)/;
/** Is this resolved article (lib/trendEvidenceRun.js) that act's own? A place on
 * the map is not an act, and a doubt is a no. */
export const isActArticle = (art, performer) => !!art?.article && !Number.isFinite(art.lat) && PERFORMS_RX.test(art.about || "") && !DIED_RX.test(art.about) && isSamePerformer(art.article, performer);

/** The article title out of a Wikipedia address, or null for any other address. */
export function wikiTitleFrom(url) {
  let u;
  try { u = new URL(String(url || "")); } catch { return null; }
  if (!/^en\.(?:m\.)?wikipedia\.org$/i.test(u.hostname) || u.hash || u.search) return null;
  const raw = /^\/wiki\/([^/].*)$/.exec(u.pathname)?.[1];
  if (!raw) return null;
  let title;
  try { title = decodeURIComponent(raw).replace(/_/g, " ").trim(); } catch { return null; }
  return title && title.length <= 200 && !/[|#<>[\]{}\n]/.test(title) && !/^[a-z]+:\S/i.test(title) ? title : null;
}

/** [{ name, article }] the event is really about. */
export function performersOf(raw) {
  const event = ` ${key(raw?.name)} `, isGame = raw?.classifications?.[0]?.segment?.name === "Sports";
  const out = [];
  for (const a of (raw?._embedded?.attractions || []).slice(0, 2)) {
    const article = wikiTitleFrom(a?.externalLinks?.wiki?.[0]?.url);
    if (!article || !isSamePerformer(article, a.name)) continue;
    const name = key(a.name);
    const rest = event.replace(` ${name} `, " ");
    if (rest === event || ADD_ON_RX.test(rest) || (!isGame && BORROWED_RX.test(rest))) continue;
    out.push({ name: String(a.name).trim(), article });
  }
  return out;
}

/** One Ticketmaster event as a feed card row, or null when any part is unsure. */
export function showFromTicketmaster(raw, { nowMs }) {
  const start = raw?.dates?.start || {}, venue = raw?._embedded?.venues?.[0], cls = raw?.classifications?.[0];
  if (!raw?.id || raw.test === true || !venue || !SEGMENTS.has(cls?.segment?.name)) return null;
  if (raw.dates?.status?.code !== "onsale") return null;
  if (start.dateTBA || start.dateTBD || start.timeTBA || start.noSpecificTime || !start.localDate || !start.localTime) return null;
  const startsAt = Date.parse(start.dateTime || "");
  if (!Number.isFinite(startsAt) || startsAt <= nowMs) return null;
  const lat = Number(venue.location?.latitude), lng = Number(venue.location?.longitude);
  if (venue.state?.stateCode !== "FL" || !venue.location || !inFloridaBounds(lat, lng)) return null;
  const performers = performersOf(raw);
  if (!performers.length) return null;
  const { image, thumb } = pickTicketmasterFeedImages(raw.images);
  if (!image || !/^https:\/\//.test(String(raw.url || ""))) return null;
  const row = {
    id: "tm_" + raw.id, name: String(raw.name).trim(), date: start.localDate, time: start.localTime,
    venue: venue.name || "", city: venue.city?.name || "", state: "FL", lat, lng,
    segment: cls.segment.name, genre: cls.genre?.name || "", subGenre: cls.subGenre?.name || "",
    image, thumb, price: null, url: raw.url, ticketed: true, source: "Ticketmaster",
    status: "scheduled", hasPhoto: true, startsAt: new Date(startsAt).toISOString(),
  };
  const to = resolveDestination(row);
  return to ? { ...row, dest: to.dest, destKind: to.destKind, slug: to.slug, citySlug: to.citySlug, performers } : null;
}

const isoZ = (ms) => new Date(ms).toISOString().slice(0, 19) + "Z";

/** Florida's ticketed shows in the trending window. Throws when any page is
 * missing: half a list would drop real shows without a word. */
export async function fetchFloridaShows({ nowMs, fetchImpl = fetch, allow = () => eventProviderSpendAllow("ticketmaster"), apiKey = process.env.TICKETMASTER_API_KEY, budgetMs = 14000 }) {
  if (!apiKey) throw new Error("no ticketmaster key");
  const events = new Map();
  let seen = 0;
  const until = Date.now() + budgetMs;
  const half = Math.ceil((TRENDING_EVENT_WINDOW_DAYS + 1) / 2) * DAY;
  for (const from of [nowMs, nowMs + half]) {
    for (let page = 0; page < PAGES; page++) {
      if (Date.now() >= until) throw new Error("ticketmaster slow");
      if (!(await allow())) throw new Error("ticketmaster budget");
      const q = new URLSearchParams({ apikey: apiKey, countryCode: "US", stateCode: "FL", sort: "date,asc", size: String(PAGE), page: String(page), startDateTime: isoZ(from), endDateTime: isoZ(from + half) });
      let r;
      // The address holds the key, so a network error is never passed on as is.
      try { r = await fetchImpl(`https://app.ticketmaster.com/discovery/v2/events.json?${q}`, { cache: "no-store", signal: AbortSignal.timeout(6000) }); } catch { throw new Error("ticketmaster unreachable"); }
      if (!r.ok) throw new Error("ticketmaster " + r.status);
      const data = await r.json();
      const rows = data?._embedded?.events || [];
      seen += rows.length;
      for (const raw of rows) { const show = showFromTicketmaster(raw, { nowMs }); if (show) events.set(show.id, show); }
      if (!rows.length || page + 1 >= Number(data?.page?.totalPages || 0)) break;
    }
  }
  return { v: 1, at: nowMs, seen, events: [...events.values()] };
}

/** The stored list, read again once it is SHOWS_REREAD_MS old. A failed read
 * keeps the old list while it is young enough to be shown, and says it failed. */
export async function currentShows(prev, { nowMs, read = fetchFloridaShows, ...opts }) {
  const usable = prev?.v === 1 && Array.isArray(prev.events) && prev.at <= nowMs && nowMs - prev.at < SHOW_MAX_AGE_MS;
  if (usable && nowMs - prev.at < SHOWS_REREAD_MS) return { list: prev, error: null };
  try { return { list: await read({ nowMs, ...opts }), error: null }; } catch (e) {
    return { list: usable ? prev : null, error: String(e?.message || e).slice(0, 80) };
  }
}

/** Shows still ahead and inside the window, soonest first. */
export function showsAhead(list, now) {
  const today = siteTodayStr(now);
  return (list?.events || []).filter((e) => Date.parse(e.startsAt) > now.getTime() && inTrendingWindow(e, today))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/**
 * Trending items for shows whose performer rose. A touring musical plays eight
 * times a week and a team plays at home twice, so each act gets its next date at
 * each venue and no more. When Wayfind has its own checked page for the show,
 * that page is the item.
 * @param signalOf (performer) => signal | null
 */
export function showItems(list, { now, signalOf, curated = [], taken = new Set() }) {
  const items = [], acts = new Set();
  for (const show of showsAhead(list, now)) {
    const rising = show.performers.map((p) => ({ p, signal: signalOf(p) })).filter((x) => x.signal)
      .sort((a, b) => (b.signal.growthPct || 0) - (a.signal.growthPct || 0))[0];
    if (!rising) continue;
    const act = rising.p.article + "|" + key(show.venue);
    if (acts.has(act)) continue;
    acts.add(act);
    const signal = { ...rising.signal, about: rising.p.name };
    const own = curatedTwinOf(curated, show);
    if (own) {
      if (!taken.has(own.curatedSlug)) { taken.add(own.curatedSlug); items.push({ kind: "event", id: own.curatedSlug, signal, event: own }); }
      continue;
    }
    const { performers: _p, ...event } = show;
    items.push({ kind: "event", id: show.id, signal, event: { ...event, checkedAt: new Date(list.at).toISOString() } });
  }
  return items;
}
