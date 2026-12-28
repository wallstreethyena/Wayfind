// lib/stayCityPhotos.js — the photo on a "Where to stay" trip base card
// (owner 2026-12-24 on the Valentine's box: "this looks weird", a wall of the
// same two buttons with no pictures).
//
// A trip base card is about the city itself (stay in Orlando, stay in Tampa),
// so its photo is a reviewed, rights-cleared photograph OF THAT CITY from
// lib/editorialContextPhotos.js, whose locationRestriction names the same
// place. It never stands in for an event or a venue, and a base with no such
// photo gets the designed tile in app/components/StayCityPicks.js, never a
// picture of somewhere else (CLAUDE.md, "No stand in photo on any card").
// Credits go through lib/shortPhotoCredit.js and sit at the bottom of the photo.
// 2026-12-25: a Creative Commons credit links the author to the source page and
// the licence to its deed, and says "Adapted" (the change note is its title),
// because CC BY and BY-SA ask for all three. Miami is the city itself
// (downtown and Bayfront Park), never the Miami Beach photo.
import { EDITORIAL_CONTEXT_PHOTOS } from "./editorialContextPhotos.js";
import { shortPhotoCredit } from "./shortPhotoCredit.js";
import { publicPhotoLicense } from "./publicPhotoLicense.js";

// base id -> [editorial photo key, the place its locationRestriction must name]
export const STAY_CITY_PHOTO_KEYS = Object.freeze({
  orlando: ["orlando-city", "Orlando"],
  tampa: ["tampa-riverwalk-context", "Tampa"],
  "st-petersburg": ["st-pete-pier-context", "St. Pete"],
  sarasota: ["sarasota-beach", "Sarasota"],
  miami: ["miami-downtown-bayfront", "Miami"],
  "miami-beach": ["miami-beach-context", "Miami"],
  "clearwater-beach": ["clearwater-beach", "Clearwater"],
  naples: ["naples-pier-sunset", "Naples"],
});

const BY_KEY = new Map(EDITORIAL_CONTEXT_PHOTOS.map((p) => [p.key, p]));

/**
 * The reviewed photo of a trip base city, or null (the card draws its tile).
 * @returns {{ src: string, width: number, height: number, alt: string, credit: string, author: string, authorHref: string, license: string, licenseHref: string, adapted: string, position: string } | null}
 */
export function stayCityPhoto(baseId) {
  const entry = Object.hasOwn(STAY_CITY_PHOTO_KEYS, String(baseId || "")) ? STAY_CITY_PHOTO_KEYS[baseId] : null;
  if (!entry) return null;
  const [key, place] = entry;
  const p = BY_KEY.get(key);
  // The photo must still be a reviewed photo of this exact city with a licence.
  if (!p || p.locationRestriction !== place || !p.src || !p.license || !p.credit) return null;
  const license = publicPhotoLicense(p.license);
  return Object.freeze({
    src: p.src,
    width: p.width,
    height: p.height,
    alt: p.alt,
    credit: shortPhotoCredit(p.credit, { license: p.license }),
    // The parts of the linked credit: author -> source page, licence -> deed.
    author: shortPhotoCredit(p.credit, { linked: Boolean(httpsUrl(p.creditHref)) }),
    authorHref: httpsUrl(p.creditHref),
    license,
    licenseHref: license ? httpsUrl(p.licenseUrl) : "",
    adapted: license && p.modificationNotice ? String(p.modificationNotice).trim() : "",
    position: p.position || "50% 50%",
  });
}

function httpsUrl(value) {
  try {
    const u = new URL(String(value || ""));
    return u.protocol === "https:" ? u.href : "";
  } catch {
    return "";
  }
}
