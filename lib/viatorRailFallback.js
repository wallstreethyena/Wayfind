// When a Viator rail has nothing to sell, switch to the next live partner.
// GetYourGuide first (2026-11-28, owner decision): Viator rails are tours, and
// GetYourGuide sells the same kind of tour, so it is the closest fit. Tiqets
// (attraction tickets, Travelpayouts) is next. Payout never chooses the order.
// An empty ladder stays the current empty rail.
//
// 2026-12-04 (owner: "turn the guide on"): the GetYourGuide button used to open
// getyourguide.com/s/?q=<city>. That search page is built in the browser; its
// server copy (read 2026-12-04) lists no Florida tours at all, just GetYourGuide's
// generic picks, which is what reads as "it sent me to their homepage". The
// button now opens GetYourGuide's own page for that city (tampa-l1187 and so
// on), which is server-rendered and lists that city's tours. A city with no
// verified page below gets NO GetYourGuide button; the ladder moves on to
// Tiqets. Never a search page, never a homepage.
//
// The pid is read with a literal process.env access below so Next inlines it
// into the client bundle; the old `env.NEXT_PUBLIC_GYG_PID` read was always
// empty in the browser.
import { credential } from "./envPlaceholder.js";
import { isTpProgramLive, TP_PROGRAMS } from "./travelpayouts.js";
import { commerceHref } from "./commerce.js";

const PARTNER_LABEL = Object.freeze({
  viator: "Viator",
  getyourguide: "GetYourGuide",
  tiqets: "Tiqets",
});

export function railSearchOfferId(query) {
  const slug = String(query || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  if (slug.length < 2) return null;
  return "q-" + slug;
}

export function searchTextFromOfferId(offerId) {
  const id = String(offerId || "");
  if (!/^q-[a-z0-9-]{2,40}$/.test(id)) return null;
  const text = id.slice(2).replace(/-/g, " ").trim();
  if (!/^[a-z0-9 ]{2,40}$/.test(text)) return null;
  return text;
}

export function gygPidFrom(env = process.env) {
  // Literal read when no test env is passed: Next only inlines
  // `process.env.NEXT_PUBLIC_*` written out in full.
  if (env === process.env) return credential(process.env.NEXT_PUBLIC_GYG_PID) || "";
  return credential(env && env.NEXT_PUBLIC_GYG_PID) || "";
}

// GetYourGuide's own city pages, each read 2026-12-04 and confirmed to be that
// city's "Tours & activities" page. Keys are lowercase words, as
// searchTextFromOfferId returns them. Do not guess an id: "naples-l162" is
// Naples, ITALY; the Florida one is naples-florida-l104274.
export const GYG_CITY_PATHS = Object.freeze({
  "tampa": "/tampa-l1187/",
  "st petersburg": "/st-petersburg-florida-l1050/",
  "saint petersburg": "/st-petersburg-florida-l1050/",
  "st pete": "/st-petersburg-florida-l1050/",
  "st pete beach": "/st-pete-beach-l101250/",
  "clearwater": "/clearwater-l922/",
  "clearwater beach": "/clearwater-l922/",
  "sarasota": "/sarasota-l32185/",
  "siesta key": "/siesta-key-florida-l210440/",
  "bradenton": "/bradenton-florida-l102849/",
  "crystal river": "/crystal-river-l32518/",
  "orlando": "/orlando-l191/",
  "kissimmee": "/kissimmee-l95369/",
  "merritt island": "/merritt-island-l163722/",
  "ormond beach": "/ormond-beach-l200992/",
  "st augustine": "/st-augustine-florida-l919/",
  "saint augustine": "/st-augustine-florida-l919/",
  "jacksonville": "/jacksonville-l1704/",
  "miami": "/miami-l176/",
  "key west": "/key-west-l552/",
  "fort myers": "/fort-myers-l1201/",
  "fort myers beach": "/fort-myers-beach-l99357/",
  "naples": "/naples-florida-l104274/",
  "destin": "/destin-l32166/",
});

export function gygCityPath(text) {
  const key = String(text || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return Object.prototype.hasOwnProperty.call(GYG_CITY_PATHS, key) ? GYG_CITY_PATHS[key] : null;
}

// The city page with Wayfind's partner_id, or null (no pid, or no verified
// page for that city). Offer ids keep the q-<city> shape the rails already send.
export function gygCityDestination(offerId, env = process.env) {
  const pid = gygPidFrom(env);
  const path = gygCityPath(searchTextFromOfferId(offerId));
  if (!pid || !path) return null;
  const u = new URL(path, "https://www.getyourguide.com");
  u.searchParams.set("partner_id", pid);
  return u.toString();
}

// Adds Wayfind's partner_id to a verified GetYourGuide product page (the
// server-only registry rows in lib/partnerOfferRegistry.js). Null without a pid
// or for any URL that is not a getyourguide.com page.
export function gygTrackedUrl(url, env = process.env) {
  const pid = gygPidFrom(env);
  if (!pid || !url) return null;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" || !/(^|\.)getyourguide\.com$/i.test(u.hostname)) return null;
    u.searchParams.set("partner_id", pid);
    return u.toString();
  } catch { return null; }
}

export function tiqetsSearchDestination(offerId) {
  const q = searchTextFromOfferId(offerId);
  if (!q || !isTpProgramLive("tiqets")) return null;
  const u = new URL("/en/search", TP_PROGRAMS.tiqets.home);
  u.searchParams.set("q", q);
  return u.toString();
}

export function viatorRailFallback({ items, query, env = process.env, tiqetsLive } = {}) {
  // An empty list is the switch: ledger_denied, an error, and zero results all
  // arrive as no products. A rail that already has products stays on Viator.
  const count = Array.isArray(items) ? items.length : 0;
  if (count > 0) return { partner: "viator", label: PARTNER_LABEL.viator };
  // GetYourGuide only when its publisher id is configured AND the rail's city
  // has a verified GetYourGuide city page. The resolver in commerceProviders
  // fails closed on either, so the button never points at a page it cannot open.
  if (gygPidFrom(env) && gygCityPath(query)) return { partner: "getyourguide", label: PARTNER_LABEL.getyourguide };
  const tiqets = tiqetsLive == null ? isTpProgramLive("tiqets") : !!tiqetsLive;
  if (tiqets) return { partner: "tiqets", label: PARTNER_LABEL.tiqets };
  return { partner: null, label: "" };
}

export function railFallbackHref({ partner, query, surface = "viator_rail", contentId } = {}) {
  if (partner !== "getyourguide" && partner !== "tiqets") return null;
  const offerId = railSearchOfferId(query);
  if (!offerId) return null;
  return commerceHref({ provider: partner, offerId, surface, contentId });
}
