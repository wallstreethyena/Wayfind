// lib/officialDescriptionFills.js - SERVER-ONLY, pure data. The second free
// source for the last tier of /api/editorial (2026-10-14), used when no guide
// pick describes a place that visitors open often.
//
// Each entry is a short factual description WRITTEN IN WAYFIND'S OWN WORDS from
// what the venue (or the agency that runs it) says about itself on its own page.
// Nothing is copied: no sentence of the source is reproduced, and nothing is
// taken from Google, a review site or a magazine.
//
// Rules, enforced by scripts/test-guide-description-fills.mjs:
//   - `sourceUrl` is the exact official page read, `verifiedOn` the day it was read;
//   - the text states only what that page states: no hours, days, prices, years,
//     dates, phone or address, no ranking or superlative, no "new / newest";
//   - no dashes, no Wayfind self talk, no generic filler phrases, and no
//     sentence shared with any other place's description;
//   - only `why` is filled. Best time and Local tip stay blank: an official page
//     is evidence for what the place IS, not for when to go or an insider move.
// Disney venues are deliberately absent: the owner's standing rule forbids any
// automated reading of disneyworld.disney.go.com.
// Wikipedia / Wikidata (CC BY-SA) is deliberately not used: the editorial
// payload carries a hostname list only, with no license notice or share alike
// surface, so the attribution the license requires cannot be shown.
export const OFFICIAL_DESCRIPTION_FILLS = [
  {
    placeId: "ChIJa7bjTAB_54gR-M-m-KIOCP0", name: "Universal Epic Universe",
    text: "A Universal Orlando Resort theme park built around five worlds: Celestial Park, Super Nintendo World, Dark Universe, the Wizarding World of Harry Potter Ministry of Magic, and How to Train Your Dragon Isle of Berk.",
    sourceUrl: "https://www.universalorlando.com/webdata/k2/en/us/files/Documents/universal-epic-universe-park-map-english.pdf",
    evidence: "official-site", verifiedOn: "2026-10-14",
  },
  {
    placeId: "ChIJdd8VlMN-54gRoaU0d_zYhfk", name: "Universal Studios Florida",
    text: "A movie and television themed park at Universal Orlando Resort, with lands built around Diagon Alley from Harry Potter, the Minions, DreamWorks and The Simpsons, plus Hollywood, San Francisco, New York and World Expo areas.",
    sourceUrl: "https://www.universalorlando.com/web/en/us/theme-parks/universal-studios-florida",
    evidence: "official-site", verifiedOn: "2026-10-14",
  },
  {
    placeId: "ChIJAUlrAtC-3YgR0qMMOSkNu7I", name: "Kissimmee Swamp Tours",
    text: "Small group airboat tours on Lake Kissimmee that leave from a fish camp in Kenansville. Boats carry up to six passengers, each with a headset to talk with the captain, and the route covers the Everglades headwaters where alligators, whooping cranes and snail kites are among the wildlife.",
    sourceUrl: "https://www.kissimmeeswamptours.com",
    evidence: "official-site", verifiedOn: "2026-10-14",
  },
  {
    placeId: "ChIJz3OOrDIg6IgRMKjzAPsV3NI", name: "Weeki Wachee Springs State Park",
    text: "A Florida state park built around a first magnitude spring and known for its underwater mermaid shows. Visitors can splash and play in the spring, take a kayak trip down the spring run, or ride the slides at Buccaneer Bay, two of which drop into the natural spring.",
    sourceUrl: "https://www.floridastateparks.org/parks-and-trails/weeki-wachee-springs-state-park",
    evidence: "official-site", verifiedOn: "2026-10-14",
  },
  {
    placeId: "ChIJO82XwLSHk4gREot8bwSy8Q8", name: "St. Andrews State Park",
    text: "A state park in Panama City with more than a mile and a half of beaches on the Gulf and Grand Lagoon, used for swimming, fishing and snorkeling. The park also has a campground, and visitors can get to Shell Island from the park.",
    sourceUrl: "https://www.floridastateparks.org/parks-and-trails/st-andrews-state-park",
    evidence: "official-site", verifiedOn: "2026-10-14",
  },
  // Hashtag Café left this list 2026-10-20: it won Best Cafés 2026 and now
  // holds a full Atlas editorial card, and an Atlas card always wins.
  {
    placeId: "ChIJ0Ts6lqTZwogRCYwOKw7pW2g", name: "Circles Waterfront Restaurant",
    text: "A waterfront restaurant and bar at Lands End Marina in Apollo Beach, serving seafood, steaks and pasta. Seating runs from an indoor dining room to dock seating with marina views, a beach lounge and The Hammer, an outdoor tiki bar.",
    sourceUrl: "https://www.circleswaterfront.com",
    evidence: "official-site", verifiedOn: "2026-10-14",
  },
  {
    placeId: "ChIJo_IdHf0lw4gRHDbQNKBRE84", name: "Ryan's Coffee House",
    text: "A Parrish coffee shop that grew out of a mobile coffee trailer. The menu covers lattes, cold brew, frappes and espresso, with whole bean coffee to take home, and the trailer still does pop ups and event bookings.",
    sourceUrl: "https://www.ryanscoffeehouse.com",
    evidence: "official-site", verifiedOn: "2026-10-14",
  },
  {
    placeId: "ChIJxSe_XrO55YgRwOH7WRrz14k", name: "Murray Hill Theatre",
    text: "Catch a live show under the marquee at this Jacksonville landmark. Murray Hill Theatre builds its concert calendar around faith and music.",
    sourceUrl: "https://murrayhilltheatre.com/",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
  {
    placeId: "ChIJN89aORO05YgRXlu0i0zD27I", name: "Tree Hill Nature Center",
    text: "Explore Tree Hill Nature Center on your own schedule. Try the Boardwalk Trail for a nature break in Jacksonville.",
    sourceUrl: "https://www.treehill.org/visit/trails/downloadatrailmap",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
  {
    placeId: "ChIJibe_bkPkwogRtAgSmHUyuUA", name: "Tampa Bay Automobile Museum",
    text: "Look under the surface of vintage cars in Pinellas Park. The museum focuses on the engineering choices that set these vehicles apart.",
    sourceUrl: "https://www.tbauto.org/",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
  {
    placeId: "ChIJWStmwh7hwogRXMZKuKkDuSU", name: "Tampa Bay Watch Discovery Center",
    text: "Stop inside the Discovery Center on the St. Pete Pier. Its interactive exhibits explain what lives in Tampa Bay just beyond the windows.",
    sourceUrl: "https://www.tbwdiscoverycenter.org/",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
  {
    placeId: "ChIJmx7QK4SO54gRUEzwBZ4bQQc", name: "Clermont Historic Village Museum",
    text: "Explore a collection of historic buildings with the Clermont Historical Society. The village gives you a look at the town behind the modern streets.",
    sourceUrl: "https://clermonthistoricvillage.org/visit/",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
  {
    placeId: "ChIJCWj-3zXywogRbPcEfTbPGic", name: "Dunedin Fine Art Center",
    text: "Pair a gallery visit with a trip to the children’s museum. The Dunedin Fine Art Center brings both under one roof, with a cafe for a break.",
    sourceUrl: "https://www.dfac.org/visit/",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
  {
    placeId: "ChIJKxGbvDA_kYgRpQmkcCB32H4", name: "Emerald Coast Science Center",
    text: "Explore science through hands on exhibits in Fort Walton Beach. Let the kids try an experiment and explain the result in their own words.",
    sourceUrl: "https://www.ecscience.org/about",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
  {
    placeId: "ChIJjUdQImOi54gRv1LVeSitX20", name: "Mount Dora History Museum",
    text: "Compare old photographs of Mount Dora with the streets outside. Local objects and stories trace how the town has changed over generations.",
    sourceUrl: "https://www.mountdorahistoricalsociety.com/",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
  {
    placeId: "ChIJM0nqg4ThwogRhE2AAn8G5Ns", name: "Museum of the American Arts and Crafts Movement",
    text: "Look closely at the design of everyday objects in this St. Petersburg museum. Compare the forms of the decorative pieces to the fine art in the Arts and Crafts collection.",
    sourceUrl: "https://www.museumaacm.org/collections.php",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
  {
    placeId: "ChIJS-btWIZ_3YgRSyLaJFddtc0", name: "Paddlefish",
    text: "Choose a table aboard a converted steamboat for wide views across Lake Buena Vista. Order dinner or take in the lake from the roof deck.",
    sourceUrl: "https://paddlefishrestaurant.com/",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
  {
    placeId: "ChIJm9FSv_1954gRJpYL4GtsNRM", name: "Knife & Spoon",
    text: "Split a steak and seafood dinner at Grande Lakes. Knife & Spoon puts dry aged beef and local ingredients on the same menu.",
    sourceUrl: "https://www.knifeandspoonrc.com/",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
  {
    placeId: "ChIJ6ViKOWP37IgRH_6syPN-gxM", name: "Canopy Oaks Park",
    text: "Pack your paddles or rackets for the pickleball and tennis court at this Tallahassee park, or bring a glove for the baseball field.",
    sourceUrl: "https://cms.leoncountyfl.gov/Government/Departments/Resource-Stewardship/Parks-Recreation/Park-Index?park-id=14122",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
  {
    placeId: "ChIJ6x03AQB_54gRcGfGXDnqv9E", name: "Chronos Tower",
    text: "Look up as you enter Epic Universe. The Chronos marks the entrance to Celestial Park and makes a natural meeting point for a group.",
    sourceUrl: "https://www.universalorlando.com/web/en/US/theme-parks/epic-universe",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
  {
    placeId: "ChIJ56QyilHGwogRW6QPRPuAmLs", name: "Falcon's Fury",
    text: "Falcon’s Fury tips your seat toward the ground before the drop. Decide how you feel about seeing Tampa from that angle before you join the line.",
    sourceUrl: "https://buschgardens.com/tampa/rides/falcons-fury/",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
  {
    placeId: "ChIJewVbBOie6IgRwwUZSttoqaw", name: "Herlong Mansion",
    text: "Settle into a swing on the upstairs veranda of a restored Micanopy mansion. Save room for the homemade breakfast that comes with your stay.",
    sourceUrl: "https://herlong.com/",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
  {
    placeId: "ChIJb_q1Y8Qn5IgRJ0fUS_7oTdQ", name: "Lighthouse Park & J. Edward “Red” Cox Park Facility",
    text: "Bring a fishing rod to Lighthouse Park in St. Augustine. There is a playground for the kids and a boat ramp for getting out on the water.",
    sourceUrl: "https://www.citystaug.com/Facilities/Facility/Details/Lighthouse-Park-and-the-J-Edward-Red-Cox-11",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
  {
    placeId: "ChIJn7bSnfv-5IgR3fAushxUiU4", name: "Amelia Island Museum of History",
    text: "Trace Amelia Island history from Timucua communities to European explorers and pirates at this museum in Fernandina Beach.",
    sourceUrl: "https://ameliamuseum.org/",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
  {
    placeId: "ChIJc-m14Rc5w4gRrnsNnZ8pRJY", name: "Benderson Park",
    text: "Lace up or bring a bike to Nathan Benderson Park. A paved path circles the lake, giving walkers and cyclists an easy route to follow.",
    sourceUrl: "https://nathanbendersonpark.org/top-activities/",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
  {
    placeId: "ChIJk95EcvdX24gRdMyf8GBO_ss", name: "Blanchard House Museum",
    text: "Step inside a Craftsman bungalow to explore the history of Black communities in Punta Gorda and the wider Southwest Florida region.",
    sourceUrl: "https://www.theblanchardhouse.org/",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
  {
    placeId: "ChIJf08FfxBw54gR5ZaArMYFULs", name: "Downtown Winter Park",
    text: "Break up a stroll through the shops on Park Avenue with a stop in Central Park, right in the middle of the downtown shopping district.",
    sourceUrl: "https://cityofwinterpark.org/departments/parks-recreation/parks-playgrounds/parks/central-park/",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
  {
    placeId: "ChIJdUhRTeN654gR1WVBkphB72k", name: "Linton E. Allen Memorial Fountain",
    text: "Look toward the middle of Lake Eola for the Linton E. Allen Memorial Fountain. Its underwater lights give the water a different look after dark.",
    sourceUrl: "https://www.orlando.gov/Parks-the-Environment/Directory/Lake-Eola-Park/Lake-Eola-History",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
  {
    placeId: "ChIJVZ5IfwDHwogRPN9rxQyX_L4", name: "MOSI",
    text: "Pair a stop at Tampa’s science museum with a planetarium visit. Check the show lineup if you want to see music turned into laser light.",
    sourceUrl: "https://mosi.org/",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
  {
    placeId: "ChIJFywRpqVbw4gRBYjdoUdAClI", name: "Venetian Waterway Park",
    text: "Pick up the Venetian Waterway Park Trail at the historic Venice train depot. It links with the Legacy Trail for a longer ride.",
    sourceUrl: "https://www.venicegov.com/Home/Components/FacilityDirectory/FacilityDirectory/60/225",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
  {
    placeId: "ChIJSV2_Mo3EwogRc8CZwwOroSs", name: "Benchmark International Arena",
    text: "Catch a Tampa Bay Lightning game on home ice or check the concert calendar to see who is taking the stage in the same arena.",
    sourceUrl: "https://www.benchmarkintlarena.com/arena-info/",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
  {
    placeId: "ChIJR0Dvc0a32YgRNfkOUseA7v8", name: "citizenM Miami Brickell",
    text: "Work a swim into your Brickell stay. Hotel guests can use the outdoor pool or head to the gym for a workout.",
    sourceUrl: "https://www.marriott.com/en-us/hotels/miabr-citizenm-miami-brickell/experiences/",
    evidence: "official-site", verifiedOn: "2026-12-11",
  },
];
