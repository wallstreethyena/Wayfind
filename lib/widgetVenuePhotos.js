// lib/widgetVenuePhotos.js: the photo of an event's own venue, for the iPhone
// widget (owner, 2026-12-25: every event needs a picture behind its date). Only
// openly licensed photos of that exact venue, each with its credit. First the
// files reviewed here (sources in public/places/CREDITS.md), then the licensed
// row Wayfind already keeps for the venue's place id (lib/freePhoto.js). Google
// photos are never used: they may not leave Google's own terms.
import { christmasPlaceFor } from "./christmasPlacePhotos.js";
import { eventGridVenuePlaceId } from "./eventGridVenuePhoto.js";
import { isAllowedLicense } from "./photoRights.js";

const venue = (file, city, names, by, license, page) => ({ src: `/places/venues/${file}.webp`, city, names, credit: `${by}, ${license}`, license, page: "https://commons.wikimedia.org/wiki/File:" + page });
export const WIDGET_VENUE_PHOTOS = Object.freeze([
  venue("van-wezel", "Sarasota", ["van wezel"], "Murphy", "CC BY-SA 4.0", "Van_Wezel_Performing_Arts_Hall.jpg"),
  venue("florida-theatre", "Jacksonville", ["florida theatre"], "bubba73", "CC BY-SA 3.0", "Florida_Theatre,_Jacksonville,_FL,_U.S..jpg"),
  venue("camping-world-stadium", "Orlando", ["camping world stadium"], "Quintin Soloviev", "CC BY 4.0", "Camping_World_Stadium.jpg"),
  venue("kravis-center", "West Palm Beach", ["kravis center"], "Mjrmtg", "CC BY 4.0", "Kravis_Center_for_the_Performing_Arts,_West_Palm_Beach.jpg"),
  venue("raymond-james-stadium", "Tampa", ["raymond james stadium"], "Devin Morris", "CC BY-SA 4.0", "Raymond_James_Stadium_Aerial.jpg"),
  venue("hard-rock-stadium", "Miami Gardens", ["hard rock stadium"], "A.J. Lipp", "CC BY-SA 4.0", "Hard_Rock_Stadium.jpg"),
  venue("pier-60", "Clearwater", ["pier 60"], "Jec8992", "CC BY-SA 3.0", "Beautiful_Crystal_clear_Surf_at_Pier_60_in_April_2013.jpg"),
  venue("saenger-pensacola", "Pensacola", ["saenger theatre"], "Ebyabe", "CC BY-SA 3.0", "Pensacola_Saenger_Thtr01.jpg"),
  venue("arsht-center", "Miami", ["arsht center"], "D. Benjamin Miller", "CC0", "Adrienne_Arsht_Center,_March_31,_2023.jpg"),
]);

// Venues whose event rows carry no place id, matched to the inventory place of
// the same name within a third of a mile on 2026-12-25. Each has a licensed photo.
const PLACE_OF = new Map(Object.entries({
  "bonnet springs park|lakeland": "ChIJrwZdPRk53YgRsOMStUtcui8",
  "busch gardens tampa bay|tampa": "ChIJhRo4DU_GwogRUgjhMAj-pag",
  "coquina beach|bradenton beach": "ChIJV7hk7dQTw4gRNDR1PONlwis",
  "edison ford winter estates|fort myers": "ChIJVVUNg8JB24gRo5VjblNO_c8",
  "florida botanical gardens|largo": "ChIJezXdDzL6wogRvqox_SAS_vg",
  "frank brown park|panama city beach": "ChIJHdRIEU2Mk4gRfAM5vKPoRxk",
  "harry p leu gardens|orlando": "ChIJCRCYGrx654gR3G9qoVbWlpY",
  "historic downtown mount dora|mount dora": "ChIJuYwQ0Eyj54gRYVsZQPyT6JU",
  "legoland florida resort|winter haven": "ChIJ38rlfogN3YgRGic46M9dbLw",
  "marie selby botanical gardens|sarasota": "ChIJPTvxtmpAw4gReToYD5mTNwE",
  "naples botanical garden|naples": "ChIJlcQil-Pj2ogRZXbB55ldZcQ",
  "pinecrest gardens|pinecrest": "ChIJuyCMUy3G2YgRyrGn93iiGoM",
  "sanborn square park|boca raton": "ChIJwcWKRRvi2IgR8dZWLtSqJyk",
  "seaworld orlando|orlando": "ChIJfyPWjCh-54gR1SvWozmef5k",
  "tropicana field|st petersburg": "ChIJkXdv95vhwogR3e84WZCqrJ4",
  "universal orlando resort|orlando": "ChIJvRBCrN9-54gRGZuuaCLGrQE",
  "zoo miami|miami": "ChIJFY7wCsjD2YgRn8R_2IMRjtw",
  "zootampa at lowry park|tampa": "ChIJBQ5SjLHGwogRL4X19g4J5tI",
}));
const norm = (v) => String(v || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** The reviewed photo of this event's venue, or null. */
export function reviewedVenuePhoto(row) {
  const name = ` ${norm(row.venue)} `, city = norm(row.city);
  return WIDGET_VENUE_PHOTOS.find((p) => norm(p.city) === city && p.names.some((n) => name.includes(` ${n} `))) || null;
}

/** The Google place id of this event's venue, or "". Names the place only: no Google call is made. */
export function widgetVenuePlaceId(row) {
  return row.place_id || christmasPlaceFor(row.event_id) || christmasPlaceFor(row.slug)
    || PLACE_OF.get(`${norm(row.venue)}|${norm(row.city)}`) || eventGridVenuePlaceId(row) || "";
}

/** A licensed row from lib/freePhoto.js as { src, credit, license }, or null. */
export function licensedVenuePhoto(free) {
  if (!free || !isAllowedLicense(free.license) || !free.attributionText) return null;
  let url;
  try { url = new URL(free.url); } catch { return null; }
  // Vault photos are served resized through Wayfind's own /_next/image
  // (lib/photoVault.js, 2026-12-30). The widget wants the plain file, so
  // unwrap the original vault URL first.
  if (url.pathname === "/_next/image" && url.searchParams.get("url")) {
    try { url = new URL(url.searchParams.get("url")); } catch { return null; }
  }
  if (!/\.(?:jpe?g|png|webp)$/i.test(url.pathname)) return null;
  const src = url.hostname === "www.gowayfind.com" ? url.pathname
    : /^[a-z0-9]+\.supabase\.co$/.test(url.hostname) && url.pathname.includes("/public/place-photos/") ? url.origin + url.pathname.replace("/render/image/public/", "/object/public/") : null;
  return src ? { src, credit: free.attributionText, license: free.license } : null;
}
