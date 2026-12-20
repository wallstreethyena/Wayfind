// lib/guestStay.js — the guest stay guide (/stay/[area]), owner request 2026-12-16.
//
// WHY THIS EXISTS. Vacation rental managers around Sarasota and Bradenton can put
// a free Wayfind QR card in each home they manage. A guest scans it and lands on a
// short "things to do near your stay" page for that area: what to do, where to
// eat, beaches, what's on this weekend, and bookable tours.
//
// WHAT IT NEVER SHOWS. Hotels or other vacation homes (no StayNearbyBox, no
// Stay22, no Vrbo). The guest is already staying in the manager's home; a page
// that sold them a different place to sleep would be an insult to the partner
// who put the card there. scripts/check-guest-stay-page.mjs locks this.
//
// WHAT IS PERSONAL. Only the optional ?home= label ("Gulf Breeze Cottage"), read
// on the client and sanitized below, so the page itself stays one cached render
// per area. Per-property pages are noindex: the content is the area's, and the
// public city pages (/things-to-do/[city]) are the indexable versions.
//
// PHOTOS. Every hero is a rights-cleared file already in the repo, with its
// credit and licence exactly as public/guides/picks/CREDITS.md (or the verified
// set) records it. The credit renders bottom right on the photo.

export const STAY_AREAS = Object.freeze({
  "anna-maria-island": {
    name: "Anna Maria Island",
    line: "Gulf beaches, the free island trolley and Pine Avenue's shops and cafes are all close by.",
    photo: {
      src: "/guides/verified/nature-anna-maria-coquina-beach.webp", width: 1600, height: 900,
      alt: "Sea oats, white sand and Gulf water at Coquina Beach on Anna Maria Island",
      credit: "RayRR", creditHref: "https://commons.wikimedia.org/wiki/File:Late_afternoon_on_Coquina_Beach.jpg",
      license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    },
  },
  "siesta-key": {
    name: "Siesta Key",
    line: "Siesta Beach's soft quartz sand, Siesta Key Village and sunsets over the Gulf.",
    photo: {
      src: "/guides/picks/siesta-key-vs-lido-key/siesta-key-beach-sand.webp", width: 1400, height: 1050,
      alt: "The wide, pale quartz sand of Siesta Key Beach stretching to the water",
      credit: "Fred Hsu", creditHref: "https://commons.wikimedia.org/wiki/File:2017_Sarasota_Enormity_of_Siesta_Beach_on_Siesta_Key_at_Sunset_03_FRD_9744.jpg",
      license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    },
  },
  "longboat-key": {
    name: "Longboat Key",
    line: "Quiet Gulf beaches, Quick Point Nature Preserve and St. Armands Circle a short drive south.",
    photo: {
      src: "/guides/picks/things-to-do-in-longboat-key-florida/public-beach-access-at-4001-gulf-of-mexico-drive.webp", width: 1400, height: 1050,
      alt: "A boardwalk leading over the dunes to the beach on Longboat Key",
      credit: "Ebyabe", creditHref: "https://commons.wikimedia.org/wiki/File:Longboat_Key_FL_beach_bdwk01.jpg",
      license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    },
  },
  "sarasota": {
    name: "Sarasota",
    line: "The Ringling, Selby Gardens, St. Armands Circle and the beaches on Lido and Siesta Key.",
    photo: {
      src: "/guides/picks/things-to-do-in-sarasota-florida/bayfront-park-marina.webp", width: 1280, height: 853,
      alt: "Boats in the marina at Bayfront Park on Sarasota Bay",
      credit: "Wendyrichmondrn", creditHref: "https://commons.wikimedia.org/wiki/File:Sarasota,_FL_Bayfront_Park.jpg",
      license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    },
  },
  "bradenton": {
    name: "Bradenton",
    line: "The Riverwalk, the Village of the Arts and Anna Maria Island's beaches just west of town.",
    photo: {
      src: "/guides/picks/things-to-do-in-bradenton-florida/bradenton-riverwalk-tower-plaza.webp", width: 1400, height: 1050,
      alt: "Tower Plaza on the Bradenton Riverwalk beside the Manatee River",
      credit: "The Grid", creditHref: "https://commons.wikimedia.org/wiki/File:Bradenton_Riverwalk_Tower_Plaza.jpg",
      license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    },
  },
  "venice": {
    name: "Venice",
    line: "Shark tooth hunting at Caspersen Beach, Venice Beach and a walkable downtown.",
    photo: {
      src: "/guides/picks/things-to-do-in-venice-florida/caspersen-beach-sunset-rocks.webp", width: 1400, height: 1036,
      alt: "Sunset over the rocks and sand at Caspersen Beach in Venice",
      credit: "Grendelkhan", creditHref: "https://commons.wikimedia.org/wiki/File:Sunset_at_Caspersen_Beach.jpg",
      license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    },
  },
});

export function stayArea(slug) {
  return Object.hasOwn(STAY_AREAS, slug) ? STAY_AREAS[slug] : null;
}

export function stayAreaParams() {
  return Object.keys(STAY_AREAS).map((area) => ({ area }));
}

// How many cards each section shows. Short on purpose: a guest on a phone wants
// a few strong options, not a directory.
export const STAY_SECTION_SIZE = Object.freeze({ "things-to-do": 6, restaurants: 6, beaches: 4 });

// The ?home= label a manager puts in the QR link. Free text from a URL, so it is
// reduced to plain letters, digits, spaces and a few safe marks, collapsed and
// capped. Anything else (markup, quotes, emoji, control characters) is dropped.
// Returns "" when nothing usable is left.
export function cleanHomeName(raw) {
  const s = String(raw == null ? "" : raw)
    .normalize("NFKC")
    .replace(/[^A-Za-z0-9 &.,'#\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 48)
    .trim();
  return /[A-Za-z0-9]/.test(s) ? s : "";
}
