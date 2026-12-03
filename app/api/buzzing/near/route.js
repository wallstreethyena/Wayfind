// Town shelf for tonight and Trending Now. Reads the buzz cache only.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { grokBuzzEnabled, sameTown, railReady, citationUrl, BUZZ_MIN_ITEMS } from "../../../../lib/grokBuzz.js";
import { readBuzzForPage } from "../../../../lib/grokBuzzRead.js";
import { localBuzzShelf } from "../../../../lib/trendingRails.js";

const NO_STORE = { "cache-control": "no-store" };

export async function GET(req) {
  if (!grokBuzzEnabled()) {
    return Response.json({ ok: true, hidden: true, reason: "disabled", items: [] }, { headers: NO_STORE });
  }
  const params = new URL(req.url).searchParams;
  const city = params.get("city") || "";
  const rail = await readBuzzForPage();
  const local = localBuzzShelf(rail.items, city, { sameTown, railReady, citationUrl, min: BUZZ_MIN_ITEMS });
  const statewide = !local.length && params.get("fallback") === "florida" && rail.visible;
  const items = statewide ? rail.items : local;
  return Response.json({
    ok: true,
    scope: statewide ? "florida" : local.length ? "town" : null,
    hidden: items.length < BUZZ_MIN_ITEMS,
    reason: items.length ? "ready" : "too_few",
    items,
  }, { headers: NO_STORE });
}
