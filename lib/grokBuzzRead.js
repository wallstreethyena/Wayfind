// lib/grokBuzzRead.js — the page side of the buzzing rail.
//
// Reads the cached row only. It does not import the paid Grok client and it
// cannot call xAI. Flag off returns nothing and does not touch the cache.

import { sbEnv } from "./serverCache.js";
import { grokBuzzEnabled, recheckBuzz } from "./grokBuzz.js";

export async function readBuzzForPage(deps = {}) {
  const env = deps.env || process.env;
  if (!grokBuzzEnabled(env)) return { visible: false, reason: "disabled", items: [] };
  const load = deps.loadCache || loadBuzzCache;
  let payload = null;
  try { payload = await load(deps); } catch { payload = null; }
  const checked = recheckBuzz(payload && payload.items);
  return { visible: checked.visible, reason: checked.visible ? "ready" : "too_few", items: checked.visible ? checked.items : [] };
}

/** Owner-only counts from the buzz cache. Never calls a model. */
export async function readBuzzComparison(deps = {}) {
  const load = deps.loadCache || loadBuzzCache;
  let payload = null;
  try { payload = await load(deps); } catch { return null; }
  const c = payload && payload.comparison;
  if (!c || typeof c !== "object") return null;
  const agreed = Number(c.agreed);
  const disagreed = Number(c.disagreed);
  if (!Number.isInteger(agreed) || agreed < 0 || agreed > 100) return null;
  if (!Number.isInteger(disagreed) || disagreed < 0 || disagreed > 100) return null;
  const mode = c.mode === "both" || c.mode === "grok_only" ? c.mode : "";
  if (!mode) return null;
  return { agreed, disagreed, mode, reason: typeof c.reason === "string" ? c.reason.slice(0, 40) : "" };
}

async function loadBuzzCache(deps) {
  const s = (deps && deps.sb) || sbEnv();
  if (!s) return null;
  const f = (deps && deps.fetch) || fetch;
  const response = await f(`${s.url}/rest/v1/wf_grok_buzz?id=eq.current&select=payload,written_at&limit=1`, {
    headers: { apikey: s.key, authorization: "Bearer " + s.key },
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) return null;
  const rows = await response.json();
  const row = Array.isArray(rows) ? rows[0] : null;
  return row && row.payload && typeof row.payload === "object" ? row.payload : null;
}
