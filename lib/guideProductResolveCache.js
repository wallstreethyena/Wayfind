// Guide pages are statically generated and revalidated in place. Exact product
// resolution is intentionally skipped during `next build`, then becomes eligible
// on an ISR render. Its spend grant is a current, cache: "no-store" ledger read,
// so keep the complete runtime operation inside a Data Cache boundary. This
// preserves static/ISR rendering without weakening or bypassing the spend gate.
import { unstable_cache } from "next/cache.js";
import { resolveGuideProduct } from "./guideProductResolve.js";
import { viatorShared, DAY_MS } from "./viatorSharedCache.js";

export const GUIDE_PRODUCT_CACHE_KEY = "guide-product-resolve-v1";
// Match the parent guide route. A provider outage, denied grant, or honest miss
// returns null from the fail-soft resolver and is reconsidered on the next ISR
// cadence rather than being retained for a day.
export const GUIDE_PRODUCT_REVALIDATE_SECONDS = 900;
// Scraper protection (2026-11-09): 23 tour-intent guides on a 15-minute ISR
// cadence could re-buy the same freetext search up to 96 times a day each, and
// crawlers trigger most of those renders. A RESOLVED product is now also kept
// in the shared wf_places_cache row for a day and read before the ledger. A
// null (outage, denied grant, honest miss) is still not stored, so the 15
// minute retry above is unchanged.
export const GUIDE_PRODUCT_SHARED_TTL_MS = DAY_MS;

export function createCachedGuideProductResolver({ cache = unstable_cache, load = resolveGuideProduct, shared = viatorShared } = {}) {
  const cachedByIntent = cache(
    async (name, bookQuery, region) => {
      const key = "guide-product|" + [name, bookQuery || "", region].map((x) => String(x).toLowerCase()).join("|");
      const { value } = await shared(key, GUIDE_PRODUCT_SHARED_TTL_MS, async () => {
        const out = await load({ name, bookQuery: bookQuery || null }, region);
        return out || undefined;
      });
      return value || null;
    },
    [GUIDE_PRODUCT_CACHE_KEY],
    { revalidate: GUIDE_PRODUCT_REVALIDATE_SECONDS },
  );

  return (pick, region) => {
    if (!pick || !region) return null;
    const name = String(pick.name || "").trim();
    const bookQuery = String(pick.bookQuery || "").trim();
    if (!name && !bookQuery) return null;
    return cachedByIntent(name, bookQuery, String(region).trim());
  };
}

export const cachedGuideProduct = createCachedGuideProductResolver();
