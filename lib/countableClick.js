// lib/countableClick.js — which affiliate redirect counts as a click.
//
// Dependency-free on purpose: lib/commerce.js ships in the browser bundle, and
// lib/redirectTrafficClass.js (node:crypto, Supabase) must not follow it there.
//
// Measured 2026-11-09 (PostHog provider_redirect_started, week of Nov 2): 2,100
// redirects, 53 from Florida, 461 from SG/CN/HK, 509 from BR/IN/AR/MX/VN/PK/BD,
// and 294 carrying a client click id. Most of the volume is not a person
// tapping a Wayfind button, so a raw count overstates affiliate demand.
//
// Counted = the request was classed human (not crawler, prefetch, QA, burst or
// our own automation) AND it carries proof of a tap on our page: the client
// click id, our first-party cookie or Referer, or a known direct-link surface
// (bio links, newsletter, QR). Reporting only. It never gates the redirect or
// a booking attribution row: an ad-blocked person's booking still attributes.
export const COUNTED_CLICK_PROOFS = Object.freeze(["client_click_id", "first_party_cookie", "first_party_referer", "direct_link"]);
const PROOFS = new Set(COUNTED_CLICK_PROOFS);

export function isCountableClick({ trafficClass, clickProof } = {}) {
  return trafficClass === "human" && PROOFS.has(String(clickProof || ""));
}
