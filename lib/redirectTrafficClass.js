// lib/redirectTrafficClass.js — who is following an affiliate redirect?
//
// Shared by every go route under app/api (commerce, viator, hotels, ticketmaster).
// /api/eats/go has no route module in app/ today; if it returns it must call
// gateRedirectTraffic() too (scripts/check-redirect-traffic-class.mjs discovers
// go routes on disk and fails on one that does not).
//
// WHY (verified in PostHog by the lead, provider_redirect_started):
//  - 2026-10-21 12:08Z: five AWS Ashburn IPs (140.248.50.86/.96/.97/.108,
//    54.164.169.207) each fired 8-10 redirects across 8-10 DIFFERENT offers in
//    ~12 s, UA "Chrome/129.0" (no patch digits, a headless fingerprint).
//  - 2026-10-20: one Windows-Chrome actor swept every summer_picks_* rail.
//  - 2026-10-22 21:24-21:26Z: 52 redirects / 34 offers in 2 min from the
//    owner's own Claude-in-Chrome QA session.
//  - All $process_person_profile=false (no PostHog cookie). 10-21 had 466 US
//    redirects and 0 commerce_cta_clicked.
// Real browser UAs, so lib/crawler.js isCrawler() cannot see them. They are
// separable by OPT-IN (our own QA says so) and by BEHAVIOUR (burst).
//
// CLASSES
//   human     unchanged: real partner redirect, event traffic_class "human".
//   prefetch  204 + no-store. Must not count, must not reach a partner.
//   qa        302 to our own site, provider_redirect_refused, partner never resolved.
//             Also our OWN test traffic (2026-10-31): a session tagged wf_test (the
//             wf_attr cookie or ?wf_test= on the go link) and our verifier scripts'
//             UAs (lib/crawler.js isInternalVerifier). PostHog 10-28/29: ~220 of our
//             own test hits (UAs "node", "WayfindVerify", wf_test sessions) went
//             through to Viator and other partners, inflating our affiliate traffic.
//             The refusal carries X-Wayfind-Refused: qa/<reason> so a link checker
//             can tell "refused as test" from "broken link".
//   synthetic same as qa (burst detector, or a crawler UA if a caller asks).
//
// FAIL OPEN. Anything unreadable, missing or erroring classifies "human". A
// refused real customer costs more than a leaked bot click.
import { createHash } from "node:crypto";
import { isCrawler, isSyntheticMonitor, isInternalVerifier, isStaleRotationUa, isPlainDesktopUa } from "./crawler.js";
import { landingFromCookieHeader } from "./campaignAttribution.js";
import { distinctIdFromCookies } from "./serverEvents.js";
import { sbEnv } from "./serverCache.js";
import { evaluateProductionWrite, classifySyntheticTraffic } from "./productionWriteFirewall.js";

// BURST THRESHOLD. Evidence: each Ashburn IP touched 8-10 distinct offers in
// ~12 s; the owner's QA burst touched 34 in 2 min; a person browsing taps one
// or two partner links a minute. The 7th distinct offer inside the window from
// one IP+UA (no PostHog cookie) is refused, so the first 6 still pass.
export const BURST_DISTINCT_OFFERS = 6;
export const BURST_WINDOW_S = 60;
// Hot-path budget for the shared-state lookup; on timeout we fail open.
export const BURST_STATE_TIMEOUT_MS = 350;

// SINGLE-OFFER REPEAT & UNATTACHED FLOOD THRESHOLDS (2026-12-10).
// Multi-offer burst detection (above) only counts distinct offers, so a robot
// hammering ONE old partner link repeatedly keeps distinct_offers === 1 forever
// and bypasses both distinct-offer burst checks and the US-outside-Florida /
// non-desktop exemptions. A real visitor tapping without cookies taps 1-3 times
// per hour; repeated cookieless hits to the same offer receive the one-tap
// Continue interstitial (wf_confirm=1), never a dead end for a person, while
// stopping automated link hammers from reaching partners or inflating click logs.
export const SINGLE_OFFER_WINDOW_S = 3600;
export const SINGLE_OFFER_UNPROVEN_MAX = 3;
export const SINGLE_OFFER_COOKIELESS_MAX = 15;
export const OFFER_UNATTACHED_FLOOD_MAX = 20;
export const SINGLE_OFFER_REASONS = Object.freeze({
  UNPROVEN_REPEAT: "single-offer-repeat-unproven",
  COOKIELESS_REPEAT: "single-offer-repeat-burst",
  UNATTACHED_FLOOD: "single-offer-unattached-flood",
});

/**
 * Canonicalize an offer key for redirect burst/hammer tracking so query-string
 * cache-busters on a partner product URL cannot evade per-offer aggregation.
 */
export function canonicalRedirectOfferKey(provider, rawTarget) {
  const prov = String(provider || "unknown").trim().toLowerCase() || "unknown";
  const raw = String(rawTarget || "").trim();
  if (!raw) return prov + ":unknown";
  if (/^https?:\/\//i.test(raw)) {
    try {
      const u = new URL(raw);
      const path = (u.pathname || "/").replace(/\/+$/, "") || "/";
      return `${prov}:${u.hostname.toLowerCase()}${path}`;
    } catch {
      return `${prov}:${raw.split(/[?#]/)[0]}`;
    }
  }
  return `${prov}:${raw}`;
}

const hget = (h, k) => {
  try { return h && typeof h.get === "function" ? String(h.get(k) || "").trim() : ""; } catch { return ""; }
};

function cookieValue(cookieHeader, name) {
  for (const part of String(cookieHeader || "").split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return null;
}

// Sec-Fetch-Mode values a browser sends for anything that is NOT a top-level
// navigation (MDN Sec-Fetch-Mode). A link click or window.open is "navigate"
// (with Sec-Fetch-Dest "document"; iframe navigations are navigate/iframe and
// stay human). Missing header (Safari < 16.4, Node, curl) is NOT refused.
const NON_NAVIGATE_MODES = new Set(["cors", "no-cors", "same-origin", "websocket"]);

const NAVIGATION_DESTS = new Set(["document", "iframe", "frame", "fencedframe", "embed", "object"]);

export function prefetchReason(headers) {
  const purpose = (hget(headers, "sec-purpose") + " " + hget(headers, "purpose")).toLowerCase();
  if (/\b(prefetch|prerender)\b/.test(purpose)) return "purpose-prefetch";
  // Next.js router / middleware prefetches (2026-10-28).
  if (hget(headers, "next-router-prefetch") || hget(headers, "x-middleware-prefetch")) return "next-prefetch";
  // NODE'S fetch() (undici: our watchdog, canary, synthetic scripts) sends
  // "sec-fetch-mode: cors" with NO Sec-Fetch-Dest and NO Sec-Fetch-Site
  // (measured on node 22). A real browser sub-resource request always carries
  // Dest too (fetch()/XHR/prefetch = "empty"). So the mode rule needs BOTH, and
  // a lone mode header fails open to human.
  const mode = hget(headers, "sec-fetch-mode").toLowerCase();
  const dest = hget(headers, "sec-fetch-dest").toLowerCase();
  if (NON_NAVIGATE_MODES.has(mode) && dest && !NAVIGATION_DESTS.has(dest)) return "fetch-mode-" + mode;
  return null;
}

// ── 2026-10-28 additions (suspect / head / automation UA) ──────────────────
// The 10-21 Ashburn sweep's UA claimed desktop Chrome 129; the burst gate that
// would catch it by behaviour ships OFF. A real Chrome (>= 80) / Firefox (>= 90)
// sends Sec-Fetch-Site AND Sec-Fetch-Dest on every https navigation; Node's
// fetch sends only "sec-fetch-mode: cors" (measured, see prefetchReason), curl /
// python send none. So a modern-Chrome/Firefox CLAIM with neither Site nor Dest
// is a likely spoofed client, BUT ONLY when it also carries no first-party
// signal (same-site Referer or a cookie we set; see firstPartySignal). It gets
// a noindex Continue page, never a partner 302 and never a dead end; a person
// taps once (wf_confirm=1) and proceeds as human.
// NEVER suspect: in-app browsers (Instagram / Facebook / Pinterest / Android
// "; wv)" WebViews / Line / Snapchat / TikTok — real people, WebView header
// behaviour not ours to bet on), any iOS UA (Fetch Metadata only from 16.4),
// Safari, old versions, no UA at all.
const IN_APP_UA = /\bInstagram\b|\bFBAN\/|\bFBAV\/|\bFB_IAB\/|\[Pinterest\/|; wv\)|\bLine\/|\bSnapchat\b|\bmusical_ly|\bBytedanceWebview|\bTikTok\b/i;
export function spoofedBrowserReason(headers, req) {
  const ua = hget(headers, "user-agent");
  if (!ua || IN_APP_UA.test(ua)) return null;
  if (/\b(?:iPhone|iPad|iPod)\b|CriOS\/|FxiOS\//.test(ua)) return null;
  const chrome = ua.match(/\b(?:Chrome|Edg|OPR)\/(\d+)/);
  const firefox = ua.match(/\bFirefox\/(\d+)/);
  if (!((chrome && Number(chrome[1]) >= 90) || (firefox && Number(firefox[1]) >= 95))) return null;
  if (hget(headers, "sec-fetch-site") || hget(headers, "sec-fetch-dest")) return null;
  // OWNER RULE (2026-10-29): missing Fetch Metadata ALONE never makes a visitor
  // a bot. Privacy extensions, corporate proxies and some embedded Chromiums
  // strip it. Suspect additionally requires NO first-party signal: no
  // same-site Referer and no cookie this site sets. The 10-21 sweep had
  // neither (cookieless, refererless; $process_person_profile=false).
  // OWNER RULE UPDATE (2026-11-11): a same-site Referer alone no longer
  // vouches for a header-less modern Chrome/Firefox claim. Anyone can type a
  // Referer; a real tap from our page in these browsers also sends Fetch
  // Metadata. PostHog Nov 4-11: 495 "human" Viator redirects whose only proof
  // was a gowayfind.com Referer claimed desktop Chrome 90+ from outside the
  // US, from 493 different IPs (one click per IP), against 48 US ones. Only a
  // cookie this site set still exempts. They get the same one-tap Continue
  // page, never a dead end, so a person whose extension strips headers taps
  // once and goes through. Unchanged: iOS, in-app, Safari, old browsers, and
  // any request that sends Fetch Metadata.
  if (hasFirstPartyCookie(headers)) return null;
  return firstPartySignal(headers, req) === "first-party-referer" ? "referer-only-no-fetch-metadata" : "no-fetch-metadata";
}

// Hosts whose Referer proves the click started on one of our own pages.
// blog.gowayfind.com (2026-11-11) is our own site on its own host (next.config.js).
export const FIRST_PARTY_HOSTS = new Set(["gowayfind.com", "www.gowayfind.com", "blog.gowayfind.com"]);
// Cookies the site itself sets, so only a browser that already loaded a
// Wayfind page carries them:
//   ph_<projectKey>_posthog  posthog-js default persistence (localStorage+cookie,
//                            app/components/PostHogProvider.js init).
//   wf_*                     first-party cookies: wf_device (lib/deviceId.js),
//                            wf_rails_collapsed (lib/railCollapse.js),
//                            wf_lunch_reveal_v1 (lib/lunchReveal.js), wf_qa.
const FIRST_PARTY_COOKIE = /^(?:ph_[A-Za-z0-9_-]+_posthog|wf_[A-Za-z0-9_]+)$/;

/**
 * "first-party-referer" | "first-party-cookie" | null. A same-site Referer is
 * gowayfind.com / www.gowayfind.com, or the request's own host (preview
 * deployments, localhost) when the request URL is known.
 */
export function firstPartySignal(headers, req) {
  const ref = hget(headers, "referer");
  if (ref) {
    try {
      const host = new URL(ref).hostname.toLowerCase();
      let own = "";
      try { own = req && req.url ? new URL(req.url).hostname.toLowerCase() : ""; } catch {}
      if (FIRST_PARTY_HOSTS.has(host) || (own && host === own)) return "first-party-referer";
    } catch { /* unparseable Referer is not a signal */ }
  }
  return hasFirstPartyCookie(headers) ? "first-party-cookie" : null;
}

/** True when the request carries a non-empty cookie this site sets (wf_*, PostHog). */
export function hasFirstPartyCookie(headers) {
  for (const part of hget(headers, "cookie").split(";")) {
    const eq = part.indexOf("=");
    if (eq > 0 && FIRST_PARTY_COOKIE.test(part.slice(0, eq).trim()) && part.slice(eq + 1).trim()) return true;
  }
  return false;
}

// Automated fetchers lib/crawler.js BOT_UA does not name: Meta's ads-review /
// external agents (appended to an otherwise in-app UA, "…[FBAN/FBIOS;…]
// meta-externalads/1.1", seen 2026-10-23) and the Vercel MCP fetch tool an
// agent session used on a live /go link (2026-10-22).
const AUTOMATION_UA = /meta-external(?:ads|agent|fetcher)|facebookcatalog|\bmcp fetch\b|vercel mcp/i;
export function automationUaReason(headers) {
  return AUTOMATION_UA.test(hget(headers, "user-agent")) ? "automation-ua" : null;
}

// ── partner-redirect cache policy (2026-10-29) ─────────────────────────────
// EVERY response from a /go route is per-request: private, no-store, and no
// CDN copy. A CDN-cached 302 (Viator used s-maxage=3600) is replayed by the
// edge to the next requester WITHOUT running this classifier, so a later bot,
// prefetch or HEAD-turned-GET would skip classification, emit nothing, and
// still reach the partner. CDN-Cache-Control / Vercel-CDN-Cache-Control are
// set too so no intermediate layer is allowed a copy either.
export const PARTNER_NO_STORE = "private, no-store, max-age=0";
export function noStoreHeaders(extra = {}) {
  return { "Cache-Control": PARTNER_NO_STORE, "CDN-Cache-Control": "no-store", "Vercel-CDN-Cache-Control": "no-store", ...extra };
}
/** Response.redirect() with the partner no-store policy (Response.redirect sets no Cache-Control). */
export function noStoreRedirect(location, status = 302, extra = {}) {
  return new Response(null, { status, headers: noStoreHeaders({ Location: String(location), ...extra }) });
}

const escHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/**
 * Suspect interstitial: 200, noindex, no-store, NO partner URL in it — a GET
 * form back to this same route with the original params plus wf_confirm=1. A
 * crawler following hrefs never submits it; a person taps once.
 */
export function confirmInterstitial(req) {
  let action = "/";
  const fields = [];
  try {
    const u = new URL(req.url);
    action = u.pathname;
    for (const [k, v] of u.searchParams) if (k !== "wf_confirm") fields.push(`<input type="hidden" name="${escHtml(k)}" value="${escHtml(v)}">`);
  } catch {}
  fields.push('<input type="hidden" name="wf_confirm" value="1">');
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Continue — Wayfind</title><style>body{margin:0;font:16px/1.5 system-ui,-apple-system,sans-serif;background:#faf8f5;color:#1c1c1c;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:16px}main{max-width:420px;text-align:center}button{font:inherit;font-weight:600;padding:12px 22px;border:0;border-radius:999px;background:#1c1c1c;color:#fff;cursor:pointer}a{color:inherit}</style></head><body><main><p>You're leaving Wayfind for our booking partner.</p><form method="get" action="${escHtml(action)}">${fields.join("")}<button type="submit">Continue</button></form><p><a href="/">Back to Wayfind</a></p></main></body></html>`;
  return new Response(html, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", ...noStoreHeaders(), "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" } });
}

/** HEAD is never a click (link checkers, unfurlers): 204, no event. */
export function headResponse() {
  return new Response(null, { status: 204, headers: { ...noStoreHeaders(), "X-Robots-Tag": "noindex, nofollow" } });
}

export function qaReason(headers) {
  if (cookieValue(headers && headers.get && headers.get("cookie"), "wf_qa") === "1") return "qa-cookie";
  if (cookieValue(headers && headers.get && headers.get("cookie"), "__wf_synthetic") === "1") return "synthetic-cookie";
  if (hget(headers, "x-wayfind-qa") === "1") return "qa-header";
  const synthH = hget(headers, "x-wf-synthetic").toLowerCase();
  if (synthH && synthH !== "0" && synthH !== "false" && synthH !== "monitor" && synthH !== "link-check") {
    return "synthetic-header";
  }
  if (/WayfindQA\//i.test(hget(headers, "user-agent"))) return "qa-user-agent";
  return null;
}

/**
 * Our OWN test traffic: "test-param" | "test-session" | "verifier-ua" | null.
 * Never a visitor: wf_test is only set by our QA links (lib/campaignAttribution.js
 * TEST_LABEL_RX), and isInternalVerifier matches only our scripts' exact UAs.
 */
export function testTrafficReason(headers, req) {
  try {
    const sp = req && req.url ? new URL(req.url).searchParams : null;
    const t = sp ? sp.get("wf_test") : null;
    if (t && /^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$/.test(t.trim()) && !/^(?:0|off|none|false)$/i.test(t.trim())) return "test-param";
    const s = sp ? sp.get("wf_synthetic") : null;
    if (s && !/^(?:0|off|none|false)$/i.test(s.trim())) return "synthetic-param";
  } catch {}
  try { if (landingFromCookieHeader(hget(headers, "cookie")).is_test) return "test-session"; } catch {}
  if (isInternalVerifier(hget(headers, "user-agent"))) return "verifier-ua";
  return null;
}

// CLICK PROOF (2026-10-31). PostHog 10-21..10-30: intent_partner_rail had 757
// "human" redirects and only 12 matched a browser click; on 10-30, 45 of 52 human
// redirects had no click_id from a page, no cookie this site sets and no
// same-site Referer, one request per IP, often years-old Chrome builds: link
// followers that send real-browser headers, so the suspect gate passes them.
// They are NOT refused (an ad-blocked or script-blocked person looks similar and
// a refused customer costs more than a leaked bot click); they are LABELLED, so
// counts can use traffic_class = 'human' AND click_proof != 'none'.
//   client_click_id      the page minted a click_id on the tap (lib/commerce.js mintClickId)
//   first_party_cookie   a cookie this site sets (wf_*, PostHog)
//   first_party_referer  same-site Referer
//   direct_link          a link we post off-site (Instagram/X bio, email), where a
//                        first visit has no cookie by design
//   continue_tap         (2026-11-11) none of the above, and the person tapped
//                        Continue on the interstitial (wf_confirm=1). Lets a count
//                        tell a stopped person who went on from a link follower.
//   none                 none of the above
// social_shortlink (2026-11-11) is our own /go/<slug> link posted off-site
// (lib/goShortlinks.js), so it is a direct link. The on-site social_* surfaces
// (social_club, social_find_*) are NOT: only the exact shortlink name is listed.
export const DIRECT_LINK_SURFACE = /^(?:instagram|ig|x|twitter|tiktok|facebook|fb|threads|youtube|pinterest|bio|link_in_bio|linkinbio|email|newsletter|sms|qr|social_shortlink)(?:[_-][a-z0-9_-]*)?$/i;
export function clickProof(req, surface) {
  try {
    const id = req && req.url ? new URL(req.url).searchParams.get("click_id") : null;
    if (id && /^[A-Za-z0-9_-]{8,64}$/.test(id.trim())) return "client_click_id";
  } catch {}
  const fp = firstPartySignal(req && req.headers, req);
  if (fp === "first-party-cookie") return "first_party_cookie";
  if (fp === "first-party-referer") return "first_party_referer";
  if (surface && DIRECT_LINK_SURFACE.test(String(surface).trim())) return "direct_link";
  try { if (req && req.url && new URL(req.url).searchParams.get("wf_confirm") === "1") return "continue_tap"; } catch {}
  return "none";
}

// ── 2026-11-11 OWNER RULE: a DESKTOP opener with ZERO click proof gets the
// Continue page. For desktop only this supersedes the 10-31 "label, never stop"
// rule above, by owner decision after the replay below. Phones, tablets and
// in-app browsers keep the 10-31 rule unchanged, and so does every request
// that carries any one of the four proofs.
// PostHog, 7 days to 2026-11-11, provider_redirect_started (1,707 in all):
//   desktop, click_proof none ......... 660   111 UAs, 70 countries, 191 from the US,
//                                             660 distinct ids (no visitor ever repeats)
//   desktop, first_party_referer ...... 655   NOT touched here (a same-site Referer is proof)
//   desktop, client_click_id .......... 256
//   phone / tablet / in-app, any ...... 114   (2 of them "none")
// What a real tap carries. Most partner links are rel="noreferrer", so a tap
// usually sends NO Referer; its proofs are the click_id the page mints and the
// cookies this site sets, and both are written by the page's scripts. So a tap
// lands here only when those scripts have not run: a tap in the first moment
// before the page finishes loading, scripts or storage switched off, or a bare
// go URL pasted or opened from somewhere else. NEVER a refusal: the person taps
// Continue once (wf_confirm=1) and goes to the partner as human, labelled
// click_proof continue_tap; a link follower stops.
// MEASURED, not assumed: the refusal reason carries what the browser said about
// where the navigation came from (Sec-Fetch-Site), e.g. desktop-zero-proof:none
// (typed, pasted or scripted) or desktop-zero-proof:same-origin (a link on a
// Wayfind page). If same-origin turns out to be people rather than browser-driving
// link followers, making it a fifth proof is one line below.
// Off switch, no code change: REDIRECT_ZERO_PROOF_GATE=off (then redeploy).
// `surface` is read from the query the same way all five go routes read it.
export const ZERO_PROOF_REASON = "desktop-zero-proof";

// 2026-12-07 owner order: a real browser in the US outside Florida is not held
// by the desktop zero-proof rule or by #2917's proof-mismatch rule. Vercel sets
// both headers on the request. Missing region stays on the old rule (a blank
// region is not "outside Florida"). Crawlers, prefetch, burst, stale-rotation
// UAs and the spoofed-browser check do not call this and are unchanged.
function usOutsideFlorida(headers) {
  if (hget(headers, "x-vercel-ip-country").toUpperCase() !== "US") return false;
  const region = hget(headers, "x-vercel-ip-country-region").toUpperCase();
  return region.length > 0 && region !== "FL";
}

export function zeroProofDesktopReason(headers, req, env) {
  if (/^(?:0|off|false|no)$/i.test(String((env && env.REDIRECT_ZERO_PROOF_GATE) || "").trim())) return null;
  if (usOutsideFlorida(headers)) return null;
  if (!isPlainDesktopUa(hget(headers, "user-agent"))) return null;
  let surface = "";
  try { surface = new URL(req.url).searchParams.get("surface") || ""; } catch { return null; }
  if (clickProof(req, surface) !== "none") return null;
  const site = hget(headers, "sec-fetch-site").trim().toLowerCase();
  return ZERO_PROOF_REASON + ":" + (/^(?:same-origin|same-site|cross-site|none)$/.test(site) ? site : "absent");
}

// ── 2026-11-28 OWNER ASK ("how can we prevent the robots?"): a proof the
// browser itself contradicts is not a proof.
// PostHog, 7 days to 2026-11-28, provider_redirect_started labelled human:
//   outside the US, click_proof client_click_id .. 148, only 2 of them matched a
//                                                 commerce_cta_clicked from a page
//   in the US,      click_proof client_click_id ..  77, 46 matched
//   anywhere,       click_proof first_party_referer 37, 0 matched
// Mostly Beijing, desktop Chrome 149, no cookie of ours, a NEW id per click, and
// the same click_id often arriving twice from two different IPs seconds apart.
// They render our pages (BookItLink / BookingCTA mint the click_id into the href
// at hydration, before any tap), lift the go URL, and open it themselves. So the
// click_id rides along, but the browser says where the navigation came from:
// a real tap on a Wayfind page is Sec-Fetch-Site same-origin (www/apex) or
// same-site (blog.gowayfind.com), whatever the link's rel or target. "none"
// (typed, pasted, scripted page.goto) or "cross-site" (another site) with a
// click_id or a gowayfind.com Referer is a contradiction no tap produces.
// Same scope as the 11-11 rule: plain desktop browsers only, no cookie this site
// sets, not an off-site direct-link surface, not a Continue tap. Absent
// Sec-Fetch-Site (Safari < 16.4, old browsers) is never this reason. Outcome is
// the same one-tap Continue page, never a dead end: a person who pasted a link
// taps once and goes through, labelled continue_tap.
// Off switch, no code change: REDIRECT_PROOF_MISMATCH_GATE=off (then redeploy).
export const PROOF_MISMATCH_REASON = "desktop-proof-mismatch";
export function proofMismatchReason(headers, req, env) {
  if (/^(?:0|off|false|no)$/i.test(String((env && env.REDIRECT_PROOF_MISMATCH_GATE) || "").trim())) return null;
  if (usOutsideFlorida(headers)) return null;
  if (!isPlainDesktopUa(hget(headers, "user-agent"))) return null;
  if (hasFirstPartyCookie(headers)) return null;
  const site = hget(headers, "sec-fetch-site").trim().toLowerCase();
  if (site !== "none" && site !== "cross-site") return null;
  let surface = "";
  try {
    const sp = new URL(req.url).searchParams;
    if (sp.get("wf_confirm") === "1") return null;
    surface = sp.get("surface") || "";
  } catch { return null; }
  // A link we post off-site (bio, email, our /go shortlink) is cross-site by design.
  if (surface && DIRECT_LINK_SURFACE.test(String(surface).trim())) return null;
  const proof = clickProof(req, surface);
  if (proof !== "client_click_id" && proof !== "first_party_referer") return null;
  return PROOF_MISMATCH_REASON + ":" + (proof === "client_click_id" ? "click_id" : "referer") + ":" + site;
}

/**
 * What the browser said about where this navigation came from, for the event
 * label (2026-11-28): "same-origin" | "same-site" | "cross-site" | "none" | "absent".
 * Lets a count separate a tap on our page from a link opened from elsewhere.
 */
export function fetchSiteLabel(headers) {
  const site = hget(headers, "sec-fetch-site").trim().toLowerCase();
  return /^(?:same-origin|same-site|cross-site|none)$/.test(site) ? site : "absent";
}

export function clientIp(headers) {
  const xff = hget(headers, "x-forwarded-for");
  return (xff ? xff.split(",")[0].trim() : "") || hget(headers, "x-real-ip");
}

const sha = (s) => createHash("sha256").update(String(s)).digest("hex").slice(0, 32);

// ── burst state ──────────────────────────────────────────────────────────
const MEM = new Map(); // keyHash -> Map(offerHash -> lastSeenMs)
const MEM_MAX_KEYS = 5000;
export function memoryBurstStore() {
  return {
    async record(keyHash, offerHash, nowMs, windowS) {
      const cutoff = nowMs - windowS * 1000;
      let offers = MEM.get(keyHash);
      if (!offers) {
        if (MEM.size >= MEM_MAX_KEYS) MEM.clear();
        offers = new Map();
        MEM.set(keyHash, offers);
      }
      offers.set(offerHash, nowMs);
      for (const [o, t] of offers) if (t < cutoff) offers.delete(o);
      return offers.size;
    },
  };
}
export function __resetMemoryBurstStore() { MEM.clear(); }

// ── single-offer repeat & unattached-flood state (2026-12-10) ────────────
// Rolling timestamps per (IP+UA+offer) and per offer (unproven cookieless only),
// bounded in memory with zero network I/O and fail-open behaviour.
const SINGLE_OFFER_ACTOR_MEM = new Map(); // actorOfferHash -> number[] (timestamps ms)
const SINGLE_OFFER_FLOOD_MEM = new Map(); // offerHash -> number[] (timestamps ms)
const SINGLE_OFFER_MAX_TIMESTAMPS = 64;

function pruneAndPush(map, key, nowMs, windowS) {
  if (!key) return null;
  const cutoff = nowMs - windowS * 1000;
  let arr = map.get(key);
  if (!arr) {
    if (map.size >= MEM_MAX_KEYS) map.clear();
    arr = [];
    map.set(key, arr);
  }
  let keepFrom = 0;
  while (keepFrom < arr.length && arr[keepFrom] < cutoff) keepFrom += 1;
  if (keepFrom > 0) arr.splice(0, keepFrom);
  arr.push(nowMs);
  if (arr.length > SINGLE_OFFER_MAX_TIMESTAMPS) {
    arr.splice(0, arr.length - SINGLE_OFFER_MAX_TIMESTAMPS);
  }
  return arr.length;
}

export function memorySingleOfferStore() {
  return {
    async record({ actorOfferHash, offerHash, unproven, nowMs, windowS }) {
      const actorCount = actorOfferHash
        ? pruneAndPush(SINGLE_OFFER_ACTOR_MEM, actorOfferHash, nowMs, windowS)
        : null;
      const offerUnprovenCount = unproven && offerHash
        ? pruneAndPush(SINGLE_OFFER_FLOOD_MEM, offerHash, nowMs, windowS)
        : null;
      return { actorCount, offerUnprovenCount };
    },
  };
}
export function __resetMemorySingleOfferStore() {
  SINGLE_OFFER_ACTOR_MEM.clear();
  SINGLE_OFFER_FLOOD_MEM.clear();
}

/**
 * Single-offer repeat hammer & unattached-visitor offer flood check.
 * Always ON by default (off-switch: REDIRECT_SINGLE_OFFER_GATE=off), fail-open.
 * Never triggers for visitors carrying a first-party cookie or wf_confirm=1.
 * Outcome is the one-tap Continue interstitial (klass "suspect"), never a block.
 */
export async function singleOfferHammerReason(headers, req, ctx = {}) {
  try {
    const env = ctx.env || process.env;
    if (/^(?:0|off|false|no)$/i.test(String((env && env.REDIRECT_SINGLE_OFFER_GATE) || "").trim())) return null;
    if (!ctx.offerKey) return null;
    if (hasFirstPartyCookie(headers)) return null;
    let surface = "";
    let confirmed = false;
    try {
      const sp = req && req.url ? new URL(req.url).searchParams : null;
      if (sp) {
        confirmed = sp.get("wf_confirm") === "1";
        surface = sp.get("surface") || "";
      }
    } catch {}
    if (confirmed) return null;
    const proof = clickProof(req, surface);
    const unproven = proof === "none";
    const ua = hget(headers, "user-agent");
    const ip = clientIp(headers);
    const offerHash = sha(ctx.offerKey);
    const actorOfferHash = ip ? sha(ip + "|" + ua + "|" + ctx.offerKey) : null;
    if (!actorOfferHash && !unproven) return null;
    const store = ctx.singleOfferStore || memorySingleOfferStore();
    const nowMs = ctx.now ? ctx.now() : Date.now();
    const counts = await store.record({
      actorOfferHash,
      offerHash,
      unproven,
      nowMs,
      windowS: SINGLE_OFFER_WINDOW_S,
    });
    if (!counts || typeof counts !== "object") return null;
    if (unproven && counts.actorCount != null && counts.actorCount > SINGLE_OFFER_UNPROVEN_MAX) {
      return SINGLE_OFFER_REASONS.UNPROVEN_REPEAT;
    }
    if (counts.actorCount != null && counts.actorCount > SINGLE_OFFER_COOKIELESS_MAX) {
      return SINGLE_OFFER_REASONS.COOKIELESS_REPEAT;
    }
    if (unproven && counts.offerUnprovenCount != null && counts.offerUnprovenCount > OFFER_UNATTACHED_FLOOD_MAX) {
      return SINGLE_OFFER_REASONS.UNATTACHED_FLOOD;
    }
    return null;
  } catch {
    return null;
  }
}

// Supabase RPC wf_redirect_burst_record (migration 20261027120000, NOT applied
// until the owner approves). Returns distinct offers in the window, or throws.
export function supabaseBurstStore() {
  return {
    async record(keyHash, offerHash, _nowMs, windowS) {
      const s = sbEnv();
      if (!s || !s.url || !s.key) throw new Error("no-supabase-env");
      const rpcUrl = `${s.url}/rest/v1/rpc/wf_redirect_burst_record`;
      if (globalThis.fetch && globalThis.fetch.__wfFirewallWrapped === true) {
        const fw = evaluateProductionWrite({
          surface: "redirect_burst_store",
          table: "rpc:wf_redirect_burst_record",
          method: "POST",
          targetUrl: rpcUrl,
        });
        if (!fw.allowed) throw new Error("firewall-blocked");
      }
      const r = await fetch(rpcUrl, {
        method: "POST",
        cache: "no-store",
        signal: AbortSignal.timeout(BURST_STATE_TIMEOUT_MS),
        headers: { apikey: s.key, authorization: "Bearer " + s.key, "content-type": "application/json" },
        body: JSON.stringify({ p_key: keyHash, p_offer: offerHash, p_window_s: windowS }),
      });
      if (!r.ok) throw new Error("rpc-" + r.status);
      const n = Number(await r.json());
      if (!Number.isFinite(n)) throw new Error("rpc-bad-body");
      return n;
    },
  };
}

async function burstCount(keyHash, offerHash, ctx) {
  const now = ctx.now ? ctx.now() : Date.now();
  const stores = ctx.burstStore ? [ctx.burstStore] : [supabaseBurstStore(), memoryBurstStore()];
  for (const st of stores) {
    try { return await st.record(keyHash, offerHash, now, BURST_WINDOW_S); } catch { /* next store, else fail open */ }
  }
  return null;
}

// ── 2026-11-10 addition (the "2023 rotation" scraper) ──────────────────────
// lib/crawler.js isStaleRotationUa() names ten exact desktop identities that
// PostHog shows are one scraper (4,318 "visitors" in 30 days against 5 people).
// It drives a real browser, so it sends full Fetch Metadata and passes
// spoofedBrowserReason(). It gets the SAME treatment as that suspect: the
// noindex Continue page, never a partner 302 and never a dead end; a person
// taps once (wf_confirm=1) and proceeds as human.
// The pass is a COOKIE this site sets, not any first-party signal: 6 of its 281
// go-route requests (7 days) sent a same-site Referer, none ever sent a cookie.
// A person on one of these old builds who loaded any Wayfind page has wf_device.
export function staleRotationReason(headers) {
  if (!isStaleRotationUa(hget(headers, "user-agent"))) return null;
  if (hasFirstPartyCookie(headers)) return null;
  return "stale-rotation-ua";
}

/**
 * @param {Request} req
 * @param {{offerKey?: string, env?: object, burstStore?: object, now?: ()=>number}} ctx
 * @returns {Promise<{klass: "human"|"synthetic"|"prefetch"|"qa"|"head"|"suspect", reason: string}>}
 */
export async function classifyRedirectRequest(req, ctx = {}) {
  try {
    const headers = req && req.headers;
    const ua = hget(headers, "user-agent");
    // (a) crawler UAs: routes keep their own earlier isCrawler() gate; here for completeness.
    if (isCrawler(ua)) return { klass: "synthetic", reason: "crawler-ua" };
    // Our synthetic monitor must keep a REAL partner redirect (its scenario asserts the Location).
    if (isSyntheticMonitor(ua)) return { klass: "human", reason: "synthetic-monitor-exempt" };
    // HEAD is never a click.
    if (String((req && req.method) || "GET").toUpperCase() === "HEAD") return { klass: "head", reason: "head-request" };
    // (b) prefetch / preview / non-navigation fetch
    const pf = prefetchReason(headers);
    if (pf) return { klass: "prefetch", reason: pf };
    const auto = automationUaReason(headers);
    if (auto) return { klass: "synthetic", reason: auto };
    // (c) QA opt-in
    const qa = qaReason(headers);
    if (qa) return { klass: "qa", reason: qa };
    // (c1) our own test traffic never reaches a partner (2026-10-31)
    const test = testTrafficReason(headers, req);
    if (test) return { klass: "qa", reason: test };
    const env = ctx.env || process.env;
    // (c2) spoofed modern-browser claim (the 10-21 shape), the 2023-rotation
    // scraper's exact identities with no cookie of ours, (2026-11-11) a desktop
    // opener with zero click proof, or (2026-11-28) a desktop opener whose click
    // proof the browser contradicts, unless the person tapped Continue
    const spoof = spoofedBrowserReason(headers, req) || staleRotationReason(headers) || zeroProofDesktopReason(headers, req, env) || proofMismatchReason(headers, req, env);
    if (spoof) {
      let confirmed = false;
      try { confirmed = new URL(req.url).searchParams.get("wf_confirm") === "1"; } catch {}
      if (!confirmed) return { klass: "suspect", reason: spoof };
    }
    // (c3) single-offer repeat hammer & unattached-visitor offer flood (2026-12-10):
    // always ON by default (off-switch REDIRECT_SINGLE_OFFER_GATE=off), fail-open.
    // Catches single-URL bot hammers regardless of IP region or mobile/desktop UA
    // without blocking cookied humans or wf_confirm=1 taps.
    const singleOffer = await singleOfferHammerReason(headers, req, { ...ctx, env });
    if (singleOffer) return { klass: "suspect", reason: singleOffer };
    // (d) burst, flag-gated, cookie-less visitors only
    if (String(env.REDIRECT_BURST_GATE || "").trim() === "1" && ctx.offerKey) {
      if (distinctIdFromCookies(hget(headers, "cookie"))) return { klass: "human", reason: "posthog-cookie" };
      const ip = clientIp(headers);
      if (ip) {
        const n = await burstCount(sha(ip + "|" + ua), sha(ctx.offerKey), ctx);
        if (n != null && n > BURST_DISTINCT_OFFERS) return { klass: "synthetic", reason: "burst-" + n + "-offers-" + BURST_WINDOW_S + "s" };
      }
    }
    return { klass: "human", reason: "default" };
  } catch {
    return { klass: "human", reason: "classifier-error-fail-open" };
  }
}

/**
 * One call per route. Returns { klass, reason, response }; response is non-null
 * when the caller must return it instead of redirecting to a partner.
 * emitRefused(extra) runs for suspect, qa and synthetic. traffic_class is the
 * gate class: the route stamps "human" before this runs, and spreading that
 * default onto a suspect refusal made PostHog count link-followers as refused
 * customers (2026-12-07). Country and region are not inputs.
 */
export async function gateRedirectTraffic(req, { offerKey, siteLocation, emitRefused, burstStore, singleOfferStore, env, now } = {}) {
  const t = await classifyRedirectRequest(req, { offerKey, burstStore, singleOfferStore, env, now });
  if (t.klass === "prefetch") {
    return { ...t, response: new Response(null, { status: 204, headers: { ...noStoreHeaders() } }) };
  }
  if (t.klass === "head") return { ...t, response: headResponse() };
  if (t.klass === "suspect") {
    try { if (emitRefused) emitRefused({ refusal_class: t.klass, refusal_reason: t.reason, traffic_class: t.klass }); } catch {}
    return { ...t, response: confirmInterstitial(req) };
  }
  if (t.klass === "qa" || t.klass === "synthetic") {
    try { if (emitRefused) emitRefused({ refusal_class: t.klass, refusal_reason: t.reason, traffic_class: t.klass }); } catch {}
    return {
      ...t,
      response: new Response(null, {
        status: 302,
        headers: { Location: siteLocation, ...noStoreHeaders(), "Referrer-Policy": "no-referrer", "X-Wayfind-Refused": t.klass + "/" + t.reason },
      }),
    };
  }
  return { ...t, response: null };
}
