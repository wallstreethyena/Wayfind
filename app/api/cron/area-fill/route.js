// app/api/cron/area-fill/route.js - the owner-approved, one-off fill of thin towns.
//
// Owner decision 2026-12-12 ("lets fill these"): lib/areaFill.js lists the towns.
// Each run handles ONE town: eight Text Search requests (FILL_QUERIES), then the
// places that are new to wf_inventory are added through wf_add_inventory_place
// (existing rows are never touched, so nothing already stored is overwritten).
// Which town: the run's ten-minute slot, so a schedule of every 10 minutes
// visits all twelve in two hours. A town can also be named with ?town=<slug>.
// Not scheduled: the 2026-12-12 run used a temporary vercel.json cron (#3511,
// removed after the run). A future approved run re-adds a bounded schedule.
//
// Spend: OFF BY DEFAULT. Every Text Search request takes one grant from its own
// ledger row (text_enterprise_fill, lib/spendGate.js) and needs both
//   AREA_FILL_ON=1
//   AREA_FILL_MONTH_CAP=<positive integer>
// Text Search Enterprise has 1,000 free requests a month and nothing else used
// that SKU in December 2026, so a cap of 96 (12 towns x 8) stays in the free line.
// WAYFIND_GATE=shut still means zero calls.
export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";
import { createClient } from "@supabase/supabase-js";
import { gateShut, spendAllowCapped, refundToLedger, areaFillCap, AREA_FILL_SKU, runWithTraffic, TRAFFIC } from "../../../../lib/spendGate";
import { FILL_TOWNS, FILL_QUERIES, FILL_FIELD_MASK, fillRequestBody, fillCandidates } from "../../../../lib/areaFill.js";
import { placeDiscoveryRef } from "../../../../lib/discoveryRef.js";
import { classifyProviderFailure, breakerOpen, tripBreaker, breakerCooldownMs } from "../../../../lib/providerHealth.js";
import { recordPulse } from "../../../../lib/jobPulse";
import { jobCannotRun, jobFailed } from "../../../../lib/jobFail";

const BREAKER = "google_places_text";

// BACKGROUND: a cron job, never a person waiting. Its SKU is not visitor-shared.
export async function GET(req) {
  return runWithTraffic(TRAFFIC.BACKGROUND, () => runAreaFill(req));
}

async function runAreaFill(req) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") || "";
  if (!secret || auth !== "Bearer " + secret) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (gateShut()) {
    await recordPulse("area-fill", { attempted: 0, succeeded: 0, failed: 0, note: "gate shut: no paid lookups" });
    return Response.json({ skipped: "gate shut", gate: "shut" });
  }
  const cap = areaFillCap();
  if (cap == null) {
    await recordPulse("area-fill", { attempted: 0, succeeded: 0, failed: 0, note: "off: owner switch not set (expected outside an approved run)" });
    return Response.json({ ok: true, skipped: "off (AREA_FILL_ON=1 and AREA_FILL_MONTH_CAP are both required)" });
  }
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const svc = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const gkey = (process.env.GOOGLE_MAPS_SERVER_KEY || "").trim();
  if (!url || !svc) return jobCannotRun("area-fill", "SUPABASE_SERVICE_ROLE_KEY or NEXT_PUBLIC_SUPABASE_URL is missing");
  if (!gkey) return jobCannotRun("area-fill", "GOOGLE_MAPS_SERVER_KEY is missing");
  const open = await breakerOpen(BREAKER);
  if (open) {
    await recordPulse("area-fill", { attempted: 0, succeeded: 0, failed: 0, note: `${open.kind}: breaker open, skipped` });
    return Response.json({ skipped: "breaker open", kind: open.kind });
  }

  const u = new URL(req.url);
  const named = u.searchParams.get("town");
  const slot = Math.floor(Date.now() / 600000) % FILL_TOWNS.length;
  const town = named ? FILL_TOWNS.find((t) => t.slug === named) : FILL_TOWNS[slot];
  if (!town) return jobCannotRun("area-fill", `unknown town "${String(named).slice(0, 40)}"`);

  const results = [];
  let requests = 0, denied = null, capped = false;
  for (const query of FILL_QUERIES) {
    if (!(await spendAllowCapped(AREA_FILL_SKU, cap))) { capped = true; break; }
    requests++;
    let r;
    try {
      r = await fetch("https://places.googleapis.com/v1/places:searchText", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Goog-Api-Key": gkey, "X-Goog-FieldMask": FILL_FIELD_MASK },
        body: JSON.stringify(fillRequestBody(town, query)),
        signal: AbortSignal.timeout(8000),
        cache: "no-store",
      });
    } catch {
      await refundToLedger(AREA_FILL_SKU, 1);
      continue;
    }
    if (!r.ok) {
      const body = await r.text().catch(() => "");
      if (r.status >= 400 && r.status < 500) await refundToLedger(AREA_FILL_SKU, 1);
      const kind = classifyProviderFailure(r.status, body);
      if (kind) {
        denied = { status: r.status, kind };
        await tripBreaker(BREAKER, kind, "google " + r.status, breakerCooldownMs(kind, r.status, body));
        break;
      }
      continue;
    }
    const d = await r.json().catch(() => ({}));
    results.push({ places: d.places || [], cat: query.cat });
  }

  const db = createClient(url, svc, { auth: { persistSession: false } });
  const ids = [...new Set(results.flatMap((x) => (x.places || []).map((p) => p && p.id).filter(Boolean)))];
  const existing = new Set();
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db.from("wf_inventory").select("place_id").in("place_id", ids.slice(i, i + 200));
    if (error) return jobFailed("area-fill", "existing-row check failed: " + error.message);
    for (const row of data || []) existing.add(row.place_id);
  }
  const rows = fillCandidates(town, results, existing);

  let added = 0, failed = 0;
  for (const row of rows) {
    const { hasPhoto, ...args } = row;
    const { error } = await db.rpc("wf_add_inventory_place", args);
    if (error) { failed++; continue; }
    added++;
    if (hasPhoto) await db.from("wf_inventory").update({ photo_ref: placeDiscoveryRef(row.p_place_id) }).eq("place_id", row.p_place_id).is("photo_ref", null);
  }

  const rated = rows.filter((x) => x.p_rating != null && x.p_reviews >= 15).length;
  const note = `${town.name}: ${requests} searches, ${existing.size} already stored, ${added} added (${rated} rated 15+), ${failed} failed${capped ? ", monthly cap reached" : ""}`;
  if (denied) return jobFailed("area-fill", `${denied.kind}: google ${denied.status} on text search, run stopped`, { attempted: requests, succeeded: added });
  await recordPulse("area-fill", { attempted: rows.length, succeeded: added, failed, note: note.slice(0, 200) });
  return Response.json({ ok: true, town: town.slug, requests, existing: existing.size, added, rated, failed, capped, cap });
}
