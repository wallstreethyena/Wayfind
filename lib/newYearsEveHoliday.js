// Server-side adapter from the trusted NYE model to the shared holiday cards.
import { eventPhotos } from "./eventPhotos.js";
import { guidePickPhoto } from "./guidePickPhotos.js";
import { EDITORIAL_CONTEXT_PHOTOS } from "./editorialContextPhotos.js";
import { withLicensedEventCover } from "./licensedEventCovers.js";
import { safeUrl } from "./links.js";
import { NYE_HUB_PATH } from "./newYearsEve.js";

const guideSlug = "florida-new-years-eve-2026";
const guidePhotos = new Map([
  ["Jacksonville|Jacksonville New Year's Eve Fireworks", "Jacksonville New Year's Eve Fireworks"],
  ["St. Augustine Beach|Light Up the NIGHT! New Year's Eve Firework Show", "Light Up the NIGHT! New Year's Eve Firework Show"],
  ["Key West|New Year's Eve Red Shoe Drop", "Key West New Year's Eve High Heel Shoe Drop"],
]);

const kindLabels = {
  concert: "Live music",
  party: "Party",
  show: "Show",
  sports: "Sports",
};
const affiliateRedirect = /^\/api\/(commerce|ticketmaster|viator|stubhub)\/go\?/;
const familyWords = /\b(?:kids?|children|families|family[ -](?:friendly|countdown|celebration))\b/i;
const adultsOnly = /\b(?:18|21)\+|\badults[ -]only\b/i;

// Lead with distinctive Dec 31 plans across markets and visit types. No
// price, commission or unverified availability signal enters the order.
const featuredIds = [
  "tm_vvG1VZ_fhrT2GZ",   // Two Friends, Tampa
  "tm_rZ7HnEZ1Af8KO0",  // David Guetta, Miami Beach
  "tm_1AeFZ_3GknHG7xp", // WJRR's Heavy New Year, Orlando
  "tm_vvG1VZ_pw6T71V",  // Hollywood Nights, Hallandale Beach
  "tm_1AxZkfNGkdEJMBN", // Jacksonville's New Year's celebration
  "tm_G5viZ_a034C8S",   // Pensacola Symphony
  "tm_vvG1VZ_2pqE7y9", // Straight No Chaser, Fort Pierce
  "tm_Z7r9jZ1A7-_vU",   // Blue Man Group, Orlando
];

const featuredIllustrations = new Map([
  ["tm_vvG1VZ_fhrT2GZ", "nye-party-confetti-champagne"],
  ["tm_rZ7HnEZ1Af8KO0", "nye-champagne-confetti-table"],
]);

function featurePhoto(row) {
  if (row.photos.length) return row;
  const key = featuredIllustrations.get(row.id);
  const photo = key ? EDITORIAL_CONTEXT_PHOTOS.find((item) => item.key === key) : null;
  if (!photo?.creditHref || !photo.license || !photo.src) return row;
  const { src, alt, width, height, credit, creditHref } = photo;
  return { ...row, photos: [{ src, alt, width, height, credit, creditHref, context: "illustration" }] };
}

function httpsUrl(value) {
  const href = safeUrl(value);
  return href?.startsWith("https://") ? href : null;
}

function ticketAction(ticket) {
  if (!ticket?.label) return null;
  const sponsored = String(ticket.rel || "").split(/\s+/).includes("sponsored");
  if (sponsored && affiliateRedirect.test(ticket.href)) {
    return {
      kind: "affiliate",
      href: ticket.href,
      label: ticket.label,
      via: ticket.seller ? "Tickets at " + ticket.seller : "Partner tickets",
    };
  }
  const href = !sponsored && httpsUrl(ticket.href);
  return href ? {
    kind: "organizer",
    href,
    label: ticket.label,
    via: ticket.seller ? "Official booking at " + ticket.seller : "Official organizer tickets",
  } : null;
}

function ticketPrice(label) {
  if (label === "Free") return { kind: "free", text: label };
  const fromPrice = /^From (\$[0-9,.]+)$/.exec(label || "");
  if (fromPrice) return { kind: "from", text: fromPrice[1] };
  return label ? { kind: "note", text: label } : null;
}

function dateLabel(card) {
  // Visit Jacksonville confirms midnight entering Jan 1, 2027. The event
  // still belongs with Dec 31 plans. Leave any later verified time intact.
  if (card.source === "curated" && card.id === "jacksonville-new-year-s-eve-fireworks-2026"
    && card.jsonLd?.startDate?.slice(0, 10) === "2026-12-31" && !card.centralTime
    && (!card.time || card.time === "00:00")) {
    return "Thu, Dec 31 · Midnight ET entering Jan 1";
  }
  return card.centralTime && card.time ? card.when + " Central" : card.when;
}

function approvedCuratedPhotos(row) {
  if (!row) return [];
  const shots = eventPhotos(row.event_id);
  if (shots) {
    const bySource = new Map([shots.hero, ...shots.photos].filter(Boolean).map((photo) => [photo.src, photo]));
    return [...bySource.values()].map((photo) => ({
      src: photo.src,
      alt: photo.alt,
      width: photo.w,
      height: photo.h,
      credit: shots.credit,
      creditHref: shots.creditUrl,
      context: "event",
    }));
  }
  // Use the same reviewed, exact-ID cover registry as the event detail page.
  // A database hero by itself supplies neither publication rights nor credit.
  const cover = withLicensedEventCover({ event_id: row.event_id });
  if (!cover.hero_image || !cover.photoAttr || !cover.photoAttrHref) return [];
  return [{
    src: cover.hero_image,
    alt: cover.image_alt,
    credit: cover.photoAttr,
    creditHref: cover.photoAttrHref,
    context: cover.hero_image_kind,
  }];
}

// The guide's licensed photos give context for the matching celebration.
function reviewedGuidePhoto(card) {
  const pick = guidePhotos.get(card.city + "|" + card.name);
  if (!pick) return [];
  const photo = guidePickPhoto(guideSlug, pick);
  if (!photo?.src || !photo.credit || !photo.creditHref || !photo.license) return [];
  return [{
    src: photo.src,
    alt: photo.alt,
    width: photo.width,
    height: photo.height,
    credit: photo.credit + " · " + photo.license,
    creditHref: photo.creditHref,
    caption: photo.caption,
    license: photo.license,
    licenseUrl: photo.licenseUrl,
    modificationNotice: photo.modificationNotice,
    context: "venue",
  }];
}

export function nyeHolidayTicketRows(model, { curatedRows = [] } = {}) {
  const curatedById = new Map(curatedRows.map((row) => [row.event_id, row]));
  return (model?.all || []).map((card) => {
    const curated = card.source === "curated" ? curatedById.get(card.id) : null;
    const audience = curated?.audience;
    const kind = card.kind || "event";
    const text = [card.name, card.hook, card.price].filter(Boolean).join(" ");
    const family = !adultsOnly.test(text) && (
      card.family === true || card.rails?.includes("family") === true
      || audience?.includes("families") === true || familyWords.test(text)
    );
    const isFree = card.price === "Free";
    const fireworks = card.fireworks === true;
    const chip = fireworks ? "Fireworks" : family ? "Family countdown" : kindLabels[kind] || "New Year's Eve";
    const cta = ticketAction(card.ticket);
    const geo = card.jsonLd?.location?.geo;
    const hasGeo = Number.isFinite(geo?.latitude) && Number.isFinite(geo?.longitude);
    const curatedPhotos = approvedCuratedPhotos(curated);
    return {
      id: card.id,
      name: card.name,
      chip,
      pitch: card.hook || null,
      when: dateLabel(card),
      city: card.city,
      venue: card.venue,
      price: ticketPrice(card.price) || (cta ? { kind: "note", text: "See price on the ticket page" } : null),
      photos: curatedPhotos.length ? curatedPhotos : reviewedGuidePhoto(card),
      placeholder: { label: chip },
      cta,
      eventHref: card.detailHref,
      sourceHref: httpsUrl(card.officialHref),
      shareHref: card.detailHref || NYE_HUB_PATH + "#nye-" + encodeURIComponent(card.id),
      isPlace: false,
      regionId: card.region || "elsewhere",
      fireworks,
      family,
      isFree,
      kind,
      lat: hasGeo ? geo.latitude : null,
      lng: hasGeo ? geo.longitude : null,
    };
  });
}

export function nyeHolidayFeatured(rows) {
  const affiliate = rows.filter((row) => row.cta?.kind === "affiliate" && !row.isFree);
  const byId = new Map(affiliate.map((row) => [row.id, row]));
  const chosen = featuredIds.map((id) => byId.get(id)).filter(Boolean);
  const picked = new Set(chosen.map((row) => row.id));
  return [...chosen, ...affiliate.filter((row) => !picked.has(row.id))].slice(0, 8).map(featurePhoto);
}
