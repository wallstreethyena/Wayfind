// lib/notPublicPlaces.js — places that are REAL but NOT open to the public, so
// they never belong on a public discovery surface (landing lists, inventory
// rails, the /places sitemap). Zero imports, pure, client-safe.
//
// Keep the ingested record and its references. This registry also protects
// public surfaces while a reviewed inventory correction is rolling out.
// Keyed by the EXACT Google place_id, never by name: a name match would also
// swallow an honest namesake elsewhere. Each entry carries the reason and the
// owner decision date so the call is reviewable and reversible.
//
// Same intent as the inventory `excluded` column (lib/inventoryServe.js
// rankInventory, lib/ownedPool.js isServableRow), for a row we cannot flip in
// the database from a code change.
export const NOT_PUBLIC_PLACES = Object.freeze([
  {
    place_id: "ChIJWSN54VZBw4gRJeqLPipSLEM",
    name: "Le Mans Kitchen",
    address: "707 S Washington Blvd, Sarasota",
    reason: "A kitchen inside the Sarasota Ford dealership, curated exclusively for its customers. Not a public restaurant.",
    decided: "2026-09-29",
    decidedBy: "owner",
  },
  {
    place_id: "ChIJZUZzwm5Aw4gR1qnftvzg0lg",
    name: "Indigenous Restaurant",
    address: "239 S Links Ave, Sarasota",
    reason: "Permanently closed after 15 years in Sarasota (confirmed by Sarasota Magazine 2026-09-15 and OpenTable Permanently Closed; #2132). Suppressed on all public serve surfaces while canonical migration awaits SUPABASE_ACCESS_TOKEN.",
    decided: "2026-11-03",
    decidedBy: "owner",
  },
  {
    place_id: "ChIJS3ph1cZBw4gRMN6aPhWyqWA",
    name: "3Natives",
    permanentlyClosed: true,
    address: "46 S Palm Ave, Unit 46, Sarasota, FL 34236",
    reason: "The Sarasota Herald-Tribune reported the closure notice on this storefront on November 30, 2026.",
    decided: "2026-12-13",
    decidedBy: "editorial",
  },
  {
    place_id: "ChIJ0_gvQwZ_54gRg-1Rx3uKdH4",
    name: "Animal Actors On Location!",
    permanentlyClosed: true,
    address: "Universal Studios Florida, Orlando",
    reason: "Universal Orlando lists the show on its retired attractions page (universalorlando.com, read 2027-01-01); it closed in November 2026.",
    decided: "2027-01-01",
    decidedBy: "editorial",
  },
  {
    place_id: "ChIJva0WFpF_54gRqCczazZtWTI",
    name: "DreamWorks Destination",
    permanentlyClosed: true,
    address: "Universal Studios Florida, Orlando",
    reason: "The show closed in January 2023 and DreamWorks Imagination Celebration took its place (orlandoinformer.com, read 2027-01-01).",
    decided: "2027-01-01",
    decidedBy: "editorial",
  },
  {
    place_id: "ChIJ5Q4Rlah_3YgRxUbJV0Gg9IM",
    name: "Sounds Like Summer Concert Series",
    permanentlyClosed: true,
    address: "EPCOT, Lake Buena Vista",
    reason: "A past concert series. TouringPlans lists it as closed since July 24, 2016 (touringplans.com/epcot/attractions/closing-dates, read 2027-01-01).",
    decided: "2027-01-01",
    decidedBy: "editorial",
  },
  {
    place_id: "ChIJK7ST4nWt2YgRIdafzOJWdi0",
    name: "Honey Veil Aventura Mall",
    address: "Aventura Mall, Aventura",
    reason: "Not open yet: the mall's own page says Coming Soon (aventuramall.com/dining/honey-veil, read 2027-01-01). Remove this entry when it opens.",
    decided: "2027-01-01",
    decidedBy: "editorial",
  },
]);

const IDS = new Set(NOT_PUBLIC_PLACES.map((e) => e.place_id));

// Only return a public closure notice for a reviewed storefront. Restricted
// access, exclusion and similarly named branches are not proof of closure.
export function confirmedClosure(id) {
  return NOT_PUBLIC_PLACES.find((p) => p.permanentlyClosed && p.place_id === id) || null;
}

/** Exact place_id match only. Accepts an id string or a row/place/pick object. */
export function isNotPublicPlace(x) {
  if (!x) return false;
  const id = typeof x === "string" ? x : (x.id || x.place_id || x.placeId || null);
  return typeof id === "string" && IDS.has(id);
}
