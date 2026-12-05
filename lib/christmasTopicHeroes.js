// lib/christmasTopicHeroes.js: the hero photo for every Christmas overview page
// (/christmas-in-florida/<topic>). Reviewed 2026-12-04 (SEO trend pages).
//
// Rule (owner, premium bar): every page opens on a real, licensed Florida
// photo that matches it, never a blank hero. Reviewed guide heroes are reused
// where they fit; the rest are Unsplash photos of the named Florida place,
// hotlinked from images.unsplash.com as Unsplash's API terms require, each
// viewed before use. Captions say only what the photo shows.
import { guideHero } from "./guideHero.js";
import { guidePickPhoto } from "./guidePickPhotos.js";

const unsplash = (id, { alt, caption, credit, page, position = "50% 50%" }) => Object.freeze({
  src: `https://images.unsplash.com/${id}?auto=format&fit=crop&fm=jpg&q=80&w=1600&h=1067`,
  alt, caption, credit, creditHref: page, source: page,
  license: "Unsplash License", licenseUrl: "https://unsplash.com/license",
  width: 1600, height: 1067, position, kind: "documentary", reviewedAt: "2026-12-04",
});

const OCEAN_DRIVE_GOLD = unsplash("photo-1779333466753-772495d49426", {
  alt: "Palm trees wrapped in white string lights in front of the lit Waldorf Towers Hotel on Ocean Drive in Miami Beach at night",
  caption: "Palm trees wrapped in string lights on Ocean Drive, Miami Beach.",
  credit: "Sunira Moses", page: "https://unsplash.com/photos/illuminated-city-street-with-buildings-and-palm-trees-at-night-U9MMLQwMcG4",
});
const OCEAN_DRIVE_BLUE = unsplash("photo-1779333429848-d6494e6b11ff", {
  alt: "Art Deco hotels lit blue and purple behind palm trees wrapped in string lights at 10th Street and Ocean Drive in Miami Beach at night",
  caption: "Palm trees in string lights at 10th Street and Ocean Drive, Miami Beach.",
  credit: "Sunira Moses", page: "https://unsplash.com/photos/vibrant-nightlife-scene-with-neon-lit-buildings-and-palm-trees-M99uIpg7PGM",
});
const NAPLES_PIER = unsplash("photo-1664733062150-002f3858f3c8", {
  alt: "The Naples Pier at sunset, with its lit shelter at the end and orange clouds reflected on the Gulf",
  caption: "Sunset at the Naples Pier.",
  credit: "Rolando Yera", page: "https://unsplash.com/photos/a-sunset-over-a-beach-bLHkOxgNvj4",
});
const WEST_PALM = unsplash("photo-1645986943858-90a5a28a3629", {
  alt: "A waterfront skyline silhouetted against an orange sunrise sky and reflected in calm water, photographed from West Palm Beach",
  caption: "Sunrise over the water, photographed from West Palm Beach.",
  credit: "Joacim Henning", page: "https://unsplash.com/photos/a-large-body-of-water-with-a-city-in-the-background-AU7OJQINVZw",
});
const COCOA_PIER = unsplash("photo-1639431312305-e5b6b596878f", {
  alt: "The thatched roof Rikki Tiki Tavern at the end of the Cocoa Beach Pier silhouetted against an orange dawn sky",
  caption: "Dawn at the Rikki Tiki Tavern on the Cocoa Beach Pier.",
  credit: "Matt Benson", page: "https://unsplash.com/photos/a-pier-with-a-thatched-roof-at-sunset-7LdhCiwP9to",
});
const PENSACOLA_BEACH = unsplash("photo-1617370851257-82990922786f", {
  alt: "Pensacola Beach from the pier at sunset, with white sand, green Gulf water and beachfront hotels under pink clouds",
  caption: "Pensacola Beach at sunset.",
  credit: "Edgar Serrano", page: "https://unsplash.com/photos/people-on-beach-during-daytime-OehMzHBi-mo",
});

export const CHRISTMAS_TOPIC_HEROES = Object.freeze({
  parades: guideHero("florida-christmas-boat-parades-2026"),
  "light-shows": guideHero("free-christmas-lights-florida-2026"),
  "zoo-lights": guidePickPhoto("jacksonville-christmas-by-area-budget-2026", "ZOOLights at Jacksonville Zoo and Botanical Gardens"),
  nutcracker: guidePickPhoto("florida-nutcracker-and-holiday-shows-2026", "The Nutcracker at Orlando Ballet"),
  "tree-lightings": guideHero("florida-christmas-markets-and-towns-2026"),
  "boat-parades": guideHero("florida-christmas-boat-parades-2026"),
  "light-up-nights": OCEAN_DRIVE_GOLD,
  "drive-thru-lights": guideHero("florida-holiday-nights-out-2026"),
  santa: guideHero("florida-christmas-markets-and-towns-2026"),
  snow: guideHero("florida-snow-and-ice-2026"),
  "christmas-markets": guideHero("florida-christmas-markets-and-towns-2026"),
  "christmas-trains": guideHero("florida-santa-and-christmas-trains-2026"),
  free: guideHero("free-christmas-lights-florida-2026"),
  "tampa-bay": guideHero("river-of-lights-tampa-2026"),
  orlando: guideHero("florida-theme-park-christmas-2026"),
  "sarasota-bradenton": guideHero("florida-holiday-nights-out-2026"),
  "fort-myers-naples": NAPLES_PIER,
  "miami-fort-lauderdale-keys": OCEAN_DRIVE_BLUE,
  "palm-beach-treasure-coast": WEST_PALM,
  "jacksonville-st-augustine": guideHero("free-christmas-lights-florida-2026"),
  "daytona-space-coast": COCOA_PIER,
  "north-florida": guideHero("florida-snow-and-ice-2026"),
  panhandle: PENSACOLA_BEACH,
});

export const christmasTopicHero = (slug) => CHRISTMAS_TOPIC_HEROES[slug] || null;
