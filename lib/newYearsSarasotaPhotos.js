import { guidePickPhoto } from "./guidePickPhotos.js";

const base = "/events/nye-2026/sarasota-bradenton/";
const photos = new Map([
  // Organizer and venue photo usage approved for the regional guide, with linked credit.
  // The City of Sarasota event page embeds /files/assets/city/v/1/parks-amp-rec/images/pineapple-drop.png.
  ["sarasota-pineapple-drop-2026", {
    src: base + "pineapple-drop.webp",
    width: 1200,
    height: 608,
    alt: "An illuminated pineapple above a downtown Sarasota crowd at night",
    caption: "The Pineapple Drop in downtown Sarasota during a previous New Year’s Eve.",
    credit: "City of Sarasota",
    creditHref: "https://www.sarasotafl.gov/Events-directory/Downtown-Sarasota-New-Years-Eve-Pineapple-Drop",
  }],
  // Photo on the theatre's own venue page, /images/our-theatre.jpg.
  ["mccurdys-adam-yenser-nye-2026", {
    src: base + "mccurdys-comedy-theatre.webp",
    width: 827,
    height: 500,
    alt: "A blue-curtained comedy stage with cabaret tables and chairs in front",
    caption: "Inside McCurdy’s Comedy Theatre in Sarasota.",
    credit: "McCurdy’s Comedy Theatre",
    creditHref: "https://www.mccurdyscomedy.com/theatre/",
  }],
  ["utc-nye-2026", guidePickPhoto("trending-in-florida-this-week-nov-17-2026", "Holidays at UTC")],
  // Photo from the organizer's 2026 event page, /wp-content/uploads/2024/09/NYE_1.jpeg.
  ["waterside-place-nye-2026", {
    src: base + "waterside-nye.webp",
    width: 1047,
    height: 755,
    alt: "Drones spell Happy New Year above the illuminated lakefront at Waterside Place",
    caption: "A previous New Year’s Eve drone show over Waterside Place.",
    credit: "Lakewood Ranch",
    creditHref: "https://lakewoodranch.com/event/new-years-eve/",
  }],
  ["selby-gardens-nye-gala-2026", guidePickPhoto("florida-holiday-nights-out-2026", "Lights in Bloom at Selby Gardens")],
  ["sharkys-beach-bash-2026", {
    ...guidePickPhoto("gulf-coast-brunch-and-date-night", "Fins At Sharky's"),
    caption: "Sharky’s on the Pier at sunset on the Venice Fishing Pier.",
  }],
  // Photo from the organizer gallery, 20231123_060802967_iOS.jpg, with Old Main Street businesses in view.
  ["bradenton-alive-nye-2026", {
    src: base + "bradenton-alive-old-main.webp",
    width: 1200,
    height: 900,
    alt: "A crowd stands between the streetfront bars and a lit outdoor stage on Old Main Street",
    caption: "A past Bradenton Alive street concert on Old Main Street.",
    credit: "Bradenton Alive",
    creditHref: "https://bradenton-alive.com/gallery",
    position: "50% 43%",
  }],
  // Official Perspective Rooftop venue image from the property page's photo and metadata.
  ["art-ovation-great-pineapple-luau-2026", {
    src: base + "art-ovation-rooftop.webp",
    width: 1280,
    height: 585,
    alt: "Lit rooftop bar, terrace tables and umbrellas at dusk in downtown Sarasota",
    caption: "Perspective Rooftop Pool Bar at Art Ovation Hotel.",
    credit: "Art Ovation Hotel",
    creditHref: "https://www.artovationhotel.com/dining/perspective-rooftop",
  }],
  // Venue press photo from Marriott's October 2024 opening announcement, PR Newswire asset 2537206.
  ["st-regis-longboat-key-midnight-2026", {
    src: base + "st-regis-longboat-key.webp",
    width: 1280,
    height: 958,
    alt: "Aerial view of the beachfront St. Regis resort on Longboat Key",
    caption: "The St. Regis Longboat Key Resort from above. The celebration takes place inside the St. Regis Bar.",
    credit: "The St. Regis Longboat Key Resort",
    creditHref: "https://www.prnewswire.com/news-releases/st-regis-hotels--resorts-unveils-bold-new-vision-for-luxury-resorts-with-the-st-regis-longboat-key-a-milestone-arrival-on-floridas-gulf-coast-302283186.html",
  }],
  ["westin-sarasota-nye-soiree-2026", {
    src: base + "westin-bayfront-context.webp",
    width: 1280,
    height: 558,
    alt: "A high view across downtown Sarasota and the bayfront at sunset",
    caption: "Sarasota’s bayfront near the Westin, photographed at sunset.",
    credit: "Oleg Yunakov",
    creditHref: "https://commons.wikimedia.org/wiki/File:Sunset_view_over_Downtown_Sarasota_and_the_Bayfront.jpg",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    modificationNotice: "Resized and converted to WebP. The adaptation is available under the same license.",
    position: "64% 50%",
  }],
]);

export function nyeSarasotaPhoto(card) {
  return photos.get(card.editionPickId || card.id) || null;
}
