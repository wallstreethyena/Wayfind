// app/components/curatedData.js — wave 2 of the app/home.js decomposition.
//
// This file is DATA ONLY: the owner's first-party, hand-written curation, keyed
// by place name. Not one line of it is logic. Everything that DECIDES anything
// with this data — wfNorm, BEST_OF_SET / LOCAL_FAVE_SET, inCuratedRegion,
// faveTier, featuredBoost, curatedFor — deliberately stays in home.js, because
// scripts/check-geo-gated-boosts.mjs reads app/home.js directly and pins those
// predicates there.
//
// This file IS in scripts/lib/shellSrc.mjs, and curatedDetailNotes.js lives in
// app/components/sheets/ (also covered by shellSrc.mjs), so every content
// guardrail that greps the shell for a curated name or note still sees all of it.

export const BEST_OF_NAMES = ["Selva Grill","Owens Fish Camp","Indigenous","Michael's On East","Duval's","Cafe Barbosso","Morton's Market","Marina Jack","Mirna's Cuban Cuisine","Mimi's Brasserie","Florence and the Spice Boys","Ringside","Station 400","Mademoiselle Paris","Focaccia Sandwich","Arts & Central","Siesta Key Summer House","C'est La Vie","Columbia Restaurant","99 Bottles","The Ringling","Marie Selby Botanical Gardens","Mote Marine","Myakka River State Park","Sarasota Opera House","The Bay Park","Lido Beach","Siesta Key Beach","St. Armands Circle","St. Regis Longboat Key","Beach House Waterfront","Wicked Cantina","Anna Maria Oyster Bar","Bridge Street Bistro","Pier 22","The Sandbar Restaurant","The Ugly Grouper","The Waterfront Restaurant","Beach Bistro","Calusa Brewing","Big Top Brewing","Motorworks Brewing","JDub's Brewing","Cask & Ale"];
export const LOCAL_FAVE_EXTRA = ["Se7en Bites","White Wolf Cafe","Olive Eats","The Breakfast Cottage","Sun Garden Cafe","Toastique","Focaccia","Mouthole Smashburgers","Fin & Tonic","The 1818 Grill","Lefty's Oyster","Rufa","Peruvian Grill","El Ceviche","Aji Ceviche Bar","Big Water Fish Market","Kolucan Mexican","Tsunami Sushi","Euphemia Haye","Fiorelli Winery","Burns Court Cinema","Elysian Fields","Der Dutchman","Smoqehouse","Coquina Beach Cafe","Gulf Drive Cafe","Skinny's Place","The Doctor's Office","Rod n Reel Pier","Poppo's Taqueria","Sign of the Mermaid","Blue Marlin Grill","Island Creperie","The Donut Experiment","Bridge Tender Inn","O'Bricks","Chateau 13","enRich Bistro","Joey D's","Oma'z Pizza","Darwin Brewing","Sarasota Brewing Company","Mandeville Beer Garden","Oak & Stone","3 Keys Brewing","Brew Life","3 Car Garage Brewing","Good Liquid Brewing","3 Bridges Brewing","Off the Wagon","Origin Craft Beer","Cock & Bull","Evie's Tavern","Loaded Cannon Distillery","Vin Cella","Siesta Key Wine Bar","Growler's Pub","Sun King Sarasota"];

// Owner-shot photos (Gabe's own, licensing clean). Keys are lowercase name
// fragments matched with includes(); photos prepend to the Google gallery.
export const WAYFIND_PHOTOS = {
  // v7.29 PERF — 1.09MB of owner-shot JPEGs became 424KB of WebP at the width
  // the gallery actually paints. WAYFIND_PHOTOS feeds bare <img src> strings, so
  // there is no <picture> to fall back from and WebP is the safe format here.
  "parc soleil": ["/opt/wf-parcsoleil-1-1000.webp", "/opt/wf-parcsoleil-2-1000.webp", "/opt/wf-parcsoleil-3-1000.webp"],
};

export const WAYFIND_FEATURED = {
  // Keys MUST be wfNorm-normalized (lowercase, & -> and, no spaces or
  // punctuation) so featuredBoost's lookup actually matches. Earlier spaced
  // keys ("hilton orlando" etc.) never fired.
  "trexcafe": 18,
  "hiltonorlando": 14,
  "seaworldorlando": 6,
  "cityworks": 12,
  "eggsupgrill": 8,
  "amcdisneysprings": 10,
  "amcdineindisneysprings": 10,
  "everglazed": 8,
  "kbob": 12,
  "kbop": 12,
  "safariwilderness": 16,
  "safariwildernessranch": 16,
  "girafferanch": 16,
  "wildbillsairboattours": 15,
  "wildbillsairboat": 15,
  "piratesdinneradventure": 8,
  "wonderworks": 8,
  "gatorland": 12,
  "dinosaurworld": 14,
  "legolandflorida": 10,
  "legoland": 10,
  "peppapigthemepark": 12,
  "sealife": 8,
  "boggycreekairboat": 13,
  "boggycreekairboatadventures": 13,
  "dezerlandpark": 12,
  "chocolatekingdom": 12,
};
