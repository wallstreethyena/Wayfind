// scripts/test-card-photo-fallback.mjs — home/browse PlaceCard photo ladder
// (owner, 2026-09-28: "a lot of the places don't have pictures").
// A Google-id row with no ref, or whose ref dies, falls back to the SAME
// place-scoped /api/photo?place=<id> rung landing cards use — never to another
// place's photo, never for a non-Google id.
import { readFileSync } from "node:fs";
import { ownedPlacePhotoSrc, cardImageSrc, isPlaceOwnedPhotoUrl, shelfCardPhoto, listingCardPhoto } from "../lib/placePhoto.js";
import { eventGridVenuePlaceId, eventGridVenueHosted } from "../lib/eventGridVenuePhoto.js";
import { isOwnedPhotoUrl } from "../lib/placePhotoServe.js";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

let pass = 0;
const fail = (m) => { console.error("test-card-photo-fallback: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); pass++; };

const gid = "ChIJN1t_tDeuEmsRUsoyG83frY4";
ok(ownedPlacePhotoSrc(gid) === "/api/photo?place=" + gid + "&g=2&w=1200", "Google id → place-scoped photo route");
ok(ownedPlacePhotoSrc("fsq:4b5f0c2af964a520") === "", "Foursquare id never guesses a Google photo route");
ok(ownedPlacePhotoSrc("some-internal-slug") === "", "internal slug never guesses a venue-photo URL");
ok(ownedPlacePhotoSrc(null) === "" && ownedPlacePhotoSrc(undefined) === "", "missing id is empty, never 'undefined'");
ok(cardImageSrc({ id: gid }) === ownedPlacePhotoSrc(gid), "the landing ladder and the home card agree on the place rung");
ok(shelfCardPhoto({ id: gid }) === ownedPlacePhotoSrc(gid, 1200), "a shelf with no photo string still asks for that place");
ok(shelfCardPhoto({ id: gid, photoRef: "places/" + gid + "/photos/wfplacediscovery" }).includes("w=1200"), "a shelf ref uses the retina rendition");
ok(shelfCardPhoto({ id: "not-a-place" }) === "", "a shelf slug does not invent a photo route");
ok(listingCardPhoto({ name: "Parade", id: "boat-parade" }) === "", "an event with no venue id stays empty");
ok(listingCardPhoto({ name: "Show", place_id: gid }) === ownedPlacePhotoSrc(gid, 1200), "an event with no picture still uses its venue");
ok(listingCardPhoto({ image: "/events/verified-science.webp", place_id: gid }).includes("verified-science.webp"), "a picture already on the card stays the cover");
const vinoy = "ChIJESS-JgvhwogRnfB1lK46okc";
ok(eventGridVenuePlaceId({ venue: "Vinoy Park", city: "St. Petersburg", name: "Mainsail Art Fest" }) === vinoy, "Vinoy Park in St. Petersburg is the existing park, not a new row");
ok(listingCardPhoto({ venue: "Williams Park", city: "St. Petersburg", name: "Beer Wine & Spirits Fest" }) === ownedPlacePhotoSrc("ChIJPcVLPpzhwogRfnFRIurhvxs", 1200), "an empty event card uses the matched park photo");
ok(eventGridVenuePlaceId({ venue: "Vinoy Park", city: "St. Petersburg", name: "St. Pete Beach boat parade" }) === "", "a parade does not inherit a single park photo");
ok(eventGridVenuePlaceId({ venue: "Vinoy Park", city: "St. Petersburg", christmas: true, name: "Holiday concert" }) === "", "a Christmas card stays out of this venue map");
ok(eventGridVenuePlaceId({ venue: "Sims Park", city: "New Port Richey", name: "Chasco Fiesta" }) === "", "a splash pad inside a park is not the park");
ok(listingCardPhoto({ venue: "Raymond James Stadium", city: "Tampa", name: "Gasparilla Bowl" }).includes("rjs_aerial.jpg"), "Raymond James uses the stadium photograph");
ok(eventGridVenueHosted({ venue: "Raymond James Stadium", city: "Tampa", name: "Gasparilla Bowl" }).attr.includes("CC BY-SA 4.0"), "the stadium photograph keeps its credit");
ok(listingCardPhoto({ venue: "Florida Railroad Museum", city: "Parrish", name: "scenic train ride" }).includes("frrm_yard.jpg"), "the Parrish museum uses its own locomotives");
ok(listingCardPhoto({ venue: "Raymond James Stadium", city: "Tampa", name: "Gasparilla parade" }) === "", "a parade at the stadium stays on the tile");
ok(listingCardPhoto({ venue: "Hard Rock Stadium", city: "Miami Gardens", name: "Orange Bowl" }).includes("hard-rock-stadium"), "Hard Rock Stadium uses the bowl photograph");
ok(listingCardPhoto({ venue: "Flagler Credit Union Stadium (FAU)", city: "Boca Raton", name: "Boca Raton Bowl" }).includes("fau-stadium"), "the Boca Raton Bowl uses the FAU stadium photograph");
ok(listingCardPhoto({ venue: "German-American Society", city: "Pinellas Park", name: "Sausage Fest" }).includes("german-american-society"), "the sausage fest uses the society's own grounds photograph");
ok(eventGridVenuePlaceId({ venue: "The Ringling (Grand Tasting)", city: "Sarasota", name: "Forks and Corks" }) === "ChIJ6y2dx9g_w4gRWoZIRhLk-JI", "Forks and Corks uses the existing Ringling museum row");
ok(eventGridVenueHosted({ venue: "Roser Church Sanctuary parking lot", city: "Anna Maria", name: "Anna Maria Vintage Flea Market" }).attr === "Roser Church", "the flea market uses the church's own photograph, not the text flyer");

// Structural: inside PlaceCard, the place rung is computed from p.id and used as
// both the primary-of-last-resort and the error fallback of the SAME <FallbackImg>.
const src = readFileSync("app/home.js", "utf8");
const start = src.search(/\nfunction PlaceCard\(/);
ok(start > 0, "positive control: PlaceCard found");
const body = src.slice(start, start + 20000);
ok(/import \{ ownedPlacePhotoSrc \} from "\.\.\/lib\/placePhoto";/.test(src), "home.js imports ownedPlacePhotoSrc");
ok(/const cardPlaceSrc = ownedPlacePhotoSrc\(p && p\.id\);/.test(body), "PlaceCard derives the place rung from ITS OWN id");
ok(/const cardPrimarySrc = cardPhoto \|\| \(p && p\.photo\) \|\| cardPlaceSrc;/.test(body), "a card with no ref still gets the place rung");
ok(/<FallbackImg src=\{cardPrimarySrc\} fallbackSrc=\{cardPlaceSrc && cardPlaceSrc !== cardPrimarySrc \? cardPlaceSrc : undefined\}/.test(body), "a dead ref retries through the place rung");
ok(/placeFallback=\{<PlaceCardPhotoFallback name=\{p\.name\}\s*\/>/.test(body), "a place-card miss renders the shared unavailable-photo state");

const { loadComponent } = await import("./lib/jsxLoad.mjs");
const { resolve } = await import("node:path");
const { default: PlaceCardPhotoFallback, placeInitials } = await loadComponent(resolve("app/components/PlaceCardPhotoFallback.js"), process.cwd());
const restaurants = ["Restaurant iDalia", "OSAKA Sushi & Grill", "Mizu Sushi & Hibachi Express", "Michael John's"];
for (const [index, name] of restaurants.entries()) {
  const html = renderToStaticMarkup(React.createElement(PlaceCardPhotoFallback, { name }));
  ok(html.includes("wf-place-photo-unavailable") && html.includes('data-photo-fallback="unavailable"'), name + " has an explicit unavailable-photo state");
  ok(!html.includes("Photo unavailable") && !html.includes(">" + ["RI", "OS", "MS", "MJ"][index] + "<"), name + " never prints placeholder words or monogram letters");
  ok(/aria-label="Photo not available for /.test(html), name + " keeps an accessible no-photo name");
  ok(!/<img\b|<picture\b|\.webp|data-card-photo-request/.test(html), name + " cannot render a substitute photo");
}

ok(placeInitials() === "WF" && placeInitials("  Étoile  Bistro  ") === "ÉB", "monograms handle missing names, accents, and spaces");

for (const src of ["/place-photos/representative/food.webp", "https://www.gowayfind.com/place-photos/representative/dining.webp?v=1"]) {
  ok(!isPlaceOwnedPhotoUrl(src) && !isOwnedPhotoUrl(src), "a retired illustration is rejected by the client and server venue-photo selectors");
  ok(cardImageSrc({ id: gid, photo_url: src }) === ownedPlacePhotoSrc(gid), "an old illustration retries the same venue");
}
const exact = "/place-photos/venue-a.webp";
ok(isPlaceOwnedPhotoUrl(exact) && isOwnedPhotoUrl(exact) && cardImageSrc({ id: gid, photo_url: exact }) === exact,
  "an exact owned photo still takes precedence");
console.log(`test-card-photo-fallback: OK — ${pass} exact-source and unavailable-state assertions`);
