// lib/fareharborOffers.js — the FareHarbor (FHDN) destination registry: WHICH
// fareharbor.com booking pages we may send a user to, and how an approved one is
// attributed to Wayfind's affiliate account.
//
// SAME REGISTRY DISCIPLINE AS lib/cityPassOffers.js and lib/clippOffers.js:
// membership in this list IS the claim. A destination is never read from a
// request; /api/commerce/go looks an offer id up here and takes the URL from the
// row, so no request can make the route emit an arbitrary host.
//
// THE PROVIDER SHIPS DARK. fareharborTrackedUrl() returns null unless
// FAREHARBOR_ASN is set, and PROVIDERS.fareharbor is requireTracking, so with no
// ASN every click fails soft to our own site. An untracked fareharbor.com link
// converts and pays nothing, which no dashboard shows, so there is deliberately
// no untracked fallback. Setting FAREHARBOR_ASN in Vercel is what turns it on.
//
// HOW EACH ROW WAS CHECKED (2026-12-11). Against FareHarbor's own public JSON,
// GET https://fareharbor.com/api/v1/companies/<shortname>/items/<pk>/. The HTML
// embed URL answers 200 even for an invented id, so a status code on the embed
// proves nothing. Labels are FareHarbor's own item names. Four companies had
// only a Gift Card item id (one of them inactive), which is not a tour, so
// those rows are company level: no item, no flow.
//
// NOTHING IN THIS FILE RENDERS. This PR wires the redirect path only. No card,
// button or link is built from these rows.
//
// VIATOR PAIRINGS ARE UNVERIFIED. `viator` below names the Viator product that
// appears to sell the same tour. It is a candidate pairing, not a verified one
// (same title is not same operator, same departure or same price). Nothing may
// render, dedupe or substitute from it until a person has compared the two
// product pages. It exists so a later change can look the pairing up, nothing
// else.

const HOST_RE = /(^|\.)fareharbor\.com$/i;

function row(shortname, item, flow, viator, label) {
  const offerId = "fh-" + shortname + (item ? "-" + item : "");
  return Object.freeze({ offerId, label, shortname, item, flow, viator });
}

export const FAREHARBOR_OFFERS = Object.freeze([
  row("getupandgokayaking-tampa", 242660, 725359, null, "Shell Key Preserve Clear Kayak Evening Tours"),
  row("getupandgokayaking-tampa", 514961, 725359, null, "Shell Key Preserve Private Clear Kayak Tour"),
  row("discoverfloridatours", 254975, null, null, "The Jungle Prada Site History Tour"),
  row("coastalkayakcharters", 183556, null, "192986P1", "Shell Key Preserve Kayak/SUP Tour"),
  row("islandferry", null, null, null, "Island Ferry of St. Pete"),
  row("yborwalkingtours", 310098, null, "5624P1", "Ybor City Historic Walking Tour"),
  row("boattoursjohnspass-new", null, null, null, "Sunshine Scenic Tours"),
  row("hubbardsmarina", 694519, null, null, "Dolphin Quest (Hubbard's Marina)"),
  row("sealifekayakadventures", null, null, null, "Sea Life Kayak Adventures"),
  row("wildwillysairboattours", null, null, null, "Wild Willy's Airboat Tours"),
  row("getupandgokayaking", 449472, null, null, "Private Rock Springs Clear Kayak Tour"),
  row("kayakingsrq", null, null, null, "Kayaking SRQ"),
  row("surfitusa", 9230, null, null, "Mangrove Tunnel Kayak and Paddleboard Tour | Lido Key"),
  row("getupandgokayaking-rainbowriver", 109944, null, "169791P1", "Rainbow Springs Clear Kayak Tour"),
  row("americanghostadventures", null, null, null, "American Ghost Adventures"),
  row("floridakayaktours", null, null, null, "Kayaking Florida"),
  row("getupandgokayaking-silversprings", 267084, null, null, "Silver Springs Manatee Season Tour (November - March)"),
  row("orlandoairboattours-kissimmee", 569643, null, null, "90 Minutes Airboat Tour"),
  row("discoversarasotatours", 108486, null, "120329P1", "Sarasota City Sightseeing Tour"),
]);

const BY_ID = new Map(FAREHARBOR_OFFERS.map((o) => [o.offerId, o]));
const BY_VIATOR = new Map(FAREHARBOR_OFFERS.filter((o) => o.viator).map((o) => [o.viator, o]));

/** The registry row for an offer id, or null. Never guesses. */
export function fareharborOfferById(offerId) {
  return BY_ID.get(String(offerId || "")) || null;
}

/** The candidate row paired with a Viator product code, or null. UNVERIFIED pairing: see the file header. */
export function fareharborOfferForViatorCode(code) {
  return BY_VIATOR.get(String(code || "").trim().toUpperCase()) || null;
}

/**
 * The untracked fareharbor.com booking URL for an offer id, or null.
 * Item rows: /embeds/book/<shortname>/items/<item>/?full-items=yes[&flow=<flow>].
 * Company rows: /embeds/book/<shortname>/?full-items=yes.
 * This is a destination, not a link: it must go through fareharborTrackedUrl().
 */
export function fareharborDestinationById(offerId) {
  const o = fareharborOfferById(offerId);
  if (!o) return null;
  const path = o.item ? `${o.shortname}/items/${o.item}/` : `${o.shortname}/`;
  return `https://fareharbor.com/embeds/book/${path}?full-items=yes` + (o.flow ? `&flow=${o.flow}` : "");
}

/**
 * The attributed booking URL, or null. NULL IS THE POINT: with no
 * FAREHARBOR_ASN, or for a host that is not fareharbor.com, nothing leaves here.
 *
 * Parameters set: asn (our affiliate account), asn-ref (the opaque click id, only
 * when present), ref (the surface, only when present), fallback=simple and
 * full-items=yes. The click id and surface are re-sanitised here so a crafted
 * value cannot shape the outbound URL.
 *
 * @param {string} rawUrl
 * @param {{clickId?:string|null, subId?:string|null}} [ctx]
 * @param {Record<string,string|undefined>} [env]
 */
export function fareharborTrackedUrl(rawUrl, ctx, env = process.env) {
  const asn = String((env && env.FAREHARBOR_ASN) || "").trim();
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(asn)) return null;
  let u;
  try { u = new URL(String(rawUrl || "")); } catch { return null; }
  if (u.protocol !== "https:" || !HOST_RE.test(u.hostname)) return null;
  // No credentials or explicit port: "https://fareharbor.com@evil.com" style shapes and
  // host:port tricks are refused outright rather than reasoned about.
  if (u.username || u.password || u.port) return null;
  const clickId = String((ctx && ctx.clickId) || "").replace(/[^\w-]/g, "").slice(0, 64);
  const subId = String((ctx && ctx.subId) || "").replace(/[^\w.:-]/g, "").slice(0, 40);
  u.searchParams.set("asn", asn);
  if (clickId) u.searchParams.set("asn-ref", clickId);
  if (subId) u.searchParams.set("ref", subId);
  u.searchParams.set("fallback", "simple");
  u.searchParams.set("full-items", "yes");
  return u.toString();
}
