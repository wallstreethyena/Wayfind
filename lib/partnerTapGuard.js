// lib/partnerTapGuard.js — one tap on a partner ticket button opens the partner once.
//
// WHY THIS EXISTS (2026-12-09)
// wf_affiliate_clicks, Dec 7 to 9: 16 of 61 partner hand-offs were a second or
// third request for the SAME offer 0.4 to 1.3 seconds after the first, nearly
// all on the New Year's Eve page's Ticketmaster buttons. Each repeat carried a
// DIFFERENT click_id. CommerceClickBeacon reuses the first tap's click_id for any
// repeat inside one second, so those repeats never reached the page's React
// scripts: most likely the visitor tapped "Get tickets" before the page had
// finished loading, nothing visibly happened while the redirect was on its way,
// and they tapped again (and again). Every extra tap opened another partner tab
// and wrote another click row, so the counts also overstated real intent.
// The server side of the same fix is lib/affiliateClickAttribution.js
// (one visitor, one offer, one click row inside REPEAT_HANDOFF_MS).
//
// THE FIX
// A tiny inline script (no React, no bundle) registered in app/layout.js before
// any page script runs. On the first tap of a partner link (one of our own
// /api/<route>/go redirects) it marks the button as opening (aria-busy plus a
// dimmed style) for PARTNER_TAP_HOLD_MS; a repeat tap on the same button inside
// that window is cancelled whole (no second tab, no second click row, no second
// analytics event). After the window the button works again, so a blocked
// pop-up or a slow partner never leaves a dead button. A deliberate
// open-in-new-tab (modifier keys, middle click) is never touched, and a page
// restored from the back/forward cache is cleared so the button is live again.
//
// The partner hand-off itself is unchanged: same href, same target, same
// server redirect, same attribution.

export const PARTNER_TAP_HOLD_MS = 2000;
export const PARTNER_GO_PATH = /^\/api\/[a-z0-9-]+\/go$/;
export const PARTNER_TAP_AT_ATTR = "data-wf-tap-at";
export const PARTNER_OPENING_ATTR = "data-wf-opening";

/**
 * Pure decision for one click. Mirrors the inline script exactly and is what the
 * guard test exercises alongside the script itself.
 * @returns {"ignore"|"first"|"repeat"}
 */
export function partnerTapDecision({ href, baseHref, locationHost, lastAt, now, button = 0, modifier = false }) {
  if (button || modifier) return "ignore";
  let u;
  try { u = new URL(String(href || ""), baseHref); } catch { return "ignore"; }
  const host = u.host;
  if (host !== locationHost && !/^(?:www\.)?gowayfind\.com$/.test(host)) return "ignore";
  if (!PARTNER_GO_PATH.test(u.pathname)) return "ignore";
  const last = Number(lastAt) || 0;
  if (last && now - last >= 0 && now - last < PARTNER_TAP_HOLD_MS) return "repeat";
  return "first";
}

/** Inline script for app/layout.js. Window capture phase, so it runs before every other click listener. */
export function partnerTapGuardScript() {
  const rx = PARTNER_GO_PATH.source;
  return `(function(){try{if(window.__wfPartnerTap)return;window.__wfPartnerTap=1;var H=${PARTNER_TAP_HOLD_MS},RX=new RegExp(${JSON.stringify(rx)}),T='${PARTNER_TAP_AT_ATTR}',O='${PARTNER_OPENING_ATTR}';function clear(a){try{a.removeAttribute('aria-busy');a.removeAttribute(O)}catch(_){}}function partner(a){try{var u=new URL(a.getAttribute('href')||'',location.href);if(u.host!==location.host&&!/^(?:www\\.)?gowayfind\\.com$/.test(u.host))return false;return RX.test(u.pathname)}catch(_){return false}}window.addEventListener('click',function(e){try{if(e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;var t=e.target;var a=t&&t.closest?t.closest('a[href]'):null;if(!a||!partner(a))return;var now=Date.now(),last=+(a.getAttribute(T)||0);if(last&&now-last>=0&&now-last<H){e.preventDefault();e.stopImmediatePropagation();return}a.setAttribute(T,String(now));a.setAttribute('aria-busy','true');a.setAttribute(O,'');setTimeout(function(){clear(a)},H)}catch(_){}},true);window.addEventListener('pageshow',function(ev){try{if(!ev.persisted)return;var l=document.querySelectorAll('a['+T+']');for(var i=0;i<l.length;i++){l[i].removeAttribute(T);clear(l[i])}}catch(_){}})}catch(_){}})();`;
}

/** The pressed look while a partner tab opens. Injected once in app/layout.js. */
export const PARTNER_TAP_CSS = `a[${PARTNER_OPENING_ATTR}]{opacity:.7;cursor:progress;transition:opacity .12s ease}`;
