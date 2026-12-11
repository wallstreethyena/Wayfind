// lib/editorialIndex.js — the Florida Experiences Editorial Index (owner spec,
// Dec 10 2026, Phases 1 and 3 to 3G). Pure: no network, no React.
//
// Data: data/editorial-index/venues.json, one record per venue (merged by
// name + address/place ID, so no duplicates). Every record keeps
// last_verified = null on purpose: the owner's rule is that a human fact check
// sets it, so the CMS shows every record as "needs fact-check" until then.
//
// Two publish gates, both enforced here and locked by
// scripts/test-editorial-index.mjs:
//   - LISTING gate (Michelin page, booking guide): the venue's open status,
//     street address and hours were confirmed on the venue's own site (or, for
//     two venues, a directory, marked as such). Closed, unclear or unchecked
//     venues never render.
//   - CARD gate (guide pages, the hub): the listing gate plus a reviewed,
//     rights-cleared photo with a visible credit and a "Why locals go" line.
//     No photo means no card (owner rule Nov 27: nothing ships without real
//     rights-cleared photos).
// A MICHELIN badge shows only for a tier read on the venue's own MICHELIN page
// (michelin_url). "unconfirmed" and the announced lists never make a badge.
// Hours and booking facts show only with the "per venue site, Dec 2026" label,
// and any field named in booking.hold stays hidden until it is checked.

import RAW from "../data/editorial-index/venues.json" with { type: "json" };

export const EDITORIAL_INDEX_PATH = "/why-locals-go";
export const EDITORIAL_INDEX_UPDATED = RAW.updated;
export const AS_OF_LABEL = "per venue site, Dec 2026";
export const SNAPSHOT_LABEL = "as of Dec 2026";
export const POLICY_NOTE = "Policies change, confirm with the restaurant.";
export const MIN_CARDS_PER_PAGE = 3;

export const CATEGORY_LABELS = Object.freeze({
  restaurant: "Restaurant", bar: "Bar", coffee: "Coffee", brunch: "Brunch", market: "Market",
  art: "Art and museums", nature: "Nature", neighborhood: "Neighborhood", nightlife: "Nightlife", activity: "Things to do",
});
export const WHY_TAG_LABELS = Object.freeze({
  heritage: "Heritage", "chef-driven": "Chef driven", waterfront: "Waterfront", "hidden-gem": "Hidden gem",
  "late-night": "Late night", "family-run": "Family run", "art-culture": "Art and culture",
});
export const OCCASION_LABELS = Object.freeze({
  "date-night": "Date night", brunch: "Brunch", family: "Family", "rainy-day": "Rainy day",
  "group-dinner": "Group dinner", "special-occasion": "Special occasion", "solo-laptop": "Solo or laptop",
});
export const MICHELIN_LABELS = Object.freeze({
  "three-star": "Three MICHELIN Stars", "two-star": "Two MICHELIN Stars", "one-star": "One MICHELIN Star",
  "bib-gourmand": "Bib Gourmand", selected: "MICHELIN Guide selected",
});
const MICHELIN_ORDER = ["three-star", "two-star", "one-star", "bib-gourmand", "selected"];
export const FAMILY_LABELS = Object.freeze({
  eater: "Eater", michelin: "MICHELIN Guide", fgg: "Florida Go Guide", fhs: "Florida Hidden Spots",
  beli: "Beli", corner: "Corner", infatuation: "The Infatuation",
});
// "Top of Florida" overlap counts these families only (owner Phase 3 spec).
const OVERLAP_FAMILIES = new Set(["eater", "michelin", "infatuation", "fgg", "fhs"]);

export const NEIGHBORHOODS = Object.freeze([
  { slug: "ybor-city", name: "Ybor City", city: "Tampa", match: ["ybor city", "ybor"] },
  { slug: "tampa-heights", name: "Tampa Heights", city: "Tampa", match: ["tampa heights"] },
  { slug: "seminole-heights", name: "Seminole Heights", city: "Tampa", match: ["seminole heights", "southeast seminole heights", "old seminole heights"] },
  { slug: "hyde-park", name: "Hyde Park", city: "Tampa", match: ["hyde park", "soho", "south tampa"] },
  { slug: "grand-central", name: "Grand Central", city: "St. Petersburg", match: ["grand central", "grand central district"] },
  { slug: "central-oak-park", name: "Central Oak Park", city: "St. Petersburg", match: ["central oak park"] },
  { slug: "gateway", name: "Gateway", city: "St. Petersburg", match: ["gateway"] },
  { slug: "historic-kenwood", name: "Historic Kenwood", city: "St. Petersburg", match: ["historic kenwood", "kenwood"] },
  { slug: "the-deuces", name: "The Deuces", city: "St. Petersburg", match: ["the deuces", "deuces"] },
  { slug: "roser-park", name: "Roser Park", city: "St. Petersburg", match: ["roser park"] },
  { slug: "towles-court", name: "Towles Court", city: "Sarasota", match: ["towles court"] },
]);

export function allVenues() { return RAW.venues; }
export function venueById(id) { return RAW.venues.find((r) => r.id === id) || null; }

// ---------- gates ----------

/** Why a record may not render as a listing. Empty array = listable. */
export function listingBlockers(r) {
  const v = r && r.verification;
  const out = [];
  if (!v) return ["no verification record"];
  if (v.open_status === "closed_permanently") out.push("closed");
  else if (v.open_status !== "open") out.push("open status not confirmed");
  if (!v.address_confirmed || !r.address || !r.address.street) out.push("address not confirmed");
  if (!v.hours_shown) out.push("hours not confirmed");
  return out;
}
export function isListable(r) { return listingBlockers(r).length === 0; }

export function hasCreditedPhoto(r) {
  const p = r && r.photo;
  return !!(p && typeof p.src === "string" && p.src.startsWith("/") && p.credit && p.license && /^https:\/\//.test(p.credit_href || "") && p.alt);
}

/** Why a record may not render as a photo card. Empty array = publishable. */
export function cardBlockers(r) {
  const out = listingBlockers(r);
  if (!hasCreditedPhoto(r)) out.push("no rights-cleared photo");
  if (!r.why_locals_go) out.push("no Why locals go line");
  return out;
}
export function isCardPublishable(r) { return cardBlockers(r).length === 0; }

/** The CMS flag: owner rule, every record needs a human fact check. */
export function needsFactCheck(r) { return r.last_verified == null; }

// ---------- badges and signals ----------

export function michelinBadge(r) {
  if (!r || !MICHELIN_LABELS[r.michelin_status]) return null;
  if (!/^https:\/\/guide\.michelin\.com\//.test(r.michelin_url || "")) return null;
  return { tier: r.michelin_status, label: MICHELIN_LABELS[r.michelin_status], year: 2026, url: r.michelin_url };
}
export function michelinRank(r) {
  const b = michelinBadge(r);
  return b ? MICHELIN_ORDER.indexOf(b.tier) : MICHELIN_ORDER.length;
}

export function jamesBeardBadges(r) {
  return (r.accolades || [])
    .filter((a) => a.award === "james-beard" && /^https:\/\/www\.jamesbeard\.org\//.test(a.url || ""))
    .map((a) => ({ label: `James Beard ${a.tier}${a.years && a.years.length ? ", " + a.years.join(" and ") : ""}`, url: a.url }));
}

export function foundedYear(r) {
  const v = r && r.founded_or_opened ? String(r.founded_or_opened.value || "") : "";
  const m = v.match(/\b(1[89]\d\d|20\d\d)\b/);
  return m && /^https:\/\//.test(r.founded_or_opened.url || "") ? Number(m[1]) : null;
}

function cleanSources(r) {
  return (r.sources || []).filter((s) => s && /^https:\/\//.test(s.url || "") && FAMILY_LABELS[s.family]);
}
/** Independent editorial families that list the venue. Sponsored listings never count. */
export function sourceFamilies(r) {
  const fams = [];
  for (const s of cleanSources(r)) if (!s.sponsored && !fams.includes(s.family)) fams.push(s.family);
  return fams;
}
export function seenInCount(r) { return sourceFamilies(r).length; }

/** Top of Florida tier, 1 strongest. null = not tiered. Sponsored listings never lift a tier. */
export function topTier(r) {
  const fams = sourceFamilies(r).filter((f) => OVERLAP_FAMILIES.has(f));
  if (fams.length >= 2) return { tier: 1, families: fams };
  const src = cleanSources(r).filter((s) => !s.sponsored);
  if (michelinBadge(r) || src.some((s) => s.family === "michelin")) return { tier: 2, basis: "michelin" };
  if (src.some((s) => s.family === "eater")) return { tier: 2, basis: "eater" };
  const beli = src.find((s) => s.family === "beli" && Number(s.rank) > 0 && Number(s.rank) <= 10);
  if (beli) return { tier: 2, basis: "beli", rank: Number(beli.rank) };
  const corner = src.find((s) => s.family === "corner" && Number(s.saves) >= 100);
  if (corner) return { tier: 2, basis: "corner", saves: Number(corner.saves) };
  const fhs = src.find((s) => s.family === "fhs" && Number(s.rating) >= 4.8 && Number(s.reviews) >= 250);
  if (fhs) return { tier: 3, basis: "fhs", rating: Number(fhs.rating), reviews: Number(fhs.reviews) };
  return null;
}

export function whyItsHere(r) {
  const t = topTier(r);
  if (!t) return null;
  if (t.tier === 1) return `Named by ${t.families.length} independent guides: ${t.families.map((f) => FAMILY_LABELS[f]).join(", ")}.`;
  if (t.basis === "michelin") return michelinBadge(r) ? `${michelinBadge(r).label} in the 2026 MICHELIN Guide.` : "On the MICHELIN Guide's 2026 Florida list.";
  if (t.basis === "eater") return "On Eater's list of essential restaurants.";
  if (t.basis === "beli") return `Ranked number ${t.rank} by Beli diners in Miami, ${SNAPSHOT_LABEL}.`;
  if (t.basis === "corner") return `Saved by ${t.saves} or more Corner users, ${SNAPSHOT_LABEL}.`;
  return `Rated ${t.rating} from about ${t.reviews.toLocaleString("en-US")} reviews on Florida Hidden Spots, ${SNAPSHOT_LABEL}.`;
}

export function editorialSources(r) {
  return cleanSources(r).map((s) => ({ name: s.name, url: s.url, sponsored: !!s.sponsored }));
}

/** First insider tip that is not marked dated. */
export function insiderTip(r) {
  return (r.insider_tips || []).find((t) => t && t.text && !t.dated) || null;
}

export function formatAddress(a) {
  if (!a || !a.street) return "";
  return `${a.street}, ${a.locality}, ${a.region || "FL"}${a.postal ? " " + a.postal : ""}`;
}

export function seoTitle(thing, place) { return `${thing} in ${place}: Why Locals Go (2026)`; }

// ---------- booking ----------

const held = (r, field) => !!(r.booking && Array.isArray(r.booking.hold) && r.booking.hold.includes(field));

export const BOOKING_TABS = Object.freeze([
  { key: "counters", label: "Tasting counters", blurb: "Small rooms and set menus. Book ahead and plan for a card on file." },
  { key: "weeks", label: "Book weeks ahead", blurb: "Popular dining rooms where weekend tables go early." },
  { key: "walkin", label: "Walk in friendly", blurb: "Places that keep room for people who just show up." },
  { key: "pickup", label: "Counter and pickup", blurb: "Order at the counter or ahead for pickup." },
  { key: "closed", label: "Closed days", blurb: "Which days each spot is dark, so you don't drive over for nothing." },
  { key: "parking", label: "Parking", blurb: "Where to leave the car, from each restaurant's own site." },
]);

const PLATFORM_KEYS = { OpenTable: "opentable", Resy: "resy", Tock: "tock" };
export function bookingPlatformKey(b) {
  if (!b) return "other";
  if (PLATFORM_KEYS[b.platform]) return PLATFORM_KEYS[b.platform];
  if (b.platform === "walk-in") return "walk-in";
  if (b.phone && !b.platform) return "phone";
  return "other";
}
export const PLATFORM_LABELS = Object.freeze({ opentable: "OpenTable", resy: "Resy", tock: "Tock", phone: "Phone", "walk-in": "Walk in", other: "Restaurant's own site" });

const DAY_NAMES = { Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday", Sun: "Sunday" };
function plainContact(text) {
  // Phone numbers and email addresses stay on the venue's own page, behind the Book button.
  if (!text) return null;
  return /@|\(\d{3}\)|\d{3}[ .]\d{3}[ .]\d{4}/.test(text) ? null : text;
}

/** Plain, render-ready booking facts. Held fields never appear. */
export function bookingView(r) {
  const b = r.booking;
  if (!b || !/^https:\/\//.test(b.url || "")) return null;
  const lines = [];
  const platform = PLATFORM_LABELS[bookingPlatformKey(b)];
  if (b.platform && !["walk-in"].includes(b.platform)) lines.push(`Book: ${PLATFORM_KEYS[b.platform] ? platform : b.platform}${b.prepaid ? ", prepaid" : ""}${b.deposit ? ", deposit" : ""}`);
  if (b.window_days) lines.push(`Tables open about ${b.window_days} days ahead${b.release ? `. ${b.release}` : ""}`);
  else if (b.release) lines.push(b.release);
  if (!held(r, "walk_ins")) {
    if (b.walk_ins === "yes") lines.push("Walk ins welcome");
    else if (b.walk_ins === "partial") lines.push("Some room for walk ins, a reservation is safer");
    else if (b.walk_ins === "no") lines.push("Reservations only");
  }
  if (b.seats) lines.push(`${b.seats} seats`);
  if (b.seatings && b.seatings.length) lines.push(`Seatings at ${b.seatings.map(clock).join(" and ")}`);
  if (!held(r, "hours") && b.hours_text) lines.push(`Hours: ${b.hours_text}`);
  if (!held(r, "open_days") && Array.isArray(b.closed_days) && b.closed_days.length) lines.push(`Closed ${b.closed_days.map((d) => DAY_NAMES[d] || d).join(" and ")}`);
  if (b.dress_code) lines.push(`Dress: ${b.dress_code}`);
  if (b.grace_minutes) lines.push(`Tables held ${b.grace_minutes} minutes`);
  const big = plainContact(b.large_party);
  if (b.large_party) lines.push(big ? `Groups: ${big}` : "Groups: see the restaurant's booking page");
  if (b.note && plainContact(b.note)) lines.push(b.note);
  return {
    url: b.url,
    asOf: AS_OF_LABEL,
    platformKey: bookingPlatformKey(b),
    platform,
    walkInsOk: !held(r, "walk_ins") && b.walk_ins === "yes",
    booksAhead30: Number(b.window_days) >= 30,
    lines,
    closedDays: held(r, "open_days") ? null : Array.isArray(b.closed_days) ? b.closed_days.map((d) => DAY_NAMES[d] || d) : null,
    parking: b.parking || null,
    section: b.section || null,
  };
}
function clock(t) {
  const [h, m] = String(t).split(":").map(Number);
  const hh = ((h + 11) % 12) + 1;
  return `${hh}${m ? ":" + String(m).padStart(2, "0") : ""} ${h >= 12 ? "pm" : "am"}`;
}

// schema.org openingHours strings ("Tu-Sa 17:00-21:00"), only when not held.
function openingHours(r) {
  const b = r.booking;
  if (!b || !b.hours || held(r, "hours") || held(r, "open_days")) return undefined;
  const parts = String(b.hours).split(/,\s*/).filter((p) => /^[A-Z][a-z](-[A-Z][a-z])? \d\d:\d\d-\d\d:\d\d$/.test(p));
  return parts.length ? parts : undefined;
}

// ---------- view models and JSON-LD ----------

const SCHEMA_TYPE = { restaurant: "Restaurant", brunch: "Restaurant", bar: "BarOrPub", nightlife: "BarOrPub", coffee: "CafeOrCoffeeShop", market: "FoodEstablishment", activity: "TouristAttraction", nature: "TouristAttraction", neighborhood: "Place" };
export function schemaType(r) {
  if (r.category === "art") return /museum/i.test(r.name) ? "Museum" : "TouristAttraction";
  if (r.category === "market" && /bakery/i.test(r.name + " " + (r.cuisine || ""))) return "Bakery";
  return SCHEMA_TYPE[r.category] || "Place";
}

export function venueJsonLd(r, siteUrl) {
  const node = { "@type": schemaType(r), name: r.name };
  if (r.address && r.address.street) {
    node.address = { "@type": "PostalAddress", streetAddress: r.address.street, addressLocality: r.address.locality, addressRegion: r.address.region || "FL", postalCode: r.address.postal || undefined, addressCountry: "US" };
  }
  if (/^https:\/\//.test(r.official_url || "")) node.url = r.official_url;
  if (r.cuisine && ["Restaurant", "BarOrPub", "CafeOrCoffeeShop", "FoodEstablishment", "Bakery"].includes(node["@type"])) node.servesCuisine = r.cuisine;
  if (hasCreditedPhoto(r)) node.image = siteUrl + r.photo.src;
  if (r.booking && /^https:\/\//.test(r.booking.url || "") && node["@type"] !== "Place") {
    const b = r.booking;
    if (!held(r, "walk_ins") && b.walk_ins === "no") node.acceptsReservations = "True";
    else if (b.platform && b.platform !== "walk-in") node.acceptsReservations = b.url;
    else if (b.platform === "walk-in") node.acceptsReservations = "False";
  }
  const oh = openingHours(r);
  if (oh) node.openingHours = oh;
  const fy = foundedYear(r);
  if (fy && node["@type"] !== "Place") node.foundingDate = String(fy);
  return node;
}

export function itemListJsonLd(name, venues, siteUrl) {
  return {
    "@type": "ItemList",
    name,
    numberOfItems: venues.length,
    itemListElement: venues.map((r, i) => ({ "@type": "ListItem", position: i + 1, item: venueJsonLd(r, siteUrl) })),
  };
}

/** Serializable card model for server and client components. */
export function cardModel(r) {
  const tip = insiderTip(r);
  return {
    id: r.id,
    name: r.name,
    city: r.city,
    neighborhood: r.neighborhood || null,
    region: r.region,
    category: r.category,
    categoryLabel: CATEGORY_LABELS[r.category] || r.category,
    cuisine: r.cuisine || null,
    whyTags: (r.why_tags || []).filter((t) => WHY_TAG_LABELS[t]),
    occasions: (r.occasions || []).filter((t) => OCCASION_LABELS[t]),
    whyLocalsGo: r.why_locals_go || null,
    whyItsHere: whyItsHere(r),
    seenIn: seenInCount(r),
    tip: tip ? tip.text : null,
    tipSource: tip && /^https:\/\//.test(tip.source_url || "") ? tip.source_url : null,
    recommend: (r.what_critics_recommend || []).slice(0, 3),
    address: formatAddress(r.address),
    officialUrl: /^https:\/\//.test(r.official_url || "") ? r.official_url : null,
    michelin: michelinBadge(r),
    jamesBeard: jamesBeardBadges(r),
    founded: foundedYear(r),
    familyRun: !!(r.family_run && r.family_run.value && /^https:\/\//.test(r.family_run.url || "")),
    signal: r.popularity_signal && r.popularity_signal !== "n.a." ? r.popularity_signal : null,
    sources: editorialSources(r),
    photo: hasCreditedPhoto(r) ? {
      src: r.photo.src, width: r.photo.width, height: r.photo.height, alt: r.photo.alt, position: r.photo.position || "50% 50%",
      credit: r.photo.credit, creditHref: r.photo.credit_href, license: r.photo.license, licenseUrl: r.photo.license_url || null,
    } : null,
    booking: bookingView(r),
    coast: r.coast || null,
  };
}

// ---------- pages ----------

const FOOD = new Set(["restaurant", "brunch", "coffee", "market"]);
const byTierThenName = (a, b) => (topTier(a)?.tier || 9) - (topTier(b)?.tier || 9) || seenInCount(b) - seenInCount(a) || a.name.localeCompare(b.name);

export const GUIDE_PAGES = Object.freeze([
  {
    slug: "best-restaurants-tampa", kind: "cards", thing: "Best Restaurants", place: "Tampa",
    intro: "The tables Tampa people actually take visitors to, from 1905 tile rooms to a steakhouse with a wine cellar the size of a warehouse.",
    pick: (r) => r.city === "Tampa" && FOOD.has(r.category),
  },
  {
    slug: "best-restaurants-st-petersburg", kind: "cards", thing: "Best Restaurants", place: "St. Petersburg",
    intro: "Where St. Pete eats when it isn't showing off: chef owned rooms, Italian institutions and a few downtown favorites.",
    pick: (r) => r.city === "St. Petersburg" && FOOD.has(r.category),
  },
  {
    slug: "hidden-gems-st-pete", kind: "cards", thing: "Hidden Gems", place: "St. Pete",
    intro: "Small, local and easy to walk past. These are the St. Pete spots regulars keep to themselves.",
    pick: (r) => r.city === "St. Petersburg" && (r.why_tags || []).includes("hidden-gem"),
  },
  {
    slug: "best-bars-st-pete", kind: "cards", thing: "Best Bars", place: "St. Pete",
    intro: "Dives, rooftops and cocktail rooms St. Pete locals pick for a night out.",
    pick: (r) => r.city === "St. Petersburg" && ["bar", "nightlife"].includes(r.category),
  },
  {
    slug: "best-restaurants-sarasota", kind: "cards", thing: "Best Restaurants", place: "Sarasota",
    intro: "Sarasota's local favorites, from a backyard fish camp to chef driven dining rooms.",
    pick: (r) => r.city === "Sarasota" && FOOD.has(r.category),
  },
  {
    slug: "old-florida-restaurants", kind: "cards", thing: "Old Florida Restaurants", place: "the Gulf Coast",
    titleOverride: "Old Florida Restaurants on the Gulf Coast: Why Locals Go (2026)",
    intro: "Places that were feeding Florida long before the condos. Every founding year here comes from the restaurant's own story or a cited source.",
    pick: (r) => FOOD.has(r.category) && foundedYear(r) && foundedYear(r) <= 1975,
    sort: (a, b) => foundedYear(a) - foundedYear(b),
  },
  {
    slug: "seen-in-multiple-guides", kind: "cards", thing: "Best of Florida", place: "Multiple Guides",
    titleOverride: "Best of Florida: Seen in Multiple Guides (2026)",
    intro: "Places that show up on more than one independent list. Sponsored listings never count toward the total.",
    pick: (r) => topTier(r)?.tier === 1,
  },
  {
    slug: "eater-approved-tampa", kind: "cards", thing: "Eater Approved Restaurants", place: "Tampa",
    intro: "Tampa spots on Eater's essential lists, with what locals order and how to time a visit.",
    pick: (r) => r.city === "Tampa" && sourceFamilies(r).includes("eater"),
  },
  {
    slug: "highest-rated-by-city", kind: "cards", thing: "Highest Rated Spots", place: "Florida",
    titleOverride: "Florida's Highest Rated Local Spots by City (2026)",
    intro: "Places rated 4.8 or higher from at least 250 reviews on Florida Hidden Spots, as of Dec 2026. Sponsored listings are left out.",
    pick: (r) => topTier(r)?.basis === "fhs",
    groupBy: "city",
  },
  {
    slug: "miami-beli-favorites", kind: "cards", thing: "What Miami's Beli Crowd Ranks Highest", place: "Miami",
    titleOverride: "What Miami's Beli Crowd Ranks Highest (2026)",
    intro: "The Miami restaurants Beli users rank highest, as of Dec 2026. This list covers Miami only.",
    pick: (r) => r.region === "Miami" && sourceFamilies(r).includes("beli"),
  },
  {
    slug: "michelin-florida-2026-gulf-coast", kind: "michelin", thing: "MICHELIN Restaurants", place: "Florida's Gulf Coast",
    titleOverride: "MICHELIN Guide Florida 2026: Gulf Coast Restaurants and How to Book Them",
    intro: "Every 2026 MICHELIN Guide pick on the Gulf Coast and Panhandle that we could confirm is open, with how each one takes bookings.",
    pick: (r) => (r.coast === "Gulf" || r.coast === "Panhandle") && r.sources.some((s) => s.family === "michelin"),
    sort: (a, b) => michelinRank(a) - michelinRank(b) || a.city.localeCompare(b.city) || a.name.localeCompare(b.name),
    minItems: 10,
    note: "The 2026 guide has no Gulf Coast picks in Bradenton, Clearwater or Anna Maria Island.",
  },
  {
    slug: "michelin-florida-2026", kind: "michelin", thing: "MICHELIN Restaurants", place: "Florida",
    titleOverride: "MICHELIN Guide Florida 2026: Every Pick by City",
    intro: "Every 2026 MICHELIN Guide pick in Florida that we could confirm is open, grouped by city.",
    pick: (r) => r.sources.some((s) => s.family === "michelin"),
    sort: (a, b) => michelinRank(a) - michelinRank(b) || a.city.localeCompare(b.city) || a.name.localeCompare(b.name),
    // Publishes once most of the statewide list is checked, not with the Gulf Coast alone.
    minItems: 120,
    groupBy: "city",
  },
  ...NEIGHBORHOODS.map((n) => ({
    slug: n.slug, kind: "cards", thing: "Where Locals Go", place: `${n.name}, ${n.city}`,
    titleOverride: `${n.name} Food Guide: Where Locals Go in ${n.city} (2026)`,
    intro: `Where people who live in ${n.name} eat, drink and spend a free afternoon.`,
    pick: (r) => r.city === n.city && n.match.includes(String(r.neighborhood || "").toLowerCase()),
    neighborhood: true,
  })),
]);

export function guidePage(slug) { return GUIDE_PAGES.find((g) => g.slug === slug) || null; }
export function guideTitle(g) { return g.titleOverride || seoTitle(g.thing, g.place); }

/** Records a guide renders: cards for card pages, listings for MICHELIN pages. */
export function guideVenues(g) {
  const gate = g.kind === "michelin" ? isListable : isCardPublishable;
  return RAW.venues.filter((r) => g.pick(r) && gate(r)).sort(g.sort || byTierThenName);
}
export function isGuidePublished(g) {
  return guideVenues(g).length >= (g.minItems || MIN_CARDS_PER_PAGE);
}
export function publishedGuides() { return GUIDE_PAGES.filter(isGuidePublished); }
export function guidePath(g) { return `${EDITORIAL_INDEX_PATH}/${g.slug}`; }

/** Booking guide rows for one MICHELIN page, by tab, from the venue records. */
export function bookingGuide(venues) {
  const rows = venues.map((r) => ({ r, b: bookingView(r) })).filter((x) => x.b);
  const pick = (key) => rows.filter((x) => x.b.section === key);
  return {
    counters: pick("counters"), weeks: pick("weeks"), walkin: pick("walkin"), pickup: pick("pickup"),
    closed: rows.filter((x) => x.b.section),
    parking: rows.filter((x) => x.b.section && x.b.parking),
  };
}

// The page's top photo. When the cards below show their own photos, the top photo comes
// from a later card so the first card's photo is not repeated straight under it. With
// only one photographed card the page shows no top photo; that card's photo is enough.
export function heroCard(cards, { cardsShowPhotos = true } = {}) {
  const withPhoto = cards.filter((c) => c && c.photo);
  if (!cardsShowPhotos) return withPhoto[0] || null;
  const first = withPhoto[0];
  return withPhoto.find((c) => c.photo.src !== first.photo.src) || null;
}

export function hubCards() { return RAW.venues.filter(isCardPublishable).sort(byTierThenName); }

/** CMS rows: every record, with its fact-check and publish state. */
export function factCheckRows() {
  return RAW.venues.map((r) => ({
    id: r.id,
    name: r.name,
    city: r.city,
    region: r.region,
    needsFactCheck: needsFactCheck(r),
    listing: isListable(r),
    card: isCardPublishable(r),
    blockers: cardBlockers(r),
    openStatus: r.verification ? r.verification.open_status : "unverified",
    checkedBy: r.verification ? r.verification.checked_by || null : null,
    evidenceUrl: r.verification ? r.verification.evidence_url || null : null,
    flags: r.editorial_flags || [],
    holds: (r.booking && r.booking.hold) || [],
    photoNeed: r.photo_need || null,
  }));
}
