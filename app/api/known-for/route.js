import { readPlaceCardCopy } from "../../../lib/readPlaceCardCopy.js";

import { cgetMany } from "../../../lib/serverCache.js";

export const runtime = "nodejs";

export async function POST(req) {
  const body = await req.json().catch(() => null);
  const ids = Array.isArray(body?.ids) ? body.ids.map(id => String(id || "").trim()).filter(Boolean).slice(0, 40) : [];
  const { verifiedRows, ...result } = await readPlaceCardCopy(ids);
  if (body?.includeSavedSummary === true) {
    const missing = ids.filter(id => !result.lines[id]);
    const cached = await cgetMany(missing.map(id => "cardsum1|" + id));
    for (const id of missing) {
      const summary = cached.get("cardsum1|" + id)?.v;
      if (summary?.card_line_1 && summary.card_line_2) {
        result.lines[id] = summary.card_line_1;
        (result.tiers ||= {})[id] = "known";
      }
    }
    result.found = Object.keys(result.lines).length;
  }
  return Response.json(result);
}
