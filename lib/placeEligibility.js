// lib/placeEligibility.js — SERVER-ONLY, pure. THE single predicate for
// whether a /places/{id} page is DURABLY eligible to index.
//
// THE PROBLEM THIS CLOSES (2026-09-23 SEO recovery). isIndexable() used to
// require p.hasDetails, and hasDetails was true whenever a Google Place
// Details call had ever landed (skel && !cached -> getPlaceDetails, cached
// in the pd1| key for 30 days). That ties indexability to Google's cache
// clock: a page indexes when the cache happens to be warm and flips back to
// noindex the day it expires, with nothing about the PLACE having changed.
// Measured: 43% of sitemap place URLs were noindex on any given day, and
// the indexable set churned month to month with nothing but the cache TTL
// driving it.
//
// THE FIX. Indexability is now a function of content WAYFIND ITSELF HOLDS
// and controls the freshness of — an Atlas editorial card, a GUIDES pick's
// own researched blurb, or a verified wf_editorial_servable row — never of
// whatever Google happened to return on the last cache miss. Google Place
// Details may still ENRICH a rendered page (a nicer address, hours, a
// rating) when shouldCallGooglePlaceDetails() decides to spend a call for
// an indexed skeleton with no Atlas/guide copy, but it is NEVER an input to
// this predicate. Ratings, review counts, and a one-line hook/knownFor
// string are NOT "substantive text" either — a card with a rating and
// nothing else is a doorway page (Google's own definition, restated in
// lib/guidePlaceIndex.js next to GUIDE_DETAIL_MIN_BLURB_LEN), not real
// content.
//
// Pure: no fetches, no env, no fs. Every input is a plain value the caller
// (lib/atlasPlaceAllowlist.js mergePlacePage) already holds or has just
// fetched from Supabase.
import { guidePlaceHasSubstantiveDetail } from "./guidePlaceIndex.js";
import { creatorVideosFor } from "./creatorSignals.js";

// Minimum length for displaying verified editorial copy as a page description.
// Indexability below requires a higher substantive depth bar so thin 1-sentence
// summaries do not enter the sitemap or index.
export const EDITORIAL_DISPLAY_MIN_LEN = 80;

// Raised substantive copy floors (2026-12-07 SEO quality recovery):
// - Verified wf_editorial_servable rows must carry a multi-clause why_here
//   (>=160 chars) AND meaningful combined copy across why_here + local_tip +
//   best_time (>=220 chars) so 1-sentence generic summaries stay noindex.
// - Atlas editorial cards must carry a real description (>=110 chars) AND
//   combined visitor copy across description/vibe/standout/food/drink (>=180
//   chars, or a standalone >=160-char description).
// - Written Wayfind guide picks (guidePlaceHasSubstantiveDetail, >=80 chars)
//   and creator-featured non-chain spots (>=80 chars) remain preserved.
export const EDITORIAL_WHY_MIN_LEN = 160;
export const EDITORIAL_COPY_MIN_LEN = 220;
export const ATLAS_DESC_MIN_LEN = 110;
export const ATLAS_COPY_MIN_LEN = 180;
export const CREATOR_COPY_MIN_LEN = 80;

const str = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);
const finite = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);

function normBrandName(name) {
  return String(name || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2018\u2019`]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

// Exact-name matches for generic chains whose short token could otherwise appear
// inside legitimate local names (e.g. "Shell Key Preserve", "Green Turtle Shell").
const EXACT_NATIONAL_CHAIN_RX = /^(?:burlington|marriot|marriott|shell|chevron|exxon|mobil|bp|citgo|sunoco|goodwill|restore|gap)$/;

// National retail, big-box, grocery, pharmacy, hardware, fast-food, generic
// casual-dining chains, and highway/midscale hotel chains. Excluded from durable
// indexability UNLESS explicitly featured in a written Wayfind guide.
// Kept free of regex lookbehinds for Safari/browser-compat consistency.
const NATIONAL_CHAIN_PATTERNS = [
  // Big-box, grocery, pharmacy, discount, hardware, warehouse, office, auto, pet, beauty retail
  /\b(?:walmart|target|costco|sam'?s club|bj'?s wholesale(?:\s+club)?|walgreens|cvs(?:\s+pharmacy)?|rite aid|publix|winn-?dixie|aldi|trader joe'?s|whole foods(?:\s+market)?|sprouts farmers market|the fresh market|dollar general|dollar tree|family dollar|five below|big lots|ollie'?s bargain outlet)\b/,
  /\b(?:(?:the\s+)?home depot|lowe'?s(?:\s+home improvement)?|tractor supply(?:\s+co\.?)?|ace hardware|harbor freight|floor & decor|floor and decor|northern tool)\b/,
  /\b(?:best buy|staples|office depot|officemax|barnes & noble|barnes and noble|hobby lobby|michaels|joann|homegoods|t\.?j\.?\s*maxx|tj maxx|marshalls|ross dress for less|burlington(?:\s+coat factory)?|kohl'?s|macy'?s|dillard'?s|j\.?c\.?\s*penney|jcpenney|nordstrom rack|old navy|banana republic|h&m|forever 21|dick'?s sporting goods|academy sports|bass pro shops|petco|petsmart|ulta beauty|sephora|bath & body works|victoria'?s secret|total wine(?:\s*&\s*more)?|abc fine wine|goodwill\s+(?:bookstore|store|superstore|retail|donation))\b/,
  /\b(?:7-eleven|wawa|racetrac|circle k|speedway|love'?s travel stop|pilot travel center|autozone|advance auto parts|o'?reilly auto parts|napa auto parts|jiffy lube|valvoline|firestone complete auto|pep boys|goodyear auto)\b/,
  /\b(?:ups store|fedex office|planet fitness|la fitness|anytime fitness|crunch fitness|orangetheory|verizon|at&t store|t-mobile|xfinity store|bank of america|wells fargo|chase bank|pnc bank|td bank|truist|regions bank)\b/,
  // Fast-food, coffee/donut/ice-cream chains, generic sit-down & family chains
  /\b(?:mcdonald'?s|burger king|wendy'?s|taco bell|subway|chick-fil-a|chipotle(?:\s+mexican grill)?|panera(?:\s+bread)?|starbucks|dunkin'?(?:\s+donuts)?|dairy queen|kfc|kentucky fried chicken|popeyes|arby'?s|sonic drive-?in|five guys|shake shack|jersey mike'?s|jimmy john'?s|firehouse subs|panda express|domino'?s|pizza hut|papa john'?s|little caesars|jet'?s pizza|krispy kreme|baskin-?robbins|cold stone creamery|carvel|culver'?s|zaxby'?s|raising cane'?s|wingstop|el pollo loco|pollo tropical|checkers|rally'?s|hardee'?s|carl'?s jr\.?|jack in the box|white castle|in-n-out|whataburger|steak '?n shake|fuddruckers|freddy'?s frozen custard|tropical smoothie cafe|smoothie king|jamba juice|auntie anne'?s|cinnabon|dutch bros|caribou coffee|tim hortons|parlor doughnuts|mochinut)\b/,
  /\b(?:denny'?s|ihop|waffle house|cracker barrel|applebee'?s|chili'?s|olive garden|outback steakhouse|longhorn steakhouse|texas roadhouse|bonefish grill|carrabba'?s|golden corral|buffalo wild wings|red lobster|red robin|tgi fridays|ruby tuesday|bob evans|perkins|metro diner|the cheesecake factory|cheesecake factory|p\.?f\.?\s*chang'?s|hooters|twin peaks|miller'?s ale house|beef '?o'? brady'?s|glory days grill|bar louie|earls kitchen|moxies|tom'?s watch bar|sonny'?s bbq|mission bbq|crab du jour|kpot korean bbq|landry'?s seafood|oceanaire seafood|morton'?s the steakhouse|firebirds wood fired|bj'?s restaurant|yard house|california pizza kitchen|maggiano'?s|fleming'?s|ruth'?s chris|capital grille|seasons 52|cooper'?s hawk|bubba gump|first watch|another broken egg|keke'?s breakfast|eggs up grill|bowlero|sky zone|monkey joe'?s|dave & buster'?s|topgolf|main event|chuck e\.?\s*cheese|escapology|game show battle rooms)\b/,
  // Generic midscale / economy / highway hotel chains (keeps independent & destination FL resorts)
  /\b(?:holiday inn|hampton inn|fairfield(?:\s+inn)?|courtyard by marriott|springhill suites|towneplace suites|residence inn|la quinta|super 8|motel 6|red roof(?:\s+inn)?|americas best value inn|best western|comfort inn|comfort suites|quality inn|days inn|econo lodge|extended stay america|home2 suites|homewood suites|tru by hilton|hilton garden inn|doubletree|embassy suites|candlewood suites|staybridge suites|even hotel|voco\b|by ihg\b|wingate by wyndham|baymont|microtel|ramada|howard johnson|travelodge|sleep inn|mainstay suites|woodspring suites|suburban studios|four points by sheraton|aloft\b|moxy\b|novotel\b)\b/,
];

/**
 * True when `name` matches a generic national retail, fast-food, chain dining,
 * or midscale/economy hotel brand that should not dilute Florida destination
 * indexation unless explicitly featured in a written Wayfind guide.
 */
export function isNationalChainPlace(name) {
  const n = normBrandName(name);
  if (!n) return false;
  if (EXACT_NATIONAL_CHAIN_RX.test(n)) return true;
  return NATIONAL_CHAIN_PATTERNS.some((rx) => rx.test(n));
}

/**
 * Exact place_id check against the lean creator video registry (PASS 1 only;
 * never fuzzy name-matched).
 */
export function isCreatorFeaturedPlace(id) {
  const placeId = str(id);
  if (!placeId) return false;
  try {
    const videos = creatorVideosFor({ id: placeId });
    return Array.isArray(videos) && videos.length > 0;
  } catch {
    return false;
  }
}

function combinedCopyLength(parts) {
  const seen = new Set();
  const out = [];
  for (const raw of parts) {
    const s = str(raw);
    if (!s) continue;
    const key = s.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
  }
  return out.join(" ").length;
}

/**
 * Identity we can actually STATE: a real name, plus either coordinates or a
 * real street address. A rating and a Place ID are not identity — they are
 * metadata about a place whose location we may not even be able to print.
 */
export function hasStatableIdentity({ name, lat, lng, address } = {}) {
  if (!str(name)) return false;
  const hasLatLng = finite(lat) != null && finite(lng) != null;
  const hasAddress = !!str(address);
  return hasLatLng || hasAddress;
}

/**
 * At least one substantive, Wayfind-held text source:
 *   - guide      — a GUIDES pick's own blurb (>=80 chars via guidePlaceHasSubstantiveDetail).
 *   - creator    — a creator-featured spot carrying at least 80 chars of Atlas/editorial copy.
 *   - atlas      — a publish-ready Atlas card with >=ATLAS_DESC_MIN_LEN description AND
 *                  >=ATLAS_COPY_MIN_LEN combined visitor copy (or >=160-char description).
 *   - editorial  — a verified wf_editorial_servable row with why_here >=EDITORIAL_WHY_MIN_LEN
 *                  AND combined copy (why_here + local_tip + best_time) >=EDITORIAL_COPY_MIN_LEN.
 * Google Place Details (`d` in mergePlacePage) is deliberately NOT a
 * parameter here — see the module header.
 */
export function hasSubstantiveWayfindText({ id, atlas, guide, editorial, creatorFeatured } = {}) {
  if (guidePlaceHasSubstantiveDetail(guide)) return true;

  const atlasDesc = atlas ? str(atlas.description) : null;
  const editorialWhy = editorial ? str(editorial.why_here) : null;
  const featuredByCreator = typeof creatorFeatured === "boolean" ? creatorFeatured : isCreatorFeaturedPlace(id);

  if (featuredByCreator) {
    if (atlasDesc && atlasDesc.length >= CREATOR_COPY_MIN_LEN) return true;
    if (editorialWhy && editorialWhy.length >= CREATOR_COPY_MIN_LEN) return true;
  }

  if (atlasDesc && atlasDesc.length >= ATLAS_DESC_MIN_LEN) {
    const totalAtlasLen = combinedCopyLength([
      atlasDesc,
      atlas.vibeCheck,
      atlas.standout,
      atlas.foodMove,
      atlas.drinkMove,
    ]);
    if (totalAtlasLen >= ATLAS_COPY_MIN_LEN || atlasDesc.length >= EDITORIAL_WHY_MIN_LEN) return true;
  }

  if (editorialWhy && editorialWhy.length >= EDITORIAL_WHY_MIN_LEN) {
    const totalEditorialLen = combinedCopyLength([
      editorialWhy,
      editorial.local_tip,
      editorial.best_time,
    ]);
    if (totalEditorialLen >= EDITORIAL_COPY_MIN_LEN) return true;
  }

  return false;
}

const PROMO_FREEBIE_GUIDE_RX = /(?:^|-)freebies(?:-|$)/i;

/**
 * True when a written Wayfind editorial guide feature legitimately exempts a
 * national chain from chain pruning. Promo/coupon freebie roundups (e.g.
 * birthday-freebies-*) list chain deals rather than destination reviews and do
 * not promote generic chain locations (Dairy Queen, Olive Garden, Chili's, etc.)
 * into durable /places indexation.
 */
export function guideExemptsChain(guide) {
  if (!guidePlaceHasSubstantiveDetail(guide)) return false;
  const slug = str(guide.guideSlug || guide.slug);
  if (slug && PROMO_FREEBIE_GUIDE_RX.test(slug)) return false;
  return true;
}

/**
 * THE predicate. A /places/{id} page is durably eligible to index only when:
 *   1. We can state where/what it is (name + coords or address),
 *   2. It is NOT a generic national retail/fast-food/chain hotel brand
 *      (unless explicitly featured in a written editorial Wayfind guide), AND
 *   3. We hold substantive Wayfind copy about it — never a Google cache alone,
 *      never a rating alone, and never a 1-sentence generic stub.
 */
export function placeDurableEligibility({ id, name, lat, lng, address, atlas, guide, editorial, creatorFeatured } = {}) {
  if (!hasStatableIdentity({ name, lat, lng, address })) return false;
  if (isNationalChainPlace(name) && !guideExemptsChain(guide)) return false;
  return hasSubstantiveWayfindText({ id, atlas, guide, editorial, creatorFeatured });
}
