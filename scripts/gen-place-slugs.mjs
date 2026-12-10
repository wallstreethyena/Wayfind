#!/usr/bin/env node
// scripts/gen-place-slugs.mjs — deterministically generates
// lib/placeSlugs.generated.js from in-repo durable place sources (Atlas
// editorial cards + GUIDES picks + owned-place-truth city enrichment +
// hermetic DB-only verified editorial snapshot in data/seo/db-place-slugs-seed.json).
//
// Purely local (no network, no Supabase, no Google). Re-run whenever new
// publish-ready Atlas cards, GUIDES picks, or DB-only seed entries are added.
//
// Invariants enforced before writing:
//   - Existing pinned slugs (starting with lummus-park-miami-beach) and
//     Stage 1 Atlas/GUIDES slugs never move.
//   - Every slug is lowercase ASCII [a-z0-9-]+, <=72 chars, collision-free,
//     and unique 1:1 with its Google place_id.
//   - National chains excluded from durable indexability (unless guide-featured)
//     and not-public places are skipped.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { atlasPlaceFor, listPublishReadyAtlasIds } from "../lib/atlasPlaceAllowlist.js";
import { guidePlaceFor, guidePlaceHasSubstantiveDetail, listGuidePlaceIds } from "../lib/guidePlaceIndex.js";
import { isNotPublicPlace } from "../lib/notPublicPlaces.js";
import { nameCarriesCity, placeCity, placeStreetName } from "../lib/placeCity.js";
import { guideExemptsChain, hasSubstantiveWayfindText, isNationalChainPlace } from "../lib/placeEligibility.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Pinned public slugs that must stay byte-identical forever.
export const PINNED_PLACE_SLUGS = Object.freeze([
  ["lummus-park-miami-beach", "ChIJ--RbNpK02YgRuBwrQraWUZQ"],
]);

const MAX_SLUG_LEN = 72;

export function slugifyPart(raw) {
  return String(raw || "")
    .replace(/[\u2122\u00ae]/g, "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2018\u2019'`]/g, "")
    .replace(/&/g, " and ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

function trimSlug(slug, maxLen = MAX_SLUG_LEN) {
  if (slug.length <= maxLen) return slug;
  const cut = slug.slice(0, maxLen);
  const lastHyphen = cut.lastIndexOf("-");
  return (lastHyphen >= 16 ? cut.slice(0, lastHyphen) : cut).replace(/-+$/, "");
}

function buildBaseSlug(name, city) {
  const nameSlug = slugifyPart(name);
  if (!nameSlug) return "";
  if (city && !nameCarriesCity(name, city)) {
    const citySlug = slugifyPart(city);
    if (citySlug && nameSlug !== citySlug && !nameSlug.endsWith("-" + citySlug)) {
      const budget = Math.max(16, MAX_SLUG_LEN - citySlug.length - 1);
      return `${trimSlug(nameSlug, budget)}-${citySlug}`;
    }
  }
  return trimSlug(nameSlug, MAX_SLUG_LEN);
}

function loadTruthCityById() {
  try {
    const raw = JSON.parse(readFileSync(path.join(ROOT, "data/owned-place-truth.json"), "utf8"));
    const places = raw && raw.places && typeof raw.places === "object" ? Object.values(raw.places) : [];
    const map = new Map();
    for (const p of places) {
      if (!p || !p.place_id) continue;
      const c = placeCity({ postal_city: p.postal_city, locality: p.locality, city: p.city });
      if (c) map.set(String(p.place_id), c);
    }
    return map;
  } catch {
    return new Map();
  }
}

function loadDbPlaceSlugsSeed() {
  const seedPath = path.join(ROOT, "data/seo/db-place-slugs-seed.json");
  if (!existsSync(seedPath)) return [];
  const raw = JSON.parse(readFileSync(seedPath, "utf8"));
  const list = Array.isArray(raw) ? raw : (Array.isArray(raw?.places) ? raw.places : []);
  return list
    .filter((p) => p && typeof p.id === "string" && p.id.trim() && typeof p.name === "string" && p.name.trim())
    .map((p) => ({
      id: p.id.trim(),
      name: p.name.trim(),
      city: typeof p.city === "string" && p.city.trim() ? p.city.trim() : null,
      street: typeof p.street === "string" && p.street.trim() ? p.street.trim() : null,
    }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

function assignBatchSlugs(records, bySlug, byId) {
  // Count base-slug occurrences so multi-location venues disambiguate cleanly.
  const baseCounts = new Map();
  for (const r of records) {
    const base = buildBaseSlug(r.name, r.city);
    if (!base) continue;
    baseCounts.set(base, (baseCounts.get(base) || 0) + 1);
  }

  for (const r of records) {
    const base = buildBaseSlug(r.name, r.city);
    if (!base) continue;

    let slug = base;
    if (((baseCounts.get(base) || 0) > 1 || bySlug.has(base)) && r.street) {
      const streetSlug = slugifyPart(r.street);
      const citySlug = r.city && !nameCarriesCity(r.name, r.city) ? slugifyPart(r.city) : "";
      const nameSlug = slugifyPart(r.name);
      if (streetSlug && !nameSlug.includes(streetSlug)) {
        const suffix = citySlug ? `-${streetSlug}-${citySlug}` : `-${streetSlug}`;
        const budget = Math.max(12, MAX_SLUG_LEN - suffix.length);
        slug = `${trimSlug(nameSlug, budget)}${suffix}`;
      }
    }

    if (bySlug.has(slug)) {
      let n = 2;
      while (bySlug.has(`${trimSlug(slug, MAX_SLUG_LEN - 3)}-${n}`)) n++;
      slug = `${trimSlug(slug, MAX_SLUG_LEN - 3)}-${n}`;
    }

    bySlug.set(slug, r.id);
    byId.set(r.id, slug);
  }
}

export function buildPlaceSlugEntries() {
  const truthCities = loadTruthCityById();
  const bySlug = new Map();
  const byId = new Map();

  for (const [slug, id] of PINNED_PLACE_SLUGS) {
    bySlug.set(slug, id);
    byId.set(id, slug);
  }

  // Stage 1: Deterministic sorted union of all non-chain publish-ready Atlas
  // cards + all substantive GUIDES picks (assigned first so existing slugs stay
  // byte-for-byte stable across DB backfills).
  const candidateIds = [...new Set([...listPublishReadyAtlasIds(), ...listGuidePlaceIds()])]
    .filter((id) => id && !isNotPublicPlace(id) && !byId.has(id))
    .sort();

  const records = [];
  for (const id of candidateIds) {
    const atlas = atlasPlaceFor(id);
    const guide = guidePlaceFor(id);
    const rawName = (atlas && atlas.name) || (guide && (guide.placeName || guide.name)) || null;
    if (!rawName) continue;
    if (isNationalChainPlace(rawName) && !guideExemptsChain(guide)) continue;
    if (!hasSubstantiveWayfindText({ id, atlas, guide, editorial: null })) continue;
    // Strip editorial subtitles on guide-only headlines (e.g. "Forgotten Tonic: Miracle holiday menu" -> "Forgotten Tonic").
    const colonAt = !atlas ? rawName.indexOf(": ") : -1;
    const name = colonAt >= 4 && !/^sunset to sparkle$/i.test(rawName.slice(0, colonAt).trim())
      ? rawName.slice(0, colonAt).trim()
      : rawName;

    const address = (atlas && atlas.address) || (guide && guide.address) || null;
    const city = placeCity({
      address,
      guideCity: guide && guide.city,
      city: (atlas && atlas.city) || truthCities.get(id) || null,
    });
    const street = placeStreetName({ address });
    records.push({ id, name, city, street });
  }

  assignBatchSlugs(records, bySlug, byId);

  // Stage 2: Hermetic DB-only verified editorial backfill snapshot
  // (data/seo/db-place-slugs-seed.json), preserving all Stage 1 slugs and
  // filtering out national chains and not-public places.
  const dbSeedRecords = [];
  for (const row of loadDbPlaceSlugsSeed()) {
    if (isNotPublicPlace(row.id) || byId.has(row.id)) continue;
    if (isNationalChainPlace(row.name)) continue;
    dbSeedRecords.push({
      id: row.id,
      name: row.name,
      city: row.city || truthCities.get(row.id) || null,
      street: row.street || null,
    });
  }
  assignBatchSlugs(dbSeedRecords, bySlug, byId);

  return Array.from(bySlug.entries());
}

export function renderPlaceSlugsModule(entries) {
  const packed = entries.map(([slug, id]) => `${slug}|${id}`).join("\n");
  return [
    "// GENERATED by scripts/gen-place-slugs.mjs — do not hand-edit.",
    "// Compact slug|place_id table for lib/placePaths.js (client- and edge-safe,",
    "// zero fs/env imports). Re-run `node scripts/gen-place-slugs.mjs` after",
    "// adding Atlas cards or GUIDES picks.",
    `export const PLACE_SLUGS_RAW = ${JSON.stringify(packed)};`,
    "",
  ].join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const entries = buildPlaceSlugEntries();
  const outPath = path.join(ROOT, "lib/placeSlugs.generated.js");
  writeFileSync(outPath, renderPlaceSlugsModule(entries), "utf8");
  console.log(`gen-place-slugs: wrote ${entries.length} collision-free slugs to lib/placeSlugs.generated.js`);
}
