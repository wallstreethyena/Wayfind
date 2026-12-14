// Privacy-safe browser analytics primitives. This module deliberately has no
// React or PostHog dependency so the policy can be tested without a browser.
// The Crown session merge is inlined (not imported): scripts/test-browser-analytics.mjs
// loads this file from a data URL, which cannot resolve a relative import.

export const INTERNAL_BROWSER_KEY = "wf_internal_browser_v1";
export const OWNER_EMAIL = "gabrielpereira@me.com";
export const OWNER_HANDLE = "gabrielpereira";
export const ACTIVE_FLUSH_MS = 10000;

// WayfindSyntheticMonitor is OUR OWN scheduled monitor
// (scripts/run-synthetic-monitor.mjs), self-identified via a fixed UA on every
// real Chromium context it opens (.github/workflows/synthetic-monitor.yml, every
// 30 minutes). It is not a crawler to refuse anywhere — it never fetches a
// partner link directly from here, only from its own "book-links" scenario via
// a plain fetch()  — but it is also not a person, and its page_visit /
// element_click / page_active_time events must never count as one. Matching it
// here (rather than lib/crawler.js's BOT_UA) suppresses PostHog entirely for
// its browser sessions via analyticsSuppressionReason() below, the same path
// isOwnerUser() already uses to keep the owner's own browsing out of the funnel.
const BOT_RX = /(?:bot\b|crawler|spider|slurp|headless|lighthouse|pagespeed|pingdom|uptimerobot|facebookexternalhit|whatsapp|google-inspectiontool|googleother|bingpreview|yandex|baidu|wayfindsyntheticmonitor)/i;
// Any other opaque token of 28+ word/hyphen characters. Checked LAST, after
// ALWAYS_PRIVATE_SEGMENT_RX and the public-name allowances below, so it only
// has to carry the one alternative those did not already decide.
const LONG_TOKEN_RX = /^[\w-]{28,}$/;
// Never public, whatever it looks like: UUIDs and long hex. Checked after
// decoding and before the public-name allowances below.
const ALWAYS_PRIVATE_SEGMENT_RX = /^(?:[0-9a-f]{8}-[0-9a-f-]{27,}|[0-9a-f]{24,})$/i;
// Editorial slugs are public page names ("things-to-do-orlando-not-theme-parks").
// The bare length rule above used to redact every slug of 28+ characters, so
// the Command Center showed the site's most-read guides as "/guides/:private".
// A slug is lowercase words joined by hyphens with at least half of the words
// purely alphabetic — the shape of a title, not of a random token.
function isPublicSlug(segment) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(segment)) return false;
  const words = segment.split("-");
  return words.filter((word) => /^[a-z]{2,}$/.test(word)).length * 2 >= words.length;
}
// Google place ids name a public business, and the place page's own URL.
const PUBLIC_PLACE_ID_RX = /^ChIJ[\w-]{10,}$/;
const CLICK_PLACE_ID_RX = /^[\w:.-]{6,200}$/;
// Our own earning redirect routes: a click here is a partner click, not an
// internal page change (lib/commerce + /api/*/go).
const PARTNER_GO_RX = /^\/api\/[\w-]+\/go\/?$/;
const PRIVATE_PARENTS = new Set(["s", "share", "invite", "reset", "confirm", "auth"]);
const PRIVATE_ROUTE_PREFIX_RX = /^((?:\/api)?\/(?:group-plans|reserve\/manage)|\/trips|\/api\/trips\/live)\//i;
const EXIT_REASONS = new Set(["hidden", "pagehide", "route_change", "unmount"]);
const SAFE_ACTION_LABELS = [
  [/^save(?:d)?\b/i, "Save"], [/^directions?\b/i, "Directions"],
  [/^(?:book|reserve)\b/i, "Book"], [/^(?:buy|get) tickets?\b/i, "Tickets"],
  [/^search\b/i, "Search"], [/^map\b/i, "Map"], [/^share\b/i, "Share"],
  [/^sign in\b/i, "Sign in"], [/^favorites?\b/i, "Favorites"],
  [/^filters?\b/i, "Filters"], [/^back\b/i, "Back"], [/^close\b/i, "Close"],
  [/^explore\b/i, "Explore"], [/^call\b/i, "Call"], [/^website\b/i, "Website"],
  [/^menu\b/i, "Menu"], [/^home\b/i, "Home"], [/^events?\b/i, "Events"],
  [/^coupons?\b/i, "Coupons"],
];

const clean = (value, limit = 120) => String(value == null ? "" : value).trim().slice(0, limit);

export function isOwnerUser(user) {
  if (!user || typeof user !== "object") return false;
  const emails = [user.email];
  if (Array.isArray(user.identities)) {
    for (const identity of user.identities) emails.push(identity && identity.identity_data && identity.identity_data.email);
  }
  if (emails.some((email) => clean(email, 254).toLowerCase() === OWNER_EMAIL)) return true;
  const metadata = user.user_metadata && typeof user.user_metadata === "object" ? user.user_metadata : {};
  return [metadata.user_name, metadata.preferred_username, metadata.username]
    .some((handle) => clean(handle, 80).toLowerCase() === OWNER_HANDLE);
}

// Our own verifier scripts, matched by their EXPLICIT markers only (the same two
// lib/crawler.js isInternalVerifier() classes server-side as automation): the
// "Mozilla/5.0 WayfindVerify" UA family and undici's bare "node" UA. Deliberately
// NOT a headless/webdriver rule, so no real browser can match by accident.
// Inlined (no import) because this file is loaded from a data URL by its test.
export function isInternalVerifierUA(userAgent) {
  const s = clean(userAgent, 500);
  return /\bWayfindVerify\b/i.test(s) || /^node$/i.test(s);
}

export function isKnownBot(userAgent, webdriver = false) {
  return !!webdriver || BOT_RX.test(clean(userAgent, 500));
}

// THE "2023 ROTATION" SCRAPER (2026-11-10): ten exact desktop identities that
// PostHog shows are one scraper driving a real browser (evidence and the full
// list: lib/crawler.js isStaleRotationUa). isStaleRotationUa() here is a MIRROR
// of that function, inlined because this file is loaded from a data URL by its
// test; scripts/check-redirect-suspect-gate.mjs holds the two equal.
// On a go route a match only costs a person one Continue tap. HERE a match
// makes a person invisible, with nothing they can do about it, so suppression
// ALSO requires the scraper's 1280x720 viewport: 2,344 of its 2,345 pageviews
// (14 days) had it, and the 5 real people on these versions (30 days) did not.
// An unknown viewport is never suppressed (fail open).
const STALE_ROTATION_OS = [
  [/\(Windows NT [\d.]+[;)]/, { chrome: [118, 119, 120], edge: [119, 120], firefox: [120, 121] }],
  [/\(Macintosh; Intel Mac OS X [\d_.]+[;)]/, { chrome: [119, 120], edge: [], firefox: [121] }],
];
const NOT_PLAIN_DESKTOP_UA = /\bMobile\b|Android|iPhone|iPad|iPod|\bOPR\/|\bVivaldi\/|YaBrowser\/|SamsungBrowser\/|\bwv\)|\[Pinterest\/|\bFBAN\/|\bFBAV\/|\bInstagram\b/i;
export function isStaleRotationUa(userAgent) {
  const s = clean(userAgent, 500);
  if (NOT_PLAIN_DESKTOP_UA.test(s)) return false;
  const os = STALE_ROTATION_OS.find(([rx]) => rx.test(s));
  if (!os) return false;
  const edge = s.match(/\bEdg\/(\d+)\./);
  if (edge) return os[1].edge.includes(Number(edge[1]));
  const chrome = s.match(/\bChrome\/(\d+)\./);
  if (chrome) return os[1].chrome.includes(Number(chrome[1]));
  const firefox = s.match(/\bFirefox\/(\d+)\./);
  return !!firefox && os[1].firefox.includes(Number(firefox[1]));
}
export const STALE_ROTATION_VIEWPORT = Object.freeze({ width: 1280, height: 720 });
function liveViewport() {
  try {
    if (typeof globalThis.innerWidth === "number" && typeof globalThis.innerHeight === "number") {
      return { width: globalThis.innerWidth, height: globalThis.innerHeight };
    }
  } catch (e) {}
  return null;
}
export function isStaleRotationSession(userAgent, viewport) {
  const v = viewport === undefined ? liveViewport() : viewport;
  return !!v && v.width === STALE_ROTATION_VIEWPORT.width && v.height === STALE_ROTATION_VIEWPORT.height && isStaleRotationUa(userAgent);
}

export function hasInternalBrowserMark(storage) {
  try { return !!(storage && storage.getItem(INTERNAL_BROWSER_KEY) === "1"); } catch (e) { return false; }
}

export function markInternalBrowser(storage) {
  try { if (storage) storage.setItem(INTERNAL_BROWSER_KEY, "1"); } catch (e) {}
}

export function analyticsSuppressionReason({ storage, user, userAgent, webdriver, viewport } = {}) {
  if (isOwnerUser(user)) {
    markInternalBrowser(storage);
    return "internal";
  }
  if (hasInternalBrowserMark(storage)) return "internal";
  if (isInternalVerifierUA(userAgent)) return "internal";
  if (isKnownBot(userAgent, webdriver)) return "bot";
  if (isStaleRotationSession(userAgent, viewport)) return "bot";
  return null;
}

function decodePathSegment(segment) {
  // Decode only for privacy checks. Keep the original spelling of safe paths.
  // If decoding never settles or the input is malformed, redact the segment.
  try {
    for (let depth = 0; depth < 4; depth++) {
      const decoded = decodeURIComponent(segment);
      if (!/%[0-9a-f]{2}/i.test(decoded) || decoded === segment) return decoded;
      segment = decoded;
    }
  } catch (e) {}
  return null;
}

// Query strings and fragments never enter analytics. Private paths are
// sanitized before reporting, including when the caller hands us an absolute URL.
export function safePagePath(value, origin = "https://gowayfind.com") {
  let pathname = "/";
  try { pathname = new URL(clean(value, 2048) || "/", origin).pathname || "/"; } catch (e) {}
  const segments = pathname.split("/").filter(Boolean);
  const decoded = segments.map(decodePathSegment);
  const decodedPath = "/" + decoded.join("/");
  const privateRoute = PRIVATE_ROUTE_PREFIX_RX.exec(decodedPath);
  if (privateRoute && decodedPath.toLowerCase() !== "/group-plans/new") return privateRoute[1].toLowerCase() + "/:private";
  const parts = [];
  for (let index = 0; index < segments.length; index++) {
    const segment = segments[index];
    const decodedSegment = decoded[index];
    if (PRIVATE_PARENTS.has(decoded[index - 1]?.toLowerCase())) {
      parts.push(":private");
      break;
    }
    if (decodedSegment === null || /[@/\\?#\u0000-\u001f\u007f]/.test(decodedSegment) || ALWAYS_PRIVATE_SEGMENT_RX.test(decodedSegment)) parts.push(":private");
    else if (isPublicSlug(segment) || PUBLIC_PLACE_ID_RX.test(segment)) parts.push(clean(segment, 120));
    else parts.push(LONG_TOKEN_RX.test(decodedSegment) ? ":private" : clean(segment, 80));
  }
  return "/" + parts.join("/");
}

// Measurement v2 is additive: no v1 event is renamed or recounted. Native
// page_visit owns visit identity; business actions must never invent a visit.
export const MEASUREMENT_VISIT_KEY = "__WF_MEASUREMENT_VISIT_V2";
const ACTIVATION_EVENTS = new Set(["content_save", "content_save_result", "guide_saved", "map_open", "directions", "guide_cta_clicked", "guide_official_link_clicked", "commerce_cta_clicked"]);

export function measurementAudience(win) {
  const nav = win && win.navigator;
  const ua = nav && typeof nav.userAgent === "string" ? nav.userAgent : "";
  let host = "";
  try { host = new URL(win.location.href).hostname.toLowerCase(); } catch (e) {}
  const is_preview = host ? !["www.gowayfind.com", "gowayfind.com"].includes(host) : null;
  const is_headless = ua ? !!nav.webdriver || /headless/i.test(ua) : null;
  const is_bot = ua ? isKnownBot(ua, !!nav.webdriver) || isStaleRotationSession(ua, { width: win.innerWidth, height: win.innerHeight }) : null;
  let internal_traffic = null;
  try {
    const internal = win.localStorage.getItem(INTERNAL_BROWSER_KEY) === "1";
    const test = win.sessionStorage.getItem("wf_test_v1");
    // A negative classification requires a successful auth check and readable
    // policy stores. An auth/storage failure is unknown, never silently external.
    if (internal || isInternalVerifierUA(ua) || (test && /^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$/.test(test))) internal_traffic = true;
    else if (win.__WF_AUTH_CLASSIFIED === true) internal_traffic = false;
  } catch (e) {}
  if (win && win.__WF_ANALYTICS_SUPPRESSED === "internal") internal_traffic = true;
  const audience_class = internal_traffic === true ? "internal" : is_preview === true ? "preview"
    : is_headless === true ? "headless" : is_bot === true ? "bot"
    : [internal_traffic, is_preview, is_bot, is_headless].every((value) => value === false) ? "external" : "unknown";
  return {
    classification_version: 2, audience_class, internal_traffic, is_preview, is_bot, is_headless,
    classification_reason: audience_class === "external" ? "production_browser_checks_passed"
      : audience_class === "unknown" ? "auth_or_storage_unverified" : "observed_" + audience_class,
  };
}

// In-memory only. A save result may arrive after a route change or a different
// provider mount. Only the provider that observed its native visit can resolve it.
const GUIDE_AUTH = Symbol("guide visit auth");

export function confirmGuideAudience(win) {
  const live = win[MEASUREMENT_VISIT_KEY];
  if (live?.[GUIDE_AUTH] && live.page_path === safePagePath(win.location.href)) {
    live[GUIDE_AUTH].audience = measurementAudience(win);
  }
}

export function guideActionSuppressed(win, event, properties) {
  const save = event === "content_save" || event === "content_save_result";
  const articleLink = (event === "map_open" || event === "directions") && properties?.placement === "article_inline";
  return (save || articleLink) && win.__WF_GUIDE_ACTION_ALLOWED?.(properties?.page_path) === false;
}

export function resolveGuideAudience(win, properties) {
  const pending = properties?.[GUIDE_AUTH];
  if (!pending) return properties;
  if (!pending.document.allowed || win.__WF_GUIDE_ACTION_ALLOWED?.(properties.page_path) === false) return null;
  const { [GUIDE_AUTH]: _pending, ...record } = properties;
  // A known test classification at occurrence must survive a later auth check.
  // A departed SPA visit retains its occurrence-time classification. Only the
  // still-active native visit was confirmed by confirmGuideAudience.
  return !pending.audience || record.internal_traffic === true ? record : { ...record, ...pending.audience };
}

export function measurementContext(win, properties = {}) {
  const live = win && win[MEASUREMENT_VISIT_KEY];
  const page_path = safePagePath(properties.page_path || (win && win.location && win.location.href));
  const visit_id = Object.prototype.hasOwnProperty.call(properties, "visit_id") ? properties.visit_id
    : (live && live.page_path === page_path ? live.visit_id : null);
  // The handle belongs to this native lifetime. Returning to the same URL
  // after a route change or BFCache restore creates a different handle.
  if (win?.__WF_HOLD_GUIDE_AUTH && live && live.visit_id === visit_id && live.page_path === page_path) {
    live[GUIDE_AUTH] ||= { document: win.__WF_HOLD_GUIDE_AUTH, audience: null };
  }
  return {
    ...measurementAudience(win),
    ...(live?.[GUIDE_AUTH] && live.visit_id === visit_id ? { [GUIDE_AUTH]: live[GUIDE_AUTH] } : {}),
    ...properties, measurement_version: 2,
    source_canonical: "https://www.gowayfind.com" + page_path,
    page_path, visit_id: visit_id || null, correlation_status: visit_id ? "joined_visit" : "missing_visit",
  };
}

export function activationContext(win, activationId) {
  return { ...measurementContext(win), activation_id: activationId || visitId(win || {}) };
}

export function measurementEventProperties(win, event, properties) {
  if (!ACTIVATION_EVENTS.has(event)) return properties;
  const result = measurementContext(win, properties ?? {});
  if (!result.activation_id) result.activation_id = result.click_id || visitId(win || {});
  return result;
}

export function safeReferrerDomain(value) {
  try { return clean(new URL(clean(value, 2048)).hostname.toLowerCase().replace(/^www\./, ""), 120) || null; } catch (e) { return null; }
}

// Session campaign fields saved by lib/crownCampaign.js (key wf_crown_campaign).
// Fills only missing keys, and drops anything that looks like an email.
const CROWN_SESSION_KEY = "wf_crown_campaign";
const CROWN_FIELD_KEYS = ["creative_id", "utm_source", "utm_medium", "utm_campaign", "utm_content"];
function crownField(value) {
  if (typeof value !== "string") return null;
  const s = value.trim();
  if (!s || s.length > 200 || s.includes("@") || /[\r\n]/.test(s)) return null;
  return s;
}
function mergeCrownCampaign(properties) {
  let fields = null;
  try {
    const storage = globalThis.sessionStorage;
    const raw = storage && typeof storage.getItem === "function" ? storage.getItem(CROWN_SESSION_KEY) : null;
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === "object") {
      const picked = {};
      for (const key of CROWN_FIELD_KEYS) {
        const value = crownField(parsed[key]);
        if (value) picked[key] = value;
      }
      if (Object.keys(picked).length) fields = picked;
    }
  } catch { fields = null; }
  const base = properties && typeof properties === "object" ? properties : {};
  if (!fields) return base;
  const out = { ...base };
  for (const [key, value] of Object.entries(fields)) {
    if (out[key] == null || out[key] === "") out[key] = value;
  }
  return out;
}

// Explicit test-traffic marker (?wf_test=<label>, stored for the session by
// lib/campaignAttribution.js under wf_test_v1). Tags EVERY event, including
// autocapture and the page tracker, so business reporting can exclude it with
// is_test != true. Label shape is re-validated here; anything else is ignored.
function mergeTestMarker(properties) {
  try {
    const storage = globalThis.sessionStorage;
    const label = storage && typeof storage.getItem === "function" ? storage.getItem("wf_test_v1") : null;
    if (!label || !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$/.test(label)) return properties;
    return { ...properties, is_test: true, wf_test: label, $internal_or_test_user: true };
  } catch (e) { return properties; }
}

export function sanitizeAnalyticsProperties(properties) {
  const source = properties && typeof properties === "object" ? properties : {};
  const out = { ...source };
  for (const [key, value] of Object.entries(out)) {
    if (typeof value !== "string") continue;
    if (key === "page_path" || key === "$pathname") { out[key] = safePagePath(value); continue; }
    if (key === "source_canonical") { out[key] = "https://www.gowayfind.com" + safePagePath(value); continue; }
    if (!/(?:^|[_$])(?:url|href|referrer)$/i.test(key)) continue;
    try {
      const parsed = new URL(value, "https://gowayfind.com");
      if (!/^https?:$/.test(parsed.protocol)) { out[key] = null; continue; }
      // Keep an absolute URL shape so PostHog's standard page/referrer parsing
      // still works, while discarding query, fragment and opaque path tokens.
      out[key] = /referrer/i.test(key)
        ? `${parsed.origin}/`
        : parsed.origin + safePagePath(parsed.pathname, parsed.origin);
    } catch (e) { out[key] = null; }
  }
  return mergeTestMarker(mergeCrownCampaign(out));
}

// ── Pre-ready capture queue ─────────────────────────────────────────────────
// PostHog boots at idle (4s ceiling), after supabase.auth.getSession(), so
// window.posthog does not exist for the first seconds of every page. Every
// app capture that fired in that window — share-link landings (share_open,
// then detail_open ~2s after load), above-the-fold commerce_impression /
// card_impression — used to test `window.posthog`, find nothing, and drop the
// event. The first-party events table recorded the same actions, which is how
// the gap was found (2026-09-23: share_open 100% missing from PostHog, and
// detail_open 35/21/24 in Supabase vs 0/0/0 in PostHog on 09-17..19).
//
// captureOrQueue is the one sanctioned client capture path:
//   - suppressed session (owner / internal-marked browser / bot / webdriver):
//     emits nothing and queues nothing;
//   - PostHog ready: captures immediately;
//   - not ready yet: holds the event in a BOUNDED in-memory queue with its
//     occurrence time. PostHogProvider drains it once init succeeds, and
//     clears it the moment auth or boot proves the session is suppressed.
// Nothing is persisted; a tab closed before init loses its queue, exactly as
// before. The landing $pageview is captureLandingPageview, once the SDK is
// ready, so it carries $browser and $lib_version. The head script beacons
// only if the visitor leaves before that. The cap means a page where PostHog
// never loads (no key, blocked script) holds at most PRE_READY_QUEUE_MAX
// small objects.
export const PRE_READY_QUEUE_MAX = 200;
export const PRE_READY_QUEUE_KEY = "__WF_PH_QUEUE";

function sessionSuppressed(win) {
  if (win.__WF_ANALYTICS_SUPPRESSED) return true;
  const nav = win.navigator || {};
  let storage = null;
  try { storage = win.localStorage; } catch (e) { storage = null; }
  return !!analyticsSuppressionReason({ storage, userAgent: nav.userAgent, webdriver: !!nav.webdriver });
}

/** @returns {"captured"|"queued"|false} */
export function captureOrQueue(win, event, properties) {
  if (!win || typeof event !== "string" || !event) return false;
  try {
    if (sessionSuppressed(win)) return false;
    const measurement = measurementEventProperties(win, event, properties);
    const ph = win.posthog;
    let result = false;
    if (ph && typeof ph.capture === "function") {
      const props = resolveGuideAudience(win, measurement);
      if (measurement && !props) return false;
      ph.capture(event, props);
      result = "captured";
    }
    else {
      const q = Array.isArray(win[PRE_READY_QUEUE_KEY]) ? win[PRE_READY_QUEUE_KEY] : (win[PRE_READY_QUEUE_KEY] = []);
      if (q.length >= PRE_READY_QUEUE_MAX) return false; // bounded: drop, never grow
      q.push([event, measurement, new Date()]);
      result = "queued";
    }
    // Share attribution v2 (lib/shareAttribution.js): an accepted conversion
    // from a browser that arrived on a shared link may add ONE
    // shared_recipient_converted. The hook only reads its own storage and
    // ignores every event outside its conversion list, so it cannot recurse.
    try { const hook = win.__WF_SHARE_CONVERSION_HOOK; if (typeof hook === "function") hook(event); } catch (e) {}
    // Re-engagement ring buffer (lib/reengageClient.js). Same position as the
    // hook above, so an opted out session never reaches it (sessionSuppressed
    // returned before this line). The hook reads two events and ignores the rest.
    try { const rh = win.__WF_REENGAGE_HOOK; if (typeof rh === "function") rh(event, properties); } catch (e) {}
    return result;
  } catch (e) { return false; }
}

/** Deliver every queued event through a ready client, preserving occurrence time. */
export function drainPreReadyQueue(win, ph) {
  if (!win || !ph || typeof ph.capture !== "function") return 0;
  const q = Array.isArray(win[PRE_READY_QUEUE_KEY]) ? win[PRE_READY_QUEUE_KEY] : [];
  let n = 0;
  if (sessionSuppressed(win)) { q.length = 0; return 0; }
  while (q.length) {
    const [event, properties, timestamp] = q.shift();
    try {
      if (guideActionSuppressed(win, event, properties)) continue;
      const resolved = resolveGuideAudience(win, properties);
      if (properties && !resolved) continue;
      ph.capture(event, resolved, { timestamp });
      n++;
    } catch (e) {}
  }
  return n;
}

export function clearPreReadyQueue(win) {
  try { if (win && Array.isArray(win[PRE_READY_QUEUE_KEY])) win[PRE_READY_QUEUE_KEY].length = 0; } catch (e) {}
}

// The place a click belongs to — the card or detail it sits inside. Place
// ids are public business identifiers (never a person); the Command Center
// turns them back into names so the owner reads "tapped Lake Eola Park",
// not "tapped an unnamed button".
function clickedPlaceId(element) {
  // A missing host throws inside the try and reads as "no place".
  try {
    const host = element.closest("[data-place-id],[data-wf-position-key]");
    const id = host.getAttribute("data-place-id") || (/^place-(.+)/.exec(host.getAttribute("data-wf-position-key")) || [])[1];
    return id && CLICK_PLACE_ID_RX.test(id) ? id : null;
  } catch (e) { return null; }
}

export function clickProperties(target, locationLike) {
  if (!target || typeof target.closest !== "function") return null;
  // [data-card-opens-detail]: the BODY of a place card that opens its detail
  // (IconicPlaceCard's <li>) is the commonest way to open a place on the home
  // feed and is not an a/button, so it used to record nothing. closest() takes
  // the NEAREST match, so a tap on the card's own link or button is still that
  // control — one tap, one element_click. (No new helper on purpose: the home
  // bundle has ~0KB of budget headroom.)
  const element = target.closest("a,button,[role='button'],[data-card-opens-detail]");
  if (!element) return null;
  const tag = clean(element.tagName, 20).toLowerCase();
  const role = clean(element.getAttribute && element.getAttribute("role"), 20).toLowerCase();
  const elementType = tag === "a" ? "link" : (tag === "button" || role === "button" ? "button" : "card");
  const rawLabel = clean(
    (element.getAttribute && (element.getAttribute("data-analytics-label") || element.getAttribute("aria-label"))) || element.textContent,
    120,
  );
  const props = { element_type: elementType, destination_type: "none" };
  const safeLabel = SAFE_ACTION_LABELS.find(([pattern]) => pattern.test(rawLabel));
  if (safeLabel) props.element_label = safeLabel[1];

  const placeId = clickedPlaceId(element);
  if (placeId) props.place_id = placeId;

  // A card has no href of its own; it opens its place's page.
  const href = clean(element.getAttribute && element.getAttribute("href"), 2048) || (elementType == "card" && placeId ? "/p/" + placeId : "");
  if (!href || /^(?:javascript:|mailto:|tel:)/i.test(href)) return props;
  try {
    const base = locationLike && locationLike.origin ? locationLike.origin : "https://gowayfind.com";
    // A fragment or query stays on the current page. Only retain its
    // redacted path and a fixed label, never the query or fragment text.
    const url = new URL(href, base + (locationLike?.pathname || "/"));
    if (url.origin === base) {
      props.destination_path = safePagePath(url.pathname, base);
      if (href.startsWith("#np-") && url.pathname.startsWith("/florida-events/")) props.element_label = "Same-day outing";
      if (url.pathname.startsWith("/guides/") && /^#(shuttle-dates|birthday-reward-rules|dade-city-calendars)$/.test(href)) props.element_label = "Guide details";
      props.destination_type = PARTNER_GO_RX.test(url.pathname) ? "partner" : "internal";
      const placePath = /^\/(?:p|places)\/([^/]+)\/?$/.exec(props.destination_path);
      if (!props.place_id && placePath && PUBLIC_PLACE_ID_RX.test(placePath[1])) props.place_id = placePath[1];
    } else if (/^https?:$/.test(url.protocol)) {
      props.destination_type = "outbound";
      props.outbound_domain = clean(url.hostname.toLowerCase().replace(/^www\./, ""), 120);
    }
  } catch (e) {}
  return props;
}

export function positionBuckets(win, doc, scrollNode) {
  const viewport = Math.max(1, Number(scrollNode && scrollNode.clientHeight) || Number(win && win.innerHeight) || 1);
  const y = Math.max(0, Number(scrollNode && scrollNode.scrollTop) || Number(win && win.scrollY) || 0);
  const height = Math.max(viewport, Number(scrollNode && scrollNode.scrollHeight) || Number(doc && doc.documentElement && doc.documentElement.scrollHeight) || viewport);
  const midpoint = Math.min(height, y + viewport / 2);
  const documentBucket = Math.min(9, Math.max(0, Math.floor((midpoint / height) * 10)));
  // We attribute dwell to the viewport midpoint; this is a scroll-attention
  // map, not eye tracking. Do not invent gaze from scroll offset modulo height.
  const viewportBucket = 5;
  return { viewport_bucket: viewportBucket, document_bucket: documentBucket };
}

function visitId(win) {
  try { if (win.crypto && typeof win.crypto.randomUUID === "function") return win.crypto.randomUUID(); } catch (e) {}
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

// In-app browsers of social apps (same families as IN_APP_UA in
// lib/redirectTrafficClass.js). Their webviews misreport document.hasFocus().
const IN_APP_BROWSER_UA = /\bInstagram\b|\bFBAN\/|\bFBAV\/|\bFB_IAB\/|\[Pinterest\/|; wv\)|\bLine\/|\bSnapchat\b|\bmusical_ly|\bBytedanceWebview|\bTikTok\b/i;
export function inAppBrowser(win) {
  try { return IN_APP_BROWSER_UA.test(String((win && win.navigator && win.navigator.userAgent) || "")); } catch (e) { return false; }
}
const INTERACTION_EVENTS = ["touchstart", "pointerdown", "keydown"];
const INTERACTION_OPTIONS = { capture: true, passive: true };

export function createPageVisitTracker({ win, doc, capture, now = () => Date.now(), setIntervalFn, clearIntervalFn }) {
  if (!win || !doc || typeof capture !== "function") return { navigate() {}, stop() {} };
  const every = setIntervalFn || win.setInterval.bind(win);
  const cancelEvery = clearIntervalFn || win.clearInterval.bind(win);
  let visit = null;
  let activeSince = null;
  let activeMs = 0;
  let reportedActiveMs = 0;
  let attentionSince = null;
  let attentionBuckets = null;
  let timer = null;
  let stopped = false;
  let overlayScrollNode = null;

  const primaryNode = () => {
    try { return doc.querySelector && doc.querySelector("[data-analytics-page]"); } catch (e) { return null; }
  };
  const safeSurfacePart = (value, fallback) => {
    const valueString = clean(value, 40).toLowerCase();
    return /^[a-z0-9_-]+$/.test(valueString) ? valueString : fallback;
  };
  const pageSurface = () => {
    const primary = primaryNode();
    if (!primary || typeof primary.getAttribute !== "function") return "document";
    const page = safeSurfacePart(primary.getAttribute("data-analytics-page"), "document");
    const overlay = safeSurfacePart(primary.getAttribute("data-analytics-overlay"), "");
    return overlay ? `${page}:${overlay}` : page;
  };
  const scrollable = (node) => !!(node && Number(node.clientHeight) > 0 && Number(node.scrollHeight) > Number(node.clientHeight));
  const scrollNode = () => {
    const primary = primaryNode();
    const overlay = primary && primary.getAttribute && primary.getAttribute("data-analytics-overlay");
    if (overlay) {
      if (overlayScrollNode && overlayScrollNode.isConnected !== false && scrollable(overlayScrollNode)) return overlayScrollNode;
      try {
        const dialog = doc.querySelector && doc.querySelector('[role="dialog"][aria-modal="true"]');
        if (scrollable(dialog)) return dialog;
      } catch (e) {}
      // A modal is open but its scrollport is unknown. Returning null prevents
      // the covered feed from receiving false attention heat.
      return null;
    }
    overlayScrollNode = null;
    return primary || doc.scrollingElement || doc.documentElement;
  };

  // Focus comes from focus/blur events and real interaction, not a live
  // doc.hasFocus() read. Facebook's and Instagram's in-app browsers report
  // hasFocus() false for the whole visit, so every in-app visit measured 0 ms
  // active (2026-11-11: 93% of in-app page_exit rows were 0 vs 12% elsewhere,
  // while $pageleave showed a ~30 s median stay). A blur still pauses the
  // clock; a tap or key press proves attention and resumes it (a scroll can
  // be programmatic, so it does not).
  let blurred = !(typeof doc.hasFocus !== "function" || doc.hasFocus() || inAppBrowser(win));
  const active = () => doc.visibilityState === "visible" && !blurred;
  const pagePath = () => safePagePath(win.location && win.location.href, win.location && win.location.origin);
  const common = () => measurementContext(win, { page_path: visit.pagePath, page_surface: visit.pageSurface, visit_id: visit.id });
  const accrue = () => {
    if (activeSince == null) return;
    const stamp = now();
    const delta = Math.max(0, stamp - activeSince);
    activeMs += delta;
    activeSince = stamp;
  };
  const startActive = () => {
    if (activeSince == null && active()) activeSince = now();
    if (attentionSince == null && active()) {
      attentionSince = now();
      const node = scrollNode();
      attentionBuckets = node ? positionBuckets(win, doc, node) : null;
    }
  };
  const emitAttention = () => {
    if (!visit || attentionSince == null) return;
    const stamp = now();
    const delta = Math.max(0, stamp - attentionSince);
    attentionSince = active() ? stamp : null;
    if (delta < 1000) return;
    if (!attentionBuckets) return;
    capture("attention_sample", { ...common(), ...attentionBuckets, active_ms: Math.round(delta) });
  };
  const pause = () => {
    accrue();
    emitAttention();
    activeSince = null;
    attentionSince = null;
    attentionBuckets = null;
  };
  const activeTotal = () => {
    accrue();
    return Math.round(activeMs);
  };
  const maxScrollPct = () => {
    const node = scrollNode();
    if (!node) return 0;
    const viewport = Math.max(1, Number(node.clientHeight) || Number(win.innerHeight) || 1);
    const height = Math.max(viewport, Number(node.scrollHeight) || Number(doc.documentElement && doc.documentElement.scrollHeight) || viewport);
    const y = Math.max(0, Number(node.scrollTop) || (node === doc.documentElement ? Number(win.scrollY) || 0 : 0));
    return Math.min(100, Math.max(0, Math.round(((y + viewport) / height) * 100)));
  };
  const finish = (reason, emitExit = true) => {
    if (!visit) return;
    pause();
    const boundedReason = EXIT_REASONS.has(reason) ? reason : "unmount";
    const total = Math.round(activeMs);
    const base = { ...common(), max_scroll_pct: visit.maxScrollPct, reason: boundedReason };
    capture("page_active_time", { ...base, active_ms: Math.max(0, total - reportedActiveMs) });
    if (emitExit) capture("page_exit", { ...base, active_ms: total });
    if (win[MEASUREMENT_VISIT_KEY]?.visit_id === visit.id) delete win[MEASUREMENT_VISIT_KEY];
    visit = null;
  };
  const begin = (path) => {
    activeMs = 0;
    reportedActiveMs = 0;
    visit = { id: visitId(win), pagePath: safePagePath(path || pagePath(), win.location && win.location.origin), pageSurface: pageSurface(), maxScrollPct: maxScrollPct() };
    win[MEASUREMENT_VISIT_KEY] = { visit_id: visit.id, page_path: visit.pagePath };
    capture("page_visit", { ...common(), referrer_domain: safeReferrerDomain(doc.referrer) });
    startActive();
  };
  const syncSurface = () => {
    if (!visit || visit.pageSurface === pageSurface()) return;
    finish("route_change");
    begin(pagePath());
  };
  const onInteract = () => {
    if (doc.visibilityState !== "visible") return;
    blurred = false;
    startActive();
  };
  const onScroll = (event) => {
    if (!visit) return;
    const primary = primaryNode();
    const target = event && event.target;
    if (primary && primary.getAttribute && primary.getAttribute("data-analytics-overlay") && target && target !== doc && target !== primary && scrollable(target)) {
      overlayScrollNode = target;
    }
    syncSurface();
    emitAttention();
    const node = scrollNode();
    attentionBuckets = node ? positionBuckets(win, doc, node) : null;
    visit.maxScrollPct = Math.max(visit.maxScrollPct, maxScrollPct());
  };
  const onClick = (event) => {
    if (!visit) return;
    syncSurface();
    const props = clickProperties(event && event.target, win.location);
    if (props) capture("element_click", { ...common(), ...props });
  };
  const onVisibility = () => {
    if (doc.visibilityState === "hidden") {
      pause();
      if (visit) {
        const total = Math.round(activeMs);
        capture("page_active_time", { ...common(), active_ms: Math.max(0, total - reportedActiveMs), max_scroll_pct: visit.maxScrollPct, reason: "hidden" });
        reportedActiveMs = total;
      }
    } else startActive();
  };
  const onFocus = () => { blurred = false; startActive(); };
  const onBlur = () => { blurred = true; pause(); };
  const onPageHide = () => finish("pagehide");
  const onPageShow = () => { if (!visit) begin(pagePath()); else startActive(); };

  doc.addEventListener("visibilitychange", onVisibility);
  doc.addEventListener("click", onClick, true);
  doc.addEventListener("scroll", onScroll, true);
  for (const name of INTERACTION_EVENTS) doc.addEventListener(name, onInteract, INTERACTION_OPTIONS);
  win.addEventListener("focus", onFocus);
  win.addEventListener("blur", onBlur);
  win.addEventListener("pagehide", onPageHide);
  win.addEventListener("pageshow", onPageShow);
  timer = every(() => { if (active()) { syncSurface(); accrue(); emitAttention(); onScroll(); } }, ACTIVE_FLUSH_MS);
  begin(pagePath());

  return {
    navigate(path) {
      const next = safePagePath(path || pagePath(), win.location && win.location.origin);
      if (!visit || next === visit.pagePath) return;
      finish("route_change");
      begin(next);
    },
    sync: syncSurface,
    stop({ emitExit = true } = {}) {
      if (stopped) return;
      stopped = true;
      if (timer != null) cancelEvery(timer);
      finish("unmount", emitExit);
      doc.removeEventListener("visibilitychange", onVisibility);
      doc.removeEventListener("click", onClick, true);
      doc.removeEventListener("scroll", onScroll, true);
      for (const name of INTERACTION_EVENTS) doc.removeEventListener(name, onInteract, INTERACTION_OPTIONS);
      win.removeEventListener("focus", onFocus);
      win.removeEventListener("blur", onBlur);
      win.removeEventListener("pagehide", onPageHide);
      win.removeEventListener("pageshow", onPageShow);
    },
  };
}

// Landing $pageview. defaults "2026-05-30" sets capture_pageview to
// "history_change". That value is truthy and, in posthog-js, captures the
// document that just loaded and every later pathname. The provider therefore
// sets capture_pageview false and records the landing once here, through the
// SDK, so the event has $browser and $lib_version. The head script does not
// send on load: a beacon has neither property, and sending it on every load
// (PR #2742, 2026-11-23) is what replaced the browser pageview. It beacons
// only on leave, and only when this flag is still unset. A later in-site
// navigation is captureSpaPageview, one per pathname.
export const EARLY_DISTINCT_KEY = "wf_ph_distinct_v1";
export const EARLY_SESSION_KEY = "wf_ph_session_v1";
export const EARLY_PAGEVIEW_FLAG = "__WF_EARLY_PAGEVIEW";
export const EARLY_LANDING_PATH_KEY = "__WF_LANDING_PATH";
export const EARLY_LANDING_AT_KEY = "__WF_LANDING_AT";
// Presence of an ad click id on the address the document loaded with
// ({ has_gclid: true, ... }). The head script records it before anything can
// rewrite the address, and captureLandingPageview copies it onto the SDK
// landing pageview. Values never leave; only presence.
export const EARLY_LANDING_CLICK_KEY = "__WF_LANDING_CLICK";
export const EARLY_PAGEVIEW_ENDPOINT = "https://us.i.posthog.com/capture/";
const EARLY_PAGEVIEW_KEY_RX = /^phc_[A-Za-z0-9]+$/;
const UUID_V7_RX = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isAnalyticsUuidV7(value) {
  return UUID_V7_RX.test(typeof value === "string" ? value : "");
}

export function analyticsUuidV7(nowMs, bytes) {
  const b = bytes instanceof Uint8Array && bytes.length === 16 ? Uint8Array.from(bytes) : new Uint8Array(16);
  const t = typeof nowMs === "number" && nowMs > 0 ? Math.floor(nowMs) : Date.now();
  const shifts = [1099511627776, 4294967296, 16777216, 65536, 256, 1];
  for (let i = 0; i < 6; i++) b[i] = Math.floor(t / shifts[i]) & 255;
  b[6] = (b[6] & 0x0f) | 0x70;
  b[8] = (b[8] & 0x3f) | 0x80;
  let hex = "";
  for (let i = 0; i < 16; i++) hex += b[i].toString(16).padStart(2, "0");
  return hex.slice(0, 8) + "-" + hex.slice(8, 12) + "-" + hex.slice(12, 16) + "-" + hex.slice(16, 20) + "-" + hex.slice(20);
}

// Where the landing came from, for the head beacon. Plain ES5 on purpose: the
// head script inlines this function's own source (earlyAttribution.toString()),
// so the beacon and dispatchEarlyPageview cannot drift. Before 2026-11-24 the
// beacon sent only the URL and path, so every landing since #2734 had no
// referrer, campaign or device, and Google visitors read as zero.
// The query string is read ONLY for the five utm_* keys (no "@", 200 chars
// max) and for the PRESENCE of an ad click id. A click id value never leaves.
// The referrer is reduced to its origin, like sanitizeAnalyticsProperties.
export function earlyAttribution(referrer, search, ua) {
  var out = { $referrer: "$direct", $referring_domain: "$direct" };
  try {
    if (referrer) {
      var r = new URL(referrer);
      if (r.protocol === "https:" || r.protocol === "http:") {
        out.$referrer = r.origin + "/";
        out.$referring_domain = r.hostname.toLowerCase();
      }
    }
  } catch (e) {}
  try {
    var q = new URLSearchParams(search || "");
    var keys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
    for (var i = 0; i < keys.length; i++) {
      var v = q.get(keys[i]);
      if (v && v.length <= 200 && v.indexOf("@") < 0 && !/[\r\n]/.test(v)) out[keys[i]] = v;
    }
    var ids = ["gclid", "gbraid", "wbraid", "fbclid", "msclkid", "ttclid"];
    for (var j = 0; j < ids.length; j++) if (q.has(ids[j])) out["has_" + ids[j]] = true;
  } catch (e) {}
  var a = String(ua || "");
  out.$device_type = /iPad|Tablet|Kindle|Silk|PlayBook|Android(?!.*Mobile)/i.test(a) ? "Tablet"
    : /Mobi|iPhone|iPod|Android|IEMobile|BlackBerry|Opera Mini|FBAN|FBAV|Instagram/i.test(a) ? "Mobile" : "Desktop";
  if (a) out.$raw_user_agent = a.slice(0, 512);
  return out;
}

export function earlyPageviewBody({ apiKey, distinctId, sessionId, origin, pathname, timestamp, referrer, search, userAgent }) {
  const path = typeof pathname === "string" && pathname.startsWith("/") ? pathname.split("?")[0].slice(0, 200) : "/";
  const base = typeof origin === "string" && /^https?:\/\//.test(origin) ? origin.replace(/\/$/, "") : "https://www.gowayfind.com";
  const distinct = typeof distinctId === "string" ? distinctId.slice(0, 200) : "";
  const session = isAnalyticsUuidV7(sessionId) ? sessionId : "";
  return {
    api_key: apiKey,
    event: "$pageview",
    distinct_id: distinct,
    timestamp: timestamp || new Date().toISOString(),
    properties: {
      distinct_id: distinct,
      $session_id: session,
      $current_url: base + path,
      $pathname: path,
      $lib: "web",
      ...earlyAttribution(referrer, search, userAgent),
    },
  };
}

// Sends the landing pageview if the head script did not. Returns true only
// when the beacon was accepted. A suppressed window sends nothing.
export function dispatchEarlyPageview(win, apiKey) {
  if (!win || !EARLY_PAGEVIEW_KEY_RX.test(typeof apiKey === "string" ? apiKey : "")) return false;
  try {
    if (win.__WF_ANALYTICS_SUPPRESSED || win[EARLY_PAGEVIEW_FLAG] || win._phInit === "ready") return false;
    if (sessionSuppressed(win)) return false;
    const path = win.location && win.location.pathname;
    if (/^\/(?:api\/)?group-plans(?:\/|$)/.test(String(path || ""))) return false;
  } catch (e) { return false; }
  let session = null;
  try { session = win.sessionStorage; } catch (e) { session = null; }
  let distinct = "";
  let sessionId = "";
  try {
    distinct = session && session.getItem(EARLY_DISTINCT_KEY) || "";
    sessionId = session && session.getItem(EARLY_SESSION_KEY) || "";
  } catch (e) {}
  if (!distinct) {
    try { distinct = win.crypto && win.crypto.randomUUID ? win.crypto.randomUUID() : ""; } catch (e) { distinct = ""; }
    if (!distinct) return false;
    try { if (session) session.setItem(EARLY_DISTINCT_KEY, distinct); } catch (e) {}
  }
  if (!isAnalyticsUuidV7(sessionId)) {
    let bytes = null;
    try { if (win.crypto && win.crypto.getRandomValues) { bytes = new Uint8Array(16); win.crypto.getRandomValues(bytes); } } catch (e) { bytes = null; }
    sessionId = analyticsUuidV7(Date.now(), bytes);
    try { if (session) session.setItem(EARLY_SESSION_KEY, sessionId); } catch (e) {}
  }
  const loc = win.location || {};
  const body = earlyPageviewBody({
    apiKey,
    distinctId: distinct,
    sessionId,
    origin: loc.origin,
    pathname: loc.pathname,
    timestamp: new Date().toISOString(),
    referrer: win.document && typeof win.document.referrer === "string" ? win.document.referrer : "",
    search: typeof loc.search === "string" ? loc.search : "",
    userAgent: win.navigator && win.navigator.userAgent,
  });
  try {
    const blob = new win.Blob([JSON.stringify(body)], { type: "text/plain" });
    if (win.navigator && typeof win.navigator.sendBeacon === "function" && win.navigator.sendBeacon(EARLY_PAGEVIEW_ENDPOINT, blob)) {
      win[EARLY_PAGEVIEW_FLAG] = 1;
      win.__WF_LAST_PAGEVIEW_PATH = typeof loc.pathname === "string" ? loc.pathname.split("?")[0] : "/";
      return true;
    }
  } catch (e) {}
  return false;
}

// One SDK $pageview for the document that loaded. A second call on the same
// document is not another pageview. A pathname the visitor already moved to
// stays the last path, so the queued navigation is not captured again here.
export function captureLandingPageview(win) {
  if (!win || win[EARLY_PAGEVIEW_FLAG]) return false;
  try { if (sessionSuppressed(win)) return false; } catch (e) { return false; }
  const loc = win.location || {};
  const current = typeof loc.pathname === "string" && loc.pathname.startsWith("/") ? loc.pathname.split("?")[0].slice(0, 200) : "/";
  if (/^\/(?:api\/)?group-plans(?:\/|$)/.test(current)) return false;
  const landing = typeof win[EARLY_LANDING_PATH_KEY] === "string" && win[EARLY_LANDING_PATH_KEY].startsWith("/")
    ? win[EARLY_LANDING_PATH_KEY].split("?")[0].slice(0, 200)
    : current;
  if (/^\/(?:api\/)?group-plans(?:\/|$)/.test(landing)) return false;
  const origin = typeof loc.origin === "string" && /^https?:\/\//.test(loc.origin) ? loc.origin.replace(/\/$/, "") : "https://www.gowayfind.com";
  const same = landing === current;
  const props = { ...landingClickFlags(win), ...(same ? {} : { $current_url: origin + landing, $pathname: landing }) };
  let options;
  if (typeof win[EARLY_LANDING_AT_KEY] === "string" && !Number.isNaN(Date.parse(win[EARLY_LANDING_AT_KEY]))) {
    options = { timestamp: new Date(win[EARLY_LANDING_AT_KEY]) };
  }
  // Before the capture, so a pagehide beacon in the same turn cannot send too.
  win[EARLY_PAGEVIEW_FLAG] = 1;
  if (typeof win.__WF_LAST_PAGEVIEW_PATH !== "string" || !win.__WF_LAST_PAGEVIEW_PATH) {
    win.__WF_LAST_PAGEVIEW_PATH = current;
  }
  try {
    const ph = win.posthog;
    if (ph && typeof ph.capture === "function" && win._phInit === "ready") {
      ph.capture("$pageview", props, options);
      return "captured";
    }
  } catch (e) { return "captured"; }
  return captureOrQueue(win, "$pageview", same ? { ...props, $current_url: origin + current, $pathname: current } : props);
}

// has_gclid / has_gbraid / ... for the landing pageview. The head beacon set
// these until #3329 (2026-12-07) moved the landing to the SDK; the SDK event
// strips the query from $current_url, so without this every ad landing read
// as an unmarked Google visit. The head script's record wins, because the
// address may have been rewritten before PostHog boots; the live address is
// the fallback when the head script did not run.
export function landingClickFlags(win) {
  const out = {};
  let source = win && win[EARLY_LANDING_CLICK_KEY];
  if (!source || typeof source !== "object") {
    try { source = earlyAttribution("", win && win.location && win.location.search, ""); } catch (e) { source = null; }
  }
  if (!source || typeof source !== "object") return out;
  for (const key of Object.keys(source)) {
    if (/^has_(?:gclid|gbraid|wbraid|fbclid|msclkid|ttclid)$/.test(key) && source[key] === true) out[key] = true;
  }
  return out;
}

// One $pageview for a client-side navigation. The landing document is not
// this function's job. The same pathname twice in a row counts once.
export function captureSpaPageview(win) {
  if (!win || win.__WF_ANALYTICS_SUPPRESSED) return false;
  try { if (sessionSuppressed(win)) return false; } catch (e) { return false; }
  const loc = win.location || {};
  const path = typeof loc.pathname === "string" && loc.pathname.startsWith("/") ? loc.pathname.split("?")[0].slice(0, 200) : "/";
  if (/^\/(?:api\/)?group-plans(?:\/|$)/.test(path)) return false;
  if (win.__WF_LAST_PAGEVIEW_PATH === path) return false;
  win.__WF_LAST_PAGEVIEW_PATH = path;
  const origin = typeof loc.origin === "string" && /^https?:\/\//.test(loc.origin) ? loc.origin.replace(/\/$/, "") : "https://www.gowayfind.com";
  const props = { $current_url: origin + path, $pathname: path };
  try {
    const ph = win.posthog;
    if (ph && typeof ph.capture === "function" && win._phInit === "ready") {
      ph.capture("$pageview", props);
      return "captured";
    }
  } catch (e) {}
  return captureOrQueue(win, "$pageview", props);
}

export function earlyPageviewScript(apiKey) {
  const key = typeof apiKey === "string" ? apiKey.trim() : "";
  if (!EARLY_PAGEVIEW_KEY_RX.test(key)) return "void 0";
  // Distinct id and session are stored immediately so the SDK can bootstrap
  // the same person. The beacon itself waits for pagehide: sending it on
  // load set the flag and the SDK then never recorded a browser pageview.
  return `(function(){try{if(navigator.webdriver)return;var path=location.pathname||"/";if(/^\\/(?:api\\/)?group-plans(?:\\/|$)/.test(path))return;var ls=null;try{ls=localStorage}catch(e){}if(ls&&ls.getItem(${JSON.stringify(INTERNAL_BROWSER_KEY)})==="1")return;var ua=navigator.userAgent||"";if(new RegExp(${JSON.stringify(BOT_RX.source)},"i").test(ua))return;if(!window.crypto||!crypto.getRandomValues)return;window.${EARLY_LANDING_PATH_KEY}=path;window.${EARLY_LANDING_AT_KEY}=new Date().toISOString();var KEY=${JSON.stringify(key)};var distinct="";try{var raw=ls&&ls.getItem("ph_"+KEY+"_posthog");if(raw){var parsed=JSON.parse(raw);if(parsed&&typeof parsed.distinct_id==="string"&&parsed.distinct_id&&parsed.distinct_id.indexOf("@")<0)distinct=parsed.distinct_id.slice(0,200)}}catch(e){}var ss=null;try{ss=sessionStorage}catch(e){}if(!distinct){distinct=(ss&&ss.getItem(${JSON.stringify(EARLY_DISTINCT_KEY)}))||"";if(!distinct){distinct=(crypto.randomUUID&&crypto.randomUUID())||"";if(!distinct)return;try{ss&&ss.setItem(${JSON.stringify(EARLY_DISTINCT_KEY)},distinct)}catch(e){}}}else{try{ss&&ss.setItem(${JSON.stringify(EARLY_DISTINCT_KEY)},distinct)}catch(e){}}function uuidv7(){var b=new Uint8Array(16);crypto.getRandomValues(b);var t=Date.now();var s=[1099511627776,4294967296,16777216,65536,256,1];for(var i=0;i<6;i++)b[i]=Math.floor(t/s[i])&255;b[6]=(b[6]&15)|112;b[8]=(b[8]&63)|128;var h="";for(var j=0;j<16;j++){var n=b[j].toString(16);h+=(n.length<2?"0":"")+n}return h.slice(0,8)+"-"+h.slice(8,12)+"-"+h.slice(12,16)+"-"+h.slice(16,20)+"-"+h.slice(20)}var session=(ss&&ss.getItem(${JSON.stringify(EARLY_SESSION_KEY)}))||"";if(!/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(session)){session=uuidv7();try{ss&&ss.setItem(${JSON.stringify(EARLY_SESSION_KEY)},session)}catch(e){}}var EA=${earlyAttribution.toString()};try{var LA=EA("",location.search,""),LC={};for(var lk in LA)if(lk.indexOf("has_")===0)LC[lk]=true;window.${EARLY_LANDING_CLICK_KEY}=LC}catch(e){}function send(){if(window.${EARLY_PAGEVIEW_FLAG}||window._phInit==="ready")return;var origin=location.origin||"https://www.gowayfind.com";var body=JSON.stringify({api_key:KEY,event:"$pageview",distinct_id:distinct,timestamp:window.${EARLY_LANDING_AT_KEY}||new Date().toISOString(),properties:Object.assign({distinct_id:distinct,$session_id:session,$current_url:origin+path,$pathname:path,$lib:"web"},EA(document.referrer,location.search,ua))});var blob=new Blob([body],{type:"text/plain"});if(navigator.sendBeacon&&navigator.sendBeacon(${JSON.stringify(EARLY_PAGEVIEW_ENDPOINT)},blob)){window.${EARLY_PAGEVIEW_FLAG}=1;window.__WF_LAST_PAGEVIEW_PATH=path}}window.addEventListener("pagehide",send)}catch(e){}})();`;
}
