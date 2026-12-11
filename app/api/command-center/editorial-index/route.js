// /api/command-center/editorial-index — owner-only fact-check queue for the
// Florida Experiences Editorial Index (lib/editorialIndex.js).
//
// Every record carries last_verified = null until a person checks it, so every
// record reads "needs fact-check" here, with why it is or is not on the site
// and the nightly re-check alerts (wf_editorial_index_watch). Read only.
// Locked like the AI board: middleware same-origin + rate limit, then
// requireOwner() before any read; the table is RLS-locked, service role only.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

import { requireOwner } from "../../../../lib/commandCenter/auth.js";
import { jsonNoStore } from "../../../../lib/commandCenter/respond.js";
import { factCheckRows, publishedGuides, guidePath } from "../../../../lib/editorialIndex.js";
import { sbEnv } from "../../../../lib/serverCache.js";

async function readAlerts() {
  const s = sbEnv();
  if (!s) return { ok: false, reason: "storage_not_configured", rows: [] };
  try {
    const r = await fetch(`${s.url}/rest/v1/wf_editorial_index_watch?select=url,venue_id,kind,alert,alert_at,last_checked_at,last_outcome,http_status&alert=not.is.null&order=alert_at.desc&limit=200`, {
      headers: { apikey: s.key, Authorization: "Bearer " + s.key }, cache: "no-store",
    });
    if (!r.ok) return { ok: false, reason: `HTTP ${r.status}`, rows: [] };
    return { ok: true, rows: await r.json() };
  } catch {
    return { ok: false, reason: "unreachable", rows: [] };
  }
}

export async function GET(req, ctx) {
  const opts = ctx && ctx.opts && typeof ctx.opts === "object" ? ctx.opts : {};
  const gate = await requireOwner(req, opts.authOpts);
  if (!gate.ok) return jsonNoStore(gate.body, gate.status);
  const rows = factCheckRows();
  const alerts = await readAlerts();
  return jsonNoStore({
    ok: true,
    summary: {
      records: rows.length,
      needsFactCheck: rows.filter((r) => r.needsFactCheck).length,
      listed: rows.filter((r) => r.listing).length,
      cards: rows.filter((r) => r.card).length,
      pages: publishedGuides().map((g) => guidePath(g)),
    },
    rows,
    alerts,
    fetchedAt: new Date().toISOString(),
  });
}
