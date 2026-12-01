// Photos for the NYE hub only. Match reviewed venue and archival photos by
// edition ID, including when an organizer listing has been folded into a
// curated record. Every illustrative photo is labeled on both card surfaces.
import { EDITORIAL_CONTEXT_PHOTOS } from "./editorialContextPhotos.js";
import { guidePickPhoto } from "./guidePickPhotos.js";
import { LICENSED_EVENT_COVERS } from "./licensedEventCovers.js";
import { NYE_CARD_PHOTOS } from "./newYearsEvePhotoAssets.js";

export const NYE_PHOTO_CONTEXT_LABELS = {
  venue: "Venue photo",
  archive: "Archive photo",
  illustration: "Illustrative photo",
};

const gallery = "florida-new-years-eve-2026";
const archivePhotos = {
  "jacksonville-riverfront-fireworks-2026": "Jacksonville New Year's Eve Fireworks",
  "jacksonville-new-year-s-eve-fireworks-2026": "Jacksonville New Year's Eve Fireworks",
  "st-augustine-light-up-the-night-2026": "Light Up the NIGHT! New Year's Eve Firework Show",
  "key-west-red-shoe-2026": "Key West New Year's Eve High Heel Shoe Drop",
  "key-west-red-shoe-drop-2026": "Key West New Year's Eve High Heel Shoe Drop",
};

const guideVenues = {
  "glazer-downtown-countdown-2026": ["tampa-bay-this-week-nov-22-2026", "Glazer Children's Museum Campsgiving"],
  "st-pete-pier-nye-2026": ["trending-in-florida-this-week-nov-2-2026", "Florida Fin Fest"],
  "nye-on-the-pier-st-petersburg-2026": ["trending-in-florida-this-week-nov-2-2026", "Florida Fin Fest"],
  tm_Z7r9jZ1A7P3Zx: ["tonights-move-tampa-september-12-2026", "The Mavericks"],
};

// Some experiences require a more specific fallback than their general rail.
// The card shows this as an illustrative photo even when sourced in Florida.
const eventIllustrations = {
  "floridarama-family-dance-party-2026": "balloons",
  "quantum-countdown-mosi-2026": "kids-science-exhibit-ball-run",
  "boca-sugar-sand-noon-years-eve-2026": "balloons",
  "skateworld-tampa-noon-years-eve-2026": "roller-skates",
  "eternal-nye-orlando-2026": "edm",
  "clearwater-sunset-to-sparkle-2026": "clearwater-pier-sunset",
  "sunset-to-sparkle-clearwater-beach-new-year-s-eve-celebration-2026": "clearwater-pier-sunset",
  "seaside-countdown-2026": "fireworks-gulf-beach-pier",
  "fort-lauderdale-downtown-countdown-2026": "outdoor-concert-lawn",
  "pensacola-angelenas-nye-dinner-2026": "pasta-dinner-candlelit",
  "lakeland-terrace-grille-nye-2026": "dinner",
  "countdown-miami-bayfront-park-2026": "fireworks-behind-palms",
  "tradition-square-nye-2026": "fireworks-crowd-silhouette",
  "pensacola-fish-house-nye-dinner-2026": "grilled-seafood-platter",
  "waterside-place-nye-2026": "outdoor-concert-lawn",
  "lighthouse-kitchen-nye-2026": "dinner",
  "mccurdys-adam-yenser-nye-2026": "microphone",
  "arnez-j-funny-bone-nye-2026": "theatre",
  "snappers-showtime-nye-2026": "microphone",
  "nye-tangerine-ball-drop-2026": "balloons",
  "st-augustine-first-coast-opera-nye-2026": "orchestra",
  "dunedin-hogmanay-2026": "microphone",
  "bradenton-alive-nye-2026": "outdoor-concert-lawn",
  "gainesville-downtown-countdown-2026": "edm",
  "fort-myers-river-district-nye-2026": "outdoor-concert-lawn",
  "miami-e11even-nye-2026": "edm",
  "red-star-latin-dance-nye-2026": "nye-party-confetti-champagne",
  "ocala-equestrian-manor-masquerade-2026": "nye-champagne-confetti-table",
  "thornton-park-nye-2026": "nye-party-confetti-champagne",
  "orchestra-miami-nye-2026": "orchestra",
  "nyelectric-tampa-2026": "nye-party-confetti-champagne",
  "saddlebrook-country-party-2026": "nye-party-confetti-champagne",
  "pensacola-midnight-masquerade-2026": "nye-champagne-confetti-table",
  "art-ovation-great-pineapple-luau-2026": "friends-cocktails-rooftop",
  "st-regis-longboat-key-midnight-2026": "cocktails",
  "westin-sarasota-nye-soiree-2026": "nye-champagne-confetti-table",
  "yacht-starship-nye-cruise-2026": "sunset-dinner-table-for-two",
  "pirate-water-taxi-fireworks-cruise-2026": "fireworks-crowd-silhouette",
  "lost-pearl-countdown-2026": "balloons",
  "costa-deste-nye-2026": "palm-over-pool",
  "discip-ritz-ybor-2026": "edm",
  "dorada-midnight-at-the-beach-2026": "sunset-dinner-table-for-two",
  "walt-disney-world-nye-2026": "orlando-fireworks",
  "ocala-genievieves-nye-dinner-2026": "pasta-dinner-candlelit",
  "ocala-stirrups-nye-dinner-2026": "steak-red-wine-dinner",
  "fort-myers-sbdac-rooftop-bash-2026": "friends-cocktails-rooftop",
  "destin-harborwalk-noon-countdown-2026": "balloons",
  "naples-cmon-rockin-noon-years-eve-2026": "balloons",
  tm_vvG1VZ_fhrT2GZ: "nye-party-confetti-champagne",
  tm_rZ7HnEZ1Af8KO0: "nye-champagne-confetti-table",
  tm_Z7r9jZ1AAAvbz: "edm",
  tm_rZ7HnEZ1Afuae7: "edm",
  tm_Z7r9jZ1AAZbk3: "outdoor-concert-lawn",
  tm_1AxZk44GkdbGAJW: "theatre",
  tm_vvG1VZ_3BntExf: "theatre",
};

const contextPhotos = new Map(EDITORIAL_CONTEXT_PHOTOS.map((photo) => [photo.key, photo]));

function creditedPhoto(photo, context) {
  if (!photo?.src?.startsWith("/") || !photo.alt || !photo.credit || !photo.creditHref || !photo.license) return null;
  const { src, alt, width, height, credit, creditHref, position } = photo;
  const resized = src.startsWith("/events/nye-2026/") && photo.license.startsWith("CC ");
  const attribution = credit + " · " + photo.license + (resized ? " (resized)" : "");
  return { src, alt, width, height, credit: attribution, creditHref, position, context };
}

function illustrationFor(card, id) {
  if (eventIllustrations[id]) return eventIllustrations[id];
  if (card.fireworks === true) {
    const beach = card.rails?.includes("beach") || /\bbeach\b/i.test(card.venue || "");
    return beach ? "fireworks-beach-palm-fronds" : "fireworks-crowd-silhouette";
  }
  if (card.kind === "concert") return "microphone";
  if (card.family === true || card.rails?.includes("family")) return "balloons";
  if (card.kind === "party") return "nye-party-confetti-champagne";
  return null;
}

export function nyeCardPhoto(card) {
  const id = card.editionPickId || card.id;
  const archive = archivePhotos[id];
  // Jacksonville's image depicts fireworks at the same downtown waterfront.
  // The source does not confirm that the picture is of a New Year's Eve show.
  if (archive) return creditedPhoto(guidePickPhoto(gallery, archive), id.startsWith("jacksonville") ? "venue" : "archive");

  const venue = Object.hasOwn(guideVenues, id) ? guideVenues[id] : null;
  if (venue) return creditedPhoto(guidePickPhoto(...venue), "venue");
  if (id === "tm_G5viZ_a034C8S") {
    const cover = LICENSED_EVENT_COVERS["cirque-dreams-holidaze-pensacola-2026"];
    const { src, credit, creditHref } = cover;
    return { src, credit, creditHref, alt: "The white facade and marquee of the Saenger Theatre in Pensacola", width: 1280, height: 853, context: "venue" };
  }

  const photo = NYE_CARD_PHOTOS[id];
  if (photo) return creditedPhoto(photo, "venue");
  const key = illustrationFor(card, id);
  return creditedPhoto(NYE_CARD_PHOTOS[key] || contextPhotos.get(key), "illustration");
}
