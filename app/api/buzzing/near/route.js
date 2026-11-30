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
  const city = new URL(req.url).searchParams.get("city") || "";
  const rail = await readBuzzForPage();
  const items = localBuzzShelf(rail.items, city, { sameTown, railReady, citationUrl, min: BUZZ_MIN_ITEMS });
  return Response.json({
    ok: true,
    hidden: items.length < BUZZ_MIN_ITEMS,
    reason: items.length ? "ready" : "too_few",
    items,
  }, { headers: NO_STORE });
}
