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
export const SHOWS_REREAD_MS = 2 * HOUR;
const PAGE = 200;
const WINDOWS = 4; // the days ahead, read in even parts
const PAGES = 5; // Ticketmaster serves no result past the first 1,000 of a query
const SEGMENTS = new Set(["Music", "Sports", "Arts & Theatre"]);

const plain = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "").replace(/&/g, " and ");
const nameWords = (s) => (plain(s).match(/[a-z0-9]+/g) || []).filter((w) => w !== "the" && w !== "and");
const key = (s) => nameWords(s).join(" ");
/** "Hamilton (musical)" is the article for Hamilton. */
const articleName = (title) => String(title || "").replace(/\s*\([^()]*\)\s*$/, "");
export const isSamePerformer = (article, performer) => key(performer) !== "" && key(articleName(article)) === key(performer);

// WHOSE NIGHT IT IS. The listing has to be billed as the act itself: its name, then
// nothing, a separator, or who joins it. "Rumours of Fleetwood Mac" and "Fleetwood
// Mac Mania" are not. A game is the team's name beside the "vs".
const BILLED_LEAD = "^[^a-z0-9]*(?:(?:an )?evening with |the |20\\d\\d )*";
const BILLED_TAIL_RX = /^(?:[^a-z0-9]*$|\s*[:\-–—|,(/•+]|\s+(?:with|w|featuring|feat|ft|and|plus|live|in concert|on tour|tour|world tour|20\d\d)(?![a-z0-9]))/;
// Even so billed, these words say the real one is not on stage, or that it is not a seat.
const BORROWED_RX = /\b(?:tributes?|covers?|(?:music|songs|sounds|spirit|best|legacy|story) of|salute|celebrat\w*|honou?ring|homage|hologram|inspired|(?:performed|played|live) by|tributo|homenaje|memoriam|burlesque|immersive|exhibit\w*|dueling|impersonat\w*|look ?alikes?|sing ?a?longs?|candle ?light|orchestras?|orchestral|symphon\w*|quartet|djs?|disco|bingo|class|reimagined|unofficial|experience|mania|party|night|rave|drag|brunch|laser|karaoke|trivia|films?|movies?|screening|nite|pit)\b/;
const ADD_ON_RX = /\b(?:parking|vip|upgrades?|packages?|lounge|suites?|club|pass(?:es)?|hospitality|add ?on|tailgate|pre ?show|pre ?game|meet greet|watch|viewing|fan ?fest|open practice|scrimmage|alumni|legends|jr|junior|charity|learn to|arena tour|5k|10k|run|bus|shuttles?|transportation|gift|season|memberships?|clinic|raffle|not a concert|vouchers?|deposit|premium seat\w*|early entry|locker|camping|garage)\b/;
const actRx = (name) => nameWords(name).join("[^a-z0-9]+(?:(?:the|and)[^a-z0-9]+)*");
function billedAs(eventName, performer, { sports, opponents }) {
  const text = plain(eventName), act = actRx(performer);
  const rest = ` ${key(eventName)} `.replace(` ${key(performer)} `, " ");
  if (!act || ADD_ON_RX.test(rest)) return false;
  const versus = opponents ? "(?:vs?|versus|at|@)" : "(?:vs?|versus)";
  // One whole side of the "vs", with nothing more to the team's name.
  if (sports && new RegExp(`(?:^|[^a-z0-9])${act}[^a-z0-9]+${versus}[^a-z0-9]|[^a-z0-9]${versus}[^a-z0-9]+(?:the )?${act}(?:[^a-z0-9]*$|\\s*[:\\-–—|,(/•])`).test(text)) return true;
  const lead = new RegExp(`${BILLED_LEAD}${act}(?![a-z0-9])`).exec(text);
  return !!lead && BILLED_TAIL_RX.test(text.slice(lead[0].length)) && !BORROWED_RX.test(rest);
}

// Wikipedia's own one line on the article has to call it something that performs or
// plays. "Kansas" the state and "Heart" the organ carry a band's exact name.
const PERFORMS_RX = /\b(?:bands?|singers?|songwriters?|rappers?|musicians?|vocalists?|composers?|conductors?|pianists?|guitarists?|violinists?|cellists?|saxophonists?|trumpeters?|drummers?|bassists?|djs?|disc jockeys?|record producers?|duos?|trios?|quartets?|quintets?|(?:boy|girl|vocal|musical|music|hip hop|rock|pop|dance|theat(?:re|er)|performance|performing) groups?|orchestras?|symphony|choirs?|ensembles?|comedians?|comedy|entertainers?|performers?|magicians?|illusionists?|ventriloquists?|musical|play|operas?|ballets?|circus|(?:stage|live|ice|ice rink|variety) show|troupe|dance company|teams?|football club|basketball|hockey|baseball|softball|soccer|volleyball|wrestling|mixed martial arts|motorsports?|racing|monster truck|rodeo)\b/i;
// "1978 musical film" and "Hero in Greek mythology" use those words too. What a stage
// show is based on is not what it is, and a comedian may well be a film actor.
const NOT_LIVE_RX = /\b(?:films?|movies?|television|tv|video games?|media franchise|novels?|books?|albums?|songs?|episode|soundtrack|mythology)\b/i;
const NEVER_LIVE_RX = /\b(?:fictional|(?:web|reality|television|tv|drama|animated) series|instruments?|mythology)\b/i;
const PERSON_OR_TEAM_RX = /\b(?:singers?|songwriters?|rappers?|musicians?|comedians?|bands?|duo|performers?|entertainers?|magicians?|ventriloquists?|teams?|motorsports?)\b/i;
const describesAct = (about) => {
  const line = String(about || "").split(/\s(?:based|by|from|inspired|adapted|about)\s/i)[0];
  return PERFORMS_RX.test(line) && !NEVER_LIVE_RX.test(line) && (!NOT_LIVE_RX.test(line) || PERSON_OR_TEAM_RX.test(line));
};
// Reads rise when someone dies, and that is not a reason to go. "(1951–2026)",
// "(1951 – December 2026)", "(died 2026)", and composers long gone.
const DIED_RX = /\b(?:died|killed|deceased|defunct|former|late|d\.\s*\d{4})(?![a-z])|†|\d{4}\s*(?:[‐‑‒–—―−-]|to|until)\s*(?:\d{1,2}\s+)?(?:[a-z]+\.?\s+)?(?:\d{1,2},?\s+)?\d{4}/i;
/** Is this resolved article (lib/trendEvidenceRun.js) that act's own? A place on
 * the map is not an act, and a doubt is a no. */
export const isActArticle = (art, performer) => !!art?.article && !Number.isFinite(art.lat) && describesAct(art.about) && !DIED_RX.test(art.about) && isSamePerformer(art.article, performer);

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
  const acts = raw?._embedded?.attractions || [];
  const how = { sports: raw?.classifications?.[0]?.segment?.name === "Sports", opponents: acts.length >= 2 };
  return acts.slice(0, 2).map((a) => ({ name: String(a?.name || "").trim(), article: wikiTitleFrom(a?.externalLinks?.wiki?.[0]?.url) }))
    .filter(({ name, article }) => article && isSamePerformer(article, name) && billedAs(raw.name, name, how));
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
  const events = new Map(), until = Date.now() + budgetMs;
  const span = Math.ceil(((TRENDING_EVENT_WINDOW_DAYS + 1) * DAY) / WINDOWS);
  let seen = 0;
  const readWindow = async (from) => {
    for (let page = 0; ; page++) {
      if (Date.now() >= until) throw new Error("ticketmaster slow");
      if (!(await allow())) throw new Error("ticketmaster budget");
      const q = new URLSearchParams({ apikey: apiKey, countryCode: "US", stateCode: "FL", sort: "date,asc", size: String(PAGE), page: String(page), startDateTime: isoZ(from), endDateTime: isoZ(from + span) });
      let r;
      // The address holds the key, so a network error is never passed on as is.
      try { r = await fetchImpl(`https://app.ticketmaster.com/discovery/v2/events.json?${q}`, { cache: "no-store", signal: AbortSignal.timeout(6000) }); } catch { throw new Error("ticketmaster unreachable"); }
      if (!r.ok) throw new Error("ticketmaster " + r.status);
      const data = await r.json(), total = Number(data?.page?.totalPages || 0);
      if (total > PAGES) throw new Error("ticketmaster list too long");
      const rows = data?._embedded?.events || [];
      seen += rows.length;
      for (const raw of rows) { const show = showFromTicketmaster(raw, { nowMs }); if (show) events.set(show.id, show); }
      if (page + 1 >= total) return;
      if (!rows.length) throw new Error("ticketmaster page missing");
    }
  };
  // Two at a time: Ticketmaster allows five requests a second.
  for (let i = 0; i < WINDOWS; i += 2) await Promise.all([i, i + 1].map((n) => readWindow(nowMs + n * span)));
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

/** Wayfind's own event this date belongs to. A run is stored once with its first
 * and last day, so each of its nights is that event. */
const ownPageFor = (curated, show) => curated.find((c) => curatedTwinOf([c.date <= show.date && (c.endDate || c.date) >= show.date ? { ...c, date: show.date } : c], show)) || null;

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
    const own = ownPageFor(curated, show);
    if (own) {
      if (!taken.has(own.curatedSlug)) { taken.add(own.curatedSlug); items.push({ kind: "event", id: own.curatedSlug, signal, event: own }); }
      continue;
    }
    const { performers: _p, ...event } = show;
    items.push({ kind: "event", id: show.id, signal, event: { ...event, checkedAt: new Date(list.at).toISOString() } });
  }
  return items;
}
