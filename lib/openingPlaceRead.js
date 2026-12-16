// Read-only inventory lookup for grand opening name matching.
// Uses the same server database client as the other inventory reads.
// Never writes. A missing database config returns no rows, and the rail
// keeps the place ids already stored on the entries.
import { sbEnv } from "./serverCache.js";
import { openingSearchNeedles } from "./openingPlaceNeedles.js";

const SELECT = "place_id,name,locality,postal_city,lat,lng,status,excluded";
let cache = null;

function quoted(value) {
  return `"${String(value).replace(/\\/g, "\\\\").replace(/"/g, "\\\"")}"`;
}

export async function readOpeningInventory(entries, deps = {}) {
  const useCache = deps.env === undefined && deps.fetchImpl === undefined;
  const now = typeof deps.now === "number" ? deps.now : Date.now();
  if (useCache && cache && cache.exp > now) return cache.rows;
  const env = deps.env === undefined ? sbEnv() : deps.env;
  if (!env || !env.url || !env.key) return [];
  const fetchImpl = deps.fetchImpl || globalThis.fetch;
  if (typeof fetchImpl !== "function") return [];
  const needles = [];
  const seen = new Set();
  for (const entry of Array.isArray(entries) ? entries : []) {
    for (const needle of openingSearchNeedles(entry)) {
      if (!seen.has(needle)) { seen.add(needle); needles.push(needle); }
    }
  }
  if (!needles.length) return [];
  const headers = { apikey: env.key, Authorization: "Bearer " + env.key };
  const rows = [];
  const ids = new Set();
  let ok = true;
  for (let i = 0; i < needles.length; i += 20) {
    const part = needles.slice(i, i + 20);
    const filter = `(${part.map((n) => `name.ilike.${quoted(n)}`).join(",")})`;
    const url = `${env.url}/rest/v1/wf_inventory?select=${SELECT}&or=${encodeURIComponent(filter)}&limit=400`;
    try {
      const response = await fetchImpl(url, { headers, cache: "no-store" });
      if (!response || !response.ok) { ok = false; continue; }
      const body = await response.json();
      if (!Array.isArray(body)) { ok = false; continue; }
      for (const row of body) {
        const id = row && row.place_id;
        if (id && ids.has(id)) continue;
        if (id) ids.add(id);
        rows.push(row);
      }
    } catch {
      ok = false;
    }
  }
  if (useCache && ok) cache = { exp: now + 10 * 60 * 1000, rows };
  return rows;
}

export function clearOpeningInventoryCache() { cache = null; }
