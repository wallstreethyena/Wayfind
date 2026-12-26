// lib/howItWorksMap.js: the data contract and geometry for the 3D map on
// /how-it-works (owner ask 2026-12-23: "a premium front end page with
// professional 3d animation explaining how gowayfind works").
//
// THE MAP IS MADE OF REAL PLACES. Every glowing dot is one grid cell (about
// 2.5 km across) that holds at least one live Florida place in wf_inventory.
// The page says "every dot is a real place on Wayfind", so nothing here may
// add a decorative or invented point: no data means no dots, and the page
// keeps its poster instead. The red dots in the "closed places come off" beat
// are the real rows that are closed or removed, never a random sample.
//
// Pure functions only (no React, no three.js, no database), so the API route,
// the browser scene and scripts/test-how-it-works.mjs all share one contract.

export const HIW_DATA_VERSION = 1;

// Florida's box (matches lib/floridaMap.js) and the grid the API bins into.
export const FL_BOX = { west: -87.7, east: -79.8, south: 24.4, north: 31.1 };
export const HIW_GRID_DEG = 0.025;

// Category order is part of the wire format: index into this list.
export const HIW_CATEGORIES = [
  { key: "food", label: "Food & drink", color: "#FF8A3D" },
  { key: "attractions", label: "Things to do", color: "#FFC93C" },
  { key: "nightlife", label: "Nightlife", color: "#FF4FA3" },
  { key: "shopping", label: "Shopping", color: "#B57BFF" },
  { key: "hotels", label: "Hotels", color: "#5AB0FF" },
  { key: "beach", label: "Beaches", color: "#3EE6C8" },
];
const CAT_INDEX = new Map(HIW_CATEGORIES.map((c, i) => [c.key, i]));
CAT_INDEX.set("activities", 1); // a handful of legacy rows

export function categoryIndex(raw) {
  const key = String(raw || "").trim().toLowerCase();
  return CAT_INDEX.has(key) ? CAT_INDEX.get(key) : 1;
}

// Outdoor kinds dim under the rain beat ("the weather reshapes the list").
export const HIW_OUTDOOR = new Set([1, 5]);

// The night map's light colors (cinematic redesign, owner note 2026-12-26:
// "needs to look cinematic", neon read as toy-like). Each kind keeps its own
// hue, mixed toward warm sodium streetlight so the state reads like a real
// night photo from above. The legend on the page uses these same colors.
const SODIUM = [255, 214, 160];
const LIGHT_MIX = 0.55;
function hexRgb(hex) {
  const n = parseInt(String(hex).replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function hiwLightRgb(catIndex) {
  const c = HIW_CATEGORIES[catIndex] || HIW_CATEGORIES[1];
  const k = hexRgb(c.color);
  return SODIUM.map((s, i) => Math.round(s * (1 - LIGHT_MIX) + k[i] * LIGHT_MIX));
}
export function hiwLightColor(catIndex) {
  return "#" + hiwLightRgb(catIndex).map((v) => v.toString(16).padStart(2, "0")).join("");
}

// ── Scene projection ─────────────────────────────────────────────────────────
// Equirectangular around the state's middle, east-west shrunk by cos(lat) so
// the peninsula keeps its true shape. 1 degree of latitude = HIW_SCALE units.
// North is -z (three.js looks down -z), east is +x.
export const HIW_SCALE = 10;
export const HIW_ORIGIN = { lng: -83.75, lat: 27.75 };
const COS = Math.cos((HIW_ORIGIN.lat * Math.PI) / 180);

export function projectLngLat(lng, lat) {
  return {
    x: (lng - HIW_ORIGIN.lng) * COS * HIW_SCALE,
    z: (HIW_ORIGIN.lat - lat) * HIW_SCALE,
  };
}

export function inFlorida(lat, lng) {
  const la = Number(lat), lo = Number(lng);
  return Number.isFinite(la) && Number.isFinite(lo)
    && la >= FL_BOX.south && la <= FL_BOX.north && lo >= FL_BOX.west && lo <= FL_BOX.east;
}

export function cellOf(lat, lng) {
  return {
    gx: Math.floor((Number(lng) - FL_BOX.west) / HIW_GRID_DEG),
    gy: Math.floor((Number(lat) - FL_BOX.south) / HIW_GRID_DEG),
  };
}

export function cellCenter(gx, gy) {
  return {
    lng: FL_BOX.west + (gx + 0.5) * HIW_GRID_DEG,
    lat: FL_BOX.south + (gy + 0.5) * HIW_GRID_DEG,
  };
}

// ── Building the payload (server) ────────────────────────────────────────────
// rows: { lat, lng, category, status, excluded, score } where score is the
// canonical Wayfind Score (0-100) or null. Live = OPERATIONAL and not excluded.
export function buildHiwPayload(rows, { updated = null } = {}) {
  const cells = new Map();
  const removed = new Map();
  let total = 0;
  let removedCount = 0;
  for (const row of rows || []) {
    if (!row || !inFlorida(row.lat, row.lng)) continue;
    const { gx, gy } = cellOf(row.lat, row.lng);
    const key = gx * 1000 + gy;
    const live = row.status === "OPERATIONAL" && row.excluded !== true;
    if (!live) {
      removedCount += 1;
      if (!removed.has(key)) removed.set(key, [gx, gy]);
      continue;
    }
    total += 1;
    let cell = cells.get(key);
    if (!cell) {
      cell = { gx, gy, n: 0, cats: [0, 0, 0, 0, 0, 0], score: 0 };
      cells.set(key, cell);
    }
    cell.n += 1;
    cell.cats[categoryIndex(row.category)] += 1;
    const s = Number(row.score);
    if (Number.isFinite(s) && s > cell.score) cell.score = Math.max(0, Math.min(100, Math.round(s)));
  }
  const flat = [];
  for (const cell of [...cells.values()].sort((a, b) => (a.gy - b.gy) || (a.gx - b.gx))) {
    let cat = 0;
    for (let i = 1; i < cell.cats.length; i += 1) if (cell.cats[i] > cell.cats[cat]) cat = i;
    flat.push(cell.gx, cell.gy, cell.n, cat, cell.score);
  }
  const removedFlat = [];
  for (const [gx, gy] of removed.values()) removedFlat.push(gx, gy);
  return { v: HIW_DATA_VERSION, grid: HIW_GRID_DEG, total, removedCount, cells: flat, removed: removedFlat, updated };
}

// ── Reading the payload (browser) ────────────────────────────────────────────
export function decodeHiwPayload(payload) {
  if (!payload || payload.v !== HIW_DATA_VERSION || !Array.isArray(payload.cells) || payload.cells.length % 5) return null;
  const cells = [];
  for (let i = 0; i < payload.cells.length; i += 5) {
    const [gx, gy, n, cat, score] = payload.cells.slice(i, i + 5);
    if (![gx, gy, n, cat, score].every(Number.isFinite) || cat < 0 || cat >= HIW_CATEGORIES.length) return null;
    const { lng, lat } = cellCenter(gx, gy);
    const { x, z } = projectLngLat(lng, lat);
    cells.push({ gx, gy, n, cat, score, lng, lat, x, z });
  }
  const removed = [];
  const r = Array.isArray(payload.removed) ? payload.removed : [];
  for (let i = 0; i + 1 < r.length; i += 2) {
    const { lng, lat } = cellCenter(r[i], r[i + 1]);
    const { x, z } = projectLngLat(lng, lat);
    removed.push({ lng, lat, x, z });
  }
  return { cells, removed, total: Number(payload.total) || 0 };
}

// ── The focus city and the three day-plan stops ──────────────────────────────
// Tampa Bay: the region the owner lives in, and dense enough on every kind.
export const HIW_FOCUS = { lng: -82.55, lat: 27.72, radiusDeg: 0.55 };

// The plan beat draws a route through three real cells near the focus: the
// best scored "things to do" cell, then food, then a beach (falling back to
// nightlife). Returns [] when the data cannot honestly fill the three stops.
export function pickPlanStops(cells, focus = HIW_FOCUS) {
  const near = (cells || []).filter((c) => Math.hypot(c.lng - focus.lng, c.lat - focus.lat) <= focus.radiusDeg && c.score > 0);
  const best = (cat, avoid) => near
    .filter((c) => c.cat === cat && !avoid.includes(c))
    .sort((a, b) => (b.score - a.score) || (b.n - a.n))[0] || null;
  const morning = best(1, []);
  const lunch = best(0, [morning]);
  const sunset = best(5, [morning, lunch]) || best(2, [morning, lunch]);
  if (!morning || !lunch || !sunset) return [];
  return [
    { cell: morning, label: "Morning", kind: "Things to do" },
    { cell: lunch, label: "Lunch", kind: "Food & drink" },
    { cell: sunset, label: sunset.cat === 5 ? "Sunset" : "Night out", kind: HIW_CATEGORIES[sunset.cat].label },
  ];
}

// Pillar height for a Wayfind Score (0-100). Only proven, high scores rise;
// the curve exaggerates the top so the best stand out from across the state.
export function pillarHeight(score) {
  const s = Number(score);
  if (!Number.isFinite(s) || s < 90) return 0;
  const t = Math.min(1, (s - 90) / 8);
  return 0.35 + Math.pow(t, 2.2) * 7.65;
}
