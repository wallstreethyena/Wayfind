import { FIELD_IMAGES } from "./fieldGuideImages.js";
import { SOCIAL_IMAGE_BRIEFS, SOCIAL_HERO_ART } from "./guideSocialImages2026.js";
import { COVERAGE_IMAGE_BRIEFS, COVERAGE_HERO_ART } from "./guideCoverageImages.js";
import { DISNEY_FOOD_IMAGE_BRIEFS, DISNEY_FOOD_HERO_ART } from "./guideDisneyFoodImages2026.js";
// Explicit human-reviewed subjects and geography. Machine checks verify consistency, not visual truth.
export const GUIDE_IMAGE_BRIEFS = Object.freeze({
  "tampa-bay-holiday-planner-december-2-2026": {
    subjects: ["Christmas lights"],
    locations: ["Largo Central Park, Largo"],
    allowIllustrative: false
  },
  "apollo-beach-manatee-viewing-center": {
    "subjects": ["manatee"],
    "locations": ["Tampa Electric Manatee Viewing Center, Apollo Beach"],
    "allowIllustrative": false
  },
  "tampa-gasparilla-parades-2027": {
    "subjects": ["Gasparilla pirate ship"],
    "locations": ["Downtown Tampa waterfront"],
    "allowIllustrative": false
  },
  "sarasota-bradenton-spring-training": {
    "subjects": [
      "Orioles spring training"
    ],
    "locations": [
      "Ed Smith Stadium, Sarasota"
    ],
    "allowIllustrative": false
  },
  "jupiter-west-palm-beach-spring-training": {
    "subjects": [
      "Grapefruit League ballpark"
    ],
    "locations": [
      "Roger Dean Stadium, Jupiter"
    ],
    "allowIllustrative": false
  },
  "angell-phelps-chocolate-daytona-beach": { subjects: ["chocolate-making"], locations: ["Daytona Beach"], allowIllustrative: false },
  "la-segunda-bakery-ybor-seminole-heights": { subjects: ["historic-bakery"], locations: ["Ybor City"], allowIllustrative: false },
  "black-point-wildlife-drive-merritt-island": { subjects: ["wildlife-drive"], locations: ["Merritt Island National Wildlife Refuge"], allowIllustrative: false },
  "ding-darling-wildlife-drive-sanibel": { subjects: ["wading-bird"], locations: ["J.N. Ding Darling National Wildlife Refuge"], allowIllustrative: false },
  "john-gorrie-museum-apalachicola": { subjects: ["museum"], locations: ["Apalachicola"], allowIllustrative: false },
  "gainesville-hawthorne-state-trail-boulware-springs": { subjects: ["rail-trail"], locations: ["Gainesville"], allowIllustrative: false },
  "renningers-mount-dora-antique-flea-market": { subjects: ["antique-market"], locations: ["Mount Dora"], allowIllustrative: false },
  "kermits-key-lime-pie-key-west": { subjects: ["pie-shop"], locations: ["Key West"], allowIllustrative: false },
  "st-augustine-lighthouse-with-kids": { subjects: ["lighthouse"], locations: ["St. Augustine"], allowIllustrative: false },
  "universal-orlando-christmas-2026": { subjects: ["theme-park"], locations: ["Orlando"], allowIllustrative: false },
  "seaworld-orlando-christmas-celebration-2026": { subjects: ["theme-park"], locations: ["Orlando"], allowIllustrative: false },
  ...DISNEY_FOOD_IMAGE_BRIEFS,
  ...COVERAGE_IMAGE_BRIEFS,
  ...SOCIAL_IMAGE_BRIEFS,
  "swim-with-manatees-crystal-river": {
    "subjects": [
      "manatee"
    ],
    "locations": [
      "Crystal River"
    ],
    "allowIllustrative": true
  },
  "bioluminescence-kayak-tour-space-coast": {
    "subjects": [
      "bioluminescent-kayaking"
    ],
    "locations": [
      "Space Coast"
    ],
    "allowIllustrative": false
  },
  "florida-scalloping-crystal-river-homosassa": {
    "subjects": [
      "scalloping",
      "scallops"
    ],
    "locations": [
      "Crystal River",
      "Homosassa"
    ],
    "allowIllustrative": true
  },
  "weeki-wachee-kayak-mermaids-guide": {
    "subjects": [
      "kayaking",
      "spring",
      "mermaids"
    ],
    "locations": [
      "Weeki Wachee"
    ],
    "allowIllustrative": false
  },
  "winter-park-scenic-boat-tour": {
    "subjects": [
      "boat-tour",
      "canal"
    ],
    "locations": [
      "Winter Park"
    ],
    "allowIllustrative": false
  },
  "siesta-key-drum-circle": {
    "subjects": [
      "beach"
    ],
    "locations": [
      "Siesta Key"
    ],
    "allowIllustrative": false
  },
  "pinecraft-sarasota-amish-village": {
    "subjects": [
      "neighborhood",
      "pie"
    ],
    "locations": [
      "Pinecraft"
    ],
    "allowIllustrative": true
  },
  "siesta-key-vs-lido-key": {
    "subjects": [
      "beach"
    ],
    "locations": [
      "Siesta Key",
      "Lido Key"
    ],
    "allowIllustrative": false
  },
  "things-to-do-sarasota": {
    "subjects": [
      "landmark",
      "garden",
      "kayaking"
    ],
    "locations": [
      "Sarasota"
    ],
    "allowIllustrative": false
  },
  "best-cuban-sandwich-tampa": {
    "subjects": [
      "restaurant"
    ],
    "locations": [
      "Tampa"
    ],
    "allowIllustrative": true
  },
  "st-armands-circle-restaurants": {
    "subjects": [
      "streetscape"
    ],
    "locations": [
      "St. Armands Circle"
    ],
    "allowIllustrative": true
  },
  "best-restaurants-disney-springs": {
    "subjects": ["waterway", "restaurant"],
    "locations": ["Disney Springs"],
    "allowIllustrative": true
  },
  "best-hotels-near-magic-kingdom": {
    "subjects": [
      "hotel"
    ],
    "locations": [
      "Orlando"
    ],
    "allowIllustrative": true
  },
  "gatorland-vs-wild-florida": {
    "subjects": [
      "alligator"
    ],
    "locations": [
      "Gatorland",
      "Wild Florida"
    ],
    "allowIllustrative": true
  },
  "things-to-do-orlando-not-theme-parks": {
    "subjects": ["city", "garden", "landmark", "manatee"],
    "locations": ["Orlando", "Blue Spring State Park"],
    "allowIllustrative": false
  },
  "sarasota-half-price-dining": {
    "subjects": [
      "dining",
      "meal"
    ],
    "locations": [
      "Sarasota"
    ],
    "allowIllustrative": true
  },
  "tampa-bay-rainy-day": {
    "subjects": [
      "landmark"
    ],
    "locations": ["Tampa", "St. Petersburg"],
    "allowIllustrative": false
  },
  "sarasota-rainy-day": {
    "subjects": [
      "landmark"
    ],
    "locations": ["Sarasota", "Bradenton"],
    "allowIllustrative": false
  },
  "orlando-in-the-rain": {
    "subjects": [
      "landmark"
    ],
    "locations": [
      "Orlando"
    ],
    "allowIllustrative": true
  },
  "birthday-freebies-bradenton-sarasota": {
    "subjects": [
      "birthday"
    ],
    "locations": [
      "Sarasota",
      "Bradenton"
    ],
    "allowIllustrative": true
  },
  "anna-maria-island-day-trip": {
    "subjects": [
      "beach",
      "streetscape"
    ],
    "locations": [
      "Anna Maria Island"
    ],
    "allowIllustrative": false
  },
  "myakka-river-state-park-guide": {
    "subjects": [
      "canopy-walk",
      "wetland"
    ],
    "locations": [
      "Myakka River State Park"
    ],
    "allowIllustrative": false
  },
  "ybor-city-tampa-guide": {
    "subjects": [
      "streetscape",
      "landmark"
    ],
    "locations": [
      "Ybor City"
    ],
    "allowIllustrative": false
  },
  "tampa-riverwalk-guide": {
    "subjects": [
      "riverfront"
    ],
    "locations": [
      "Tampa"
    ],
    "allowIllustrative": false
  },
  "de-soto-national-memorial-bradenton": {
    "subjects": [
      "park",
      "shoreline"
    ],
    "locations": [
      "De Soto National Memorial"
    ],
    "allowIllustrative": false
  },
  "robinson-preserve-bradenton": {
    "subjects": [
      "wetland",
      "park"
    ],
    "locations": [
      "Robinson Preserve"
    ],
    "allowIllustrative": false
  },
  "magical-dining-orlando-2026": {
    "subjects": [
      "restaurant"
    ],
    "locations": [
      "Orlando",
      "Winter Park"
    ],
    "allowIllustrative": true
  },
  "things-to-do-orlando-summer-2026": {
    "subjects": [
      "city",
      "landmark"
    ],
    "locations": [
      "Orlando"
    ],
    "allowIllustrative": false
  },
  "things-to-do-miami-summer-2026": {
    "subjects": [
      "beach",
      "city"
    ],
    "locations": [
      "Miami Beach",
      "Miami"
    ],
    "allowIllustrative": false
  },
  "things-to-do-tampa-summer-2026": {
    "subjects": [
      "riverfront",
      "city",
      "theme-park"
    ],
    "locations": [
      "Tampa"
    ],
    "allowIllustrative": false
  },
  "things-to-do-fort-lauderdale-summer-2026": {
    "subjects": [
      "beach",
      "city"
    ],
    "locations": [
      "Fort Lauderdale"
    ],
    "allowIllustrative": false
  },
  "things-to-do-key-west-summer-2026": {
    "subjects": [
      "beach",
      "city"
    ],
    "locations": [
      "Key West"
    ],
    "allowIllustrative": false
  },
  "things-to-do-st-augustine-summer-2026": {
    "subjects": [
      "landmark"
    ],
    "locations": [
      "St. Augustine"
    ],
    "allowIllustrative": false
  },
  "things-to-do-daytona-beach-summer-2026": {
    "subjects": [
      "beach",
      "city"
    ],
    "locations": [
      "Daytona Beach"
    ],
    "allowIllustrative": false
  },
  "things-to-do-panama-city-beach-summer-2026": {
    "subjects": [
      "beach",
      "city"
    ],
    "locations": [
      "Panama City Beach"
    ],
    "allowIllustrative": false
  },
  "things-to-do-st-petersburg-clearwater-summer-2026": {
    "subjects": [
      "beach",
      "city"
    ],
    "locations": [
      "Clearwater",
      "St. Petersburg"
    ],
    "allowIllustrative": false
  },
  "things-to-do-naples-summer-2026": {
    "subjects": [
      "beach",
      "city"
    ],
    "locations": [
      "Naples"
    ],
    "allowIllustrative": false
  },
  "things-to-do-in-parrish-florida": {
    "subjects": [
      "railroad",
      "park",
      "riverfront"
    ],
    "locations": [
      "Parrish"
    ],
    "allowIllustrative": false
  },
  "things-to-do-in-sarasota-florida": {
    "subjects": ["beach", "landmark", "marina"],
    "locations": ["Sarasota", "Siesta Key", "Lido Key"],
    "allowIllustrative": false
  },
  "things-to-do-in-tampa-florida": {
    "subjects": ["city", "riverfront", "skyline"],
    "locations": ["Tampa"],
    "allowIllustrative": false
  },
  "gulf-coast-brunch-and-date-night": {
    "subjects": [
      "pier"
    ],
    "locations": [
      "Venice",
      "Siesta Key"
    ],
    "allowIllustrative": true
  },
  "orlando-halloween-food-2026": {
    "subjects": [
      "restaurant"
    ],
    "locations": [
      "Orlando",
      "Disney Springs",
      "Universal Orlando"
    ],
    "allowIllustrative": true
  },
  "fall-events-orlando-2026": {
    "subjects": [
      "fireworks"
    ],
    "locations": [
      "Orlando"
    ],
    "allowIllustrative": true
  },
  "tonights-move-tampa-september-12-2026": {
    "subjects": [
      "city",
      "venue"
    ],
    "locations": [
      "Tampa"
    ],
    "allowIllustrative": false
  },
  "florida-lovebug-season": {
    "subjects": [
      "lovebugs"
    ],
    "locations": [
      "Myakka River State Park",
      "Sarasota"
    ],
    "allowIllustrative": false
  },
  "tampa-bay-rays-game-day-tropicana-field": {
    "subjects": [
      "venue"
    ],
    "locations": [
      "Tropicana Field",
      "St. Petersburg"
    ],
    "allowIllustrative": false
  },
  "trending-in-florida-this-week-nov-2-2026": {
    "subjects": [
      "city",
      "riverfront"
    ],
    "locations": [
      "Tampa"
    ],
    "allowIllustrative": false
  },
  "trending-in-florida-this-week-nov-9-2026": {
    "subjects": [
      "city",
      "riverfront"
    ],
    "locations": [
      "Tampa"
    ],
    "allowIllustrative": false
  },
  "trending-in-florida-this-week-nov-16-2026": {
    "subjects": [
      "city",
      "riverfront"
    ],
    "locations": [
      "Tampa"
    ],
    "allowIllustrative": false
  },
  "trending-in-florida-this-week-nov-17-2026": {
    "subjects": [
      "city",
      "riverfront"
    ],
    "locations": [
      "Tampa"
    ],
    "allowIllustrative": false
  },
  "tampa-bay-this-week-nov-22-2026": {
    "subjects": ["riverfront", "venue"],
    "locations": ["Tampa"],
    "allowIllustrative": false
  },
  "river-of-lights-tampa-2026": {
    "subjects": ["riverfront"],
    "locations": ["Tampa"],
    "allowIllustrative": false
  },
  "restaurants-open-thanksgiving-tampa-bay-2026": {
    "subjects": ["riverfront", "restaurant"],
    "locations": ["Tampa"],
    "allowIllustrative": false
  },
  "sarasota-this-week-nov-23-2026": {
    "subjects": ["beach"],
    "locations": ["Siesta Key"],
    "allowIllustrative": false
  },
  "plant-city-christmas-2026": {
    "subjects": ["city", "streetscape"],
    "locations": ["Plant City"],
    "allowIllustrative": false
  },
  "trending-in-florida-this-week-oct-19-2026": {
    "subjects": [
      "city",
      "venue"
    ],
    "locations": [
      "Tampa",
      "St. Petersburg",
      "Tropicana Field"
    ],
    "allowIllustrative": false
  },
  "gulf-coast-world-series-week-2026": {
    "subjects": [
      "city",
      "venue"
    ],
    "locations": [
      "Tampa",
      "St. Petersburg",
      "Tropicana Field"
    ],
    "allowIllustrative": false
  },
  "red-bull-dance-your-style-tampa-2026": {
    "subjects": [
      "venue"
    ],
    "locations": [
      "Tampa"
    ],
    "allowIllustrative": true
  },
  "pintos-farm-miami-2026": {
    "subjects": ["farm", "pumpkins", "family-fall"],
    "locations": ["Miami"],
    "allowIllustrative": true
  },
  "sarasota-restaurants": { "subjects": ["dining", "meal"], "locations": ["Sarasota"], "allowIllustrative": true },
  "tampa-restaurants": { "subjects": ["riverfront", "city", "restaurant"], "locations": ["Tampa", "Ybor City"], "allowIllustrative": false },
  "st-pete-restaurants": { "subjects": ["dining", "meal"], "locations": ["St. Petersburg"], "allowIllustrative": true },
  "orlando-restaurants": { "subjects": ["city"], "locations": ["Orlando"], "allowIllustrative": false },
  "miami-restaurants": { "subjects": ["dining", "meal"], "locations": ["Miami"], "allowIllustrative": true },
  "florida-winter-beaches-2026": {
    "subjects": [
      "beach"
    ],
    "locations": ["Bahia Honda", "Florida Keys"],
    "allowIllustrative": false
  },
  "florida-theme-park-christmas-2026": {
    "subjects": [
      "theme-park"
    ],
    "locations": ["Orlando", "EPCOT"],
    "allowIllustrative": false
  },
  "florida-holiday-nights-out-2026": {
    "subjects": [
      "garden"
    ],
    "locations": ["Sarasota", "Selby Gardens"],
    "allowIllustrative": false
  },
  "florida-manatee-season-2026": {
    "subjects": [
      "spring"
    ],
    "locations": ["Crystal River", "Three Sisters Springs"],
    "allowIllustrative": false
  },
  "florida-christmas-boat-parades-2026": {
    "subjects": [
      "river",
      "boat-parade"
    ],
    "locations": ["Fort Lauderdale", "New River", "Madeira Beach", "John's Pass"],
    "allowIllustrative": false
  },
  "florida-thanksgiving-weekend-2026": {
    "subjects": ["venue"],
    "locations": ["Orlando"],
    "allowIllustrative": false
  },
  "florida-christmas-markets-and-towns-2026": {
    "subjects": ["town"],
    "locations": ["Mount Dora"],
    "allowIllustrative": false
  },
  "florida-nutcracker-and-holiday-shows-2026": {
    "subjects": ["theater"],
    "locations": ["Miami"],
    "allowIllustrative": false
  },
  "florida-snow-and-ice-2026": {
    "subjects": ["ice"],
    "locations": ["Tallahassee"],
    "allowIllustrative": false
  },
  "florida-santa-and-christmas-trains-2026": {
    "subjects": ["train"],
    "locations": ["Parrish"],
    "allowIllustrative": false
  },
  "free-christmas-lights-florida-2026": {
    "subjects": ["lights"],
    "locations": ["St. Augustine"],
    "allowIllustrative": false
  },
  "florida-hanukkah-2026": {
    "subjects": ["menorah"],
    "locations": ["Clearwater"],
    "allowIllustrative": false
  },
  "florida-new-years-eve-2026": {
    "subjects": ["fireworks"],
    "locations": ["Jacksonville"],
    "allowIllustrative": false
  },
  "florida-first-day-hikes-2027": {
    "subjects": ["hiking"],
    "locations": ["Osprey"],
    "allowIllustrative": false
  },
  "winter-strawberry-u-pick-florida": {
    "subjects": ["strawberry"],
    "locations": ["Oviedo"],
    "allowIllustrative": false
  }
});

export const GUIDE_HERO_ART = Object.freeze({
  "tampa-bay-holiday-planner-december-2-2026": FIELD_IMAGES["tampa-bay-holiday-planner-december-2-2026"],
  "apollo-beach-manatee-viewing-center": FIELD_IMAGES["apollo-beach-manatee-viewing-center"],
  "tampa-gasparilla-parades-2027": FIELD_IMAGES["tampa-gasparilla-parades-2027"],
  "sarasota-bradenton-spring-training": FIELD_IMAGES["sarasota-bradenton-spring-training"],
  "jupiter-west-palm-beach-spring-training": FIELD_IMAGES["jupiter-west-palm-beach-spring-training"],
  "angell-phelps-chocolate-daytona-beach": FIELD_IMAGES["angell-phelps-chocolate-daytona-beach"],
  "la-segunda-bakery-ybor-seminole-heights": FIELD_IMAGES["la-segunda-bakery-ybor-seminole-heights"],
  "black-point-wildlife-drive-merritt-island": FIELD_IMAGES["black-point-wildlife-drive-merritt-island"],
  "ding-darling-wildlife-drive-sanibel": FIELD_IMAGES["ding-darling-wildlife-drive-sanibel"],
  "john-gorrie-museum-apalachicola": FIELD_IMAGES["john-gorrie-museum-apalachicola"],
  "gainesville-hawthorne-state-trail-boulware-springs": FIELD_IMAGES["gainesville-hawthorne-state-trail-boulware-springs"],
  "renningers-mount-dora-antique-flea-market": FIELD_IMAGES["renningers-mount-dora-antique-flea-market"],
  "kermits-key-lime-pie-key-west": FIELD_IMAGES["kermits-key-lime-pie-key-west"],
  "st-augustine-lighthouse-with-kids": FIELD_IMAGES["st-augustine-lighthouse-with-kids"],
  "universal-orlando-christmas-2026": Object.freeze({"src": "/guides/universal-orlando-christmas-2026/nintendo-night.webp", "width": 1600, "height": 900, "alt": "Colorful SUPER NINTENDO WORLD buildings and Toadstool Cafe after dark at Epic Universe", "credit": "Jeremy Thompson", "source": "https://commons.wikimedia.org/wiki/File:Super_Nintendo_World_(Universal_Epic_Universe)_1.jpg", "license": "CC BY 4.0", "licenseUrl": "https://creativecommons.org/licenses/by/4.0/", "position": "50% 52%", "caption": "SUPER NINTENDO WORLD at Epic Universe after dark.", "reviewedAt": "2026-11-17", "kind": "documentary", "reviewNotes": "Nintendo night · Jeremy Thompson · CC BY 4.0. Resized, cropped to 1600 by 900 and converted to WebP. The adaptation retains the source license. SUPER NINTENDO WORLD at Epic Universe after dark. Photographed March 2026; holiday decorations and the Snowman Cake are not pictured.", "bytes": 271604, "subject": "theme-park", "depictedLocation": "Orlando", "cardCaption": "SUPER NINTENDO WORLD at Epic Universe.", "sourceWidth": 1600, "sourceHeight": 900, "reuseReason": "This new Universal holiday planning guide keeps the owner-approved documentary park hero.", "modificationNotice": "Resized, cropped and converted to WebP. The source license is retained."}),
  ...DISNEY_FOOD_HERO_ART,
  ...COVERAGE_HERO_ART,
  ...SOCIAL_HERO_ART,
  "swim-with-manatees-crystal-river": Object.freeze({"src":"/guides/verified/activity-swim-with-manatees-crystal-river.webp","source":"https://commons.wikimedia.org/wiki/File:Endangered_Florida_manatee_(Trichechus_manatus)_(7636809538).jpg","credit":"David Hinkel / U.S. Fish and Wildlife Service","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","alt":"Two manatees swimming through sunlit water at King Spring in Crystal River","caption":"Manatees cross King Spring in Crystal River National Wildlife Refuge. Swimmers are not pictured. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","position":"50% 45%","width":1024,"height":686,"bytes":29596,"subject":"manatee","depictedLocation":"Crystal River","kind":"documentary","reviewNotes":"The source description identifies King Spring and Crystal River National Wildlife Refuge and credits the U.S. Fish and Wildlife Service. Accepted: two clearly visible manatees underwater, natural light, no watermark or text.","reviewedAt":"2026-09-10","cardCaption":"Manatees cross King Spring in Crystal River National Wildlife Refuge. Swimmers are not pictured.","modificationNotice":"Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license."}),
  "bioluminescence-kayak-tour-space-coast": Object.freeze({"src":"/guides/picks/bioluminescence-kayak-tour-space-coast/bairs-cove-haulover-canal-kayakers.webp","alt":"Kayakers paddling the calm, wide lagoon waters at Bair's Cove near Haulover Canal on Merritt Island, framed by mangrove branches, daytime","caption":"Bair's Cove at Haulover Canal on Merritt Island, the Mosquito Lagoon waters where clear-kayak bioluminescence tours paddle after dark. This is a daytime view; the glow itself is not pictured.","cardCaption":"Bair's Cove, Haulover Canal, Merritt Island (daytime; the glow is not shown).","credit":"Rusty Clark","source":"https://www.flickr.com/photos/23206546@N04/7062563449","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","position":"50% 45%","width":1400,"height":933,"bytes":72634,"subject":"bioluminescent-kayaking","depictedLocation":"Space Coast","kind":"documentary","reviewedAt":"2026-09-23","reviewNotes":"Flickr page by 'Rusty Clark ~ 100K Photos' (no realname set on the account; username used as credit), titled 'Bair's Cove / Haulover Canal, Merritt Island FL', taken 2012-04-09. Live page license checked directly: creativecommons.org/licenses/by/2.0 link present, i.e. CC BY 2.0. This guide previously had no hero (GUIDE_IMAGE_BRIEFS/guideHero.js listed it as kind:'unavailable', reviewed 2026-09-10). Openverse searches ('bioluminescence Mosquito Lagoon', 'Haulover Canal Merritt Island') turned up one real-bioluminescence candidate -- Wikimedia Commons file 'Indian River Lagoon at night with bioluminescent algaes (GEDC5042)' by Trougnouf (Benoit Brummer), CC BY 4.0, EXIF-categorized Category:Mosquito Lagoon, taken 2015-07-31 -- which was downloaded and inspected directly: the frame is dominated by moonlight on the water, and zooming into the only patch of blue-green tint shows camera sensor noise rather than a legible glow, so it does not honestly read as bioluminescence and was rejected. Per this brief's explicit fallback, this photo instead documents the real place: Bair's Cove at Haulover Canal on Merritt Island, part of the Mosquito Lagoon/Merritt Island National Wildlife Refuge system the guide's clear-kayak tours launch onto from Merritt Island and Cocoa Beach put-ins (per the guide's own pick blurb), with distant kayakers on the water for scale, no identifiable faces. Caption and cardCaption both state plainly that the glow itself is not shown.","modificationNotice":"Resized, cropped for display and converted to WebP."}),
  "florida-scalloping-crystal-river-homosassa": Object.freeze({"src":"/guides/picks/florida-scalloping-crystal-river-homosassa/fort-island-gulf-beach-crystal-river.webp","alt":"Sunset over the Gulf of Mexico at Fort Island Gulf Beach, where the Crystal River reaches open water, with a stone jetty, a line of marker buoys, and grass flats in the foreground","caption":"Fort Island Gulf Beach, where the Crystal River meets the Gulf, near the grass flats scallopers snorkel in summer. No scalloping activity is pictured.","cardCaption":"Fort Island Gulf Beach, at the mouth of the Crystal River (no scalloping activity shown).","credit":"Kolin Toney","source":"https://www.flickr.com/photos/43053584@N00/29618236383","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0/","position":"45% 40%","width":1400,"height":933,"bytes":189976,"subject":"scalloping","depictedLocation":"Crystal River","kind":"documentary","reviewedAt":"2026-09-23","reviewNotes":"Flickr page by Kolin Toney, titled 'Fort Island Gulf Beach', taken 2016-10-09. Live page license checked directly: creativecommons.org/licenses/by-sa/2.0 link present, i.e. CC BY-SA 2.0. This guide previously had no hero (GUIDE_IMAGE_BRIEFS/guideHero.js listed it as kind:'unavailable', reviewed 2026-09-10). Openverse searches ('scalloping Crystal River Florida', 'bay scallop Florida snorkeling', 'scallop Homosassa', 'bay scallop') returned no licensed photo of an actual guided scallop trip; Florida FWC's own scalloping photos on Flickr are CC BY-ND, which this project's license list excludes. Per this brief's explicit fallback, this is instead a real documentary photo of Crystal River's Gulf-facing water: Fort Island Gulf Beach sits at the end of Fort Island Trail, which follows the Crystal River out to the Gulf, immediately adjacent to the grass-bed flats where guided scallop trips from Crystal River operate each summer. Caption and cardCaption both state plainly that scalloping itself is not shown.","modificationNotice":"Resized, cropped for display and converted to WebP. The adaptation is released under the same licence."}),
  "weeki-wachee-kayak-mermaids-guide": Object.freeze({"src":"/guides/verified/nature-weeki-wachee-river.webp","alt":"Clear turquoise water and aquatic grass in the Weeki Wachee River","caption":"The spring-clear Weeki Wachee River inside Weeki Wachee Springs State Park. Kayakers and the mermaid show are not pictured. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","credit":"Gzuraski","source":"https://commons.wikimedia.org/wiki/File:Weeki_Wachee_River_July_2013.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","width":1600,"height":1200,"position":"50% 50%","subject":"spring","depictedLocation":"Weeki Wachee","kind":"documentary","reviewNotes":"The Commons file description identifies the scene as the Weeki Wachee River inside Weeki Wachee Springs State Park; Commons also categorizes it under the park, Weeki Wachee, and the Weeki Wachee River. Decoded and inspected at 1920x1440 before optimization. Sharp natural-color landscape with the clear spring river as the dominant subject; no watermark or intrusive text. The 1600x1200 WebP is 451194 bytes.","reviewedAt":"2026-09-10","cardCaption":"The spring-clear Weeki Wachee River inside Weeki Wachee Springs State Park. Kayakers and the mermaid show are not pictured.","modificationNotice":"Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license."}),
  "winter-park-scenic-boat-tour": Object.freeze({"src": "/guides/verified/winter-park-canal-landscape-hero.jpg", "alt": "Narrow Winter Park canal framed by palms, ferns and Spanish moss, photographed from the water", "caption": "A canal in Winter Park, photographed from the water. The Scenic Boat Tour vessel is not pictured.", "cardCaption": "A canal in Winter Park, photographed from the water. The Scenic Boat Tour vessel is not pictured.", "credit": "Thomsonmg2000", "source": "https://commons.wikimedia.org/wiki/File:Winter_park_canal.jpg", "license": "CC0 1.0 Universal", "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/", "position": "50% 55%", "width": 1280, "height": 853, "bytes": 195241, "subject": "canal", "depictedLocation": "Winter Park", "kind": "documentary", "reviewedAt": "2026-11-30", "reviewNotes": "Owner, 2026-11-30: the previous 1200x1600 portrait rendition of this same reviewed CC0 photograph floated in landscape card slots. Re-derived a landscape 1280x853 crop from the 3000x4000 Commons original and viewed it directly: canal water, palms and moss, sharp, no text or watermark.", "modificationNotice": "Resized, cropped to 1280x853 and converted to JPEG."}),
  "siesta-key-drum-circle": Object.freeze({"reuseReason":"Same reviewed Siesta Key Beach photograph. The drum circle guide shows the Sunday beach. The November 23 page uses it as Sarasota context and does not claim it shows the pub crawl or the shopping days. siesta-key-drum-circle, sarasota-this-week-nov-23-2026","src":"/guides/picks/siesta-key-drum-circle/siesta-key-beach-sunset.webp","alt":"The vast white quartz sand of Siesta Key Beach at sunset, with small distant figures and shorebirds scattered across the sand and condo buildings on the horizon","caption":"Siesta Key Beach at sunset, the same stretch of sand where the Sunday drum circle gathers. The drum circle itself is not pictured.","cardCaption":"Siesta Key Beach at sunset. The drum circle itself is not pictured.","credit":"Fred Hsu","source":"https://commons.wikimedia.org/wiki/File:2017_Sarasota_Enormity_of_Siesta_Beach_on_Siesta_Key_at_Sunset_03_FRD_9744.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","position":"50% 38%","width":1400,"height":1050,"bytes":101294,"subject":"beach","depictedLocation":"Siesta Key","kind":"documentary","reviewedAt":"2026-09-23","reviewNotes":"File title and description both name Siesta Beach on Siesta Key; part of a dated (2017) Fred Hsu series documenting the beach at sunset, matching the guide's own 'Sunday sunset ritual' description. No embedded GPS coordinates. People visible are small and distant, not identifiable individuals. Replaces the guide's previous 'unavailable' state, for which no reviewed photo existed.","modificationNotice":"Resized, cropped for display and converted to WebP. The adaptation is released under the same licence."}),
  "pinecraft-sarasota-amish-village": Object.freeze({"src":"/guides/picks/things-to-do-sarasota/pinecraft-post-office.webp","alt":"The small beige United States Post Office building in Pinecraft, its sign reading \"United States Post Office, Pinecraft Florida 34278,\" with a community bulletin board covered in notices by the door and a bicycle wheel visible through the glass","caption":"The Pinecraft post office on Yoder Avenue, whose bulletin board keeps the neighborhood connected.","cardCaption":"The Pinecraft post office and community bulletin board on Yoder Avenue, in the heart of Sarasota's Amish and Mennonite neighborhood.","credit":"Witherpshins","source":"https://commons.wikimedia.org/wiki/File:Pinecraft_Florida_Post_Office,_1240_Yoder_Avenue,_Pinecraft_Florida_34278.JPG","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","position":"50% 45%","width":1400,"height":799,"bytes":160278,"subject":"neighborhood","depictedLocation":"Pinecraft","kind":"documentary","reviewedAt":"2026-09-23","reviewNotes":"Reused the already-verified 'Pinecraft' pick photo from things-to-do-sarasota.json (same Commons file, CC BY-SA 3.0, credit Witherpshins): the building's own signage reads \"United States Post Office, Pinecraft Florida 34278,\" an unambiguous real-place match, and the crowded community bulletin board plus a bicycle/tricycle wheel visible through the door convey the neighborhood itself rather than a generic stand-in. At 1400px wide it crops cleanly at both 16:9 and 4:3 (see crops/pinecraft-sarasota-amish-village/hero-post-office-16x9.png and -4x3.png), keeping the sign and bulletin board in frame at this position. Replaces the guide's previous \"Illustrative photo\" of a generic Unsplash pie, which showed no real Pinecraft location.","modificationNotice":"Resized, cropped for display and converted to WebP. The adaptation is released under the same licence."}),
  "siesta-key-vs-lido-key": Object.freeze({"src":"/guides/verified/sarasota-lido-key-beach.webp","alt":"Beachgoers, colorful umbrellas, white sand, and turquoise water at Lido Key Beach","caption":"Lido Key Beach, one of the two Sarasota beaches compared in this guide; Siesta Key is not pictured. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","cardCaption":"Lido Key Beach, one of the two Sarasota beaches compared in this guide; Siesta Key is not pictured.","credit":"Fred Hsu","source":"https://commons.wikimedia.org/wiki/File:2017_Sarasota_Lido_Key_Beach_3_FRD_9556.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","modificationNotice":"Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","subject":"beach","depictedLocation":"Lido Key","kind":"documentary","position":"50% 50%","width":1600,"height":894,"bytes":220784,"sourceWidth":4032,"sourceHeight":2254,"sourceBytes":3247007,"reviewedAt":"2026-09-10","reviewNotes":"Commons source identity, author, CC BY-SA 3.0 license, original dimensions, downloaded original, and optimized pixels were checked. Caption explicitly limits the comparison claim to the pictured Lido Key side."}),
  "things-to-do-sarasota": Object.freeze({"src":"/guides/verified/sarasota-ca-dzan-ringling-estate.webp","alt":"Ca’ d’Zan mansion framed by trees and palms on the Ringling estate in Sarasota","caption":"Ca’ d’Zan on the Ringling estate in Sarasota. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","cardCaption":"Ca’ d’Zan on the Ringling estate in Sarasota.","credit":"HMSyume","source":"https://commons.wikimedia.org/wiki/File:Ca%27_d%27Zan_at_Ringling_estate_in_Sarasota,_FL.jpg","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","modificationNotice":"Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","subject":"landmark","depictedLocation":"Sarasota","kind":"documentary","position":"50% 50%","width":1600,"height":1200,"bytes":498726,"sourceWidth":4624,"sourceHeight":3468,"sourceBytes":6507819,"reviewedAt":"2026-09-10","reviewNotes":"Commons source identity, author, CC BY-SA 4.0 license, original dimensions, downloaded original, and optimized pixels were checked."}),
  "best-cuban-sandwich-tampa": Object.freeze({"src":"/guides/picks/best-cuban-sandwich-tampa/hero-columbia-arcade.webp","alt":"The tiled Spanish-mural arcade and neon Columbia sign along the sidewalk outside the Columbia Restaurant in Ybor City","caption":"The tiled arcade and neon sign outside the Columbia Restaurant in Ybor City, the Tampa landmark central to this guide's Cuban sandwich story. No sandwich is pictured.","cardCaption":"The Columbia Restaurant's tiled arcade and neon sign in Ybor City. No sandwich is pictured.","credit":"SharkshockUSA","source":"https://commons.wikimedia.org/wiki/File:Columbia_restaurant_Tampa.jpg","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","position":"30% 48%","width":1400,"height":829,"bytes":200366,"subject":"restaurant","depictedLocation":"Tampa","kind":"documentary","reviewedAt":"2026-09-23","reviewNotes":"The visible red \"Columbia Restaurant\" sign and painted-tile arcade confirm this is the same Ybor City landmark named in the guide's own Columbia Restaurant pick. One passerby is visible at a distance/edge of frame in the wider crop; the chosen position keeps her small and incidental rather than a focal subject. Not geotagged; identified by the sign. Replaces the guide's previous illustrative stock photo of an unidentified Cuban sandwich and café, which named no Tampa restaurant.","modificationNotice":"Resized, cropped for display and converted to WebP. The adaptation is released under the same licence.","reuseReason":"Same reviewed Commons photograph of the Columbia Restaurant arcade is also the hero of restaurants-open-thanksgiving-tampa-bay-2026, cropped differently, because the Columbia is a named pick on both guides."}),
  "st-armands-circle-restaurants": Object.freeze({"src":"/guides/picks/st-armands-circle-restaurants/st-armands-circle-storefronts.webp","alt":"A row of shop storefronts on St. Armands Circle in Sarasota, including Circle Books and Loving Touches, under a Mediterranean-revival roofline with a palm tree in the foreground","caption":"Storefronts along St. Armands Circle, John Ringling's shopping-and-dining roundabout. None of the restaurants named in this guide is pictured.","cardCaption":"Storefronts along St. Armands Circle. None of the restaurants named in this guide is pictured.","credit":"Ebyabe","source":"https://commons.wikimedia.org/wiki/File:Sarasota_FL_Harding_Circle_HD_St_Armands_Circle03.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","position":"40% 45%","width":1280,"height":960,"bytes":204314,"subject":"streetscape","depictedLocation":"St. Armands Circle","kind":"documentary","reviewedAt":"2026-09-23","reviewNotes":"Part of Ebyabe's numbered \"St Armands Circle\" historic-district series, showing the Circle's own storefronts and Mediterranean-revival architecture. No identifiable people in frame. Replaces the guide's previous illustrative restaurant-table stock photo, which did not show the real Circle.","modificationNotice":"Resized, cropped for display and converted to WebP. The adaptation is released under the same licence."}),
  "best-restaurants-disney-springs": Object.freeze({"src": "/guides/picks/best-restaurants-disney-springs/boathouse-disney-springs.webp", "alt": "The Boathouse restaurant's blue waterfront building with nautical flags and a tall green lighthouse-style tower at Disney Springs, with visitors walking past", "caption": "The Boathouse's waterfront building and lighthouse tower at Disney Springs, one of this guide's restaurants.", "cardCaption": "The Boathouse's waterfront building and lighthouse tower at Disney Springs, one of this guide's restaurants.", "credit": "Theme Park Tourist", "source": "https://commons.wikimedia.org/wiki/File:The_Boathouse_(22649625124).jpg", "license": "CC BY 2.0", "licenseUrl": "https://creativecommons.org/licenses/by/2.0/", "position": "42% 30%", "width": 1400, "height": 933, "bytes": 116364, "subject": "restaurant", "depictedLocation": "Disney Springs", "kind": "documentary", "reviewedAt": "2026-11-30", "reviewNotes": "Owner, 2026-11-30: the previous 1012x1349 portrait waterway photo floated in landscape card slots. Reuses this guide's own reviewed Boathouse pick photo (Commons, CC BY 2.0, see guidePickPhotoManifest.js); viewed directly: the restaurant building and tower, crisp, distant visitors only.", "modificationNotice": "Resized, cropped for display and converted to WebP."}),
  "best-hotels-near-magic-kingdom": Object.freeze({"src":"/guides/picks/best-hotels-near-magic-kingdom/polynesian-resort-sunset.webp","alt":"Disney's Polynesian Village Resort's thatched-look longhouses on the beach at Seven Seas Lagoon at sunset, with a long dock stretching into the water","caption":"Disney's Polynesian Village Resort at sunset, one of the six hotels in this guide.","cardCaption":"Disney's Polynesian Village Resort at sunset, one of the six hotels in this guide.","credit":"Lexi Scott","source":"https://commons.wikimedia.org/wiki/File:Polynesian_Village_Resort_at_Sunset.jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","position":"45% 50%","width":1400,"height":931,"bytes":169274,"subject":"hotel","depictedLocation":"Orlando","kind":"documentary","reviewedAt":"2026-09-24","reviewNotes":"Reuses the already verified local Lexi Scott CC BY 2.0 photograph of Polynesian Village Resort from this guide. Actual hotel architecture, palms, beach and sunset form a landscape composition suitable for the article. Caption names the one pictured resort rather than implying all six hotels are shown.","modificationNotice":"Resized, cropped for display and converted to WebP."}),
  "gatorland-vs-wild-florida": Object.freeze({"src":"/guides/verified/activity-gatorland-vs-wild-florida.webp","source":"https://commons.wikimedia.org/wiki/File:Jawlene.jpg","credit":"LittleT889","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0/","alt":"Jawlene resting with juvenile alligators at Gatorland in Orlando","caption":"Jawlene and juvenile alligators at Gatorland, one of the two attractions compared in this guide. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","position":"50% 60%","width":1600,"height":1200,"bytes":392112,"subject":"alligator","depictedLocation":"Gatorland","kind":"documentary","reviewNotes":"The Commons source identifies Jawlene at Gatorland and includes camera coordinates at the Orlando attraction. Accepted: named Gatorland animal and surrounding juvenile alligators are sharp and unobstructed; no watermark or text.","reviewedAt":"2026-09-10","cardCaption":"Jawlene and juvenile alligators at Gatorland, one of the two attractions compared in this guide.","modificationNotice":"Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license."}),
  "things-to-do-orlando-not-theme-parks": Object.freeze({"src": "/guides/picks/things-to-do-orlando-not-theme-parks/blue-spring-manatee.webp", "alt": "A manatee surfacing to breathe in the clear water of Blue Spring State Park", "caption": "A wild manatee surfacing in the spring run at Blue Spring State Park, a day trip from Orlando.", "cardCaption": "A wild manatee surfacing in the spring run at Blue Spring State Park, a day trip from Orlando.", "credit": "KimonBerlin", "source": "https://commons.wikimedia.org/wiki/File:Manatees_in_Blue_Spring_State_Park_(8501212290).jpg", "license": "CC BY-SA 2.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0/", "position": "50% 55%", "width": 1400, "height": 933, "bytes": 137872, "subject": "manatee", "depictedLocation": "Blue Spring State Park", "kind": "documentary", "reviewedAt": "2026-11-30", "reviewNotes": "Owner, 2026-11-30: the Lake Eola night skyline was shared by three Orlando guides. Reuses this guide's own reviewed Blue Spring pick photo (Commons, CC BY-SA 2.0, see guidePickPhotoManifest.js); viewed directly: a manatee surfacing in clear spring water, no people, no watermark.", "modificationNotice": "Resized, cropped for display and converted to WebP. The adaptation is released under the same licence."}),
  "sarasota-half-price-dining": Object.freeze({"src":"/guides/verified/food-sarasota-half-price-dining.webp","source":"https://unsplash.com/photos/table-setting-with-food-drinks-and-lamp-at-dusk-f99l771qluE","credit":"An Nhien","license":"Unsplash License","licenseUrl":"https://unsplash.com/license","alt":"Dinner plates and small bites beside a glowing table lamp at dusk","caption":"Illustrative photo. Illustrative evening dining scene. No participating Sarasota restaurant is pictured.","position":"50% 55%","width":1067,"height":1600,"bytes":307258,"subject":"dining","depictedLocation":"Unknown","kind":"illustrative","reviewNotes":"The Unsplash photo page names An Nhien, marks the image free under the Unsplash License, and describes a table setting with food, drinks and a lamp at dusk. Browser inspection confirmed multiple plated foods and a lit evening table; the source makes no Sarasota or venue claim.","reviewedAt":"2026-09-10","cardCaption":"Illustrative photo. Illustrative evening dining scene. No participating Sarasota restaurant is pictured.","reuseReason":"The same reviewed dining photograph supports distinct food itineraries, with explicit illustrative captions and no local venue identity claim."}),
  "orlando-in-the-rain": Object.freeze({"src":"/guides/picks/orlando-in-the-rain/wonderworks-upside-down-building.webp","alt":"WonderWorks' upside-down building facade on International Drive in Orlando","caption":"The upside-down WonderWorks building on International Drive. Its indoor exhibits are not pictured.","cardCaption":"The upside-down WonderWorks building on International Drive.","credit":"Leonard J. DeFrancisci","source":"https://commons.wikimedia.org/wiki/File:WonderWorks_(Orlando,_Florida)_001.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","position":"50% 40%","width":1400,"height":1050,"bytes":135908,"subject":"landmark","depictedLocation":"Orlando","kind":"documentary","reviewedAt":"2026-09-23","reviewNotes":"Downloaded the original (3648x2736) from Wikimedia Commons and viewed it directly: the file's own description reads 'WonderWorks, 9067 International Drive, Orlando, Florida', and the image shows the building's unmistakable upside-down facade and roofline -- a one-of-a-kind structure that cannot be confused with any other place. Not geotagged, but the address in the description is the same WonderWorks the pick names. Replaces the guide's previous illustrative museum-gallery stock photo, which did not show any Orlando venue.","modificationNotice":"Resized, cropped for display and converted to WebP. The adaptation is released under the same licence."}),
  "tampa-bay-rainy-day": Object.freeze({"src":"/guides/picks/things-to-do-in-tampa-florida/tampa-bay-history-center.webp","alt":"The Tampa Bay History Center's waterfront building, with its name in large letters, seen across the Hillsborough River","caption":"The Tampa Bay History Center on the Riverwalk, seen from across the water.","cardCaption":"The Tampa Bay History Center on the Tampa riverfront.","credit":"James E. Scholz","source":"https://commons.wikimedia.org/wiki/File:Tampa_Bay_History_Center_1.jpg","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","position":"50% 40%","width":1400,"height":1050,"bytes":194522,"subject":"landmark","depictedLocation":"Tampa","kind":"documentary","reviewedAt":"2026-11-03","reviewNotes":"Reuses the already reviewed Wikimedia Commons photo (file stored under /guides/picks/things-to-do-in-tampa-florida/) rather than adding a new image. The building carries a visible TAMPA BAY HISTORY CENTER sign, so it is the exact Tampa venue named in the guide's museums group. Licence and modification notice copied unchanged from the reviewed record.","modificationNotice":"Resized, cropped for display and converted to WebP. The adaptation is released under the same licence."}),
  "sarasota-rainy-day": Object.freeze({"src":"/guides/picks/things-to-do-in-sarasota-florida/the-ringling-entrance.webp","alt":"The pink Venetian Gothic entrance arch of The Ringling museum in Sarasota, with a \"Welcome to The Ringling\" sign under the arch and palm trees framing the gate","caption":"The entrance gate to The Ringling, the John and Mable Ringling Museum of Art.","cardCaption":"The entrance gate to The Ringling in Sarasota.","credit":"Wolfgang Moroder","source":"https://commons.wikimedia.org/wiki/File:Ringling_Museum_main_entrance_Sarasota_Florida.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","position":"50% 45%","width":1280,"height":858,"bytes":198066,"subject":"landmark","depictedLocation":"Sarasota","kind":"documentary","reviewedAt":"2026-11-03","reviewNotes":"Reuses the already reviewed Wikimedia Commons photo (file stored under /guides/picks/things-to-do-in-sarasota-florida/) rather than adding a new image. The gate signage reads Welcome to The Ringling, the John and Mable Ringling Museum of Art, the exact Sarasota venue named in the guide's museums group. Licence and modification notice copied unchanged from the reviewed record.","modificationNotice":"Resized, cropped for display and converted to WebP. The adaptation is released under the same licence."}),
  "birthday-freebies-bradenton-sarasota": Object.freeze({"src":"/guides/unsplash/birthday-cake-david-trinks.webp","alt":"White birthday cake with five lit candles","caption":"Illustrative photo. A birthday cake sets the occasion; no participating Sarasota or Bradenton business is pictured.","credit":"David Trinks","source":"https://unsplash.com/photos/a-birthday-cake-with-lit-candles-sitting-on-a-table-Ezs9fhp_VwQ","license":"Unsplash License","position":"40% 55%","width":1600,"height":1139,"licenseUrl":"https://unsplash.com/license","subject":"birthday","depictedLocation":"Unknown","kind":"illustrative","reviewedAt":"2026-09-10","reviewNotes":"Existing source record and photograph reviewed for this guide; responsive browser rendering requires preview verification.","cardCaption":"Illustrative photo. A birthday cake sets the occasion; no participating Sarasota or Bradenton business is pictured."}),
  "anna-maria-island-day-trip": Object.freeze({"src":"/guides/verified/nature-anna-maria-coquina-beach.webp","alt":"Sea oats, white sand, and Gulf water at Coquina Beach on Anna Maria Island","caption":"Late afternoon at Coquina Beach on the southern end of Anna Maria Island. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","credit":"RayRR","source":"https://commons.wikimedia.org/wiki/File:Late_afternoon_on_Coquina_Beach.jpg","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","width":1600,"height":900,"position":"50% 50%","subject":"beach","depictedLocation":"Anna Maria Island","kind":"documentary","reviewNotes":"The Commons file page identifies the scene as Coquina Beach and categorizes it under Anna Maria Island. Coquina Beach is also one of the guide's named trolley and parking anchors. Decoded and inspected at 1920x1080 before optimization. Clean, sharp, natural-color beach scene with sea oats, white sand, and Gulf water; no watermark or intrusive text. The 1600x900 WebP is 453062 bytes.","reviewedAt":"2026-09-10","cardCaption":"Late afternoon at Coquina Beach on the southern end of Anna Maria Island.","modificationNotice":"Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license."}),
  "myakka-river-state-park-guide": Object.freeze({"src":"/guides/verified/sarasota-myakka-canopy-walkway.webp","alt":"Visitor crossing the canopy walkway through dense trees at Myakka River State Park","caption":"The canopy walkway at Myakka River State Park. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","cardCaption":"The canopy walkway at Myakka River State Park.","credit":"Shockblaster","source":"https://commons.wikimedia.org/wiki/File:Myakka_Canopy_Walkway.JPG","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","modificationNotice":"Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","subject":"canopy-walk","depictedLocation":"Myakka River State Park","kind":"documentary","position":"50% 50%","width":1600,"height":1064,"bytes":534596,"sourceWidth":3008,"sourceHeight":2000,"sourceBytes":1644109,"reviewedAt":"2026-09-10","reviewNotes":"Commons source identity, author, CC BY-SA 4.0 license, original dimensions, downloaded original, and optimized pixels were checked."}),
  "ybor-city-tampa-guide": Object.freeze({"reuseReason":"Same licensed local setting reused as clearly captioned context for a distinct holiday planning guide.","src":"/guides/verified/ybor-city-teco-streetcar-hero.webp","alt":"Historic yellow and blue TECO Line Streetcar No. 430 traveling along Seventh Avenue in Ybor City under palm trees and blue sky","caption":"TECO Line Streetcar No. 430 in Tampa's Ybor City Historic District. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","cardCaption":"TECO Line Streetcar No. 430 in Tampa's Ybor City Historic District.","credit":"Pokemonprime","source":"https://commons.wikimedia.org/wiki/File:TECO_Line_Streetcar_No._430,_Ybor_City,_Florida.jpg","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0/","position":"50% 50%","width":1280,"height":853,"bytes":312510,"subject":"streetscape","depictedLocation":"Ybor City","kind":"documentary","reviewedAt":"2026-10-25","reviewNotes":"Verified Wikimedia Commons photograph of TECO Line Streetcar No. 430 in Ybor City, Tampa (CC BY 4.0 by Pokemonprime). Visually inspected and standardized to 1280x853 WebP, replacing the narrow portrait photo of a side street and utility pole.","modificationNotice":"Resized, cropped to 1280x853 and converted to WebP. Adaptation retains the source license."}),
  "tampa-riverwalk-guide": Object.freeze({"src":"/guides/verified/tampa-riverwalk-plant-museum-hero.webp","alt":"The silver minarets and red brick facade of the Henry B. Plant Museum seen across the Hillsborough River from the Tampa Riverwalk under a blue sky","caption":"The Henry B. Plant Museum viewed across the Hillsborough River from the Tampa Riverwalk. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","cardCaption":"The Henry B. Plant Museum viewed across the Hillsborough River from the Tampa Riverwalk.","credit":"Ken Lund","source":"https://commons.wikimedia.org/wiki/File:Henry_B._Plant_Museum_from_Tampa_Riverwalk,_Tampa,_Florida_2024.jpg","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0/","position":"50% 48%","width":1280,"height":853,"bytes":205012,"subject":"riverfront","depictedLocation":"Tampa","kind":"documentary","reviewedAt":"2026-10-25","reviewNotes":"Verified Wikimedia Commons photograph by Ken Lund (CC BY-SA 2.0, 2024) showing the Henry B. Plant Museum and Hillsborough River from the Tampa Riverwalk. Visually inspected and standardized to 1280x853 WebP, replacing the flat grey overcast skyline photo.","modificationNotice":"Resized, cropped to 1280x853 and converted to WebP. Adaptation released under CC BY-SA 2.0.","reuseReason":"Same reviewed Tampa Riverwalk view of the Henry B. Plant Museum and Hillsborough River is the signature riverfront setting for the Tampa Riverwalk guide, the November 2 trending week and the November 9 trending week. tampa-riverwalk-guide, trending-in-florida-this-week-nov-2-2026, trending-in-florida-this-week-nov-9-2026"}),
  "de-soto-national-memorial-bradenton": Object.freeze({"src":"/guides/verified/nature-de-soto-boardwalk.webp","alt":"Wooden boardwalk curving through mangroves at De Soto National Memorial","caption":"A mangrove-trail boardwalk inside De Soto National Memorial in Bradenton. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","credit":"Fredlyfish4","source":"https://commons.wikimedia.org/wiki/File:Boardwalk_in_De_Soto_National_Memorial.JPG","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","width":1600,"height":1200,"position":"50% 50%","subject":"park","depictedLocation":"De Soto National Memorial","kind":"documentary","reviewNotes":"The Commons file description states that this is a boardwalk on a mangrove trail in De Soto National Memorial. Embedded coordinates are 27.523875, -82.643211, matching the memorial grounds in Bradenton. Decoded and inspected at 1920x1440 before optimization. Sharp, natural-color boardwalk scene with strong leading lines and no watermark or intrusive text. The 1600x1200 WebP is 503906 bytes.","reviewedAt":"2026-09-10","cardCaption":"A mangrove-trail boardwalk inside De Soto National Memorial in Bradenton.","modificationNotice":"Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license."}),
  "robinson-preserve-bradenton": Object.freeze({"src":"/guides/verified/nature-robinson-preserve-tower-view.webp","alt":"Curving boardwalk and mangrove wetlands seen from an observation tower at Robinson Preserve","caption":"The boardwalk and coastal wetlands viewed from Robinson Preserve's observation tower. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","credit":"Gregory Urbano","source":"https://commons.wikimedia.org/wiki/File:Robinson_Preserve_Observation_Tower_(24946730937).jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","width":1600,"height":1068,"position":"50% 52%","subject":"wetland","depictedLocation":"Robinson Preserve","kind":"documentary","reviewNotes":"The Commons description identifies the view as taken from Robinson Preserve's observation tower. Embedded coordinates are 27.518673, -82.663965, and the file is categorized under Robinson Preserve. Decoded and inspected at 1920x1282 before optimization. Sharp overhead composition showing the tower rail, curved boardwalk, mangroves, and tidal water; no watermark or intrusive text. The 1600x1068 WebP is 347984 bytes.","reviewedAt":"2026-09-10","cardCaption":"The boardwalk and coastal wetlands viewed from Robinson Preserve's observation tower.","modificationNotice":"Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license."}),
  "magical-dining-orlando-2026": Object.freeze({"src":"/guides/picks/magical-dining-orlando-2026/ottos-high-dive-milk-district.webp","alt":"The brick corner storefront of Otto's High Dive in Orlando's Milk District, with its vertical neon sign","caption":"Otto's High Dive in the Milk District, one of the ten restaurants in this guide, not a symbol of the wider Magical Dining program. No dish or menu item is pictured.","cardCaption":"Otto's High Dive in the Milk District, one of the ten restaurants in this guide. No dish is pictured.","credit":"Dclemens1971","source":"https://commons.wikimedia.org/wiki/File:Otto%E2%80%99s_Rum_Bar.jpg","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0/","position":"50% 45%","width":1400,"height":787,"bytes":190496,"subject":"restaurant","depictedLocation":"Orlando","kind":"documentary","reviewedAt":"2026-09-23","reviewNotes":"Downloaded the original (4732x2661) from Wikimedia Commons and viewed it directly: the file's own description reads \"Otto's High Dive, a Cuban restaurant and rum bar in Orlando, Florida\", and the corner building's vertical 'OTTO'S High Dive' sign is visible on the brick facade next to the painted 'ABUNDANCIA' signage of the same building, confirming the exact restaurant this pick names. Not geotagged. Replaces the guide's previous illustrative reused restaurant-table stock photo, which named no participating restaurant.","modificationNotice":"Resized, cropped for display and converted to WebP. The adaptation is released under the same licence."}),
  "things-to-do-orlando-summer-2026": Object.freeze({"src":"/guides/unsplash/orlando-skyline-mick-haupt.webp","alt":"Downtown Orlando lights reflected across Lake Eola at night","caption":"Downtown Orlando and Lake Eola at night.","credit":"Mick Haupt","source":"https://unsplash.com/photos/a-view-of-a-city-at-night-from-across-a-lake-Ci8vCyxLXsQ","license":"Unsplash License","position":"50% 50%","width":1600,"height":1067,"licenseUrl":"https://unsplash.com/license","subject":"city","depictedLocation":"Orlando","kind":"documentary","reviewedAt":"2026-09-10","reviewNotes":"Existing source record and photograph reviewed for this guide; responsive browser rendering requires preview verification.","cardCaption":"Downtown Orlando and Lake Eola at night.","reuseReason":"Same reviewed subject is relevant to these distinct guides; retained rather than substituting an unrelated scene. things-to-do-orlando-not-theme-parks, things-to-do-orlando-summer-2026"}),
  "things-to-do-miami-summer-2026": Object.freeze({"reuseReason":"The same reviewed local setting supports its focused guide and the broader city itinerary, with an exact place caption.","src":"/guides/unsplash/miami-beach-kian-lem.webp","alt":"Aerial view of Miami Beach hotels, sand, and turquoise ocean","caption":"Miami Beach and its Atlantic shoreline.","credit":"Kian Lem","source":"https://unsplash.com/photos/aerial-photo-of-buildings-beside-beach-V8YLE7LEjOY","license":"Unsplash License","position":"50% 52%","width":1600,"height":1067,"licenseUrl":"https://unsplash.com/license","subject":"beach","depictedLocation":"Miami Beach","kind":"documentary","reviewedAt":"2026-09-10","reviewNotes":"Existing source record and photograph reviewed for this guide; responsive browser rendering requires preview verification.","cardCaption":"Miami Beach and its Atlantic shoreline."}),
  "things-to-do-tampa-summer-2026": Object.freeze({"src":"/guides/verified/busch-gardens-sheikra-splash-hero.webp","alt":"The red SheiKra dive coaster sending up a towering white water splashdown surrounded by palms under a bright blue sky at Busch Gardens Tampa Bay","caption":"SheiKra's water splashdown at Busch Gardens Tampa Bay, one of this guide's summer anchors. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","cardCaption":"SheiKra's water splashdown at Busch Gardens Tampa Bay.","credit":"Jeremy Thompson","source":"https://commons.wikimedia.org/wiki/File:Busch_Gardens_Tampa_098.jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","position":"50% 48%","width":1280,"height":853,"bytes":273518,"subject":"theme-park","depictedLocation":"Tampa","kind":"documentary","reviewedAt":"2026-10-25","reviewNotes":"Verified Wikimedia Commons photograph by Jeremy Thompson (CC BY 2.0) showing SheiKra's water splashdown at Busch Gardens Tampa Bay. Visually inspected and standardized to 1280x853 WebP, replacing the overcast grey riverfront skyline.","modificationNotice":"Resized, cropped to 1280x853 and converted to WebP. Adaptation retains the source license."}),
  "things-to-do-fort-lauderdale-summer-2026": Object.freeze({"src":"/guides/unsplash/fort-lauderdale-brandon-bliss.webp","alt":"Fort Lauderdale beach with oceanfront towers in the distance","caption":"Fort Lauderdale’s Atlantic shoreline and oceanfront skyline.","credit":"Brandon Bliss","source":"https://unsplash.com/photos/a-sandy-beach-next-to-the-ocean-with-tall-buildings-in-the-background-I15wOzYnGlM","license":"Unsplash License","position":"50% 50%","width":800,"height":1200,"licenseUrl":"https://unsplash.com/license","subject":"beach","depictedLocation":"Fort Lauderdale","kind":"documentary","reviewedAt":"2026-09-10","reviewNotes":"Existing source record and photograph reviewed for this guide; responsive browser rendering requires preview verification.","cardCaption":"Fort Lauderdale’s Atlantic shoreline and oceanfront skyline."}),
  "things-to-do-key-west-summer-2026": Object.freeze({"src":"/guides/unsplash/key-west-beach-lisa-davidson.webp","alt":"Sandy path through palms leading to turquoise water in Key West","caption":"A palm-lined beach path in Key West.","credit":"Lisa Davidson","source":"https://unsplash.com/photos/a-sandy-path-leads-to-a-beautiful-beach-WTsdPcxDOt4","license":"Unsplash License","position":"50% 52%","width":1600,"height":1067,"licenseUrl":"https://unsplash.com/license","subject":"beach","depictedLocation":"Key West","kind":"documentary","reviewedAt":"2026-09-10","reviewNotes":"Existing source record and photograph reviewed for this guide; responsive browser rendering requires preview verification.","cardCaption":"A palm-lined beach path in Key West."}),
  "things-to-do-st-augustine-summer-2026": Object.freeze({"src":"/guides/unsplash/st-augustine-mr-great-heart.webp","alt":"Stained-glass windows inside the Cathedral Basilica of St. Augustine","caption":"Stained glass inside the Cathedral Basilica of St. Augustine.","credit":"Mr. Great Heart","source":"https://unsplash.com/photos/old-city-st-augustine-in-florida-jBc9mrAkfBA","license":"Unsplash License","position":"50% 50%","width":1600,"height":921,"licenseUrl":"https://unsplash.com/license","subject":"landmark","depictedLocation":"St. Augustine","kind":"documentary","reviewedAt":"2026-09-10","reviewNotes":"Existing source record and photograph reviewed for this guide; responsive browser rendering requires preview verification.","cardCaption":"Stained glass inside the Cathedral Basilica of St. Augustine."}),
  "things-to-do-daytona-beach-summer-2026": Object.freeze({"src":"/guides/unsplash/daytona-beach-will-forrester.webp","alt":"Blue and yellow umbrellas on the broad sand at Daytona Beach","caption":"Beach chairs and umbrellas on Daytona Beach.","credit":"Will Forrester","source":"https://unsplash.com/photos/a-beach-with-chairs-and-umbrellas-E0xOB6q4U_I","license":"Unsplash License","position":"50% 52%","width":1600,"height":1200,"licenseUrl":"https://unsplash.com/license","subject":"beach","depictedLocation":"Daytona Beach","kind":"documentary","reviewedAt":"2026-09-10","reviewNotes":"Existing source record and photograph reviewed for this guide; responsive browser rendering requires preview verification.","cardCaption":"Beach chairs and umbrellas on Daytona Beach."}),
  "things-to-do-panama-city-beach-summer-2026": Object.freeze({"src":"/guides/unsplash/panama-city-beach-jerrod-termini.webp","alt":"People walking the shoreline at sunset in Panama City Beach","caption":"Sunset on Panama City Beach.","credit":"Jerrod Termini","source":"https://unsplash.com/photos/a-beach-at-sunset-with-people-walking-on-the-shore-epFy0crDRyY","license":"Unsplash License","position":"50% 50%","width":800,"height":1200,"licenseUrl":"https://unsplash.com/license","subject":"beach","depictedLocation":"Panama City Beach","kind":"documentary","reviewedAt":"2026-09-10","reviewNotes":"Existing source record and photograph reviewed for this guide; responsive browser rendering requires preview verification.","cardCaption":"Sunset on Panama City Beach."}),
  "things-to-do-st-petersburg-clearwater-summer-2026": Object.freeze({"src":"/guides/unsplash/clearwater-jonah-hochstadt.webp","alt":"Aerial view of Clearwater Beach, hotels, and a pier","caption":"Clearwater Beach anchors the coastal half of this St. Petersburg and Clearwater guide.","credit":"Jonah Hochstadt","source":"https://unsplash.com/photos/an-aerial-view-of-a-beach-with-a-pier-and-hotels-FPY5sckl-BQ","license":"Unsplash License","position":"50% 50%","width":1600,"height":900,"licenseUrl":"https://unsplash.com/license","subject":"beach","depictedLocation":"Clearwater","kind":"documentary","reviewedAt":"2026-09-10","reviewNotes":"Existing source record and photograph reviewed for this guide; responsive browser rendering requires preview verification.","cardCaption":"Clearwater Beach anchors the coastal half of this St. Petersburg and Clearwater guide."}),
  "things-to-do-naples-summer-2026": Object.freeze({"src":"/guides/unsplash/naples-boardwalk-joseph-biscocho.webp","alt":"Wooden beach access walkway at sunset in Naples, Florida","caption":"A beach access walkway in Naples at sunset.","credit":"Joseph Biscocho","source":"https://unsplash.com/photos/brown-wooden-walkway-fr9XrQPO_wg","license":"Unsplash License","position":"50% 50%","width":1600,"height":1067,"licenseUrl":"https://unsplash.com/license","subject":"beach","depictedLocation":"Naples","kind":"documentary","reviewedAt":"2026-09-10","reviewNotes":"Existing source record and photograph reviewed for this guide; responsive browser rendering requires preview verification.","cardCaption":"A beach access walkway in Naples at sunset."}),
  "things-to-do-in-parrish-florida": Object.freeze({"src":"/guides/verified/nature-parrish-railroad-museum.webp","alt":"Railcar ticket office and museum gift shop at the Florida Railroad Museum in Parrish","caption":"The Florida Railroad Museum's railcar ticket office in Parrish. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","credit":"Ebyabe","source":"https://commons.wikimedia.org/wiki/File:Parrish_FL_Florida_Railroad_Museum01.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","width":1600,"height":1200,"position":"50% 45%","subject":"railroad","depictedLocation":"Parrish","kind":"documentary","reviewNotes":"The Commons description names Parrish, Florida and the Florida Gulf Coast Railroad Museum. The museum is the guide's first pick and its train ride leads both the teaser and description. Decoded and inspected at 1920x1440 before optimization. Sharp daylight photograph of the museum's railcar ticket office with readable venue signage, natural color, and no watermark. The 1600x1200 WebP is 506620 bytes.","reviewedAt":"2026-09-10","cardCaption":"The Florida Railroad Museum's railcar ticket office in Parrish.","modificationNotice":"Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license."}),
  "things-to-do-in-sarasota-florida": Object.freeze({"src": "/guides/picks/things-to-do-in-sarasota-florida/bayfront-park-marina.webp", "alt": "Sailboats and small boats moored in the marina at Bayfront Park in Sarasota at golden hour, with a palm frond framing the top of the shot", "caption": "Boats moored along Sarasota Bay at Bayfront Park.", "cardCaption": "Boats moored along Sarasota Bay at Bayfront Park.", "credit": "Wendyrichmondrn", "source": "https://commons.wikimedia.org/wiki/File:Sarasota,_FL_Bayfront_Park.jpg", "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/", "position": "45% 60%", "width": 1280, "height": 853, "bytes": 140070, "subject": "marina", "depictedLocation": "Sarasota", "kind": "documentary", "reviewedAt": "2026-11-30", "reviewNotes": "Owner, 2026-11-30: the previous 872x1200 portrait Unsplash beach photo was below the 1000 pixel bar and floated in landscape card slots. Reuses this guide's own reviewed Bayfront Park pick photo (Commons, CC BY-SA 4.0, see guidePickPhotoManifest.js); viewed directly: the marina at golden hour, no faces, no watermark.", "modificationNotice": "Resized, cropped for display and converted to WebP. The adaptation is released under the same licence."}),
  "things-to-do-in-tampa-florida": Object.freeze({"src": "/guides/verified/tampa-skyline-bayshore-hero.jpg", "alt": "Downtown Tampa's skyline across Hillsborough Bay, seen past the white balustrade of Bayshore Boulevard", "caption": "Downtown Tampa across Hillsborough Bay from the Bayshore Boulevard balustrade.", "cardCaption": "Downtown Tampa and Davis Islands across Hillsborough Bay from the Bayshore Boulevard balustrade.", "credit": "Ebyabe", "source": "https://commons.wikimedia.org/wiki/File:Tampa_Bayshore_Blvd_skyline02.jpg", "license": "CC BY 2.5", "licenseUrl": "https://creativecommons.org/licenses/by/2.5/", "position": "50% 55%", "width": 1280, "height": 853, "bytes": 189409, "subject": "skyline", "depictedLocation": "Tampa", "kind": "documentary", "reviewedAt": "2026-11-30", "reviewNotes": "Owner, 2026-11-30: the Plant Museum riverwalk photo was also the Tampa Riverwalk guide's cover. Downloaded the 3264x2448 original from Wikimedia Commons (October 2007) and viewed it directly: the downtown skyline across the bay behind the Bayshore balustrade, sharp, no people, no watermark. Live Commons licence checked: CC BY 2.5.", "modificationNotice": "Resized, cropped to 1280x853 and converted to JPEG."}),
  "trending-in-florida-this-week-nov-2-2026": Object.freeze({"src":"/guides/verified/tampa-riverwalk-plant-museum-hero.webp","alt":"The silver minarets and red brick facade of the Henry B. Plant Museum seen across the Hillsborough River from the Tampa Riverwalk under a blue sky","caption":"The Henry B. Plant Museum and Hillsborough River along the downtown Tampa Riverwalk, a context view of Tampa for this week's list. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","cardCaption":"The Henry B. Plant Museum and Hillsborough River along the downtown Tampa Riverwalk.","credit":"Ken Lund","source":"https://commons.wikimedia.org/wiki/File:Henry_B._Plant_Museum_from_Tampa_Riverwalk,_Tampa,_Florida_2024.jpg","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0/","position":"50% 48%","width":1280,"height":853,"bytes":205012,"subject":"riverfront","depictedLocation":"Tampa","kind":"documentary","reviewedAt":"2026-10-25","reviewNotes":"Verified Wikimedia Commons photograph by Ken Lund (CC BY-SA 2.0, 2024) showing the Henry B. Plant Museum and Hillsborough River from the Tampa Riverwalk. Visually inspected and standardized to 1280x853 WebP, replacing the dark Unsplash night skyline.","modificationNotice":"Resized, cropped to 1280x853 and converted to WebP. Adaptation released under CC BY-SA 2.0.","reuseReason":"Same reviewed Tampa Riverwalk view of the Henry B. Plant Museum and Hillsborough River is the signature riverfront setting for the Tampa Riverwalk guide, the November 2 trending week and the November 9 trending week. tampa-riverwalk-guide, trending-in-florida-this-week-nov-2-2026, trending-in-florida-this-week-nov-9-2026"}),
  "trending-in-florida-this-week-nov-16-2026": Object.freeze({"src":"/guides/verified/tampa-riverwalk-plant-museum-hero.webp","alt":"The silver minarets and red brick facade of the Henry B. Plant Museum seen across the Hillsborough River from the Tampa Riverwalk under a blue sky","caption":"The Henry B. Plant Museum and Hillsborough River along the downtown Tampa Riverwalk, a context view of Tampa for the week of November 16, 2026. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","cardCaption":"The Henry B. Plant Museum and Hillsborough River along the downtown Tampa Riverwalk.","credit":"Ken Lund","source":"https://commons.wikimedia.org/wiki/File:Henry_B._Plant_Museum_from_Tampa_Riverwalk,_Tampa,_Florida_2024.jpg","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0/","position":"50% 48%","width":1280,"height":853,"bytes":205012,"subject":"riverfront","depictedLocation":"Tampa","kind":"documentary","reviewedAt":"2026-10-25","reviewNotes":"Verified Wikimedia Commons photograph by Ken Lund (CC BY-SA 2.0, 2024) showing the Henry B. Plant Museum and Hillsborough River from the Tampa Riverwalk. Visually inspected and standardized to 1280x853 WebP, replacing the dark Unsplash night skyline.","modificationNotice":"Resized, cropped to 1280x853 and converted to WebP. Adaptation released under CC BY-SA 2.0.","reuseReason":"Same reviewed Tampa Riverwalk view of the Henry B. Plant Museum and Hillsborough River is the Tampa context photo for this week's list. The photograph is not any event on the page."}),
  "trending-in-florida-this-week-nov-17-2026": Object.freeze({"src":"/guides/verified/tampa-riverwalk-plant-museum-hero.webp","alt":"The silver minarets and red brick facade of the Henry B. Plant Museum seen across the Hillsborough River from the Tampa Riverwalk under a blue sky","caption":"The Henry B. Plant Museum and Hillsborough River along the downtown Tampa Riverwalk, a context view of Tampa for November 17, 2026. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","cardCaption":"The Henry B. Plant Museum and Hillsborough River along the downtown Tampa Riverwalk.","credit":"Ken Lund","source":"https://commons.wikimedia.org/wiki/File:Henry_B._Plant_Museum_from_Tampa_Riverwalk,_Tampa,_Florida_2024.jpg","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0/","position":"50% 48%","width":1280,"height":853,"bytes":205012,"subject":"riverfront","depictedLocation":"Tampa","kind":"documentary","reviewedAt":"2026-10-25","reviewNotes":"Verified Wikimedia Commons photograph by Ken Lund (CC BY-SA 2.0, 2024) showing the Henry B. Plant Museum and Hillsborough River from the Tampa Riverwalk. Visually inspected and standardized to 1280x853 WebP, replacing the dark Unsplash night skyline.","modificationNotice":"Resized, cropped to 1280x853 and converted to WebP. Adaptation released under CC BY-SA 2.0.","reuseReason":"Same reviewed Tampa Riverwalk view of the Henry B. Plant Museum and Hillsborough River is the Tampa context photo for November 17, 2026. The photograph is not any event on the page."}),
  "trending-in-florida-this-week-nov-9-2026": Object.freeze({"src":"/guides/verified/tampa-riverwalk-plant-museum-hero.webp","alt":"The silver minarets and red brick facade of the Henry B. Plant Museum seen across the Hillsborough River from the Tampa Riverwalk under a blue sky","caption":"The Henry B. Plant Museum and Hillsborough River along the downtown Tampa Riverwalk, a context view of Tampa for this week's list. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","cardCaption":"The Henry B. Plant Museum and Hillsborough River along the downtown Tampa Riverwalk.","credit":"Ken Lund","source":"https://commons.wikimedia.org/wiki/File:Henry_B._Plant_Museum_from_Tampa_Riverwalk,_Tampa,_Florida_2024.jpg","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0/","position":"50% 48%","width":1280,"height":853,"bytes":205012,"subject":"riverfront","depictedLocation":"Tampa","kind":"documentary","reviewedAt":"2026-10-25","reviewNotes":"Verified Wikimedia Commons photograph by Ken Lund (CC BY-SA 2.0, 2024) showing the Henry B. Plant Museum and Hillsborough River from the Tampa Riverwalk. Visually inspected and standardized to 1280x853 WebP, replacing the dark Unsplash night skyline.","modificationNotice":"Resized, cropped to 1280x853 and converted to WebP. Adaptation released under CC BY-SA 2.0.","reuseReason":"Same reviewed Tampa Riverwalk view of the Henry B. Plant Museum and Hillsborough River is the signature riverfront setting for the Tampa Riverwalk guide, the November 2 trending week and the November 9 trending week. tampa-riverwalk-guide, trending-in-florida-this-week-nov-9-2026, trending-in-florida-this-week-nov-9-2026"}),
  "gulf-coast-brunch-and-date-night": Object.freeze({"src":"/guides/picks/gulf-coast-brunch-and-date-night/venice-fishing-pier-dusk.webp","alt":"The Venice Fishing Pier at dusk, silhouetted against a dramatic blue and orange sky with its lights reflected on the calm Gulf water","caption":"The Venice Fishing Pier at dusk, home to two of this guide's picks. No brunch or dinner dish is pictured.","cardCaption":"The Venice Fishing Pier at dusk. No brunch or dinner dish is pictured.","credit":"Don Miller","source":"https://commons.wikimedia.org/wiki/File:Venice_Fishing_Pier_-_Flickr_-_DonMiller_ToGo.jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","position":"55% 60%","width":1280,"height":854,"bytes":99222,"subject":"pier","depictedLocation":"Venice","kind":"documentary","reviewedAt":"2026-09-23","reviewNotes":"This is a real, identifiable photo of the Venice Fishing Pier, the real Gulf Coast setting for the guide's Fins At Sharky's pick, at the golden-hour mood the guide's date-night half describes. No people in frame. Replaces the guide's previous illustrative brunch-plate stock photo, which named no Gulf Coast venue.","modificationNotice":"Resized, cropped for display and converted to WebP."}),
  "orlando-halloween-food-2026": Object.freeze({"src":"/guides/picks/orlando-halloween-food-2026/raglan-road-hero.webp","alt":"The red-brick exterior of Raglan Road Irish Pub & Restaurant at Disney Springs, with Irish Pub signage and outdoor seating","caption":"Raglan Road Irish Pub & Restaurant at Disney Springs, one of this guide's two Halloween food locations. No Halloween food is pictured.","cardCaption":"Raglan Road Irish Pub & Restaurant at Disney Springs. No Halloween food is pictured.","credit":"Flickr user berkielynn","source":"https://commons.wikimedia.org/wiki/File:Downtown_Disney_-_Raglan_Road_Irish_Pub_-_retouched.jpg","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0/","position":"45% 40%","width":1400,"height":1050,"bytes":117242,"subject":"restaurant","depictedLocation":"Disney Springs","kind":"documentary","reviewedAt":"2026-09-23","reviewNotes":"Downloaded the original (3264x2448) from Wikimedia Commons and inspected it directly: the red-brick building lettered 'RAGLAN ROAD' and 'IRISH PUB' at Disney Springs, matching this guide's second named location. A photo of Halloween Horror Nights' 'Universal Monsters' haunted-house facade was considered but rejected because it primarily reproduces Universal's own copyrighted character artwork rather than freedom-of-panorama-covered building architecture; this building-exterior photo of the guide's other named, non-ticketed venue was used instead. No identifiable people are the subject; a few pedestrians are incidental background figures. Replaces the guide's previous illustrative caramel-apple stock photo, which showed no Orlando venue.","modificationNotice":"Resized, cropped for display and converted to WebP. The adaptation is released under the same licence."}),
  "fall-events-orlando-2026": Object.freeze({"src":"/guides/picks/fall-events-orlando-2026/cinderella-castle-fireworks-hero.webp","alt":"Fireworks bursting in pink and white above Cinderella Castle at Magic Kingdom at night","caption":"Fireworks over Cinderella Castle at Magic Kingdom. No specific 2026 event is pictured.","cardCaption":"Fireworks over Cinderella Castle at Magic Kingdom. No specific 2026 event is pictured.","credit":"Jorge Royan","source":"https://commons.wikimedia.org/wiki/File:Disneyworld_fireworks_-_0219.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","position":"50% 45%","width":1400,"height":788,"bytes":136556,"subject":"fireworks","depictedLocation":"Orlando","kind":"documentary","reviewedAt":"2026-09-23","reviewNotes":"Downloaded the original (2912x4368) from Wikimedia Commons and viewed it directly: the file's own description reads 'Fireworks show over Cinderella Castle at closing hour. Disneyworld, Orlando 2010', and the image shows fireworks bursting directly above the castle's recognizable spires. Used as this seasonal guide's hero rather than as a specific event pick, since no single photo can represent all 18 dated events on the page; the castle and fireworks are real and photographed at the real venue, though the photo itself dates to 2010, not 2026. Replaces the guide's previous illustrative Unsplash Halloween-wreath stock photo.","modificationNotice":"Resized, cropped for display and converted to WebP. The adaptation is released under the same licence. Cropped from a portrait original to a wide hero framing."}),
  "tonights-move-tampa-september-12-2026": Object.freeze({"src":"/guides/verified/tampa-theatre-auditorium-hero.webp","alt":"The ornate Mediterranean courtyard auditorium and glowing proscenium arch inside the historic Tampa Theatre","caption":"Inside the historic 1926 Tampa Theatre in downtown Tampa. No September 12 concert is pictured. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","cardCaption":"Inside the historic 1926 Tampa Theatre in downtown Tampa.","credit":"Cromemco","source":"https://commons.wikimedia.org/wiki/File:Eraserhead_at_Tampa_Theatre.jpg","license":"CC0 1.0 Universal","licenseUrl":"https://creativecommons.org/publicdomain/zero/1.0/","position":"50% 50%","width":1280,"height":853,"bytes":53320,"subject":"venue","depictedLocation":"Tampa","kind":"documentary","reviewedAt":"2026-10-25","reviewNotes":"Verified Wikimedia Commons CC0 photograph of the ornate auditorium inside the historic Tampa Theatre in downtown Tampa. Visually inspected and standardized to 1280x853 WebP, replacing the dark Kody Cheyne skyline.","modificationNotice":"Resized, cropped to 1280x853 and converted to WebP."}),
  "tampa-bay-rays-game-day-tropicana-field": Object.freeze({"src": "/guides/picks/tonights-move-tampa-september-12-2026/tropicana-field.webp", "alt": "The interior of Tropicana Field's domed roof during a baseball game, with the infield and stands visible", "caption": "Tropicana Field's domed interior during a Rays game, photographed in 2024 before the roof was replaced.", "credit": "Quintin Soloviev", "source": "https://commons.wikimedia.org/wiki/File:Tropicana_Field_in_Tampa,_Florida_2024.jpg", "license": "CC BY 4.0", "licenseUrl": "https://creativecommons.org/licenses/by/4.0/", "position": "50% 60%", "width": 1400, "height": 1050, "modificationNotice": "Resized, cropped for display and converted to WebP.", "kind": "documentary", "subject": "venue", "depictedLocation": "Tropicana Field", "reviewedAt": "2026-10-21", "reviewNotes": "Exact subject: Tropicana Field interior during a Rays game (Wikimedia Commons, CC BY 4.0, 2024). Caption states it predates the roof replacement.", "reuseReason": "The same reviewed Tropicana Field photograph already illustrates the Rays pick in tonights-move-tampa-september-12-2026; this guide is about that building."}),
  "trending-in-florida-this-week-oct-19-2026": Object.freeze({"src":"/guides/verified/tropicana-field-rays-alwc-hero.webp","alt":"Packed stands and the bright green baseball diamond inside Tropicana Field during a Tampa Bay Rays postseason game","caption":"Inside Tropicana Field in St. Petersburg during a Tampa Bay Rays postseason game. The Rays' American League pennant and World Series schedule lead this week's Tampa Bay list. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","cardCaption":"Inside Tropicana Field during a Tampa Bay Rays postseason game.","credit":"Yamasztuka","source":"https://commons.wikimedia.org/wiki/File:2023_ALWC_Game_1.jpg","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","position":"50% 50%","width":1280,"height":853,"bytes":216182,"subject":"venue","depictedLocation":"Tropicana Field","kind":"documentary","reviewedAt":"2026-10-25","reviewNotes":"Verified Wikimedia Commons photograph by Yamasztuka (CC BY-SA 4.0) showing Tropicana Field during a Tampa Bay Rays postseason game. Visually inspected and standardized to 1280x853 WebP. Directly matches the #1 trending story on the page (Tampa Bay Rays AL pennant and World Series at Tropicana Field), replacing the dark Kody Cheyne Unsplash skyline.","modificationNotice":"Resized, cropped to 1280x853 and converted to WebP. Adaptation released under CC BY-SA 4.0.","reuseReason":"Same reviewed Tropicana Field postseason game photograph anchors both the October 19 trending week (led by the Rays AL pennant) and the Gulf Coast World Series Week guide. trending-in-florida-this-week-oct-19-2026, gulf-coast-world-series-week-2026"}),
  "gulf-coast-world-series-week-2026": Object.freeze({"src":"/guides/verified/tropicana-field-rays-alwc-hero.webp","alt":"Packed stands and the bright green baseball diamond inside Tropicana Field during a Tampa Bay Rays postseason game","caption":"Inside Tropicana Field in St. Petersburg during a Tampa Bay Rays postseason game, host venue for World Series Games 3, 4, and 5. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","cardCaption":"Inside Tropicana Field in St. Petersburg, host venue for the World Series home games.","credit":"Yamasztuka","source":"https://commons.wikimedia.org/wiki/File:2023_ALWC_Game_1.jpg","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","position":"50% 50%","width":1280,"height":853,"bytes":216182,"subject":"venue","depictedLocation":"Tropicana Field","kind":"documentary","reviewedAt":"2026-10-25","reviewNotes":"Verified Wikimedia Commons photograph by Yamasztuka (CC BY-SA 4.0) showing Tropicana Field during a Tampa Bay Rays postseason game (2023 ALWC Game 1; the photo is a real Rays postseason game at Tropicana Field, not a 2026 concert). Visually inspected and standardized to 1280x853 WebP, replacing the dark Kody Cheyne Unsplash skyline.","modificationNotice":"Resized, cropped to 1280x853 and converted to WebP. Adaptation released under CC BY-SA 4.0.","reuseReason":"Same reviewed Tropicana Field postseason game photograph anchors both the October 19 trending week (led by the Rays AL pennant) and the Gulf Coast World Series Week guide. trending-in-florida-this-week-oct-19-2026, gulf-coast-world-series-week-2026"}),
  "florida-lovebug-season": Object.freeze({"src":"/guides/verified/florida-lovebug-season.webp","source":"https://commons.wikimedia.org/wiki/File:Lovebugs_-_Plecia_nearctica_on_Camphorweed_-_Pluchea_odorata,_Myakka_River_State_Park,_Sarasota,_Florida.jpg","credit":"Judy Gallagher","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","alt":"A pair of Florida lovebugs on camphorweed at Myakka River State Park in Sarasota","caption":"Lovebugs, Plecia nearctica, on camphorweed at Myakka River State Park in Sarasota. Photo by Judy Gallagher, CC BY 2.0. The photograph dates to May 2013.","position":"50% 48%","width":1600,"height":1067,"bytes":179868,"sourceWidth":5184,"sourceHeight":3456,"sourceBytes":7635905,"subject":"lovebugs","depictedLocation":"Myakka River State Park","kind":"documentary","reviewedAt":"2026-09-13","reviewNotes":"Commons file identifies Plecia nearctica on camphorweed at Myakka River State Park, Sarasota, Florida, and credits Judy Gallagher under CC BY 2.0. Original DateTimeOriginal is 2013-05-04; this is not a September 2026 swarm photograph. Downloaded original 5184x3456 and optimized to 1600x1067 WebP. Accepted: a clearly visible pair of lovebugs on a flower, natural color, no watermark or added text.","cardCaption":"Lovebugs, Plecia nearctica, on camphorweed at Myakka River State Park in Sarasota. Photo by Judy Gallagher, CC BY 2.0.","modificationNotice":"Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license."}),
  "red-bull-dance-your-style-tampa-2026": Object.freeze({"src":"/guides/picks/red-bull-dance-your-style-tampa-2026/hero-tampa-convention-center.webp","alt":"The Tampa Convention Center's low white building on the downtown waterfront, seen across the water with a hotel tower behind it","caption":"The Tampa Convention Center on the downtown Tampa waterfront, host venue for Saturday's National Final. No dancer or competitor is pictured.","cardCaption":"The Tampa Convention Center on the downtown Tampa waterfront. No dancer is pictured.","credit":"Zeng8r","source":"https://commons.wikimedia.org/wiki/File:Tampa_Convention_Center.JPG","license":"CC BY 3.0","licenseUrl":"https://creativecommons.org/licenses/by/3.0/","position":"50% 40%","width":640,"height":480,"bytes":35070,"subject":"venue","depictedLocation":"Tampa","kind":"documentary","reviewedAt":"2026-09-23","reviewNotes":"File title states this is the Tampa Convention Center; the low white building with docked boats in front and the Tampa Marriott Waterside tower behind it matches the venue's well-known waterfront profile. Not geotagged; identified by the file title and architecture. Replaces the guide's previous illustrative street-dance stock photo, which was not taken at this event or in Tampa.","modificationNotice":"Resized, cropped for display and converted to WebP."}),
  "pintos-farm-miami-2026": Object.freeze({"src":"/guides/pintos-farm-miami-2026/hero-family-paddle-boat-lake.webp","alt":"A family riding a blue paddle boat on the lake at Pinto's Farm","caption":"The boat ride: a family on the lake at Pinto's Farm.","cardCaption":"The boat ride: a family on the lake at Pinto's Farm.","credit":"Pinto's Farm","source":"https://pintofarm.com","license":"Used with permission of Pinto's Farm (owner-confirmed 2026-09-22); credit required","licenseUrl":"https://pintofarm.com","position":"50% 50%","width":1048,"height":954,"bytes":103496,"subject":"family-fall","depictedLocation":"Miami","kind":"documentary","reviewNotes":"Photograph supplied directly by Pinto's Farm from pintofarm.com. The owner confirmed 2026-09-22 that Pinto's Farm approved Wayfind's use of its own photographs, with credit to Pinto's Farm as the only condition. Visually checked: a family clearly visible riding a blue paddle boat on the farm's lake, natural daylight, no watermark or added text. Resized from the supplied 1048x954 original and converted to WebP; not upscaled.","reviewedAt":"2026-09-22","modificationNotice":"Converted to WebP; display may crop the photograph."}),
  "sarasota-restaurants": Object.freeze({"src":"/guides/verified/food-st-armands-meal.webp","alt":"Plated dinner with vegetables and cocktails on a restaurant table","caption":"Illustrative photo. Restaurant dining sets the context; no Sarasota restaurant named in this guide is pictured.","credit":"Keith Tanner","source":"https://unsplash.com/photos/a-table-with-plates-of-food-and-drinks-on-it-GcUaWXO4cO4","license":"Unsplash License","licenseUrl":"https://unsplash.com/license","position":"50% 53%","width":1067,"height":1600,"subject":"dining","depictedLocation":"Unknown","kind":"illustrative","reviewedAt":"2026-09-10","reviewNotes":"Previously reviewed dining photograph reused for a city restaurant guide; it does not identify any listed venue.","cardCaption":"Illustrative photo. No Sarasota restaurant named in this guide is pictured.","reuseReason":"Reviewed dining subject is relevant to multiple restaurant guides; reuse is explicit rather than implying a venue identity."}),
  "tampa-restaurants": Object.freeze({"src":"/guides/verified/columbia-restaurant-tilework-hero.webp","alt":"The ornate white arches and hand painted Spanish tilework facade of the historic Columbia Restaurant in Tampa's Ybor City under a clear blue sky","caption":"The Columbia Restaurant in Ybor City, Tampa's oldest restaurant and one of the ten places in this guide. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","cardCaption":"The Columbia Restaurant in Tampa's Ybor City, one of the ten restaurants in this guide.","credit":"LittleT889","source":"https://commons.wikimedia.org/wiki/File:Columbia,_Ybor_City.jpg","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0/","position":"50% 48%","width":1280,"height":853,"bytes":200668,"subject":"restaurant","depictedLocation":"Tampa","kind":"documentary","reviewedAt":"2026-10-25","reviewNotes":"Verified Wikimedia Commons photograph by LittleT889 (CC BY 4.0) of the historic Columbia Restaurant facade in Ybor City, one of this guide's picks. Visually inspected and standardized to 1280x853 WebP, replacing the overcast grey riverfront skyline.","modificationNotice":"Resized, cropped to 1280x853 and converted to WebP. Adaptation retains the source license."}),
  "st-pete-restaurants": Object.freeze({"src":"/guides/verified/food-gulf-coast-brunch-and-date-night.webp","alt":"Pancakes, scrambled eggs, bacon and berries arranged on a rustic table","caption":"Illustrative photo. A Gulf Coast dining scene; no St. Petersburg restaurant named in this guide is pictured.","credit":"Gabriel Gurrola","source":"https://unsplash.com/photos/baked-pancake-and-egg-scramble-on-plate-UrXH-rUUDu4","license":"Unsplash License","licenseUrl":"https://unsplash.com/license","position":"57% 52%","width":1600,"height":1068,"bytes":263882,"subject":"dining","depictedLocation":"Unknown","kind":"illustrative","reviewedAt":"2026-09-10","reviewNotes":"Previously reviewed dining photograph reused for St. Petersburg restaurant context; no listed venue identity is claimed.","cardCaption":"Illustrative photo. No St. Petersburg restaurant named in this guide is pictured.","reuseReason":"Reviewed dining subject is relevant to multiple Gulf Coast food guides; reuse is explicit."}),
  "orlando-restaurants": Object.freeze({"src":"/guides/unsplash/orlando-skyline-mick-haupt.webp","alt":"Downtown Orlando lights reflected across Lake Eola at night","caption":"Downtown Orlando and Lake Eola at night.","credit":"Mick Haupt","source":"https://unsplash.com/photos/a-view-of-a-city-at-night-from-across-a-lake-Ci8vCyxLXsQ","license":"Unsplash License","licenseUrl":"https://unsplash.com/license","position":"50% 50%","width":1600,"height":1067,"subject":"city","depictedLocation":"Orlando","kind":"documentary","reviewedAt":"2026-09-10","reviewNotes":"Existing reviewed Orlando city photograph reused as broad city context; no listed restaurant is pictured.","cardCaption":"Downtown Orlando and Lake Eola at night.","reuseReason":"Same reviewed Orlando city setting supports multiple Orlando guides and avoids borrowing a restaurant identity."}),
  "miami-restaurants": Object.freeze({"src":"/guides/picks/miami-restaurants/versailles-hero-calle-ocho.webp","alt":"Versailles Restaurant's tall pylon sign reading Versailles Cuban Cuisine, The World's Most Famous Cuban Restaurant, standing in front of royal palms on Calle Ocho in Little Havana, Miami","caption":"Versailles Restaurant on Calle Ocho in Little Havana, one of this guide's ten picks.","cardCaption":"Versailles Restaurant on Calle Ocho in Little Havana.","credit":"Sharon Hahn Darlin","source":"https://commons.wikimedia.org/wiki/File:Little_Havana,_Miami,_Florida_-_Versailles_Restaurant_June_2021.jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","position":"30% 50%","width":1400,"height":938,"bytes":176910,"subject":"dining","depictedLocation":"Miami","kind":"documentary","reviewedAt":"2026-09-23","reviewNotes":"Replaces the reused Disney Springs chef-plating photo, which was the wrong city and illustrative rather than documentary. This is a real, recent (June 2021) photograph of Versailles Restaurant's own pylon sign and Calle Ocho storefront in Little Havana, one of this guide's own ten picks, so it matches brief.subjects ('dining' is already listed for miami-restaurants) and brief.locations ('Miami'). Live Commons page checked: licensed Creative Commons Attribution 2.0 Generic, confirmed by FlickreviewR 2 as cc-by-2.0, author Sharon Hahn Darlin. Confirmed this source URL is not listed in pass3-hero-sources.json.","modificationNotice":"Resized, cropped for display and converted to WebP."}),
  "florida-winter-beaches-2026": Object.freeze({"src": "/guides/verified/nature-florida-winter-beaches-2026.webp", "alt": "Aerial view of Bahia Honda Key in the Florida Keys, with the old railroad bridge, the beach and turquoise water", "caption": "Bahia Honda Key from the air, home of Bahia Honda State Park, one of the seven beaches in this guide.", "cardCaption": "Bahia Honda Key, one of the seven beaches in this guide.", "credit": "Schwerdf", "source": "https://commons.wikimedia.org/wiki/File:Aerial_view_of_Bahia_Honda_Key_2025-05-17.jpg", "license": "CC BY 4.0", "licenseUrl": "https://creativecommons.org/licenses/by/4.0/", "position": "50% 50%", "width": 1600, "height": 800, "bytes": 209664, "subject": "beach", "depictedLocation": "Bahia Honda", "kind": "documentary", "reviewedAt": "2026-10-08", "reviewNotes": "Commons file page identifies Bahia Honda Key and its state park; CC BY 4.0 by Schwerdf. Viewed directly: real aerial of the key, bridge and beach, natural color, no watermark or text.", "modificationNotice": "Resized and converted to WebP. The adaptation is released under the same licence."}),
  "florida-theme-park-christmas-2026": Object.freeze({"src":"/guides/verified/cinderella-castle-christmas-lights-hero.webp","alt":"Cinderella Castle at Magic Kingdom illuminated in shimmering icy white and blue holiday Dream Lights at night","caption":"Cinderella Castle illuminated in holiday lights at Magic Kingdom, one of the theme parks in this guide. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","cardCaption":"Cinderella Castle in holiday lights at Magic Kingdom.","credit":"Figment3009","source":"https://commons.wikimedia.org/wiki/File:Cinderella_Castle,_Christmas_2013.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","position":"50% 50%","width":1280,"height":853,"bytes":125752,"subject":"theme-park","depictedLocation":"Orlando","kind":"documentary","reviewedAt":"2026-10-25","reviewNotes":"Verified Wikimedia Commons photograph by Figment3009 (CC BY-SA 3.0) showing Cinderella Castle illuminated for Christmas at Magic Kingdom. Visually inspected and standardized to 1280x853 WebP, replacing the daytime EPCOT Skyliner photo that had zero holiday decor.","modificationNotice":"Resized, cropped to 1280x853 and converted to WebP. Adaptation released under CC BY-SA 3.0."}),
  "florida-holiday-nights-out-2026": Object.freeze({"src":"/guides/verified/selby-gardens-holiday-lights-hero.webp","alt":"Tropical palms and pathways illuminated in vivid magenta, gold, emerald, and blue holiday lights at night at Marie Selby Botanical Gardens in Sarasota","caption":"Holiday lights at Marie Selby Botanical Gardens in Sarasota, home of Lights in Bloom and one of the stops in this guide. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","cardCaption":"Holiday lights at Marie Selby Botanical Gardens in Sarasota.","credit":"knight725","source":"https://www.flickr.com/photos/21525852@N03/8319437879","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","position":"50% 50%","width":1280,"height":853,"bytes":200912,"subject":"garden","depictedLocation":"Sarasota","kind":"documentary","reviewedAt":"2026-10-25","reviewNotes":"Verified Flickr photograph by knight725 (CC BY 2.0) showing the holiday light displays at Marie Selby Botanical Gardens in Sarasota. Visually inspected and standardized to 1280x853 WebP, replacing the daytime wooden trellis entrance photo that had zero holiday lights.","modificationNotice":"Resized, cropped to 1280x853 and converted to WebP. Adaptation retains the source license."}),
  "florida-manatee-season-2026": Object.freeze({"src": "/guides/verified/nature-florida-manatee-season-2026.webp", "alt": "Clear blue green water at Three Sisters Springs in Crystal River, with a kayaker and trees along the bank", "caption": "Three Sisters Springs in Crystal River, the first stop in this guide. No manatee is pictured, and no sighting is ever guaranteed.", "cardCaption": "Three Sisters Springs in Crystal River. No manatee is pictured.", "credit": "CityofCrystalRiver", "source": "https://commons.wikimedia.org/wiki/File:Three_Sister_Springs.jpg", "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/", "position": "50% 50%", "width": 1600, "height": 1067, "bytes": 445380, "subject": "spring", "depictedLocation": "Crystal River", "kind": "documentary", "reviewedAt": "2026-10-08", "reviewNotes": "Commons file page, uploaded by the City of Crystal River, is titled Three Sisters Springs in Crystal River; CC BY-SA 4.0. Viewed directly: real spring and run with a kayaker, no watermark or text. Caption states no manatee is pictured.", "modificationNotice": "Resized and converted to WebP. The adaptation is released under the same licence."}),
  "florida-christmas-boat-parades-2026": Object.freeze({"src":"/guides/verified/johns-pass-boat-parade-lights-hero.webp","alt":"A pirate ship and boats outlined in red, white, and blue Christmas lights reflecting on dark water during the John's Pass Lighted Boat Parade in Madeira Beach","caption":"Holiday boats illuminated at night during the John's Pass Lighted Boat Parade in Madeira Beach. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.","cardCaption":"Holiday boats at the John's Pass Lighted Boat Parade in Madeira Beach.","credit":"Richard Mc Neil","source":"https://commons.wikimedia.org/wiki/File:Boats_Parade_in_John%27s_Pass,_Madeira_Beach,_Florida_-_panoramio.jpg","license":"CC BY 3.0","licenseUrl":"https://creativecommons.org/licenses/by/3.0/","position":"50% 50%","width":1280,"height":853,"bytes":181372,"subject":"boat-parade","depictedLocation":"John's Pass","kind":"documentary","reviewedAt":"2026-10-25","reviewNotes":"Verified Wikimedia Commons photograph by Richard Mc Neil (CC BY 3.0) showing decorated holiday boats at the John's Pass Lighted Boat Parade in Madeira Beach. Visually inspected and standardized to 1280x853 WebP, replacing the daytime Fort Lauderdale drawbridge photo with zero holiday boats.","modificationNotice":"Resized, cropped to 1280x853 and converted to WebP. Adaptation retains the source license."}),
  "florida-thanksgiving-weekend-2026": Object.freeze({"src": "/guides/picks/fall-events-orlando-2026/loch-haven-park-science-center-sign.webp", "alt": "The Orlando Science Center building and the Orlando Loch Haven Park sign", "caption": "Loch Haven Park, the 2026 FusionFest venue in Orlando. The festival is not pictured.", "cardCaption": "Loch Haven Park in Orlando, the venue for FusionFest. The festival is not pictured.", "credit": "Ebyabe", "source": "https://commons.wikimedia.org/wiki/File:Orlando_FL_Science_Center02.jpg", "license": "CC BY-SA 3.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/", "position": "50% 42%", "width": 1400, "height": 1050, "bytes": 187410, "subject": "venue", "depictedLocation": "Orlando", "kind": "documentary", "reviewedAt": "2026-11-23", "reviewNotes": "Reused the existing licensed Loch Haven Park venue photograph already assigned to FusionFest in the Orlando fall guide. Viewed the local image on November 23: the Orlando Science Center lettering and Orlando Loch Haven Park sign are visible. This shows the venue for the November 28–29, 2026 festival, not the festival itself. Credit, source, license and modification notice are copied unchanged from the existing source-verified photograph; no new media or rights request.", "modificationNotice": "Resized, cropped for display and converted to WebP. The adaptation is released under the same licence."}),
  "florida-christmas-markets-and-towns-2026": Object.freeze({"src": "/guides/verified/florida-christmas-markets-and-towns-2026-hero.webp", "alt": "A lakefront building in downtown Mount Dora wrapped in blue Christmas lights, with a lit carousel, a Christmas tree, Santa's sleigh and reindeer figures glowing at night", "caption": "Christmas lights at the Mount Dora Boating Center on the lake in downtown Mount Dora, the town whose Christmas Walk opens this guide. Resized, cropped to 1280x853 and converted to WebP.", "cardCaption": "Christmas lights in downtown Mount Dora", "credit": "jared422_80", "source": "https://www.flickr.com/photos/93283041@N00/8311291081", "license": "CC BY 2.0", "licenseUrl": "https://creativecommons.org/licenses/by/2.0/", "position": "50% 50%", "width": 1280, "height": 853, "bytes": 195996, "subject": "town", "depictedLocation": "Mount Dora", "kind": "documentary", "reviewedAt": "2026-11-09", "reviewNotes": "Image intent pass 2026-11-09: replaced a daytime Centre Street storefront that showed no Christmas. Viewed the full image: Flickr photo Mount Dora - Boating Center - Christmas Lights (2) by jared422_80, a downtown Mount Dora lakefront building covered in Christmas lights at night. Live Flickr page licence checked: CC BY 2.0.", "modificationNotice": "Resized, cropped to 1280x853 and converted to WebP."}),
  "florida-nutcracker-and-holiday-shows-2026": Object.freeze({"src": "/guides/verified/florida-nutcracker-and-holiday-shows-2026-hero.webp", "alt": "The angular gray stone and glass exterior of the Adrienne Arsht Center for the Performing Arts in Miami under a blue sky with palm trees in front and a high rise behind", "caption": "The Adrienne Arsht Center in Miami, home of the Ziff Ballet Opera House where Miami City Ballet dances The Nutcracker, as featured in this guide. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.", "cardCaption": "The Adrienne Arsht Center in Miami", "credit": "D. Benjamin Miller", "source": "https://commons.wikimedia.org/wiki/File:Adrienne_Arsht_Center,_March_31,_2023.jpg", "license": "CC0 1.0 Universal", "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/", "position": "50% 50%", "width": 1280, "height": 853, "bytes": 151746, "subject": "theater", "depictedLocation": "Miami", "kind": "documentary", "reviewedAt": "2026-11-03", "reviewNotes": "Viewed the image: the building sign reads Adrienne Arsht Center, sharp daytime photo, no people. License CC0 read from the Commons API extmetadata. The guide's Miami City Ballet pick is staged at this venue.", "modificationNotice": "Resized, cropped to 1280x853 and converted to WebP. Adaptation retains the source license."}),
  "florida-snow-and-ice-2026": Object.freeze({"src": "/guides/verified/florida-snow-and-ice-2026-hero.webp", "alt": "Two giant red Christmas ornaments and strings of lights around a fenced outdoor ice skating rink in Kleman Plaza in Tallahassee, Florida, with a residential tower and bare trees behind", "caption": "A temporary outdoor ice skating rink decorated with giant ornaments in Kleman Plaza in Tallahassee, a Florida example of the winter ice attractions covered in this guide. This is a documentary photo of a Tallahassee rink, not one of the guide's listed attractions. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.", "cardCaption": "An outdoor ice rink in Tallahassee, Florida", "credit": "Michael Rivera", "source": "https://commons.wikimedia.org/wiki/File:Ice_skating_rink_and_Christmas_decorations_in_Kleman_Plaza_Jan_2015.JPG", "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/", "position": "50% 50%", "width": 1280, "height": 853, "bytes": 326828, "subject": "ice", "depictedLocation": "Tallahassee", "kind": "documentary", "reviewedAt": "2026-11-03", "reviewNotes": "Viewed the image: sharp daytime view of a rink with giant ornaments, only small distant people. File title names Kleman Plaza. License CC BY-SA 4.0 and author Michael Rivera from the Openverse record for the Commons file. Weaker fit than the others: it is not one of the guide's picks and the ice surface is only partly visible. Better candidates (ICE at Gaylord Palms, Snowcat Ridge, CityPlace) had no licensed photos found.", "modificationNotice": "Resized, cropped to 1280x853 and converted to WebP. Adaptation retains the source license."}),
  "florida-santa-and-christmas-trains-2026": Object.freeze({"src": "/guides/verified/florida-santa-and-christmas-trains-2026-hero.webp", "alt": "The covered Parrish station platform with a green and white roof and green benches, and vintage passenger rail cars parked on the track behind it at the Florida Railroad Museum in Parrish, Florida", "caption": "The Parrish station platform at the Florida Railroad Museum, the departure point of the North Pole Express train featured in this guide. This is a documentary daytime photo of the real station, not of the holiday event itself. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.", "cardCaption": "The Parrish station at the Florida Railroad Museum", "credit": "Ebyabe", "source": "https://commons.wikimedia.org/wiki/File:Parrish_FL_Florida_Railroad_Museum02.jpg", "license": "CC BY-SA 3.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/", "position": "50% 50%", "width": 1280, "height": 853, "bytes": 254670, "subject": "train", "depictedLocation": "Parrish", "kind": "documentary", "reviewedAt": "2026-11-03", "reviewNotes": "Viewed the image: station sign reads PARRISH with museum passenger cars behind, sharp, no people. Commons API metadata lists CC BY-SA 3.0, author Ebyabe, taken 2010-10-22, described as the Parrish Florida railroad museum.", "modificationNotice": "Resized, cropped to 1280x853 and converted to WebP. Adaptation retains the source license."}),
  "free-christmas-lights-florida-2026": Object.freeze({"src": "/guides/verified/free-christmas-lights-florida-2026-hero.webp", "alt": "Strings of white lights draped over the branches of large oak trees above a path at night, with a lit red and white striped gazebo in the distance, during the Nights of Lights in St. Augustine, Florida", "caption": "Oak trees wrapped in white lights at night during St. Augustine Nights of Lights, a free holiday display featured in this guide. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.", "cardCaption": "Nights of Lights in St. Augustine", "credit": "Corvair Owner", "source": "https://www.flickr.com/photos/59398780@N00/23393632781", "license": "CC BY-SA 2.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0/", "position": "50% 50%", "width": 1280, "height": 853, "bytes": 124952, "subject": "lights", "depictedLocation": "St. Augustine", "kind": "documentary", "reviewedAt": "2026-11-03", "reviewNotes": "Viewed the image: tree canopy lit with string lights over a downtown plaza path at night. The Flickr album title reads 2015 St. Augustine Nights of Lights. License CC BY-SA 2.0 read from the Openverse record for the Flickr photo. Source file is 1023 px wide, so it was upscaled slightly to 1280. One distant pedestrian is not the subject.", "modificationNotice": "Resized, cropped to 1280x853 and converted to WebP. Adaptation retains the source license."}),
  "florida-hanukkah-2026": Object.freeze({"src": "/guides/verified/florida-hanukkah-2026-hero.webp", "alt": "A lit menorah with white bulbs beside palm trees and the Pier 60 entrance sign at night on Clearwater Beach, Florida, with a few visitors walking in the background", "caption": "A public menorah lit on the eighth night of Chanukah at Pier 60 on Clearwater Beach, a Florida menorah display of the kind featured in this guide. This is a documentary photo from Clearwater Beach, not one of the guide's listed events. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.", "cardCaption": "A public menorah at Pier 60, Clearwater Beach", "credit": "Chabad.org", "source": "https://www.flickr.com/photos/142668406@N06/51728327962", "license": "CC BY 2.0", "licenseUrl": "https://creativecommons.org/licenses/by/2.0/", "position": "50% 50%", "width": 1280, "height": 853, "bytes": 135706, "subject": "menorah", "depictedLocation": "Clearwater", "kind": "documentary", "reviewedAt": "2026-11-03", "reviewNotes": "Viewed the image: sharp night photo of a lit menorah next to the Pier 60 sign, small distant visitors only. Flickr title reads Clearwater Beach on 8th night of Chanukah. License CC BY 2.0 from the Openverse record. Source is 1024 px wide so it was upscaled slightly to 1280. Not one of the guide's five picks, so the caption says so.", "modificationNotice": "Resized, cropped to 1280x853 and converted to WebP. Adaptation retains the source license."}),
  "plant-city-christmas-2026": Object.freeze({"src":"/guides/picks/plant-city-christmas-2026/hero-downtown-collins-reynolds.webp","alt":"The intersection of Collins Street and Reynolds Street in historic downtown Plant City, with both street signs visible on the Heritage Law Group corner building","caption":"Historic downtown Plant City at Collins Street and Reynolds Street, on the Christmas parade route. This is a daytime street scene, not the parade or holiday lights.","cardCaption":"Historic downtown Plant City at Collins Street and Reynolds Street. The parade is not pictured.","credit":"Ebyabe","source":"https://commons.wikimedia.org/wiki/File:Plant_City_FL_Downtown_Comm_Dist01.JPG","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","position":"50% 45%","width":1280,"height":853,"bytes":80390,"subject":"streetscape","depictedLocation":"Plant City","kind":"documentary","reviewedAt":"2026-11-23","reviewNotes":"Replaces a reused Marie Selby Botanical Gardens holiday lights photograph that was captioned as not Plant City. Commons file Plant_City_FL_Downtown_Comm_Dist01.JPG is titled as downtown Plant City, credited to Ebyabe under CC BY-SA 3.0, dated 26 February 2011, native 3264 x 2448. Direct inspection of the original shows readable Collins Street and Reynolds Street signs on the Heritage Law Group corner. The 2026 Plant City Christmas Parade route uses Collins Street and Reynolds Street; the parade itself is not pictured. One adult pedestrian is at the far right edge and is not the subject. No recognizable children. No overlays or watermarks.","modificationNotice":"Resized, cropped to 1280 by 853 and converted to WebP. The adaptation is released under the same licence."}),
  "sarasota-this-week-nov-23-2026": Object.freeze({"reuseReason":"Same reviewed Siesta Key Beach photograph. The drum circle guide shows the Sunday beach. The November 23 page uses it as Sarasota context and does not claim it shows the pub crawl or the shopping days. siesta-key-drum-circle, sarasota-this-week-nov-23-2026","src":"/guides/picks/siesta-key-drum-circle/siesta-key-beach-sunset.webp","alt":"The vast white quartz sand of Siesta Key Beach at sunset, with small distant figures and shorebirds scattered across the sand and condo buildings on the horizon","caption":"Siesta Key Beach at sunset. This photograph is context for Siesta Key. It does not show the Turkey Trot pub crawl or the downtown shopping days. Resized, cropped for display and converted to WebP. The adaptation is released under the same licence.","cardCaption":"Siesta Key Beach at sunset. The pub crawl and the shopping days are not pictured.","credit":"Fred Hsu","source":"https://commons.wikimedia.org/wiki/File:2017_Sarasota_Enormity_of_Siesta_Beach_on_Siesta_Key_at_Sunset_03_FRD_9744.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","position":"50% 38%","width":1400,"height":1050,"bytes":101294,"subject":"beach","depictedLocation":"Siesta Key","kind":"documentary","reviewedAt":"2026-09-23","reviewNotes":"Same Fred Hsu Commons file already reviewed for the Siesta Key drum circle guide. File title names Siesta Beach on Siesta Key. People are small and distant. Reused here as Sarasota context, not as a photo of the pub crawl or the shopping days.","modificationNotice":"Resized, cropped for display and converted to WebP. The adaptation is released under the same licence."}),
  "tampa-bay-this-week-nov-22-2026": Object.freeze({"src":"/guides/verified/curtis-hixon-fountains-glazer-museum-night-hero.jpg","alt":"Rows of fountain jets lit pink, violet and turquoise at dusk in Curtis Hixon Waterfront Park, with the glowing Glazer Children's Museum sign on the left and a downtown Tampa tower behind","caption":"The lit fountains at Curtis Hixon Waterfront Park beside the Glazer Children's Museum in downtown Tampa, the museum hosting this week's Campsgiving camp. Photographed in March 2017, not during a 2026 event. Resized and cropped to 1280x853 JPEG; display may crop the photograph. Adaptation retains the source license.","cardCaption":"The lit fountains beside the Glazer Children's Museum in downtown Tampa.","credit":"Elisa.rolle","source":"https://commons.wikimedia.org/wiki/File:Glazer_Children%27s_Museum_Tampa,_FL_2.jpg","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","position":"50% 50%","width":1280,"height":853,"bytes":193426,"subject":"venue","depictedLocation":"Tampa","kind":"documentary","reviewedAt":"2026-11-22","reviewNotes":"Verified Wikimedia Commons photograph by Elisa.rolle, CC BY-SA 4.0, taken March 16, 2017, filed under the Glazer Children's Museum. Viewed the full image: the museum's lit sign and the Curtis Hixon fountains at dusk with no people in frame. Exact place for the Campsgiving pick, and Curtis Hixon Park is where the River of Lights cruise departs. Replaces the shared Plant Museum context photo so the three November 22 guides no longer repeat one hero.","modificationNotice":"Resized and cropped to 1280x853 JPEG. Adaptation released under CC BY-SA 4.0."}),
  "river-of-lights-tampa-2026": Object.freeze({"src":"/guides/verified/river-of-lights-hillsborough-river-night-hero.jpg","alt":"The Hillsborough River at dusk in downtown Tampa, with the Kennedy Boulevard bridge lit pink, the Riverwalk railing and the lit skyline reflected in the water","caption":"The Hillsborough River at dusk from the downtown Tampa Riverwalk, the downtown river the River of Lights cruise sails from Curtis Hixon Park. Photographed in July 2018, so this is the river, not the 2026 holiday cruise or its decorations. Resized and cropped to 1280x853 JPEG; display may crop the photograph. Adaptation retains the source license.","cardCaption":"The Hillsborough River and downtown Tampa at dusk, the river the holiday cruise sails.","credit":"Dennis Ludlow (Sharkshock)","source":"https://commons.wikimedia.org/wiki/File:Tampa_night.jpg","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","position":"50% 50%","width":1280,"height":853,"bytes":193741,"subject":"riverfront","depictedLocation":"Tampa","kind":"documentary","reviewedAt":"2026-11-22","reviewNotes":"Verified Wikimedia Commons photograph by Dennis Ludlow (Sharkshock), CC BY-SA 4.0, taken July 11, 2018 and described as looking downtown at the Tampa skyline at night. Viewed the full image: the Hillsborough River, the Riverwalk railing, the Kennedy Boulevard bridge lit pink and the downtown towers. No people are identifiable. Replaces the daytime Plant Museum context photo with a night river view that matches the cruise. Every free night photo of the actual cruise checked was NC ND or All Rights Reserved, so it was not used.","modificationNotice":"Resized and cropped to 1280x853 JPEG. Adaptation released under CC BY-SA 4.0."}),
  "restaurants-open-thanksgiving-tampa-bay-2026": Object.freeze({"src":"/guides/verified/columbia-restaurant-ybor-arcade-hero.jpg","alt":"The hand painted tile murals, twisted white columns and red Columbia Restaurant sign along the arcade of the Columbia Restaurant in Ybor City, Tampa","caption":"The tiled arcade of the Columbia Restaurant in Ybor City, one of the Tampa restaurants on this Thanksgiving list. Photographed in July 2018, not on Thanksgiving. Resized and cropped to 1280x853 JPEG; display may crop the photograph. Adaptation retains the source license.","cardCaption":"The tiled arcade of the Columbia Restaurant in Ybor City.","credit":"SharkshockUSA","source":"https://commons.wikimedia.org/wiki/File:Columbia_restaurant_Tampa.jpg","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","position":"50% 50%","width":1280,"height":853,"bytes":192318,"subject":"restaurant","depictedLocation":"Tampa","kind":"documentary","reviewedAt":"2026-11-22","reviewNotes":"Verified Wikimedia Commons photograph by SharkshockUSA, CC BY-SA 4.0, taken July 10, 2018. Viewed the full image: the Columbia Restaurant sign, tile murals and arcade columns on 7th Avenue in Ybor City. One adult passerby is small at the right edge and is not the subject. The Columbia is a named pick on this guide. No free photograph of a Tampa Thanksgiving table was found, so the restaurant itself is the hero.","modificationNotice":"Resized and cropped to 1280x853 JPEG. Adaptation released under CC BY-SA 4.0.","reuseReason":"Same reviewed Commons photograph of the Columbia Restaurant arcade as the best-cuban-sandwich-tampa hero, cropped differently, because the Columbia is a named pick on this Thanksgiving restaurant list and no other free photo of a listed restaurant exists."}),
  "florida-new-years-eve-2026": Object.freeze({"src": "/guides/verified/florida-new-years-eve-2026-hero.webp", "alt": "Fireworks bursting in the night sky beside the lit blue Main Street Bridge and downtown Jacksonville skyline reflected in the St. Johns River, Florida", "caption": "Fireworks over the St. Johns River with the Main Street Bridge and downtown skyline in Jacksonville, the riverfront setting of the Jacksonville fireworks in this guide. This photo is from a summer fireworks show, not New Year's Eve. Resized and converted to WebP; display may crop the photograph. Adaptation retains the source license.", "cardCaption": "Fireworks over the Jacksonville riverfront", "credit": "Michel Curi", "source": "https://www.flickr.com/photos/119886413@N05/14385601152", "license": "CC BY 2.0", "licenseUrl": "https://creativecommons.org/licenses/by/2.0/", "position": "50% 50%", "width": 1280, "height": 853, "bytes": 102556, "subject": "fireworks", "depictedLocation": "Jacksonville", "kind": "documentary", "reviewedAt": "2026-11-03", "reviewNotes": "Viewed the image: blue Main Street Bridge, downtown towers and fireworks over the river at night, no people. License CC BY 2.0 from the Openverse record for the Flickr photo titled Summer Nights of Fireworks. Source is 1024x576, cropped to 3:2 and upscaled about 1.5x so it is softer than the others. Not New Year's Eve, so the caption says so.", "modificationNotice": "Resized, cropped to 1280x853 and converted to WebP. Adaptation retains the source license."}),
  "seaworld-orlando-christmas-celebration-2026": Object.freeze({
    src: "/guides/picks/florida-theme-park-christmas-2026/seaworld-orlando-sea-of-trees.jpg",
    alt: "Glowing Sea of Trees light displays floating on the lagoon at dusk at SeaWorld Orlando",
    caption: "The Sea of Trees on the lagoon at SeaWorld Orlando's Christmas Celebration.",
    cardCaption: "The Sea of Trees on the lagoon at SeaWorld Orlando.",
    credit: "simon17964",
    source: "https://www.flickr.com/photos/7474760@N03/25026709865",
    license: "CC BY 2.0",
    licenseUrl: "https://creativecommons.org/licenses/by/2.0/",
    position: "50% 50%",
    width: 1280,
    height: 853,
    bytes: 188390,
    subject: "theme-park",
    depictedLocation: "Orlando",
    kind: "documentary",
    reviewedAt: "2026-11-09",
    reviewNotes: "Same Flickr photo already reviewed for the Florida theme park Christmas guide. simon17964, CC BY 2.0, titled Sea of Trees at Sea World. It shows the floating lit trees of this celebration. People are not the subject.",
    modificationNotice: "Resized, cropped for display and converted to JPEG.",
  }),
  "florida-first-day-hikes-2027": Object.freeze({"src":"/guides/picks/florida-first-day-hikes-2027/oscar-scherer-pines.webp","width":1100,"height":733,"alt":"Pine flatwoods and palmettos at Oscar Scherer State Park in Osprey","caption":"Pine flatwoods at Oscar Scherer State Park in Osprey. The First Day Hike itself is not pictured.","cardCaption":"Pine flatwoods at Oscar Scherer State Park in Osprey.","credit":"Ebyabe","source":"https://commons.wikimedia.org/wiki/File:Oscar_Scherer_SP01.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","position":"50% 45%","bytes":196034,"subject":"hiking","depictedLocation":"Osprey","kind":"documentary","reviewedAt":"2026-12-23","reviewNotes":"Commons file Oscar Scherer SP01 by Ebyabe, CC BY-SA 3.0. Viewed the local vault file: pines, palmettos and open flatwoods inside the park. No people in the frame. The First Day Hike is not pictured.","modificationNotice":"Resized and converted to WebP. The adaptation is released under the same licence."}),
  "winter-strawberry-u-pick-florida": Object.freeze({"src":"/guides/picks/winter-strawberry-u-pick-florida/oviedo-strawberry.webp","width":1280,"height":1051,"alt":"Ripe red strawberries on the plant, photographed at Pappy's Patch in Oviedo, Florida","caption":"Strawberries at Pappy's Patch in Oviedo, Florida. None of the farms in this guide is pictured.","cardCaption":"Strawberries at Pappy's Patch in Oviedo. None of the farms in this guide is pictured.","credit":"AgelessVisionsPhoto","source":"https://commons.wikimedia.org/wiki/File:A_big_pappy_strawberry.jpg","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/","position":"50% 45%","bytes":117992,"subject":"strawberry","depictedLocation":"Oviedo","kind":"documentary","reviewedAt":"2026-12-23","reviewNotes":"Commons file A big pappy strawberry by AgelessVisionsPhoto, described as a strawberry from Pappy's Patch in Oviedo, Florida, CC BY-SA 3.0. Viewed the download: ripe strawberries on the plant. Used as a Florida strawberry hero because no freely licensed photograph of Hunsader Farms, Southern Hill Farms or Amber Brooke Farms was available for the cover. The caption says none of the guide farms is pictured.","modificationNotice":"Resized and converted to WebP. The adaptation is released under the same licence."}),
});

export const NEUTRAL_HERO = "/brand/opt/hero-1600.webp";
export const NEUTRAL_GUIDE_HERO = Object.freeze({kind:"unavailable",src:null,reason:"No reviewed image record exists for this guide."});

export function guideHero(slug) {
  const key = typeof slug === "string" ? slug.trim().toLowerCase() : "";
  return GUIDE_HERO_ART[key] || NEUTRAL_GUIDE_HERO;
}
