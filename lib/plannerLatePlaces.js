// Supplemental walk-in options only. The operator's branch pages supply the
// street address, map pin and weekly hours. Keep an explicit expiry, including
// in saved snapshots. Recheck the branch before extending its verification.
import { buildOwnedHoursRecord, parseOsmOpeningHours } from "./ownedHours.js";
import { distanceMiles } from "./plannerGeo.js";

const verifiedAt = "2026-12-13T22:10:00-05:00";
const expiresAt = "2027-01-12T22:10:00-05:00";
const timezone = "America/New_York";

// Stable, namespaced operator location IDs prevent synthetic Google detail URLs.
const diners = [
  ["Orlando", "6308 International Drive", 28.46084, -81.46682, "orlando-fl-2350"],
  ["St. Augustine", "2729 State Road 16", 29.92141, -81.41779, "saintaugustine-fl-2333"],
  ["Naples", "6531 Dudley Drive", 26.21099, -81.74061, "naples-fl-699"],
  ["Fort Myers", "9420 Daniels Pkwy", 26.54666, -81.79953, "fortmyers-fl-793"],
  ["Ocala", "4011 SW College Road", 29.1449, -82.19114, "ocala-fl-2429"],
  ["Clearwater", "2510 Sunset Point Road", 27.99056, -82.73275, "clearwater-fl-2261"],
  ["Lakeland", "4210 Lakeland Hills Blvd", 28.09655, -81.95214, "lakeland-fl-831"],
  ["Tallahassee", "1939 W Tennessee Street", 30.44844, -84.31618, "tallahassee-fl-1192"],
  ["Melbourne", "4005 W Eau Gallie Blvd", 28.12169, -80.69218, "melbourne-fl-2351"],
].map(([city, street, lat, lng, branch]) => ({
  city, street, lat, lng, id: "wafflehouse:" + branch.split("-").at(-1),
  name: "Waffle House - " + street, url: "https://locations.wafflehouse.com/" + branch + "/",
}));

diners.push(
  { id: "ihop:360157", name: "IHOP - Belvedere Road", street: "1503 Belvedere Road", city: "West Palm Beach",
    lat: 26.6912832, lng: -80.0723694, url: "https://restaurants.ihop.com/en-us/fl/west-palm-beach/breakfast-1503-belvedere-road-360157" },
  { id: "ihop:360168", name: "IHOP - West Atlantic Avenue", street: "4745 West Atlantic Avenue", city: "Delray Beach",
    lat: 26.458323, lng: -80.1186497, url: "https://restaurants.ihop.com/en-us/fl/delray-beach/breakfast-4745-west-atlantic-ave-360168" },
);

const arcades = [
  { id: "ChIJlUpNP_9_54gRQKh-tw2ZX1s", name: "Arcade Monsters - International Drive", city: "Orlando",
    street: "6362 International Drive", lat: 28.4596379, lng: -81.4683551, url: "https://www.arcademonsters.com/international-drive" },
  { id: "ChIJvYhd98kR3ogR9VF5poxZ3Zg", name: "Arcade Monsters - Melbourne", city: "Melbourne",
    street: "835 S Babcock Street", lat: 28.0949304, lng: -80.619956, url: "https://www.arcademonsters.com/melbournepage" },
];

// These are bar hours only. No kitchen, event or late all-ages access implied.
// Gainesville's South arcade has different days and a separate entrance.
const localBars = [
  { id: "ChIJI4ar-cXV54gRVtr3ZWjx_BY", name: "Mutiny Bar Ocala", city: "Ocala", street: "46 S Magnolia Ave, Suite B",
    lat: 29.1859302, lng: -82.1370925, url: "https://mutinyocala.com/",
    hours: "Mo-Su 14:00-02:00" },
  { id: "ChIJA7fK-DH3wogRE19dSK2x8WA", name: "Hogg Daddy's Beach Bar & Grill", city: "Clearwater Beach", street: "752 S Gulfview Boulevard",
    lat: 27.966453024053, lng: -82.822966157672, url: "https://hoggdaddys.com/",
    hours: "Mo-We 11:00-01:00; Th-Sa 11:00-03:00; Su 11:00-24:00" },
  { id: "ChIJD0l76hHj2ogRNaugBrKWCdI", name: "Midnight Tavern", city: "Naples", street: "2800 Davis Boulevard",
    lat: 26.1378365, lng: -81.771718, url: "https://www.midnighttavernfl.com/",
    hours: "Mo-Su 11:00-02:00" },
  { id: "ChIJ4XIALc7f2IgR5sPXg7apS7g", name: "Delray Hideaway", city: "Delray Beach", street: "1045 E Atlantic Ave, Suite B",
    lat: 26.4619685, lng: -80.0616596, url: "https://delrayhideaway.com/",
    hours: "Mo-Su 12:00-02:00" },
  { id: "ChIJH3GpSl5H3YgRMEWfYcl1NYI", name: "Brewlands Bar & Billiards North", city: "Lakeland", street: "5161 US Hwy 98 N",
    lat: 28.1099194, lng: -81.9722155, url: "https://brewlandsbilliards.com/contact/",
    hours: "Mo-Sa 12:00-02:00; Su 12:00-01:00" },
  { id: "ChIJLd_uxonW2IgRCHBSV77RI9E", name: "Roxy's Pub", city: "West Palm Beach", street: "309 Clematis St",
    lat: 26.7134191, lng: -80.0523365, url: "https://www.roxyspub.com/",
    hours: "Mo-Th 12:00-03:00; Fr 11:00-04:00; Sa 12:00-04:00; Su 12:00-03:00" },
  { id: "arcadeplex:arcade-bar-north", name: "Arcade Bar North", city: "Gainesville", street: "15 N Main St",
    lat: 29.6523384, lng: -82.3248185, url: "https://www.thearcadeplex.com/arcade-bar-north",
    hours: "Mo-Su 17:00-01:45" },
  { id: "ChIJ4yHHcQC35YgRLi8gaGqTxGI", name: "The Circuit Arcade Bar", city: "Jacksonville", street: "19 N Ocean St",
    lat: 30.3263706, lng: -81.6564101, url: "https://thecircuitbarcade.com/",
    hours: "Mo-Fr 16:00-02:00; Sa-Su 12:00-02:00" },
  { id: "ChIJ5ys3-BXa5ogR7LWbMfLmiTA", name: "Froggy's Saloon", city: "Daytona Beach", street: "800 Main St",
    lat: 29.2262421, lng: -81.0092468, url: "https://www.thefroggyssaloon.com/",
    hours: "Mo-Su 07:00-02:00" },
].map(place => ({ ...place, primaryType: "bar", category: "nightlife",
  checked: "2026-12-14T06:32:00-05:00", expiry: "2027-01-13T06:32:00-05:00" }));

const rows = [
  ...localBars,
  { id: "ChIJ-dhmi5Un5IgR5b_-9UlJ2EE", name: "Barley Republic", city: "St. Augustine", street: "48 Spanish Street",
    lat: 29.8952778, lng: -81.3138889, url: "https://www.barleyrepublic.com/contact",
    primaryType: "pub", category: "nightlife", hours: "Mo-Fr 17:00-02:00; Sa-Su 11:00-02:00" },
  { id: "ChIJrcyv1ZI53YgR3AoCzIoI7tE", name: "Revival", city: "Lakeland", street: "119 S Kentucky Ave",
    lat: 28.0434069, lng: -81.9552988, url: "https://revivallakeland.com/visit",
    primaryType: "bar", category: "nightlife", hours: "Mo 13:00-24:00; Tu-Th 13:00-02:00; Fr-Sa 12:00-02:00; Su 15:00-24:00" },
  { id: "ChIJO7vOprv17IgRpCG_zMRIVpQ", name: "926 Bar & Grill", city: "Tallahassee", street: "926 W Tharpe St",
    lat: 30.4642945, lng: -84.2980129, url: "https://www.926bar.com/location",
    primaryType: "bar_and_grill", category: "nightlife", hours: "Mo-Su 16:00-02:00" },
  { id: "ChIJSaQDBuNB24gR9p9LdqtWEe0", name: "Downtown House of Pizza", city: "Fort Myers", street: "1520 Hendry Street",
    lat: 26.6439163, lng: -81.8696354, url: "https://downtownhouseofpizza.com/",
    primaryType: "pizza_restaurant", category: "food", hours: "Mo-Tu 10:00-22:00; We-Th 10:00-01:00; Fr-Su 10:00-02:00" },
  ...arcades.map(place => ({ ...place, category: "attractions", type: "arcade", primaryType: "video_arcade",
    hours: "Mo-Fr 10:00-02:00; Sa-Su 09:00-02:00" })),
  ...diners.map(place => ({ ...place, category: "food", type: "restaurant", primaryType: "restaurant", hours: "24/7" })),
];

export function latePlaces(origin, nowMs = Date.now()) {
  if (!Number.isFinite(origin?.lat) || !Number.isFinite(origin?.lng) || !Number.isFinite(nowMs)) return [];
  return rows.flatMap(({ street, hours, checked = verifiedAt, expiry = expiresAt, ...place }) => {
    if (nowMs < Date.parse(checked) || nowMs >= Date.parse(expiry)) return [];
    const miles = distanceMiles(origin, place);
    if (!Number.isFinite(miles) || miles * 1.609344 > 16) return [];
    const parsed = parseOsmOpeningHours(hours);
    if (!parsed) return [];
    const record = buildOwnedHoursRecord({ ...parsed, timezone, verifiedAt: checked, source: "editorial_curated" });
    if (!record) return [];
    return [{
      ...place, state: "FL", address: street + ", " + place.city + ", FL",
      ownedHours: { ...record, expiresAt: expiry },
    }];
  });
}
