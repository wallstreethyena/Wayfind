// lib/guideCta.js — ONE primary CTA per guide, resolved through THE predicate.
//
// Hick's law: choice overload suppresses action. Guides currently render, PER
// PICK, a "Check tours & tickets" link, a "Check rates" link and an "Open in
// Wayfind" link, plus a floating pill at the bottom. Measured dwell on these
// pages is 0-25s and bounce is ~50%, so almost nobody reaches the end and the
// ones who do face a wall. This resolves exactly one monetized action per guide.
//
// THE SINGLE PREDICATE. Tour/attraction guides resolve through
// lib/bookingResolve.bookingTargets() — the same function the app's Detail sheet
// uses. Before this, guide pages called Aff.experienceGoUrl()/hotelSearchUrl()
// directly per pick, which is a parallel resolution path: two ways to turn a
// place into a booking href, which is how an earning link once rendered with no
// FTC disclosure. One predicate, two callers.
//
// Server-safe: no React, no browser globals, imports only server-safe libs.
import { bookingTargets } from "./bookingResolve.js";
import { couponForPlaceName, couponEndsLabel, couponIsLive, COUPONS } from "./coupons.js";
import { siteTodayStr } from "./siteTime.js";
import { viatorProductGoUrl, vrboUrl } from "./affiliates.js";
import { isSearchAsBookHref, isDeniedViatorSku } from "./viatorDenylist.js";
import { eventTicketCta } from "./eventTicketDeals.js";
import { placePartnerPick } from "./placePartnerPicks.js";
import { commerceHref, withPageParam } from "./commerce.js";
import { AFFILIATE_MERCHANTS } from "./affiliateLibrary.js";
import { isSeoRedirectedPath } from "./seoRedirects.js";

const HIDDEN_CTA = Object.freeze({
  kind: "none", href: null, label: null, sponsored: false, monetized: false, deal: null, place: null, exact: false,
});

// Search dests never paint as Book / Tickets / Viator. bookQuery is a
// search query, not a product. The Crystal River guide leaked
// /api/viator/go?q=…&intent=search as a Book hop onto searchResults.
export function paintGuideCta(cta) {
  if (!cta) return HIDDEN_CTA;
  if (cta.kind === "tour" && !cta.exact) return HIDDEN_CTA;
  if (isSearchAsBookHref(cta.href)) return HIDDEN_CTA;
  return cta;
}

// Which mapping a guide takes. Derived from the guide's own data, not a list of
// slugs — a new guide gets the right CTA without editing this file.
export function guideIntent(g) {
  if (!g || !Array.isArray(g.picks)) return "none";
  if (g.picks.some((p) => p && p.hotel)) return "hotel";
  // A restaurant guide is one whose picks are places to eat. The title/keyword
  // carries that far more reliably than the picks do, because a pick is a
  // section heading ("Tickets, timing, and the cash catch"), not a venue.
  const t = ((g.title || "") + " " + (g.keyword || "")).toLowerCase();
  if (/restaurant|eat|dining|food|sandwich|brunch|breakfast|dinner/.test(t)) return "restaurant";
  if (g.picks.some((p) => p && (p.viatorUrl || p.bookQuery))) return "tour";
  return "none";
}

// A guide pick adapted to the `detail` shape bookingTargets() expects. The
// resolver needs id/name/address/types; a guide pick has name + bookQuery. The
// region supplies the city so the Viator fallback is geo-correct — without it the
// tracked search defaulted to Viator's featured cities (the Coquina->Mumbai bug).
function pickAsDetail(pick, region) {
  return {
    id: "guide:" + String(pick.name || "").slice(0, 60),
    name: pick.bookQuery || pick.name || "",
    address: ", " + (region || "Orlando") + ", FL",
    // `tourist_attraction` is what makes isTicketyPlace() admit it. A guide pick
    // that is a beach or natural feature must NOT carry it — the beach exclusion
    // in isTicketyPlace is what stops free sand getting a Viator CTA.
    types: ["tourist_attraction", "point_of_interest"],
  };
}

/**
 * The venue a "See tickets for X" label may name, or null when nothing here can
 * be named honestly.
 *
 * WHY THIS IS NOT JUST pick.name (2026-08-06). A guide pick name is EDITORIAL —
 * it is a section heading, not a venue. #606 fixed that for the render-time
 * upgrade path after production shipped
 * "See tickets: What the hour actually covers". This is the sibling path: when a
 * pick carries a curated viatorUrl, guidePrimaryCta labelled it
 * "See tickets for {pick.name}" and rendered
 * "See tickets for Gatorland: the classic park" — the same defect, one code path
 * over, and it was invisible locally because no pick resolves verifiedUrl
 * without an API key.
 *
 * A curated viatorUrl IS a human asserting "this pick has this product", so
 * naming the pick is legitimate — but only the venue part of it. Everything from
 * the first colon or dash onward is the editorial garnish.
 *
 * Returns null when what remains is prose rather than a venue, so the caller can
 * fall back to a label that names nothing it cannot stand behind.
 */
export function pickVenueLabel(name) {
  const head = String(name || "").split(/\s*[:\u2014\u2013]\s*/)[0].trim();
  if (!head) return null;

  // A VENUE IS SHORT AND PROPER-NOUN SHAPED. Length alone is not enough: the
  // string that shipped to production, "What the hour actually covers", is 29
  // characters and starts with a capital, so a length-plus-leading-capital test
  // accepts it. Prose is distinguished by having many words, most of them
  // lowercase.
  //
  // Judged on the ratio of proper-noun CARRIERS (connectors discounted):
  //   "Gatorland"                            1/1  -> venue
  //   "Winter Park Scenic Boat Tour"         5/5  -> venue
  //   "Museum of Fine Arts"                  3/3  -> venue ("of" discounted)
  //   "What the hour actually covers"        1/4  -> prose
  //   "Seventh Avenue and the cigar legacy"  2/4  -> prose
  const words = head.split(/\s+/).filter(Boolean);
  if (!words.length || words.length > 6) return null;
  // Connectors are neutral: they appear in real venue names ("Museum of Fine
  // Arts") and in prose alike, so counting them in the denominator would reject
  // the venue. Judge on the words that actually carry the name.
  const CONNECTORS = new Set(["of", "the", "and", "at", "on", "in", "de", "la", "el", "a"]);
  const carriers = words.filter((w) => !CONNECTORS.has(w.toLowerCase()));
  if (!carriers.length) return null;
  const proper = carriers.filter((w) => /^[A-Z0-9]/.test(w)).length;
  if (proper / carriers.length < 0.8) return null;
  return head;
}

/**
 * Resolve the ONE primary CTA for a guide.
 *
 * Returns { kind, href, label, sponsored, monetized, deal } — or
 * { kind: "none", monetized: false } when nothing resolves.
 *
 * `monetized` is what primary_cta_null keys off: it is FALSE for the Directions
 * terminal, which is the acknowledged non-monetized outcome and does NOT suppress
 * the event.
 */
// The second button on a partner named guide: the merchant's other seller,
// named only as that partner. Undercover Tourist stays the primary because
// the event registry already pins the one day ticket.
function merchantPartnerButtons(g, primaryProvider) {
  const merchant = AFFILIATE_MERCHANTS.find((m) => m && m.key === g.merchantKey);
  if (!merchant) return undefined;
  const buttons = [];
  for (const partner of merchant.partners || []) {
    if (!partner || partner.provider === primaryProvider || partner.provider !== "tiqets" || !partner.offerId) continue;
    const href = commerceHref({
      provider: partner.provider,
      offerId: partner.offerId,
      surface: "guide",
      contentId: String(g.eventTicket || merchant.key),
    });
    if (!href) continue;
    buttons.push({
      href,
      label: "Tiqets",
      provider: partner.provider,
      offerId: String(partner.offerId),
      sponsored: true,
      monetized: true,
      exact: true,
    });
  }
  return buttons.length ? buttons : undefined;
}

function resolvePrimaryCta(g, todayIso) {
  const intent = guideIntent(g);
  const region = (g && g.region) || "Orlando";
  const today = todayIso || siteTodayStr();

  // v9.0 — AN EVENT'S OWN TICKET. A guide ABOUT an event (the fall-events
  // roundup) names the wf_events id whose ticket is sold through the pinned
  // Undercover Tourist row in lib/eventTicketDeals.js. Same registry every
  // event card and /florida-events page reads, same /api/commerce/go redirect
  // (partner URL never in the DOM, crawlers refused, click attributable), same
  // product-integrity rule: a separately-ticketed night can only resolve to
  // an "event-ticket" row, so a day pass can never wear a haunt's name here.
  // Returned as kind "deal" so GuideConversion attributes the click to the
  // deal provider path rather than defaulting to viator. An unmapped id
  // resolves to nothing and the rungs below take over — never a dead link.
  if (g && g.eventTicket) {
    const t = eventTicketCta(g.eventTicket, { surface: "guide" });
    if (t && t.href) {
      // `eventTicketPlace` is the venue-shaped name the button may carry
      // ("Halloween Horror Nights"); a guide that omits it gets the registry's
      // own label, never a heading turned into a button (the #606 defect).
      // partnerButton: the button names only the partner (the Christmas card
      // rule). place stays empty so the step label does not append the venue.
      const partnerOnly = g.partnerButton === true && typeof t.via === "string" && t.via.trim();
      const name = partnerOnly ? null : (String(g.eventTicketPlace || "").trim() || null);
      const more = partnerOnly ? merchantPartnerButtons(g, t.provider) : undefined;
      return {
        kind: "deal", href: t.href, sponsored: true, monetized: true, exact: true,
        place: name, deal: null,
        ...(partnerOnly ? { provider: t.provider, offerId: t.offer_id } : {}),
        label: partnerOnly ? t.via.trim() : (name ? `${name} tickets` : t.label.replace(/\s*↗\s*$/, "")),
        ...(more ? { more } : {}),
      };
    }
  }

  // A guide that is plainly about one admission park may name that exact
  // place here. Resolution stays in the same curated place-partner map used
  // by Detail cards, including its retired-product gate. No name fragment,
  // search result, or partner URL can become a ticket button through this
  // rung. Event admission above remains more specific and therefore wins.
  if (g && g.parkTicketPlace) {
    const place = String(g.parkTicketPlace).trim();
    const partner = placePartnerPick({ name: place });
    const href = partner && commerceHref({
      provider: partner.provider,
      offerId: partner.offerId,
      surface: "guide",
      contentId: "guide:" + place,
    });
    if (partner && href) {
      return {
        kind: "deal", href, sponsored: true, monetized: true, exact: true,
        provider: partner.provider, offerId: partner.offerId,
        // A partner product that is a TOUR, not admission (a Viator clear-kayak
        // or e-bike tour at a free park), must not be sold as "Tickets for the
        // park". The guide names what the product is in parkTicketLabel, and
        // that label must name the place so the button says where it goes.
        place, deal: null, label: honestPartnerLabel(g.parkTicketLabel, place) || `Tickets for ${place}`,
        // Admission TO the named place may carry that place's own rating; a
        // tour product sold under the place (parkTicketLabel) may not.
        proof: g.parkTicketLabel ? "none" : "place",
      };
    }
  }

  // A guide may also name ONE exact Viator tour from Wayfind's live experience
  // catalogue (wf_experiences, kept honest by the link_ok pipeline and
  // re-checked by /api/commerce/go at click time) when the tour is the
  // bookable version of one of the guide's own picks (2026-10-08). Same
  // redirect and same shape as the place-partner rung above: an opaque offer
  // id, never a URL in the guide. The label must name the place and fit the
  // button (honestPartnerLabel), so a kayak tour is never sold as "Tickets".
  if (g && g.partnerTour) {
    const t = g.partnerTour;
    const offerId = String(t.offerId || "").trim();
    const place = String(t.place || "").trim();
    const label = honestPartnerLabel(t.label, place);
    const href = t.provider === "viator" && /^\d+P\d+$/.test(offerId) && !isDeniedViatorSku(offerId) && label
      ? commerceHref({ provider: "viator", offerId, surface: "guide", contentId: "guide:" + place })
      : null;
    if (href) {
      return {
        kind: "deal", href, sponsored: true, monetized: true, exact: true,
        provider: "viator", offerId, place, deal: null, label,
      };
    }
  }

  if (intent === "hotel") {
    // Reuse the tracked hotel redirect shared by Stays and event pages.
    const pick = g.picks.find((p) => p && p.hotel);
    const t = bookingTargets(
      { id: "guide:" + pick.name, name: pick.name + " " + region, address: ", " + region + ", FL", types: ["lodging", "hotel"] },
      "hotels", null, region);
    // Keep raw booking.com links out of earning CTAs.
    if (t.tu && !/booking\.com/i.test(String(t.tu))) {
      return { kind: "hotel", href: t.tu, label: "Check rates & availability", sponsored: true, monetized: true, deal: null, place: pick.name, exact: false };
    }
  }

  if (intent === "restaurant") {
    // A guide may name the registry deal it is ABOUT. #18 is a guide about the
    // Clipp certificate programme itself, so its terminal is that offer rather
    // than a per-restaurant coupon that happens to match a pick name. Still one
    // registry and still live-gated: this READS COUPONS by id, it does not carry
    // a URL of its own, and an expired or unknown id resolves to nothing rather
    // than to a dead link.
    if (g.dealId) {
      const d = COUPONS.find((c) => c && c.id === g.dealId);
      if (d && couponIsLive(d, today)) {
        return {
          kind: "deal", href: d.url, label: d.cta || "Get the deal", sponsored: true, monetized: true,
          exact: true, place: d.business,
          deal: { code: d.code || null, ends: couponEndsLabel(d) || null, title: d.title || null },
        };
      }
    }
    // A registry deal for a place the guide actually mentions. Real expiry only —
    // couponEndsLabel reads the data, and couponIsLive has already hidden
    // anything past its date. Never a hardcoded deadline.
    for (const p of g.picks) {
      const c = couponForPlaceName(p && p.name, today);
      if (c) {
        return {
          kind: "deal", href: c.url, label: "Get the deal", sponsored: true, monetized: true,
          exact: true, place: p.name, proof: "place",
          deal: { code: c.code || null, ends: couponEndsLabel(c) || null, title: c.title || null },
        };
      }
    }
    // No deal: Directions to the standout is the HONEST primary. It earns
    // nothing, and that is the point — it is a real next step rather than a
    // manufactured one.
    const standout = g.picks[0];
    if (standout) {
      return {
        kind: "directions", monetized: false, sponsored: false, deal: null, place: standout.name, exact: false, proof: "place",
        href: "https://www.google.com/maps/dir/?api=1&destination=" +
          encodeURIComponent((standout.name || "") + ", " + region + ", FL"),
        label: "Get directions",
      };
    }
  }

  if (intent === "tour") {
    // A guide may name the registry deal it is ABOUT — same rule and same code
    // as the restaurant rung above (#18), because the CityPASS rows carry empty
    // match arrays by design (they are bundles, not places), so the per-pick
    // couponForPlaceName loop below can never reach them. Still one registry,
    // still live-gated, never a URL written in a guide.
    if (g.dealId) {
      const d = COUPONS.find((c) => c && c.id === g.dealId);
      if (d && couponIsLive(d, today)) {
        return {
          kind: "deal", href: d.url, label: d.cta || "Get the deal", sponsored: true, monetized: true,
          exact: true, place: d.business,
          deal: { code: d.code || null, ends: couponEndsLabel(d) || null, title: d.title || null },
        };
      }
    }
    // A LIVE DEAL BEATS A SEARCH. Measured on the identical intent_partner_rail,
    // 2026-07-25 -> 08-05, owner excluded: undercover_tourist deals drew 5 clicks
    // from 23 viewers (~17%) while generic viator drew 2 from 39 (~5%). The
    // restaurant rung above already prefers the registry; the tour rung never
    // looked, even though the registry carries 18 live ATTRACTION offers
    // (CityPASS, The Florida Aquarium, The Ringling). Same registry, same
    // live-gating, same real-expiry rule — no new source of truth.
    for (const p of g.picks) {
      const c = couponForPlaceName(p && p.name, today);
      if (c) {
        return {
          kind: "deal", href: c.url, label: c.cta || "Get the deal", sponsored: true, monetized: true,
          exact: true, place: p.name, proof: "place",
          deal: { code: c.code || null, ends: couponEndsLabel(c) || null, title: c.title || null },
        };
      }
    }

    // THE predicate. Verified product when one cleared the default-deny gate.
    // Search dests (bookQuery → experienceGoUrl?intent=search) are not Book —
    // skip them. Hide, do not pin a Crystal River SKU, do not invent 236862P2.
    for (const p of g.picks) {
      if (!p || (!p.viatorUrl && !p.bookQuery)) continue;
      const topItem = p.viatorUrl ? { url: p.viatorUrl } : null;
      const t = bookingTargets(pickAsDetail(p, region), "entertainment", topItem, region);
      if (!t.tk) continue;

      const exact = !!t.verifiedUrl;
      // A curated viatorUrl used to become a BARE partner href via
      // bookingTargets -> viatorDirectUrl (pid/mcid on viator.com). Culture
      // pages wrap the same shape through viatorProductGoUrl so
      // /api/viator/go fires provider_redirect_started. Same destination,
      // our handoff. Do not change the product — only the href host.
      const href = (exact && p.viatorUrl)
        ? (viatorProductGoUrl(p.viatorUrl, region, "guide", "guide") || t.tk)
        : t.tk;
      if (!exact || isSearchAsBookHref(href)) continue;
      const venue = pickVenueLabel(p.name);
      return {
        kind: "tour", href, sponsored: true, monetized: true, deal: null, place: p.name, exact: true,
        label: venue ? `See tickets for ${venue}` : "See tickets & availability",
      };
    }
  }

  return { kind: "none", href: null, label: null, sponsored: false, monetized: false, deal: null, place: null, exact: false };
}

// Topical tokens a guide is "about" — its title + keyword, minus generic travel
// filler, singularised so "manatees"/"manatee" and "tours"/"tour" match. Used
// only to relate ACROSS regions; same-region matching never needs it.
const GUIDE_TOKEN_STOP = new Set([
  "guide", "local", "complete", "florida", "best", "day", "trip", "trips",
  "things", "near", "your", "with", "from", "that", "this", "what", "when",
  "where", "tour", "visit", "thing", "ultimate", "real", "honest", "weekend",
  "family", "date", "night", "cheap", "budget", "kids", "free", "great",
  "perfect", "little", "hidden", "gem", "gems", "trip", "getaway", "the",
]);
function guideTokens(g) {
  const raw = ((g && g.title) || "") + " " + ((g && g.keyword) || "");
  const out = new Set();
  for (let w of raw.toLowerCase().match(/[a-z]+/g) || []) {
    if (w.length > 3 && w.endsWith("s")) w = w.slice(0, -1); // crude singularise
    if (w.length >= 4 && !GUIDE_TOKEN_STOP.has(w)) out.add(w);
  }
  return out;
}
function tokenOverlap(a, b) {
  let n = 0;
  for (const t of a) if (b.has(t)) n++;
  return n;
}

/**
 * The one "continue" card — a sibling guide, same region first so the next step
 * is actually usable. When a guide is ALONE in its region (the Nature Coast
 * paddle/springs cluster — Weeki Wachee, Cocoa Beach — each sit in a region of
 * one), the old alphabetical fallback handed the reader an unrelated beach
 * day-trip. Now the next step stays on-theme through two signals, in order:
 *
 *   1. an explicit `cluster` tag (collision-proof — "Weeki Wachee's spring" must
 *      never link to "Disney *Springs*" just because the word matches), then
 *   2. topical token overlap of title+keyword as the tiebreak and the general
 *      cross-region case.
 *
 * Still ONE card (Hick's law, per check-guide-conversion) and deterministic (no
 * randomness, sorted iteration) so the page stays SSG-stable.
 */
export function guideContinue(g, slug, allGuides) {
  // A consolidated or retired guide 308s to its permanent hub, so it is never a
  // "Next" target (alphabetically florida-christmas-boat-parades-2026 led every
  // Florida-region guide's card and linked a redirect from 8 pages).
  const keys = Object.keys(allGuides || {}).filter((k) => k !== slug && !isSeoRedirectedPath("/guides/" + k));
  if (!keys.length) return null;
  const sameRegion = keys.filter((k) => allGuides[k] && allGuides[k].region === (g && g.region));
  if (sameRegion.length) {
    const pick = sameRegion.sort()[0];
    return { slug: pick, title: allGuides[pick].title };
  }
  // No same-region sibling. Score every candidate: same cluster dominates
  // (+1000, so a curated cluster always beats an accidental word match), then
  // topical token overlap. Sorted iteration makes ties resolve alphabetically
  // and keeps the result stable across builds.
  const mine = guideTokens(g);
  const myCluster = g && g.cluster;
  let best = keys.slice().sort()[0], bestScore = -1;
  for (const k of keys.slice().sort()) {
    const cg = allGuides[k];
    let score = tokenOverlap(mine, guideTokens(cg));
    if (myCluster && cg && cg.cluster === myCluster) score += 1000;
    if (score > bestScore) { bestScore = score; best = k; }
  }
  return { slug: best, title: allGuides[best].title };
}

// v8.29.5 — THE STEP NAMES THE PLACE (owner, 2026-08-20: "these next steps are
// really not very clear we need to make it clear for the user and make sure
// that we have deep links for those and we are going to get paid").
//
// Every rung above returns a verb and nothing else — "Get the deal", "Book
// tickets", "Get directions" — while the line UNDER the button already reads
// "4.4★ · 573 reviews · The Ringling Grillroom". So the page knew the place and
// the button did not, and a reader had to look below a call to action to find
// out what it was a call to. `place` is already on every CTA this module
// returns; this is the one place that spends it.
//
// LENGTH IS A REAL CONSTRAINT, not a style preference: this button is a single
// centred line inside an 18px-padded card at 390px. A name is trimmed at 30
// characters on a word boundary, and if the composed label still cannot fit it
// falls back to the bare verb rather than wrapping to two lines or truncating
// mid-word. Nothing here changes an href, a rel, a provider or an event — the
// deep links and their tracking are exactly as the rungs built them.
const MAX_STEP_LABEL = 44;

function trimName(name) {
  const v = String(name || "").trim().replace(/\s+/g, " ");
  if (!v) return "";
  if (v.length <= 30) return v;
  const cut = v.slice(0, 30);
  const sp = cut.lastIndexOf(" ");
  return (sp > 12 ? cut.slice(0, sp) : cut).replace(/[\s,·-]+$/, "") + "\u2026";
}

export function namedStepLabel(cta) {
  if (!cta || !cta.label || !cta.place) return cta && cta.label;
  const place = trimName(cta.place);
  if (!place) return cta.label;
  // Already names it (a registry cta like "Save $10 at Yoder's") — leave it be.
  if (String(cta.label).toLowerCase().includes(String(cta.place).toLowerCase().slice(0, 12))) return cta.label;
  const joined =
    cta.kind === "directions" ? `Directions to ${place}`
    // "Check rates & availability · <a hotel name>" cannot fit a phone button,
    // and dropping the place to keep the longer verb is the wrong trade: the
    // NAME is the information. Shorten the verb, keep the hotel.
    : cta.kind === "hotel" ? `Check rates \u00b7 ${place}`
    : cta.kind === "deal" ? `${cta.label} at ${place}`
    : `${cta.label} \u00b7 ${place}`;
  return joined.length <= MAX_STEP_LABEL ? joined : cta.label;
}

// A guide-supplied partner label is used only when it names the place (its
// first word at least) and fits a phone button; anything else falls back to
// the generic "Tickets for <place>" rather than shipping an unchecked string.
export function honestPartnerLabel(label, place) {
  const l = String(label || '').replace(/\s+/g, ' ').trim();
  const first = String(place || '').trim().split(/\s+/)[0];
  if (!l || !first || l.length > MAX_STEP_LABEL) return null;
  if (!l.toLowerCase().includes(first.toLowerCase())) return null;
  return l;
}

// PROOF SCOPE (2026-10-18, owner t5u). The line under the CTA used to show the
// Google rating of whatever place name the CTA carried — so a Viator kayak
// tour sold under "Lido Key" showed South Lido Key Beach Park's 587 Google
// reviews, and the Ybor tour showed a Days Inn's 2.9★. A rating may appear
// only when the destination IS that place (its admission, a deal at it,
// directions to it): `proof: "place"`. Every other CTA — a tour product, an
// event ticket, a hotel search, a programme deal — carries `proof: "none"`.
// Missing = none (fail closed). The page labels the source ("Google").
export function ctaProofScope(cta) {
  return cta && cta.proof === "place" ? "place" : "none";
}

export function guidePrimaryCta(g, todayIso) {
  const cta = resolvePrimaryCta(g, todayIso);
  const labeled = (!cta || !cta.label) ? cta : { ...cta, label: namedStepLabel(cta) };
  return paintGuideCta(labeled);
}

// One whole-home alternative on the Magic Kingdom hotels guide. Resort cards
// keep their own hotel booking slots; this is the existing vrboUrl('orlando')
// handoff with a guide-only surface so the CJ sid is not the detail sheet's.
export const GUIDE_VRBO_SLUG = "best-hotels-near-magic-kingdom";
export const GUIDE_VRBO_SURFACE = "guide_mk_hotels";
export const GUIDE_VRBO_LABEL = "Vacation rentals near Disney on Vrbo";

export function guideVacationRentalCta(slug) {
  if (slug !== GUIDE_VRBO_SLUG) return null;
  const href = vrboUrl("orlando", GUIDE_VRBO_SURFACE);
  if (!href) return null;
  let u;
  try { u = new URL(href, "https://www.gowayfind.com"); } catch { return null; }
  if (u.pathname !== "/api/commerce/go") return null;
  if (u.searchParams.get("provider") !== "vrbo" || u.searchParams.get("offer") !== "vrbo-orlando") return null;
  if (u.searchParams.get("surface") !== GUIDE_VRBO_SURFACE) return null;
  u.searchParams.set("content", GUIDE_VRBO_SLUG);
  return {
    href: withPageParam(u.pathname + "?" + u.searchParams.toString(), "g-" + GUIDE_VRBO_SLUG),
    label: GUIDE_VRBO_LABEL,
    provider: "vrbo",
    offerId: "vrbo-orlando",
    surface: GUIDE_VRBO_SURFACE,
    sponsored: true,
  };
}
