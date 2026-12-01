// Wayfind's NYE card photo provenance, reviewed December 1, 2026.
// New files are resized WebP derivatives. Creative Commons ShareAlike
// derivatives are available under the applicable license of the source.
function hostedPhoto(file, width, height, alt, credit, creditHref, license, licenseUrl, position = "50% 50%") {
  return {
    src: file.startsWith("/") ? file : "/events/nye-2026/" + file + ".webp",
    width, height, alt, credit, creditHref, license, licenseUrl, position,
  };
}

function commonsPhoto(file, width, height, alt, author, wikiFile, license, position) {
  const source = "https://commons.wikimedia.org/wiki/File:" + wikiFile;
  const terms = {
    "CC BY 2.0": "https://creativecommons.org/licenses/by/2.0/",
    "CC BY-SA 2.0": "https://creativecommons.org/licenses/by-sa/2.0/",
    "CC BY-SA 3.0": "https://creativecommons.org/licenses/by-sa/3.0/",
    "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
    "Public domain": source,
  };
  return hostedPhoto(file, width, height, alt, author, source, license, terms[license], position);
}

function pexelsPhoto(file, width, height, alt, author, slug, position) {
  return hostedPhoto(file, width, height, alt, author, "https://www.pexels.com/photo/" + slug + "/",
    "Pexels License", "https://www.pexels.com/license/", position);
}

const fernandina = commonsPhoto("/events/nopic2/dickens-on-centre-2026.webp", 1280, 853,
  "Historic buildings along Centre Street in downtown Fernandina Beach", "Michael Rivera",
  "Centre_St_looking_East,_Fernandina_Beach.jpg", "CC BY-SA 4.0");
const cascades = commonsPhoto("/guides/picks/florida-christmas-markets-and-towns-2026/winter-festival-and-holiday-stroll-at-cascades-park.webp",
  1400, 933, "White canopy and rows of seating at the amphitheater in Cascades Park, Tallahassee", "Michael Rivera",
  "Cascades_Park_(Tallahassee),_looking_back_at_Capital_City_Amphitheater.JPG", "CC BY-SA 3.0");

export const NYE_CARD_PHOTOS = {
  tm_1AeFZ_3GknHG7xp: commonsPhoto("house-of-blues-a", 1440, 1080,
    "The House of Blues in Orlando with its illuminated entrance, metal roof and blue water tower", "Miosotis Jade",
    "Downtown_Disney_01.JPG", "CC BY-SA 4.0", "55% 60%"),
  tm_vvG1VZ_pw6T71V: commonsPhoto("gulfstream", 1440, 1080,
    "The twin towers and arched entrance of Gulfstream Park in Hallandale Beach", "Aht820",
    "Gulfstream_Sunshine_Millions_2006.jpg", "Public domain"),
  tm_1AxZkfNGkdEJMBN: commonsPhoto("jacksonville-arena", 1440, 1080,
    "The red brick and glass facade of Jacksonville Veterans Memorial Arena, now VyStar Veterans Memorial Arena", "Michael Rivera",
    "Jacksonville_Veterans_Memorial_Arena_front.JPG", "CC BY-SA 3.0"),
  tm_vvG1VZ_2pqE7y9: commonsPhoto("sunrise-theatre-c", 1440, 960,
    "The Sunrise Theatre marquee beneath palm trees in downtown Fort Pierce", "Tamanoeconomico",
    "Sunrise_Theatre_(Fort_Pierce,_Florida)_1.jpg", "CC BY-SA 4.0", "60% 55%"),
  "tm_Z7r9jZ1A7-_vU": commonsPhoto("icon-park", 1280, 964,
    "The illuminated observation wheel and shops at ICON Park in Orlando", "Jeremy Thompson",
    "ICON_Park_Orlando.jpg", "CC BY 2.0"),
  "brevard-zoo-noon-years-eve-2026": commonsPhoto("brevard-zoo", 1280, 960,
    "A giraffe looking into the camera beside a feeding shelter at Brevard Zoo in Viera", "Rusty Clark",
    "Giraffe_-_Brevard_Zoo,_Viera_FL_-_Flickr_-_Rusty_Clark.jpg", "CC BY 2.0"),
  "gainesville-sparks-in-the-park-2026": commonsPhoto("depot-park", 1280, 719,
    "An aerial view of the ponds, paths and lawns at Depot Park in Gainesville", "Flatwoods 36",
    "Depot_Park_01.jpg", "CC BY-SA 4.0"),
  "key-west-conch-drop-2026": commonsPhoto("sloppy-joes", 1280, 888,
    "Sloppy Joe's red and green neon signs glowing over Duval Street in Key West at night", "C Watts",
    "Sloppy_Joe%27s_Bar_-_Duval_St._-_Key_West_Florida_January_2023.jpg", "CC BY 2.0", "50% 37%"),
  "key-west-pirate-wench-drop-2026": commonsPhoto("schooner-wharf", 1280, 960,
    "The Schooner Wharf Bar sign and waterfront boardwalk at the Key West Historic Seaport", "Stuart Locke",
    "Schooner_Wharf_Bar_-_panoramio.jpg", "CC BY-SA 3.0", "45% 45%"),
  "tallahassee-countdown-at-cascades-2026": cascades,
  "countdown-at-cascades-tallahassee-2026": cascades,
  "fernandina-shrimp-drop-2026": fernandina,
  "shrimp-drop-fernandina-beach-nye-2026": fernandina,
  "central-florida-zoo-lantern-countdown-2026": commonsPhoto(
    "/place-photos/batch-2026-12f/asian-lantern-festival-central-florida-zoo-2026/xm_ac543a38a167dd15.jpg", 1200, 795,
    "The Central Florida Zoo entrance sign and animal statues in Sanford", "Zrowny",
    "Central_Florida_Zoo_Entrance.jpg", "CC BY-SA 4.0"),
  "selby-gardens-nye-gala-2026": hostedPhoto("/guides/verified/selby-gardens-holiday-lights-hero.webp", 1280, 853,
    "An overhead view of the illuminated holiday gardens at Marie Selby Botanical Gardens in Sarasota", "knight725",
    "https://www.flickr.com/photos/21525852@N03/8319437879", "CC BY 2.0", "https://creativecommons.org/licenses/by/2.0/"),
  edm: pexelsPhoto("edm", 1440, 960,
    "A silhouetted festival crowd facing an outdoor stage lit in red at night", "Bence Szemerey",
    "people-festival-party-crowd-7192861"),
  orchestra: pexelsPhoto("orchestra", 1440, 1059,
    "Close-up of violinists' hands and bows during an orchestral performance", "Леонид",
    "close-up-of-people-playing-in-an-orchestra-5353330", "50% 30%"),
  "roller-skates": pexelsPhoto("roller-skates", 1440, 960,
    "Turquoise quad roller skates under violet light", "cottonbro studio",
    "person-wearing-roller-skates-5788778", "61% 57%"),
  balloons: pexelsPhoto("balloons", 960, 1440,
    "Orange, yellow and green balloons overhead at a party", "Suki Lee",
    "colorful-balloons-hanging-under-the-ceiling-14604029", "50% 33%"),
  microphone: pexelsPhoto("microphone", 960, 1440,
    "A microphone silhouetted against red stage curtains", "Kuiyibo Campos",
    "photograph-of-a-microphone-near-a-red-curtain-12296496", "50% 60%"),
  theatre: pexelsPhoto("theatre", 960, 1440,
    "An empty theater stage with red velvet curtains and a microphone stand", "Martin de Arriba",
    "dimly-lit-theater-stage-with-red-curtains-29858812", "50% 73%"),
};
