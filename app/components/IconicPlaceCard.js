"use client";
import { shortPhotoCredit } from "../../lib/shortPhotoCredit.js";
import { usePlaceDistance } from "./PlaceDistance.js";
import { formatDistanceMiles } from "../../lib/deviceDistance.js";

// Portable renderer for the canonical home PlaceCard visual contract. The
// classes and geometry come from WF_PLACE_CARD_CSS; keeping those names here
// means collection cards cannot quietly become a second, taller card system.
import { WayfindScoreBadge } from "./kit";
import CardPhoto from "./CardPhoto";
import PlaceCardPhotoFallback from "./PlaceCardPhotoFallback.js";
import { businessStatus } from "../../lib/businessStatus";
import { coarseCat, humanTypeFallback } from "../../lib/ranking";
import { toDisplayScore } from "../../lib/score";
import { resolveDisplayedWayfindScore } from "../../lib/creatorBoost.js";
import { wayfindScore } from "../../lib/google";
import { priceLabel } from "../../lib/price";
import { commerceHref, emitCommerce, mintClickId } from "../../lib/commerce";
// A park that is shut today sells nothing (lib/parkNotices.js).
import { sellablePartnerPick as placePartnerPick } from "../../lib/parkNotices";
import { commerceSurfaceForPlaceCard, railPlacementCode } from "../../lib/railCampaign.js";
import { usePinQuarantine } from "../../lib/pinQuarantine";
import { fallCardClass } from "../../lib/fallSkin.js";
import { spookyOverFall } from "../../lib/spookySkin.js";
import { siteTodayStr } from "../../lib/siteTime.js";
import { useSiteToday } from "../../lib/siteDayClock.js";
import { cuisineOf } from "../../lib/dining";
import { arrangeChips, mealKeyFromTags, CARD_CHIP_CAP } from "../../lib/cardChips";
import { overrideFor } from "../../lib/placeOverrides";
import * as Tags from "../../lib/tags";
import { directionsHref } from "../../lib/directions.js";
import { useEffect, useRef, useState } from "react";
import { hasPlacePhotoRef, ownedPlacePhotoSrc } from "../../lib/placePhoto.js";
import { usePhotoSrcFilter } from "./photoPolicyContext";
import useSavedPlaceCopy, { matchesSavedSummaryLead } from "./useSavedPlaceCopy.js";
import { toHookLine } from "../../lib/editorialHook.js";
// v8.29 — THE CARD'S OWN HANDS. Save/Like/Dislike used to fall back to
// <a href="/p/<id>?action=like"> whenever a caller forgot to wire a handler,
// which turned a like into a navigation on every surface that forgot. The card
// now carries a working fallback instead of a link. See lib/cardActions.js.
import { useCardActions, useActionBridge, replayEvent, ACTION_ATTR, PLACE_ATTR, toggleLike as fallbackLike, toggleDislike as fallbackDislike, toggleSave as fallbackSave, shareCard as fallbackShare } from "../../lib/cardActions";
import { useContentCardActions } from "../../lib/contentCardActions";
import { memo } from "react";
import { FeedbackSlot } from "./FeedbackSlot.js";
// v8.29.6 — MERGED WITH main's PR #888 (lib/railReaction.js), which fixed the
// same tap from the other end: it deletes the Like/Dislike anchor outright and
// routes every reaction through one click contract that cannot navigate.
//
// Both fixes are kept, because they solve different halves. #888 guarantees the
// tap NEVER leaves the rail; it also made every unwired card a live button over
// a no-op, because stayOnRailReaction silently returns when the handler is
// missing. lib/cardActions.js is what stops that: the handler is never missing
// after hydration. So the control is always a <button> (#888's rule) and it
// always has hands (v8.29's). The anchor is gone for like and dislike.
import { stayOnRailReaction } from "../../lib/railReaction.js";
// v8.33 — the creator's face on the media column. Resolved here rather than
// passed in, because this card renders on surfaces (guide pages, /best-of,
// the map's bottom card) whose row shapes differ wildly but ALL carry a place
// id and a name — which is exactly what creatorVideosFor() resolves on.
// Lean mirror (lib/creatorSignals.js), NOT the full registry: this card is
// eager on "/" (the server-rendered proof block renders it from app/page.js),
// and CreatorCardMark reads only .creator/.platform — never .url/.caption. The
// full lib/creatorVideos registry (~34KB gz of video urls/addresses) stays on
// the lazy sheets. Guarded by scripts/check-creator-registry-bundle-wall.mjs.
import { creatorVideosFor } from "../../lib/creatorSignals.js";
import CreatorCardMark from "./CreatorCardMark";
import { topPickAward } from "../../lib/topPickAward";
import { wayfindAwardFor } from "../../lib/wayfindAwards.js";
import { AwardSticker, AwardBand, AwardListRank, awardWinnerClass } from "./AwardCardParts";
import { couponForPlace } from "../../lib/coupons";
import PlaceCardDefaultAction from "./PlaceCardDefaultAction.js";
import { normalizePlaceCardHref } from "../../lib/placeCardRoute.js";
import { useCardTapIntent } from "./useCardTapIntent.js";
import { trendPulseClass } from "../../lib/trendPulse.js";
import { storedPlaceHeader } from "../../lib/locationHonesty.js";
import { cardExperienceFacet, experienceDiscoveryHref, experienceDiscoveryNear } from "../../lib/experienceDiscoveryHref.js";
import { useCuratedPlace } from "../../lib/curatorPicks.js";
import { useReserveEntry } from "../../lib/reserveClient.js";
// The button itself rides inside the lazy partners chunk (see lib/reserveClient.js); the hook hands the card that component.

// ---------------------------------------------------------------------------
// Experience-tag chips (owner: "I need the cards to look like the cards from
// the main menu" — home.js's canonical PlaceCard shows a row of clickable
// tag chips like "☕ Coffee ›", "💰 Great value ›", "⭐ Crowd favorite ›" and
// this card had nothing computing them). This is a portable adaptation of
// app/home.js's `experienceBadges(p, selectedKey, max, audit)` — same visual
// contract and the same evidence discipline (nothing invented) — but it is a
// LOCAL, independently-owned copy, not an import.
//
// Two reasons it must not import experienceBadges: (1)
// scripts/check-collection-look.mjs asserts `experienceBadges` stays
// physically declared inside app/home.js — home.js is a client component
// module with its own closure (EXPERIENCES, HINTS, faveTier/isLocalFave/
// isBestOf, the curated BEST_OF/LOCAL_FAVE name lists) and none of that is
// exported; and (2) it is not this codebase's pattern anyway — every other
// surface outside that closure (ThingsToDoList.js's Card, HookDetail.js when
// rendered as its own module) already carries its own adapted chip logic
// rather than reaching across the module boundary, and this follows suit.
//
// Signal availability differs from home.js's PlaceCard because the rows that
// reach this component (IntentPageClient's toRow(), TrendingNowClient's buzz
// rows) never carry Google's `labels` attribute array (Live music, Cocktails,
// Wine, Beer via label, Sports, Breakfast, Good for groups, Dog friendly) or
// the curated BEST_OF/LOCAL_FAVE name lists (home.js-local, geo-gated, not
// exported anywhere). So "bestof", "livemusic", "cocktails", "wine", "sports",
// "breakfast", "groups" and "dog" cannot be produced here — there is no real
// signal to ground them in, and nothing here is allowed to invent one. Every
// other key IS grounded in data these rows really carry: reputation
// (localfav/gem/value from rating + reviews + price), setting (waterfront,
// gated on the same lib/placeOverrides.js noWater override home.js reads;
// name-evident rooftop/romantic/instagram), real Google place types
// (family/outdoor/museum/nature/entertainment, gated through lib/tags.js's
// identity/compatibility map — the same v2.0 trust layer home.js's
// experienceBadges applies) and cuisine (via the shared lib/dining.js
// cuisineLabel, the exact source home.js's badge engine already uses).
const EXP_META = {
  localfav: { icon: "⭐", label: "Crowd favorite" },
  gem: { icon: "💎", label: "Hidden gem" },
  value: { icon: "💰", label: "Great value" },
  waterfront: { icon: "🌊", label: "Waterfront" },
  rooftop: { icon: "🌆", label: "Rooftop" },
  romantic: { icon: "💕", label: "Romantic" },
  // v8.24 (owner: "we need to be looking for date night — and whatever other
  // experiences we have; I have seen lots of hidden gems"). Grounded in data
  // these rows really carry: a restaurant identity + the same price/room
  // evidence lib/railSelect.js's datenight rail selects on (priceNum >= 2 or
  // a ROOM_WORDS name), tightened with a 4.4 floor so a pricey tourist trap
  // never wears it. Clicking it deep-links ?exp=datenight like every chip.
  datenight: { icon: "🍷", label: "Date night" },
  instagram: { icon: "📸", label: "Instagrammable" },
  outdoor: { icon: "🌳", label: "Outdoor" },
  family: { icon: "👨‍👩‍👧", label: "For families" },
  museum: { icon: "🏛️", label: "Museum" },
  nature: { icon: "🌿", label: "Nature & trails" },
  entertainment: { icon: "🎢", label: "Attractions & fun" },
  pizza: { icon: "🍕", label: "Pizza" },
  sushi: { icon: "🍣", label: "Sushi" },
  steak: { icon: "🥩", label: "Steakhouse" },
  seafood: { icon: "🦐", label: "Seafood" },
  burgers: { icon: "🍔", label: "Burgers" },
  mexican: { icon: "🌮", label: "Mexican" },
  italian: { icon: "🍝", label: "Italian" },
  dessert: { icon: "🍰", label: "Bakery & sweets" },
  coffee: { icon: "☕", label: "Coffee" },
  beer: { icon: "🍺", label: "Great beer" },
  // v8.27 (owner, 2026-08-20: "we need to add more experience pills on it that
  // match the vibe"). These are not new claims — lib/tags.js's ALLOW map has
  // sanctioned livemusic / cocktails / wine / sports / breakfast / dog for
  // their identities since v2.0. The card simply never produced them, so the
  // vocabulary was narrower than the trust layer permitted and every bar in
  // town wore the same three pills. Each is grounded the same way the existing
  // ones are — a Google type, or an explicit word in the venue's own name —
  // and nothing here infers a vibe from a vibe.
  livemusic: { icon: "🎶", label: "Live music" },
  cocktails: { icon: "🍸", label: "Cocktails" },
  wine: { icon: "🍇", label: "Wine bar" },
  sports: { icon: "📺", label: "Sports bar" },
  breakfast: { icon: "🥞", label: "Breakfast" },
  dog: { icon: "🐾", label: "Dog friendly" },
  // 2026-10-06 (richer cards) — meal tags from the inventory row's own sub-filter tags.
  lunch: { icon: "🥪", label: "Lunch" },
  dinner: { icon: "🍽️", label: "Dinner" },
  quickbites: { icon: "🥡", label: "Quick bite" },
};
// Same display precedence as home.js's `order` array in experienceBadges,
// minus the keys this surface cannot ground in real data (see comment above).
const EXP_ORDER = ["museum", "nature", "entertainment", "waterfront", "instagram", "rooftop", "romantic", "datenight", "livemusic", "cocktails", "wine", "breakfast", "sports", "dog", "outdoor", "pizza", "sushi", "steak", "seafood", "burgers", "mexican", "italian", "dessert", "beer", "coffee", "lunch", "dinner", "quickbites", "family", "gem", "value", "localfav"];

export function experienceTags(place, max) {
  if (!place) return [];
  const lim = max || CARD_CHIP_CAP;
  const q = new Set();
  const nm = (place.name || "").toLowerCase();
  const said = (arr) => arr.some((w) => nm.includes(w));
  const types = Tags.placeIdentityTypes(Array.isArray(place.types) ? place.types : [], place.primaryType || place.primary_type);
  const ts = types.join(" ").toLowerCase();
  const tokens = types.map((x) => String(x).toLowerCase());
  const rating = Number(place.rating) || 0;
  const reviews = Number(place.reviews) || 0;
  const priceNum = place.priceLevel != null ? Number(place.priceLevel) : (place.priceNum != null ? Number(place.priceNum) : null);
  // v5.75 parity: an override can hard-disable the waterfront read for an
  // inland place whose name merely mentions water words (same source home.js
  // reads through Ranking.overrideFor).
  const ov = overrideFor(place);
  const noWater = !!(ov && ov.noWater);

  if (rating >= 4.6 && reviews >= 800) q.add("localfav");
  if (rating >= 4.5 && reviews >= 2500) q.add("localfav");
  if (rating >= 4.4 && reviews >= 15 && reviews < 800) q.add("gem");
  if (rating >= 4.2 && priceNum != null && priceNum <= 2) q.add("value");

  if (!noWater && said(["waterfront", "riverfront", "riverwalk", "on the river", "bayfront", "beachfront", "lakefront", "wharf", "dockside", "boathouse", "on the bay", "on the water"])) q.add("waterfront");
  if (Tags.hasRooftopName(place.name)) q.add("rooftop");
  if (said(["romantic", "date night", "intimate", "candlelit", "special occasion"])) q.add("romantic");
  // v8.24 — date night, same evidence class as the datenight rail
  // (lib/railSelect.js): a real restaurant whose price tier or name says
  // "the room matters", with a quality floor. Types are the identity gate —
  // a $$$ mini-golf never qualifies.
  {
    const isRestaurant = tokens.some((x) => x === "restaurant" || x.endsWith("_restaurant") || x === "fine_dining_restaurant" || x === "wine_bar");
    const roomName = said(["waterfront", "rooftop", "romantic", "wine", "cellar", "chophouse", "steak", "bistro", "trattoria", "osteria", "supper", "candle", "sunset", "bayfront", "riverfront"]);
    if (isRestaurant && rating >= 4.4 && ((priceNum != null && priceNum >= 3) || ((priceNum != null && priceNum >= 2) && roomName))) q.add("datenight");
  }
  if (said(["instagram", "instagrammable", "photo spot", "photogenic", "aesthetic", "scenic", "great views", "amazing views", "beautiful views", "stunning views", "picturesque", "mural"])) q.add("instagram");

  if (["zoo", "aquarium", "amusement_park", "water_park", "theme_park"].some((x) => ts.includes(x))) q.add("family");
  if (tokens.some((x) => ["zoo", "national_park", "state_park", "botanical_garden", "campground", "beach", "park", "city_park", "garden", "rv_park", "hiking_area"].includes(x))) q.add("outdoor");
  if (["museum", "art_gallery"].some((x) => ts.includes(x)) || said(["museum", "gallery"])) q.add("museum");
  if (tokens.some((x) => ["national_park", "state_park", "natural_feature", "botanical_garden", "campground", "hiking_area", "park", "city_park", "garden"].includes(x)) || said(["preserve", "nature trail", "trailhead"])) q.add("nature");
  if (["amusement_park", "theme_park", "water_park", "bowling_alley", "movie_theater", "aquarium", "zoo"].some((x) => ts.includes(x))) q.add("entertainment");
  if (said(["skyway", "overlook", "lookout", "lighthouse", "observation deck"]) || tokens.includes("natural_feature")) q.add("instagram");

  const cz = (cuisineOf(place) || "").toLowerCase();
  const CUIS = [["pizza", "pizza"], ["sushi", "sushi"], ["steak", "steak"], ["seafood", "seafood"], ["hamburger", "burgers"], ["burger", "burgers"], ["mexican", "mexican"], ["taco", "mexican"], ["italian", "italian"]];
  for (const [needle, key] of CUIS) { if (cz.includes(needle) || nm.includes(needle)) q.add(key); }
  if ((tokens.includes("bakery") && !cz) || cz.includes("bakery") || cz.includes("dessert") || /bakery|dessert|donut|doughnut|ice cream|gelato|patisserie|pastry/.test(nm)) q.add("dessert");
  if (tokens.includes("coffee_shop") || (tokens.includes("cafe") && !cz) || cz.includes("coffee") || cz.includes("cafe") || /coffee|café|cafe\b|espresso|roaster/.test(nm)) q.add("coffee");
  if (tokens.some((x) => x.includes("brew")) || /brewery|brewing|brewpub|brew pub|taproom/.test(nm)) q.add("beer");

  // v8.27 — the six sanctioned-but-unused keys. Type evidence first, then the
  // venue's OWN name; never an inference from another tag. lib/tags.js gates
  // each to the identities it belongs to, so a state park cannot wear
  // "Cocktails" even if a word matches.
  if (tokens.includes("night_club") || tokens.includes("concert_hall") || said(["live music", "music hall", "jazz", "blues bar", "honky tonk", "amphitheater", "amphitheatre", "listening room"])) q.add("livemusic");
  if (tokens.includes("cocktail_bar") || said(["speakeasy", "cocktail", "mixology", "apothecary bar"])) q.add("cocktails");
  if (tokens.includes("wine_bar") || tokens.includes("winery") || said(["wine bar", "winery", "vineyard", "enoteca", "wine room"])) q.add("wine");
  if (tokens.includes("sports_bar") || said(["sports bar", "sportsbar", "sports grill"])) q.add("sports");
  if (tokens.includes("breakfast_restaurant") || tokens.includes("brunch_restaurant") || said(["breakfast", "brunch", "pancake", "waffle", "omelette", "omelet"])) q.add("breakfast");
  if (tokens.includes("dog_park") || said(["dog friendly", "dog-friendly", "dog park", "barkery", "paws "])) q.add("dog");

  // Inventory sub-filter tags (same evidence home.js's engine reads): meal lists the row sits in.
  const _tg = Array.isArray(place.tags) ? place.tags : [];
  for (const m of ["breakfast", "lunch", "dinner", "quickbites", "dessert"]) if (_tg.includes(m)) q.add(m);

  let keys = EXP_ORDER.filter((k) => q.has(k) && EXP_META[k]);
  // Same v2.0 trust gate as home.js: a tag must ALSO be compatible with the
  // place's resolved identity, or it is dropped even with real evidence.
  const identity = Tags.resolveIdentity(types, false);
  keys = Tags.filterAllowed(identity, keys).shown;
  // Same ordering law as home.js's PlaceCard (lib/cardChips.js): cuisine, meal, other
  // earned tags, value, reputation. Cap 4. Cuisine only for dining identities.
  const cuisine = identity === "dining" ? cuisineOf(place) : null;
  const meal = mealKeyFromTags(_tg, (k) => Tags.filterAllowed(identity, [k]).shown.length > 0);
  return arrangeChips({ cuisine, meal, engineKeys: keys, cap: lim }).map((c) => c.kind === "cuisine"
    ? { key: "cuisine", icon: "🍴", label: cuisine }
    : { key: c.key, icon: EXP_META[c.key].icon, label: EXP_META[c.key].label });
}

const compactCount = (n) => Number(n) >= 1000
  ? (Math.round(Number(n) / 100) / 10) + "k"
  : String(Number(n) || 0);

// v8.95 — THE LADDER, not a private copy of its top two rungs.
//
// This function used to stop at "own ref, or a `photo` string, or nothing",
// and "or nothing" is how Chef Ron Duprat's seven picks rendered as empty
// boxes for four days: their rows carry a real Google place id and no ref, so
// every rung this knew about missed and the card politely drew a hole. The
// owner law it was breaking is v8.13.3 — "I don't want any of the place cards
// not to have an image."
//
// ownedPlacePhotoSrc is the rung that closes it: a bare place id becomes
// /api/photo?place=<id>, which the server resolves against wf_inventory (and
// lib/curatedPhotoRefs) BEFORE the spend gate, so it costs nothing and can
// only ever return that place's own picture.
//
// It imports the two RUNG helpers rather than cardImageSrc, and the reason is
// measured, not stylistic: cardImageSrc also owns rung 1, which vets an
// arbitrary photo_url against the stock-photo blocklist, and pulling that into
// a client component drags FORBIDDEN_LANDING_STOCK and STOCK_PHOTO_RX into the
// homepage bundle — 0.7KB gz, against 1.1KB of headroom. Rung 1 is a server
// and landing-page concern; a row that reaches this card has already been
// through it. Same definitions, same order, no duplicated string-building.
// photoNoSpend (evergreen landing towns): the row's own no-spend `photo` only,
// and the id retry below keeps nospend=1 — see lib/evergreenCities.js.
const photoUrl = (p) => {
  // The server withheld this photo (its licence credit could not be read), so
  // no fallback may fetch it uncredited: the card shows its monogram.
  if (p && p.photoWithheld) return null;
  if (typeof p?.photo === "string" && /^\/api\/photo\/stored\/[A-Za-z0-9_-]+(?:[?#]|$)/.test(p.photo)) return p.photo;
  if (p && p.photoNoSpend) return p.photo || ownedPlacePhotoSrc(p.place_id || p.id, 1200, true) || null;
  const ref = p && (p.photoRef || p.photo_ref);
  if (hasPlacePhotoRef(ref)) return "/api/photo?ref=" + encodeURIComponent(ref) + "&g=2&w=1200";
  if (p && typeof p.photo === "string" && p.photo) return p.photo;
  return ownedPlacePhotoSrc(p && (p.place_id || p.id), 1200) || null;
};

// v8.29 — the ticket glyph. Drawn, not an emoji: 🎟️ is a different picture on
// iOS, Android and Windows, and the one control on this card that earns money
// should not be the one whose artwork the platform chooses.
const TicketGlyph = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M3 8.5V6.6a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v1.9a2.4 2.4 0 0 0 0 4.8v1.9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-1.9a2.4 2.4 0 0 0 0-4.8Z" />
    <path d="M14.6 5.6v1.7M14.6 11.1v1.8M14.6 16.7v1.5" strokeDasharray="1.6 2" />
  </svg>
);

const ThumbIcon = ({ down = false }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {down
      ? <><path d="M8 4v10H4V4h4Z" /><path d="M8 6h8.5a2 2 0 0 1 1.9 1.4l1.3 4a2 2 0 0 1-1.9 2.6H14l.6 3.1a2.4 2.4 0 0 1-2.4 2.9L8 14V6Z" /></>
      : <><path d="M8 10v10H4V10h4Z" /><path d="M8 18h8.5a2 2 0 0 0 1.9-1.4l1.3-4a2 2 0 0 0-1.9-2.6H14l.6-3.1A2.4 2.4 0 0 0 12.2 4L8 10v8Z" /></>}
  </svg>
);

// HeartIcon — 2026-09-23. Save/Saved used to lead with a literal "♡"/"♥"
// character (WHITE/BLACK HEART SUIT, U+2661/U+2665). That codepoint sits
// outside every common UI sans font (Arial/Liberation/Helvetica/Inter all
// lack it), so the browser silently substitutes a FALLBACK font for just
// that one glyph — and which fallback wins is a font-cache race on a
// freshly provisioned machine, not anything this app controls. Measured on
// scripts/check-place-card-standard.mjs: the Save label's fixed-width box at
// the sub-430px breakpoint was a hairline, sometimes zero-margin fit even in
// the BEST case, so any wider substitution clipped it — reproduced
// deterministically in CI, never locally, exactly matching the flaky guard
// failures this replaces. An <svg> has no glyph to substitute: its geometry
// is pixel-fixed in every browser, on every OS, every time. This is the same
// pattern ThumbIcon already uses for Like/Dislike above — Save is simply the
// third control to stop depending on which font a visitor's platform
// happens to ship.
const HeartIcon = ({ filled = false }) => (
  <svg className="wf-save-heart" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M12 20.2c-.3 0-.6-.1-.8-.3-1.6-1.3-7.7-6.5-7.7-11 0-3 2.3-5.2 5.1-5.2 1.5 0 2.9.7 3.4 1.8.5-1.1 1.9-1.8 3.4-1.8 2.8 0 5.1 2.2 5.1 5.2 0 4.5-6.1 9.7-7.7 11-.2.2-.5.3-.8.3Z" />
  </svg>
);

function IconicPlaceCard({ place, rank, href, editorial, placeFact, editorialTier = "wayfind", editorialMore = null, aiSummary, copyResolved = false, badge, rankingNote, onShare, saved, liked, disliked, inTrip, onSave, onItinerary, onLike, onDislike, onOpen, onBadge, cardActionsReadOnly = false, surface = "place_card", eagerMedia = false, mediaPriority = null, memoKey = null,
  // #1188 — the free permanent photo lane's CC credit. Same prop names as
  // RailCard.js; see its JSDoc. Omit for a photo that needs no credit.
  photoAttr = null, photoAttrHref = null,
  // SEO crawl 2026-12-04 (owner rule: no blank photos): a caller can ask for
  // NO image box at all when this card holds no usable photo, instead of the
  // "Photo unavailable" monogram. The text, rank and actions stay. Opt in only:
  // every other surface keeps the labelled fallback.
  hideMissingPhoto = false,
  mapNumbered = false,
  // Event stays can supply a verified booking action. Event plans can also
  // supply a detail action for cards without booking and venue-based facts.
  cta = null, detailActionLabel = null, distanceLabel, showRating = false }) {
  const hasServerCopy = surface === "seo_landing" && (editorial || placeFact || aiSummary);
  const savedCopy = useSavedPlaceCopy(copyResolved || hasServerCopy ? null : place);
  const scoredPlace = useCuratedPlace(!cardActionsReadOnly ? place : null) || place;
  const userDistance = usePlaceDistance(place);
  const siteDay = useSiteToday(); // re-renders at midnight Eastern so the season skin flips without a reload
  // v8.29 — the shared like/dislike/save store, read ONLY when this card has an
  // action its caller did not wire. A fully wired card (the home shell's, which
  // owns its own state) subscribes to nothing and re-renders for nothing.
  // Hooks run before the early return below, because they must: a card whose
  // `place` arrives late may not skip a hook on the render before it.
  // v8.30.1 — onShare JOINS THE TEST. A caller that wired save, like and
  // dislike but not share left `fb.hydrated` false, so `doShare` resolved to
  // null and the Share button was dead on exactly the surfaces that looked
  // most correctly wired. Three of four is not wired.
  // "Reserve a table": fills the existing cta slot ONLY when the caller did not
  // fill it (one wide button per card, never two) and the place is a Wayfind
  // reservation partner. A hook, so it sits above the early return; a caller
  // cta passes null, which opts out of the subscription entirely. False on the
  // server and the hydrating render, so server HTML never differs.
  const reserveEntry = useReserveEntry(cta ? null : place);
  const ReserveSlot = reserveEntry && reserveEntry.Slot;
  const needsFallback = !cardActionsReadOnly && !(onSave && onLike && onDislike && onShare);
  const fb = useCardActions(needsFallback);
  // LIVE QUARANTINE (2026-09-10). A pinned product that dies in the
  // catalogue must stop painting a Book button without waiting for a
  // deploy. The snapshot is always a usable catalog and quarantines
  // nothing until the server has named a specific code dead, so passing
  // it is unconditionally safe. See lib/pinQuarantine.js.
  // Declared here, ABOVE every early return: it is a hook, and an exit
  // above it would move React's hook count between renders — the exact
  // failure scripts/check-hook-order.mjs exists for.
  const pinQ = usePinQuarantine();
  // 2026-09-30 — under a PhotoPolicyProvider (guides) no Google photo renders
  // here: this card cannot show Google's required visible credit. A hook, so
  // it sits above every early return with the others.
  const routePhotoFilter = usePhotoSrcFilter();
  // Saved Google bytes go through CardPhoto's read-only JSON/credit viewer.
  // Keep filtering other Google URLs on guide surfaces.
  const photoSrcFilter = (src) => typeof src === "string" && /^\/api\/photo\/stored\/[A-Za-z0-9_-]+(?:[?#]|$)/.test(src) ? src : routePhotoFilter(src);
  // Interactive place cards always open the full app detail route. The
  // crawlable /places/{id} document remains for SEO, but a stale caller cannot
  // strand a reader there because the shared renderer owns this normalization.
  const cardHref = place && place.id ? normalizePlaceCardHref(href, place.id) : href;
  const content = useContentCardActions(cardActionsReadOnly && place ? {
    id: place.id,
    placeId: place.id,
    type: "experience",
    title: place.name,
    image: photoUrl(place),
    url: cardHref || "",
  } : null);
  // ── EVERY HOOK LIVES ABOVE THE EARLY RETURN ────────────────────────────────
  // 2026-08-21. This component called useCardActions, returned on `!place`, and
  // then called useMarketPhotoFallback, useRef, useState and useEffect further
  // down. React identifies hooks by CALL ORDER, so the first render where
  // `place` arrived (or left) changed the count and React threw "Rendered fewer
  // hooks than expected" — which does not render an error, it unmounts the
  // tree. That is the blank screen the owner photographed. 420 guards were
  // green through it because this repo has no ESLint and nothing read hook
  // order; scripts/check-hook-order.mjs is now that reader.
  // Guide inventory rows carry the stored Wayfind category as cardCategory.
  // It is the adjudicated display bucket; unordered Google secondary types
  // must not relabel an airboat as Shopping or a spring park as Hotels.
  const category = place ? (place.cardCategory || coarseCat(place) || humanTypeFallback(place.primaryType || place.primary_type || place.type) || "Local pick") : "";
  // v8.22 (owner: "indicate in the pills that the row is scrollable — someone
  // looking at it won't know"). After hydration, measure the lane: when it
  // genuinely overflows, a small pulsing chevron sits at its right edge and
  // disappears once the reader reaches the end. No overflow → no affordance;
  // server render carries none (measurement is a client fact).
  const laneRef = useRef(null);
  const [laneMore, setLaneMore] = useState(false);
  // GUARD-HONESTY 2026-09-07 — the missing half of the v8.95 ladder. That
  // ladder made the SRC almost always resolve to something; it never asked
  // what happens when the browser actually tries to LOAD that src and the
  // request fails. This component had NO onError at all, so a card whose
  // photoUrl(place) was truthy at render time (rung 2 or rung 3) but whose
  // `/api/photo` request then 404s or errors keeps the `<img>` mounted,
  // broken, inside `.wf-place-card-media` — a box CSS forces to
  // height:100%!important;min-height:176px!important REGARDLESS of whether
  // anything painted inside it. `alt=""` means no broken-icon glyph either:
  // the result is a full-size, perfectly empty panel — the owner's exact
  // report ("the entire image area renders as a blank panel"), on cards
  // whose photo_ref is valid and whose /api/photo endpoint works on demand.
  // Measured live 2026-09-07 against production: the SAME place id
  // (ChIJJZq0DJ1Bw4gRcuZ5y_XuNxM) served one photo ref 302→ok and a second
  // 404 ("owned-miss", lib/placePhotoServe.js) in the same session — proof
  // this is a real, current, intermittent failure of a well-formed ref, not
  // a bad record. `imgFailed` is keyed to the resolved src (not just a
  // boolean) so a different place reusing this instance never inherits a
  // stale failure, and a source swap (e.g. a re-rank bringing a fresh photo)
  // gets its own fair shot at loading before falling back.
  const [imgFailed, setImgFailed] = useState("");
  const [creditedRetry, setCreditedRetry] = useState({ id: "", src: "" });
  const tapIntent = useCardTapIntent();
  useEffect(() => {
    const el = laneRef.current;
    if (!el) return undefined;
    const measure = () => {
      try { setLaneMore(el.scrollWidth - el.clientWidth > 8 && el.scrollLeft + el.clientWidth < el.scrollWidth - 6); } catch (e) {}
    };
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    let ro = null;
    try { ro = new ResizeObserver(measure); ro.observe(el); } catch (e) {}
    return () => { el.removeEventListener("scroll", measure); try { ro && ro.disconnect(); } catch (e) {} };
  }, []);
  // The pre-hydration tap. On a prerendered guide page these controls are
  // visible ~6s before React can hear them on a normal phone connection; the
  // inline bridge in app/layout.js catches those taps and this replays them
  // into the same handlers a live tap uses. See lib/cardActions.js.
  const actionsLive = cardActionsReadOnly ? content.hydrated : (fb.hydrated || !!(onSave && onLike && onDislike && onShare));
  const handlersRef = useRef(null);
  const cardRef = useActionBridge(place && place.id, (action) => {
    const h = handlersRef.current;
    if (!h) return;
    const ev = replayEvent();
    if (action === "like" && h.like) h.like(ev, h.place);
    else if (action === "dislike" && h.dislike) h.dislike(ev, h.place);
    else if (action === "save" && h.save) h.save(ev, h.place);
    else if (action === "share" && h.share) h.share(h.place);
  }, actionsLive);
  if (!place) return null;
  const primaryPhoto = photoSrcFilter(photoUrl(place));
  const retrySrc = creditedRetry.id === place.id ? creditedRetry.src : "";
  const stablePlacePhoto = photoSrcFilter(ownedPlacePhotoSrc(place.place_id || place.id, 1200, !!place.photoNoSpend));
  const samePlacePhotoFallback = stablePlacePhoto && stablePlacePhoto !== primaryPhoto ? stablePlacePhoto : "";
  const expTags = experienceTags(place, CARD_CHIP_CAP);
  const placeWhere = storedPlaceHeader(place);
  const experienceNear = expTags.length ? experienceDiscoveryNear(place) : "";
  // Resolve the offer in the shared card itself so every IconicPlaceCard
  // surface (browse, map, saved, guides and intent pages) gets the same
  // location-safe deal marker. couponForPlace is identity-first and fails
  // closed; a same-name chain in another town never receives the pill.
  const cardCoupon = couponForPlace(place, siteTodayStr());
  // THE GOVERNING LAW, shown == sorted (2026-08-07): a row ranked through
  // byVisibleScore carries governed_score (base +0.2 video −0.2 far +0.6
  // trending, disclosed below) — prefer it so the badge can never disagree
  // with the row's position. Un-ranked callers keep the canonical base.
  const score = toDisplayScore(Number.isFinite(scoredPlace.governed_score) ? scoredPlace.governed_score : resolveDisplayedWayfindScore(scoredPlace));
  const status = businessStatus({
    ...place,
    oh: place.oh || place.regularOpeningHours || null,
    utcOffset: place.utcOffset != null ? place.utcOffset : place.utcOffsetMinutes,
  });
  const state = status.open === true ? "Open" : status.open === false ? "Closed" : null;
  const distance = distanceLabel !== undefined
    ? distanceLabel
    : userDistance == null ? null : formatDistanceMiles(userDistance) + " mi";
  const isCuratorPick = scoredPlace._members?.ownerPick === true;
  const facts = [
    showRating && Number(place.rating) > 0 ? `${Number(place.rating).toFixed(1)}★` : null,
    place.reviews ? compactCount(place.reviews) + " reviews" : null,
    priceLabel(place.priceLevel ?? place.price_level ?? place.priceNum),
    state,
    distance,
    // v8.69 — a WHEN fact, for a card whose subject only happens on certain
    // nights. It rides here rather than in the chip lane for a measured
    // reason: at 390px that lane already overflows (275px of content in a
    // 226px box), and it is masked and scroll-clipped by design, so a fact a
    // reader must see to act correctly can be scrolled out of sight there.
    // Caller-supplied and never invented — no value, no fact, exactly like
    // every other slot on this card.
    place.whenFact || null,
    // 2026-08-07: mandatory disclosure for the trending rank component
    // (lib/trendSignal.js — real demand data; lib/wayfindScore TRENDING_BONUS).
    place.trending && place.trend_reason ? "🔥 " + place.trend_reason : null,
  ].filter(Boolean);
  // Owner 2026-08-25: one chip language — TOP {CATEGORY} PICK + rank in a
  // dark circle. Rank 1 used to say "Best … pick" with a gold trophy; that
  // is the rejected merchandising chip. lib/topPickAward.js is the only
  // composer (strips a trailing "pick" so "Local pick" cannot become
  // "top local pick pick").
  // An EARNED, dated Wayfind award (lib/wayfindAwards.js) takes the one
  // credential slot ahead of the live rank chip: one credential per card.
  const award = wayfindAwardFor(place) || topPickAward({ category, rank, curator: isCuratorPick });
  // v6.87 (owner): the rank-summary fallback ("Our #1 pick — 4.9★ with 921
  // reviews, and it holds up.") is GONE — rating, reviews, rank, price,
  // status and distance already render above in `facts`/`award`, and
  // restating them here was the generic filler this rule exists to kill.
  // THE CARD HOOK LAW (owner, 2026-08-20): the take is the PLACE — sourced
  // why-go / known-for — never the host page theme (birthday deal, local-edit
  // offer, guide occasion, rail title, pickReason, insider note). Callers
  // still pass `editorial`; toHookLine is the global lock so a leaked
  // pick.blurb / birthdayWhy cannot paint. Unusable → empty slot. Never invent.
  // `aiSummary` is a validated { card_line_1, card_line_2 } CARD_SUMMARY
  // (lib/editorialValidator.js already rejected anything generic, a
  // fragment, or card-data-repeating before this ever reached the client).
  // If NEITHER exists, nothing renders in this slot — no template fallback.
  const suppliedTake = matchesSavedSummaryLead(editorial, place.name, savedCopy?.summary) ? "" : toHookLine(editorial, place.name);
  const storedTake = (!suppliedTake || editorialTier !== "wayfind") && savedCopy?.line;
  const take = storedTake || suppliedTake;
  const validAiSummary = !take && (aiSummary?.card_line_1 && aiSummary.card_line_2 ? aiSummary : savedCopy?.summary);
  const fact = savedCopy?.fact || placeFact;
  const takeTier = storedTake ? savedCopy.tier : editorialTier;
  const hasTake = !!(take || validAiSummary || fact);
  const placeFallback = <PlaceCardPhotoFallback name={place.name} category={category} />;
  const showsPhoto = !!(retrySrc || primaryPhoto) && imgFailed !== primaryPhoto;
  const noMedia = hideMissingPhoto && !showsPhoto;
  // 2026-10-29: NO ACTION IS A LINK ANY MORE — save included. The old
  // pre-hydration <a href="/p/{id}?action=save"> was followed by crawlers and
  // headless browsers, and the deep-link handler saved the place for them
  // (week of 2026-10-19: every one of 300 PostHog `save` events was that
  // replay; lib/deepLinkAction.js). Save is a <button> carrying the same
  // [ACTION_ATTR] contract as Like/Dislike/Share, so a tap before hydration is
  // queued by the inline bridge (lib/cardActionAttrs.js) and replayed into the
  // real handler — a human loses nothing, a crawler finds nothing to follow.
  // v8.29 — WIRED, OR THE CARD WIRES ITSELF. `fb.hydrated` is false on the
  // server and on the hydrating render, so the markup React reconciles against
  // is byte-identical to the HTML that was sent (the no-JS anchor); the swap to
  // a real button happens on the render right after, which is an update, not a
  // mismatch. Net effect: the anchor exists only while the page cannot run the
  // handler anyway, and a tap after hydration can never be a navigation.
  const doSave = onSave || (cardActionsReadOnly ? content.toggleSave : fb.hydrated ? (e, p) => fallbackSave(p, { surface }) : null);
  const doLike = onLike || (cardActionsReadOnly ? content.toggleLike : fb.hydrated ? (e, p) => fallbackLike(p, { surface, position: rank }) : null);
  const doDislike = onDislike || (cardActionsReadOnly ? content.toggleDislike : fb.hydrated ? (e, p) => fallbackDislike(p, { surface, position: rank }) : null);
  // v8.30.1 — share joins the other three. It is the only action in this row
  // that took the raw prop, so it was the only one a caller could leave dead —
  // and <DaypartRail> did exactly that on every rail drop. The card's share
  // contract is onShare(place): every render site in the app passes that shape,
  // so the fallback matches it rather than the (e, place) shape save/like use.
  const doShare = onShare || (cardActionsReadOnly ? content.share : fb.hydrated ? (p) => fallbackShare(p, { surface }) : null);
  const isSavedNow = onSave ? !!saved : cardActionsReadOnly ? content.saved : fb.hydrated ? !!fb.saved[place.id] : !!saved;
  const isLikedNow = onLike ? !!liked : cardActionsReadOnly ? content.liked : fb.hydrated ? !!fb.liked[place.id] : !!liked;
  const isDislikedNow = onDislike ? !!disliked : cardActionsReadOnly ? content.disliked : fb.hydrated ? !!fb.disliked[place.id] : !!disliked;
  // What the bridge replays into. Assigned during render, read only from the
  // layout effect, so a queued tap always meets the CURRENT handlers.
  handlersRef.current = { like: doLike, dislike: doDislike, save: doSave, share: doShare, place };
  const partner = placePartnerPick(place, pinQ);
  const partnerSurface = commerceSurfaceForPlaceCard(surface);
  const partnerRail = railPlacementCode(partnerSurface);
  const partnerHref = partner ? commerceHref({
    provider: partner.provider,
    offerId: partner.offerId,
    surface: partnerSurface,
    contentId: place.id,
  }) : null;
  // v8.33 — never let a curation lookup take a card down. creatorVideosFor()
  // is pure and dependency-free, but this component renders on embed surfaces
  // with hand-built rows, and a thrown lookup here would blank a whole guide.
  let creatorVideos = [];
  try { creatorVideos = creatorVideosFor(place) || []; } catch (e) { creatorVideos = []; }
  const openCard = (event) => {
    const target = event && event.target;
    if (target && typeof target.closest === "function" && target.closest("a,button,input,select,textarea,[role='button']")) return;
    if (!tapIntent.shouldOpen()) return;
    // v7.16 (map): an in-app caller (the map's bottom card) opens the detail
    // SHEET instead of navigating away and losing the map. href remains the
    // fallback and the crawlable link.
    if (onOpen) { onOpen(place); return; }
    if (cardHref && typeof window !== "undefined") window.location.assign(cardHref);
  };

  return (
    <>
    <li ref={cardRef} data-iconic-place-card data-card-opens-detail data-place-id={place.id}
      onPointerDown={tapIntent.onPointerDown} onPointerMove={tapIntent.onPointerMove}
      onPointerUp={tapIntent.onPointerUp} onPointerCancel={tapIntent.onPointerCancel}
      onClick={openCard} className={`wf-place-card${fallCardClass(place.id, siteDay)}${spookyOverFall(place, siteDay)}${trendPulseClass(place)}${awardWinnerClass(award)}${isCuratorPick ? " is-curator-pick" : ""}${isLikedNow ? " is-liked" : ""}${isDislikedNow ? " is-disliked" : ""}${hasTake ? "" : " is-no-take"}${take && editorialMore && cardHref ? " has-more" : ""}${cta || ReserveSlot ? " has-cta" : ""}${noMedia ? " is-no-media" : ""}`} data-rank={rank || undefined} style={{ listStyle: "none", cursor: cardHref ? "pointer" : "default" }}>
      {/* v8.62 (owner, 2026-08-26, live): the Wayfind Score sits in the top
          right corner of the CARD, never on the photo. Direct child of
          .wf-place-card so the shared css.js rule anchors it to the card. */}
      {score != null ? <div className="wf-place-card-score"><WayfindScoreBadge score={score} staticRoot /></div> : null}
      <div className="wf-place-card-layout">
        {noMedia ? null : <div className="wf-place-card-media">
        {/* v8.70 — LAZY IS OPT-OUT, because in one container it never
            fires at all and a lazy image there is a PERMANENTLY blank
            one. Measured on production 2026-08-27, inside the homepage
            rail's drop (.wf8-pcrail): every card `inView: true`, the
            rail scrolled 2294px horizontally, a vertical nudge on top,
            thirteen seconds elapsed — ZERO of eight images loaded
            (complete:false, currentSrc:""). Removing the attribute from
            one of them loaded the SAME url in 7ms, and a HEAD on it
            returned 200 image/jpeg the whole time. So this is not a
            slow network, a bad path or the spend gate; the intersection
            heuristic simply does not resolve for images mounted into a
            horizontal scroller that a tap has just expanded.
            #979 found and fixed the identical thing on the fall EVENT
            tiles in DaypartRail and the place cards next to them were
            left behind — same bug, different component.
            Default stays lazy: this card also renders far below the
            fold on landing pages, where lazy works and matters. */}
          {showsPhoto
            ? (
              <CardPhoto
                src={retrySrc || primaryPhoto}
                data-fallback={samePlacePhotoFallback}
                alt=""
                loading={eagerMedia ? "eager" : "lazy"}
                decoding="async"
                optimizePartner={surface === "theme_park_rail"}
                {...(mediaPriority ? { fetchpriority: mediaPriority } : null)}
                // A stale ref gets one identity-safe retry through /api/photo
                // by the same place ID. If it fails, show the labelled fallback.
                onError={(ev) => {
                  const fb = ev.currentTarget.dataset.fallback;
                  if (fb) {
                    ev.currentTarget.dataset.fallback = "";
                    // Do not assign the uncredited place URL to img.src.
                    setCreditedRetry({ id: place.id, src: fb });
                  } else { setImgFailed(primaryPhoto); }
                }}
                hideCredit={!!photoAttr && !!primaryPhoto}
                creditPlaceId={place.id}
                style={{ objectFit: "cover" }}
              />
            )
            : placeFallback}
          <AwardSticker award={award} />
          {/* Same on-photo credit line as RailCard.js. */}
          {photoAttr && primaryPhoto
            ? (photoAttrHref
                ? <a
                    className="wf-place-card-photo-attr"
                    href={photoAttrHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={"Photo: " + photoAttr}
                    aria-label={"Photo credit: " + photoAttr + " (new tab)"}
                    onClick={(e) => e.stopPropagation()}
                  >{shortPhotoCredit(photoAttr, { linked: true })}</a>
                : <span className="wf-place-card-photo-attr" title={"Photo: " + photoAttr} aria-label={"Photo credit: " + photoAttr}>{shortPhotoCredit(photoAttr)}</span>)
            : null}
        </div>}
        <div className="wf-place-card-content" style={{ position: "relative" }}>
          <div className="wf-place-card-title-row" style={{ display: "flex", alignItems: "flex-start" }}>
            <div className="wf-place-card-heading">
              {/* Cards listed beside a numbered map keep their pin number here, in the
                  heading, never on the photo (owner, 2026-12-22). */}
              {(noMedia || mapNumbered) && rank ? <span className="wf-place-card-listno" aria-label={"Rank " + rank}>{rank}</span> : null}
              <span className="wf-place-card-category">{category}</span>
              <AwardListRank award={award} rank={rank} />
              <a className="wf-place-card-name" href={cardHref} onClick={onOpen ? (e) => { e.preventDefault(); e.stopPropagation(); onOpen(place); } : undefined} style={{ display: "block", color: "#F8F5EE", textDecoration: "none" }}>{place.name}</a>
              {placeWhere ? <div className="wf-place-card-where">{placeWhere}</div> : null}
            </div>
          </div>

          <div className="wf-place-card-meta" style={{ display: "flex", alignItems: "center", flexWrap: "wrap" }}>
            {facts.map((fact) => <span key={fact} style={{ color: fact === "Open" ? "#22C55E" : fact === "Closed" ? "#EF4444" : fact.startsWith("🔥") ? "#FB923C" : undefined, fontWeight: fact.startsWith("🔥") ? 700 : undefined }}>{fact}</span>)}
          </div>

          {award && award.wayfindAward ? <AwardBand award={award} /> : award ? (
            <div className={`wf-place-card-award${award.wayfindAward ? " is-wayfind-award" : award.curator ? " is-curator" : ` is-rank-${award.rank}`}`} aria-label={award.wayfindAward ? award.ariaLabel : award.curator ? "Personally selected by Wayfind's curator" : undefined}>
              <span className="wf-place-card-award-icon" aria-hidden="true">{award.icon}</span>
              <span>{award.label}</span>
            </div>
          ) : null}

          {/* v6.88 (owner): `intentLabel` used to render an inert <span> here
              repeating the page's own eyebrow text ("Best of", "Trending now",
              ...) on every single card — not a link, not a badge about the
              place, just the list's own name stamped on each row for no
              reason. The user already sees what list they're looking at from
              the page header; removed entirely rather than replaced. This row
              is for real per-card badges only, matching home.js's canonical
              PlaceCard (clickable category chips, never decorative repeats). */}
          {/* v8.19 (owner: "these cut-off pills are driving me nuts … an
              intelligent way to present ALL of the experience pills with no
              cutoffs"). flexWrap:wrap + a 30px crop showed a SLIVER of the
              second row. The row is now a single horizontal swipe lane:
              every pill present, none ever cropped — .wf-place-card-highlights
              in css.js carries the nowrap/scroll/fade treatment. */}
          <div className="wf-place-card-highlights-wrap">
          <div className="wf-place-card-highlights" ref={laneRef}>
            {/* Catalog-backed chips open discovery with the place's city. The
                older experience handlers still serve keys outside the catalog. */}
            {/* v7.15 (owner, 2026-08-11) removed these — "i told you i don't
                like the bubbles either".

                v8.5 (owner, 2026-08-16) REVERSES THAT, explicitly: "i want the
                place card to look like it used to, it looked premium and it had
                experience pills on them... bring that everywhere."

                DATED NOTE SO NOBODY UNDOES IT AGAIN: v7.15 above is SUPERSEDED,
                not forgotten. Two owner calls a week apart in opposite
                directions; this is the later one. check-collection-look §8
                encoded the v7.15 rule, and has been re-pointed with the same
                note rather than deleted.

                The engine never went away, so this restores the RENDER only,
                byte-for-byte from b5c46763^ rather than rewritten. */}
            {/* v8.17 (owner: "i asked for the water conditions you still did
                not deliver"). The caller's `badge` — live water conditions on
                the beach rail, the trending flame — is a DISCLOSURE, and it
                rendered AFTER the decorative tag pills, so on a card with two
                pills the one-row clamp (.wf-place-card-highlights, 30px)
                clipped the water chip clean off. Fort De Soto showed
                "Nature & trails · Outdoor" and no water; the pier next to it
                showed water only because it had one pill. Disclosures render
                FIRST; the clamp trims decoration instead. */}
            {cardCoupon ? (
              <span className="wf-place-card-deal" title={cardCoupon.title || "Deal available"}>🏷️ Deal</span>
            ) : null}
            {badge || null}
            {expTags.map((tag) => {
              const facet = cardExperienceFacet(tag.key, tag.label);
              const discoveryHref = facet && experienceDiscoveryHref({ facet, near: experienceNear });
              if (discoveryHref) return <a key={tag.key} href={discoveryHref} data-experience-chip="" onClick={(e) => e.stopPropagation()}>{tag.icon} {tag.label} ›</a>;
              if (tag.key === "cuisine") return <span key={tag.key}>{tag.icon} {tag.label}</span>;
              return <button key={tag.key} type="button" onClick={(e) => {
                e.stopPropagation();
                if (onBadge) onBadge(tag.key, place);
                else window.location.assign("/?exp=" + encodeURIComponent(tag.key));
              }}>{tag.icon} {tag.label} ›</button>;
            })}
            {partnerHref ? (
              <a
                href={partnerHref}
                target="_blank"
                rel="sponsored nofollow noopener"
                data-commerce-owner="IconicPlaceCard"
                aria-label={`Partner ${partner.product === "tour" ? "tours" : partner.product === "transfer" ? "transfers" : partner.product === "storage" ? "luggage storage" : "tickets"} for ${place.name} via ${partner.merchant}`}
                title="Partner link. Wayfind may earn a commission; rankings never change."
                onClick={(event) => {
                  const clickId = mintClickId();
                  const live = commerceHref({ provider: partner.provider, offerId: partner.offerId, surface: partnerSurface, contentId: place.id, clickId });
                  if (live && event.currentTarget) event.currentTarget.href = live;
                  try { emitCommerce("commerce_cta_clicked", { surface: partnerSurface, ...(partnerRail ? { rail: partnerRail } : {}), provider: partner.provider, merchant: partner.merchant, offer_id: partner.offerId, content_id: place.id, click_id: clickId, disclosure_version: "partner-place-v1" }); } catch {}
                }}
                className="wf-ticket-pill"
              >{/* v8.22 (owner: "it doesn't have to have so many letters —
                  be more concise"). Merchant + arrow is the whole message;
                  the title/aria keep the full disclosure.

                  v8.29 (owner: "display the tickets from viator on the place
                  cards ... make it look premium and fancy not ghetto like
                  this"). Same words, same disclosure, same one row — but it
                  was a bare <a> with one inline colour sitting in a lane of
                  real chips, so the ONE monetised affordance on the card was
                  the least designed thing on it. It is now a ticket: stamped
                  label, perforated stub rule, merchant in the reading weight,
                  and a drawn glyph instead of an emoji that renders as a
                  different picture on every platform. Styling only — the href,
                  the click-id mint, the commerce event and the rel are
                  untouched. */}
                <TicketGlyph />
                <span className="wf-ticket-pill-lb">{partner.product === "tour" ? "Tours" : partner.product === "transfer" ? "Transfers" : partner.product === "storage" ? "Storage" : "Tickets"}</span>
                <span className="wf-ticket-pill-sep" aria-hidden="true" />
                <span className="wf-ticket-pill-mr">{partner.merchant}</span>
                <span className="wf-ticket-pill-ar" aria-hidden="true">↗</span>
              </a>
            ) : null}
          </div>
          {/* v8.22 (owner: "indicate that the pills are scrollable — someone
              looking at it won't know"). Chevron renders only while the lane
              measurably overflows and the reader is not at its end. */}
          {laneMore ? <span className="wf-pill-more" aria-hidden="true">›</span> : null}
          </div>
          {/* v8.89 — TWO TIERS, ONE SLOT. The accent bar is how Wayfind says
              "this is our read", so it belongs to copy Wayfind wrote or
              verified. The descriptive tier — the wf_inventory line and the
              validated pool summary — answers the same question ("what is this
              place known for") and is worth showing, on 1,824 more cards near
              the flagship reader, but it is not a verdict and does not get to
              look like one. Same slot, same typography, no bar. */}
          {take ? (
            <div className={"wf-place-card-take" + (takeTier === "known" ? " is-known-for" : "")}>{take}</div>
          ) : validAiSummary ? (
            <div className="wf-place-card-take">
              <div>{validAiSummary.card_line_1}</div>
              <div style={{ marginTop: 2 }}>{validAiSummary.card_line_2}</div>
            </div>
          ) : fact ? <div className="wf-place-card-take is-known-for" data-place-fact>{fact}</div> : null}
          {/* 2026-10-01 — the door to the full read (owner: "place it on the
              card so the user will want to open the card"). Opt-in: only a
              caller whose detail view holds the long editorial passes it, and
              it only shows under a real take — never a cue to an empty sheet. */}
          {take && editorialMore && cardHref ? (
            <a className="wf-place-card-more" href={cardHref} onClick={onOpen ? (e) => { e.preventDefault(); e.stopPropagation(); onOpen(place); } : (e) => e.stopPropagation()}>{editorialMore}<span aria-hidden="true">{" \u203a"}</span></a>
          ) : null}
          {rankingNote ? <div style={{ color: "#8791A4", fontSize: 9.5, marginTop: 4 }}>{rankingNote}</div> : null}

          {/* v8.34 — the creator credit sits directly above the bottom interactive
              band (CTA + actions), matching home.js PlaceCard and RailCard so
              all three renderers share one identical slot order. */}
          <CreatorCardMark videos={creatorVideos} />

          {/* Stay-card / Reserve CTA lives directly above the Save/Like/Dislike/Share
              row. stopPropagation keeps a tap on the CTA from also opening the
              card's detail sheet. */}
          {cta ? <div className="wf-place-card-cta" onClick={(e) => e.stopPropagation()}>{cta}</div>
            : ReserveSlot ? <ReserveSlot place={place} surface={surface} lane={reserveEntry.lane} />
            : !cardActionsReadOnly && <PlaceCardDefaultAction key={place.id} place={place} href={cardHref} label={detailActionLabel || "View place"}
                onOpen={onOpen ? () => onOpen(place) : undefined} surface={surface} rank={rank} />}
          <div className="wf-place-card-actions wf-sheet-card-actions">
            {/* v8.11 (owner, 2026-08-18): DIRECTIONS IS OFF THE CARD FACE —
                "remove the directions from the place cards; only when the user
                goes into the card details will they [see] the directions
                button, so everything fits in one row." Save / Like / Dislike /
                Share is the row, one line. The capability is unchanged where
                it belongs: the detail sheet (Detail.js) keeps its Directions
                terminal, and directionsHref() below still powers it. Same
                shape as v8.5's "+ Itinerary off the card face" call. */}
            {/* v8.5 (owner): "+ Itinerary" is OFF THE CARD FACE — a fifth
                control crowded the row. Save / Like / Dislike / Share is the row.

                THE CAPABILITY AND THE STORE ARE UNTOUCHED: onItinerary is still
                accepted, addToItinerary() still writes wayfind_trips through
                Trips.addPlaceToTrips, and quickSaveFavorite still auto-files a
                saved place into its city trip. Kept as a prop so re-exposing it
                elsewhere needs no plumbing.

                AND THIS FIXES A REGRESSION I SHIPPED IN #774. The `: (<a>♡ Save</a>)`
                fallback below belongs to the onSave ternary — it is what an
                unwired caller renders. #774 inserted the itinerary block between
                them and re-parented the fallback to onItinerary, so any surface
                passing onSave but NOT onItinerary drew TWO save controls. It is
                back where it belongs. */}
            <button
              type="button"
              className={"wf-place-card-save" + (isSavedNow ? " is-active" : "")}
              {...{ [ACTION_ATTR]: "save", [PLACE_ATTR]: place.id }}
              aria-label={isSavedNow ? "Remove from saved: " + place.name : "Save " + place.name}
              aria-pressed={isSavedNow}
              onClick={(e) => { e.stopPropagation(); e.preventDefault(); if (doSave) doSave(e, place); }}
            ><HeartIcon filled={isSavedNow} />{isSavedNow ? "Saved" : "Save"}</button>
            {/* v8.29.6 — ALWAYS A BUTTON (main PR #888), ALWAYS WIRED (v8.29).
                The anchor is gone: a control that promises to register a like
                and instead loads a route is the bug both fixes exist for. The
                handler is `doLike`, which is the caller's when the caller wired
                one and lib/cardActions.js's shared store otherwise — so
                stayOnRailReaction's "no-op when the handler is missing" branch
                is unreachable on a hydrated page rather than the normal case.
                stayOnRailReaction owns stopPropagation + preventDefault, so the
                tap can never fall through to the surrounding list's navigation.

                Legacy read-only surfaces use the isolated content-action store
                so the row stays complete without changing place ranking. */}
            <button
              type="button"
              className={"wf-place-card-like" + (isLikedNow ? " is-active" : "")}
              {...{ [ACTION_ATTR]: "like", [PLACE_ATTR]: place.id }}
              aria-label={isLikedNow ? "Remove like: " + place.name : "Like " + place.name}
              aria-pressed={isLikedNow}
              title={isLikedNow ? "Remove like" : "Like this place"}
              onClick={(e) => stayOnRailReaction(e, doLike, place)}
            ><ThumbIcon /></button>
            <button
              type="button"
              className={"wf-place-card-dislike" + (isDislikedNow ? " is-active" : "")}
              {...{ [ACTION_ATTR]: "dislike", [PLACE_ATTR]: place.id }}
              aria-label={isDislikedNow ? "Remove dislike: " + place.name : "Not for me: " + place.name}
              aria-pressed={isDislikedNow}
              title={isDislikedNow ? "Remove dislike" : "Not for me"}
              onClick={(e) => stayOnRailReaction(e, doDislike, place)}
            ><ThumbIcon down /></button>
            <button className="wf-place-card-share" type="button"
              {...{ [ACTION_ATTR]: "share", [PLACE_ATTR]: place.id }}
              aria-label={"Share " + place.name} onClick={(e) => { e.stopPropagation(); e.preventDefault(); if (doShare) doShare(place); }}>↗ Share</button>
          </div>
        </div>
      </div>
    </li>
    <FeedbackSlot as="li" itemId={place.id} name={place.name} kind={place._event ? "event" : "place"} eventEnd={place._event && (place._event.end || place._event.eventEnd) || null} />
    </>
  );
}

// ── OPT-IN MEMOISATION (v8.79) ──────────────────────────────────────────────
//
// MEASURED on production 2026-08-27, iPhone 14 viewport at 4x CPU throttle,
// six thumb swipes across an open rail:
//
//     16 long tasks · 1573 ms of blocked main thread
//
// The rail drop holds 189 of these cards. Every scroll that moves the photo
// window re-renders the parent, and because this component was not memoised,
// all 189 rebuilt — hooks, action wiring, score badge and all — for a change
// that affects about sixteen of them. That is the owner's "the site jitters".
//
// WHY A PLAIN React.memo WOULD DO NOTHING. The drop's call site builds SIX
// fresh closures per card per render (onSave, onItinerary, onLike, onDislike,
// onShare, onOpen) and a fresh `badge` ELEMENT. Every one of those fails a
// shallow prop comparison on identity, so the default comparator can never hit.
//
// WHY THE COMPARATOR IS OPT-IN. Six surfaces render this card. A comparator
// that quietly ignored function and element props would be correct for the rail
// and a silent staleness bug anywhere a caller legitimately swaps a handler or
// a chip — and `badge` in particular is beachChip(p), which arrives LATE from a
// water-conditions fetch. So a caller must hand over `memoKey`: a string it
// composes from everything that should force a repaint. No memoKey, no
// memoisation, byte-identical behaviour to before this change. The rail is the
// only caller that opts in, and scripts/check-card-memo.mjs proves both halves.
function sameCard(prev, next) {
  // Absent on either side: never memoise. This is the whole safety property —
  // five of the six surfaces keep today's behaviour exactly.
  if (prev.memoKey == null || next.memoKey == null) return false;
  return prev.memoKey === next.memoKey;
}

export default memo(IconicPlaceCard, sameCard);
export { sameCard };
