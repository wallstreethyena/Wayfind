// One taxonomy suggestion, for a cron or an operator call.
// CRON_SECRET required. WAYFIND_TAXONOMY_SUGGEST must be exactly "on"
// or this route does not call OpenAI and does not write. A suggestion
// lands in wf_taxonomy_suggestions as needs_review. It does not change
// a place card, an event, or a guide.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { suggestTaxonomy, taxonomySuggestEnabled } from "../../../../lib/taxonomySuggest.js";

function json(body, status = 200) {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

export async function POST(req) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") || "";
  if (!secret || auth !== "Bearer " + secret) return json({ error: "unauthorized" }, 401);
  if (!taxonomySuggestEnabled()) return json({ ok: true, skipped: "flag_off", called: false });
  let body = null;
  try { body = await req.json(); } catch { return json({ ok: false, reason: "invalid_item", called: false }, 400); }
  const out = await suggestTaxonomy(body);
  return json(out, out.ok ? 200 : 400);
}
