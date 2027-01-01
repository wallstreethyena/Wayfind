// lib/partnerClick.js — the pure decision behind CommerceClickBeacon.
//
// Pulled out of app/components/CommerceClickBeacon.js (a "use client" React
// component) so it can be imported and CALLED directly from a plain-Node test
// (scripts/test-analytics.mjs), per CLAUDE.md's "assert on the CALL, not on
// the string": a structural regex over the component's source proves the code
// LOOKS right, calling this function and reading its return proves it BEHAVES
// right. React itself is not required to load this module.
//
// planPartnerClick() is a PURE function — no DOM, no PostHog, no Google tag,
// no mutation of anything the caller hands in. Given a clicked <a>'s raw href
// attribute, the page's own host, whether the component that rendered the
// anchor already tracks its own clicks, and a click-id minter, it decides
// whether this is a genuine hand-off through one of our four partner redirect
// routes and, if so, exactly what CommerceClickBeacon.js should do about it.
// CommerceClickBeacon.js is the only caller and the only place any of those
// side effects (mutating the DOM href, calling emitCommerce, calling
// forwardToGoogle) actually happen.

import { pageKeyFromPath, sanitizeClientClickId } from "./commerce.js";
import { isFeverImpactLink, unwrapFeverImpactLink } from "./affiliates.js";

function merchantHost(url) {
  let host = url.hostname;
  if (isFeverImpactLink(url.href)) {
    try { host = new URL(unwrapFeverImpactLink(url.href)).hostname; } catch { /* keep host */ }
  }
  return host.replace(/^www\./, "");
}

export const PARTNER_ROUTES = [
  { prefix: "/api/commerce/go", provider: null, joinable: true },
  { prefix: "/api/viator/go", provider: "viator", joinable: true },
  { prefix: "/api/ticketmaster/go", provider: "ticketmaster", joinable: true },
  { prefix: "/api/fever/go", provider: "fever", joinable: true },
  { prefix: "/api/hotels/go", provider: "stay22", joinable: true },
];

// Hosts a partner-redirect click is allowed to resolve against. Matching the
// PATH alone is not proof of origin — an absolute link to another host that
// happens to reuse one of our /api/*/go paths (e.g.
// https://evil.example/api/viator/go) is not a hand-off through OUR redirect
// layer and must never count as one, however it renders on the page.
const OWN_SUFFIXES = ["gowayfind.com"];

function isOwnHost(host, locationHost) {
  const h = String(host || "").toLowerCase();
  if (!h) return false;
  if (locationHost && h === String(locationHost).toLowerCase()) return true;
  return OWN_SUFFIXES.some((suffix) => h === suffix || h === "www." + suffix);
}

// Add the page the tap came from to one of our joinable redirect URLs when it
// has none. /api/ticketmaster/go keeps the path, /api/commerce/go and
// /api/viator/go take the short page key. Returns true when it added one.
function stampPage(next, route, pagePath) {
  if (next.searchParams.get("page")) return false;
  if (typeof pagePath !== "string" || !pagePath.startsWith("/") || pagePath.indexOf("?") >= 0) return false;
  if (route.prefix === "/api/ticketmaster/go" || route.prefix === "/api/fever/go") {
    next.searchParams.set("page", pagePath.slice(0, 160));
    return true;
  }
  if (route.prefix === "/api/commerce/go" || route.prefix === "/api/viator/go") {
    const pk = pageKeyFromPath(pagePath);
    if (pk) { next.searchParams.set("page", pk); return true; }
  }
  return false;
}

/**
 * @param {object} args
 * @param {string} args.href           the clicked <a>'s raw `href` ATTRIBUTE
 *                                      (not the browser-resolved absolute
 *                                      `.href`, which would already carry the
 *                                      page's own origin for a relative link
 *                                      and defeat the host check below).
 * @param {boolean} args.owned         true when the anchor carries
 *                                      data-commerce-owner — the rendering
 *                                      component already records
 *                                      commerce_cta_clicked to PostHog itself.
 * @param {string} [args.locationHost] window.location.hostname of the page
 *                                      the click happened on (a relative href
 *                                      resolves against this).
 * @param {string} [args.fallbackSurface] surface to use when the href carries
 *                                      none of its own.
 * @param {() => string} args.mint     click-id minter (commerce.mintClickId).
 * @returns {null | {
 *   clickId: string,
 *   rewriteHref: string|null,
 *   pageHref: string|null,   // owned links only: the href plus the page, no click_id
 *   emitPostHog: boolean,
 *   googleParams: { provider: string|null, surface: string|null },
 *   ctx: object,
 * }}
 */
export function planPartnerClick({ href, owned, locationHost, fallbackSurface, pagePath, mint }) {
  let url;
  try {
    url = new URL(String(href || ""), locationHost ? "https://" + locationHost : "https://gowayfind.com");
  } catch (e) {
    return null;
  }
  // Only http(s), and only our own host. The host is checked on the RESOLVED
  // URL for every href, relative or not: a protocol-relative href
  // ("//evil.example/api/viator/go") has no scheme but still resolves to a
  // foreign host, and a plain relative href resolves to the page's own host,
  // which isOwnHost accepts.
  if (/^https?:$/i.test(url.protocol) === false) return null;
  if (!isOwnHost(url.hostname, locationHost)) return null;

  const route = PARTNER_ROUTES.find((r) => url.pathname === r.prefix);
  if (!route) return null;

  const q = url.searchParams;
  // Owned links (e.g. GuidePickOffer with target="_blank") rewrite anchor.href
  // in their bubble onClick handler. On a later independent click on the same
  // anchor, q.get("click_id") holds the PREVIOUS click's id, so owned links
  // must always mint a fresh clickId per activation and hand it to the owner
  // via data-wf-click-id.
  const existing = owned ? null : sanitizeClientClickId(q.get("click_id"));
  const clickId = existing || (typeof mint === "function" ? mint() : null);
  if (!clickId) return null;

  let rewriteHref = null;
  let pageHref = null;
  if (route.joinable && !owned) {
    const next = new URL(url.toString());
    next.searchParams.set("click_id", clickId);
    stampPage(next, route, pagePath);
    rewriteHref = next.pathname + "?" + next.searchParams.toString();
  } else if (route.joinable && owned) {
    // An owned link keeps its click_id to its owner (above), but nothing
    // stamped the page: 143 of 173 counted taps Dec 11-21 reached the
    // database with no page, 85 of them the Vrbo buttons on event pages
    // (StayNearbyBox / StayNearbyStrip). The owner's own onClick runs after
    // this capture-phase plan and edits the href it finds, so adding ONLY the
    // page here survives into the request. Never adds or touches click_id.
    const next = new URL(url.toString());
    if (stampPage(next, route, pagePath)) pageHref = next.pathname + "?" + next.searchParams.toString();
  }

  const provider = route.provider || q.get("provider") || null;
  const surface = q.get("surface") || fallbackSurface || null;

  return {
    clickId,
    rewriteHref,
    pageHref,
    emitPostHog: !owned,
    googleParams: { provider, surface },
    ctx: {
      surface,
      provider,
      offer_id: q.get("offer") || null,
      content_id: q.get("content") || null,
    },
  };
}

/**
 * Properties for one `deal_card_outbound`. Same decision as planPartnerClick:
 * only a verified partner redirect, never an organizer link and never a
 * courtesy URL. utm fields are added by lib/track.js, not here. A guide deal
 * card that already emits this event (data-deal-card) must not call it again.
 */
export function partnerOutboundEvent(plan, { href, pagePath } = {}) {
  if (!plan || !plan.googleParams) return null;
  const destination = typeof href === "string" ? href.trim() : "";
  if (!destination || destination.length > 2000) return null;
  const page = typeof pagePath === "string" && pagePath.startsWith("/") && pagePath.indexOf("?") < 0
    ? pagePath.slice(0, 200) : null;
  const partner = plan.googleParams.provider ? String(plan.googleParams.provider).slice(0, 80) : "";
  const surface = plan.googleParams.surface ? String(plan.googleParams.surface).slice(0, 80) : "";
  const dealId = plan.ctx && (plan.ctx.offer_id || plan.ctx.content_id)
    ? String(plan.ctx.offer_id || plan.ctx.content_id).slice(0, 120) : "";
  const out = { href: destination };
  if (partner) out.partner = partner;
  if (page) out.page_path = page;
  if (surface) out.surface = surface;
  if (dealId) out.deal_id = dealId;
  return out;
}

/**
 * An OFF-SITE organizer ticket link (no /api/*go route, no affiliate) that the
 * rendering page marks with data-wf-outbound-ticket="organizer". It earns nothing,
 * but it is still the visitor's ticket intent, so it is recorded once as
 * commerce_cta_clicked with provider "organizer" (the same shape
 * BoHalloweenHaunt's organizerTap uses). Returns null for our own host, a
 * non-http(s) href, or a missing minter. Pure; never rewrites the href.
 */
export function planOrganizerClick({ href, locationHost, surface, contentId, mint }) {
  let url;
  try { url = new URL(String(href || ""), locationHost ? "https://" + locationHost : "https://gowayfind.com"); } catch (e) { return null; }
  if (!/^https?:$/i.test(url.protocol)) return null;
  if (isOwnHost(url.hostname, locationHost)) return null;
  const clickId = typeof mint === "function" ? mint() : null;
  if (!clickId) return null;
  return {
    clickId,
    ctx: {
      surface: surface || null,
      provider: "organizer",
      // A Fever Impact link counts as the seller it leads to (feverup.com), owner 2026-12-18.
      merchant: merchantHost(url),
      content_id: contentId || null,
      click_id: clickId,
    },
  };
}

/**
 * A card row's organizer tap ({ id, slug?, cta: { href } }) in the shared
 * shape: click_id, merchant without "www.", and the event's canonical slug so
 * a hub card and the event page count the same event the same way.
 */
export function planRowOrganizerClick(row, surface, { locationHost, mint } = {}) {
  return planOrganizerClick({ href: row?.cta?.href, locationHost, surface, contentId: row?.slug || row?.id || null, mint });
}
