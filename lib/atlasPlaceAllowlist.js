// lib/atlasPlaceAllowlist.js — SERVER-ONLY. Second allowlist for /places/{id}.
//
// An id with a publish-ready card in data/atlas/editorial-cards.json may render
// even when it is missing from wf_place_ids. Copy is the sourced knownFor +
// whyGo we already hold (cardToEditorial / knownForLine). Nothing here calls
// Google, and nothing here invents a line for the other Atlas-590 rows.
//
// Identity prefers a wf_inventory row we already hold (name, lat/lng, signals)
// over a Google call. atlas-590.tsv / the card fill address (inventory has none).
// "(no address in FSQ)" is absence, not an address. Editorial stays on the card.
//
// This module is imported by placeData / placeIndex only. Do not import it
// from a client component — the JSON is server-only on purpose.

import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { atlasAsRow, atlasCardFor, cardToEditorial, cleanVisitorEditorialText, indexAtlasCards, parseAtlas590 } from "./atlasCards.js";
import { knownForLine } from "./knownFor.js";
import { placeDurableEligibility, EDITORIAL_DISPLAY_MIN_LEN } from "./placeEligibility.js";
import { cityOf } from "./placeCity.js";
import { isNotPublicPlace } from "./notPublicPlaces.js";
import { isPlacePilot } from "./placePilot.js";
import { priceLabel, priceLevelOf } from "./price.js";
import { evaluateOwnedHoursStatus, toRegularOpeningHours } from "./ownedHours.js";
import { PRECOMPILED_OWNED_HOURS } from "./ownedHoursVerifiedData.js";
import { seasonalClosureNotice } from "./placePageFacts.js";
import { atlasDecisionEnrichmentFor } from "./atlasDecisionEnrichment.js";
import { placeSourcingProvenance } from "./placeUsefulness.js";

const un = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);
const PLACEHOLDER_ADDR = /^(?:\(no address in fsq\))$/i;
const CARD_PRICE_TIER_RX = /\((\${1,4}(?:[–-]\${1,4})?)\)/;

// Literal paths so Next's file tracer (and rankingWhy, which already ships
// this JSON via the same cwd read) keep the files in the serverless bundle.
const CARD_FILE = path.resolve(process.cwd(), "data/atlas/editorial-cards.json");
const TSV_FILE = path.resolve(process.cwd(), "data/atlas/atlas-590.tsv");

function loadCards() {
  if (!existsSync(CARD_FILE)) {
    throw new Error("atlasPlaceAllowlist: missing data/atlas/editorial-cards.json (cwd=" + process.cwd() + ")");
  }
  const data = JSON.parse(readFileSync(CARD_FILE, "utf8"));
  if (!Array.isArray(data) || !data.length) {
    throw new Error("atlasPlaceAllowlist: data/atlas/editorial-cards.json is empty");
  }
  return data;
}

function loadTsv() {
  if (!existsSync(TSV_FILE)) return [];
  return parseAtlas590(readFileSync(TSV_FILE, "utf8"));
}

const ATLAS_CARDS = loadCards();
const ATLAS_INDEX = indexAtlasCards(ATLAS_CARDS);
const ATLAS_590_BY_ID = new Map();
for (const row of loadTsv()) {
  if (row && row.place_id && !ATLAS_590_BY_ID.has(row.place_id)) ATLAS_590_BY_ID.set(row.place_id, row);
}

function realAddress(raw) {
  const s = un(raw);
  if (!s || PLACEHOLDER_ADDR.test(s)) return null;
  return s;
}

/** Two-beat take: sourced knownFor + whyGo, or null. Never invents.
 *  knownForLine is the rail compressor — it correctly drops address/hours/unit
 *  hooks. The place page still has the researched fields; serve those when
 *  the compressor returns null rather than inventing a substitute. */
export function atlasPageDescription(card) {
  if (!card) return null;
  const editorial = cardToEditorial(card);
  if (!editorial) return null;
  const known = un(editorial.knownFor) || un(card.knownFor);
  const why = un(editorial.why) || un(card.whyGo);
  if (!known && !why) return null;
  const line = knownForLine(atlasAsRow(card));
  const k = known ? known.replace(/\s+/g, " ").trim() : "";
  const w = why ? why.replace(/\s+/g, " ").trim() : "";
  if (k && w) {
    if (w === k || w.startsWith(k) || k.startsWith(w)) return line || k;
    return `${/[.!?]$/.test(k) ? k : k + "."} ${w}`;
  }
  return line || k || w || null;
}

export function atlasPlaceFields(card, tsvRow) {
  if (!card) return null;
  const name = un(tsvRow && tsvRow.name) || un(card.name);
  if (!name) return null;
  const address = realAddress(tsvRow && tsvRow.address) || realAddress(card.address);
  const rawCardAddr = realAddress(card.address);
  const cleanCardAddr = rawCardAddr ? rawCardAddr.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+[—–-]\s+.*$/, "").trim() : null;
  const city = cityOf(address) || cityOf(cleanCardAddr) || null;
  const hoursRaw = cleanVisitorEditorialText(card.hours);
  const parsedOh = hoursRaw ? toRegularOpeningHours(hoursRaw, { asOf: card.asOf || null }) : null;
  const oh = (parsedOh && Array.isArray(parsedOh.periods) && parsedOh.periods.length > 0)
    ? parsedOh
    : (PRECOMPILED_OWNED_HOURS[card.placeId] || parsedOh || null);
  const enrich = atlasDecisionEnrichmentFor(card.placeId);
  const cardTierMatch = CARD_PRICE_TIER_RX.exec([card.foodMove, card.drinkMove].filter(Boolean).join(" "));
  const priceBand = (enrich && enrich.priceBand) || (cardTierMatch ? cardTierMatch[1] : null);
  const admission = (enrich && enrich.admission) || null;
  const isFree = enrich && typeof enrich.isFree === "boolean" ? enrich.isFree : null;
  const duration = (enrich && enrich.duration) || un(card.duration) || null;
  const mapsQ = address ? `${name}, ${address}` : name;
  return {
    placeId: card.placeId,
    name,
    address,
    city,
    category: un(tsvRow && tsvRow.category) || un(card.category) || null,
    description: atlasPageDescription(card),
    knownFor: cleanVisitorEditorialText(card.knownFor) || un(card.knownFor),
    vibeCheck: cleanVisitorEditorialText(card.vibeCheck),
    standout: cleanVisitorEditorialText(card.funFact),
    // Sourced history, insider tips and their source links, only on cards that
    // carry these explicit fields (2026-12-10 restaurant batch). Older cards'
    // verifiedStory / insiderMove are not surfaced here: many hold research
    // notes or dated seasonal detail, not visitor copy.
    history: cleanVisitorEditorialText(card.history),
    insiderTips: Array.isArray(card.insiderTips) ? card.insiderTips.map((t) => cleanVisitorEditorialText(t)).filter(Boolean) : [],
    editorialSources: Array.isArray(card.editorialSources) ? card.editorialSources.filter((x) => x && un(x.name) && /^https:\/\//.test(String(x.url || ""))).map((x) => ({ name: un(x.name), url: String(x.url).trim() })) : [],
    lastVerified: un(card.lastVerified),
    foodMove: cleanVisitorEditorialText(card.foodMove),
    drinkMove: cleanVisitorEditorialText(card.drinkMove),
    // Pilot-only practical fields (lib/placePilot.js): carried here so
    // mergePlacePage can gate them to the cohort. Null off-card.
    bestFor: un(card.bestFor),
    watchOut: un(card.watchOut),
    hours: (oh && Array.isArray(oh.weekdayDescriptions) && oh.weekdayDescriptions.length) ? oh.weekdayDescriptions : (hoursRaw ? [hoursRaw] : []),
    oh,
    ...(priceBand ? { priceBand } : {}),
    ...(admission ? { admission } : {}),
    ...(isFree !== null ? { is_free: isFree } : {}),
    ...(duration ? { duration } : {}),
    officialWebsite: un(card.officialWebsite),
    phone: un(card.phone),
    mapsUri: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(mapsQ),
  };
}

export function listPublishReadyAtlasIds(cards = ATLAS_CARDS) {
  const out = [];
  const seen = new Set();
  for (const c of Array.isArray(cards) ? cards : []) {
    if (c && c.placeId && !seen.has(c.placeId)) {
      seen.add(c.placeId);
      out.push(c.placeId);
    }
  }
  return out;
}

export function unionIndexedAndAtlasIds(indexedIds, atlasIds) {
  const seen = new Set();
  const out = [];
  for (const id of [...(indexedIds || []), ...(atlasIds || [])]) {
    const s = String(id || "").trim();
    if (!s || seen.has(s)) continue;
    seen.add(s);
    out.push(s);
  }
  return out;
}

/** Publish-ready card + atlas-590 identity, or null. Aliases resolve to the card. */
export function atlasPlaceFor(id) {
  if (!id) return null;
  const card = atlasCardFor(ATLAS_INDEX, id);
  if (!card) return null;
  const tsv = ATLAS_590_BY_ID.get(card.placeId) || ATLAS_590_BY_ID.get(id) || null;
  return atlasPlaceFields(card, tsv);
}

export function hasPublishReadyAtlasCard(id) {
  return !!atlasCardFor(ATLAS_INDEX, id);
}

// Maintained on the source card only when its published visitor-facing facts
// or copy change. An undated card, a crawl or an hours check supplies no date.
export function atlasContentUpdated(id) {
  return ATLAS_INDEX.get(id)?.contentUpdated;
}

export function atlasEditorialName(id) {
  return un(atlasCardFor(ATLAS_INDEX, id)?.name);
}

/** Google Place Details is only spent for an indexed id with a cold cache and no Atlas card. */
export function shouldCallGooglePlaceDetails({ skel, cached, atlas }) {
  return !!(skel && !cached && !atlas);
}

/** Map a wf_inventory row into the wf_place_ids / getSkeleton shape. No Google. */
export function inventoryToSkeleton(row) {
  if (!row || !row.place_id || !un(row.name)) return null;
  const baseSig = row.signals && typeof row.signals === "object" ? row.signals : {};
  const card = atlasCardFor(ATLAS_INDEX, row.place_id)
    || (row.editorial_card && typeof row.editorial_card === "object" ? row.editorial_card : null);
  const tsv = ATLAS_590_BY_ID.get(row.place_id) || (card && card.placeId ? ATLAS_590_BY_ID.get(card.placeId) : null) || null;
  const cleanedHours = card && card.hours ? cleanVisitorEditorialText(card.hours) : null;
  const parsedCardOh = cleanedHours && !baseSig.regularOpeningHours ? toRegularOpeningHours(cleanedHours, { asOf: card.asOf || null }) : null;
  const cardOh = !baseSig.regularOpeningHours
    ? ((parsedCardOh && Array.isArray(parsedCardOh.periods) && parsedCardOh.periods.length > 0)
        ? parsedCardOh
        : (PRECOMPILED_OWNED_HOURS[row.place_id] || parsedCardOh || null))
    : null;
  const enrich = atlasDecisionEnrichmentFor(row.place_id);
  const cardTierMatch = card ? CARD_PRICE_TIER_RX.exec([card.foodMove, card.drinkMove].filter(Boolean).join(" ")) : null;
  const priceBand = (enrich && enrich.priceBand) || (cardTierMatch ? cardTierMatch[1] : null);
  const cardAddr = realAddress(tsv && tsv.address) || realAddress(card && card.address);
  const sig = (card || cardAddr || enrich || cardOh)
    ? {
        ...baseSig,
        ...(cardOh ? { regularOpeningHours: cardOh } : {}),
        ...(!baseSig.official_address && cardAddr ? { official_address: cardAddr } : {}),
        ...(!baseSig.website && un(card && card.officialWebsite) ? { website: un(card.officialWebsite) } : {}),
        ...(!baseSig.phone && un(card && card.phone) ? { phone: un(card.phone) } : {}),
        ...(!baseSig.price_band && priceBand ? { price_band: priceBand } : {}),
        ...(!baseSig.admission && enrich && enrich.admission ? { admission: enrich.admission } : {}),
        ...(baseSig.is_free === undefined && enrich && typeof enrich.isFree === "boolean" ? { is_free: enrich.isFree } : {}),
        ...(!baseSig.duration_recommendation && enrich && enrich.duration ? { duration_recommendation: enrich.duration } : {}),
      }
    : baseSig;
  return {
    place_id: row.place_id,
    name: un(row.name),
    lat: typeof row.lat === "number" ? row.lat : null,
    lng: typeof row.lng === "number" ? row.lng : null,
    category: un(row.category),
    primary_type: un(row.primary_type),
    google_types: Array.isArray(row.google_types) ? row.google_types.map(un).filter(Boolean) : [],
    signals: sig,
    status: un(row.status),
    locality: un(row.locality),
    // wf_inventory.postal_city — the verified mailing/public city ("Orlando"
    // for Gatorland, whose Census locality is Southchase). Displayed ahead of
    // locality by lib/placeCity.js. Never row.metro (a coverage key).
    postal_city: un(row.postal_city),
    // wf_inventory.county (Census BASENAME, e.g. "Pasco"). Display-only: the
    // title's "in Pasco County, FL" fallback when no city is held
    // (lib/placeCity.js placeCountyLabel). Never a city.
    county: un(row.county),
  };
}

/** Inventory wins on name / lat / lng / signals when it actually has them. */
export function preferInventorySkeleton(inventory, indexed) {
  if (!inventory && !indexed) return null;
  if (!inventory) return indexed;
  if (!indexed) return inventory;
  const invSig = inventory.signals && typeof inventory.signals === "object" ? inventory.signals : {};
  const idxSig = indexed.signals && typeof indexed.signals === "object" ? indexed.signals : {};
  return {
    place_id: inventory.place_id || indexed.place_id,
    name: inventory.name || indexed.name,
    lat: inventory.lat != null ? inventory.lat : indexed.lat,
    lng: inventory.lng != null ? inventory.lng : indexed.lng,
    category: inventory.category || indexed.category,
    primary_type: inventory.primary_type || indexed.primary_type || null,
    google_types: inventory.google_types?.length ? inventory.google_types : (indexed.google_types || []),
    signals: Object.keys(invSig).length ? invSig : idxSig,
    status: inventory.status || indexed.status || null,
    locality: inventory.locality || indexed.locality || null,
    postal_city: inventory.postal_city || indexed.postal_city || null,
  };
}

export function inventoryToPlaceIdRow(row, seenAt) {
  const skel = inventoryToSkeleton(row);
  if (!skel) return null;
  return {
    place_id: String(skel.place_id).slice(0, 200),
    name: String(skel.name).slice(0, 200),
    lat: skel.lat,
    lng: skel.lng,
    category: skel.category ? String(skel.category).slice(0, 40) : null,
    signals: skel.signals && Object.keys(skel.signals).length ? skel.signals : null,
    seen_at: seenAt || null,
  };
}

/**
 * Fail-closed plan: only the 263 publish-ready ids, only when a real inventory
 * row exists. Silent Atlas-590 ids are refused even if they have inventory.
 * Missing inventory is reported, never invented.
 */
export function planAtlasAllowlistSeed({ atlasIds, silentIds, inventoryById } = {}) {
  const silent = new Set(Array.isArray(silentIds) ? silentIds : []);
  const payloads = [];
  const missingInventory = [];
  const refusedSilent = [];
  const seen = new Set();
  for (const id of Array.isArray(atlasIds) ? atlasIds : []) {
    const s = String(id || "").trim();
    if (!s || seen.has(s)) continue;
    seen.add(s);
    if (silent.has(s)) {
      refusedSilent.push(s);
      continue;
    }
    const row = inventoryById && typeof inventoryById.get === "function" ? inventoryById.get(s) : null;
    const payload = inventoryToPlaceIdRow(row);
    if (!payload) {
      missingInventory.push(s);
      continue;
    }
    payloads.push(payload);
  }
  return { payloads, missingInventory, refusedSilent };
}

const PLACEHOLDER_HOST = /e2eplaceholder|placeholder-not-a-real|example\.supabase/i;
const PLACEHOLDER_KEY = /e2e-placeholder|not-real|not_a_real/i;

/** Placeholder e2e config is unconfigured — do not contact a fake host. */
export function usableSupabaseEnv(url, key) {
  const u = String(url || "").trim();
  const k = String(key || "").trim();
  if (!u || !k) return false;
  if (PLACEHOLDER_HOST.test(u) || PLACEHOLDER_KEY.test(k)) return false;
  return true;
}

/** --apply writes only with a real service-role key. Missing/placeholder config never writes. */
export function atlasAllowlistApplyGate({ apply, url, serviceKey } = {}) {
  if (!apply) return { write: false, reason: "dry-run" };
  if (!url) return { write: false, reason: "missing SUPABASE_URL" };
  if (!serviceKey) return { write: false, reason: "missing SUPABASE_SERVICE_ROLE_KEY" };
  if (!usableSupabaseEnv(url, serviceKey)) return { write: false, reason: "placeholder supabase env" };
  return { write: true, reason: "apply" };
}

/**
 * skel: wf_place_ids/wf_inventory identity. details (d): live/cached Google
 * Place Details. atlas: publish-ready Atlas editorial card. guide: a GUIDES
 * pick record from lib/guidePlaceIndex.js (guidePlaceFor(id)) — the third,
 * curated-content allowlist. editorial: a verified wf_editorial_servable row
 * for this id (lib/placeIndex.js getVerifiedEditorial(id)), or null — the
 * fourth, Google-free content source. See guidePlaceHasSubstantiveDetail()
 * there for the >=80-char bar a guide blurb must clear before it counts as
 * "detail"; a guide record failing that bar (or with no blurb at all) still
 * supplies name/lat/lng/category fallbacks but never flips hasDetails or
 * durableEligible on its own.
 */
export function mergePlacePage(id, { skel, details: d, atlas, guide, editorial } = {}) {
  if (!skel && !atlas && !guide) return null;
  const sig = skel && skel.signals && typeof skel.signals === "object" ? skel.signals : {};
  const guideDetailed = !!(guide && typeof guide.description === "string" && guide.description.length >= 80);
  const editorialWhy = un(editorial && editorial.why_here);
  const name = (d && d.name) || (skel && skel.name) || (atlas && atlas.name) || (guide && guide.name) || null;
  if (!name) return null;
  const owned = PRECOMPILED_OWNED_HOURS[id] || null;
  const address = realAddress(d && d.address)
    || realAddress(atlas && atlas.address)
    || realAddress(sig.official_address)
    || realAddress(sig.formatted_address)
    || realAddress(sig.address)
    || realAddress(guide && guide.address)
    || null;
  // PRIORITY ORDER for the merged description (also what the SEO meta
  // description reads first, lib/placeData.js placePageMetadata): a
  // verified wf_editorial_servable why_here, then a substantive GUIDES
  // blurb, then a publish-ready Atlas card's sourced two-beat take, and
  // only then Google's editorialSummary — Wayfind's own researched voice
  // always outranks Google's, and Google is the last resort, never the
  // gate (see lib/placeEligibility.js).
  const description = (editorialWhy && editorialWhy.length >= EDITORIAL_DISPLAY_MIN_LEN ? editorialWhy : null)
    || (guideDetailed ? guide.description : null)
    || (atlas && atlas.description) || (d && d.description) || null;
  const weekdayLines = (oh) => (oh && Array.isArray(oh.weekdayDescriptions)
    ? oh.weekdayDescriptions.filter((line) => typeof line === "string" && line.trim())
    : []);
  const hours = (d && Array.isArray(d.hours) && d.hours.length) ? d.hours
    : ((atlas && Array.isArray(atlas.hours) && atlas.hours.length) ? atlas.hours
      : (weekdayLines(owned).length ? weekdayLines(owned) : weekdayLines(sig.regularOpeningHours)));
  let seasonalClosure = null;
  if (owned && (owned.validFromDate || owned.validThroughDate)) {
    try { seasonalClosure = seasonalClosureNotice(owned, evaluateOwnedHoursStatus(owned)); } catch { seasonalClosure = null; }
  }
  const lat = d && d.lat != null ? d.lat : (skel && skel.lat != null ? skel.lat : (guide && guide.lat != null ? guide.lat : null));
  const lng = d && d.lng != null ? d.lng : (skel && skel.lng != null ? skel.lng : (guide && guide.lng != null ? guide.lng : null));
  const rawPrice = (d && d.price) || (typeof sig.priceNum === "number" ? sig.priceNum : null);
  const priceLvl = priceLevelOf(rawPrice);
  const provenance = placeSourcingProvenance(id);
  const admission = un(atlas && atlas.admission) || un(sig && sig.admission) || null;
  const isFree = (atlas && typeof atlas.is_free === "boolean")
    ? atlas.is_free
    : (typeof sig.is_free === "boolean" ? sig.is_free : null);
  const priceBand = un(atlas && atlas.priceBand) || un(sig && sig.price_band) || null;
  const duration = un(atlas && atlas.duration) || un(sig && sig.duration_recommendation) || null;
  return {
    id,
    name,
    address,
    lat,
    lng,
    rating: d && d.rating != null ? d.rating : (typeof sig.rating === "number" ? sig.rating : null),
    reviews: (d && d.reviews) || sig.reviews || 0,
    price: (d && d.price) || (priceLvl ? "$".repeat(priceLvl) : null),
    priceSummary: priceLabel(rawPrice),
    admission,
    isFree,
    priceBand,
    duration,
    sourcingKind: provenance.kind,
    sourcingLabel: provenance.label,
    category: (d && d.category) || (skel && skel.category) || (atlas && atlas.category) || (guide && guide.category) || null,
    primaryType: (skel && skel.primary_type) || (d && d.primaryType) || null,
    types: (skel && Array.isArray(skel.google_types) && skel.google_types.length ? skel.google_types : (d && Array.isArray(d.types) ? d.types : [])),
    hours,
    oh: (d && d.oh) || (atlas && atlas.oh) || (owned && Array.isArray(owned.weekdayDescriptions) && owned.weekdayDescriptions.length ? owned : null) || (sig && sig.regularOpeningHours) || null,
    seasonalClosure,
    website: (d && d.website) || (atlas && atlas.officialWebsite) || (sig && sig.website) || null,
    phone: (d && d.phone) || (atlas && atlas.phone) || (sig && sig.phone) || null,
    description,
    knownFor: un(atlas && atlas.knownFor),
    vibeCheck: un(atlas && atlas.vibeCheck),
    standout: un(atlas && atlas.standout),
    history: un(atlas && atlas.history),
    insiderTips: (atlas && Array.isArray(atlas.insiderTips)) ? atlas.insiderTips : [],
    editorialSources: (atlas && Array.isArray(atlas.editorialSources)) ? atlas.editorialSources : [],
    lastVerified: un(atlas && atlas.lastVerified),
    foodMove: un(atlas && atlas.foodMove),
    drinkMove: un(atlas && atlas.drinkMove),
    mapsUri: (d && d.mapsUri) || (atlas && atlas.mapsUri) || null,
    // A non-OPERATIONAL wf_inventory status wins over the Google details
    // cache: the cache can be weeks stale, and a place our own inventory
    // records as closed must never be presented as open (2026-11-19 audit:
    // GameTime Tampa, CLOSED_PERMANENTLY in wf_inventory, rendered as a
    // normal open place because cached details said OPERATIONAL).
    // A closure recorded in inventory beats a cached "open". wf_inventory.status
    // also carries curation marks (EXCLUDED), which are not a business status
    // and must never surface as one (they rendered as "Permanently closed").
    businessStatus: (skel && (skel.status === "CLOSED_PERMANENTLY" || skel.status === "CLOSED_TEMPORARILY")) ? skel.status : ((d && d.businessStatus) || (skel && skel.status && skel.status !== "EXCLUDED" ? skel.status : null) || null),
    hasDetails: !!(d || (atlas && (atlas.description || atlas.address)) || guideDetailed),
    // THE Google-free indexability signal (lib/placeData.js isIndexable) —
    // identity (name + (lat/lng or address)) AND at least one substantive
    // Wayfind-held text source. See lib/placeEligibility.js for why this is
    // deliberately NOT a function of `d` (Google Place Details/cache).
    durableEligible: !isNotPublicPlace(id) && placeDurableEligibility({ id, name, lat, lng, address, atlas, guide, editorial }),
    // The pick's own city, never the guide's market. A street on the pick is
    // already folded into `address` above, and only when Google, Atlas and
    // inventory have none. See lib/placeCity.js.
    guideCity: (guide && guide.city) || null,
    // Card-verified city fallback (rung 5 in lib/placeCity.js, below structured
    // address, postalCity, inventoryCity, and guideCity).
    city: (atlas && atlas.city) || null,
    // wf_inventory city columns, for the single city ladder in lib/placeCity.js
    // (structured address city -> postalCity -> inventoryCity -> guideCity).
    // Never skel.metro: a coverage key ("florida", "manatee-sarasota") is not a city.
    postalCity: (skel && skel.postal_city) || null,
    inventoryCity: (skel && skel.locality) || null,
    // Verified wf_editorial_servable fields (Wayfind's own researched copy,
    // no Google). Rendered by lib/placePage.js only when present.
    localTip: un(editorial && editorial.local_tip),
    bestTime: un(editorial && editorial.best_time),
    // Bounded pilot (lib/placePilot.js): the card's verified bestFor /
    // watchOut, ONLY for cohort ids. Null everywhere else, so off-cohort
    // pages render exactly as before. insiderMove is never carried — it
    // holds internal research notes on several cards (see placePilot.js).
    bestFor: isPlacePilot(id, atlas && atlas.placeId) ? un(atlas && atlas.bestFor) : null,
    watchOut: isPlacePilot(id, atlas && atlas.placeId) ? un(atlas && atlas.watchOut) : null,
    // Rendered as a "From the Wayfind guide" attribution + internal link back
    // on the place page (lib/placePage.js). Present whenever a GUIDES pick
    // names this id, independent of whether its blurb was needed for
    // hasDetails — an already-indexable Atlas/Google page still gets credited
    // internal-link traffic from its guide.
    guide: guide ? { slug: guide.guideSlug, title: guide.guideTitle, blurb: guide.description || null, alsoIn: Array.isArray(guide.alsoIn) ? guide.alsoIn : [] } : null,
  };
}
