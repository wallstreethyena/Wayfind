// lib/placeUsefulness.js — pure evaluator and sourcing-provenance contract for
// Wayfind's 6-point Local Page Usefulness Standard (Req 4, 2026-12-07).
//
// Every prioritized Florida place page and local hub is evaluated against six
// practical visitor questions without ever inventing visits or unverified facts:
//   1. whyAndWho      — why choose it & who enjoys it
//   2. budget         — realistic budget (verified admission / free entry / price tier)
//   3. whenToGo       — when to go (hours, seasonal window, best time, typical visit)
//   4. parking        — parking info (PlaceParkingMap verified coords or explicit tip)
//   5. weatherNote    — rainy-day / weather guidance (verified indoor/outdoor or note)
//   6. nearbyPairing  — nearby pairing activity (placeFeaturedIn nearby / city / guide)
//
// Provenance honesty rule:
//   - Only places with verified exact-place_id coverage from Wayfind's own
//     @cindy.selects series carry the team-visit label (with clear disclosure).
//   - All other places carry an explicit clearly-sourced label and must NEVER
//     fabricate first-person visit claims ("we visited", "when we went", etc.).
import { creatorVideosFor } from "./creatorSignals.js";
import { placePath } from "./placePaths.js";
import { resolveInternalHref } from "./internalHref.js";
import { guideChromeLabel } from "./placePageFacts.js";

/**
 * Final address of a guide link on a place page. A retired or consolidated
 * guide (a 2026 holiday guide, things-to-do-in-<town>-florida) 308s to its
 * permanent hub; the page links the hub directly.
 */
export function placeGuideHref(slug) {
  return resolveInternalHref("/guides/" + encodeURIComponent(String(slug)));
}

/**
 * The "From the Wayfind guide" links of a place page: the primary guide plus
 * "Also featured in" guides, each at its final address. An also-in guide whose
 * final address repeats the primary link or another also-in link is dropped.
 */
export function placeGuideLinks(guide) {
  if (!guide || !guide.slug) return { primary: null, also: [] };
  const primary = { slug: guide.slug, title: guide.title, href: placeGuideHref(guide.slug) };
  const seen = new Set([primary.href]);
  const also = [];
  for (const g of Array.isArray(guide.alsoIn) ? guide.alsoIn : []) {
    if (!g || !g.slug) continue;
    const href = placeGuideHref(g.slug);
    if (seen.has(href)) continue;
    seen.add(href);
    also.push({ slug: g.slug, title: g.title, href });
  }
  return { primary, also };
}

export const LOCAL_USEFULNESS_CRITERIA = Object.freeze([
  "whyAndWho",
  "budget",
  "whenToGo",
  "parking",
  "weatherNote",
  "nearbyPairing",
]);

const TEAM_HANDLES = new Set(["cindy.selects"]);

const WEATHER_HINT_RX = /\b(?:rain|rainy|indoor|indoors|outdoor|outdoors|covered|patio|shade|shaded|air[- ]conditioned|sunscreen|storm|weather|umbrella|breeze|heat)\b/i;
// 2026-12-25 (SEO engine): the bare nouns "park" and "lot" made every
// "water park", "beachfront park", "rec park" or "a lot of" sentence a Parking
// note, so /places pages printed the description again under "Parking"
// (Lummus Park, Typhoon Lagoon, Bee Ridge Park, Matheson Hammock). "park" now
// counts only as the verb, and only in a verb context ("you can park on",
// "Park in" at the start of a sentence, "park for free"), so "a park in
// Sarasota" or "community park for an activity" never count (live miss on
// Bee Ridge Park after the first fix). "lot" counts only as a parking lot
// ("free lot", "lot fills").
const PARKING_HINT_RX = /\b(?:parking|garages?|valet|metered|drop[- ]off|trolley|(?:^|(?:to|can|could|you|you'll|then|and|or|please|visitors|guests|drivers|we)\s+)park(?:ed)?\s+(?:at|in|on|for\s+free|free|near|nearby|across|behind|along|here|there|onsite|on-site)|(?:paid|free|public|surface|gravel|grass|dirt|overflow)\s+lots?|lots?\s+(?:fills?|fee|fees))\b/i;
const TIMING_HINT_RX = /\b(?:morning|mornings|afternoon|afternoons|evening|evenings|sunset|sunrise|weekday|weekdays|weekend|weekends|early|late|arrive|rush|wait|crowd|crowds|line|lines|hours?|open|opens|close|closes|season|seasonal|before\s+\d|after\s+\d|\d\s*(?:am|pm))\b/i;

// Detects fabricated first-person visit prose on venues the Wayfind team has
// not personally visited.
const FIRST_PERSON_VISIT_RX = /\b(?:we visited|when we visited|we went|when we went|on our visit|during our visit|we tried|we ordered|our favorite dish|i visited|i went there|when i visited)\b/i;

const TEAM_VISIT_LABEL = "Sourcing: Includes first-hand notes from Wayfind's @cindy.selects video coverage alongside verified venue details and public Google listings. Wayfind is an independent guide, not affiliated with the places listed. Confirm hours and prices before you go.";
const EDITORIAL_SOURCED_LABEL = "Sourcing: Compiled from Wayfind editorial research, official venue details, and public Google listings (not a personal team visit). Wayfind is an independent guide, not affiliated with the places listed. Confirm hours and prices before you go.";

const str = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);

function formatRangeText(raw) {
  const t = str(raw);
  if (!t) return null;
  return t
    .replace(/(\$|[\d])\s*[-\u2013\u2014]\s*(\$|[\d])/g, "$1 to $2")
    .replace(/\s+/g, " ")
    .trim();
}

function firstSentence(raw, maxLen = 160) {
  const t = formatRangeText(raw);
  if (!t) return null;
  if (t.length <= maxLen) return t;
  const cut = t.slice(0, maxLen);
  const boundary = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  if (boundary >= 30) return cut.slice(0, boundary + 1).trim();
  const cand = t.slice(0, maxLen - 1);
  const sp = /\s/.test(t[maxLen - 1]) ? cand.length : cand.lastIndexOf(" ");
  const base = (sp > 20 ? cand.slice(0, sp) : cand).trim().replace(/[,;:\-\u2013\u2014]+$/, "");
  return base ? base + "…" : t.slice(0, maxLen);
}

// The place's own name never counts as a hint: "Bahama Breeze" is not a
// weather note and "Heat Nightclub" is not a heat warning (2026-12-25: every
// Bahama Breeze page printed its description again as "Weather & setting").
export function withoutPlaceName(text, name) {
  const t = typeof text === "string" ? text : "";
  const n = str(name);
  if (!t || !n || n.length < 3) return t;
  const esc = n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return t.replace(new RegExp(esc, "gi"), " ");
}

// Two rows of "Know before you go" must never say the same thing twice.
function sameSentence(a, b) {
  const norm = (v) => String(v || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const x = norm(a);
  const y = norm(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const head = Math.min(48, x.length, y.length);
  return head >= 24 && x.slice(0, head) === y.slice(0, head);
}

function matchingSentence(sources, rx, name = null) {
  for (const src of sources) {
    const t = str(src);
    if (!t) continue;
    const parts = t.match(/[^.!?]+(?:[.!?]+|$)/g) || [t];
    for (const part of parts) {
      const cleaned = part.replace(/\s+/g, " ").trim();
      if (cleaned && rx.test(withoutPlaceName(cleaned, name))) return cleaned;
    }
  }
  return null;
}

function shortProvenanceLabel(kind, placeObj) {
  if (kind === "team_visit") {
    return "Verified first-hand Wayfind visit (@cindy.selects) + verified public venue details.";
  }
  if (placeObj) {
    if (placeObj.rating != null) {
      return "Verified public venue details + Google ratings (not a personal team visit).";
    }
    return "Verified public venue details (not a personal team visit).";
  }
  return "Verified public venue details + Google listings (not a personal team visit).";
}

/**
 * Determine honest sourcing provenance for a place by exact Google place_id
 * (accepts either a place_id string or a merged place object).
 * Never fuzzy-matches by name; defaults to clearly sourced editorial copy.
 */
export function placeSourcingProvenance(idOrPlace) {
  const placeObj = idOrPlace && typeof idOrPlace === "object" ? idOrPlace : null;
  const existingKind = placeObj && str(placeObj.sourcingKind);
  const existingLabel = placeObj && str(placeObj.sourcingLabel);
  if ((existingKind === "team_visit" || existingKind === "editorial_sourced") && existingLabel) {
    return {
      kind: existingKind,
      shortLabel: shortProvenanceLabel(existingKind, placeObj),
      label: existingLabel,
    };
  }
  const placeId = str(placeObj ? (placeObj.id || placeObj.place_id || placeObj.placeId) : idOrPlace);
  let hasTeamVisit = false;
  if (placeId) {
    try {
      const videos = creatorVideosFor({ id: placeId });
      hasTeamVisit = Array.isArray(videos)
        && videos.some((v) => v && typeof v.creator === "string" && TEAM_HANDLES.has(v.creator.toLowerCase()));
    } catch {
      hasTeamVisit = false;
    }
  }
  const kind = hasTeamVisit ? "team_visit" : "editorial_sourced";
  return {
    kind,
    shortLabel: shortProvenanceLabel(kind, placeObj),
    label: hasTeamVisit ? TEAM_VISIT_LABEL : EDITORIAL_SOURCED_LABEL,
  };
}

/**
 * True when copy contains an unverified first-person visit claim for a venue
 * that is NOT verified as a team visit.
 */
export function hasUnverifiedFirstPersonClaim(text, sourcingKind = "editorial_sourced") {
  if (sourcingKind === "team_visit") return false;
  return FIRST_PERSON_VISIT_RX.test(String(text || ""));
}

/**
 * Assess how many of the 6 local usefulness dimensions a merged place record
 * currently satisfies using only verified held data (never invented facts).
 */
export function assessPlaceUsefulness(p, { featured = null } = {}) {
  const place = p && typeof p === "object" ? p : {};
  const copy = [place.description, place.knownFor, place.standout, place.vibeCheck, place.bestFor, place.localTip, place.watchOut, place.weatherNote, place.parkingNote]
    .filter((v) => typeof v === "string" && v.trim())
    .join(" ");

  const whyAndWho = Boolean(
    str(place.description) || str(place.knownFor) || str(place.standout) || str(place.vibeCheck)
    || str(place.bestFor) || (place.guide && str(place.guide.blurb))
  );
  const budget = Boolean(
    str(place.admission) || place.isFree === true || str(place.priceBand)
    || str(place.priceSummary) || str(place.price)
  );
  const whenToGo = Boolean(
    str(place.bestTime) || str(place.duration) || str(place.seasonalClosure)
    || (str(place.localTip) && TIMING_HINT_RX.test(place.localTip))
    || (Array.isArray(place.hours) && place.hours.some((h) => str(h)))
  );
  const hasCoords = typeof place.lat === "number" && Number.isFinite(place.lat)
    && typeof place.lng === "number" && Number.isFinite(place.lng)
    && !place.approximate;
  const hintCopy = withoutPlaceName(copy, place.name);
  const parking = Boolean(hasCoords || str(place.parkingNote) || PARKING_HINT_RX.test(hintCopy));
  const weatherNote = Boolean(str(place.weatherNote) || WEATHER_HINT_RX.test(hintCopy));
  const nearbyPairing = Boolean(
    (featured && Array.isArray(featured.nearby) && featured.nearby.some((n) => n && str(n.name)))
    || (featured && featured.city && (featured.city.landing || featured.city.florida))
    || (featured && Array.isArray(featured.culture) && featured.culture.some((c) => c && (str(c.title) || str(c.metro))))
    || (place.guide && str(place.guide.slug))
  );

  const checks = { whyAndWho, budget, whenToGo, parking, weatherNote, nearbyPairing };
  const satisfied = LOCAL_USEFULNESS_CRITERIA.filter((k) => checks[k]);
  const missing = LOCAL_USEFULNESS_CRITERIA.filter((k) => !checks[k]);
  const provenance = placeSourcingProvenance(place);

  return {
    score: satisfied.length,
    total: LOCAL_USEFULNESS_CRITERIA.length,
    checks,
    satisfied,
    missing,
    provenance,
    unverifiedFirstPerson: hasUnverifiedFirstPersonClaim(copy, provenance.kind),
  };
}

export const evaluatePlaceUsefulness = assessPlaceUsefulness;

/**
 * Build the visible "Know before you go" usefulness items for /places/[id]
 * strictly from verified facts already held on `p` and `featured`.
 * Empty or missing dimensions are omitted — never guessed or filled with
 * placeholders.
 */
export function placeUsefulnessSummary(p, { featured = null } = {}) {
  const place = p && typeof p === "object" ? p : {};
  const assessment = assessPlaceUsefulness(place, { featured });
  const items = [];

  // 1. Why go & who it suits
  let whyText = null;
  if (str(place.bestFor)) {
    whyText = firstSentence(place.bestFor, 180);
    items.push({ key: "whyAndWho", label: "Who it suits", text: whyText });
  } else {
    const whySource = str(place.knownFor) || str(place.standout) || str(place.vibeCheck)
      || str(place.description) || (place.guide && str(place.guide.blurb));
    if (whySource) {
      whyText = firstSentence(whySource, 160);
      items.push({ key: "whyAndWho", label: "Why go", text: whyText });
    }
  }

  // 2. Realistic budget (verified admission / free / price tier only)
  const budgetText = str(place.admission)
    ? formatRangeText(place.admission)
    : (place.isFree === true
      ? "Free entry"
      : (str(place.priceSummary) || (str(place.priceBand) ? formatRangeText(place.priceBand) : str(place.price))));
  if (budgetText) {
    items.push({ key: "budget", label: "Budget", text: budgetText });
  }

  // 3. When to go (verified timing / seasonal / duration / hours)
  let whenText = null;
  if (str(place.bestTime)) {
    whenText = firstSentence(place.bestTime, 160);
    const dur = str(place.duration) ? formatRangeText(place.duration) : null;
    if (dur && !whenText.toLowerCase().includes(dur.toLowerCase())) {
      whenText = `${whenText} (Typical visit: ${dur})`;
    }
  } else if (str(place.seasonalClosure)) {
    whenText = str(place.seasonalClosure);
  } else if (str(place.duration)) {
    whenText = `Typical visit: ${formatRangeText(place.duration)}`;
  } else if (str(place.localTip) && TIMING_HINT_RX.test(place.localTip)) {
    whenText = firstSentence(matchingSentence([place.localTip], TIMING_HINT_RX) || place.localTip, 160);
  } else if (Array.isArray(place.hours) && place.hours.some((h) => str(h))) {
    whenText = "Hours listed below.";
  }
  if (whenText) {
    items.push({ key: "whenToGo", label: "When to go", text: whenText });
  }

  // 4. Parking (explicit verified note, or verified map pin coords — never invented prices)
  const hasCoords = typeof place.lat === "number" && Number.isFinite(place.lat)
    && typeof place.lng === "number" && Number.isFinite(place.lng)
    && !place.approximate;
  const parkingMatch = matchingSentence([place.parkingNote, place.watchOut, place.localTip, place.description], PARKING_HINT_RX, place.name);
  const parkingSentence = parkingMatch && !sameSentence(parkingMatch, whyText) ? parkingMatch : null;
  if (parkingSentence) {
    items.push({ key: "parking", label: "Parking", text: firstSentence(parkingSentence, 170) });
  } else if (hasCoords) {
    items.push({ key: "parking", label: "Parking", text: "Nearby parking pins and directions are in the map below." });
  }

  // 5. Weather & indoor/outdoor setting (verified venue context only)
  let weatherText = str(place.weatherNote) ? firstSentence(place.weatherNote, 170) : null;
  if (!weatherText) {
    const matched = matchingSentence([place.watchOut, place.localTip, place.vibeCheck, place.standout, place.description], WEATHER_HINT_RX, place.name);
    if (matched) {
      const candidate = firstSentence(matched, 170);
      if (candidate && !sameSentence(candidate, whyText)) {
        weatherText = candidate;
      } else {
        const hasIndoor = /\b(?:indoor|indoors|air[- ]conditioned)\b/i.test(matched);
        const hasOutdoor = /\b(?:outdoor|outdoors|patio|open[- ]air)\b/i.test(matched);
        const hasShade = /\b(?:shaded|shade|covered|umbrella)\b/i.test(matched);
        if (hasIndoor && hasOutdoor) weatherText = "Includes both indoor and outdoor areas.";
        else if (hasIndoor && hasShade) weatherText = "Includes indoor and shaded areas.";
        else if (hasIndoor) weatherText = "Indoor areas noted in venue details.";
        else if (hasShade && hasOutdoor) weatherText = "Shaded or covered outdoor areas noted.";
        else if (hasShade) weatherText = "Shaded or covered areas noted.";
        else if (hasOutdoor) weatherText = "Outdoor setting; plan around local Florida weather.";
        // Nothing concrete about the setting: say nothing rather than print
        // the "Why go" sentence a second time.
        else weatherText = null;
      }
    }
  }
  if (weatherText) {
    items.push({ key: "weatherNote", label: "Weather & setting", text: weatherText });
  }

  // 6. Nearby pairing (verified Wayfind destinations / hubs / guide only)
  let links = [];
  if (featured && Array.isArray(featured.nearby) && featured.nearby.length > 0) {
    links = featured.nearby
      .filter((n) => n && str(n.name))
      .slice(0, 2)
      .map((n) => ({
        label: str(n.name),
        href: str(n.id) ? placePath(str(n.id)) : null,
      }));
  } else if (featured && featured.city && (featured.city.landing || featured.city.florida)) {
    const hub = featured.city.landing || featured.city.florida;
    links = [{ label: hub.label, href: hub.href }];
  } else if (featured && Array.isArray(featured.culture) && featured.culture.length > 0) {
    const c = featured.culture.find((x) => x && (str(x.title) || str(x.metro)));
    if (c) links = [{ label: str(c.title) || str(c.metro), href: "/culture/" + encodeURIComponent(c.metro) }];
  } else if (place.guide && str(place.guide.slug)) {
    links = [{ label: "Explore " + guideChromeLabel(place.guide.title, place.guide.slug), href: placeGuideHref(place.guide.slug) }];
  }
  if (links.length > 0) {
    items.push({
      key: "nearbyPairing",
      label: "Nearby pairing",
      text: links.map((l) => l.label).join(", "),
      links,
    });
  }

  return {
    ...assessment,
    items,
  };
}
