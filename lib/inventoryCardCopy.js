import { knownForLine } from "./knownFor.js";
import { fetchDeadline } from "./fetchDeadline.js";

// The same location can appear on several lists. Resolve its stored copy by
// place ID, once per batch, so branches of a chain cannot borrow each other's text.
export async function inventoryCardCopy(ids, url, anon) {
  const inv = {}, card = {};
  if (!ids.length || !url || !anon) return { inv, card };
  const filter = [...new Set(ids)].map(id => '"' + encodeURIComponent(id) + '"').join(",");
  const fields = "place_id,editorial,name,whyGo:editorial_card->>whyGo,bestFor:editorial_card->>bestFor";
  try {
    const response = await fetchDeadline(url + "/rest/v1/wf_inventory?select=" + fields
      + "&or=(editorial.not.is.null,editorial_card.not.is.null)&place_id=in.(" + filter + ")", {
      headers: { apikey: anon, Authorization: "Bearer " + anon },
      next: { revalidate: 3600 },
    });
    if (!response.ok) return { inv, card };
    for (const row of await response.json()) {
      if (!row?.place_id) continue;
      const line = String(row.editorial || "").trim();
      if (line.length >= 24) inv[row.place_id] = line;
      const why = knownForLine({ place_id: row.place_id, name: row.name, hook: row.whyGo, why_here: row.bestFor });
      if (why) card[row.place_id] = why;
    }
  } catch { /* Keep any already available copy if the inventory read fails. */ }
  return { inv, card };
}
