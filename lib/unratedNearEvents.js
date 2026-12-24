// lib/unratedNearEvents.js: which unrated places the FREE monthly Google check
// should rate first (owner "FIX IT", 2026-12-24).
//
// WHY. A place with no rating has no Wayfind Score, so it never shows on an event
// page's nearby shelf. About 4,400 open Florida places have none (Laishley Crab
// House beside the Punta Gorda cruise is one). The refresh queue ranks by review
// count, and an unrated place has no reviews on file, so it always came last and
// the free monthly line ran out first. This puts the ones beside the thinnest
// upcoming event pages in front.
//
// COST: none added. It only decides which rows some of the free enterprise
// refresh grants go to; every call still takes its grant in lib/spendGate.js.
// A place Google was asked about once at the full tier is never asked again here,
// rated or not: Google has no rating for some places, and asking monthly would
// burn the free line on the same rows forever.
//
// Pure planner plus one reader. A failed read returns [] with a reason, and the
// refresh then runs exactly as it did before.

import { cget, cset } from "./serverCache.js";
import { siteTodayStr } from "./siteTime.js";

export const SHELF_CATS = Object.freeze(["food", "nightlife", "attractions"]);
export const SHELF_RADIUS_MI = 3;     // lib/eventOuting.js fills its first ring to 12 inside 3 miles
// 20 showable places, not 12: the shelf drops places that do not suit the event (bars on a
// family page) and caps repeats, so the Punta Gorda cruise shows 8 with more than 12 rated nearby.
export const SHELF_FULL = 20;
// lib/nearbyPool.js shows a place only with a rating and at least this many reviews.
export const SHOWABLE_REVIEWS = 15;
export const EVENT_HORIZON_DAYS = 60;
/** Half of a run's rows. The other half stays with the most viewed places, whose content must be renewed. */
export const UNRATED_SHARE = 0.5;

const num = (v) => { const n = typeof v === "string" && v.trim() ? Number(v) : v; return typeof n === "number" && Number.isFinite(n) ? n : null; };
const at = (r) => { const lat = num(r?.lat), lng = num(r?.lng); return lat == null || lng == null || (lat === 0 && lng === 0) ? null : { lat, lng }; };
function miles(a, b) {
  const R = 3958.8, d = Math.PI / 180;
  const s = Math.sin((b.lat - a.lat) * d / 2) ** 2 + Math.cos(a.lat * d) * Math.cos(b.lat * d) * Math.sin((b.lng - a.lng) * d / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
// 0.05 degrees is 3.4 miles north to south and about 3 miles east to west in Florida; two cells each way always cover the radius.
const CELL = 0.05;
const cell = (p) => `${Math.floor(p.lat / CELL)}:${Math.floor(p.lng / CELL)}`;
function index(rows) {
  const m = new Map();
  for (const r of rows) { const p = at(r); if (!p) continue; const k = cell(p); if (!m.has(k)) m.set(k, []); m.get(k).push({ r, p }); }
  return (p) => {
    const y = Math.floor(p.lat / CELL), x = Math.floor(p.lng / CELL), out = [];
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const e of m.get(`${y + i}:${x + j}`) || []) { const mi = miles(p, e.p); if (mi <= SHELF_RADIUS_MI) out.push({ row: e.r, mi }); }
    return out;
  };
}

export function isUnratedCandidate(row) {
  const s = row && row.signals && typeof row.signals === "object" ? row.signals : {};
  return Boolean(row && /^ChIJ/.test(String(row.place_id || "")) && row.locked !== true && row.excluded !== true
    && (!row.status || row.status === "OPERATIONAL") && !s.google_not_found_at
    && !(Number(s.rating) > 0) && s.google_check_tier !== "enterprise" && at(row));
}

/**
 * Pure. Unrated rows near event pages whose shelf is short, best first. Pages take
 * turns: every short page gets its nearest place, then every page its second, the
 * emptiest page first in each round. One very empty page can never use up a month.
 */
export function rankUnratedNearEvents({ events = [], rated = [], unrated = [] } = {}) {
  const nearRated = index(rated), nearUnrated = index(unrated.filter(isUnratedCandidate));
  const seen = new Set(), pagesShort = [];
  for (const e of events) {
    const p = at(e);
    if (!p) continue;
    const spot = `${p.lat.toFixed(3)}:${p.lng.toFixed(3)}`; // forty nights at one hall are one shelf
    if (seen.has(spot)) continue;
    seen.add(spot);
    const have = nearRated(p).length;
    if (have >= SHELF_FULL) continue;
    const near = nearUnrated(p).sort((a, b) => a.mi - b.mi || String(a.row.place_id).localeCompare(String(b.row.place_id)));
    if (near.length) pagesShort.push({ spot, have, near: near.slice(0, SHELF_FULL - have) });
  }
  pagesShort.sort((a, b) => a.have - b.have || a.spot.localeCompare(b.spot));
  const out = new Map();
  for (let round = 0; round < SHELF_FULL; round++) for (const g of pagesShort) {
    const hit = g.near[round];
    if (hit && !out.has(hit.row.place_id)) out.set(hit.row.place_id, hit.row);
  }
  return [...out.values()];
}

async function pages(build, max = 60, size = 1000) {
  const out = [];
  for (let i = 0; i < max; i++) {
    const { data, error } = await build().order("place_id", { ascending: true }).range(i * size, i * size + size - 1);
    if (error) throw new Error(error.message);
    out.push(...(data || []));
    if (!data || data.length < size) return out;
  }
  return out;
}

// The ranking reads the whole Florida inventory (about 24,000 small rows), so its
// result (place ids only) is kept for a day; the hourly run then reads just its rows.
const LIST_KEY = (today) => `unrated-near-events:v1:${today}`;
const LIST_MAX = 500;

/** Read and rank, best first, at most `limit` rows, re-read fresh. Never throws.
 *  `columns` are the refresh route's own, so a row can be checked as is. */
export async function readUnratedNearEvents(db, { columns, today, limit = 6, now = Date.now(), get = cget, set = cset }) {
  try {
    let ids = await get(LIST_KEY(today)).catch(() => null);
    if (!Array.isArray(ids)) {
      const ranked = await rankFromDatabase(db, { today, now });
      ids = ranked.map((r) => r.place_id).slice(0, LIST_MAX);
      try { await set(LIST_KEY(today), ids, 24 * 3600000); } catch {}
    }
    if (!ids.length) return { rows: [], error: null };
    // Fresh rows: one that was rated an hour ago is no longer a candidate.
    // 80 ids a read keeps the request address short.
    const rows = [];
    for (let i = 0; i < ids.length && rows.length < limit; i += 80) {
      const part = ids.slice(i, i + 80);
      const { data, error } = await db.from("wf_inventory").select(columns).in("place_id", part);
      if (error) throw new Error(error.message);
      const byId = new Map((data || []).map((r) => [r.place_id, r]));
      rows.push(...part.map((id) => byId.get(id)).filter(isUnratedCandidate));
    }
    return { rows: rows.slice(0, limit), error: null };
  } catch (e) {
    return { rows: [], error: String((e && e.message) || e).slice(0, 80) };
  }
}

async function rankFromDatabase(db, { today, now }) {
  const until = siteTodayStr(new Date(now + EVENT_HORIZON_DAYS * 86400000));
  const ev = await db.from("wf_events").select("lat, lng").eq("event_status", "scheduled")
    .lte("start_date", until).or(`end_date.gte.${today},and(end_date.is.null,start_date.gte.${today})`).limit(1000);
  if (ev.error) throw new Error(ev.error.message);
  if (!ev.data || !ev.data.length) return [];
  const open = (q) => q.in("category", [...SHELF_CATS]).or("excluded.is.null,excluded.eq.false").or("status.is.null,status.eq.OPERATIONAL");
  const unrated = await pages(() => open(db.from("wf_inventory").select("place_id, lat, lng, status, locked, excluded, signals")).is("signals->>rating", null).or("signals->>google_check_tier.is.null,signals->>google_check_tier.neq.enterprise"));
  if (!unrated.length) return [];
  const rated = await pages(() => open(db.from("wf_inventory").select("place_id, lat, lng")).not("signals->>rating", "is", null).gte("signals->reviews", SHOWABLE_REVIEWS));
  return rankUnratedNearEvents({ events: ev.data, rated, unrated });
}
