// v5.04 — Server-side Viator exact-product resolution for SSR pages.
// The culture pages' "Book this experience" links used /api/viator/go, whose
// last-resort fallback is a Viator SEARCH page — the exact trust-breaker the
// app's detail button already eliminated. SSR pages can do better: resolve
// the product AT RENDER TIME (ISR, cached a day) and bake the direct,
// affiliate-attributed product URL into the HTML. Region validation reuses
// the same token rule as /api/viator/go (the "Explore Los Angeles" fix): a
// resolved product must mention the region in its title or URL, or it does
// not resolve — the caller then falls back to /go, never silently wrong.
import { withViatorTracking } from "./affiliates";
import { WAYFIND_VIATOR_PID } from "./viatorPid.js";
import { credential } from "./envPlaceholder.js";
import { providerSpendAllow } from "./providerSpend.js";
import { viatorShared, DAY_MS } from "./viatorSharedCache.js";

const getKey = () => credential(process.env["VIATOR_API_KEY"]);
// 2026-10-19: pinned to Wayfind's Viator account (lib/viatorPid.js), never env.
const getPid = () => WAYFIND_VIATOR_PID;

const tokensOf = (region) => String(region || "").toLowerCase().split(/[,\s]+/).map((x) => x.trim()).filter((x) => x.length >= 4);
const regionOk = (r, tokens) => {
  if (!tokens.length) return true;
  const hay = ((r.title || "") + " " + (r.productUrl || "")).toLowerCase().replace(/[-_]/g, " ");
  return tokens.some((t) => hay.includes(t));
};

// Scraper protection (2026-11-09): every ISR re-render of /culture/[metro]
// (crawlers and page-speed robots trigger most of them) took a ledger grant
// BEFORE the `next.revalidate` fetch, so a Data Cache hit still burned one of
// the monthly Viator grants. The resolved answer is now shared across lambdas
// for a day (an honest "no product in region" for 6h) and read BEFORE the
// ledger. Spend denials and errors are not stored.
const NO_PRODUCT_TTL_MS = 6 * 3600 * 1000;

export async function resolveViatorProduct(query, region) {
  const KEY = getKey();
  if (!KEY || !query) return null;
  const key = "ssr-product|" + String(query).toLowerCase() + "|" + tokensOf(region).join("+");
  const { value } = await viatorShared(key, (v) => (v ? DAY_MS : NO_PRODUCT_TTL_MS), () => resolveUncached(KEY, query, region));
  return value || null;
}

// undefined = no answer (gate, error, timeout); null = Viator answered with
// nothing that verifies in region; string = the attributed product URL.
async function resolveUncached(KEY, query, region) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4500);
  try {
    if (!(await providerSpendAllow("viator"))) return undefined;
    const res = await fetch("https://api.viator.com/partner/search/freetext", {
      method: "POST",
      signal: ctrl.signal,
      headers: { "exp-api-key": KEY, "Accept": "application/json;version=2.0", "Accept-Language": "en-US", "Content-Type": "application/json" },
      body: JSON.stringify({ searchTerm: query, currency: "USD", searchTypes: [{ searchType: "PRODUCTS", pagination: { start: 1, count: 3 } }] }),
      next: { revalidate: 86400 },
    });
    if (!res.ok) return undefined;
    const d = await res.json();
    const results = (d && d.products && Array.isArray(d.products.results)) ? d.products.results : [];
    const tokens = tokensOf(region);
    const hit = results.find((r) => r && r.productUrl && regionOk(r, tokens));
    if (!hit) return null;
    const PID = getPid();
    // v5.40: API product URLs can already carry tracking params — the
    // shared builder sets pid/mcid/medium exactly once, never twice.
    return PID ? withViatorTracking(hit.productUrl, PID) : hit.productUrl;
  } catch (e) { return undefined; } finally { clearTimeout(timer); }
}
