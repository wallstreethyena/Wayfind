// lib/grandOpeningsData.js: the verified Grand Openings list (owner 2026-12-10).
//
// Researched 2026-12-10 across Manatee, Sarasota and Charlotte, Hillsborough and
// Pasco, Pinellas, Greater Orlando and Southwest Florida. Each entry was read
// from the linked sources; a fact nobody published is null. Only entries the
// research rated medium or high confidence are here: rumours, plan filings
// with no timeline, and "should be open by now" places we could not confirm
// were left out.
//
// Fields (rules in lib/grandOpenings.js, locked by scripts/test-grand-openings.mjs):
//   status       "open" | "coming_soon"
//   openedOn     the opening day. When the sources give only a rough time
//                ("mid November") openedText carries those words for the reader
//                and openedOn is an ordering anchor inside that period only.
//   announced    true when the opening day comes from the business's own
//                advance announcement and no after-the-fact report was read;
//                the story page says so.
//   opensOn      an exact published future day (flips to open on that day).
//   openingTarget / soonUntil   a rough window in words, and its last day.
//   lat / lng    the TOWN centre, for "near you" ordering only. Never a pin.
//   placeId      the place's id in Wayfind's own inventory, matched by name AND
//                coordinates (never by name alone). The card then shows that
//                place's own photo and the story links to its Wayfind page.
//   photo        null until we hold a licensed photo ({ src, alt, credit, creditHref, license }).
//
// TO ADD OR UPDATE: open the official page or a dated local report, change the
// entry, set verifiedOn to the day you read it, and bump GRAND_OPENINGS_VERIFIED.
export const GRAND_OPENINGS_VERIFIED = "2026-12-10";

export const GRAND_OPENINGS_DATA = Object.freeze([
  {
    "slug": "the-breakfast-company-parrish",
    "name": "The Breakfast Company",
    "category": "restaurant",
    "area": "manatee",
    "city": "Parrish",
    "address": "9564 Buffalo Rd (Gateway Commons)",
    "lat": 27.587,
    "lng": -82.425,
    "status": "open",
    "openedOn": "2026-11-21",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": false,
    "ceremony": null,
    "what": "Sit down breakfast and lunch spot with omelets, benedicts, bowls, waffles, pancakes, sandwiches, soups, coffee and bakery items. Open daily from 7 a.m. to 2 p.m.",
    "history": "Family owned local chain started in 2020 by Terri Syros-King and Dimitri Syros, with the first restaurant on 55th Ave E in Bradenton. This Parrish store is the fifth location, with others in Manatee and Sarasota counties. It was first announced in 2025 for a May 2026 opening and opened in late November.",
    "website": "https://thebreakfastcompanyfl.com",
    "sources": [
      {
        "url": "https://www.tampabaybeacons.com/2026/12/01/whats-new-to-eat-in-parrish-breakfast-spot-and-more-celebrate-openings/",
        "title": "What's new to eat in Parrish? Breakfast spot and more celebrate openings"
      },
      {
        "url": "https://order.toasttab.com/online/the-breakfast-company-parrish-9564-buffalo-road",
        "title": "The Breakfast Company Parrish online ordering page"
      },
      {
        "url": "https://whatnow.com/tampa/restaurants/the-breakfast-company-to-open-parrish-location-next-spring/",
        "title": "The Breakfast Company to Open Parrish Location Next Spring"
      }
    ],
    "placeId": "ChIJX8MaUgAjw4gRebBz-eMHMOE",
    "photo": {
      "src": "/place-photos/batch-2026-12-13-w158/ChIJX8MaUgAjw4gRebBz-eMHMOE/gv_3e64191523d56ae0.jpg",
      "alt": "Eggs benedict at The Breakfast Company",
      "credit": "The Breakfast Company",
      "creditHref": "https://www.thebreakfastcompanyfl.com/",
      "license": "venue photo, used to promote the venue, owner directed Dec 4 2026",
      "width": 1280,
      "height": 851
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "texas-roadhouse-parrish",
    "name": "Texas Roadhouse",
    "category": "restaurant",
    "area": "manatee",
    "city": "Parrish",
    "address": "8245 Moccasin Wallow Rd",
    "lat": 27.587,
    "lng": -82.425,
    "status": "open",
    "openedOn": "2026-11-15",
    "openedText": "Mid November 2026",
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": false,
    "ceremony": null,
    "what": "Steakhouse chain with steaks, ribs, chicken, burgers and salads. Open for dinner on weekdays and all day on weekends.",
    "history": "Manatee County's second Texas Roadhouse. The chain is based in Kentucky, and the first Manatee County location opened on Ranch Lake Blvd in Bradenton in 2013.",
    "website": "https://www.texasroadhouse.com",
    "sources": [
      {
        "url": "https://www.tampabaybeacons.com/2026/12/01/whats-new-to-eat-in-parrish-breakfast-spot-and-more-celebrate-openings/",
        "title": "What's new to eat in Parrish? Breakfast spot and more celebrate openings"
      }
    ],
    "placeId": "ChIJiWn7iMgjw4gRvwbc5_iy5TQ",
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/texas-roadhouse-parrish/go_front.jpg",
      "alt": "Texas Roadhouse on Moccasin Wallow Road in Parrish",
      "credit": "Moccasin Wallow Media",
      "creditHref": "https://moccasinwallow.com/2026/11/16/texas-roadhouse-opens-parrish/",
      "license": "photo from a local news report of this Parrish restaurant",
      "width": 600,
      "height": 452
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "chewy-vet-care-parrish",
    "name": "Chewy Vet Care",
    "category": "health",
    "area": "manatee",
    "city": "Parrish",
    "address": "8730 US 301, Unit 103 (Creekside Commons)",
    "lat": 27.587,
    "lng": -82.425,
    "status": "open",
    "openedOn": "2026-10-28",
    "openedText": "Late October 2026",
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": false,
    "ceremony": null,
    "what": "Walk in veterinary clinic offering exams, vaccinations, virtual checkups and spay and neuter services.",
    "history": "This is the first Chewy Vet Care clinic in Manatee County. It is in the Creekside Commons plaza along US 301.",
    "website": null,
    "sources": [
      {
        "url": "https://www.tampabaybeacons.com/2026/12/01/whats-new-to-eat-in-parrish-breakfast-spot-and-more-celebrate-openings/",
        "title": "What's new to eat in Parrish? Breakfast spot and more celebrate openings"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/chewy-vet-care-parrish/go_front.jpg",
      "alt": "Chewy Vet Care at 8730 US 301 in Parrish",
      "credit": "Chewy Vet Care",
      "creditHref": "https://www.chewy.com/vet-care/vet-near-me/fl/parrish/8730-us-301-unit-103",
      "license": "venue photo of this Parrish clinic, from the clinic's own page",
      "width": 976,
      "height": 549
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "whole-foods-heritage-harbour",
    "name": "Whole Foods Market Heritage Harbour",
    "category": "grocery",
    "area": "manatee",
    "city": "Bradenton",
    "address": "7295 SR 64 E (Marketplace at Heritage Harbour)",
    "lat": 27.492,
    "lng": -82.469,
    "status": "open",
    "openedOn": "2026-11-05",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": false,
    "ceremony": "Doors opened at 8 a.m. The company announced free Buddy Brew coffee, a tote bag plus a savings coupon for the first 300 customers, and a food donation to the Good Neighbors food rescue group.",
    "what": "Organic focused grocery store with full service meat, cheese and seafood counters, plus an opening day coffee giveaway.",
    "history": "About 42,000 square foot store with full service meat, cheese and seafood counters, anchoring the Main Street area of the plaza. It is the first Whole Foods in Manatee County and the 40th in Florida.",
    "website": "https://www.wholefoodsmarket.com",
    "sources": [
      {
        "url": "https://www.wholefoodsmarket.com/company-info/newsroom/news-releases/new-whole-foods-market-in-bradenton-florida-to-open-november-5",
        "title": "New Whole Foods Market in Bradenton, Florida to open November 5"
      },
      {
        "url": "https://www.businessobserverfl.com/news/2026/nov/10/openings-east-manatee-plaza/",
        "title": "Coffee, pizza, ice cream and more coming soon to east Manatee plaza"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/whole-foods-heritage-harbour/go_front.jpg",
      "alt": "Inside Whole Foods Market at Heritage Harbour in Bradenton",
      "credit": "Business Observer",
      "creditHref": "https://www.businessobserverfl.com/news/2026/nov/10/openings-east-manatee-plaza/",
      "license": "photo of this Heritage Harbour store, from a local news report",
      "width": 850,
      "height": 567
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "sephora-heritage-harbour",
    "name": "Sephora Heritage Harbour",
    "category": "retail",
    "area": "manatee",
    "city": "Bradenton",
    "address": "Marketplace at Heritage Harbour, SR 64 E",
    "lat": 27.492,
    "lng": -82.469,
    "status": "open",
    "openedOn": "2026-11-06",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": false,
    "ceremony": null,
    "what": "Beauty retailer anchoring the Main Street area of the Heritage Harbour plaza.",
    "history": "Opened the day after Whole Foods as part of a wave of November openings at the plaza. The plaza's first anchor, Costco, opened in 2019.",
    "website": "https://www.sephora.com",
    "sources": [
      {
        "url": "https://www.businessobserverfl.com/news/2026/nov/10/openings-east-manatee-plaza/",
        "title": "Coffee, pizza, ice cream and more coming soon to east Manatee plaza"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/sephora-heritage-harbour/go_front.jpg",
      "alt": "Sephora at 7237 State Road 64 East in Bradenton",
      "credit": "Business Observer",
      "creditHref": "https://www.businessobserverfl.com/news/2026/nov/10/openings-east-manatee-plaza/",
      "license": "photo of this Heritage Harbour store, from a local news report",
      "width": 850,
      "height": 567
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "publix-at-seaflower-village-center",
    "name": "Publix at SeaFlower Village Center",
    "category": "grocery",
    "area": "manatee",
    "city": "Bradenton",
    "address": "7535 Cortez Rd W",
    "lat": 27.499,
    "lng": -82.575,
    "status": "open",
    "openedOn": "2026-10-22",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": false,
    "ceremony": null,
    "what": "A 50,325 square foot Publix with deli, bakery, meat, seafood, sushi, a pharmacy with drive thru and an attached Publix Liquors. Delivery runs through Instacart.",
    "history": "Publix was the first tenant announced for SeaFlower Village Center back in September 2024. SeaFlower is a master planned community on about 1,175 acres of former flower farm in west Bradenton. It is Publix's second Bradenton store opened in 2026.",
    "website": "https://www.publix.com/locations/2099-seaflower-village-center",
    "sources": [
      {
        "url": "https://theshelbyreport.com/2026/10/23/publix-opens-its-second-bradenton-store-of-2026/",
        "title": "Publix opens its second Bradenton store of 2026"
      },
      {
        "url": "https://www.businessobserverfl.com/news/2026/oct/23/publix-opens-seaflower-bradenton/",
        "title": "Publix opens at SeaFlower Village Center in southwest Bradenton"
      }
    ],
    "placeId": "ChIJtygUQAAXw4gRz9DOTe3iF5o",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "manatee-er-harrison-ranch",
    "name": "Manatee ER at Harrison Ranch",
    "category": "health",
    "area": "manatee",
    "city": "Parrish",
    "address": "10820 US 301 N",
    "lat": 27.587,
    "lng": -82.425,
    "status": "open",
    "openedOn": "2026-10-06",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": false,
    "ceremony": "Ribbon cutting held the week of Sept. 26, 2026 outside the new ER with hospital leaders, community partners and local officials, ahead of the Oct. 6 opening.",
    "what": "Freestanding emergency room open around the clock for north Manatee County, with imaging and a lab.",
    "history": "A 24 hour freestanding emergency room of about 10,900 square feet with six exam rooms, a lab, X ray, CT and ultrasound. It is the third freestanding ER Manatee Memorial has opened, after Palma Sola and Bayshore Gardens, and about 10 miles from the main hospital.",
    "website": "https://manateememorial.com",
    "sources": [
      {
        "url": "https://www.mysuncoast.com/2026/09/26/manatee-er-harrison-ranch-celebrates-ribbon-cutting-ahead-october-6-opening/",
        "title": "Manatee ER at Harrison Ranch celebrates ribbon cutting ahead of October 6 opening"
      },
      {
        "url": "https://www.businessobserverfl.com/news/2026/oct/06/manatee-memorial-er-parrish/",
        "title": "Manatee Memorial opens freestanding ER in Parrish"
      }
    ],
    "placeId": "ChIJu1X_ZxIlw4gRrQuDpPNCebE",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "starbucks-parrish",
    "name": "Starbucks Parrish",
    "category": "cafe",
    "area": "manatee",
    "city": "Parrish",
    "address": "8962 US 301 N",
    "lat": 27.587,
    "lng": -82.425,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "By spring 2027",
    "soonUntil": "2027-06-20",
    "announced": false,
    "ceremony": null,
    "what": "Parrish's first Starbucks, under construction in the Creekside Commons plaza on US 301.",
    "history": "The plaza's developer expects it to open by spring 2027. Creekside Commons is the same plaza where Chewy Vet Care opened in late October.",
    "website": null,
    "sources": [
      {
        "url": "https://www.tampabaybeacons.com/2026/12/01/whats-new-to-eat-in-parrish-breakfast-spot-and-more-celebrate-openings/",
        "title": "What's new to eat in Parrish? Breakfast spot and more celebrate openings"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/starbucks-parrish/go_brand.jpg",
      "alt": "A Starbucks drink and bar, a brand photo not this cafe",
      "credit": "Starbucks",
      "creditHref": "https://about.starbucks.com/multimedia/",
      "license": "Official brand photo, not this location",
      "brand": true,
      "width": 1280,
      "height": 854
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "burger-monger-palmetto",
    "name": "Burger Monger Palmetto",
    "category": "restaurant",
    "area": "manatee",
    "city": "Palmetto",
    "address": "600 US 41 (Palmetto Marriott Resort and Spa)",
    "lat": 27.521,
    "lng": -82.572,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Late 2026 or early 2027",
    "soonUntil": "2027-03-31",
    "announced": false,
    "ceremony": null,
    "what": "Burger restaurant signed as a tenant in the new retail building at the Palmetto Marriott.",
    "history": "Part of a first phase being built by Parrish based Fin Construction Group. The Marriott is the landlord and LQ Commercial handles leasing.",
    "website": null,
    "sources": [
      {
        "url": "https://www.businessobserverfl.com/news/2026/apr/28/retail-tenants-marriott-palmetto/",
        "title": "Restaurant, coffee shop coming to retail space at Palmetto Marriott"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/burger-monger-palmetto/go_brand.jpg",
      "alt": "A Burger Monger sandwich, a brand photo not this shop",
      "credit": "Burger Monger",
      "creditHref": "https://burgermonger.com/",
      "license": "Official brand photo, not this location",
      "brand": true,
      "width": 1280,
      "height": 732
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "foxtail-coffee-palmetto",
    "name": "Foxtail Coffee Palmetto",
    "category": "cafe",
    "area": "manatee",
    "city": "Palmetto",
    "address": "600 US 41 (Palmetto Marriott Resort and Spa)",
    "lat": 27.521,
    "lng": -82.572,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Late 2026 or early 2027",
    "soonUntil": "2027-03-31",
    "announced": false,
    "ceremony": null,
    "what": "Coffee shop signed as a tenant in the new retail building at the Palmetto Marriott. Other signed tenants are Noire Nail Bar and White Diamond Shipping.",
    "history": "Part of the same first phase retail build at the Palmetto Marriott as Burger Monger.",
    "website": null,
    "sources": [
      {
        "url": "https://www.businessobserverfl.com/news/2026/apr/28/retail-tenants-marriott-palmetto/",
        "title": "Restaurant, coffee shop coming to retail space at Palmetto Marriott"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/foxtail-coffee-palmetto/go_brand.jpg",
      "alt": "A Foxtail latte, a brand photo not this shop",
      "credit": "Foxtail Coffee",
      "creditHref": "https://www.foxtailcoffee.com/",
      "license": "Official brand photo, not this location",
      "brand": true,
      "width": 960,
      "height": 1280
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "cold-stone-heritage-harbour",
    "name": "Cold Stone Creamery Heritage Harbour",
    "category": "restaurant",
    "area": "manatee",
    "city": "Bradenton",
    "address": "Marketplace at Heritage Harbour, SR 64 E",
    "lat": 27.492,
    "lng": -82.469,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Late December 2026",
    "soonUntil": "2027-01-15",
    "announced": false,
    "ceremony": null,
    "what": "Cold Stone Creamery ice cream shop joining the new Main Street shops at the Marketplace at Heritage Harbour.",
    "history": "Part of a wave of new tenants at the Heritage Harbour plaza near I-75 and SR 64, which also added Whole Foods and Sephora in November 2026.",
    "website": null,
    "sources": [
      {
        "url": "https://www.businessobserverfl.com/news/2026/nov/10/openings-east-manatee-plaza/",
        "title": "Coffee, pizza, ice cream and more coming soon to east Manatee plaza"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/cold-stone-heritage-harbour/go_brand.jpg",
      "alt": "Cold Stone Creamery ice cream, a brand photo not this shop",
      "credit": "Cold Stone Creamery",
      "creditHref": "https://www.coldstonecreamery.com/",
      "license": "Official brand photo, not this location",
      "brand": true,
      "width": 1280,
      "height": 576
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "fresh-kitchen-heritage-harbour",
    "name": "Fresh Kitchen Heritage Harbour",
    "category": "restaurant",
    "area": "manatee",
    "city": "Bradenton",
    "address": "Marketplace at Heritage Harbour, SR 64 E",
    "lat": 27.492,
    "lng": -82.469,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "March 2027",
    "soonUntil": "2027-03-31",
    "announced": false,
    "ceremony": null,
    "what": "Build your own bowl restaurant with proteins, bases, veggies and sauces.",
    "history": "Part of a wave of new tenants at the Heritage Harbour plaza near I-75 and SR 64, which also added Whole Foods and Sephora in November 2026.",
    "website": null,
    "sources": [
      {
        "url": "https://www.businessobserverfl.com/news/2026/nov/10/openings-east-manatee-plaza/",
        "title": "Coffee, pizza, ice cream and more coming soon to east Manatee plaza"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/fresh-kitchen/go_brand.jpg",
      "alt": "A Fresh Kitchen steak bowl, a brand photo not this shop",
      "credit": "Fresh Kitchen",
      "creditHref": "https://www.eatfreshkitchen.com/",
      "license": "Official brand photo, not this location",
      "brand": true,
      "width": 1280,
      "height": 1672
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "u-yee-sushi-heritage-harbour",
    "name": "U-Yee Sushi & Grill",
    "category": "restaurant",
    "area": "manatee",
    "city": "Bradenton",
    "address": "Marketplace at Heritage Harbour, SR 64 E",
    "lat": 27.492,
    "lng": -82.469,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "March 2027",
    "soonUntil": "2027-03-31",
    "announced": false,
    "ceremony": null,
    "what": "Sushi and grill restaurant joining the new shops at the Marketplace at Heritage Harbour.",
    "history": "Part of a wave of new tenants at the Heritage Harbour plaza near I-75 and SR 64, which also added Whole Foods and Sephora in November 2026.",
    "website": null,
    "sources": [
      {
        "url": "https://www.businessobserverfl.com/news/2026/nov/10/openings-east-manatee-plaza/",
        "title": "Coffee, pizza, ice cream and more coming soon to east Manatee plaza"
      }
    ],
    "placeId": null,
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "caragiulos-ringling",
    "name": "Caragiulos on Ringling",
    "category": "restaurant",
    "area": "sarasota",
    "city": "Sarasota",
    "address": "1833 Ringling Blvd, Sarasota",
    "lat": 27.336,
    "lng": -82.531,
    "status": "open",
    "openedOn": "2026-10-27",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": true,
    "ceremony": "A sneak peek night was held the Wednesday before opening,. Public opening was Tuesday, Oct. 27.",
    "what": "Longtime downtown Italian American restaurant now in a roughly 4,300 square foot space with about 150 seats, a full bar and a covered patio. Known for pizza, pasta and its house salad.",
    "history": "The Caragiulo family opened the original at 69 S. Palm Ave. in 1989 and it closed there in October 2025. The new building is owned by Dr. Mark Kauffmann, who also owned the Palm Avenue site that was sold to Seaward Development in 2023. The new bar reuses marble from the old one.",
    "website": null,
    "sources": [
      {
        "url": "https://www.sarasotamagazine.com/eat-and-drink/2026/10/sneak-peek-caragiulos-italian-restaurant-new-location-opening",
        "title": "Sneak Peek: Caragiulos Returns to Downtown Sarasota"
      }
    ],
    "placeId": "ChIJ_Sd5DRNAw4gR4hWwJIJVljA",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "ikea-sarasota",
    "name": "IKEA Sarasota",
    "category": "retail",
    "area": "sarasota",
    "city": "Sarasota",
    "address": "147 N. Cattlemen Road, University Town Center, Sarasota",
    "lat": 27.336,
    "lng": -82.531,
    "status": "open",
    "openedOn": "2026-11-18",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": false,
    "ceremony": "Opening day Nov. 18: gifts for people already in line at 8 a.m., grand opening ceremony at 9:30 a.m., doors at 10 a.m. Opening day hours were 10 a.m. to 8 p.m.",
    "what": "A small format IKEA of about 48,000 square feet with more than 5,000 products on display and about 3,000 available to take home the same day. It has a planning area, an as is section, online order pickup and a small Swedish food stop with meatballs and cinnamon buns.",
    "history": "It is IKEA's sixth Florida store and was announced in April 2026. The shop manager is Andrea Sernicola and the store employs about 60 people, with about 95 percent hired locally. The company says the smaller format has a lower carbon footprint than its big box stores.",
    "website": null,
    "sources": [
      {
        "url": "https://www.yourobserver.com/news/2026/nov/16/ikea-university-town-center-to-open/",
        "title": "Ikea set to open at University Town Center in Sarasota"
      },
      {
        "url": "https://www.yourobserver.com/news/2026/nov/21/ikea-utc-small-mighty/",
        "title": "Ikea at University Town Center in Sarasota is small but mighty"
      },
      {
        "url": "https://www.yourobserver.com/news/2026/nov/11/ikea-sarasota-opening-date/",
        "title": "Ikea to open Sarasota store in mid-November"
      },
      {
        "url": "https://www.mysuncoast.com/2026/11/19/new-ikea-university-town-center-could-bring-customers-nearby-businesses/",
        "title": "New IKEA at University Town Center could bring customers to nearby businesses"
      }
    ],
    "placeId": "ChIJO0XqqeA5w4gRgo0TwplUB4o",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "pinchers-st-armands",
    "name": "Pinchers St. Armands",
    "category": "restaurant",
    "area": "sarasota",
    "city": "Sarasota",
    "address": "300 John Ringling Blvd, St. Armands Circle, Sarasota",
    "lat": 27.336,
    "lng": -82.531,
    "status": "open",
    "openedOn": "2026-11-13",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": false,
    "ceremony": "It opened in soft opening mode, with only the downstairs open at first.",
    "what": "Gulf Coast seafood restaurant specializing in crab and shrimp, in an 8,000 square foot, two story space with about 250 seats.",
    "history": "Part of the family owned Phelan Family Brands group, which started in 1997 with Pinchers Crab Shack in Bonita Springs and has more than a dozen concepts. The space is the former Tommy Bahama. Its Lakewood Ranch Pinchers (open since 2012) closed Nov. 9 because the lease ended.",
    "website": null,
    "sources": [
      {
        "url": "https://www.yourobserver.com/news/2026/nov/17/pinchers-opens-st-armands-closes-lakewood-ranch/",
        "title": "Pinchers opens in St. Armands, closes Lakewood Ranch restaurant"
      },
      {
        "url": "https://www.businessobserverfl.com/news/2026/jun/30/seafood-restaurant-coming-st-armands/",
        "title": "Seafood restaurant headed to old Tommy Bahama spot on St. Armands"
      }
    ],
    "placeId": "ChIJN-Wbc4Frw4gRrLZ_LvUVJBo",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "alma-de-espana-sarasota",
    "name": "Alma de Espana",
    "category": "restaurant",
    "area": "sarasota",
    "city": "Sarasota",
    "address": "239 S. Links Ave, Sarasota",
    "lat": 27.336,
    "lng": -82.531,
    "status": "open",
    "openedOn": "2026-11-01",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": true,
    "ceremony": "Planned grand opening Nov. 1 with live guitar and percussion, a flamenco performance, tapas and cocktails.",
    "what": "Spanish and Cuban influenced restaurant with dishes such as gazpacho, paella and flan, in a building of about 1,100 square feet.",
    "history": "The restaurant moved from South Osprey Avenue, closing there Sept. 30. Owner and chef Elier Rodriguez was born in Cuba and trained at Le Cordon Bleu in Atlanta. His company bought the building on Sept. 28; it previously housed Indigenous, which closed in mid September.",
    "website": null,
    "sources": [
      {
        "url": "https://www.businessobserverfl.com/news/2026/oct/30/spanish-restaurant-buys-sarasota-spot/",
        "title": "Spanish restaurant to open in newly purchased Sarasota location"
      },
      {
        "url": "https://www.yourobserver.com/lists/sarasota/business/all",
        "title": "Observer Sarasota business list"
      }
    ],
    "placeId": "ChIJ68M-XQBBw4gRLivYjodlPLw",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "goodwill-port-charlotte",
    "name": "Goodwill Port Charlotte",
    "category": "retail",
    "area": "sarasota",
    "city": "Port Charlotte",
    "address": "2325 Tamiami Trail, Port Charlotte",
    "lat": 26.976,
    "lng": -82.091,
    "status": "open",
    "openedOn": "2026-11-23",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": true,
    "ceremony": "Public celebration beginning at 8 a.m. on Monday, Nov. 23, with store hours 9 a.m. to 8 p.m.",
    "what": "Goodwill Southwest Florida's rebuilt Port Charlotte thrift store and donation stop.",
    "history": "Hurricane Ian destroyed the original Port Charlotte store in 2022. This summer Goodwill also opened a new Punta Gorda store at 10175 S. Tamiami Trail and turned its old Punta Gorda store at 3415 S. Tamiami Trail into an Outlet Express.",
    "website": null,
    "sources": [
      {
        "url": "https://irp.cdn-website.com/0066cc27/files/uploaded/goodwill+reopening.pdf",
        "title": "Goodwill reopening announcement (Charlotte County Chamber notice)"
      },
      {
        "url": "https://www.charlottecountyfl.gov/file/363/major-projects-july-2026.pdf",
        "title": "Charlotte County major projects July 2026"
      }
    ],
    "placeId": "ChIJRX5Is4Op3IgRmVIWV-WhEI0",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "tralia-rosemary-district",
    "name": "Tralia",
    "category": "restaurant",
    "area": "sarasota",
    "city": "Sarasota",
    "address": "1420 Boulevard of the Arts, Sarasota",
    "lat": 27.336,
    "lng": -82.531,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "December 2026",
    "soonUntil": "2026-12-31",
    "announced": false,
    "ceremony": null,
    "what": "Second Tralia, a more upscale Italian restaurant with handmade pasta, entrees, a full bar, lunch service and about 150 seats.",
    "history": "Chef Anthony Petralia started Tralia in July 2020 as a weekly virtual restaurant, opened a first dining room on Superior Avenue in 2023 and moved to Gateway Avenue in December 2024. It was named Michelin Recommended in May 2026. The new site is the former Original Wolfie's & Rascal House space, later The Overton. The Gulf Gate restaurant stays open.",
    "website": null,
    "sources": [
      {
        "url": "https://www.sarasotamagazine.com/eat-and-drink/2026/08/new-tralia-michelin-pizza-location-rosemary-district",
        "title": "Michelin Recommended Pizza Maker Plans New Rosemary Art & Design District Restaurant"
      }
    ],
    "placeId": null,
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "hawkers-utc-sarasota",
    "name": "Hawkers Asian Street Food UTC",
    "category": "restaurant",
    "area": "sarasota",
    "city": "Sarasota",
    "address": null,
    "lat": 27.336,
    "lng": -82.531,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Date to be announced",
    "soonUntil": "2027-06-30",
    "announced": false,
    "ceremony": null,
    "what": "Orlando born Asian street food restaurant with shareable small plates, noodles, curries, craft cocktails and sake, plus the brand's first street food sweet shop. About 5,054 square feet in the West District of UTC along Cattlemen Road.",
    "history": "Hawkers launched in Orlando in 2011 and has 16 locations across seven states. The Orlando restaurant earned a 2022 Michelin Guide recommendation. The space is the former JPan Sushi, which closed Sept. 13.",
    "website": null,
    "sources": [
      {
        "url": "https://www.businessobserverfl.com/news/2026/sep/24/hakwers-asian-street-food-utc/",
        "title": "Asian street food coming to UTC"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/hawkers-utc-sarasota/go_brand.jpg",
      "alt": "Hawkers food, a brand photo not this restaurant",
      "credit": "Hawkers",
      "creditHref": "https://eathawkers.com/",
      "license": "Official brand photo, not this location",
      "brand": true,
      "width": 1280,
      "height": 854
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "balos-at-the-edge",
    "name": "Balos Restaurant at The Edge",
    "category": "restaurant",
    "area": "sarasota",
    "city": "Sarasota",
    "address": "290 Cocoanut Ave, ground floor of The Edge Sarasota",
    "lat": 27.336,
    "lng": -82.531,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Spring 2027",
    "soonUntil": "2027-06-20",
    "announced": false,
    "ceremony": null,
    "what": "Greek and Mediterranean restaurant focused on seafood, seasonal produce and shareable plates, in a 7,200 square foot ground floor space.",
    "history": "Founded in Washington, D.C. in 2023 by Stefanos Vouvoudakis, Tom Tsiplakos and Joe Ragonese. This is its first Florida location. Two founders also started For Five Coffee Roasters in 2010. The condo building above is expected to open in late 2026.",
    "website": null,
    "sources": [
      {
        "url": "https://www.businessobserverfl.com/news/2026/aug/12/dc-restaurant-downtown-sarasota/",
        "title": "D.C. restaurant to make Florida debut in downtown Sarasota"
      },
      {
        "url": "https://www.yourobserver.com/news/2026/aug/14/mediterranean-restaurant-downtown-sarasota/",
        "title": "Mediterranean restaurant to make Florida debut in downtown Sarasota"
      }
    ],
    "placeId": null,
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "bricktops-utc-sarasota",
    "name": "BrickTop's UTC",
    "category": "restaurant",
    "area": "sarasota",
    "city": "Sarasota",
    "address": "55 N. Cattlemen Road, University Town Center, Sarasota",
    "lat": 27.336,
    "lng": -82.531,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Summer 2027",
    "soonUntil": "2027-09-22",
    "announced": false,
    "ceremony": null,
    "what": "Upscale new American restaurant with sushi, seafood, steaks and sandwiches in about 7,000 square feet near Target.",
    "history": "Nashville based, founded in 2006 by Joe Ledbetter and Tom Brunnberg. It has four Florida restaurants (Naples, Miramar Beach and two in the Palm Beach area) with Delray Beach due in fall 2026. The property is owned by a Benderson Development entity.",
    "website": null,
    "sources": [
      {
        "url": "https://www.businessobserverfl.com/news/2026/jul/24/upscale-restaurant-coming-utc/",
        "title": "Upscale restaurant targets 2027 opening at University Town Center"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/bricktops-utc-sarasota/go_brand.jpg",
      "alt": "BrickTop's sushi, a brand photo not this restaurant",
      "credit": "BrickTop's",
      "creditHref": "https://bricktops.com/",
      "license": "Official brand photo, not this location",
      "brand": true,
      "width": 1280,
      "height": 814
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "eds-tavern-sarasota",
    "name": "Ed's Tavern Sarasota",
    "category": "bar",
    "area": "sarasota",
    "city": "Sarasota",
    "address": "4131 S. Tamiami Trail, Sarasota",
    "lat": 27.336,
    "lng": -82.531,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "2027",
    "soonUntil": "2027-12-31",
    "announced": false,
    "ceremony": null,
    "what": "Sports bar with many TVs, a full bar, appetizers, entrees and desserts, and daily happy hour from 3 to 7 p.m.",
    "history": "Would be the brand's first Sarasota County location; it has three Manatee County restaurants (two in Lakewood Ranch, one in Parrish) and a fourth planned in West Bradenton. It is going into the former Chili's building south of Bee Ridge Road.",
    "website": null,
    "sources": [
      {
        "url": "https://www.businessobserverfl.com/news/2026/aug/03/eds-tavern-chilis-restaurant-sarasota/",
        "title": "New restaurant coming to former Chili's spot in Sarasota"
      }
    ],
    "placeId": null,
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "echo-suites-venice",
    "name": "ECHO Suites Venice",
    "category": "hotel",
    "area": "sarasota",
    "city": "Nokomis",
    "address": "305 Serano Way, Nokomis",
    "lat": 27.119,
    "lng": -82.444,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Early 2027",
    "soonUntil": "2027-03-31",
    "announced": false,
    "ceremony": null,
    "what": "New construction extended stay suites off I-75 with kitchens, a fitness center, laundry, free parking, EV charging and dog friendly suites. Near Venice Beach, Nokomis Public Beach and Caspersen Beach.",
    "history": null,
    "website": "https://www.wyndhamhotels.com/echo-suites/nokomis-florida/echo-suites-extended-stay-venice/overview",
    "sources": [
      {
        "url": "https://www.wyndhamhotels.com/echo-suites/nokomis-florida/echo-suites-extended-stay-venice/overview",
        "title": "ECHO Suites Venice, Opening Early 2027"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/echo-suites-venice/go_rendering.jpg",
      "alt": "Rendering of ECHO Suites Venice",
      "credit": "ECHO Suites",
      "creditHref": "https://www.wyndhamhotels.com/echo-suites/nokomis-florida/echo-suites-extended-stay-venice/overview",
      "license": "Official rendering of this hotel from the hotel's own page",
      "brand": false,
      "width": 1280,
      "height": 853
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "whole-foods-valrico",
    "name": "Whole Foods Market Valrico",
    "category": "grocery",
    "area": "tampa",
    "city": "Valrico",
    "address": "3462 Lithia Pinecrest Rd, Valrico, FL",
    "lat": 27.938,
    "lng": -82.236,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": "2026-12-16",
    "openingTarget": null,
    "soonUntil": null,
    "announced": false,
    "ceremony": "Doors open 8 a.m. on December 16, 2026. First 300 shoppers in line get a limited edition Valrico tote and a savings coupon. Food and money donation to Good Neighbors. Coffee, tea and baked good samples.",
    "what": "A new 40,000 square foot Whole Foods with a strong local focus, including a seafood counter, meat counter, cheese department, bakery, hot and salad bars, pizza, sushi and a large beer and wine selection.",
    "history": "Fifth Whole Foods in the Tampa Bay area and 41st in Florida. The chain began in Austin, Texas in 1980 and is owned by Amazon. The store carries items from over 70 Florida suppliers.",
    "website": null,
    "sources": [
      {
        "url": "https://press.aboutamazon.com/2026/11/new-whole-foods-market-in-valrico-florida-to-open-december-16",
        "title": "New Whole Foods Market in Valrico, Florida, to open December 16"
      }
    ],
    "placeId": null,
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "disney-character-warehouse-tampa-outlets",
    "name": "Disney Character Warehouse",
    "category": "retail",
    "area": "tampa",
    "city": "Lutz",
    "address": "2300 Grand Cypress Dr, Lutz, FL",
    "lat": 28.151,
    "lng": -82.461,
    "status": "open",
    "openedOn": "2026-11-09",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": false,
    "ceremony": null,
    "what": "A discount store selling official Disney merchandise at the outlet mall. It is a shop only, with no rides or attractions, and stock rotates.",
    "history": "Follows Disney Character Warehouse stores at the Orlando International and Orlando Vineland outlet malls.",
    "website": null,
    "sources": [
      {
        "url": "https://insidethemagic.net/?p=854098",
        "title": "Disney Character Warehouse Outlet Opens at Tampa Premium Outlets"
      },
      {
        "url": "https://www.disneydining.com/disney-worlds-tampa-expansion-is-officially-open-for-business-el1/",
        "title": "Disney's Tampa expansion is officially open for business"
      }
    ],
    "placeId": null,
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "better-buzz-brandon",
    "name": "Better Buzz Coffee Roasters",
    "category": "cafe",
    "area": "tampa",
    "city": "Brandon",
    "address": "1402 W Brandon Blvd, Brandon, FL",
    "lat": 27.938,
    "lng": -82.286,
    "status": "open",
    "openedOn": "2026-10-28",
    "openedText": "Late October 2026",
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": false,
    "ceremony": "First 200 guests received a limited edition Brandon hat. A coconut cream drink was exclusive for the first 30 days. Holiday drinks began November 2.",
    "what": "A drive thru coffee cafe with breakfast and lunch items. It is the first Florida shop for this San Diego chain.",
    "history": "Better Buzz started in San Diego in 2002 and roasts its own coffee. It has locations in California, Arizona and Nevada, and Brandon is its first in Florida.",
    "website": null,
    "sources": [
      {
        "url": "https://www.businessobserverfl.com/news/2026/oct/28/california-coffee-chain-brings-its-buzz-to-brandon-with-florida-debut/",
        "title": "Buzzy California coffee chain makes Florida debut in Tampa Bay"
      },
      {
        "url": "https://tbbwmag.com/?p=92663",
        "title": "San Diego Coffee Chain Expands Into Brandon"
      }
    ],
    "placeId": "ChIJU0PkCQDPwogRB2pqEhOGwy4",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "tampa-theatre-reopening",
    "name": "Tampa Theatre",
    "category": "entertainment",
    "area": "tampa",
    "city": "Tampa",
    "address": "711 N Franklin St, Tampa, FL",
    "lat": 27.951,
    "lng": -82.457,
    "status": "open",
    "openedOn": "2026-10-10",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": false,
    "ceremony": "Member party screening October 10, free open house October 11 with doors at 1 p.m., classic film nights, and a sold out centennial night October 15.",
    "what": "The historic downtown movie palace reopened its main auditorium after a seven month restoration. New systems, restored paint and plaster, and a repaired star ceiling.",
    "history": "The theatre opened in 1926. This is phase one of a campaign to renew it, and phase two is expected in 2028.",
    "website": null,
    "sources": [
      {
        "url": "https://www.wusf.org/text/arts-culture/2026-10-09/historic-tampa-theatre-raise-curtain-25-million-restoration",
        "title": "Historic Tampa Theatre will raise the curtain on a restoration for its centennial"
      },
      {
        "url": "https://www.fox13news.com/news/tampa-theatre-historic-venue-celebrates-100th-birthday-after-24-5m-restoration",
        "title": "Tampa Theatre celebrates 100th birthday after restoration"
      }
    ],
    "placeId": "ChIJ98cKiInEwogRfyDonUPi2bc",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "west-riverwalk-university-of-tampa",
    "name": "West Riverwalk at University of Tampa",
    "category": "attraction",
    "area": "tampa",
    "city": "Tampa",
    "address": null,
    "lat": 27.951,
    "lng": -82.457,
    "status": "open",
    "openedOn": "2026-12-04",
    "openedText": "Early December 2026",
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": false,
    "ceremony": null,
    "what": "A new 2,000 foot stretch of waterfront walkway along the Hillsborough River beside the University of Tampa, linking Plant Park to Cass Street, with brick edging, palms and hammock spots.",
    "history": "Part of a multi section project that will eventually run about 1.5 miles from Plant Park toward the MLK Recreation Complex. Haskell is designing and building it.",
    "website": null,
    "sources": [
      {
        "url": "https://tbbwmag.com/2026/12/04/west-riverwalk/",
        "title": "Tampa Opens a New Stretch of Its West Riverwalk"
      },
      {
        "url": "https://www.floridatrend.com/realestate/2026/12/07/florida-trend-real-estate/",
        "title": "Tampa Opens a New Stretch of Its Riverwalk"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/west-riverwalk-university-of-tampa/go_front.jpg",
      "alt": "The new West Riverwalk along the University of Tampa",
      "credit": "WUSF",
      "creditHref": "https://www.wusf.org/transportation/2026-12-04/first-segment-new-west-riverwalk-tampa-complete",
      "license": "photo of this University of Tampa section, from a local news report",
      "brand": false,
      "width": 880,
      "height": 616
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "solidcore-water-street",
    "name": "solidcore Water Street",
    "category": "fitness",
    "area": "tampa",
    "city": "Tampa",
    "address": "912 E Cumberland Ave, Tampa, FL",
    "lat": 27.951,
    "lng": -82.457,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": "2026-12-19",
    "openingTarget": null,
    "soonUntil": null,
    "announced": false,
    "ceremony": "Soft opening scheduled November 12, grand opening scheduled December 19, 2026.",
    "what": "A pilates inspired strength training studio, the brand's second studio in Tampa, in the Water Street district.",
    "history": null,
    "website": null,
    "sources": [
      {
        "url": "https://www.businessobserverfl.com/news/2026/oct/27/fashion-fitness-beauty-boutiques-coming-to-water-street-tampa/",
        "title": "Fashion, fitness, beauty boutiques coming to Water Street Tampa"
      },
      {
        "url": "https://www.businessobserverfl.com/news/2026/jun/22/pilates-studio-coming-to-water-street-tampa/",
        "title": "Pilates studio coming to Water Street Tampa"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/solidcore-water-street/go_brand.jpg",
      "alt": "solidcore studio, a brand photo not this studio",
      "credit": "solidcore",
      "creditHref": "https://www.solidcore.co/",
      "license": "Official brand photo, not this location",
      "brand": true,
      "width": 1200,
      "height": 630
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "hotel-cala-tampa",
    "name": "Hotel Cala Tampa",
    "category": "hotel",
    "area": "tampa",
    "city": "Tampa",
    "address": null,
    "lat": 27.951,
    "lng": -82.457,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "January 2027",
    "soonUntil": "2027-01-31",
    "announced": false,
    "ceremony": null,
    "what": "A 281 room riverfront hotel in the Curio Collection by Hilton, with a pool deck, fitness center, event rooms, and two Tao Group venues: LAVO Italian restaurant and BarOnda waterfront bar.",
    "history": "The building dates to 1968 and is being redesigned by Rockwell Group. Newbond Holdings owns it and Schulte Hospitality Group manages it. LAVO makes its Tampa debut here.",
    "website": "https://hotelcalatampa.com",
    "sources": [
      {
        "url": "https://www.hotel-online.com/news/hotel-cala-to-debut-along-tampas-iconic-riverwalk-in-january-2027-as-part-of-hiltons-curio-collection",
        "title": "Hotel Cala to debut along Tampa's Riverwalk in January 2027"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/hotel-cala-tampa/go_rendering.jpg",
      "alt": "Rendering of the Hotel Cala Tampa bar",
      "credit": "Hotel Cala Tampa",
      "creditHref": "https://hotelcalatampa.com/",
      "license": "Official rendering of this hotel from the hotel's own site",
      "brand": false,
      "width": 1280,
      "height": 722
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "rays-ballpark-experience-center",
    "name": "Rays Ballpark Experience Center",
    "category": "entertainment",
    "area": "tampa",
    "city": "Tampa",
    "address": "1111 N Westshore Blvd, Tampa, FL",
    "lat": 27.951,
    "lng": -82.457,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Early 2027",
    "soonUntil": "2027-03-31",
    "announced": false,
    "ceremony": null,
    "what": "A nearly 15,000 square foot center where fans can preview the new ballpark, with a public area of retail, memorabilia and exhibits, plus an appointment only area for season ticket prospects and partners.",
    "history": "Sits at Westshore City Center. The team plans a full time team store there. The ballpark itself is planned for 2029.",
    "website": null,
    "sources": [
      {
        "url": "https://www.mlb.com/rays/press-release/tampa-bay-rays-to-open-rays-new-ballpark-and-district-experience-center-in-early-2027",
        "title": "Rays to open new ballpark and District Experience Center in early 2027"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/rays-ballpark-experience-center/go_rendering.jpg",
      "alt": "Rendering of the Rays Ballpark Experience Center",
      "credit": "Tampa Bay Rays",
      "creditHref": "https://newballpark.raysbaseball.com/",
      "license": "Official rendering of this experience center from the Rays site",
      "brand": false,
      "width": 1280,
      "height": 650
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "matilde-tampa",
    "name": "Matilde",
    "category": "restaurant",
    "area": "tampa",
    "city": "Tampa",
    "address": "300 W Tyler St, Tampa, FL",
    "lat": 27.951,
    "lng": -82.457,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Spring 2027",
    "soonUntil": "2027-06-20",
    "announced": false,
    "ceremony": null,
    "what": "A 7,600 square foot coastal Mexican steakhouse at the base of the AER Tampa tower on the Riverwalk.",
    "history": "Operated by Next Level Brands, whose founder Jeff Gigante has other Tampa restaurants. The tower is a 32 story residential building.",
    "website": null,
    "sources": [
      {
        "url": "https://tbbwmag.com/?p=91080",
        "title": "Mexican steakhouse coming to Tampa Riverwalk in 2027"
      }
    ],
    "placeId": null,
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "hermes-hyde-park-village",
    "name": "Hermes Hyde Park Village",
    "category": "retail",
    "area": "tampa",
    "city": "Tampa",
    "address": null,
    "lat": 27.951,
    "lng": -82.457,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "2027",
    "soonUntil": "2027-12-31",
    "announced": false,
    "ceremony": null,
    "what": "The French luxury house Hermes is planning a store in South Tampa's Hyde Park Village.",
    "history": null,
    "website": null,
    "sources": [
      {
        "url": "https://www.tampabay.com/news/business/2026/08/21/hermes-hyde-park-village/",
        "title": "Hermes coming to Hyde Park Village"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/hermes-hyde-park-village/go_brand.jpg",
      "alt": "A Hermes bag, a brand photo not this shop",
      "credit": "Hermes",
      "creditHref": "https://www.hermes.com/us/en/",
      "license": "Official brand photo, not this location",
      "brand": true,
      "width": 960,
      "height": 1280
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "wawa-thonotosassa",
    "name": "Wawa Thonotosassa",
    "category": "convenience",
    "area": "tampa",
    "city": "Thonotosassa",
    "address": "FL 582 and Jefferson Rd, Thonotosassa, FL",
    "lat": 28.061,
    "lng": -82.302,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Mid 2027",
    "soonUntil": "2027-08-31",
    "announced": false,
    "ceremony": null,
    "what": "A new Wawa convenience store and gas stop being built on part of the former Big Top Flea Market site.",
    "history": null,
    "website": null,
    "sources": [
      {
        "url": "https://whatnow.com/tampa/retail/wawa-opening-in-former-big-top-flea-market-site-in-thonotosassa/",
        "title": "Wawa opening in former Big Top Flea Market site in Thonotosassa"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/wawa-thonotosassa/go_brand.jpg",
      "alt": "Wawa sandwiches, a brand photo not this store",
      "credit": "Wawa",
      "creditHref": "https://www.wawa.com/",
      "license": "Official brand photo, not this location",
      "brand": true,
      "width": 1280,
      "height": 844
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "nazs-halal-brandon",
    "name": "Naz's Halal Food Brandon",
    "category": "restaurant",
    "area": "tampa",
    "city": "Brandon",
    "address": "2122 W Brandon Blvd, Brandon, FL",
    "lat": 27.938,
    "lng": -82.286,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Date to be announced",
    "soonUntil": "2027-06-30",
    "announced": false,
    "ceremony": null,
    "what": "A halal fast casual restaurant chain serving rice platters, gyros, wings and sweets, preparing to open in Brandon.",
    "history": "Started as a food truck in Queens, New York, then opened its first restaurant in January 2018. It has over 60 locations.",
    "website": null,
    "sources": [
      {
        "url": "https://whatnow.com/tampa/restaurants/nazs-halal-food-opening-in-brandon/",
        "title": "Naz's Halal Food Opening in Brandon"
      }
    ],
    "placeId": null,
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "sacred-pepper-tampa",
    "name": "Sacred Pepper",
    "category": "restaurant",
    "area": "tampa",
    "city": "Tampa",
    "address": "15405 N Dale Mabry Hwy, Tampa, FL",
    "lat": 27.951,
    "lng": -82.457,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "December 2026",
    "soonUntil": "2026-12-31",
    "announced": false,
    "ceremony": null,
    "what": "A Carrollwood restaurant reopening after a renovation, with a menu centered on housemade pastas, house cut meats and seafood.",
    "history": "Founded in 2016 and led by Candy DeBartolo. The main dining room is named for Eddie DeBartolo.",
    "website": null,
    "sources": [
      {
        "url": "https://whatnow.com/tampa/restaurants/sacred-pepper-reopening-in-carrollwood/",
        "title": "Sacred Pepper reopening in Carrollwood"
      }
    ],
    "placeId": "ChIJxcgfe57AwogRg4iOUS-7-WY",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "fly-dance-fitness-apollo-beach",
    "name": "Fly Dance Fitness Apollo Beach",
    "category": "fitness",
    "area": "tampa",
    "city": "Apollo Beach",
    "address": null,
    "lat": 27.773,
    "lng": -82.407,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Summer 2027",
    "soonUntil": "2027-09-22",
    "announced": false,
    "ceremony": null,
    "what": "A dance fitness studio with hip hop inspired classes and strength and core formats.",
    "history": "Fly Dance Fitness was bought in 2019 by Stacey Iltis and Kari Schroeter and has 13 open locations. The Apollo Beach franchisee is Blaine Fondahn.",
    "website": null,
    "sources": [
      {
        "url": "https://whatnow.com/tampa/retail/fly-dance-fitness-is-headed-to-apollo-beach/",
        "title": "Fly Dance Fitness is headed to Apollo Beach"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/fly-dance-fitness-apollo-beach/go_brand.jpg",
      "alt": "A Fly Dance Fitness class, a brand photo not this studio",
      "credit": "Fly Dance Fitness",
      "creditHref": "https://www.flydancefitness.com/",
      "license": "Official brand photo, not this location",
      "brand": true,
      "width": 1200,
      "height": 630
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "naked-farmer-4th-street",
    "name": "Naked Farmer 4th Street",
    "category": "restaurant",
    "area": "pinellas",
    "city": "St. Petersburg",
    "address": "2631 4th Street North, St. Petersburg, FL 33704",
    "lat": 27.771,
    "lng": -82.679,
    "status": "open",
    "openedOn": "2026-12-08",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": true,
    "ceremony": null,
    "what": "Second St. Pete location of a farm to table fast casual chain, serving made from scratch meals with seasonal ingredients, including vegan, vegetarian and gluten free choices.",
    "history": "Naked Farmer was founded in downtown St. Pete in 2020 by Jordan Johnson and now has 11 locations in Florida, North Carolina and Tennessee. This site was the long running EVOS health food restaurant, which closed in spring 2025. The downtown flagship at 200 Central Avenue reopened in March 2026 after a big renovation.",
    "website": null,
    "sources": [
      {
        "url": "https://stpeterising.com/home/naked-farmer-announces-opening-date-for-second-st-pete-restaurant-on-4th-street-north",
        "title": "Naked Farmer announces opening date for second St. Pete restaurant on 4th Street North"
      },
      {
        "url": "https://whatnow.com/?p=457694",
        "title": "Naked Farmer Sets December Opening for Second St. Petersburg Restaurant"
      }
    ],
    "placeId": "ChIJdV-hXQDhwogRWVmX_Wx4Ztg",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "swell-coffee-largo",
    "name": "Swell Coffee Largo",
    "category": "cafe",
    "area": "pinellas",
    "city": "Largo",
    "address": "6560 Ulmerton Road, Largo, FL",
    "lat": 27.909,
    "lng": -82.787,
    "status": "open",
    "openedOn": "2026-12-07",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": true,
    "ceremony": null,
    "what": "Second Largo cafe with a drive thru window, serving espresso drinks, tea, breakfast and lunch items and pastries from local bakeries. It sits at the back of a former Walgreens building shared with a cabinet showroom.",
    "history": "Swell Coffee is run by husband and wife Will and Sarah Cerny, whose first shop opened on Starkey Road in Largo in January 2025. Espresso uses beans from St. Pete roaster Look Alive Coffee.",
    "website": null,
    "sources": [
      {
        "url": "https://stpeterising.com/home/swell-coffee-to-open-second-largo-location-with-drive-thru-next-week",
        "title": "Swell Coffee to open second Largo location with drive thru next week"
      }
    ],
    "placeId": "ChIJq-_1PAblwogRJbnsN5GBtNs",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "drift-bar-sundial",
    "name": "Drift Bar at Sundial",
    "category": "bar",
    "area": "pinellas",
    "city": "St. Petersburg",
    "address": "155 2nd Avenue North, St. Petersburg, FL",
    "lat": 27.771,
    "lng": -82.679,
    "status": "open",
    "openedOn": "2026-11-28",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": true,
    "ceremony": "Grand opening celebration from 3 p.m. on Nov 28 with free bites, DJ Fresh at 6 p.m., and the Lightning vs Panthers game on a big screen. No reservations needed.",
    "what": "A 150 seat open air cocktail bar in the Sundial courtyard with tropical drinks, shareable bar food and live entertainment, designed with a 1980s Miami Art Deco look.",
    "history": "Owned by a partnership of Next Level Brands, the Tampa hospitality group behind Forbici Modern Italian at Sundial, and Paradise Ventures, which co owns Sundial.",
    "website": null,
    "sources": [
      {
        "url": "https://stpeterising.com/home/drift-bar-a-new-150-seat-open-air-cocktail-bar-sets-opening-date-at-sundial-in-downtown-st-pete",
        "title": "Drift Bar sets opening date at Sundial"
      }
    ],
    "placeId": "ChIJ62uBUjfhwogR5zURx_oJ3FM",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "kojo-central-park",
    "name": "Kojo at Central Park",
    "category": "restaurant",
    "area": "pinellas",
    "city": "St. Petersburg",
    "address": "551 Central Avenue (third floor), St. Petersburg, FL",
    "lat": 27.771,
    "lng": -82.679,
    "status": "open",
    "openedOn": "2026-11-13",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": true,
    "ceremony": "Soft opening Friday Nov 13 at 5 p.m.; open Wednesday to Sunday evenings, reservations via Resy.",
    "what": "A full service modern Asian restaurant seating about 115, with a menu drawing on Japanese, Chinese, Korean and Taiwanese flavors. It is the last restaurant to open in the Central Park food hall building.",
    "history": "Run by Hi Hospitality Group, which also developed Central Park. The original Kojo opened in downtown Sarasota in February 2021. A tropical themed bar called Bar Hana is planned next door with no date yet.",
    "website": null,
    "sources": [
      {
        "url": "https://stpeterising.com/home/modern-asian-restaurant-kojo-opens-this-weekend-at-central-park-in-downtown-st-pete",
        "title": "Modern Asian restaurant Kojo opens this weekend at Central Park"
      }
    ],
    "placeId": "ChIJ-8FcXgDhwogR5JEBaTvN8tU",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "volta-wine-market",
    "name": "Volta Wine + Market",
    "category": "retail",
    "area": "pinellas",
    "city": "St. Petersburg",
    "address": "400 Central Avenue, Suite 136, St. Petersburg, FL",
    "lat": 27.771,
    "lng": -82.679,
    "status": "open",
    "openedOn": "2026-11-25",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": true,
    "ceremony": null,
    "what": "A 2,000 square foot wine shop, specialty grocery and listening lounge with a 20 seat wine bar, about 300 wines, craft beer and sake, and a vinyl listening setup.",
    "history": "Owned by Zach Pace, a former sommelier at San Francisco's Lazy Bear, and partner Rachelle Tomushev. It is the first retail tenant in the new 400 Central high rise. From Dec 2 it is open Wednesday to Sunday.",
    "website": null,
    "sources": [
      {
        "url": "https://stpeterising.com/home/wine-shop-specialty-grocer-and-vinyl-listening-lounge-volta-to-open-this-week-in-downtown-st-pete",
        "title": "Volta to open this week in downtown St. Pete"
      }
    ],
    "placeId": "ChIJxdQrEwL6XmQRxMGYAIBUSDo",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "moon-under-water-gulfport",
    "name": "The Moon Under Water",
    "category": "restaurant",
    "area": "pinellas",
    "city": "Gulfport",
    "address": "2832 Beach Boulevard South, Gulfport, FL",
    "lat": 27.748,
    "lng": -82.703,
    "status": "open",
    "openedOn": "2026-11-16",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": false,
    "ceremony": null,
    "what": "A British pub reopening in Gulfport with fish and chips, Indian curries and a large beer list.",
    "history": "The pub operated in St. Petersburg for more than two decades before closing in 2021, and returns after about five years away.",
    "website": null,
    "sources": [
      {
        "url": "https://stpetecatalyst.com/zaps/the-moon-under-water-restaurant-to-reopen-nov-16-in-gulfport/",
        "title": "The Moon Under Water restaurant to reopen Nov. 16 in Gulfport"
      },
      {
        "url": "https://stpeterising.com/home/tag/restaurants",
        "title": "St Pete Rising restaurants tag page (listing)"
      }
    ],
    "placeId": "ChIJP2DQCgDjwogR-x8u0qTwtRg",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "eos-fitness-st-petersburg",
    "name": "EoS Fitness St. Petersburg",
    "category": "fitness",
    "area": "pinellas",
    "city": "St. Petersburg",
    "address": "2830 54th Avenue South, St. Petersburg, FL",
    "lat": 27.771,
    "lng": -82.679,
    "status": "open",
    "openedOn": "2026-11-17",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": false,
    "ceremony": null,
    "what": "A 24 hour EoS Fitness gym in the former Bealls space at Seville Square shopping center.",
    "history": "EoS Fitness is converting vacant big box spaces across Tampa Bay into gyms. This opening was one of four in a three day span in mid November 2026.",
    "website": null,
    "sources": [
      {
        "url": "https://www.businessobserverfl.com/news/2026/nov/28/tampa-bay-gym-locations/",
        "title": "Former Bealls, Big Lots in region turned into 24 hour gyms"
      }
    ],
    "placeId": "ChIJ8aDeedMdw4gRvbScjIQqYTU",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "eos-fitness-oldsmar",
    "name": "EoS Fitness Oldsmar",
    "category": "fitness",
    "area": "pinellas",
    "city": "Oldsmar",
    "address": "3136 Tampa Road, Oldsmar, FL",
    "lat": 28.034,
    "lng": -82.665,
    "status": "open",
    "openedOn": "2026-11-19",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": false,
    "ceremony": null,
    "what": "A 24 hour EoS Fitness gym in the former Earth Fare grocery space.",
    "history": "One of four EoS openings across Tampa Bay in a three day span, reusing a vacant grocery building.",
    "website": null,
    "sources": [
      {
        "url": "https://www.businessobserverfl.com/news/2026/nov/28/tampa-bay-gym-locations/",
        "title": "Former Bealls, Big Lots in region turned into 24 hour gyms"
      }
    ],
    "placeId": "ChIJtWXVJ3jtwogR-36TN3Q12iY",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "willow-and-wonder",
    "name": "Willow & Wonder",
    "category": "entertainment",
    "area": "pinellas",
    "city": "Pinellas Park",
    "address": "6541 44th Street North, Unit 6004, Pinellas Park, FL",
    "lat": 27.843,
    "lng": -82.699,
    "status": "open",
    "openedOn": "2026-11-01",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": true,
    "ceremony": "Grand opening Sunday Nov 1, 10 a.m. to 1 p.m., with three hours of open play and sensory and creative activities; advance online registration required.",
    "what": "A 1,700 square foot sensory play studio for kids ages 0 to 7 with a woodland theme, rotating sensory stations, an art studio and 90 minute open play sessions.",
    "history": "Founded by Samantha Marti after she struggled to find indoor play places calm enough for her son. It follows the Reggio Emilia child led learning approach, runs a homeschool co op, and is near Sprowls Horizon Sports Park.",
    "website": null,
    "sources": [
      {
        "url": "https://stpeterising.com/home/willow-wonder-a-sensory-play-studio-for-kids-will-open-in-pinellas-park-next-month",
        "title": "Willow & Wonder sensory play studio will open in Pinellas Park next month"
      }
    ],
    "placeId": "ChIJFx2VJzHlwogRoh3RcfsEOd0",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "august-mae-st-pete",
    "name": "August Mae",
    "category": "retail",
    "area": "pinellas",
    "city": "St. Petersburg",
    "address": "907 Central Avenue, St. Petersburg, FL",
    "lat": 27.771,
    "lng": -82.679,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "This winter",
    "soonUntil": "2027-03-20",
    "announced": false,
    "ceremony": null,
    "what": "A 736 square foot jewelry and lifestyle shop with water and tarnish proof demi fine jewelry, permanent bracelets, custom charms, engraving, candles and gifts.",
    "history": "Started as Buffalo Permanent Jewelry in 2023 by Cory Lawler and rebranded as August Mae. This is its first physical store, in a space that held the vintage shop Now and Then until 2021.",
    "website": null,
    "sources": [
      {
        "url": "https://stpeterising.com/home/august-mae-jewelry-and-lifestyle-shop-to-open-in-st-petes-edge-district",
        "title": "August Mae jewelry and lifestyle shop to open in St. Pete's EDGE District"
      }
    ],
    "placeId": null,
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "chill-bros-edge-district",
    "name": "Chill Bros Scoop Shop",
    "category": "cafe",
    "area": "pinellas",
    "city": "St. Petersburg",
    "address": "1122 Central Avenue, St. Petersburg, FL",
    "lat": 27.771,
    "lng": -82.679,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Early 2027",
    "soonUntil": "2027-03-31",
    "announced": false,
    "ceremony": null,
    "what": "First Pinellas County shop for a Tampa ice cream company known for small batch flavors, some with Cuban inspired twists like Cafe Con Leche Chunk.",
    "history": "Opened its first shop in Ybor City in September 2019 and now has five Tampa shops. Founder Max Chillura trained in ice cream making in Bologna. The space was last Bacon Bitch and earlier the original Bodega.",
    "website": null,
    "sources": [
      {
        "url": "https://stpeterising.com/home/chill-bros-will-open-its-first-st-pete-scoop-shop-in-the-edge-district-next-year",
        "title": "Chill Bros will open its first St. Pete scoop shop in the EDGE District next year"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/chill-bros-edge-district/go_brand.jpg",
      "alt": "Chill Bros ice cream, a brand photo not this shop",
      "credit": "Chill Bros",
      "creditHref": "https://www.chillbros.com/",
      "license": "Official brand photo, not this location",
      "brand": true,
      "width": 1280,
      "height": 1024
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "bernies-beach-bar",
    "name": "Bernie's Beach Bar & Grill",
    "category": "restaurant",
    "area": "pinellas",
    "city": "St. Pete Beach",
    "address": "6800 Gulf Boulevard, St. Pete Beach, FL",
    "lat": 27.725,
    "lng": -82.741,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "January 2027",
    "soonUntil": "2027-01-31",
    "announced": false,
    "ceremony": null,
    "what": "Casual beach bar and grill with pub fare, seafood, burgers, hand tossed pizza and brunch, planned daily from 11 a.m. (9 a.m. weekends) to 2 a.m.",
    "history": "First Florida restaurant for Ohio based Rogue Development Group. The building is being fully rebuilt on the former Branzini Beachside Bistro site, near Upham Beach.",
    "website": null,
    "sources": [
      {
        "url": "https://stpeterising.com/home/bernies-beach-bar-amp-grill-to-open-in-january-on-st-pete-beach",
        "title": "Bernie's Beach Bar & Grill to open in January on St. Pete Beach"
      }
    ],
    "placeId": null,
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "vintage-sister-wine-bar",
    "name": "Vintage Sister Wine Bar",
    "category": "bar",
    "area": "pinellas",
    "city": "Largo",
    "address": "514 1st Avenue SW, Largo, FL",
    "lat": 27.909,
    "lng": -82.787,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "December 2026 or early 2027",
    "soonUntil": "2027-03-31",
    "announced": false,
    "ceremony": null,
    "what": "A casual speakeasy style wine bar with 40 to 50 wines, charcuterie and snacks, plus a walk up window for beer and wine for the downtown entertainment area.",
    "history": "Run by sisters Nikki and Jessica Bowey. The 1,700 square foot building dates to 1948 and was an escape room; it faces the Horizon West Bay development.",
    "website": null,
    "sources": [
      {
        "url": "https://stpeterising.com/home/vintage-sister-wine-bar-plans-winter-opening-across-from-horizon-west-bay-in-downtown-largo",
        "title": "Vintage Sister Wine Bar plans winter opening in downtown Largo"
      }
    ],
    "placeId": null,
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "dime-piece-deli",
    "name": "Dime Piece Deli",
    "category": "restaurant",
    "area": "pinellas",
    "city": "St. Petersburg",
    "address": "2323 1st Avenue South, St. Petersburg, FL",
    "lat": 27.771,
    "lng": -82.679,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Summer 2027",
    "soonUntil": "2027-09-22",
    "announced": false,
    "ceremony": null,
    "what": "A takeout focused New York style deli with about ten sandwiches, house roasted meats, breakfast sandwiches, crullers and soft serve.",
    "history": "Brothers Rob and Colin Reinsmith, who grew up in Palm Harbor. Rob is chef and co owner of Wild Child, ranked No. 2 on the Tampa Bay Times 2026 list. Colin will run it day to day.",
    "website": null,
    "sources": [
      {
        "url": "https://stpeterising.com/home/wild-child-chef-and-brother-to-open-new-york-style-dime-piece-deli-in-grand-central-district",
        "title": "Wild Child chef and brother to open Dime Piece Deli"
      }
    ],
    "placeId": null,
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "cousin-vinnys-st-pete",
    "name": "Cousin Vinny's Sandwich Co.",
    "category": "restaurant",
    "area": "pinellas",
    "city": "St. Petersburg",
    "address": "2063 Central Avenue, St. Petersburg, FL 33713",
    "lat": 27.771,
    "lng": -82.679,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Spring 2027",
    "soonUntil": "2027-06-20",
    "announced": false,
    "ceremony": null,
    "what": "Second shop for a Michelin recognized Tampa sandwich company, about 1,300 square feet with outdoor seating, replacing the former Little Philly.",
    "history": "Started in 2023 as a ghost kitchen, opened its first restaurant in North Hyde Park in early 2025, and has been in the Michelin Guide two years running.",
    "website": null,
    "sources": [
      {
        "url": "https://whatnow.com/?p=457045",
        "title": "Cousin Vinny's Sandwich Co. Expanding to South Tampa and St. Petersburg"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/cousin-vinnys-st-pete/go_brand.jpg",
      "alt": "Cousin Vinny sandwiches, a brand photo not this shop",
      "credit": "Cousin Vinny's Sandwich Co.",
      "creditHref": "https://www.cousinvinnystampa.com/",
      "license": "Official brand photo, not this location",
      "brand": true,
      "width": 1280,
      "height": 854
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "rosemary-house-st-pete",
    "name": "Rosemary House",
    "category": "fitness",
    "area": "pinellas",
    "city": "St. Petersburg",
    "address": "325 1st Street South, St. Petersburg, FL",
    "lat": 27.771,
    "lng": -82.679,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Early 2027",
    "soonUntil": "2027-03-31",
    "announced": false,
    "ceremony": null,
    "what": "Yoga and Pilates studio with a small wellness shop selling small batch personal care and household goods, on the ground floor of the Saltaire tower.",
    "history": "Still awaiting a construction permit with about three months of build after approval.",
    "website": "https://rosemaryhouseco.com",
    "sources": [
      {
        "url": "https://stpeterising.com/home/rosemary-house-will-bring-yoga-pilates-and-a-wellness-shop-to-downtown-st-pete",
        "title": "Rosemary House will bring yoga, Pilates and a wellness shop to downtown St. Pete"
      }
    ],
    "placeId": null,
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "orange-belt-collective",
    "name": "Orange Belt Collective",
    "category": "fitness",
    "area": "pinellas",
    "city": "St. Petersburg",
    "address": "1501 Burlington Avenue North, St. Petersburg, FL",
    "lat": 27.771,
    "lng": -82.679,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Summer 2027",
    "soonUntil": "2027-09-22",
    "announced": false,
    "ceremony": null,
    "what": "A nearly 10,000 square foot hub for runners and cyclists with training areas, a cafe and grab and go market, and outdoor gathering space.",
    "history": "Founded by Michael Rideout (MADE Coffee co founder) and Nathan Stonecipher (Green Bench Brewing co founder), inspired by the 2023 criterium race in the EDGE District.",
    "website": null,
    "sources": [
      {
        "url": "https://stpeterising.com/home/orange-belt-collective-plans-10000-square-foot-hub-for-runners-and-cyclists-near-the-edge-district-in-downtown-st-pete",
        "title": "Orange Belt Collective plans hub near the EDGE District"
      }
    ],
    "placeId": null,
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "kava-social-club-pinellas-park",
    "name": "Kava Social Club",
    "category": "bar",
    "area": "pinellas",
    "city": "Pinellas Park",
    "address": "9600 66th Street North, Pinellas Park, FL",
    "lat": 27.843,
    "lng": -82.699,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "January 2027",
    "soonUntil": "2027-01-31",
    "announced": false,
    "ceremony": null,
    "what": "A 24 hour kava bar serving kava, kratom, THC infused drinks, kombucha, tea and coffee, with an island style interior and classes on preparing kava at home.",
    "history": "Second location from owners Ryan Bodie and Sara Lewis, whose Bradenton shop opened in early 2020 and later went 24 hours. The space was True Roots Kava Lounge and Smoke Shop.",
    "website": null,
    "sources": [
      {
        "url": "https://stpeterising.com/home/kava-social-club-to-bring-24-hour-kava-bar-to-pinellas-park-in-january",
        "title": "Kava Social Club to bring 24 hour kava bar to Pinellas Park in January"
      }
    ],
    "placeId": null,
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "shake-shack-seminole",
    "name": "Shake Shack Seminole",
    "category": "restaurant",
    "area": "pinellas",
    "city": "Seminole",
    "address": "1165 Park Boulevard, Seminole, FL",
    "lat": 27.84,
    "lng": -82.791,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Date to be announced",
    "soonUntil": "2027-06-30",
    "announced": false,
    "ceremony": null,
    "what": "First Shake Shack in Pinellas County, in the former Pieology space at Seminole City Center, serving burgers, chicken sandwiches, hot dogs, fries and frozen custard shakes.",
    "history": "Existing Tampa Bay Shake Shacks are at International Plaza, Midtown Tampa and Wesley Chapel, where a drive thru opened in 2024. A building permit for demolition and interior buildout was recently issued.",
    "website": null,
    "sources": [
      {
        "url": "https://stpeterising.com/home/shake-shack-to-open-its-first-pinellas-county-location-in-seminole",
        "title": "Shake Shack to open its first Pinellas County location in Seminole"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/shake-shack/go_brand.jpg",
      "alt": "A Shake Shack meal, a brand photo not this shop",
      "credit": "Shake Shack",
      "creditHref": "https://www.shakeshack.com/",
      "license": "Official brand photo, not this location",
      "brand": true,
      "width": 1280,
      "height": 462
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "nordstrom-rack-seminole",
    "name": "Nordstrom Rack Seminole",
    "category": "retail",
    "area": "pinellas",
    "city": "Seminole",
    "address": "7967 113th Street North, Seminole, FL",
    "lat": 27.84,
    "lng": -82.791,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Date to be announced",
    "soonUntil": "2027-06-30",
    "announced": false,
    "ceremony": null,
    "what": "Off price Nordstrom Rack planned for a 32,914 square foot space replacing Sportsman's Warehouse.",
    "history": "Sportsman's Warehouse opened there in September 2022 and closes January 11, 2027. Bid documents list EMJ Construction as contractor.",
    "website": null,
    "sources": [
      {
        "url": "https://stpeterising.com/home/nordstrom-rack-to-replace-sportsmans-warehouse-at-seminole-city-center",
        "title": "Nordstrom Rack to replace Sportsman's Warehouse at Seminole City Center"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/nordstrom-rack-seminole/go_brand.jpg",
      "alt": "A Nordstrom Rack storefront, a brand photo not this store",
      "credit": "Nordstrom Rack",
      "creditHref": "https://press.nordstrom.com/gallery/16796/grid",
      "license": "Official brand photo, not this location",
      "brand": true,
      "width": 480,
      "height": 480
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "eos-fitness-dunedin",
    "name": "EoS Fitness Dunedin",
    "category": "fitness",
    "area": "pinellas",
    "city": "Dunedin",
    "address": "2343 Curlew Road, Clearwater, FL 33761",
    "lat": 28.02,
    "lng": -82.772,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Spring 2027",
    "soonUntil": "2027-06-20",
    "announced": false,
    "ceremony": null,
    "what": "A planned 24 hour EoS Fitness gym on Curlew Road, marketed as the Dunedin location.",
    "history": "Part of EoS's plan for four more Tampa Bay gyms in 2027.",
    "website": null,
    "sources": [
      {
        "url": "https://whatnow.com/?p=459739",
        "title": "EoS Fitness Plans Four More Tampa Bay Openings in 2027"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/eos-fitness/go_brand.jpg",
      "alt": "An EoS Fitness gym, a brand photo not this gym",
      "credit": "EoS Fitness",
      "creditHref": "https://www.eosfitness.com/",
      "license": "Official brand photo, not this location",
      "brand": true,
      "width": 1280,
      "height": 648
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "eos-fitness-pinellas-park",
    "name": "EoS Fitness Pinellas Park",
    "category": "fitness",
    "area": "pinellas",
    "city": "Pinellas Park",
    "address": "6900 US Highway 19 North, Pinellas Park, FL",
    "lat": 27.843,
    "lng": -82.699,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "2027",
    "soonUntil": "2027-12-31",
    "announced": false,
    "ceremony": null,
    "what": "Planned 24 hour EoS Fitness gym in a former Walmart Neighborhood Market.",
    "history": "One of four more Tampa Bay EoS openings planned for 2027.",
    "website": null,
    "sources": [
      {
        "url": "https://whatnow.com/?p=459739",
        "title": "EoS Fitness Plans Four More Tampa Bay Openings in 2027"
      },
      {
        "url": "https://www.businessobserverfl.com/news/2026/nov/28/tampa-bay-gym-locations/",
        "title": "Former Bealls, Big Lots in region turned into 24 hour gyms"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/eos-fitness/go_brand.jpg",
      "alt": "An EoS Fitness gym, a brand photo not this gym",
      "credit": "EoS Fitness",
      "creditHref": "https://www.eosfitness.com/",
      "license": "Official brand photo, not this location",
      "brand": true,
      "width": 1280,
      "height": 648
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "abc-superstore-kissimmee",
    "name": "ABC Fine Wine & Spirits Superstore",
    "category": "retail",
    "area": "orlando",
    "city": "Kissimmee",
    "address": "641 Centerview Blvd, Kissimmee, FL 34741",
    "lat": 28.292,
    "lng": -81.408,
    "status": "open",
    "openedOn": "2026-12-03",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": true,
    "ceremony": "Doors were scheduled to open at 10 a.m. on Thursday Dec 3, with a grand opening celebration on Saturday Dec 5 from 10 a.m. to 4 p.m.",
    "what": "The first ever ABC superstore, roughly twice the size of a typical ABC shop. It carries over 11,000 beverages and has a tasting center, a gift bar and a walk in cigar humidor.",
    "history": "ABC began in Orlando in 1936 as a neighborhood bar and liquor shop on North Orange Avenue. It is still family owned and now runs more than 126 Florida stores. This is a new, larger format for the company.",
    "website": "https://abcfws.com",
    "sources": [
      {
        "url": "https://abcfws.com/abc-fine-wine-spirits-first-superstore",
        "title": "ABC Fine Wine & Spirits first superstore"
      },
      {
        "url": "https://www.wftv.com/news/local/abc-fine-wine-spirits-will-open-its-first-superstore-kissimmee-dec-3/GQMLTNBOWRFT3LRMV33CLAO2OQ/",
        "title": "ABC Fine Wine & Spirits will open its first superstore in Kissimmee Dec. 3"
      },
      {
        "url": "https://whatnow.com/?p=455624",
        "title": "ABC Fine Wine & Spirits Bringing First-Ever Superstore to Kissimmee"
      }
    ],
    "placeId": "ChIJhRbfpUyH3YgRpUc9D2cW7FI",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "fresh-kitchen-winter-park",
    "name": "Fresh Kitchen Winter Park",
    "category": "restaurant",
    "area": "orlando",
    "city": "Winter Park",
    "address": null,
    "lat": 28.6,
    "lng": -81.339,
    "status": "open",
    "openedOn": "2026-11-17",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": true,
    "ceremony": "Ribbon cutting at 10 a.m. with local officials and the Winter Park Chamber of Commerce, doors open to customers at 11 a.m. with a DJ. Friends and family preview on Nov 15 and 16 with proceeds from the bowls going to Fleet Farming.",
    "what": "A build your own bowl restaurant that takes over the former Chicken Guy space on South Orlando Avenue. The shop composts its food waste.",
    "history": "Fresh Kitchen is a Tampa based chain. This Winter Park shop is described as its 18th location.",
    "website": null,
    "sources": [
      {
        "url": "https://www.fox35orlando.com/news/fresh-kitchen-sets-opening-date-winter-park-restaurant",
        "title": "Fresh Kitchen sets opening date for Winter Park restaurant"
      }
    ],
    "placeId": "ChIJW-R7epZx54gRyi9mM8QKOUo",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "trader-joes-east-orlando",
    "name": "Trader Joe's East Orlando",
    "category": "grocery",
    "area": "orlando",
    "city": "Orlando",
    "address": "1444 N. Alafaya Trail, Orlando, FL",
    "lat": 28.538,
    "lng": -81.379,
    "status": "open",
    "openedOn": "2026-11-05",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": true,
    "ceremony": "Grand opening event at 8 a.m. on Thursday Nov 5 with the 'Captain Randy and Crew' send off.",
    "what": "A new Trader Joe's grocery store near UCF on the east side of Orlando.",
    "history": "Trader Joe's has also confirmed new stores in Kissimmee and Maitland.",
    "website": null,
    "sources": [
      {
        "url": "https://theshelbyreport.com/2026/11/04/trader-joes-debuting-orlando-store-more-central-fl-outposts-confirmed/",
        "title": "Trader Joe's debuting Orlando store, more Central FL outposts confirmed"
      }
    ],
    "placeId": "ChIJeyQ7EQBn54gREbEi7_BER38",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "pinstripes-vineland-pointe",
    "name": "Pinstripes Vineland Pointe",
    "category": "entertainment",
    "area": "orlando",
    "city": "Orlando",
    "address": "11643 Daryl Carter Pkwy, Orlando, FL 32821",
    "lat": 28.538,
    "lng": -81.379,
    "status": "open",
    "openedOn": "2026-11-11",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": true,
    "ceremony": "Reopening on Wednesday Nov 11. Music Bingo starts Nov 19, a patio live music series starts Nov 20 and Santa Brunch starts Nov 28.",
    "what": "A two story, 29,000 square foot bowling, bocce and dining venue with 16 lanes, a patio with pool tables, augmented reality darts and a chef driven menu with wood fired pizza and weekend brunch.",
    "history": "The brand was bought in November 2025 by the parent company of Punch Bowl Social, and the new owners added family friendly games.",
    "website": null,
    "sources": [
      {
        "url": "https://whatnow.com/orlando/restaurants/entertainment-destination-pinstripes-returns-to-orlando-with-new-ownership-and-expanded-offerings/",
        "title": "Entertainment destination Pinstripes returns to Orlando with new ownership"
      }
    ],
    "placeId": "ChIJq1C0UKqB3YgR73F2VzMe7yw",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "flying-biscuit-kissimmee",
    "name": "The Flying Biscuit Cafe",
    "category": "restaurant",
    "area": "orlando",
    "city": "Kissimmee",
    "address": "6079 W Irlo Bronson Memorial Hwy, Kissimmee, FL 34747",
    "lat": 28.292,
    "lng": -81.408,
    "status": "open",
    "openedOn": "2026-10-26",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": false,
    "ceremony": null,
    "what": "All day breakfast and lunch cafe with stuffed French toast, shrimp and grits, omelets, vegan scrambles, burgers and wraps. It seats 108 including a patio and is open 7 a.m. to 3 p.m. daily.",
    "history": "It is the brand's first and only cafe in the Orlando area and its 45th overall. It is run by franchise partners John and Gisela Terranova.",
    "website": null,
    "sources": [
      {
        "url": "https://whatnow.com/orlando/restaurants/the-flying-biscuit-cafe-opens-first-orlando-area-cafe-in-kissimmee/",
        "title": "The Flying Biscuit Cafe Opens First Orlando-Area Cafe in Kissimmee"
      }
    ],
    "placeId": "ChIJuTt4Yzp_3YgR_GjgAiTT5Jk",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "mister-o1-waterford-lakes",
    "name": "Mister O1 Extraordinary Pizza",
    "category": "restaurant",
    "area": "orlando",
    "city": "Orlando",
    "address": "549 N Alafaya Trail #80, Orlando, FL 32828",
    "lat": 28.538,
    "lng": -81.379,
    "status": "open",
    "openedOn": "2026-10-27",
    "openedText": null,
    "opensOn": null,
    "openingTarget": null,
    "soonUntil": null,
    "announced": true,
    "ceremony": null,
    "what": "A pizzeria known for star shaped pizzas, calzones, burrata with rosemary focaccia and a Nutella pizza, with Italian wines and beers. Dough is fermented at least 72 hours.",
    "history": "Founded by Italian chef Renato Viola, the brand has more than 30 locations across Florida, Georgia and Texas. This is its fourth Orlando area shop after Lake Mary, Dr. Phillips and Oviedo.",
    "website": null,
    "sources": [
      {
        "url": "https://whatnow.com/?p=448174",
        "title": "Mister O1 Extraordinary Pizza Expands to Waterford Lakes Town Center"
      }
    ],
    "placeId": "ChIJrWFFmg5n54gRjDNvwvQgtVM",
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "reserve-925-maitland",
    "name": "Reserve 925",
    "category": "restaurant",
    "area": "orlando",
    "city": "Orlando",
    "address": "1801 Maitland Blvd, Orlando, FL 32810",
    "lat": 28.538,
    "lng": -81.379,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Early 2027",
    "soonUntil": "2027-03-31",
    "announced": false,
    "ceremony": null,
    "what": "A new restaurant from 925 Group taking over the former Sam Snead's Oak Grill and Tavern on Maitland Boulevard.",
    "history": "925 Group is the company behind Trellis 925, a wedding and event venue in Dr. Phillips, and is owned by Bobby Huggins.",
    "website": null,
    "sources": [
      {
        "url": "https://whatnow.com/orlando/restaurants/925-group-opening-reserve-925-in-early-2027/",
        "title": "925 Group Opening Reserve 925 in Early 2027"
      }
    ],
    "placeId": null,
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "roji-college-park",
    "name": "ROJI",
    "category": "restaurant",
    "area": "orlando",
    "city": "Orlando",
    "address": "3405 Edgewater Dr, Orlando, FL 32804",
    "lat": 28.538,
    "lng": -81.379,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Early 2027",
    "soonUntil": "2027-03-31",
    "announced": false,
    "ceremony": null,
    "what": "A Japanese inspired ramen and sake spot in the former Foxtail Coffee and Kelly's Homemade Ice Cream space.",
    "history": "Founded by Jonathan McKinney of Wave Sushi, in partnership with Alex Tchekmeian, the owner of Foxtail Coffee, who made the College Park space available.",
    "website": null,
    "sources": [
      {
        "url": "https://whatnow.com/?p=459843",
        "title": "ROJI Bringing Japanese-Inspired Ramen and Sake Experience to Orlando's College Park"
      }
    ],
    "placeId": null,
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "disneys-lakeshore-lodge",
    "name": "Disney's Lakeshore Lodge",
    "category": "hotel",
    "area": "orlando",
    "city": "Lake Buena Vista",
    "address": null,
    "lat": 28.385,
    "lng": -81.564,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": "2027-07-01",
    "openingTarget": null,
    "soonUntil": null,
    "announced": false,
    "ceremony": null,
    "what": "A 967 room Disney resort on Bay Lake with studios, villas and lake houses, three restaurants and bars, a concierge lounge and a pool area with a lazy river.",
    "history": "Located across the water from Discovery Island near Fort Wilderness. Room themes draw on films like Bambi, Encanto and Fantasia. Booking opened in October 2026 for Disney Vacation Club members, passholders and then the public.",
    "website": null,
    "sources": [
      {
        "url": "https://www.fox35orlando.com/news/first-look-disneys-lakeshore-lodge-ahead-2027-opening",
        "title": "First look at Disney's Lakeshore Lodge, ahead of 2027 opening"
      },
      {
        "url": "https://attractionsmagazine.com/new-orlando-theme-park-attractions-2027/",
        "title": "New Orlando theme park attractions: What's coming in 2027"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/disneys-lakeshore-lodge/go_rendering.jpg",
      "alt": "Rendering of Disney's Lakeshore Lodge",
      "credit": "Disney, via Travel and Leisure",
      "creditHref": "https://www.travelandleisure.com/disney-world-new-lakeshore-lodge-opens-in-2027-12160334",
      "license": "Official rendering of this resort, published with Disney's Lakeshore Lodge announcement",
      "brand": false,
      "width": 1280,
      "height": 852
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "rh-naples-waterside",
    "name": "RH Naples",
    "category": "retail",
    "area": "swfl",
    "city": "Naples",
    "address": "5489 Tamiami Trl N, Naples, FL 34108",
    "lat": 26.142,
    "lng": -81.795,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Late 2026",
    "soonUntil": "2026-12-31",
    "announced": false,
    "ceremony": null,
    "what": "A one story, 29,382 square foot RH gallery with six skylit galleries connected by courtyards and glass roofed walkways, outdoor seating with fountains, and a 174 seat restaurant and wine bar.",
    "history": "It is opening at Waterside Shops, and the mall projects a late 2026 launch.",
    "website": null,
    "sources": [
      {
        "url": "https://whatnow.com/tampa/retail/rh-naples-launching-in-late-2026/",
        "title": "RH Naples Launching in Late 2026"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/rh-naples/go_brand.jpg",
      "alt": "An RH dining room, a brand photo not this gallery",
      "credit": "RH Galleries",
      "creditHref": "https://rh.com/us/en/",
      "license": "Official brand photo, not this location",
      "brand": true,
      "width": 1280,
      "height": 720
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "peter-millar-naples",
    "name": "Peter Millar Naples",
    "category": "retail",
    "area": "swfl",
    "city": "Naples",
    "address": "5415 Tamiami Trl N, Naples, FL 34108",
    "lat": 26.142,
    "lng": -81.795,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Late 2026",
    "soonUntil": "2026-12-31",
    "announced": false,
    "ceremony": null,
    "what": "A new shop from the golf and resort clothing brand Peter Millar at Waterside Shops in Naples.",
    "history": "Part of a run of new tenants at Waterside Shops announced for the 2026 holiday season.",
    "website": null,
    "sources": [
      {
        "url": "https://whatnow.com/?p=453867",
        "title": "Peter Millar Opening at Naples' Waterside Shops in Late 2026"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/peter-millar-naples/go_brand.jpg",
      "alt": "Peter Millar clothing, a brand photo not this shop",
      "credit": "Peter Millar",
      "creditHref": "https://www.petermillar.com/",
      "license": "Official brand photo, not this location",
      "brand": true,
      "width": 608,
      "height": 684
    },
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "loveshackfancy-naples",
    "name": "LoveShackFancy Naples",
    "category": "retail",
    "area": "swfl",
    "city": "Naples",
    "address": "5455 Tamiami Trl N, Naples, FL 34108",
    "lat": 26.142,
    "lng": -81.795,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "Holiday season 2026",
    "soonUntil": "2026-12-31",
    "announced": false,
    "ceremony": null,
    "what": "A new LoveShackFancy clothing boutique at Waterside Shops in Naples.",
    "history": "The mall's announcement sets the opening for the 2026 holiday season.",
    "website": null,
    "sources": [
      {
        "url": "https://whatnow.com/?p=443708",
        "title": "LoveShackFancy Bringing Its Rose-Colored World to Naples's Waterside Shops"
      }
    ],
    "placeId": null,
    "photo": null,
    "verifiedOn": "2026-12-10"
  },
  {
    "slug": "shake-shack-coconut-point",
    "name": "Shake Shack Coconut Point",
    "category": "restaurant",
    "area": "swfl",
    "city": "Estero",
    "address": null,
    "lat": 26.438,
    "lng": -81.807,
    "status": "coming_soon",
    "openedOn": null,
    "openedText": null,
    "opensOn": null,
    "openingTarget": "2027",
    "soonUntil": "2027-12-31",
    "announced": false,
    "ceremony": null,
    "what": "A new Shake Shack burger restaurant at the Coconut Point shopping center in Estero.",
    "history": "It follows the chain's standalone Naples restaurant on Collier Boulevard, which was due to open in September 2026. Shake Shack has 32 Florida locations.",
    "website": null,
    "sources": [
      {
        "url": "https://www.businessobserverfl.com/news/2026/jun/10/estero-coconut-point-shake-shack/",
        "title": "Estero's Coconut Point getting a Shake Shack and other new tenants"
      },
      {
        "url": "https://www.businessobserverfl.com/news/2026/aug/24/naples-standalone-shake-shack-open/",
        "title": "Naples standalone Shake Shack readies to open"
      }
    ],
    "placeId": null,
    "photo": {
      "src": "/place-photos/batch-2026-12-15-grand-openings/shake-shack/go_brand.jpg",
      "alt": "A Shake Shack meal, a brand photo not this shop",
      "credit": "Shake Shack",
      "creditHref": "https://www.shakeshack.com/",
      "license": "Official brand photo, not this location",
      "brand": true,
      "width": 1280,
      "height": 462
    },
    "verifiedOn": "2026-12-10"
  }
].map((entry) => Object.freeze(entry)));
