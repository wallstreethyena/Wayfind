// scripts/check-photo-denylist.mjs — A REVIEWED WRONG PHOTO NEVER REACHES A PLACE CARD.
//
// Owner rule (2026-12-24): a place card shows a real, rights cleared photo of
// that exact place, or the designed no-photo tile. The 2026-12-24 photo audit
// found 340 place card rows breaking it (another business's sign, a stock
// library file, a promo flyer, a generic sunset, one photo on two businesses).
// Those photos live in the database, so data/photo-denylist.json is the one
// reviewed list and lib/photoDenylist.js drops them at every central place
// photo read point. This guard proves, by behaviour:
//   1. the list loads, every entry is a path with a problem and a reason;
//   2. the helper refuses every listed path for its place (origin and query
//      ignored), a place-scoped entry only for its places, and passes a
//      control photo;
//   3. each central read point (the card list mapper, the place page identity
//      read, the place page gallery, the /api/photo owned lane, the owned and
//      Night Out pools, the landing mapper) drops a denied photo and keeps the
//      control, so the card falls back to its next real photo;
//   4. MUTATION: the same read points loaded with a no-op filter (the filter
//      removed) fail step 3, so this guard cannot pass on a read point that
//      stopped filtering.
//   5. a saved Google visitor photo of a listed place is never served, never
//      bought again, and nothing is deleted (section 4b).
// Also: lib/photoDenylist.js stays out of every "use client" module graph.
import fs from "node:fs";
import path from "node:path";
import { register } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let failures = 0;
let assertions = 0;
const ok = (cond, msg) => { assertions += 1; if (!cond) { failures += 1; console.error("  FAIL " + msg); } };

// ── 1. The list ──────────────────────────────────────────────────────────────
const doc = JSON.parse(fs.readFileSync(path.join(ROOT, "data/photo-denylist.json"), "utf8"));
const entries = Object.entries(doc.photos || {});
ok(entries.length >= 300, `denylist holds the reviewed audit rows (${entries.length})`);
ok(typeof doc.rule === "string" && doc.rule.length > 40, "denylist states its rule");
const PROBLEMS = new Set(["wrong_place", "wrong_subject", "stand_in_or_stock", "generic_category", "reused_across_places", "broken_or_missing_file"]);
for (const [p, e] of entries) {
  ok(p.startsWith("/") && !/[?#]/.test(p) && !/^\/\//.test(p), `entry is a bare path: ${p}`);
  ok(e && PROBLEMS.has(e.problem), `entry has a known problem type: ${p}`);
  ok(e && typeof e.why === "string" && e.why.trim().length > 10, `entry has a reason: ${p}`);
  ok(e && (typeof e.place === "string" && e.place || Array.isArray(e.places) && e.places.length), `entry names its place: ${p}`);
  if (e && typeof e.place === "string" && p.includes("/place-photos/") && !Array.isArray(e.places)) {
    ok(p.includes(e.place), `place specific path carries its place id: ${p}`);
  }
  if (e && e.prefix === true) {
    ok(/^\/storage\/v1\/object\/public\/place-photos\/[A-Za-z0-9_-]{10,}\/[a-f0-9]{3,}$/.test(p) && p.includes(e.place), `prefix entry stays inside one place folder: ${p}`);
  }
}

// ── 2. The helper ────────────────────────────────────────────────────────────
const helper = await import("../lib/photoDenylist.js");
const placeOf = (e) => e.place || e.places[0];
for (const [p, e] of entries) {
  ok(helper.isDeniedPhoto(p, placeOf(e)), `helper refuses ${p}`);
  ok(helper.isDeniedPhoto("https://gowayfind.com" + p + "?w=800#x", placeOf(e)), `helper refuses ${p} with origin and query`);
  if (Array.isArray(e.places)) ok(!helper.isDeniedPhoto(p, "ChIJsomeOtherPlaceId"), `scoped entry stays on its places: ${p}`);
  if (e.prefix === true) {
    ok(helper.isDeniedPhoto(p + "0123456789abcdef.jpg", e.place), `prefix entry refuses the full stored name: ${p}`);
    ok(!helper.isDeniedPhoto(p.replace(/\/[a-f0-9]+$/, "/zz") + ".jpg", e.place), `prefix entry keeps another file in the folder: ${p}`);
  }
}
const CONTROL = "/place-photos/batch-2026-12-24-control/ChIJcontrolPlace000/of_control.jpg";
ok(!helper.isDeniedPhoto(CONTROL, "ChIJcontrolPlace000"), "control photo passes the helper");
ok(!helper.isDeniedPhoto("", "x") && !helper.isDeniedPhoto(null, "x"), "empty src is not denied");
ok(helper.deniedPhotoCount() === entries.length, "helper loads every entry");
// Columbia Restaurant Sarasota holds Ybor City photos under its own folder.
// The Tampa Ybor card stores the same file names under a different place id
// and must keep serving them.
const SARASOTA_COLUMBIA = "ChIJaTQEjpFqw4gRnHJU2Klfw0o";
const TAMPA_COLUMBIA = "ChIJz8e7TVLEwogRBeybvscHnD4";
for (const file of ["af21bc81479ddfe15bc605c1.jpg", "d60991992ff1d51261b24436.jpg", "7c90529f4c2a05615577d40d.jpg", "07a3c521ff6c51c89802d3f1.jpg"]) {
  const sarasota = `/storage/v1/object/public/place-photos/${SARASOTA_COLUMBIA}/${file}`;
  const tampa = `https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/object/public/place-photos/${TAMPA_COLUMBIA}/${file}`;
  ok(helper.isDeniedPhoto(sarasota, SARASOTA_COLUMBIA), `Sarasota Columbia Ybor photo is denied: ${file}`);
  ok(!helper.isDeniedPhoto(tampa, TAMPA_COLUMBIA), `Tampa Ybor Columbia keeps its own photo: ${file}`);
}
const SNOWCAT_POSTER = "/place-photos/batch-2026-11-18-creators/snowcat-ridge-dade-city/cp_452dfa740dd5a48a.jpg";
ok(helper.isDeniedPhoto(SNOWCAT_POSTER, "wfadd_snowcat_ridge_dade_city"), "unlicensed Snowcat Ridge poster is denied on the Wayfind place id");
ok(helper.isDeniedPhoto("https://snowcatridge.com/wp-content/uploads/2021/11/SS_1.jpg", "wfadd_snowcat_ridge_dade_city"), "unlicensed Snowcat Ridge official-site cover is denied");
ok(!helper.isDeniedPhoto(SNOWCAT_POSTER, "ChIJsomeOtherPlaceId"), "Snowcat Ridge poster denial stays on Snowcat place ids");

// ── 3. Read points ───────────────────────────────────────────────────────────
// A sample across every problem type and both storage kinds (repo files and
// Supabase storage), plus a scoped remote file, keeps the run fast while each
// read point still sees every shape. Step 2 already covers every entry.
const byKind = new Map();
for (const [p, e] of entries) {
  const kind = e.problem + "|" + (p.startsWith("/place-photos/") ? "repo" : p.startsWith("/storage/") ? "storage" : "remote");
  if (!byKind.has(kind)) byKind.set(kind, []);
  if (byKind.get(kind).length < 3) byKind.get(kind).push([p, e]);
}
const SAMPLE = [...byKind.values()].flat();
const hostFor = (p) => p.startsWith("/storage/") ? "https://gbhtoehdxkzjsmmkisgu.supabase.co" : (p.startsWith("/place-photos/") ? "" : "https://venue.example.com");
const urlFor = (p) => hostFor(p) + p;
const CONTROL_URL = CONTROL;

function fakeRow(placeId, denied, deniedAt) {
  const gallery = [
    { url: denied, attribution_text: "Bad credit", attribution_url: "https://example.com/bad", license: "CC BY 4.0", source: "wikimedia_commons" },
    { url: CONTROL_URL, attribution_text: "Good credit", attribution_url: "https://example.com/good", license: "CC BY 4.0", source: "wikimedia_commons" },
  ];
  const signals = deniedAt === "cover"
    ? { photo_url: denied, photos: [denied, CONTROL_URL], photo_gallery: gallery, rating: 4.5, reviews: 100 }
    : { photos: [denied, CONTROL_URL], photo_gallery: gallery, christmas_photo_gallery: [{ url: denied, christmas_keys: ["x"] }], rating: 4.5, reviews: 100 };
  return { place_id: placeId, name: "Control Place", lat: 27.3, lng: -82.5, category: "food", status: "OPERATIONAL", signals };
}

const seen = (value, url) => JSON.stringify(value === undefined ? null : value).includes(JSON.stringify(url).slice(1, -1));

async function checkReadPoints(mods, label) {
  let missed = 0;
  const local = (cond, msg) => { if (!cond) missed += 1; if (label === "real") ok(cond, msg); };
  const { invRowToPlace } = mods.inventoryServe;
  const { assemblePlaceDetailPhotos } = mods.placeDetailGallery;
  const { ownedEntryFromRow } = mods.placePhotoServe;
  const { rowToOwnedPlace } = mods.ownedPool;
  const { rowToNightOutPlace } = mods.nightOutPool;
  const { invPlaceToLanding } = mods.landingInventory;
  const { getInventoryIdentity } = mods.inventoryIdentity;
  const origin = { lat: 27.3, lng: -82.5 };
  for (const [p, e] of SAMPLE) {
    const placeId = placeOf(e);
    const denied = urlFor(p);
    for (const at of ["cover", "gallery"]) {
      const row = fakeRow(placeId, denied, at);
      const card = invRowToPlace(row);
      local(!seen(card, denied) && seen(card, CONTROL_URL), `[${at}] invRowToPlace drops ${p} and keeps the control`);

      const rail = assemblePlaceDetailPhotos({ placeId, name: row.name, coverSrc: row.signals.photo_url || "", signals: row.signals, vaultEntries: [{ url: denied }, { url: CONTROL_URL }] });
      local(Array.isArray(rail) && rail.length > 0 && !seen(rail, denied) && seen(rail, CONTROL_URL), `[${at}] place page gallery drops ${p} and keeps the control`);

      const owned = ownedEntryFromRow({ signals: row.signals, photo_ref: null }, placeId);
      local(owned && owned.url === CONTROL_URL, `[${at}] /api/photo owned lane answers the control, not ${p}`);

      const pool = rowToOwnedPlace(row, origin);
      local(pool && !seen(pool, denied), `[${at}] owned pool card drops ${p}`);
      const night = rowToNightOutPlace(row, origin);
      local(night && !seen(night, denied), `[${at}] Night Out card drops ${p}`);

      const landing = invPlaceToLanding({ ...row, id: placeId, photo_url: at === "cover" ? denied : undefined });
      local(landing && !seen(landing, denied) && seen(landing, CONTROL_URL), `[${at}] landing card drops ${p} and keeps the control`);

      const realFetch = globalThis.fetch;
      globalThis.fetch = async () => new Response(JSON.stringify([row]), { status: 200, headers: { "content-type": "application/json" } });
      let identity = null;
      try { identity = await getInventoryIdentity(placeId); } finally { globalThis.fetch = realFetch; }
      local(identity && !seen(identity.signals, denied) && seen(identity.signals, CONTROL_URL), `[${at}] place page identity drops ${p} and keeps the control`);
    }
  }
  return missed;
}

process.env.SUPABASE_URL = "https://wayfind-guard-photo-denylist.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY = "guard-photo-denylist-service-role-key";

const load = (q) => Promise.all([
  "inventoryServe", "placeDetailGallery", "placePhotoServe", "ownedPool", "nightOutPool", "landingInventory", "inventoryIdentity",
].map(async (name) => [name, await import(pathToFileURL(path.join(ROOT, "lib", name + ".js")).href + q)])).then(Object.fromEntries);

const realMissed = await checkReadPoints(await load(""), "real");
ok(realMissed === 0, `every read point drops every sampled denied photo (${realMissed} missed)`);

// ── 4. Mutation: the same read points with the filter removed must fail ─────
const MUTANT = `export const photoDenylistPath = (s) => String(s || "");
export const isDeniedPhoto = () => false;
export const deniedPhotoReason = () => null;
export const deniedPhotoCount = () => 0;
export const withoutDeniedPhotoList = (l) => l;
export const withoutDeniedSignals = (s) => s;
export const withoutDeniedPhotos = (r) => r;`;
register("data:text/javascript," + encodeURIComponent(`
const MUTANT = ${JSON.stringify("data:text/javascript," + encodeURIComponent(MUTANT))};
export async function resolve(specifier, context, next) {
  if (context.parentURL && context.parentURL.includes("photo-denylist-mutant") && /photoDenylist\\.js$/.test(specifier)) {
    return { url: MUTANT, shortCircuit: true };
  }
  return next(specifier, context);
}`));
const mutants = await load("?photo-denylist-mutant");
for (const name of Object.keys(mutants)) {
  const single = { ...(await load("")), [name]: mutants[name] };
  const missed = await checkReadPoints(single, "mutant");
  ok(missed > 0, `mutation: ${name} without the filter is caught (${missed} misses)`);
}

// ── 4b. A saved Google visitor photo ─────────────────────────────────────────
// Keke's Breakfast Cafe in Tampa (2027-01-01) opened the restaurants page with
// a visitor's picture of a Buccaneers bus stop. Those photos live in
// wf_google_photo_store, not on the place row, so the store itself must refuse
// a listed place: no photo, no bytes, no second purchase, and nothing deleted.
const KEKES_TAMPA = "ChIJC4qBgvHHwogRpobL5gaayiQ";
const STORED_CONTROL = "ChIJcontrolPlace000";
const HASH64 = "a".repeat(64);
const storedRow = (id) => ({ place_id: id, state: "ready", storage_path: `${id}/7fcd08eb-7421-4777-9298-f5f91ccb973e/${HASH64}`, version: HASH64,
  credit: { name: "Visitor", uri: null, mapsUri: null, authors: [{ name: "Visitor", uri: null, photoUri: null }] }, width: 1280, height: 960, bytes: 1000, content_type: "image/jpeg" });
ok(helper.isDeniedPhoto(`/api/photo/stored/${KEKES_TAMPA}?v=${HASH64}`, KEKES_TAMPA), "Keke's Tampa bus stop photo is on the list");
async function checkStored(store, ready) {
  const calls = [];
  const deps = { env: { SUPABASE_URL: "https://store-fixture.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "fixture" }, fetchImpl: async (url, init = {}) => {
    const u = new URL(url); const method = init.method || "GET"; calls.push(method + " " + u.pathname);
    const id = (u.searchParams.get("place_id") || "").replace(/^eq\./, "") || (init.body ? JSON.parse(init.body).p_place_id : "");
    const row = storedRow(id);
    return new Response(JSON.stringify(u.pathname.includes("/rpc/") ? { state: "ready", row } : [row]), { status: 200, headers: { "content-type": "application/json" } });
  } };
  const out = [];
  const t = (cond, msg) => out.push([!!cond, msg]);
  t(await store.readStoredGooglePhoto(KEKES_TAMPA, deps) === null, "a listed place's saved Google photo is never read out");
  t(store.storedGooglePhotoFromRow(storedRow(KEKES_TAMPA)) === null, "a listed place's saved Google photo never reaches the map");
  t(await store.readStoredGooglePhotoBytes({ placeId: KEKES_TAMPA, version: HASH64 }, deps) === null, "the old address of a listed photo serves no picture");
  const before = calls.length;
  t((await store.claimGooglePhotoStore(KEKES_TAMPA, deps)).state === "removed" && calls.length === before, "a listed photo is never bought again and its row is not touched");
  t(!calls.some((c) => c.startsWith("DELETE")), "refusing a photo deletes nothing");
  t((await store.readStoredGooglePhoto(STORED_CONTROL, deps))?.version === HASH64, "another place keeps its saved Google photo");
  t((await store.claimGooglePhotoStore(STORED_CONTROL, deps)).state === "ready", "another place's saved photo still answers a claim");
  const ids = await ready.storedPhotoIds([KEKES_TAMPA, STORED_CONTROL], { env: { url: "https://store-fixture.supabase.co", key: "fixture" },
    fetchImpl: async (url) => new Response(JSON.stringify(url.includes("wf_google_photo_store") ? [{ place_id: KEKES_TAMPA }, { place_id: STORED_CONTROL }] : []), { status: 200 }) });
  t(!ids.has(KEKES_TAMPA) && ids.has(STORED_CONTROL), "a photo-only town does not count a listed photo as ready");
  return out;
}
const loadStore = (q) => Promise.all(["googlePhotoStore", "landingPhotoReady"].map((n) => import(pathToFileURL(path.join(ROOT, "lib", n + ".js")).href + q)));
const [realStore, realReady] = await loadStore("");
for (const [cond, msg] of await checkStored(realStore, realReady)) ok(cond, msg);
const [mutStore, mutReady] = await loadStore("?photo-denylist-mutant");
ok((await checkStored(mutStore, realReady)).some(([cond]) => !cond), "mutation: the saved photo store without the filter is caught");
ok((await checkStored(realStore, mutReady)).some(([cond]) => !cond), "mutation: the photo-ready list without the filter is caught");

// ── 5. Server only ───────────────────────────────────────────────────────────
const files = [];
const walk = (dir) => { for (const d of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
  const rel = path.join(dir, d.name);
  if (d.isDirectory()) { if (d.name !== "node_modules" && !d.name.startsWith(".")) walk(rel); }
  else if (/\.(?:m?js|jsx)$/.test(d.name)) files.push(rel);
} };
walk("app"); walk("lib");
const depCache = new Map();
function deps(rel) {
  if (depCache.has(rel)) return depCache.get(rel);
  let src = "";
  try { src = fs.readFileSync(path.join(ROOT, rel), "utf8"); } catch { depCache.set(rel, []); return []; }
  const out = [];
  const rx = /(?:import|export)\s[^'"]*?from\s*["'](\.[^"']+)["']/g;
  let m;
  while ((m = rx.exec(src))) {
    const base = path.join(path.dirname(rel), m[1]);
    for (const c of [base, base + ".js", base + ".mjs", path.join(base, "index.js")]) {
      const abs = path.join(ROOT, c);
      if (fs.existsSync(abs) && fs.statSync(abs).isFile()) { out.push(path.normalize(c)); break; }
    }
  }
  depCache.set(rel, out);
  return out;
}
const TARGET = path.normalize("lib/photoDenylist.js");
const clientHits = [];
for (const f of files) {
  if (!/^\s*["']use client["']/.test(fs.readFileSync(path.join(ROOT, f), "utf8").slice(0, 300))) continue;
  const stack = [f];
  const visited = new Set(stack);
  while (stack.length) {
    const cur = stack.pop();
    for (const d of deps(cur)) {
      if (d === TARGET) { clientHits.push(f); stack.length = 0; break; }
      if (!visited.has(d)) { visited.add(d); stack.push(d); }
    }
  }
}
ok(clientHits.length === 0, `lib/photoDenylist.js stays server only (reached from: ${clientHits.slice(0, 5).join(", ") || "none"})`);

if (failures) {
  console.error(`check-photo-denylist: FAIL — ${failures} of ${assertions} assertions failed`);
  process.exit(1);
}
console.log(`check-photo-denylist: OK, ${assertions} assertions (${entries.length} denied photos, ${SAMPLE.length} sampled through 7 read points, ${Object.keys(mutants).length} mutants caught)`);
