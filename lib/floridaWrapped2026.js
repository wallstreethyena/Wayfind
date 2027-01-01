// lib/floridaWrapped2026.js: /florida-2026-wrapped, the page behind the
// "Florida 2026, wrapped" Reel (owner 2027-01-01: "make sure the link is built
// too" and "make sure the link uses wayfind standards"). People who comment
// WRAPPED get ONE link, this page, with a booking button for all five picks.
//
// The order is the count, not an opinion: taps on ticket buttons on
// gowayfind.com, August 2 to December 31, 2026. It is a closed year, so the
// order never changes. Commission never moved a place up or down.
//
// Every button goes through our own /api/commerce/go redirect by opaque offer
// id. Prices, ratings and review counts are read from wf_experiences (the
// nightly link sweep keeps link_ok honest) and never typed here. When the
// sweep says a tour is dead, or the event is over, the card falls back to our
// own page for that place, so no card is ever a dead end.
// Locked by scripts/test-florida-wrapped-2026.mjs.
import { commerceHref } from "./commerce.js";
import { SITE_URL } from "./site.js";
import { tourDuration } from "./halloweenTours.js";
import { isViatorImageUrl, viatorPhotoMeta } from "./viatorImageUrl.js";

export const WRAPPED_PATH = "/florida-2026-wrapped";
export const WRAPPED_SURFACE = "florida_wrapped_2026";
export const WRAPPED_PAGE_KEY = "florida-2026-wrapped";
export const WRAPPED_UPDATED = "2027-01-01";
export const WRAPPED_TITLE = "Florida 2026, Wrapped: The 5 Tickets You Tapped Most";
export const WRAPPED_DESCRIPTION = "A 1950s mosquito ditch in Sarasota beat Disney World. The five Florida tickets Wayfind visitors tapped most in 2026, each with its booking button.";
export const WRAPPED_METHOD = "Ranked by ticket button taps on gowayfind.com, August 2 to December 31, 2026.";
export const WRAPPED_COVER = Object.freeze({
  src: "/florida-2026-wrapped/reel-cover.webp", width: 720, height: 1280,
  alt: "Cover of the Florida 2026, wrapped Reel: a mosquito ditch beat Disney World",
  credit: "Photo: Jorge Royan", creditHref: "https://commons.wikimedia.org/wiki/File:Disneyworld_fireworks_-_0219.jpg",
  license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
});
// Our own Reel plays here from our own file. Creator posts and Reels never send a
// visitor to Instagram (owner 2026-11-20, test-instagram-plays-in-wayfind).
export const WRAPPED_REEL = Object.freeze({
  src: "/videos/florida-2026-wrapped.mp4",
  label: "Florida 2026, wrapped: a mosquito ditch beat Disney World, a one minute video from Wayfind",
});

const BY_SA_3 = "https://creativecommons.org/licenses/by-sa/3.0/";
const VIATOR_IMG = "https://media-cdn.tripadvisor.com/media/attractions-splice-spp-720x480/";

// `endsOn`: the last night of a dated event. `viatorImage`: the product's own
// Viator photo, used where we hold no cleared photo of that exact tour.
export const WRAPPED_PICKS = Object.freeze([
  {
    rank: 1, id: "lido-mangrove-tunnels", name: "Kayak Lido Key's mangrove tunnels", chip: "No. 1 · Kayak tour", city: "Lido Key, Sarasota",
    provider: "viator", offerId: "108117P1", label: "Book Tour ↗", via: "Tour tickets at Viator",
    pageHref: "/places/kayak-lidos-mangrove-tunnels", pageLabel: "See the mangrove tunnels",
    photo: { src: "/guides/picks/things-to-do-sarasota/lido-mangrove-tunnel.webp", width: 954, height: 716, alt: "Kayakers paddling through a red mangrove tunnel at Lido Key in Sarasota", credit: "Photo: Fred Hsu", creditHref: "https://commons.wikimedia.org/wiki/File:2017_Sarasota_Red_Mangrove_Tunnels_2_FRD_9456.jpg", license: "CC BY-SA 3.0", licenseUrl: BY_SA_3, modificationNotice: "Cropped and resized" },
  },
  {
    rank: 2, id: "walt-disney-world", name: "Walt Disney World", chip: "No. 2 · Theme parks", city: "Orlando area", when: "Four theme parks",
    provider: "undercover_tourist", offerId: "5", label: "See Tickets ↗", via: "Tickets at Undercover Tourist", priceNote: "Price depends on your dates",
    pageHref: "/places/walt-disney-world-resort", pageLabel: "See Walt Disney World",
    photo: { src: "/guides/picks/fall-events-orlando-2026/cinderella-castle-fireworks-hero.webp", width: 1400, height: 788, alt: "Fireworks over Cinderella Castle at Walt Disney World", credit: "Photo: Jorge Royan", creditHref: "https://commons.wikimedia.org/wiki/File:Disneyworld_fireworks_-_0219.jpg", license: "CC BY-SA 3.0", licenseUrl: BY_SA_3, modificationNotice: "Cropped and resized" },
  },
  {
    rank: 3, id: "nights-of-lights-boat", name: "St. Augustine Nights of Lights by boat", chip: "No. 3 · Boat tour", city: "St. Augustine", endsOn: "2027-01-18", whenOpen: "Until January 18",
    provider: "viator", offerId: "64386P4", label: "Book Tour ↗", via: "Tour tickets at Viator",
    pageHref: "/florida-events/st-augustine-nights-of-lights-2026", pageLabel: "See what's on nearby",
    photo: { src: "/guides/picks/free-christmas-lights-florida-2026/st-augustine-nights-of-lights-2021.jpg", width: 1280, height: 853, alt: "Downtown St. Augustine lit in white lights during Nights of Lights in 2021", context: "archive", credit: "Photo: Eric Friedebach", creditHref: "https://www.flickr.com/photos/146295701@N02/51755622390", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0/", modificationNotice: "Resized" },
  },
  {
    rank: 4, id: "anna-maria-manatee-kayak", name: "Look for manatees by kayak", chip: "No. 4 · Kayak tour", city: "Anna Maria Island",
    provider: "viator", offerId: "454941P3", label: "Book Tour ↗", via: "Tour tickets at Viator",
    pageHref: "/things-to-do/anna-maria-island", pageLabel: "See Anna Maria Island",
    viatorImage: VIATOR_IMG + "15/42/c8/ec.jpg", viatorAlt: "Photo of Manatee Discovery Anna Maria Island",
  },
  {
    rank: 5, id: "sarasota-trolley", name: "Sarasota trolley tour", chip: "No. 5 · Sightseeing", city: "Downtown Sarasota",
    provider: "viator", offerId: "120329P1", label: "Book Tour ↗", via: "Tour tickets at Viator",
    pageHref: "/guides/things-to-do-sarasota", pageLabel: "See things to do in Sarasota",
    viatorImage: VIATOR_IMG + "r/34/c8/22/ab/caption.jpg", viatorAlt: "Photo of City Sightseeing Trolley Tour of Sarasota",
  },
].map((p) => Object.freeze(p)));

const VIATOR_CODES = WRAPPED_PICKS.filter((p) => p.provider === "viator").map((p) => p.offerId);

/** True once a dated pick's last night has passed in Florida. */
export function wrappedPickIsOver(pick, today) {
  return !!(pick && pick.endsOn && String(today || "") > pick.endsOn);
}

function ratingText(live) {
  const r = Number(live && live.rating), n = Number(live && live.reviews);
  return r > 0 && n > 0 ? r.toFixed(1) + " ★ (" + n.toLocaleString("en-US") + " reviews)" : "";
}

/** One TicketCard row. `live` is that product's wf_experiences row, or null when the read failed. Pure. */
export function wrappedRow(pick, { live = null, today = "" } = {}) {
  const over = wrappedPickIsOver(pick, today);
  const dead = !!live && live.link_ok === false;
  const sells = !over && !dead;
  const href = sells ? commerceHref({ provider: pick.provider, offerId: pick.offerId, surface: WRAPPED_SURFACE, contentId: pick.id, page: WRAPPED_PAGE_KEY }) : null;
  const amount = Number(live && live.from_price);
  const liveImage = live && isViatorImageUrl(live.image) ? live.image : null;
  const image = pick.photo ? null : viatorPhotoMeta(liveImage || pick.viatorImage);
  const hours = live && !over ? tourDuration(Number(live.duration_min) || 0) : "";
  const when = over ? "The season has ended"
    : pick.when || [pick.whenOpen || hours, ratingText(live)].filter(Boolean).join(" · ") || "Dates at Viator";
  return {
    id: "wrapped-" + pick.id,
    isPlace: true,
    chip: pick.chip,
    name: pick.name,
    photos: [pick.photo || { src: image.src, width: image.width, height: image.height, alt: pick.viatorAlt, credit: "Photo from Viator", creditHref: null }],
    when,
    city: pick.city,
    price: !sells ? null : amount > 0 && pick.provider === "viator"
      ? { kind: "from", amount, text: "$" + Math.round(amount) }
      : { kind: "note", text: pick.priceNote || "See today's price at Viator" },
    cta: href ? { kind: "affiliate", href, label: pick.label, via: pick.via, provider: pick.provider } : null,
    eventHref: pick.pageHref,
    pageLabel: pick.pageLabel,
  };
}

/** All five rows in rank order. Pure. */
export function wrappedRows(liveRows, { today = "" } = {}) {
  const byCode = new Map((Array.isArray(liveRows) ? liveRows : []).map((r) => [String(r && r.product_code), r]));
  return WRAPPED_PICKS.map((p) => wrappedRow(p, { live: p.provider === "viator" ? byCode.get(p.offerId) || null : null, today }));
}

/**
 * The live catalogue rows for the Viator picks, through a revalidating fetch
 * (ISR safe, never no-store). [] when the read cannot run; never throws.
 */
export async function readWrappedLiveRows(deps = {}) {
  const env = deps.env || process.env;
  const base = String(env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = String(env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  if (!/^https:\/\//.test(base) || !key) return [];
  const url = base + "/rest/v1/wf_experiences?select=product_code,image,rating,reviews,from_price,duration_min,link_ok&provider=eq.viator&product_code=in.(" + VIATOR_CODES.join(",") + ")";
  try {
    const res = await (deps.fetch || fetch)(url, {
      headers: { apikey: key, Authorization: "Bearer " + key },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(4000),
    });
    if (!res || !res.ok) return [];
    const rows = await res.json();
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

export function wrappedSchema(siteUrl = SITE_URL) {
  return [
    { "@context": "https://schema.org", "@type": "ItemList", name: "Florida 2026, wrapped", description: WRAPPED_METHOD, itemListOrder: "https://schema.org/ItemListOrderAscending", numberOfItems: WRAPPED_PICKS.length,
      itemListElement: WRAPPED_PICKS.map((p) => ({ "@type": "ListItem", position: p.rank, name: p.name, url: siteUrl + p.pageHref })) },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Wayfind", item: siteUrl },
      { "@type": "ListItem", position: 2, name: "Florida 2026, wrapped", item: siteUrl + WRAPPED_PATH },
    ] },
  ];
}

export function wrappedSitemapRows(siteUrl = SITE_URL) {
  return [{ url: siteUrl + WRAPPED_PATH, lastModified: new Date(WRAPPED_UPDATED + "T12:00:00Z") }];
}
