// Cache-only buzz rows for a known trip city. Visitor requests import this
// file. It does not import the X search client and it cannot call xAI.

import { grokEnabled } from "./paidGrok.js";
import { sbEnv } from "./serverCache.js";
import { catalogRowsForCity } from "./grokResearch.js";

export async function readBuzzCache(deps = {}) {
  if (typeof deps.loadCache === "function") return deps.loadCache();
  const s = deps.sb || sbEnv();
  if (!s) return null;
  const f = deps.fetchImpl || deps.fetch || fetch;
  try {
    const response = await f(`${s.url}/rest/v1/wf_grok_buzz?id=eq.current&select=payload,written_at&limit=1`, {
      headers: { apikey: s.key, authorization: "Bearer " + s.key },
      cache: "no-store",
      redirect: "error",
    });
    if (!response.ok) return null;
    const rows = await response.json();
    const row = Array.isArray(rows) ? rows[0] : null;
    if (!row || !row.payload || typeof row.payload !== "object") return null;
    return { payload: row.payload, written_at: row.written_at || null };
  } catch {
    return null;
  }
}

/** Places and events already matched to this exact city. Empty when Grok is off. */
export async function buzzCatalogForCity(city, deps = {}) {
  const env = deps.env || process.env;
  if (!grokEnabled(env)) return [];
  const name = String(city || "").trim();
  if (!name) return [];
  let cache = null;
  try { cache = await readBuzzCache(deps); } catch { cache = null; }
  const items = cache && cache.payload ? cache.payload.items : [];
  return catalogRowsForCity(items, name);
}
