// lib/trendingHoursServe.js — read stored opening hours for buzz picks.
//
// Inventory already holds owned hours and regular hours. This asks for those
// columns with the public anon key and maps them through invRowToPlace, which
// is the same expiry rule the rest of inventory serve uses. No Google call.
// The patch is hours and primary type only, so a town on the row cannot
// replace the town already on the buzz pick.
import { invRowToPlace } from "./inventoryServe.js";

const ID_RX = /^[A-Za-z0-9_-]{3,200}$/;
export const TRENDING_HOURS_MAX_IDS = 12;
const READ_TIMEOUT_MS = 6000;

export function inventoryHoursEnv(env = process.env) {
  const url = String(env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = String(env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  if (!url || !key) return null;
  return { url, key };
}

export function normalizeTrendingHourIds(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (const item of raw) {
    const id = typeof item === "string" ? item.trim() : "";
    if (!ID_RX.test(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length === TRENDING_HOURS_MAX_IDS) break;
  }
  return out;
}

/** Hours fields only. Same regularOpeningHours and offset invRowToPlace emits. */
export function hoursPatchFromInventoryRow(row) {
  if (!row || typeof row.place_id !== "string" || !row.place_id) return null;
  const served = invRowToPlace(row);
  const oh = served.regularOpeningHours && typeof served.regularOpeningHours === "object"
    ? served.regularOpeningHours : null;
  const utcOffset = typeof served.utcOffsetMinutes === "number" && Number.isFinite(served.utcOffsetMinutes)
    ? served.utcOffsetMinutes : null;
  const primaryType = typeof served.primaryType === "string" && served.primaryType.trim()
    ? served.primaryType.trim() : null;
  if (!oh && utcOffset == null && !primaryType) return null;
  return {
    place_id: row.place_id,
    ...(oh ? { oh } : {}),
    ...(utcOffset != null ? { utcOffset } : {}),
    ...(primaryType ? { primaryType } : {}),
  };
}

async function defaultRead(env, path) {
  const r = await fetch(`${env.url}/rest/v1/${path}`, {
    headers: { apikey: env.key, Authorization: "Bearer " + env.key },
    cache: "no-store",
    signal: AbortSignal.timeout(READ_TIMEOUT_MS),
  });
  if (!r.ok) throw new Error("inventory hours read failed (" + r.status + ")");
  const rows = await r.json();
  if (!Array.isArray(rows)) throw new Error("inventory hours read returned a non-list");
  return rows;
}

export async function readTrendingHours(placeIds, deps = {}) {
  const ids = normalizeTrendingHourIds(placeIds);
  if (!Array.isArray(placeIds) || ids.length === 0) return { status: 400, body: { hours: [] } };
  const env = typeof deps.env === "function" ? deps.env() : (deps.env || inventoryHoursEnv());
  if (!env || !env.url || !env.key) return { status: 503, body: { hours: [] } };
  const path = "wf_inventory?select=place_id,primary_type,signals&place_id=in.(" + ids.map(encodeURIComponent).join(",") + ")";
  let rows;
  try {
    rows = await (deps.read || defaultRead)(env, path);
  } catch {
    return { status: 503, body: { hours: [] } };
  }
  const hours = [];
  for (const row of Array.isArray(rows) ? rows : []) {
    const patch = hoursPatchFromInventoryRow(row);
    if (patch) hours.push(patch);
  }
  return { status: 200, body: { hours } };
}
