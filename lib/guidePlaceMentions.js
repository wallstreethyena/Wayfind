// Verified venue mentions in /guides/[slug] copy -> the place card for that venue.
//
// Built by scripts/audit-site-structure.mjs from the live site (2026-12-09): each
// pair is a venue name that appears in the guide prose, unlinked, where a place
// card for THAT venue (not an event held at it) exists. Wrong-city cards, chains
// and generic names were excluded by hand (Wekiwa Springs, Arcade Monsters,
// Crumbl, Nothing Bundt Cakes, Wahlburgers, The Boathouse, Old Town).
// Locked by scripts/check-guide-place-mentions.mjs (every slug must exist in
// PLACE_SLUGS_RAW, every guide key in GUIDES).
//
// Shape: { [guideSlug]: [[exactNameAsWrittenInCopy, placeSlug], ...] }
export const GUIDE_PLACE_MENTIONS = {
  "best-cuban-sandwich-tampa": [
    ["Ybor City Museum State Park", "ybor-city-museum-state-park"],
    ["West Tampa Sandwich Shop", "west-tampa-sandwich-shop"],
  ],
  "best-hotels-near-magic-kingdom": [
    ["Disney's Polynesian Village Resort", "disneys-polynesian-village-resort"],
    ["Disney's Contemporary Resort", "disneys-contemporary-resort"],
    ["Disney's Wilderness Lodge", "disneys-wilderness-lodge"],
  ],
  "best-restaurants-disney-springs": [
    ["Morimoto Asia", "morimoto-asia"],
  ],
  "bioluminescence-kayak-tour-space-coast": [
    ["Kennedy Space Center Visitor Complex", "kennedy-space-center-visitor-complex"],
  ],
  "birthday-freebies-bradenton-sarasota": [
    ["AMC Bradenton 20", "amc-bradenton-20"],
    ["Riviera French Café", "riviera-french-cafe-sarasota"],
  ],
  "de-soto-national-memorial-bradenton": [
    ["De Soto National Memorial", "de-soto-national-memorial-bradenton"],
    ["Palma Sola Botanical Park", "palma-sola-botanical-park-bradenton"],
  ],
  "florida-fall-festivals-2026": [
    ["Florida Railroad Museum", "florida-railroad-museum-parrish"],
    ["Gatorland", "gatorland-orlando"],
    ["Historic Spanish Point", "historic-spanish-point-osprey"],
  ],
  "florida-lovebug-season": [
    ["Tampa Bay History Center", "tampa-bay-history-center"],
    ["The Florida Aquarium", "the-florida-aquarium"],
  ],
  "florida-manatee-season-2026": [
    ["Blue Spring State Park", "blue-spring-state-park-orange-city"],
    ["Manatee Lagoon", "manatee-lagoon"],
  ],
  "florida-theme-park-christmas-2026": [
    ["SeaWorld Orlando", "seaworld-orlando"],
  ],
  "florida-winter-beaches-2026": [
    ["Bill Baggs Cape Florida State Park", "bill-baggs-cape-florida-state-park"],
    ["Honeymoon Island State Park", "honeymoon-island-state-park"],
    ["Lovers Key State Park", "lovers-key-state-park-bonita-springs"],
    ["Bahia Honda State Park", "bahia-honda-state-park-big-pine-key"],
  ],
  "gatorland-vs-wild-florida": [
    ["Gatorland", "gatorland-orlando"],
    ["Boggy Creek Airboat Adventures", "boggy-creek-airboat-adventures"],
  ],
  "gulf-coast-brunch-and-date-night": [
    ["St. Armands Circle", "st-armands-circle-sarasota"],
    ["Venice Fishing Pier", "venice-fishing-pier"],
    ["Yoder's Restaurant", "yoders-restaurant-sarasota"],
    ["Ophelia's on the Bay", "ophelias-on-the-bay-sarasota"],
    ["Gulf Drive Cafe", "gulf-drive-cafe-bradenton-beach"],
    ["Turtles Restaurant", "turtles-restaurant-siesta-key"],
  ],
  "miami-restaurants": [
    ["Sunny’s Steakhouse", "sunnys-steakhouse-miami"],
    ["B & M Market", "b-and-m-market-miami"],
    ["Walrus Rodeo", "walrus-rodeo-miami"],
    ["Boia De", "boia-de-miami"],
    ["Barra Callao", "barra-callao-north-miami-beach"],
    ["Over Under", "over-under-miami"],
  ],
  "myakka-river-state-park-guide": [
    ["Celery Fields", "celery-fields-sarasota"],
  ],
  "orlando-christmas-concerts-and-santa-2026": [
    ["ICON Park", "icon-park-orlando"],
    ["Lake Eola Park", "lake-eola-park"],
    ["SEA LIFE Orlando Aquarium", "sea-life-orlando-aquarium"],
    ["The Orlando Eye", "the-orlando-eye"],
  ],
  "orlando-in-the-rain": [
    ["ICON Park", "icon-park-orlando"],
    ["Crayola Experience Orlando", "crayola-experience-orlando"],
    ["WonderWorks Orlando", "wonderworks-orlando"],
    ["Madame Tussauds Orlando", "madame-tussauds-orlando"],
    ["The Great Escape Room Orlando", "the-great-escape-room-orlando"],
    ["SEA LIFE Orlando Aquarium", "sea-life-orlando-aquarium"],
    ["The Florida Mall", "the-florida-mall-orlando"],
    ["Museum of Illusions Orlando", "museum-of-illusions-orlando"],
    ["Orlando Science Center", "orlando-science-center"],
    ["Orange County Regional History Center", "orange-county-regional-history-center"],
  ],
  "orlando-restaurants": [
    ["East End Market", "east-end-market-orlando"],
    ["Mills Market", "mills-market-orlando"],
    ["Otto’s High Dive", "ottos-high-dive-milk-district-orlando"],
    ["TORI TORI", "tori-tori-orlando"],
    ["Sticky Rice", "sticky-rice-orlando"],
    ["Kappo Tsan", "kappo-tsan-orlando"],
  ],
  "pinecraft-sarasota-amish-village": [
    ["Yoder's Restaurant", "yoders-restaurant-sarasota"],
    ["Der Dutchman", "der-dutchman-sarasota"],
  ],
  "river-of-lights-tampa-2026": [
    ["Tampa Theatre", "tampa-theatre"],
  ],
  "robinson-preserve-bradenton": [
    ["De Soto National Memorial", "de-soto-national-memorial-bradenton"],
    ["Palma Sola Botanical Park", "palma-sola-botanical-park-bradenton"],
    ["Perico Preserve", "perico-preserve-bradenton"],
  ],
  "sarasota-bradenton-spring-training": [
    ["The Bishop Museum of Science and Nature", "the-bishop-museum-of-science-and-nature-bradenton"],
  ],
  "sarasota-rainy-day": [
    ["Florida Railroad Museum", "florida-railroad-museum-parrish"],
    ["Ca' d'Zan", "ca-dzan-sarasota"],
    ["Van Wezel Performing Arts Hall", "van-wezel-performing-arts-hall-sarasota"],
    ["Florida Studio Theatre", "florida-studio-theatre-sarasota"],
    ["Sarasota Art Museum", "sarasota-art-museum"],
  ],
  "sarasota-restaurants": [
    ["St. Armands Circle", "st-armands-circle-sarasota"],
    ["Florence and the Spice Boys", "florence-and-the-spice-boys-sarasota"],
    ["Lucky 8", "lucky-8-sarasota"],
    ["Focaccia Sandwich + Bakery", "focaccia-sandwich-bakery-sarasota"],
    ["Star Fish Company", "star-fish-company-cortez"],
  ],
  "seaworld-orlando-christmas-celebration-2026": [
    ["SeaWorld Orlando", "seaworld-orlando"],
    ["ICON Park", "icon-park-orlando"],
  ],
  "siesta-key-drum-circle": [
    ["Calini Beach Club", "calini-beach-club-siesta-key"],
    ["Siesta Key Oyster Bar", "siesta-key-oyster-bar"],
  ],
  "siesta-key-vs-lido-key": [
    ["St. Armands Circle", "st-armands-circle-sarasota"],
    ["Venice Beach", "venice-beach"],
  ],
  "st-armands-circle-restaurants": [
    ["St. Armands Circle", "st-armands-circle-sarasota"],
    ["Ophelia's on the Bay", "ophelias-on-the-bay-sarasota"],
    ["Café on St. Armands", "cafe-on-st-armands"],
  ],
  "st-augustine-christmas-coffee-snow-walk-2026": [
    ["Auggie's Draft Room", "auggies-draft-room-st-augustine"],
    ["Forgotten Tonic", "forgotten-tonic-st-augustine"],
  ],
  "st-augustine-lighthouse-with-kids": [
    ["Anastasia State Park", "anastasia-state-park"],
  ],
  "st-pete-restaurants": [
    ["Il Ritorno", "il-ritorno-st-petersburg"],
    ["Wild Child", "wild-child-st-petersburg"],
    ["Juno & The Peacock", "juno-and-the-peacock-st-petersburg"],
    ["Sushi Sho Rexley", "sushi-sho-rexley-st-petersburg"],
    ["in between days", "in-between-days-st-petersburg"],
    ["Bodega on Central", "bodega-on-central-st-petersburg"],
    ["Elliott Aster", "elliott-aster-st-petersburg"],
  ],
  "tampa-bay-rainy-day": [
    ["Tampa Bay History Center", "tampa-bay-history-center"],
    ["Glazer Children's Museum", "glazer-childrens-museum-tampa"],
    ["The Florida Aquarium", "the-florida-aquarium"],
    ["Tampa Theatre", "tampa-theatre"],
    ["Straz Center for the Performing Arts", "straz-center-for-the-performing-arts"],
    ["The Dalí Museum", "the-dali-museum"],
  ],
  "tampa-gasparilla-parades-2027": [
    ["Tampa Bay History Center", "tampa-bay-history-center"],
  ],
  "tampa-restaurants": [
    ["Armature Works", "armature-works-the-north-anchor"],
    ["Bern's Steak House", "berns-steak-house-tampa"],
    ["Oxford Exchange", "oxford-exchange-tampa"],
    ["On Swann", "on-swann-tampa"],
    ["Lucky Tigre", "lucky-tigre-tampa"],
  ],
  "tampa-riverwalk-guide": [
    ["Armature Works", "armature-works-the-north-anchor"],
    ["Glazer Children's Museum", "glazer-childrens-museum-tampa"],
  ],
  "things-to-do-in-parrish-florida": [
    ["Florida Railroad Museum", "florida-railroad-museum-parrish"],
    ["Parrish Community Park", "parrish-community-park"],
    ["Ellenton Premium Outlets", "ellenton-premium-outlets"],
    ["Lake Manatee State Park", "lake-manatee-state-park-bradenton"],
    ["Bunker Hill Community Park", "bunker-hill-community-park"],
    ["Fort Hamer Park", "fort-hamer-park-parrish"],
  ],
  "things-to-do-in-tampa-florida": [
    ["Tampa Bay History Center", "tampa-bay-history-center"],
    ["Armature Works", "armature-works-the-north-anchor"],
    ["The Florida Aquarium", "the-florida-aquarium"],
    ["Shell Key Preserve", "shell-key-preserve"],
    ["Ybor City Museum State Park", "ybor-city-museum-state-park"],
    ["Tampa Theatre", "tampa-theatre"],
    ["Bern's Steak House", "berns-steak-house-tampa"],
    ["Ballast Point Park", "ballast-point-park"],
    ["Lettuce Lake Park", "lettuce-lake-park"],
  ],
  "things-to-do-orlando-not-theme-parks": [
    ["ICON Park", "icon-park-orlando"],
    ["Lake Eola Park", "lake-eola-park"],
    ["Blue Spring State Park", "blue-spring-state-park-orange-city"],
    ["Kennedy Space Center Visitor Complex", "kennedy-space-center-visitor-complex"],
    ["Boggy Creek Airboat Adventures", "boggy-creek-airboat-adventures"],
    ["Crayola Experience Orlando", "crayola-experience-orlando"],
    ["WonderWorks Orlando", "wonderworks-orlando"],
    ["Madame Tussauds Orlando", "madame-tussauds-orlando"],
    ["East End Market", "east-end-market-orlando"],
    ["Playalinda Beach", "playalinda-beach"],
  ],
  "things-to-do-sarasota": [
    ["Celery Fields", "celery-fields-sarasota"],
    ["Ca' d'Zan", "ca-dzan-sarasota"],
    ["Sarasota Jungle Gardens", "sarasota-jungle-gardens"],
    ["Lido beach", "lido-beach-sarasota"],
  ],
  "ybor-city-tampa-guide": [
    ["Ybor City Museum State Park", "ybor-city-museum-state-park"],
  ],
};
