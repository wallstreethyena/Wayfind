// v5.07 — Wayfind Coupons. Owner-curated local deals: Gabe loads coupons here
// (through Claude) and they appear on the Coupons tab immediately on the next
// release. The tab ALSO merges rows from the Supabase `offers` table, so
// deals can be added from the dashboard without a deploy. Editorial rules,
// same as everything else on Wayfind: REAL offers only — never invent a code,
// a discount, or an expiration. An expired coupon disappears on its own.
//
// Shape:
//   id       — stable unique id ("cpn-" + slug). Saved coupons key off this.
//   business — the place offering the deal (shown big on the card)
//   title    — the deal itself ("10% off any two entrées")
//   details  — fine print worth knowing (optional)
//   code     — the code to show/copy at checkout (optional — some deals are
//              "mention Wayfind" or link-only)
//   url      — where to redeem/claim online (optional; opens in a NEW tab —
//              affiliate links welcome, tracking params included)
//   expires  — "YYYY-MM-DD" (optional; the card auto-hides after this date)
//   area     — town label so users know where it applies (optional)
//
// v6.17 additions (deals lifecycle, July 2026):
//   intents  — mood/experience keys (EXPERIENCES ids in app/home.js, e.g.
//              "outdoors", "familyfun") this deal surfaces under. Powers the
//              deals strip on those list pages. Optional.
//   match    — place-name variants Google may return, so the 🏷️ pill can
//              attach to the matching place card. Optional.
// Every deal here also lives in the project registry
// (claude/wayfind-deals-registry.md) with a scheduled deletion reminder —
// the code auto-hides on expiry; the robots clean up the data.
import { publicCouponExpiry } from "./couponDates.js";
import { siteTodayStr } from "./siteTime.js";
import { commerceHref } from "./commerce.js";
import { CLIPP_MARKETS, CLIPP_MERCHANT_OFFERS, CLIPP_LAST_MANUAL_AUDIT_AT } from "./clippOffers.js";
import { CITYPASS_MARKETS } from "./cityPassOffers.js";
import { PARTNER_DEAL_COUPONS } from "./partnerDeals.js";
import {
  isBlockedPartnerOffer,
  applyRuntimePartnerQuarantine,
  _CLIPP_OVERLAYS,
} from "./partnerOfferHolds.js";

// ── Clipp dining deals (2026-07-29) ─────────────────────────────────────────
// The first DINING monetization on the site. Everything above earns on tickets,
// tours, hotels and attractions; PostHog says real users open cafes, bakeries and
// kid spots, almost none of which are ticketed inventory. Clipp (formerly Local
// Flavor, via CJ, 12% on the sale) sells prepaid restaurant certificates and free
// coupons in exactly those categories.
//
// These two cards are the CITY-PAGE entries — the whole verified market, not a
// per-merchant offer. Per-merchant matching needs an inventory read clipp.com
// blocks to every non-browser fetcher, so it is deliberately not attempted here.
//
// The url goes through commerceHref → /api/commerce/go, NEVER a clipp.com URL:
// lib/commerce.js rule 2 is that the UI never constructs a partner URL, and the
// route is what guarantees no clipp.com destination leaves without our PID.
//
// `expires` is the next-but-one Monday so the weekly deals audit has to look at
// the card and re-verify rather than let it ride — the same convention the Viator
// special offers below use, and the reason is the same: Clipp's inventory rotates
// weekly and neither the page nor CJ publishes an end date. The card auto-hides on
// its own if the audit does not happen, which is the safe direction.
// 2026-08-11 audit: the tripwire fired (guard check-guide-deal-cards went red
// when this date lapsed — working as designed). Re-checked the same day:
// clipp.com/states/fl/cities/sarasota answers HTTP 200 with the live deals
// page shell; tampa 403s a non-browser fetcher, which is Clipp's documented
// bot-blocking, not an outage. Owner: give the four city pages a 60-second
// browser look before 08-24 — the card auto-hides again then if nobody does.
// RENEWED 2026-08-23, a day before it would have lapsed. All four city pages
// were opened in a real browser: tampa / sarasota / bradenton / orlando each
// answered HTTP 200 with live certificate inventory on the page. Renewing this
// one also keeps the Tampa summer guide's dealCards resolvable — that guide
// references cpn-clipp-fl-tampa, and check-guide-deal-cards would have failed
// every build from Aug 25 the way the Adventure Island card just did (#911).
// 2026-09-01 audit: all four first-party city pages (Sarasota, Bradenton,
// Tampa, Orlando) remain indexed with live local-deals inventory. Keep this a
// short fuse: the next release audit must re-check the market pages instead of
// turning a rotating catalogue into a permanent promise.
// 2026-09-15: the fuse fired on schedule (main went red on check-guide-deal-
// cards the morning after 09-14 — working as designed, and it also silently
// re-pointed the Sarasota half-price guide's primary CTA at an untracked
// geckosgrill.com URL, which is the second reason the guard exists). Re-audited
// the same morning in a real browser, all four city pages: each renders ITS
// OWN city-tagged certificate inventory with prices, not the geo-defaulted
// feed — Sarasota (Five-O Donut, Clean Eatz, Armageddon Laser Tag…), Tampa
// (Brown Bag Coffee, Barrio, Tico's Bakery…), Bradenton (Orange Blossom
// Coffee, Peach Cobbler Factory, El Warike…), Orlando (Vicky Bakery, Three
// Point Bowling, Blue Coast Burrito…). Next-but-one Monday, same convention.
// 2026-09-29: the fuse fired on schedule again (main red on check-guide-deal-
// cards the morning after 09-28; it also blocked every production deploy,
// since Vercel runs the same suite). Re-audited the same morning in a real
// browser (Playwright/Chromium), all four city pages HTTP 200 with priced
// inventory: Sarasota (Five-O Donut, Clean Eatz, Armageddon Laser Tag, Rodizio
// Grill Sarasota…), Bradenton (El Warike, Peach Cobbler Factory, T4 KartPlex…),
// Tampa (Barrio, Tico's Bakery, Pacific Counter - Downtown Tampa…), Orlando
// (Vicky Bakery, Blue Coast Burrito - Orlando, Aloma Bowling…). Tampa/Orlando
// share only 5-10 of ~39 merchant names with the other markets — city-tagged
// feeds, not a geo default; Sarasota/Bradenton overlap as one metro, as on
// 09-15. Next-but-one Monday, same convention.
// 2026-10-13: the fuse lapsed on schedule after 10-12. Re-audited the same day in the built-in
// browser (a real session; same-origin fetch of each page), all four city pages HTTP 200 with
// priced, city-tagged inventory: Sarasota (35 deals: Five-O Donut Co, Armageddon Laser Tag,
// Clean Eatz...), Bradenton (36: Orange Blossom Coffee, Peach Cobbler Factory, El Warike...),
// Tampa (36: Brown Bag Coffee, Barrio, Tico's Bakery...), Orlando (35: Three Point Bowling,
// Blue Coast Burrito, Dave & Buster's...). Next-but-one Monday, same convention.
// 2026-10-20: re-audited six days BEFORE the fuse (first renewal that did not lapse). Claude in
// Chrome, same-origin fetch from a real session: Sarasota, Bradenton, Tampa, Orlando all HTTP 200
// with 36 priced, city-tagged offers each (Sarasota: Five-O Donut Co, Armageddon Laser Tag, Clean
// Eatz; Bradenton: Orange Blossom Coffee, Peach Cobbler Factory, El Warike; Tampa: Brown Bag Coffee,
// Barrio, Tico's Bakery; Orlando: Vicky Bakery, Three Point Bowling...). Next-but-one Monday.
// 2026-10-28: re-audited five days BEFORE the fuse from the owner's built-in browser (same-origin
// fetch): Sarasota 69, Bradenton 72, Tampa 75, Orlando 63 priced offers, all HTTP 200. Next-but-one Monday.
// 2026-11-03: re-audited six days BEFORE the fuse from the owner's Chrome (Claude in Chrome, same-origin fetch
// with the session's cookies): Sarasota, Bradenton, Tampa, Orlando all HTTP 200 with priced, city-tagged
// inventory (382 / 384 / 404 / 338 price strings on the page). Next-but-one Monday.
// 2026-11-04: box browser check. All 4 city pages (sarasota, bradenton, tampa, orlando) returned HTTP 200
// and showed about 36 offers each on the first batch. All 36 merchant certificates were live with Add to Cart
// and Buy Now; none sold out; no slug changes.
// 2026-11-05 (Thursday): re-audited again before merge from the owner's Chrome, same method: Sarasota 384,
// Bradenton 384, Tampa 398, Orlando 371 price strings, all HTTP 200, no redirect. Next-but-one Monday is still 11-16.
// 2026-11-10 (Tuesday): re-audited six days BEFORE the fuse from the box's headed Chrome (bare curl gets the
// Akamai 403): https://www.clipp.com/states/fl/cities/{sarasota,bradenton,tampa,orlando} all HTTP 200, no
// redirect, with city-tagged priced inventory on page 1 (36 / 36 / 36 / 29 offers; Tampa: Brown Bag Coffee,
// Barrio, Tico's Bakery...). Clipp still publishes no end date, so this is the re-audit fuse: next-but-one Monday.
// 2026-11-18 manual Chrome check (verificationMode: "manual"; CLIPP_AUDIT_EXPIRY = "2026-11-23" NOT extended):
// All 4 city pages HTTP 200 with live priced inventory; 33 of 35 merchant certificates HTTP 200 ACTIVE;
// Marco's Pizza - Riverview (12853657) moved to QUARANTINED_CLIPP_OFFERS ("Sold Out for Now").
// 2026-11-20 headed Chrome re-audit (3 days before the 11-23 fuse): all 4 city pages HTTP 200 with
// live priced inventory; 32 of 33 merchant certificates HTTP 200 ACTIVE with Add to Cart / Buy Now;
// 4th Street Pizza (12869854, "Almost Gone" on 11-18) moved to QUARANTINED_CLIPP_OFFERS ("Sold Out for Now").
// Next-but-one Monday: 2026-12-07.
// 2026-12-01 headed browser re-audit (6 days before the 12-07 fuse, 13:00 UTC): all 4 city pages
// HTTP 200 with live priced inventory (Sarasota 36, Bradenton 36, Tampa 36, Orlando 30).
// 30 of 32 merchant certificates HTTP 200 ACTIVE with Add to Cart, Buy Now, and Send as a Gift.
// The Poke Company (12869690) and Marco's Pizza - Lithia (12853410) moved to QUARANTINED_CLIPP_OFFERS
// ("Sold Out" / "Sold Out for Now"). Pizza Kitchen (12875835), Marco's Pizza - Riverview (12853657),
// and 4th Street Pizza (12869854) were rechecked and remain sold out. Audit fuse: 2026-12-21.
// 2026-12-20 Chrome re-audit (owner's Mac, same-origin fetch, 02:15 UTC; 1 day before the 12-21 fuse):
// all 4 city pages HTTP 200, no redirect, 36 city-tagged offers each (Sarasota: Five-O Donut Co,
// Armageddon Laser Tag; Bradenton: Orange Blossom Coffee, El Warike; Tampa: Brown Bag Coffee, Chez Leon;
// Orlando: Vicky Bakery, Three Point Bowling). Next-but-one Monday: 2027-01-04.
// 2026-12-24 direct headed Chrome (23:40 UTC): each exact city catalog showed priced inventory;
// Sarasota, Bradenton, Tampa 36 deal links each; Orlando 33 deal links and 3 coupon links.
// Jan 4 is still the next-but-one Monday review fuse, not a merchant sale expiration.
export const CLIPP_AUDIT_EXPIRY = "2027-01-04";
// ── the owner's curated dining photography (2026-08-01) ─────────────────────
// Real photographs, 1600x1067 (exactly the card band's 3:2), EXIF stripped,
// subject weighted off-centre so the seal and title have somewhere to sit.
//
// THESE REPLACE GENERATED ART. The previous Sarasota banner was
// /cards/where-to-eat.jpg, one of a set of five 1200x630 images with a neon
// map-pin graphic baked in and a dark right third — Open Graph share cards, not
// card art. That set is 1.90:1, so it was also being cover-cropped into a 3:2
// band. Every asset here is 1.50:1 and needs no crop.
//
// WHY THIS SET IS FOR CITY-MARKET CARDS ONLY. A Clipp city card is one card
// standing for a whole market (36 merchants behind it), so there is no single
// merchant to photograph — the merchant-photo rule cannot reach it, and forcing
// it would strip the image. A card for ONE venue must use that venue's own
// Google photo_ref instead; these are not a substitute for that.
const CLIPP_DINING_ART = Object.freeze([
  "/cards/coupon-dining-group-restaurant.jpeg",
  "/cards/coupon-dining-outdoor-table.jpeg",
  "/cards/coupon-dining-cafe-solo.jpeg",
  "/cards/coupon-dining-pizza-couple.jpeg",
  "/cards/coupon-dining-dessert-couple.jpeg",
]);

// FNV-1a, 32-bit. Not for security — just a cheap, stable, well-mixed integer so
// that different ids start at different photos instead of clustering.
function fnv1a(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < String(s).length; i++) {
    h ^= String(s).charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/**
 * Assign one photo per market, DETERMINISTICALLY AND DISTINCTLY.
 *
 * The owner's requirement has two halves: the cards must not "all look the same
 * all the time", and a given card must not shuffle between renders. So this is a
 * pure function of the id set — no Math.random, no Date, no wall-clock anything.
 *
 * WHY NOT A PLAIN `hash % 5`. That is what this started as, and it is stable and
 * insertion-proof, but measured against the real ids it produced only TWO distinct
 * photos across four markets — Sarasota and Bradenton identical, Tampa and Orlando
 * identical. Adjacent money cards wearing the same photograph is precisely the
 * "all look the same" the owner was objecting to, so a bare hash fails the actual
 * requirement while passing a naive reading of it.
 *
 * So: hash gives each market a PREFERRED photo, then a linear probe takes the next
 * free one when two markets want the same. Iteration is over SORTED ids, which is
 * what keeps the result stable — the assignment depends only on the set of ids, not
 * on their order in CLIPP_MARKETS, so re-ordering that array changes nothing.
 *
 * THE TRADE-OFF, STATED: probing means adding a market CAN move another market's
 * photo. That is a real cost, and it is the right way round — distinctness is what
 * the owner can see on the rail; insertion-stability is a maintenance nicety. With
 * more markets than photos the probe wraps and reuse resumes, which is unavoidable
 * and still deterministic.
 */
export function clippArtAssignment(offerIds) {
  const ids = [...new Set((offerIds || []).map(String))].sort();
  const n = CLIPP_DINING_ART.length;
  const out = new Map();
  const used = new Set();
  for (const id of ids) {
    const start = fnv1a(id) % n;
    let pick = start;
    for (let step = 0; step < n; step++) {
      const cand = (start + step) % n;
      if (!used.has(cand)) { pick = cand; break; }
    }
    used.add(pick);
    if (used.size === n) used.clear(); // more markets than photos: wrap and reuse
    out.set(id, CLIPP_DINING_ART[pick]);
  }
  return out;
}

const _CLIPP_ART = clippArtAssignment(CLIPP_MARKETS.map((m) => m.offerId));
/** This market's photo. Stable for a given set of markets. */
export function clippArtFor(offerId) {
  return _CLIPP_ART.get(String(offerId || "")) || CLIPP_DINING_ART[0];
}
const CLIPP_ART_FALLBACK = CLIPP_DINING_ART[0];
const CLIPP_COUPONS = CLIPP_MARKETS.map((m) => ({
  id: "cpn-" + m.offerId,
  business: "Clipp",
  area: m.area,
  title: `Half-price dining certificates in ${m.city}`,
  details: `Prepaid restaurant certificates — typically $15 for $30 of food — plus free clip-and-redeem coupons at ${m.city}-area spots. Buy on Clipp, redeem at the restaurant. Inventory rotates weekly.`,
  code: null,
  url: commerceHref({ provider: "clipp", offerId: m.offerId, surface: "coupons", contentId: m.offerId }),
  expires: CLIPP_AUDIT_EXPIRY,
  expiryKind: "review",
  cta: "See deals",
  // OUR OWN committed asset, never a partner or merchant image. Two reasons it is
  // not one of Clipp's five CJ banner creatives (link ids 15884800/02/04/05/18):
  // they are IAB display-ad units — 320x50, 160x600, 300x250, 728x90, 300x600 —
  // so none of them is a wide banner and every one would have to be cropped or
  // letterboxed into an 88px strip; and a display ad inside a Wayfind card reads
  // AS an ad slot, which is the same low-trust look the imagery is meant to fix.
  //
  // where-to-eat.jpg is the honest choice for this inventory specifically: it
  // shows pizza, tacos and casual street dining, which is what Clipp actually
  // sells here (Marco's Pizza, Guac Shop, Five-O Donut, Geckos Grill). The
  // date-night hero would promise white tablecloths and deliver a donut shop.
  // Per-market art, because the two cards render adjacent and one shared banner
  // twice in a row reads as a template rather than a curated menu. Both assets are
  // casual-dining scenes; neither is a category hero that already means something
  // else on the Coupons tab.
  image: clippArtFor(m.offerId) || CLIPP_ART_FALLBACK,
  // v1.00 (2026-08-08): a plain query string, NOT a fetch — lib/coupons.js is
  // imported by several "use client" screens, so it must stay free of async
  // module-load work and server secrets. app/components/screens/Coupons.js
  // uses this (via /api/market-photo) to give the card's small identity tile
  // a real Sarasota/Tampa dining photo instead of rendering nothing, which is
  // what happens today (this row sets neither venuePhotoRef nor icon). Does
  // NOT touch `image` above — that stays the separate, guarded, local-only
  // asset this market's card would use if the poster-band system above it
  // were ever re-enabled (it currently is not; see Coupons.js v6.90).
  marketPhotoQuery: `${m.city}, ${m.state} restaurant dining`,
  // Understates deliberately. Clipp's certificates are uniformly half face value
  // ($15 for $30, $10 for $20, $40 for $80 — verified across both markets), while
  // the "Price Drop" items ran to 65% off. A badge that claims the best case goes
  // stale silently when inventory rotates; one that claims the structural case
  // stays true for as long as the product exists.
  badge: "50% off",
  // eatnow is the dining intent; datenight and familyfun are the two moods whose
  // list pages are mostly restaurants. Deliberately NOT tagged onto outdoors or
  // cozyindoor — a certificate for a taco shop is not an answer to "what's a good
  // hike", and a deals strip that shows up everywhere is an ad, not a deal.
  intents: ["eatnow", "datenight", "familyfun"],
  match: [],
  // Marks the card as commerce-instrumented so the Coupons tab knows to emit the
  // commerce_impression that gives the click a denominator.
  commerce: { provider: "clipp", offerId: m.offerId },
}));

// ── Clipp PER-MERCHANT certificates (2026-08-07) ────────────────────────────
// Owner directive 2026-08-07: "fill the coupon tab with these Clipps, and if we
// have a place card for the coupon make sure they are aligned." One card per
// browser-verified merchant offer in lib/clippOffers.js CLIPP_MERCHANT_OFFERS —
// the Parrish/Tampa/St. Pete harvest. Unlike the city cards above, these name a
// single venue, so:
//   • business is the MERCHANT (which is what couponForPlaceName keys on — this
//     is the place-card alignment, plus each row's `match` variants);
//   • NO image: the city-market art set is city-card-only by its own rule, and
//     dealArtwork renders an imageless card with no band rather than a wrong
//     photo. A future pass can wire the venue's own Google photo_ref.
//   • intents split by kind — dining gets the dining moods, activities get
//     familyfun/nightout. Neither ships on outdoors/cozyindoor (same "a strip
//     that shows up everywhere is an ad" rule as the city cards).
//
// Expiry is ONE shared re-verify date, a week out, same convention and same
// reason as CLIPP_AUDIT_EXPIRY: certificates rotate weekly ("Almost Gone" /
// "Sold Out" observed on the live pages 2026-08-07) and Clipp publishes no end
// dates. All the merchant cards auto-hide together if nobody re-verifies —
// safe direction.
// RENEWED 2026-08-23. All 48 certificate pages were opened in a REAL browser
// (Clipp is behind Akamai — bare fetchers get 403, which is why this renewal has
// always been browser-gated and why the constant sat lapsed from Aug 18):
// 40 rendered live with Buy Now / Add to Cart, 8 came back SOLD OUT and were
// deleted from lib/clippOffers.js rather than carried. Three of the eight
// (Guac Shop, Voodoo Valrico, QDOBA Riverview) were the registry's own
// prune-first candidates; the other five — Bavaro's, Irish Pub on 4th,
// Bubbakoo's, El Jalisco Englewood, Klaw Komotion — are new this run.
// RENEWED 2026-09-15 (lapsed since 08-31; every merchant card had been auto-
// hidden for two weeks — safe, and revenue on the floor). All 53 certificate
// pages opened in a real browser: 47 live with Add to Cart + Buy Now, 6 SOLD
// OUT and deleted from lib/clippOffers.js (see the ledger note there). Next-
// but-one Monday, same convention as CLIPP_AUDIT_EXPIRY.
// RENEWED 2026-10-13 (lapsed since 09-28; merchant cards hidden). All 47 certificate pages opened in
// the built-in browser: 40 live with Add to Cart + Buy Now, 7 SOLD OUT and deleted from
// lib/clippOffers.js (ledger note there). CLIPP_INDEX_REVERIFIED retired: one shared date.
// RENEWED 2026-10-20, before the fuse: 40 certificate pages fetched from a connected Chrome session, 38 live
// with Add to Cart + Buy Now (180-day promotional validity window kept separate from our internal review cutoff),
// 2 SOLD OUT (Vista at the Top, Bubbakoo's Burritos) and deleted from lib/clippOffers.js.
// RENEWED 2026-10-28, before the fuse: 38 certificate pages fetched from the built-in browser, 36 live with
// Add to Cart / Buy Now, 2 SOLD OUT (Marco's Pizza - Bradenton, Fusion Bar & Grill) and deleted.
// RENEWED 2026-11-03, six days before the fuse (partner-path paged "clipp renewal-overdue"): all 36 certificate
// pages fetched from the owner's Chrome session (same-origin, cookies included), 36 live with Add to Cart / Buy
// Now, 0 SOLD OUT, 0 Almost Gone; nothing deleted. Next-but-one Monday.
// 2026-11-04: box browser check. All 4 city pages (sarasota, bradenton, tampa, orlando) returned HTTP 200
// and showed about 36 offers each on the first batch. All 36 merchant certificates were live with Add to Cart
// and Buy Now; none sold out; no slug changes.
// RE-AUDITED 2026-11-05 before merge (owner's Chrome, same-origin, cookies): 36/36 HTTP 200 with Add to Cart /
// Buy Now, 0 SOLD OUT, 0 Almost Gone, 0 redirects. Controls: a nonexistent deal id returned 404 and read not-live;
// the Tampa listing page carries no Add to Cart, so the button is per-certificate, not site chrome.
// RE-AUDITED 2026-11-10, six days before the fuse (box headed Chrome, each https://www.clipp.com/all-offers/...
// dest below loaded directly): 36/36 HTTP 200, 0 redirects, stored merchant + offer name in every page title.
// 35 live with Add to Cart / Buy Now; 1 "Sold Out for Now" and DELETED from lib/clippOffers.js:
// Pokemoto - Dr. Phillips (https://www.clipp.com/all-offers/30-casual-dining-orlando-fl-deal-12832608).
// Almost Gone: 4th Street Pizza (12869854), Marco's Pizza - Riverview (12853657). Control: nonexistent deal id
// 99999999 returned 404. No offer states an end date. Next-but-one Monday.
// RE-AUDITED 2026-11-20 (headed Mac Chrome): 32/33 HTTP 200 ACTIVE with Add to Cart / Buy Now;
// 4th Street Pizza (12869854) moved to QUARANTINED_CLIPP_OFFERS ("Sold Out for Now"); 404 control passed.
// RE-AUDITED 2026-12-01 (headed browser, 13:00 UTC): 30/32 previously active certificates HTTP 200
// with Add to Cart, Buy Now, and Send as a Gift. The Poke Company (12869690) and Marco's Pizza - Lithia
// (12853410) moved to QUARANTINED_CLIPP_OFFERS ("Sold Out" / "Sold Out for Now", no purchase CTA).
// Pizza Kitchen (12875835), Marco's Pizza - Riverview (12853657), and 4th Street Pizza (12869854)
// remain sold out. Audit fuse: 2026-12-21.
// RE-AUDITED 2026-12-20 (owner's Mac Chrome, same-origin fetch, 02:15 UTC): all 30 active certificates
// HTTP 200, no redirect, deal id unchanged, Add to Cart and Buy Now present, none sold out. Almost Gone:
// Village Inn - Land O' Lakes (12865739). Control: nonexistent deal id 99999999 returned 404. No offer
// states an end date. Audit fuse (next-but-one Monday): 2027-01-04.
// RE-AUDITED 2026-12-24 (headed browser, 23:40–23:41 UTC): 29/30 exact previously active
// detail pages retained Add to Cart and Buy Now. Rosy's Ice Cream, Osprey (12832419), explicitly
// said Sold Out for Now with neither purchase button nor current price: now quarantined.
// Temporary site-wide 15–30% overlays are not stable base prices. Prior quarantines untouched.
// Jan 4 remains the next-but-one Monday review fuse, never a vendor expiry.
export const CLIPP_MERCHANT_AUDIT_EXPIRY = "2027-01-04";
// The audit-fuse LIST lives in lib/couponAuditFuses.js (server-only): putting the labels here put
// them in the client bundle and tipped the route-JS ratchet (check-bundle) by 0.0x KB on 2026-10-01.
// A location-verified Clipp row stores the venue's own Google photo as
// `places/<PLACE_ID>/photos/<PHOTO_ID>`. That leading segment IS the venue's
// Google Place ID — the same identifier a place card carries — so the row
// already contains an exact, unambiguous hook to the venue. It was just never
// read. Returns null for anything that is not that shape, so a hand-written or
// malformed ref can never produce a bogus key.
export function placeIdFromPhotoRef(ref) {
  const m = /^places\/([^/]+)\/photos\//.exec(String(ref == null ? "" : ref));
  return m && m[1] ? m[1] : null;
}

const CLIPP_MERCHANT_COUPONS = CLIPP_MERCHANT_OFFERS.map((o) => ({
  id: "cpn-" + o.offerId,
  business: o.merchant,
  area: o.area,
  title: o.title,
  details: `Buy on Clipp, show it at ${o.merchant}. Rotates weekly — can sell out.`,
  code: null,
  url: commerceHref({ provider: "clipp", offerId: o.offerId, surface: "coupons", contentId: o.offerId }),
  expires: CLIPP_MERCHANT_AUDIT_EXPIRY,
  expiryKind: "review",
  cta: "Get certificate",
  badge: o.badge,
  intents: o.kind === "activity" ? ["familyfun", "nightout"] : ["eatnow", "datenight", "familyfun"],
  match: Array.isArray(o.match) ? [...o.match] : [],
  // The card's visual identity (owner ask 2026-08-07 — text-only cards were
  // unreadable at a glance). Both come from the registry row, never inferred:
  // venuePhotoRef is the venue's OWN Google photo (location-verified rows only),
  // rendered via the same-origin cached /api/photo proxy; icon is the explicit
  // category emoji fallback. This is a THUMB, not the dealArtwork poster band —
  // dealArtwork's rules (local /cards/ only, no inference) are untouched.
  icon: o.icon || null,
  // v8.41 — a row may ship the PLACE ID on its own instead of a photo ref, and
  // for new rows that is the better trade twice over. The ref is ~600 characters
  // that every visitor downloads (13 of them pushed the route past its 500KB gz
  // budget, which is a ratchet and not something to raise); and CouponCard's own
  // note says a stored ref EXPIRES while the place id does not — its thumbnail
  // already falls back to /api/photo?place=<id>, which fetches the venue's
  // CURRENT first photo. So a placeId-only row is smaller and stays fresh.
  venuePhotoRef: o.photoRef || null,
  // v7.41 — THE PLACE ID, LIFTED OUT OF THE PHOTO REFERENCE. See the long note
  // above couponForPlace() for why this is the only honest hook for these rows.
  // v8.41: an explicit `placeId` on the row wins; otherwise it is lifted out of
  // the photo ref exactly as before. Both are the same identifier — the ref's
  // leading segment IS the place id — so the two paths cannot disagree.
  placeId: o.placeId || placeIdFromPhotoRef(o.photoRef),
  commerce: { provider: "clipp", offerId: o.offerId },
  ...(o.status ? { status: o.status } : {}),
  ...(o.priceChangeKind ? { priceChangeKind: o.priceChangeKind } : {}),
  ...(o.livePrice !== undefined ? { livePrice: o.livePrice } : {}),
}));

// ── CityPASS bundled attraction tickets (2026-07-31) ────────────────────────
// The first ORLANDO-area coupon inventory that is not Clipp. It exists because
// geo-scoping the deal sheet correctly left an Orlando visitor with almost
// nothing: the honest fix for "the coupons are all gone" is more inventory in
// that metro, not a looser filter.
//
// One card per VERIFIED destination, derived from lib/cityPassOffers.js — the
// screen cannot mint one, and a destination outside the enumerated allowlist has
// no path onto the page.
//
// NO EXPIRY, deliberately. CityPASS bundles are standing products, not dated
// promotions; inventing an `expires` would either hide a live offer or make a
// false claim about a deadline. dealEndsLabel() already renders honest
// open-endedness for a null expiry.
//
// NO PRICE IN THE COPY. The bundle price varies by how many parks the user
// picks, so a fixed "from $366" would go stale silently the moment CityPASS
// repriced. The structural claim is the one that stays true.
const CITYPASS_COUPONS = CITYPASS_MARKETS.map((m) => ({
  id: "cpn-" + m.offerId,
  // CityPASS's partner style guide requires the destination before the brand
  // on first reference, plus the registered mark and one-word spelling.
  business: m.metro === "tampa" ? "Tampa Bay CityPASS®" : `${m.city} CityPASS®`,
  area: m.area,
  title: m.headline,
  details: m.detail,
  code: null,
  // OUR redirect path, never the CJ link itself (2026-08-02, audit F5). This
  // used to be cityPassTrackedUrl(...) — a live anrdoezrs.net href rendered
  // straight into crawlable DOM, which is the exact shape that produced ~144
  // bot clicks/day against ~50 human visitors on the deals rail before that
  // rail was moved behind this same redirect. A crawler that renders JS and
  // follows the link IS a billable CJ click, and a sustained 0% conversion
  // rate on automated clicks is account risk, not noise.
  //
  // The per-surface sub-id is preserved rather than lost: /api/commerce/go
  // hands its `surface` down as the CJ sub-id (see PROVIDERS.citypass), so
  // these clicks still report separately from the intent rail's.
  url: commerceHref({ provider: "citypass", offerId: m.offerId, surface: "coupon_citypass_" + m.metro, contentId: m.offerId }),
  expires: null,
  cta: "See CityPASS",
  // OUR OWN committed asset, never a partner image — same rule as the Clipp
  // cards. Set explicitly rather than letting dealArtwork fall back by intent,
  // because the familyfun fallback is the ferris-wheel illustration the owner
  // called out, and these are real ticketed attractions.
  image: "/cards/best-things-market-hero.jpg",
  // v1.00 (2026-08-08): see the matching comment on CLIPP_COUPONS above —
  // same mechanism, this row's actual attraction (Walt Disney World / Busch
  // Gardens Tampa Bay) beats a generic ferris-wheel query.
  marketPhotoQuery: `${m.city} theme park attraction`,
  badge: "Bundle",
  intents: ["familyfun", "outdoors"],
  match: [],
}));

// ── Nationwide Undercover Tourist deals (2026-10-28) ──────────────────────────
// The Coupons tab showed "All deals · 0" to every visitor whose location is
// unknown: the geo-gate in lib/dealSheet.js (owner rule 2026-07-31) correctly
// hides city deals, and no "everywhere" deal existed. These two products are
// genuinely valid anywhere, so they are honest nationwide inventory. Both pages
// were read in a real browser on 2026-10-28 and re-read on 2026-10-29 (plain,
// non-affiliate URLs; wf_deals 10/11 re-queried: active, scope national, no dates):
//   undercovertourist.com/car-rental/   "Save up to 50% off car rentals nationwide!"
//                                        (Alamo / Enterprise / National)
//   undercovertourist.com/movie-tickets/ "Save up to 25%... These tickets do not
//   expire! Redeem at any Regal Cinemas, Cinemark or AMC Theatres nationwide*"
//   (*not valid in CA, NY, NJ, WA, OR, AK — carried into the card copy)
// They are wf_deals rows 10 and 11 (scope national, active, CJ-attributed) and
// route through /api/commerce/go like CityPASS, so the CJ link never reaches
// the DOM. Weekly-audit expiry (next-but-one Monday): the cards auto-hide
// unless the deals audit re-verifies them.
// RE-AUDITED 2026-11-10 (the fuse lapsed after 11-09; both cards hidden one day). Both plain,
// non-affiliate pages opened in a real browser (headed Chrome on the box; bare curl gets the
// Cloudflare 403), HTTP 200, no redirect:
//   https://www.undercovertourist.com/car-rental/  "Save Up to 50% Off on Top Brands Nationwide"
//     (Alamo / Enterprise / National). Page fine print, quoted: "* Must pre-pay at checkout with a
//     $100 minimum ticket or hotel order to take advantage of car rental discount. Free
//     cancellations." (the up-to-50% rate is the Pay Now + ticket/hotel bundle path).
//   https://www.undercovertourist.com/movie-tickets/ "Save up to 25% on the exact same tickets...
//     These tickets do not expire! Redeem at any Regal Cinemas, Cinemark or AMC Theatres
//     nationwide*" (*same six-state exclusion as the card copy).
// UT states NO end date for either offer, and wf_deals 10/11 (read 2026-11-10) carry
// starts_at/ends_at null, active, scope national; their CJ dlg links wrap these same two URLs.
// So the new date below is our re-audit fuse (next-but-one Monday, same convention), NOT an
// offer end date.
// RE-AUDITED 2026-11-20 in headed Mac Chrome (3 days before the 11-23 fuse): both plain URLs HTTP 200,
// no redirect, exact claims intact ("Save Up to 50% Off on Top Brands Nationwide"; "Save up to 25% on
// the exact same tickets... These tickets do not expire!"). Next-but-one Monday: 2026-12-07.
// RE-AUDITED 2026-12-07: the two merchant landing pages still publish the
// same bundle minimum and cinema terms. Active stored offer destinations match;
// no merchant end date was observed. Review again by December 21.
// RE-AUDITED 2026-12-19 (2 days before the 12-21 fuse) in a real browser: both plain,
// non-affiliate pages loaded with no redirect and the same terms. car-rental: "Save Up to 50% Off
// on Top Brands Nationwide", fine print "* Must pre-pay at checkout with a $100 minimum ticket or
// hotel order to take advantage of car rental discount. Free cancellations." movie-tickets: "Save
// up to 25% on the exact same tickets... These tickets do not expire!", same six-state exclusion.
// UT still states no end date, so this is our re-audit fuse (next-but-one Monday), not an offer end.
// RE-AUDITED 2026-12-24 directly in headed browser: both non-affiliate URLs still show the
// same advertised savings, $100 prepaid bundle minimum, nonexpiring tickets and state exceptions.
// No offer end date published; Jan 4 is the next-but-one Monday review fuse.
export const UT_AUDIT_EXPIRY = "2027-01-04";
const UT_NATIONAL_COUPONS = [
  { offerId: 10, slug: "car-rentals", business: "Undercover Tourist Car Rentals", title: "Car rentals up to 50% off",
    details: "Discounted Alamo, Enterprise and National rates nationwide. Requires a prepaid Undercover Tourist ticket or hotel order of at least $100.",
    cta: "Compare rates", badge: "Up to 50% off", intents: ["outdoors", "familyfun"], query: "rental car road trip" },
  { offerId: 11, slug: "movie-tickets", business: "Undercover Tourist Movie Tickets", title: "Movie tickets up to 25% off",
    details: "The same Regal, Cinemark and AMC tickets as the box office for less, and they do not expire. Redeemable nationwide; some tickets are not valid in CA, NY, NJ, WA, OR or AK.",
    cta: "See ticket prices", badge: "Up to 25% off", intents: ["datenight", "familyfun"], query: "movie theater" },
].map((d) => ({
  id: "cpn-ut-" + d.slug,
  business: d.business,
  area: "Nationwide",
  title: d.title,
  details: d.details,
  code: null,
  url: commerceHref({ provider: "undercover_tourist", offerId: d.offerId, surface: "coupon_ut_" + d.slug.replace(/-/g, "_"), contentId: "ut-" + d.slug }),
  expires: UT_AUDIT_EXPIRY,
  expiryKind: "review",
  verifiedOn: "2026-12-24",
  cta: d.cta,
  marketPhotoQuery: d.query,
  badge: d.badge,
  intents: d.intents,
  match: [],
}));

export const COUPONS = [
  ...CLIPP_COUPONS,
  ...CLIPP_MERCHANT_COUPONS,
  ...CITYPASS_COUPONS,
  ...UT_NATIONAL_COUPONS,
  ...PARTNER_DEAL_COUPONS,

  // ── BUSCH GARDENS TAMPA BAY "FREE 2ND DAY" (2026-12-26). Read that day on
  // the park's own pages (buschgardens.com/tampa/tickets/theme-park-tickets
  // and /tampa/special-offers/florida-resident-offer/): "Flash Sale: Buy 1
  // Day, Get 2nd Day Free", $79.99 ages 3+, first visit by Feb. 28, 2027,
  // second visit within 14 days of the first, photo ID at each entry,
  // parking not included, "Discount not available at the park". The page is
  // titled Florida Resident Offer but its text states no residency rule, so
  // the card does not claim one. No Wayfind partner sells this ticket
  // (checked Dec 26: Undercover Tourist, Tiqets, Viator), so the link is the
  // park's own page and earns nothing; the commissioned single-day ticket
  // stays the card's main button.
  {
    id: "cpn-busch-gardens-free-2nd-day-2027",
    business: "Busch Gardens Tampa Bay",
    area: "Tampa",
    title: "Buy 1 day, get a 2nd day free",
    details: "Busch Gardens' own flash sale: $79.99 (ages 3+) covers two visits. First visit by Feb 28, 2027, and the second within 14 days of it. Photo ID at each entry. Parking, taxes and fees are extra. Sold online only, not at the gate.",
    code: null,
    url: "https://buschgardens.com/tampa/special-offers/florida-resident-offer/",
    expires: "2027-02-28",
    verifiedOn: "2026-12-26",
    cta: "See the offer",
    badge: "2nd day free",
    placeId: "ChIJhRo4DU_GwogRUgjhMAj-pag",
    intents: ["familyfun"],
    match: ["Busch Gardens Tampa Bay", "Busch Gardens", "Busch Gardens Tampa"],
  },

  // ── BARRACUDA "BOTTLES & BEATS" (2026-08-25) — the Coconut Grove partner
  // sheet's first merchant deal, harvested VERBATIM from @barracudagrove's own
  // Instagram announcement the day it posted (instagram.com/p/DceojNAoZN7/).
  // Every claim is the merchant's wording: 20% off all craft beer bottles &
  // cans, 99-cent wings and live music, Wednesdays from 7pm, minimum 6 wings,
  // in-house only. Expiry follows the weekly-audit Monday convention — the
  // card auto-hides unless the deals audit re-verifies the promo is still on.
  {
    id: "cpn-barracuda-bottles-beats",
    business: "Barracuda",
    area: "Miami",
    title: "Bottles & Beats — Wednesdays from 7pm",
    details: "Every Wednesday night at the Cuda: 20% off all craft beer bottles & cans, 99\u00a2 wings and live music from 7pm (minimum 6 wings, dine-in only). Happy hour runs 11:30am\u20137pm weekdays.",
    code: null,
    url: "https://www.instagram.com/p/DceojNAoZN7/",
    expires: "2026-09-07",
    expiryKind: "review",
    verifiedOn: "2026-08-25",
    cta: "See the announcement",
    badge: "Wednesday deal",
    intents: ["nightout", "friends"],
    match: ["Barracuda Bar", "Barracuda Bar & Grill", "Barracuda Taphouse & Grill"],
  },

  // ── Klook partner promo codes (v6.42, 2026-07-17) — harvested VERBATIM from
  // Wayfind's Klook affiliate dashboard (authorized-codes list). Only
  // audience-relevant codes ship; expiries are Klook's own; cards auto-hide on
  // expiry. Registry: claude/wayfind-deals-registry.md (weekly deals audit).
  //
  // ONE KLOOK PATH, AND IT IS TRAVELPAYOUTS (owner decision, 2026-08-02:
  // "standardize on whichever affiliate path we intend to support long-term
  // rather than keeping two mechanisms alive").
  //
  // This card used to carry "https://www.klook.com/?aid=127667" for what the
  // old comment called two-way attribution: the aid click AND the code. That
  // was a SECOND, competing mechanism against the program we actually operate
  // — Klook runs through Travelpayouts (promoId 4110 / campaignId 137, marker
  // 750791, approved 2026-07-15, isTpProgramLive("klook") === true), which is
  // what PROVIDERS.klook and /api/commerce/go already use everywhere else. It
  // was also the last raw monetized partner URL rendered into crawlable DOM.
  //
  // The aid link is retired rather than converted, because converting it needs
  // a destination Travelpayouts can wrap and there is none to point at:
  // PROVIDERS.klook resolves only EXACT curated products ("no provider-wide
  // search or homepage escape hatch"), this was a homepage, and Klook 403s
  // every fetcher so no landing page for this code can be verified from here.
  // A 403 is not evidence a page exists.
  //
  // The card keeps the thing that actually earns: the CODE. Klook pays a
  // revenue share on orders placed with an authorized code regardless of how
  // the user arrived, and Coupons.js already renders the code, Clip and Share
  // with no CTA button when url is falsy. To give it a button back, add a
  // browser-verified Klook product to lib/partnerOfferRegistry.js and set
  // url: commerceHref({ provider: "klook", offerId: <that id>, ... }) — which
  // routes through Travelpayouts, the one path.
  //
  // grep 'aid=[0-9]' across app/ lib/ returns nothing but comments now.
  // PURGED 2026-08-07: cpn-klook-us-attractions-5 (code S3USATT). Expired
  // 2026-08-02, robot fired 08-03, auto-hidden since - the entry was dead
  // weight. The comment above remains the documented path to a future Klook
  // card; no live Klook code cards exist until the next dashboard harvest.

  // ── Local standing offers (2026-07-30, registry-verified at source 2026-07-29)
  // All five are NON-AFFILIATE: plain links to the operator's own page, no
  // commerce redirect, and the card carries "Not an affiliate offer — just a good
  // one." The Deal Sheet routes them to the ledger on their own cadence — none is
  // hand-placed (lib/dealSheet.js isStandingOffer).
// v8.19 — venuePlaceId (owner: "the coupons were fetching images — not sure
// what happened"). Intent-tag artwork was removed for honesty (a baseball
// promo wore a restaurant photo); the VENUE'S OWN photo is the honest image,
// and the placeId is the stable key for it (photo refs expire; placeIds
// don't). dealArtwork() renders /api/photo?place=<venuePlaceId> when no
// committed image exists. Resolved 2026-08-19 against wf_inventory by name,
// each verified to carry a live photo. Gecko's chain rows use the location
// nearest the deal's own area.
  ...[
    ["geckos-19th-hole", "ChIJH9Womvo8w4gR3b99nAsCHXY", "Gecko's Grill & Pub — all locations (incl. SR70 Lakewood Ranch, SR64 Braden River)", "Sarasota-Manatee", "19th Hole", "Free well drink, domestic draft, or house wine with any appetizer or entrée + a same-day golf scorecard", "https://geckosgrill.com/specials-and-events/", "2026-12-31", ["eatnow", "nightout"], ["Gecko's Grill & Pub", "Geckos Grill & Pub"]],
    ["geckos-happy-hour", "ChIJH9Womvo8w4gR3b99nAsCHXY", "Gecko's Grill & Pub — all locations", "Sarasota-Manatee", "Ultimate Happy Hour", "Daily 3–6pm — $1 off drafts, wells & wines, $5 off 750ml bottles, $5 small plates", "https://geckosgrill.com/specials-and-events/", null, ["nightout", "eatnow"], ["Gecko's Grill & Pub", "Geckos Grill & Pub"]],
    ["geckos-bar-bingo-hillview", "ChIJRcH7zGBHw4gRek5qQU0_8wg", "Gecko's Grill & Pub, Hillview (Sarasota)", "Sarasota", "Bar Bingo", "Mondays 7:30–9pm, free to play", "https://geckosgrill.com/specials-and-events/", "2027-01-01", ["nightout"], ["Gecko's Grill & Pub Hillview"]],
    ["pie-on-main-lunch", "ChIJlYrpCEpBw4gR9Gqna7VKtgY", "Pie On Main, 1507 Main St, Sarasota", "Sarasota", "Weekday lunch special", "Lunch special + sub of the day, weekdays", "https://www.visitsarasota.com/dining/pie-main", "2026-12-31", ["eatnow"], ["Pie On Main", "Pie on Main"]],
    ["ringling-museums-for-all", "ChIJ6y2dx9g_w4gRWoZIRhLk-JI", "The Ringling", "Sarasota", "Museums for All", "Free admission with SNAP/WIC/EBT (up to 4 guests, +$5 Ca' d'Zan); students 18+ $8 with a school ID; FSU/USF/SCF/NCF/RCAD free", "https://www.ringling.org/tickets-admission/", null, ["familyfun", "cozyindoor", "hiddengems"], ["The Ringling"]],
    ["zootampa-heroes-summer", "ChIJBQ5SjLHGwogRL4X19g4J5tI", "ZooTampa at Lowry Park", "Tampa", "Free summer admission for military & community heroes", "Active-duty U.S. military +3 dependents, plus Hillsborough County teachers and government employees. Valid ID required. Through Labor Day.", "https://zootampa.org/zootampa-honors-local-community-heroes-and-u-s-military-members-with-complimentary-summer-admission/", "2026-09-07", ["familyfun", "outdoors"], ["ZooTampa at Lowry Park", "ZooTampa"]],
    ["ringling-free-mondays", "ChIJ6y2dx9g_w4gRWoZIRhLk-JI", "The Ringling", "Sarasota", "Free admission every Monday", "Museum of Art, Bayfront Gardens and the Glass Pavilion are free on Mondays. Circus Museum and Ca' d'Zan are regular price. Register on arrival.", "https://www.ringling.org/tickets-admission/", null, ["familyfun", "cozyindoor", "outdoors"], ["The Ringling", "The John and Mable Ringling Museum of Art", "Ringling Museum of Art"]],
    ["ringling-bluestar-military", "ChIJ6y2dx9g_w4gRWoZIRhLk-JI", "The Ringling", "Sarasota", "Active-duty military free all summer", "Blue Star Museums: free admission with active military ID, through Labor Day.", "https://www.ringling.org/tickets-admission/", "2026-09-07", ["familyfun", "cozyindoor"], ["The Ringling", "The John and Mable Ringling Museum of Art", "Ringling Museum of Art"]],
    ["mote-military-free", "ChIJRyOEfAo5w4gR664aD_YYBLU", "Mote Marine Laboratory & Aquarium", "Sarasota", "Active-duty military: free admission", "For the service member with a current active-duty U.S. military ID. Purchase in person on site.", "https://mote.org/aquarium/sea-visitor-information/pricing-faq/", null, ["familyfun", "cozyindoor"], ["Mote Marine Laboratory & Aquarium", "Mote Marine Laboratory", "Mote SEA", "Mote Marine Aquarium", "Mote Science Education Aquarium"]],
    ["marauders-thirsty-thursday", "ChIJW183nLIXw4gRcuHFpjCkCGc", "Bradenton Marauders", "Bradenton", "Thirsty Thursday at LECOM Park", "Beer, soda and hot-dog specials on select Thursday home games.", "https://www.milb.com/bradenton/tickets/promotions", "2026-09-05", ["nightout", "familyfun"], ["LECOM Park", "Bradenton Marauders"], { dates: ["2026-08-06", "2026-08-20", "2026-09-03"] }],
    ["agave-bandido-taco-tuesday", "ChIJ7QsLgxQ5w4gRSLtMON-sOaI", "Agave Bandido", "Lakewood Ranch", "Taco Tuesday specials", "Every Tuesday, half off taco platters all day, plus 2-for-1 El Bandido margaritas.", "https://agavebandido.com/happenings", "2026-12-31", ["eatnow"], ["Agave Bandido"]],
    ["sarasota-art-museum-second-sundays", "ChIJx1DBNl1Aw4gR6Zi9XjSh7r4", "Sarasota Art Museum", "Sarasota", "Free Second Sundays", "Free admission on the second Sunday of every month.", "https://www.visitsarasota.com/special-offers-deals", "2028-04-09", ["cozyindoor", "familyfun", "hiddengems"], ["Sarasota Art Museum", "Sarasota Art Museum of Ringling College"]],
  ].map(([slug, venuePlaceId, business, area, title, details, url, expires, intents, match, extra]) => ({
    id: `cpn-${slug}`,
    venuePlaceId,
    business,
    area,
    title,
    details,
    code: null,
    url,
    expires,
    intents,
    match,
    ...extra,
  })),

  // ── Affiliate deals (v6.17.1) — real Viator "Special Offer" discounts.
  // Viator promo end dates aren't published: expires is set to the next-but-one
  // Monday so the weekly deals audit re-verifies the discount and extends or
  // drops it. cta overrides the button label ("Claim deal" → "Book now").
  //
  // 2026-08-02 (audit F5) — this was the full viator.com product URL with
  // `pid=P00320881` visible in the markup: a live, monetized partner link in
  // crawlable DOM, with our partner id readable by anyone who viewed source.
  // It is now the product CODE behind our own redirect, which re-applies the
  // same tracking server-side (PROVIDERS.viator). Verified by CALLING
  // resolveOffer("viator","5560271P1") — it resolves to the identical
  // destination, and a bogus code returns offer-not-found rather than
  // degrading to a generic Viator page.
  // PURGED 2026-08-07, pre-expiry and deliberately so: the source ended the
  // promo (TripAdvisor same-product page showed $19.00 flat, no discount, on
  // 2026-08-03) while the card was still LIVE claiming "$16 (reg. $19)" until
  // its Aug 10 window - a price claim the source no longer supported. DO NOT
  // RENEW (registry ruling). After this purge, zero Viator special-offer cards
  // remain on the Coupons tab; ordinary Viator tour links elsewhere unaffected.
];

// ── Helpers (v6.17) ─────────────────────────────────────────────────────────
// One live-rule everywhere: no expiry, or expiry today-or-later, local date.
// Same rule CouponsScreen applies; kept here so list pages and place cards
// can't drift from the tab.

export function applyOfferHealthSnapshot(p) {
  if (!p || typeof p !== "object") return false;
  const raw = p.clipp && typeof p.clipp === "object" ? (p.clipp.overlays || p.clipp) : (p.overlays || p);
  if (!raw || typeof raw !== "object") return false;
  for (const [id, ov] of Object.entries(raw)) {
    if (!ov || typeof ov !== "object" || /^(?:version|updatedAt|audit|lastManual|receipts|test|fixture|mock|fake)/i.test(id)) continue;
    if (ov.isFixture || /^fixture$/i.test(String(ov.verificationMode || ov.source || ""))) continue;
    if (/inconclusive|http_(?:401|403|408|429|5\d\d|0|network_error)|_or_challenge|empty_body/i.test(String(ov.reason || ov.lastProbeReason || ""))) continue;
    _CLIPP_OVERLAYS.set(id, ov);
    if (ov.quarantined) applyRuntimePartnerQuarantine(id, { status: ov.status, evidence: "strong", httpStatus: 200 });
    else if (ov.serveable && ov.runtimeVerifiedAt) applyRuntimePartnerQuarantine(id, { status: ov.status, evidence: "strong", httpStatus: 200, release: true, observedAt: ov.runtimeVerifiedAt });
  }
  return true;
}

const _AUTO_CLIPP_RE = /^automated_(?:chrome_producer|cj_graphql|feed|snapshot|batch|http_probe)$/i;
const _clippRollingLive = (ov, nowMs) => {
  if (!ov || ov.quarantined || !ov.runtimeVerifiedAt || !Number.isFinite(nowMs)) return false;
  const vm = String(ov.verificationMode || "").trim();
  const src = String(ov.source || ov.evidenceSource || "").trim();
  if (/^(?:manual|fixture)/i.test(vm) || /^(?:manual|fixture)/i.test(src)) return false;
  if (!_AUTO_CLIPP_RE.test(vm) && !(!vm && /^(?:cj_graphql_feed|permitted_feed|automated_chrome_producer)$/i.test(src))) return false;
  const rtMs = Date.parse(ov.runtimeVerifiedAt);
  const manMs = Date.parse(CLIPP_LAST_MANUAL_AUDIT_AT);
  return Number.isFinite(rtMs) && rtMs <= nowMs + 60000 && nowMs - rtMs <= 604800000 && (!Number.isFinite(manMs) || nowMs - manMs <= 2592000000);
};

export function resolveLiveCoupon(c, opts = {}) {
  if (!c) return null;
  const nowMs = opts?.now !== undefined ? (typeof opts.now === "number" ? opts.now : Date.parse(String(opts.now))) : Date.now();
  const id = c.commerce?.provider === "clipp" ? c.commerce.offerId : null;
  const ov = id ? _CLIPP_OVERLAYS.get(id) : null;
  if (id && (isBlockedPartnerOffer(id) || ov?.quarantined)) return null;
  const manMs = id ? Date.parse(CLIPP_LAST_MANUAL_AUDIT_AT) : NaN;
  if (id && Number.isFinite(nowMs) && Number.isFinite(manMs) && nowMs - manMs > 2592000000) return null;
  if (c.expires && Number.isFinite(nowMs) && siteTodayStr(new Date(nowMs)) > String(c.expires).slice(0, 10) && !_clippRollingLive(ov, nowMs)) return null;
  if (!id) return c;
  let st = ov?.status || c.status || "ACTIVE";
  let lp = ov?.livePrice !== undefined ? ov.livePrice : c.livePrice;
  const vAt = Date.parse(ov?.runtimeVerifiedAt || c.verifiedAt || CLIPP_LAST_MANUAL_AUDIT_AT);
  const age = Number.isFinite(nowMs) && Number.isFinite(vAt) ? Math.max(0, nowMs - vAt) : 0;
  const scExp = st === "ALMOST_GONE" && age > 86400000;
  const prExp = st === "PRICE_CHANGED" && age > 172800000;
  if (scExp || prExp) { st = "ACTIVE"; if (prExp) lp = null; }
  if (st !== (c.status || "ACTIVE") || lp !== c.livePrice || scExp || prExp || ov?.runtimeVerifiedAt) {
    return {
      ...c,
      status: st,
      ...(ov?.priceChangeKind !== undefined ? { priceChangeKind: ov.priceChangeKind } : {}),
      ...(lp !== undefined ? { livePrice: lp } : {}),
      ...(scExp ? { scarcityExpired: true } : {}),
      ...(prExp ? { promoExpired: true } : {}),
      ...(ov?.runtimeVerifiedAt ? { verifiedAt: ov.runtimeVerifiedAt } : {}),
      ...(ov?.verificationMode ? { verificationMode: ov.verificationMode } : {}),
    };
  }
  return c;
}

export function couponIsLive(c, todayIso) {
  // C1: "today" is the VENUE-local (US Eastern) day, not the server's UTC day —
  // otherwise a coupon on its last valid day vanishes ~4h early for FL users.
  if (!c || !c.id || !c.title) return false;
  const id = c.commerce?.offerId;
  const ov = id ? _CLIPP_OVERLAYS.get(id) : null;
  if (id && (isBlockedPartnerOffer(id) || ov?.quarantined)) return false;
  if (c.status && (c.status === "SOLD_OUT" || c.status === "EXPIRED" || c.status === "QUARANTINED" || c.status === "REDIRECTED" || c.status === "WRONG_PRODUCT" || c.status === "WRONG_LOCATION")) return false;
  const today = todayIso || siteTodayStr();
  const dayNoonMs = /^\d{4}-\d{2}-\d{2}$/.test(String(today)) ? Date.parse(today + "T17:00:00Z") : Date.now();
  if (c.commerce?.provider === "clipp" && id && Number.isFinite(dayNoonMs) && dayNoonMs - Date.parse(CLIPP_LAST_MANUAL_AUDIT_AT) > 2592000000) return false;
  if (_clippRollingLive(ov, dayNoonMs)) return true;
  return !c.expires || String(c.expires).slice(0, 10) >= today;
}

export const liveCoupons = (todayIso) =>
  COUPONS.filter((c) => couponIsLive(c, todayIso)).map((c) => resolveLiveCoupon(c) || c);

/** Live coupons tagged for a mood/experience key — soonest-ending first. */
export function couponsForIntent(intentId, todayIso) {
  if (!intentId) return [];
  return liveCoupons(todayIso)
    .filter((c) => Array.isArray(c.intents) && c.intents.includes(intentId))
    .sort((a, b) => String(a.expires || "9999").localeCompare(String(b.expires || "9999")));
}

const _cpnNorm = (s) => (s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

const _CPN_BY_NAME = (() => {
  const m = new Map();
  for (const c of COUPONS) {
    for (const n of [c.business, ...(Array.isArray(c.match) ? c.match : [])]) {
      const k = _cpnNorm(n);
      if (k && !m.has(k)) m.set(k, c);
    }
  }
  return m;
})();

/** The live coupon attached to a place name (exact normalized match), or null. */
// ── ATTACHING A COUPON TO A PLACE CARD ──────────────────────────────────────
//
// THE BUG THIS FIXES (owner, 2026-08-12: "make sure these coupons are placed on
// the place cards that match the coupon"). The pill was wired into the cards
// months ago and rendered for almost nothing, because the ONLY hook was the
// business name and Clipp's merchant names are Clipp's LISTING names:
//
//     "Marco's Pizza - Fletcher Ave"      Google returns  "Marco's Pizza"
//     "QDOBA - Gandy"                     Google returns  "QDOBA Mexican Eats"
//     "Toastique - E Cumberland"          Google returns  "Toastique"
//
// Measured on the live list: 15 of 67 live coupons carry a " - <location>"
// suffix, none of them had a `match` array, and _cpnNorm strips punctuation but
// not the suffix — so those keys could never be hit. The pill was dead for every
// one of them.
//
// AND THE OBVIOUS FIX IS THE DANGEROUS ONE. Stripping the suffix collapses
// FOUR Marco's Pizza rows (Fletcher Ave, Riverview, Lithia, Bradenton) and TWO
// QDOBA rows onto one key, and the index keeps whichever it saw first — so a
// reader in Bradenton would be shown, and could buy, the Tampa certificate.
// That is wrong-city monetized inventory, which lib/dealSheet.js already treats
// as worse than showing nothing at all.
//
// So the hook is the GOOGLE PLACE ID, which the row already stores inside its
// photoRef and which is exact by construction: 47 of the 48 merchant rows carry
// one, all 47 distinct. A place card whose id is not in that set gets no pill —
// fail closed, same direction as the geo-gate.
// v8.41 — `venuePlaceId` COUNTS AS IDENTITY, and until now it did not.
//
// The static cards learned their exact Google Place ID in v8.19, but for a
// different job: dealArtwork renders /api/photo?place=<venuePlaceId> so a card
// has a picture. This index only ever read `placeId`, the field the Clipp
// merchant rows use. So eleven live coupons — three Gecko's, three Ringling,
// ZooTampa, Mote, the Marauders, Agave Bandido, Sarasota Art Museum — knew
// precisely which venue they belonged to and were still resolved by NAME.
//
// Two things that costs, both measured against the real Google names on
// 2026-08-23:
//   · Mote's pill was DEAD. Google renamed the venue "Mote Science Education
//     Aquarium"; the coupon says "Mote Marine Laboratory & Aquarium", so the
//     name index missed and the card showed no offer at all.
//   · The three Gecko's coupons all key on one Google name, "Gecko's Grill &
//     Pub", and a name map keeps whichever it saw first — so the Hillview
//     bar-bingo certificate could surface on the all-locations card and vice
//     versa. That is the wrong-branch failure check-coupon-place-match exists
//     to stop, arriving through the door it did not cover.
//
// `placeId` still wins where a row has both: it is the Clipp-harvest field and
// is lifted from the row's own photoRef, so it cannot disagree with the venue.
// Every coupon for a venue, in COUPONS order (that order IS the priority). The index used to keep only
// the FIRST coupon per id, so once an earlier dated offer expired it hid a still-valid evergreen one for
// the same venue (Gecko's: cpn-geckos-19th-hole ends 2026-12-31 and cpn-geckos-happy-hour has no end).
const _CPN_BY_PLACE_ID = (() => {
  const m = new Map();
  for (const c of COUPONS) {
    const k = c && (c.placeId || c.venuePlaceId) ? String(c.placeId || c.venuePlaceId) : null;
    if (!k) continue;
    if (m.has(k)) m.get(k).push(c); else m.set(k, [c]);
  }
  return m;
})();

// Place cards carry the id as `place_id` (Google rows) or `id` (everything that
// has already been normalised); both hold the same value. A resource-style
// "places/<ID>" is accepted and reduced, so a caller passing the raw Places API
// name still resolves.
const _cpnPlaceKey = (v) => {
  const s = String(v == null ? "" : v).trim();
  if (!s) return "";
  const m = /^places\/([^/]+)$/.exec(s);
  return m ? m[1] : s;
};

/**
 * The one resolver every card surface should call. Identity first, name second.
 * Returns null when it cannot prove the coupon belongs to THIS venue.
 */
export function couponForPlace(place, todayIso) {
  if (!place) return null;
  for (const raw of [place.place_id, place.id]) {
    const k = _cpnPlaceKey(raw);
    if (!k) continue;
    const list = _CPN_BY_PLACE_ID.get(k);
    // Identity still beats name: a known venue never falls through to the name map. Among its offers the
    // first LIVE one wins (existing priority); none live -> null, never an expired card.
    if (list) return list.find((c) => couponIsLive(c, todayIso)) || null;
  }
  return couponForPlaceName(place.name, todayIso);
}

// Kept for callers that genuinely have nothing but a name. It matches only the
// hand-written `business`/`match` strings, which are written to be what Google
// actually returns — it never sees the suffixed Clipp listing names, so it
// cannot produce the wrong-location match described above.
export function couponForPlaceName(name, todayIso) {
  const c = _CPN_BY_NAME.get(_cpnNorm(name));
  return c && couponIsLive(c, todayIso) ? c : null;
}

/** "Ends Jul 31" / "Ends Apr 9, 2028" / null for open-ended offers. */
export function couponEndsLabel(c) {
  const expires = publicCouponExpiry(c);
  if (!expires) return null;
  const [y, mo, d] = String(expires).slice(0, 10).split("-").map(Number);
  if (!y || !mo || !d) return null;
  const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const thisYear = new Date().getFullYear();
  return "Ends " + M[mo - 1] + " " + d + (y !== thisYear ? ", " + y : "");
}

// ── Supabase `offers` row → coupon/offer shape (v6.17 schema fix) ───────────
// offers.sql defines coupon_code / affiliate_url / direct_url / offer_title /
// offer_description / expiration_date / city, but both consumers in home.js
// read code / url / title / description / expires — so dashboard-entered rows
// could never render. Normalize ONCE here; both loaders share it.
export function normalizeOfferRow(o) {
  if (!o) return null;
  const title = o.offer_title || o.title || o.deal || null;
  if (!title) return null;
  return {
    id: "offer:" + (o.id || o.google_place_id || title),
    google_place_id: o.google_place_id || null,
    normalized_business_name: o.normalized_business_name || _cpnNorm(o.business_name || o.name),
    business: o.business_name || o.name || "",
    title: String(title),
    description: o.offer_description || o.description || "",
    details: o.offer_description || o.description || "",
    offer_type: o.offer_type || null,
    source: o.source || null,
    code: o.coupon_code || o.code || null,
    url: o.affiliate_url || o.direct_url || o.url || null,
    cta: o.cta || null,
    expires: o.expiration_date || o.expires_at || o.expires || null,
    area: o.city || o.area || null,
  };
}
