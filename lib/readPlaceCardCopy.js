// /api/known-for — batch lookup of what a place is actually known for.
//
// TWO RESEARCHED SOURCES, SAME PRECEDENCE AS /api/editorial:
//   1. Owner's Atlas card (data/atlas/editorial-cards.json) — hand-curated
//      publish-ready copy, keyed by place_id. WINS where it exists.
//   2. wf_editorial WHERE verified=is.true — the fleet's researched card.
//
// No model is called here and no text is generated: this route either returns
// copy that was written and checked for that specific place, or it returns
// nothing for it. See lib/knownFor.js for why a generic fallback is absent.
//
// The 2026-07-28 failure (clean rows invisible because verified was hardcoded
// false) is not a reason to drop the gate. The flag is now derived at write
// time; this reader still requires it. Atlas cards are already the ingest
// publish-ready set, not a bypass of that bar.
//
// Batched on purpose. The card list needs up to ~20 lines at once, and the
// alternative — one request per card — is what makes a sheet feel slow.
import { inventoryCardCopy } from "./inventoryCardCopy.js";
import { cgetMany } from "./serverCache.js";
import { isNotPublicPlace } from "./notPublicPlaces.js";
import { DB_DEADLINE_MS, fetchDeadline, deadlineSignal } from "./fetchDeadline.js";
import { knownForLine, knownForMap } from "./knownFor.js";
import { atlasLinesFor } from "./atlasCards.js";
import atlasCards from "../data/atlas/editorial-cards.json";

export async function readPlaceCardCopy(ids, { includeSavedSummary = false, fetchInit } = {}) {
  ids = [...new Set(ids)].filter(id => typeof id === "string" && id && !isNotPublicPlace(id) && !Object.hasOwn(Object.prototype, id));
  const summaryFields = includeSavedSummary ? { summaries: {} } : {};
  if (!ids.length) return { lines: {}, ...summaryFields };
  // Atlas is local and stays available when either database lookup fails.
  const atlas = atlasLinesFor(atlasCards, ids);
  const local = { lines: atlas, tiers: Object.fromEntries(Object.keys(atlas).map(id => [id, "wayfind"])), found: Object.keys(atlas).length, ...summaryFields };
  try {
    const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
    const anon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
    const need = ids.filter((id) => !atlas[id]);
    if (!need.length) return local;
    // Missing config is a real failure, not an empty result. Saying so lets the
    // caller keep its existing line instead of silently blanking every card.
    // Atlas lines still return — they did not depend on this lookup.
    if (!url || !anon) return { ...local, degraded: "no-supabase-config" };

    const q = url + "/rest/v1/wf_editorial_servable?select=place_id,hook,why_here,local_tip,issues,verified&verified=is.true&place_id=in.("
      + need.map((i) => '"' + encodeURIComponent(i) + '"').join(",") + ")";
    const r = await fetchDeadline(q, {
      headers: { apikey: anon, Authorization: "Bearer " + anon },
      // Editorial changes rarely; an hour of edge cache keeps the sheet instant.
      next: { revalidate: 3600 },
    }, DB_DEADLINE_MS);
    if (!r.ok) return { ...local, degraded: "upstream-" + r.status };
    const payload = await r.json();
    if (!Array.isArray(payload)) return { ...local, degraded: "bad-shape" };

    const rows = payload.filter(row => row?.verified === true && need.includes(row.place_id));

    // Atlas wins on conflict. knownForMap already drops unverified / placeholder rows.
    const verifiedRows = Object.fromEntries(rows.filter(r => r?.verified && knownForLine(r)).map(r => [r.place_id, r]));
    const researched = { ...knownForMap(rows), ...atlas };

    // Inventory fills only the exact places with no researched line.
    const stillSilent = need.filter((id) => !researched[id]);
    const { inv, card, facts, rejected, degraded } = await inventoryCardCopy(stillSilent, url, anon);

    const tiers = {};
    for (const id of Object.keys(researched)) tiers[id] = "wayfind";
    for (const id of Object.keys(card)) if (!researched[id]) tiers[id] = "wayfind";
    for (const id of Object.keys(inv)) if (!researched[id] && !card[id]) tiers[id] = "known";

    if (includeSavedSummary && !degraded) {
      const missing = stillSilent.filter(id => !card[id] && !inv[id] && !rejected.has(id));
      const cached = await cgetMany(missing.map(id => "cardsum1|" + id), { signal: deadlineSignal(DB_DEADLINE_MS), fetchInit });
      for (const id of missing) {
        const summary = cached.get("cardsum1|" + id)?.v;
        if (typeof summary?.card_line_1 !== "string" || !summary.card_line_1.trim()
          || typeof summary.card_line_2 !== "string" || !summary.card_line_2.trim()) continue;
        summaryFields.summaries[id] = { card_line_1: summary.card_line_1, card_line_2: summary.card_line_2 };
      }
    }

    return {
      lines: { ...inv, ...card, ...researched },
      tiers, verifiedRows, facts, ...summaryFields,
      ...(degraded ? { degraded } : {}),
      found: Object.keys({ ...inv, ...card, ...researched }).length,
      fromInventory: Object.keys(inv).length + Object.keys(card).length,
    };
  } catch (e) {
    return { ...local, degraded: "threw" };
  }
}
