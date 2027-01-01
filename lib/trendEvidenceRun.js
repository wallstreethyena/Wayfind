// lib/trendEvidenceRun.js — measure what is rising, store it with its date,
// and check what visitors are being shown. Server only.
//
// Runs twice an hour from /api/cron/trend-evidence:
//   1. CHECK the document visitors are being served against event and place
//      rows read fresh from the database, in every Florida area.
//   2. MEASURE this week against last week (lib/trendEvidence.js has the rules).
//   3. STORE one dated document. It expires by itself, so if this job dies the
//      panel stops calling anything trending instead of repeating old claims.
//
// Every read is free: our own visit log, Wikipedia's public page view counts,
// Google's public trending searches feed for Florida, the theme parks' public
// calendar (lib/parkCalendar.js) and Ticketmaster's event list (lib/trendShows.js).
import { EVENT_COLUMNS, currentEventRows, currentEventsWhere, curatedToFeedEvent, eventStillOn, fetchCuratedEvents } from "./curatedEvents.js";
import { withHolidayCover } from "./curatedEventsFeed.js";
import { rpc } from "./commandCenter/supabaseAdmin.js";
import { resolveDestination } from "./eventsPipeline.js";
import { hoursPatchFromInventoryRow, inventoryHoursEnv } from "./trendingHoursServe.js";
import { inFloridaBounds } from "./floridaVenue.js";
import { governedScoreOf } from "./lawfulOrder.js";
import { isOperational } from "./businessStatus.js";
import { shapeNearbyRow } from "./nearbyPool.js";
import { byWayfindScore } from "./railRank.js";
import { railDistanceMi } from "./railCoverage.js";
import { siteTodayStr, utcCalendarDateKey } from "./siteTime.js";
import { inTrendingWindow } from "./trendingRails.js";
import { needsParkCheck, readParks } from "./parkCalendar.js";
import { WIKI_ATTRACTION_TYPES } from "./popularity.js";
import { floridaPulseOverlayLiveRow } from "./floridaPulseOverlay.js";
import { eventPastMoments } from "./pastMoments.js";
import { sameEventDates } from "./trendProofClient.js";
import { isActArticle, showItems, showsAhead } from "./trendShows.js";
import { TREND_WIKI_TYPES, growWikiNames, isNamedHere, placedArticle } from "./trendWikiNames.js";
import {
  SHOW_RISE, TREND_RADIUS_MI, googleSignal, proofLine, isTicketedShow, provenForMs, safeEventHook, trendingProblems, visitCounts, visitSignal, wikiSignal, wikiWeeks,
} from "./trendEvidence.js";

const DAY = 86400000;
const UA = "WayfindBot/1.0 (https://gowayfind.com)";
export const TREND_DOC_TTL_MS = 6 * 3600000;
export const TREND_WIKI_TTL_MS = 7 * DAY;
const WIKI_REREAD_MS = 14 * 3600000; // the counts are published once a day
const WIKI_PER_RUN = 400; // the time budget is the real limit
const WIKI_NEAR_MI = 3;
const PLACE_FIELDS = "place_id,name,locality,postal_city,lat,lng,category,secondary_categories,google_types,primary_type,cuisines,signals,photo_ref,status,excluded,editorial";

/** Where the served results are checked every run. */
export const TREND_AUDIT_AREAS = Object.freeze([
  ["Parrish", 27.5859, -82.4254], ["Sarasota", 27.3364, -82.5307], ["Tampa", 27.9506, -82.4572],
  ["St. Petersburg", 27.7676, -82.6403], ["Orlando", 28.5384, -81.3789], ["Miami", 25.7617, -80.1918],
  ["Fort Lauderdale", 26.1224, -80.1373], ["West Palm Beach", 26.7153, -80.0534], ["Jacksonville", 30.3322, -81.6557],
  ["St. Augustine", 29.9012, -81.3124], ["Fort Myers", 26.6406, -81.8723], ["Daytona Beach", 29.2108, -81.0228],
  ["Pensacola", 30.4213, -87.2169], ["Tallahassee", 30.4383, -84.2807], ["Key West", 24.5551, -81.78],
].map(([name, lat, lng]) => Object.freeze({ name, lat, lng })));

async function readRows(env, path, { fetchImpl = fetch, timeoutMs = 9000 } = {}) {
  const r = await fetchImpl(`${env.url}/rest/v1/${path}`, {
    headers: { apikey: env.key, Authorization: "Bearer " + env.key },
    cache: "no-store", signal: AbortSignal.timeout(timeoutMs),
  });
  if (!r.ok) throw new Error(`${path.split("?")[0]} read ${r.status}`);
  const rows = await r.json();
  if (!Array.isArray(rows)) throw new Error(`${path.split("?")[0]} read not a list`);
  return rows;
}
async function readPaged(env, path, opts, max = 20000) {
  const out = [];
  for (let offset = 0; offset < max; offset += 1000) {
    const rows = await readRows(env, `${path}&limit=1000&offset=${offset}`, opts);
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
  throw new Error(`${path.split("?")[0]} read did not finish`);
}
const inList = (ids) => "in.(" + ids.map((id) => encodeURIComponent(`"${String(id).replace(/["\\]/g, "")}"`)).join(",") + ")";

export async function readInventoryPlaces(env, ids, opts = {}) {
  const list = [...new Set((ids || []).filter((id) => /^[A-Za-z0-9_-]{3,200}$/.test(String(id))))];
  const out = [];
  for (let i = 0; i < list.length; i += 80) {
    out.push(...await readRows(env, `wf_inventory?select=${PLACE_FIELDS}&place_id=${inList(list.slice(i, i + 80))}`, opts));
  }
  return out;
}

/** Attractions the name lookup may ask about, a page at a time by id. */
const readTypedPlaces = (env, after, limit, opts) => readRows(env,
  `wf_inventory?select=place_id,name&primary_type=${inList(TREND_WIKI_TYPES)}&excluded=is.false&order=place_id.asc&limit=${limit}`
  + (after ? `&place_id=gt.${encodeURIComponent(after)}` : ""), opts);

// ── items ───────────────────────────────────────────────────────────────────
/** A feed event with the two facts admission needs beyond the feed's own. */
export function eventForTrend(row) {
  const plain = curatedToFeedEvent(row);
  if (!plain) return null;
  // Its card may be drawn from this row alone, so the photo comes with its credit.
  const event = withHolidayCover(plain, row);
  const to = resolveDestination(event);
  return to ? { ...event, dest: to.dest, destKind: to.destKind, slug: to.slug, citySlug: to.citySlug, hasPhoto: !!(event.thumb || event.image) } : null;
}
/** An inventory row as the shared place card row, or null when it is not a
 * real outing (lib/placeFilter.js decides the category, as everywhere else). */
export function placeForTrend(row, origin) {
  const shaped = shapeNearbyRow(row, origin || { lat: Number(row?.lat), lng: Number(row?.lng) }, "attractions", {});
  if (!shaped) return null;
  const hours = hoursPatchFromInventoryRow(row) || {};
  const place = { ...shaped, oh: hours.oh || null, utcOffset: hours.utcOffset ?? null };
  place.governed_score = governedScoreOf(place, null);
  place.hasPhoto = !!(row.photo_ref || (place.photos && place.photos.length));
  return place;
}

// ── wikipedia ───────────────────────────────────────────────────────────────
async function wikiJson(url, fetchImpl) {
  const r = await fetchImpl(url, { headers: { "User-Agent": UA, Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(6000) });
  if (r.status === 404) return null;
  if (!r.ok) { const e = new Error("wikipedia " + r.status); e.stop = r.status === 429 || r.status === 503; throw e; }
  return r.json();
}
// Wikimedia counts a day in UTC, so its date range is asked for in UTC too.
const ymd = (ms) => utcCalendarDateKey(ms).replace(/-/g, "");

/** What Wikipedia calls each title now: Map(asked -> { title, lat, lng }). A title
 * with no article, or one that only lists namesakes, is left out. */
async function resolveTitles(titles, { fetchImpl, deadline = Infinity, stat }) {
  const out = new Map(), asked = new Set();
  for (let i = 0; i < titles.length && Date.now() < deadline && !stat.stopped; i += 50) {
    const batch = titles.slice(i, i + 50);
    try {
      const data = await wikiJson("https://en.wikipedia.org/w/api.php?" + new URLSearchParams({
        action: "query", format: "json", formatversion: "2", prop: "coordinates|description|pageprops", ppprop: "disambiguation", colimit: "max", redirects: "1", maxlag: "5", titles: batch.join("|"),
      }), fetchImpl);
      // A part answer would read as "no map point", and be kept.
      if (!data || data.error || data.continue) throw new Error("wikipedia coordinates");
      const from = new Map();
      for (const r of [...(data.query?.normalized || []), ...(data.query?.redirects || [])]) from.set(r.to, [...(from.get(r.to) || []), r.from]);
      const names = (title) => { const seen = new Set([title]); for (const t of seen) for (const f of from.get(t) || []) seen.add(f); return seen; };
      for (const t of batch) asked.add(t);
      for (const page of data.query?.pages || []) {
        if (page.missing || page.invalid || page.pageprops?.disambiguation !== undefined) continue;
        const c = page.coordinates?.find((x) => x.primary !== false) || page.coordinates?.[0];
        for (const title of names(page.title)) out.set(title, { title: page.title, lat: c ? c.lat : null, lng: c ? c.lon : null, about: page.description || "" });
      }
    } catch (e) { stat.failed++; if (e.stop) stat.stopped = e.message; }
  }
  return { found: out, asked };
}

/** Refresh the stalest articles. Keeps what it already knows on any failure.
 * @param recheckMs how old Wikipedia's own line on an article may get
 * @param wants which resolved articles are worth counting: a place has to be
 *   on the map or in a named city, a performer needs an article that still carries its name */
export async function refreshWiki(prev, titles, { nowMs, fetchImpl = fetch, deadline = Infinity, perRun = WIKI_PER_RUN, wants = placedArticle, recheckMs = Infinity } = {}) {
  const articles = {};
  for (const t of titles) articles[t] = { ...(prev?.articles?.[t] || {}) };
  const stat = { read: 0, failed: 0, stopped: null, pending: 0 };
  const { found, asked } = await resolveTitles(titles.filter((t) => !articles[t].pointAt || articles[t].about === undefined || nowMs - articles[t].pointAt >= recheckMs), { fetchImpl, deadline, stat });
  for (const t of asked) { const hit = found.get(t); Object.assign(articles[t], { pointAt: nowMs, lat: hit?.lat ?? null, lng: hit?.lng ?? null, article: hit?.title ?? null, about: hit?.about || "" }); }
  // Counts without their last three days were stored before lib/trendEvidence.js asked for them.
  const dated = (a) => !a.weeks || a.weeks.late !== undefined;
  const due = titles.filter((t) => wants(articles[t], t) && !(dated(articles[t]) && nowMs - (articles[t].readAt || 0) < WIKI_REREAD_MS))
    .sort((a, b) => (articles[a].readAt || 0) - (articles[b].readAt || 0)).slice(0, perRun);
  const range = `${ymd(nowMs - 17 * DAY)}/${ymd(nowMs - DAY)}`;
  let next = 0;
  // Two at a time: Wikimedia asks automated readers to stay under three.
  await Promise.all([0, 1].map(async () => {
    while (next < due.length && Date.now() < deadline && !stat.stopped) {
      const title = due[next++];
      const name = articles[title].article || title;
      try {
        const data = await wikiJson(`https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${encodeURIComponent(name.replace(/ /g, "_"))}/daily/${range}`, fetchImpl);
        articles[title].weeks = wikiWeeks(data?.items);
        articles[title].readAt = nowMs;
        stat.read++;
      } catch (e) { stat.failed++; if (e.stop) stat.stopped = e.message; }
    }
  }));
  // Never yet looked at. What was not measured is not "not rising".
  stat.pending = titles.filter((t) => !articles[t].pointAt || (wants(articles[t], t) && !articles[t].readAt)).length;
  return { doc: { v: 1, at: nowMs, articles }, stat };
}

/** The one place an article is about: a real attraction standing where the
 * article says it stands. Names alone put a Sarasota park on a Miami article. */
export function wikiPlaces(links, rows, articles) {
  const byId = new Map(rows.map((r) => [r.place_id, r]));
  const best = new Map();
  for (const link of links) {
    const row = byId.get(link.place_id), art = articles?.[link.external_id];
    if (!row || !art) continue;
    const near = Number.isFinite(art.lat) && Number.isFinite(art.lng) && railDistanceMi(art.lat, art.lng, Number(row.lat), Number(row.lng)) <= WIKI_NEAR_MI;
    if (!near && !isNamedHere(art, row)) continue;
    const reviews = Number(row.signals?.reviews) || 0;
    const key = art.article || link.external_id;
    if (!best.has(key) || reviews > best.get(key).reviews) best.set(key, { row, art, reviews });
  }
  return [...best.values()];
}

// ── the run ─────────────────────────────────────────────────────────────────
const liveEvents = async (today, deps) => {
  const rows = await (deps.fetchEvents || fetchCuratedEvents)({ fresh: true, upcomingFrom: today, signal: AbortSignal.timeout(12000) });
  return rows.filter(eventStillOn).map(eventForTrend).filter((e) => e && inFloridaBounds(e.lat, e.lng));
};

/** Names and lines on live runs that still sell a moment that has passed. */
export function overTextIssues(events, today) {
  const out = [];
  for (const e of events) {
    if (String(e.date) > today) continue;
    const past = eventPastMoments(e, today);
    if (past.name.length) out.push({ slug: e.curatedSlug, name: e.name, where: "name", phrases: past.name.map((p) => p.phrase) });
    else if (past.hook.length) out.push({ slug: e.curatedSlug, name: e.name, where: "line", phrases: past.hook.map((p) => p.phrase) });
  }
  return out;
}

export async function measureTrends({ env, now = new Date(), prevWiki = null, events, deadline = Infinity, deps = {} }) {
  const nowMs = now.getTime(), today = siteTodayStr(now);
  const fetchImpl = deps.fetchImpl || fetch, opts = { fetchImpl };
  const sources = {};
  const attempt = async (name, fn) => { try { sources[name] = { ok: true, ...(await fn()) }; } catch (e) { sources[name] = { ok: false, error: String(e?.message || e).slice(0, 80) }; } };

  let searches = [];
  await attempt("google_trends", async () => {
    // The feed reader stays behind the server boundary, so the job hands it in.
    if (!deps.google) throw new Error("no search feed reader");
    const r = await deps.google({ fetchImpl, geo: "US-FL" });
    if (!r.ok) throw new Error(r.error || "google trends");
    searches = r.items;
    return { read: searches.length };
  });

  const soon = events.filter((e) => inTrendingWindow(e, today));
  const signals = new Map(); // event slug -> signal
  await attempt("visits", async () => {
    const since = new Date(nowMs - 14 * DAY).toISOString();
    const [rows, excluded] = await Promise.all([
      readPaged(env, "events?select=device_id,created_at,path:meta->>path,ref_domain:meta->>ref_domain&action=eq.page_view&meta->>source=eq.first_party_visit"
        + `&meta->>path=like.${encodeURIComponent("/florida-events/*")}&meta->>ref_domain=not.is.null&created_at=gte.${encodeURIComponent(since)}&order=created_at.asc,id.asc`, opts),
      (deps.rpc || rpc)("wf_cc_excluded_devices", {}, { sb: env, fetchImpl }),
    ]);
    const skip = new Set((Array.isArray(excluded) ? excluded : []).map((d) => (typeof d === "string" ? d : d?.wf_cc_excluded_devices)).filter(Boolean));
    const counts = visitCounts(rows, { nowMs, excluded: skip });
    const slugs = soon.map((e) => e.curatedSlug).filter((s) => counts.has(s));
    const born = new Map();
    for (let i = 0; i < slugs.length; i += 80) {
      for (const r of await readRows(env, `wf_events?select=slug,created_at&slug=${inList(slugs.slice(i, i + 80))}`, opts)) born.set(r.slug, r.created_at);
    }
    for (const slug of slugs) {
      const s = visitSignal(counts.get(slug), { nowMs, pageCreatedAt: born.get(slug) });
      if (s) signals.set(slug, s);
    }
    return { read: rows.length, rising: signals.size };
  });

  // Ticketed shows and games: the list itself, asked for by the job (lib/trendShows.js).
  let shows = null;
  if (deps.shows) await attempt("shows", async () => {
    const { list, error } = await deps.shows();
    shows = list;
    if (error || !list) throw new Error(error || "no list");
    return { read: showsAhead(list, now).length, listed: list.seen ?? null };
  });

  const items = [];
  for (const event of soon) {
    const signal = googleSignal(event.name, searches, { nowMs }) || signals.get(event.curatedSlug);
    if (signal) items.push({ kind: "event", id: event.curatedSlug, signal, event });
  }

  let wiki = prevWiki;

  // The acts in those shows, by the article Ticketmaster links on each. Read before
  // the places: a handful of acts, and a "slow down" part way through the places
  // would otherwise leave them unread run after run.
  if (shows) await attempt("performers", async () => {
    const acts = new Map(showsAhead(shows, now).flatMap((e) => e.performers).map((p) => [p.article, p.name]));
    const { doc, stat } = await refreshWiki(wiki?.performers, [...acts.keys()], { nowMs, fetchImpl, deadline, perRun: deps.wikiPerRun,
      recheckMs: 12 * 3600000, wants: (art, title) => isActArticle(art, acts.get(title)) });
    wiki = { v: 1, at: nowMs, articles: {}, ...wiki, performers: doc };
    const signalOf = ({ name, article }) => {
      const art = doc.articles[article];
      if (!isActArticle(art, name)) return null;
      const read = wikiSignal(art.weeks, { nowMs, rule: SHOW_RISE });
      // Never Google's list here: a name is also searched when its owner has died,
      // cancelled or been arrested, hours before anything else says so.
      return read && art.readAt ? { ...read, observedAt: new Date(art.readAt).toISOString() } : null;
    };
    const found = showItems(shows, { now, signalOf, curated: soon, taken: new Set(items.map((i) => i.id)) });
    items.push(...found);
    if (acts.size && stat.stopped && !Object.values(doc.articles).some((a) => a.weeks)) throw new Error(stat.stopped);
    return { read: stat.read, failed: stat.failed, acts: acts.size, rising: found.length, ...(stat.pending ? { partial: true } : {}) };
  });

  await attempt("wikipedia", async () => {
    const links = (await readPaged(env, "wf_place_popularity?select=place_id,external_id,quarantined&source=eq.wikipedia&external_id=not.is.null&order=place_id.asc", opts))
      .filter((l) => l.quarantined !== true);
    const rows = (await readInventoryPlaces(env, links.map((l) => l.place_id), opts))
      .filter((r) => inFloridaBounds(r.lat, r.lng) && r.excluded !== true && isOperational(r) && WIKI_ATTRACTION_TYPES.includes(r.primary_type));
    // More places, by their exact article title (lib/trendWikiNames.js). A failure
    // here costs new places only, never the ones already linked.
    const linked = new Set(rows.map((r) => r.place_id));
    let names = prevWiki?.names || null, namesFailed = "";
    try {
      const grown = await growWikiNames(names, { nowMs, known: linked, readPage: (after, limit) => readTypedPlaces(env, after, limit, opts),
        lookup: async (titles) => {
          const stat = { failed: 0, stopped: null };
          const { found } = await resolveTitles(titles, { fetchImpl, deadline, stat });
          if (stat.failed || Date.now() >= deadline) throw new Error(stat.stopped || "titles unread"); // the same page is asked for again next run
          return found;
        } });
      names = grown.state;
      namesFailed = grown.error;
    } catch (e) { namesFailed = String(e?.message || e).slice(0, 60); }
    let more = (names?.links || []).filter((l) => !linked.has(l.place_id));
    if (more.length) try {
      const found = (await readInventoryPlaces(env, more.map((l) => l.place_id), opts))
        .filter((r) => inFloridaBounds(r.lat, r.lng) && r.excluded !== true && isOperational(r) && TREND_WIKI_TYPES.includes(r.primary_type));
      const ids = new Set(found.map((r) => r.place_id));
      rows.push(...found);
      more = more.filter((l) => ids.has(l.place_id));
    } catch (e) { more = []; namesFailed = String(e?.message || e).slice(0, 60); }
    // A place found by name keeps that article alone. Its older link was a looser guess.
    const here = [...links.filter((l) => linked.has(l.place_id)), ...more];
    const { doc, stat } = await refreshWiki(prevWiki, [...new Set(here.map((l) => l.external_id))], { nowMs, fetchImpl, deadline, perRun: deps.wikiPerRun });
    wiki = { ...doc, names, performers: wiki?.performers || null };
    let rising = 0;
    for (const { row, art } of wikiPlaces(here, rows, doc.articles)) {
      const place = placeForTrend(row);
      if (!place) continue;
      const read = wikiSignal(art.weeks, { nowMs });
      const signal = googleSignal(row.name, searches, { nowMs }) || (read && art.readAt ? { ...read, observedAt: new Date(art.readAt).toISOString() } : null);
      if (!signal) continue;
      rising++;
      items.push({ kind: "place", id: place.id, signal, place });
    }
    const known = Object.values(doc.articles).filter((a) => a.weeks).length;
    if (!known) throw new Error(stat.stopped || "no article counts yet");
    return { read: stat.read, failed: stat.failed, known, rising, byName: more.length, ...(stat.pending || namesFailed ? { partial: true } : {}), ...(namesFailed ? { namesFailed } : {}), ...(stat.stopped ? { stopped: stat.stopped } : {}) };
  });

  // A park that is closed is read about MORE. Its own calendar has to show it
  // open through the week of the rise, or it is held.
  const atParks = items.filter((i) => i.kind === "place" && needsParkCheck(i.place));
  if (atParks.length) await attempt("park_calendar", async () => {
    const { checks, read, failed } = await readParks(atParks.map((i) => i.place), { today, nowMs, fetchImpl, userAgent: UA });
    for (const item of atParks) if (checks.has(item.id)) item.park = checks.get(item.id);
    if (read && failed >= read) throw new Error("park calendar unavailable");
    return { read, failed };
  });

  // Closed right now is the visitor's question, asked again at every read.
  const held = [], kept = [];
  for (const item of items) {
    const reasons = trendingProblems(item, { now }).filter((r) => r !== "closed_now");
    if (reasons.length) held.push({ kind: item.kind, id: item.id, name: (item.event || item.place).name, reasons });
    else kept.push(item);
  }
  return { doc: { v: 1, at: now.toISOString(), items: kept, held: held.slice(0, 80), overText: overTextIssues(events, today).slice(0, 80), sources }, wiki };
}

/** The stored document out of a cache hit. cget() answers {v, stale, ...} and
 * not the document itself; reading the wrapper showed every visitor an empty
 * list, and told the audit there was nothing to check (2026-12-31). */
export function storedDoc(hit) {
  const doc = hit?.v;
  return doc && typeof doc === "object" && !hit.stale ? doc : null;
}

/**
 * What one visitor is shown: admission run again, now, at their location. Place
 * AND event rows are read fresh, so a place that closed or an event that was
 * cancelled or moved since the last run is gone at once and not at the next run.
 * An item whose current record cannot be read is not shown. An event whose date or
 * hour changed waits for the next run, which stores and checks its new dates.
 */
export async function serveTrending(doc, { center, now = new Date(), readPlaces, readEvents }) {
  if (!doc || !Array.isArray(doc.items) || !Number.isFinite(center?.lat) || !Number.isFinite(center?.lng)) return [];
  const today = siteTodayStr(now);
  const near = doc.items.filter((item) => {
    const row = item.event || item.place;
    return row && railDistanceMi(center.lat, center.lng, Number(row.lat), Number(row.lng)) <= TREND_RADIUS_MI;
  });
  const idsOf = (kind) => near.filter((i) => i.kind === kind && !isTicketedShow(i.event)).map((i) => i.id);
  const ids = idsOf("place"), slugs = idsOf("event");
  const [placeRows, eventRows] = await Promise.all([ids.length ? readPlaces(ids) : [], slugs.length && readEvents ? readEvents(slugs) : []]);
  const places = new Map(placeRows.map((row) => [row.place_id, placeForTrend(row, center)]));
  const events = new Map(eventRows.map((event) => [event.curatedSlug, event]));
  const current = (item) => {
    if (item.kind === "place") return { ...item, place: places.get(item.id) || null };
    // A ticketed show has no record of ours. trendingProblems() holds it to the
    // age of the list it came from and to its own start time.
    if (isTicketedShow(item.event)) return item;
    const event = events.get(item.id);
    return { ...item, event: event && sameEventDates(event, item.event) ? event : null };
  };
  // goodForMs: how long an open page may keep saying this. Nothing is served
  // that is about to stop being true.
  const ok = near.map(current).map((item) => ({ ...item, goodForMs: provenForMs(item, { center, now }) })).filter((item) => item.goodForMs > 0);
  const say = (item) => ({ kind: item.kind, id: item.id, proof: proofLine(item.signal), source: item.signal.source, measuredAt: item.signal.observedAt, goodForMs: item.goodForMs });
  const eventItems = ok.filter((i) => i.kind === "event")
    .sort((a, b) => a.event.date.localeCompare(b.event.date) || a.id.localeCompare(b.id))
    .map((i) => ({ ...say(i), event: { ...i.event, hook: safeEventHook(i.event, today) } }));
  const placeItems = ok.filter((i) => i.kind === "place")
    .sort((a, b) => byWayfindScore(a.place, b.place))
    .map((i) => ({ ...say(i), place: { ...i.place, trending: true, trend_reason: proofLine(i.signal) } }));
  return [...eventItems, ...placeItems];
}

/** Ask every area what visitors see, then hold each answer to the gate again.
 * Serving already drops what fails, so a violation here means serving is broken. */
export async function auditServed(doc, { events, readPlaces, now = new Date(), areas = TREND_AUDIT_AREAS, serve = serveTrending }) {
  const live = new Map(events.map((e) => [e.curatedSlug, e]));
  const readEvents = async (slugs) => slugs.map((s) => live.get(s)).filter(Boolean);
  const stored = new Map((doc?.items || []).map((i) => [i.kind + ":" + i.id, i]));
  const violations = [], byArea = {};
  let checked = 0;
  for (const area of areas) {
    const shown = await serve(doc, { center: area, now, readPlaces, readEvents });
    byArea[area.name] = shown.length;
    for (const item of shown) {
      checked++;
      const { signal, park, event } = stored.get(item.kind + ":" + item.id) || {};
      const row = item.kind !== "event" ? item.place : isTicketedShow(event) ? event : live.get(item.id);
      const reasons = trendingProblems({ kind: item.kind, signal, park, [item.kind]: row }, { center: area, now });
      if (reasons.length) violations.push({ area: area.name, id: item.id, reasons });
    }
  }
  return { checked, violations, byArea };
}

export const placeReader = (env, opts = {}) => {
  const cache = new Map();
  return async (ids) => {
    const need = ids.filter((id) => !cache.has(id));
    if (need.length) {
      const rows = await readInventoryPlaces(env, need, opts);
      for (const id of need) cache.set(id, rows.find((r) => r.place_id === id) || null);
    }
    return ids.map((id) => cache.get(id)).filter(Boolean);
  };
};
/** The current record of the few events near one visitor: one read, by slug. */
export const eventReader = (env, { today = siteTodayStr(), ...opts } = {}) => async (slugs) => {
  const list = [...new Set(slugs)], out = [];
  for (let i = 0; i < list.length; i += 60) {
    const part = list.slice(i, i + 60), where = currentEventsWhere(part);
    if (!where) continue;
    const rows = await readRows(env, `wf_events?select=${EVENT_COLUMNS}&or=${encodeURIComponent(where)}`, { timeoutMs: 5000, ...opts });
    out.push(...currentEventRows(rows, part, { today }).map(eventForTrend).filter(Boolean));
  }
  return out;
};
/** True when the read visitors depend on gives back none of the events that were
 * just stored. Serving would then drop every event in silence. An event that
 * ships in the code comes back even from a dead table, so it proves nothing. */
export async function eventsUnreadable(doc, readEvents) {
  const slugs = (doc?.items || []).filter((i) => i.kind === "event" && !isTicketedShow(i.event || { id: i.id }) && !floridaPulseOverlayLiveRow(i.id)).map((i) => i.id);
  if (!slugs.length) return false;
  try { return (await readEvents(slugs)).length === 0; } catch { return true; }
}
export const publicEnv = inventoryHoursEnv;
export { liveEvents };
