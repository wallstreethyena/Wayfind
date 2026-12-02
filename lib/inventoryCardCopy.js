import { knownForLine } from "./knownFor.js";
import { storedPlaceFact } from "./storedPlaceFact.js";
import { isOperational } from "./businessStatus.js";
import { isNotPublicPlace } from "./notPublicPlaces.js";
import { DB_DEADLINE_MS, fetchDeadline } from "./fetchDeadline.js";

// The same location can appear on several lists. Resolve its stored copy by
// place ID, once per batch, so branches of a chain cannot borrow each other's text.
export async function inventoryCardCopy(ids, url, anon) {
  const inv = {}, card = {}, facts = {};
  const rejected = new Set();
  const result = { inv, card, facts, rejected };
  if (!ids.length || !url || !anon) return result;
  const filter = [...new Set(ids)].map(id => '"' + encodeURIComponent(id) + '"').join(",");
  const fields = "place_id,editorial,name,whyGo:editorial_card->>whyGo,bestFor:editorial_card->>bestFor,official_address:signals->>official_address,locality,county,postal_city,primary_type,status,needs_review,excluded";
  try {
    const response = await fetchDeadline(url + "/rest/v1/wf_inventory?select=" + fields
      + "&place_id=in.(" + filter + ")", {
      headers: { apikey: anon, Authorization: "Bearer " + anon },
      next: { revalidate: 3600 },
    }, DB_DEADLINE_MS);
    if (!response.ok) return { ...result, degraded: "inventory-" + response.status };
    for (const row of await response.json()) {
      if (!ids.includes(row?.place_id)) continue;
      // Legacy inventory can lack flags. Its saved copy remains usable unless
      // the row explicitly fails a status or editorial review check.
      if (!isOperational(row) || row.excluded === true || row.needs_review === true || isNotPublicPlace(row)) {
        rejected.add(row.place_id);
        continue;
      }
      const fact = storedPlaceFact(row);
      if (fact) facts[row.place_id] = fact;
      const line = String(row.editorial || "").trim();
      if (line.length >= 24) inv[row.place_id] = line;
      const why = knownForLine({ place_id: row.place_id, name: row.name, hook: row.whyGo, why_here: row.bestFor });
      if (why) card[row.place_id] = why;
    }
  } catch { return { ...result, degraded: "inventory-unavailable" }; }
  return result;
}
