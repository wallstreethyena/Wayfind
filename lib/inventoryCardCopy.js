import { knownForLine } from "./knownFor.js";
import { storedPlaceFact } from "./storedPlaceFact.js";
import { fetchDeadline } from "./fetchDeadline.js";

// The same location can appear on several lists. Resolve its stored copy by
// place ID, once per batch, so branches of a chain cannot borrow each other's text.
export async function inventoryCardCopy(ids, url, anon) {
  const inv = {}, card = {}, facts = {};
  if (!ids.length || !url || !anon) return { inv, card, facts };
  const filter = [...new Set(ids)].map(id => '"' + encodeURIComponent(id) + '"').join(",");
  const fields = "place_id,editorial,name,whyGo:editorial_card->>whyGo,bestFor:editorial_card->>bestFor,official_address:signals->>official_address,locality,county,postal_city,primary_type,status,needs_review,excluded";
  try {
    const response = await fetchDeadline(url + "/rest/v1/wf_inventory?select=" + fields
      + "&place_id=in.(" + filter + ")", {
      headers: { apikey: anon, Authorization: "Bearer " + anon },
      next: { revalidate: 3600 },
    });
    if (!response.ok) return { inv, card, facts };
    for (const row of await response.json()) {
      if (!row?.place_id) continue;
      const fact = storedPlaceFact(row);
      if (fact) facts[row.place_id] = fact;
      const line = String(row.editorial || "").trim();
      if (line.length >= 24) inv[row.place_id] = line;
      const why = knownForLine({ place_id: row.place_id, name: row.name, hook: row.whyGo, why_here: row.bestFor });
      if (why) card[row.place_id] = why;
    }
  } catch { /* Keep any already available copy if the inventory read fails. */ }
  return { inv, card, facts };
}
