// lib/experiencesServe.js — SERVER-ONLY read of wf_experiences for the client
// rail. Resolves the user's market (metro/city or lat/lng + distance rung) to
// the relevant Viator dest(s), reads the cached rows, computes hide-empty chip
// counts, filters by the active chip, ranks, and paginates.
//
// FAIL-SOFT: if the service env is missing, the table doesn't exist yet, or the
// read errors, it returns { dark: true, items: [] } — the rail simply doesn't
// render. It never throws and never 500s (the rail "ships dark" until the
// migration + cron have run). Affiliate-only: never reads Score/ranking.
import { DESTS, DEST_BY_ID, CATEGORIES, CATEGORY_BY_KEY, SELLING_OUT_KEY, metroToDest, destsWithin, milesBetween, rankExperiences, fmtDuration } from "./experiencesData.js";
import { dropDeadLinkRows } from "./experienceLinkHealth.js";
import { CONCEPTS, isConcept } from "./experienceConcepts.js";
import { filterBrowseBookables } from "./browseBookableMatch.js";

import { VIATOR_CITY_MARKETS, viatorProductArea, viatorProductBelongs } from "./viatorMarketArea.js";
import { WAYFIND_VIATOR_PID } from "./viatorPid.js";

const FOREIGN_ITINERARY_RX = /\b(?:bahamas|bimini|cuba|panama canal|gatun|siem reap|angkor|bangkok|cambodia|vietnam|hanoi|naxos|antigua|mexico city|cancun|cozumel|playa del carmen|tulum|riviera maya|new york city|nyc|manhattan|las vegas|los angeles|paris|rome|dubai)\b/i;

/**
 * Pure geographic guard for core Florida market rows when the caller provided a
 * real coordinate (`loc`) and `radiusMi`. Drops explicitly named itineraries or
 * landmarks (e.g. Kennedy Space Center from Parrish, Miami/Key West from Tampa)
 * that exceed `radiusMi`, plus explicitly foreign itineraries, without rejecting
 * legitimate local towns folded under a parent Viator dest (Kissimmee, Venice,
 * Bradenton, Siesta Key).
 */
export function filterCoreMarketExperiences(rows, { loc, radiusMi } = {}) {
  const list = Array.isArray(rows) ? rows : [];
  if (!loc || typeof loc.lat !== "number" || typeof loc.lng !== "number" || !(Number(radiusMi) > 0)) return list;
  const query = { lat: loc.lat, lng: loc.lng, radiusMi: Number(radiusMi) };
  return list.filter((row) => {
    if (!row) return false;
    const market = DEST_BY_ID[String(row.dest_id)];
    if (!market) return true;
    const product = { ...row, productCode: row.product_code, productUrl: row.product_url };
    if (viatorProductArea(product, market, query).outsideRadius) return false;
    const hay = `${row.title || ""} ${row.product_url || ""}`;
    if (FOREIGN_ITINERARY_RX.test(hay)) return false;
    return true;
  });
}

// Only these two additional city markets have verified owned inventory. They
// are available for a located read, never added to the paid scheduled harvest.
const additionalMarkets = VIATOR_CITY_MARKETS.filter(market => market.city === "Miami" || market.city === "Key West");
const additionalById = new Map(additionalMarkets.map(market => [market.destId, market]));

const BROWSE_READ_PAGE = 1000;
const BROWSE_READ_MAX = 10000;
const BROWSE_READ_DEADLINE_MS = 12000;

function dedupeExperienceRows(rows) {
  const seen = new Set();
  return rows.filter((row) => {
    const code = String(row && row.product_code || "").trim();
    if (!code) return true;
    if (seen.has(code)) return false;
    seen.add(code);
    return true;
  });
}

/** Deterministic, bounded complete read used only by browse-context requests. */
export async function readCompleteBrowseExperiences(env, destIds, opts = {}) {
  const pageSize = Math.min(Math.max(Number(opts.pageSize) || BROWSE_READ_PAGE, 1), 1000);
  const maxRows = Math.max(Number(opts.maxRows) || BROWSE_READ_MAX, pageSize);
  const doFetch = opts.fetchImpl || fetch;
  const deadlineMs = Math.max(Number(opts.deadlineMs) || BROWSE_READ_DEADLINE_MS, 1);
  const deadlineAt = Date.now() + deadlineMs;
  const headers = { apikey: env.key, Authorization: `Bearer ${env.key}` };
  const inList = destIds.map((x) => encodeURIComponent(x)).join(",");
  const base = `${env.url}/rest/v1/wf_experiences?select=*&dest_id=in.(${inList})&order=product_code.asc`;
  const rows = [];
  const fetchPage = (from, to) => {
    const left = deadlineAt - Date.now();
    if (left <= 0) throw new Error("Browse experiences complete read exceeded its deadline");
    const signal = typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(left) : undefined;
    return doFetch(base, { headers: { ...headers, Range: `${from}-${to}`, "Range-Unit": "items" }, cache: "no-store", ...(signal ? { signal } : {}) });
  };

  for (let from = 0; from < maxRows; from += pageSize) {
    const to = Math.min(from + pageSize, maxRows) - 1;
    const r = await fetchPage(from, to);
    if (!r.ok) throw new Error(`Browse experiences read returned ${r.status}`);
    const page = await r.json();
    if (!Array.isArray(page)) throw new Error("Browse experiences read returned a non-array body");
    if (page.length > to - from + 1) throw new Error("Browse experiences read ignored its bounded range");
    rows.push(...page);
    if (page.length < to - from + 1) return dedupeExperienceRows(rows);
  }

  // One-row probe distinguishes exactly-full from truncated without admitting
  // an incomplete universe. A binding safety cap fails loudly.
  const probe = await fetchPage(maxRows, maxRows);
  if (!probe.ok) throw new Error(`Browse experiences completeness probe returned ${probe.status}`);
  const tail = await probe.json();
  if (!Array.isArray(tail)) throw new Error("Browse experiences completeness probe returned a non-array body");
  if (tail.length) throw new Error(`Browse experiences exceeded the complete-read ceiling (${maxRows})`);
  return dedupeExperienceRows(rows);
}

function rowToCard(r) {
  return {
    code: r.product_code,
    provider: r.provider || "viator",
    title: r.title,
    url: r.product_url,                       // raw Viator productUrl; pid-wrapped at render via lib/affiliates
    image: r.image || null,
    rating: typeof r.rating === "number" ? r.rating : null,
    reviews: typeof r.reviews === "number" ? r.reviews : 0,
    fromPrice: typeof r.from_price === "number" ? r.from_price : null,
    duration: fmtDuration(r.duration_min),
    categories: Array.isArray(r.categories) ? r.categories : [],
    // v8.71 — the harvested tags RESOLVED TO LABELS, server-side. The card
    // renders these as its category chips, and doing the lookup here rather
    // than in the client keeps lib/experiencesData's CATEGORIES table out of
    // the home bundle (check-bundle headroom is a few KB, and a label map is
    // not worth any of it). Unknown keys drop rather than render raw — a chip
    // reading "water" is worse than one fewer chip.
    chips: (Array.isArray(r.categories) ? r.categories : [])
      .map((k) => CATEGORY_BY_KEY[k])
      .filter(Boolean)
      .slice(0, 3)
      .map((c) => ({ key: c.key, icon: c.icon, label: c.label })),
    sellingOut: !!r.selling_out,
    city: r.city,
  };
}

/**
 * PURE. Apply the active browse chip to a set of wf_experiences rows.
 *
 * Exported and pure so scripts/check-subfilter-experience-coverage.mjs can CALL
 * it against real row shapes instead of regexing this file — the rest of
 * serveExperiences needs Supabase and cannot be exercised offline, and a
 * presence check over the source would pass on any of the three bugs below.
 *
 * Accepts three shapes of `active`:
 *   "all"                       every row
 *   SELLING_OUT_KEY             the demand chip
 *   "museums" | "a,b,c"         the UNION of those catalogue keys
 *
 * Two rules do the real work:
 *
 *   Unknown keys are DROPPED, and a value that resolves to no real catalogue
 *   returns ZERO rows, never all of them. That is the v6.99 spa fix (owner:
 *   "spa and wellness links make no sense", with a screenshot of kayak/manatee/
 *   dolphin tours under Spa & Wellness) — "spa" is not a Viator catalogue, it
 *   used to match neither branch, fall through, and return every row unfiltered,
 *   which the caller could not distinguish from a genuine match.
 *
 *   A COMMA-JOINED list unions its catalogues, because one key cannot describe
 *   a chip. "Outdoors" is nature AND adventure AND kayaking
 *   (lib/browseCommerceMap.js); mapping it to `adventure` alone hid 35 nature
 *   and 37 kayaking Sarasota products from the chip that should have shown them.
 *   The single-key case is just the one-element case of this, not a second path.
 */
export function filterByChip(rows, active) {
  const list = Array.isArray(rows) ? rows : [];
  const key = active || "all";
  if (key === "all") return list;
  if (key === SELLING_OUT_KEY) return list.filter((r) => r && r.selling_out);
  const parts = String(key).split(",").map((k) => k.trim()).filter(Boolean);
  // TWO KINDS OF KEY, unioned (2026-08-04).
  //
  //   HARVESTED  a lib/experiencesData CATEGORIES tag, present in categories[]
  //              because the cron found the product under that tag.
  //   DERIVED    a lib/experienceConcepts key, matched on the TITLE.
  //
  // The derived kind exists because the harvest pulls destination × tag and the
  // ground-truthed tag list has no food, nightlife, shopping or wellness tag —
  // so 35 food tours we already hold were invisible to every category filter on
  // the site. Classifying rows we have needs no re-harvest and no invented tag
  // id; adding real tags to the cron deepens the pool later.
  //
  // A `concept:` prefix keeps the namespaces from colliding: "family" is BOTH a
  // browse chip and a concept, and silently preferring one would be the kind of
  // accidental resolution this file already exists to prevent.
  const tags = parts.filter((k) => CATEGORY_BY_KEY[k]);
  const concepts = parts.filter((k) => k.startsWith("concept:")).map((k) => k.slice(8)).filter((k) => CONCEPTS[k]);
  if (!tags.length && !concepts.length) return [];
  return list.filter((r) => {
    if (!r) return false;
    if (tags.length && Array.isArray(r.categories) && tags.some((k) => r.categories.includes(k))) return true;
    if (concepts.length && concepts.some((k) => isConcept(k, r.title))) return true;
    return false;
  });
}

/** Exact pre-rank/pre-pagination browse gate, exported for executable tests. */
export function prepareBrowseExperienceRows(rows, browseCat, browseSub) {
  return filterBrowseBookables(
    dropDeadLinkRows(rows).filter((r) => r && String(r.image || "").trim() && String(r.product_url || "").trim()),
    browseCat,
    browseSub || "all",
  );
}

/** Browse matching is authoritative; `cat` remains the legacy-only filter. */
export function selectExperienceView(rows, active, browseMode) {
  return browseMode ? (Array.isArray(rows) ? rows : []) : filterByChip(rows, active);
}

export async function serveExperiences({ metro, city, lat, lng, mi, cat, page, limit, browseCat, browseSub, completeCatalog = false, fetchInit = null } = {}) {
  const { sbEnv } = await import("./serverCache.js");
  const s = sbEnv();
  if (!s) return { dark: true, reason: "no-service-env", items: [], total: 0, chipCounts: {}, markets: [] };

  const loc = typeof lat === "number" && typeof lng === "number" ? { lat, lng } : null;
  let destIds;
  const radiusMi = Number(mi) > 0 ? Number(mi) : 40;
  if (loc && Number(mi) > 0) {
    // Keep the existing bounded fallback for the original markets. Add an
    // owned-only market only when the chosen radius actually includes it.
    const nearby = additionalMarkets.filter(market => milesBetween(loc, market) <= radiusMi);
    destIds = destsWithin(loc, radiusMi, [...DESTS, ...nearby]);
  } else {
    const names = [metro, city].map(name => String(name || "").trim().toLowerCase());
    const d = metroToDest(metro || city) || additionalMarkets.find(market => names.includes(market.city.toLowerCase()))
      || (city ? DESTS.find(x => x.city.toLowerCase() === names[1]) : null);
    destIds = d ? [d.destId] : DESTS.map((x) => x.destId);
  }

  // fetch cached rows for those markets (select=* is deliberate — never name a
  // column that may not exist on an older table; fail soft to dark)
  const browseMode = browseCat != null || browseSub != null;
  const h = { apikey: s.key, Authorization: `Bearer ${s.key}` };
  const inList = destIds.map((x) => encodeURIComponent(x)).join(",");
  const url = `${s.url}/rest/v1/wf_experiences?select=*&dest_id=in.(${inList})&order=rating.desc.nullslast&limit=2000`;
  let rows = [];
  try {
    if (browseMode || completeCatalog) rows = await readCompleteBrowseExperiences(s, destIds);
    else {
      // `fetchInit` lets an ISR page (lib/landingRails.js) read this through the
      // Next data cache (`next: { revalidate }`). The API route never passes it,
      // so its behaviour is unchanged: `cache: "no-store"` would otherwise flip a
      // statically generated landing to dynamic rendering.
      const r = await fetch(url, { headers: h, ...(fetchInit || { cache: "no-store" }) });
      if (!r.ok) return { dark: true, reason: `table-${r.status}`, items: [], total: 0, chipCounts: {}, markets: destIds };
      rows = await r.json();
    }
  } catch (e) {
    if (browseMode || completeCatalog) throw e;
    return { dark: true, reason: "fetch-error", items: [], total: 0, chipCounts: {}, markets: destIds };
  }
  if (Array.isArray(rows) && destIds.some(id => additionalById.has(id))) {
    rows = rows.filter(row => {
      const market = additionalById.get(String(row.dest_id));
      if (!market) return true;
      // The table contains Miami attraction passes filed under Key West and
      // Fort Lauderdale transfers filed under Miami. Validate the actual SKU,
      // URL city and itinerary before counts, scores or pagination can see it.
      if (row.link_ok === false || !String(row.image || "").trim() || row.city !== market.city
          || (row.provider && row.provider !== "viator")) return false;
      const product = { ...row, productCode: row.product_code, productUrl: row.product_url };
      return viatorProductBelongs(product, market, { ...(loc || market), radiusMi }, WAYFIND_VIATOR_PID);
    });
  }
  if (Array.isArray(rows) && loc && Number(mi) > 0) {
    rows = filterCoreMarketExperiences(rows, { loc, radiusMi });
  }
  if (!Array.isArray(rows) || rows.length === 0) {
    return { dark: rows.length === 0, reason: rows.length === 0 ? "empty" : "shape", items: [], total: 0, chipCounts: {}, markets: destIds };
  }

  // 2026-08-26 link-health audit: a row the nightly sweep proved dead is not
  // an offer — same rule foodTours has always applied. Applied BEFORE the chip
  // counts so a count and its list keep coming from one array (v8.47.1 law).
  rows = dropDeadLinkRows(rows);

  // Browse asks for cards that can render and convert. Apply these gates to
  // the complete market pool before ranking and slicing, so 50 means up to 50
  // qualifying offers rather than 50 slots padded by broken or irrelevant rows.
  if (browseMode) {
    rows = prepareBrowseExperienceRows(rows, browseCat, browseSub);
  }

  // hide-empty chip counts (over the full market set, before the chip filter)
  const chipCounts = { all: rows.length, [SELLING_OUT_KEY]: rows.filter((r) => r.selling_out).length };
  for (const c of CATEGORIES) chipCounts[c.key] = rows.filter((r) => Array.isArray(r.categories) && r.categories.includes(c.key)).length;

  // filter by active chip — see filterByChip above for why an unknown key must
  // return zero rows rather than all of them, and why a comma-joined list is
  // unioned rather than treated as one unknown key.
  const active = cat || "all";
  const view = selectExperienceView(rows, active, browseMode);

  const ranked = rankExperiences(view.map(rowToCard));
  const total = ranked.length;
  const lim = Math.min(Math.max(Number(limit) || 24, 1), 100);
  const pg = Math.max(Number(page) || 0, 0);
  const items = ranked.slice(pg * lim, pg * lim + lim);
  return { dark: false, items, total, chipCounts, markets: destIds, hasMore: (pg + 1) * lim < total, page: pg };
}
