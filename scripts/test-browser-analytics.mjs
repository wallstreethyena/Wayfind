#!/usr/bin/env node
// Browser analytics contract: owner/bot exclusion, URL redaction, safe clicks,
// and visible-time accounting. The source is loaded as ESM from a data URL so
// this test runs under the repo's CommonJS package setting without transpiling.
import { readFileSync } from "node:fs";

const fail = (message) => { console.error("test-browser-analytics: FAIL — " + message); process.exit(1); };
let passed = 0;
const ok = (condition, message) => { if (!condition) fail(message); passed++; };
const equal = (actual, expected, message) => ok(JSON.stringify(actual) === JSON.stringify(expected), `${message}; got ${JSON.stringify(actual)}`);

const source = readFileSync(new URL("../lib/browserAnalytics.js", import.meta.url), "utf8");
const analytics = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
const provider = readFileSync(new URL("../app/components/PostHogProvider.js", import.meta.url), "utf8");

class Storage {
  constructor() { this.values = new Map(); }
  getItem(key) { return this.values.get(key) || null; }
  setItem(key, value) { this.values.set(key, value); }
}

const storage = new Storage();
equal(analytics.analyticsSuppressionReason({ storage, user: { email: " GabrielPereira@me.com " } }), "internal", "owner email is suppressed");
ok(analytics.hasInternalBrowserMark(storage), "owner sign-in persistently marks this browser");
equal(analytics.analyticsSuppressionReason({ storage, user: null, userAgent: "ordinary browser" }), "internal", "marked browser stays suppressed after sign-out");
equal(analytics.analyticsSuppressionReason({ storage: new Storage(), userAgent: "Googlebot/2.1" }), "bot", "known crawler is suppressed");
equal(analytics.analyticsSuppressionReason({ storage: new Storage(), userAgent: "Mozilla/5.0", webdriver: true }), "bot", "webdriver automation is suppressed");
// Our own synthetic monitor (scripts/run-synthetic-monitor.mjs) self-identifies
// with this exact UA on every real Chromium context it opens. It must never be
// counted as a human page visit — see lib/browserAnalytics.js's BOT_RX comment.
equal(analytics.analyticsSuppressionReason({ storage: new Storage(), userAgent: "WayfindSyntheticMonitor/1.0 (+https://www.gowayfind.com)" }), "bot", "our own synthetic monitor UA is suppressed as a bot, never counted as a human visit");
equal(analytics.analyticsSuppressionReason({ storage: new Storage(), userAgent: "Mozilla/5.0" }), null, "ordinary anonymous browser is not falsely suppressed");
// The "2023 rotation" scraper (2026-11-10, lib/crawler.js isStaleRotationUa):
// ten exact desktop identities AND its 1280x720 viewport. Suppression here is
// invisible to the visitor and cannot be undone, so it needs BOTH; either one
// alone is a person. scripts/check-redirect-suspect-gate.mjs sweeps the UA list.
{
  const staleWinChrome = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
  const staleMacFirefox = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:121.0) Gecko/20100101 Firefox/121.0";
  const currentChrome = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36";
  const android119 = "Mozilla/5.0 (Linux; Android 7.0; SM-G930V) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Mobile Safari/537.36";
  const scraperViewport = { width: 1280, height: 720 };
  const why = (userAgent, viewport) => analytics.analyticsSuppressionReason({ storage: new Storage(), userAgent, viewport });
  equal(why(staleWinChrome, scraperViewport), "bot", "2023-rotation identity at the scraper's 1280x720 viewport is suppressed as a bot");
  equal(why(staleMacFirefox, scraperViewport), "bot", "a second 2023-rotation identity at 1280x720 is suppressed as a bot");
  equal(why(staleWinChrome, { width: 1440, height: 900 }), null, "a person on an old desktop build at any other viewport is NOT suppressed");
  equal(why(staleWinChrome, { width: 1280, height: 721 }), null, "one pixel off the scraper's viewport is NOT suppressed (exact match only)");
  equal(why(staleWinChrome, null), null, "an unknown viewport is never suppressed (fail open)");
  equal(why(staleWinChrome), null, "with no viewport passed and no window (this test), nothing is suppressed (fail open)");
  equal(why(currentChrome, scraperViewport), null, "a current desktop browser at 1280x720 is a person");
  equal(why(android119, scraperViewport), null, "Android 7's Chrome 119 is a person, whatever its viewport");
  equal(analytics.STALE_ROTATION_VIEWPORT, scraperViewport, "the scraper viewport constant is 1280x720");
  // The six call sites pass no viewport: the live window size is read instead.
  const had = ["innerWidth", "innerHeight"].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
  try {
    globalThis.innerWidth = 1280; globalThis.innerHeight = 720;
    equal(why(staleWinChrome), "bot", "with no viewport passed, the live window size (1280x720) is read");
    equal(why(currentChrome), null, "a current browser in a 1280x720 window is still a person");
    globalThis.innerWidth = 1512;
    equal(why(staleWinChrome), null, "with no viewport passed, a live window of another size is a person");
  } finally {
    for (const [k, d] of had) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; }
  }
  ok(typeof globalThis.innerWidth === "undefined", "the fake window size is cleaned up");
}
equal(analytics.analyticsSuppressionReason({ storage: new Storage(), user: { user_metadata: { user_name: "gabrielpereira" } }, userAgent: "Mozilla/5.0" }), "internal", "owner auth handle is suppressed when the provider omits email");

equal(analytics.safePagePath("https://gowayfind.com/explore?email=private@example.com#secret"), "/explore", "query and fragment are discarded");
equal(analytics.safePagePath("https://gowayfind.com/s/secret-share-code"), "/s/:private", "share code path is redacted");
equal(analytics.safePagePath("/auth/confirm?token_hash=secret"), "/auth/:private", "auth callback path is redacted");
equal(analytics.safeReferrerDomain("https://www.google.com/search?q=private"), "google.com", "referrer stores domain only");
equal(analytics.sanitizeAnalyticsProperties({ $current_url: "https://gowayfind.com/search?q=private#secret", $referrer: "https://google.com/search?q=private", value: 42 }), {
  $current_url: "https://gowayfind.com/search", $referrer: "https://google.com/", value: 42,
}, "send-time sanitizer strips URL secrets without disturbing metric values");
equal(analytics.sanitizeAnalyticsProperties({ tour_url_label: "Fall favorites", lcp_url: "https://cdn.example/image.jpg?signature=secret" }), {
  tour_url_label: "Fall favorites", lcp_url: "https://cdn.example/image.jpg",
}, "sanitizer preserves non-URL labels and keeps real URL fields absolute without secrets");

const anchor = {
  tagName: "A",
  closest: () => anchor,
  getAttribute(name) {
    return { href: "https://partner.example/book?traveler=email@example.com", "data-analytics-label": "Book now" }[name] || null;
  },
};
equal(analytics.clickProperties(anchor, { origin: "https://gowayfind.com" }), {
  element_type: "link", destination_type: "outbound", element_label: "Book", outbound_domain: "partner.example",
}, "outbound clicks retain domain and explicit label but never the URL");
const dynamicButton = {
  tagName: "BUTTON", textContent: "Save Jane's private birthday plan", closest: () => dynamicButton,
  getAttribute: () => null,
};
equal(analytics.clickProperties(dynamicButton, { origin: "https://gowayfind.com" }), {
  element_type: "button", destination_type: "none", element_label: "Save",
}, "button meaning comes from a finite action allowlist, never arbitrary text");

const jump = (href, pathname) => analytics.clickProperties({
  closest: () => ({ tagName: "A", getAttribute: key => key === "href" ? href : null }),
}, { origin: "https://gowayfind.com", pathname });
const guidePath = "/guides/st-augustine-christmas-coffee-snow-walk-2026";
const eventPath = "/florida-events/tampa-riverwalk-holiday-lighted-boat-parade-2026";
for (const anchorId of ["shuttle-dates", "birthday-reward-rules", "dade-city-calendars"]) {
  equal(jump("#" + anchorId, guidePath), {
    element_type: "link", destination_type: "internal", destination_path: guidePath, element_label: "Guide details",
  }, "guide jump retains its own path and a fixed action label");
}
equal(jump("#np-zootampa-christmas-wild-2026", eventPath), {
  element_type: "link", destination_type: "internal", destination_path: eventPath, element_label: "Same-day outing",
}, "card jump stays internal and separate from a booking");
equal(jump("#private@example.com", "/invite/private-name"), {
  element_type: "link", destination_type: "internal", destination_path: "/invite/:private",
}, "private parent and arbitrary fragment never escape");
equal(jump("?address=private@example.com#np-secret", guidePath).destination_path, guidePath, "query-only link keeps its page");
equal(jump("#np-secret", "/other").element_label, undefined, "unrelated fragments do not get an outing label");

const listeners = { doc: {}, win: {} };
let clock = 0;
let intervalCallback = null;
const events = [];
const doc = {
  visibilityState: "visible",
  referrer: "https://google.com/search?q=secret",
  documentElement: { scrollHeight: 2000 },
  scrollingElement: null,
  querySelector: () => null,
  hasFocus: () => true,
  addEventListener: (name, fn) => { listeners.doc[name] = fn; },
  removeEventListener: () => {},
};
const win = {
  innerHeight: 500,
  scrollY: 0,
  location: { href: "https://gowayfind.com/places?secret=1", origin: "https://gowayfind.com" },
  crypto: { randomUUID: () => "visit-one" },
  addEventListener: (name, fn) => { listeners.win[name] = fn; },
  removeEventListener: () => {},
  setInterval: (fn) => { intervalCallback = fn; return 1; },
  clearInterval: () => {},
};
const tracker = analytics.createPageVisitTracker({ win, doc, capture: (name, props) => events.push({ name, props }), now: () => clock });
equal(events[0].name, "page_visit", "visit begins with page_visit");
equal(events[0].props.visit_id, "visit-one", "every visit has a stable nonempty id");
equal(events[0].props.page_path, "/places", "page_visit never stores the query string");

clock = 10000;
win.scrollY = 500;
intervalCallback();
const sample = events.find((event) => event.name === "attention_sample");
equal(sample.props.active_ms, 10000, "attention sample duration is incremental active time");
ok(Number.isInteger(sample.props.document_bucket) && sample.props.document_bucket >= 0 && sample.props.document_bucket <= 9, "attention position is a coarse document bucket");

clock = 15000;
doc.visibilityState = "hidden";
listeners.doc.visibilitychange();
const hiddenTime = events.filter((event) => event.name === "page_active_time").at(-1);
equal(hiddenTime.props.active_ms, 15000, "hidden flush reports visible active time accumulated so far");
equal(hiddenTime.props.reason, "hidden", "active-time reason is bounded");

clock = 25000;
listeners.win.pagehide();
const finalTime = events.filter((event) => event.name === "page_active_time").at(-1);
const exit = events.find((event) => event.name === "page_exit");
equal(finalTime.props.active_ms, 0, "final incremental flush does not repeat time already reported while hidden");
equal(exit.props.active_ms, 15000, "page_exit carries cumulative visible active time");
equal(exit.props.reason, "pagehide", "exit reason is bounded");
ok(!JSON.stringify(events).includes("secret=1"), "captured events contain no source query string");
clock = 30000;
listeners.win.pageshow();
equal(events.filter((event) => event.name === "page_visit").length, 2, "BFCache restore starts a fresh measurable visit");
tracker.stop();

// Wayfind's home feed scrolls an inner .wf-scrollarea while window.scrollY is
// always zero. Prove the tracker reads that surface and does not credit a
// covered background feed when an overlay has no known scrollport.
let overlay = null;
const primary = {
  clientHeight: 400, scrollHeight: 1600, scrollTop: 800,
  getAttribute: (name) => name === "data-analytics-page" ? "explore" : (name === "data-analytics-overlay" ? overlay : null),
};
const innerEvents = [];
const innerDoc = {
  ...doc, visibilityState: "visible", documentElement: { scrollHeight: 400 },
  querySelector: (selector) => selector === "[data-analytics-page]" ? primary : null,
  addEventListener: (name, fn) => { listeners.doc["inner-" + name] = fn; },
};
const innerWin = { ...win, scrollY: 0, innerHeight: 800, crypto: { randomUUID: () => "inner-visit" } };
clock = 0;
const innerTracker = analytics.createPageVisitTracker({ win: innerWin, doc: innerDoc, capture: (name, props) => innerEvents.push({ name, props }), now: () => clock });
clock = 10000;
intervalCallback();
const innerSample = innerEvents.find((event) => event.name === "attention_sample");
equal(innerSample.props.document_bucket, 6, "heatmap uses the inner Wayfind scrollport instead of window.scrollY");
equal(innerEvents[0].props.page_surface, "explore", "SPA screen enum identifies the measured surface");
overlay = "place";
innerTracker.sync();
clock = 20000;
intervalCallback();
equal(innerEvents.filter((event) => event.name === "attention_sample").length, 1, "unknown modal scrollport never attributes attention to the covered feed");
equal(innerEvents.filter((event) => event.name === "page_visit").at(-1).props.page_surface, "explore:place", "overlay transition starts a distinct visit surface without collecting place identity");
innerTracker.stop();

// 2026-11-11: Facebook's and Instagram's in-app browsers report
// document.hasFocus() false for the whole visit. Active time must still count
// there, while a normal unfocused window stays paused until a real tap.
{
  const makeEnv = (ua) => {
    const l = { doc: {}, win: {} };
    let tick = null;
    const d = { ...doc, visibilityState: "visible", hasFocus: () => false, addEventListener: (name, fn) => { l.doc[name] = fn; } };
    const w = { ...win, navigator: { userAgent: ua }, crypto: { randomUUID: () => "focus-visit" },
      addEventListener: (name, fn) => { l.win[name] = fn; }, setInterval: (fn) => { tick = fn; return 1; } };
    return { l, d, w, tick: () => tick() };
  };
  const IG_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 360.0.0.0 (iPhone15,2; iOS 18_1; en_US)";
  const FB_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 [FBAN/FBIOS;FBAV/490.0.0.0;FBBV/1;FBDV/iPhone15,2;FBMD/iPhone;FBSN/iOS;FBSV/18.1;FBSS/3;FBCR/;FBID/phone;FBLC/en_US;FBOP/5]";
  const SAFARI_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";
  ok(analytics.inAppBrowser({ navigator: { userAgent: IG_UA } }) && analytics.inAppBrowser({ navigator: { userAgent: FB_UA } }), "Instagram and Facebook in-app browsers are recognised");
  ok(!analytics.inAppBrowser({ navigator: { userAgent: SAFARI_UA } }) && !analytics.inAppBrowser({}) && !analytics.inAppBrowser(null), "a normal browser, or no navigator at all, is not an in-app browser");
  for (const [label, ua] of [["Instagram", IG_UA], ["Facebook", FB_UA]]) {
    const env = makeEnv(ua);
    const got = [];
    clock = 0;
    const t = analytics.createPageVisitTracker({ win: env.w, doc: env.d, capture: (name, props) => got.push({ name, props }), now: () => clock });
    clock = 12000;
    env.tick();
    clock = 31000;
    env.l.win.pagehide();
    equal(got.find((e) => e.name === "page_exit").props.active_ms, 31000, label + " in-app visit with hasFocus() false still measures its visible time");
    t.stop();
  }
  {
    const env = makeEnv(SAFARI_UA);
    const got = [];
    clock = 0;
    const t = analytics.createPageVisitTracker({ win: env.w, doc: env.d, capture: (name, props) => got.push({ name, props }), now: () => clock });
    clock = 5000;
    env.tick();
    env.l.doc.pointerdown();
    clock = 9000;
    env.l.win.blur();
    clock = 20000;
    env.tick();
    env.l.doc.keydown();
    clock = 23000;
    env.l.win.pagehide();
    equal(got.find((e) => e.name === "page_exit").props.active_ms, 7000, "an unfocused normal window counts nothing until a tap, pauses on blur and resumes on a key press");
    t.stop();
  }
  {
    const env = makeEnv(IG_UA);
    const got = [];
    clock = 0;
    const t = analytics.createPageVisitTracker({ win: env.w, doc: env.d, capture: (name, props) => got.push({ name, props }), now: () => clock });
    clock = 4000;
    env.d.visibilityState = "hidden";
    env.l.doc.visibilitychange();
    clock = 50000;
    env.l.doc.touchstart();
    clock = 60000;
    env.d.visibilityState = "visible";
    env.l.doc.visibilitychange();
    clock = 63000;
    env.l.win.pagehide();
    equal(got.find((e) => e.name === "page_exit").props.active_ms, 7000, "time while the app is in the background never counts, even after a stray touch event");
    t.stop();
  }
}

ok(/createPageVisitTracker\(\{[\s\S]{0,100}win: window,[\s\S]{0,100}doc: document,/.test(provider), "provider passes the helper's real win/doc integration keys");
ok(provider.indexOf("createPageVisitTracker({") < provider.indexOf("window.requestIdleCallback(boot"), "lifecycle measurement starts before idle SDK loading so short visits are queued");
ok(/if \(cancelled\) return;[\s\S]{0,100}const blocked = reason\(user\)/.test(provider), "stale auth completion cannot restart a cleaned-up provider");
ok(/if \(window\.__WF_ANALYTICS_SUPPRESSED\) return;/.test(provider), "tracker capture closure drops every event after owner or bot suppression");
ok(/ph\.capture\(event, properties, \{ timestamp \}\)/.test(provider), "idle-queued events preserve their occurrence timestamps");
ok(/mask_all_text:\s*true/.test(provider) && /mask_all_element_attributes:\s*true/.test(provider), "provider keeps automatic signals while masking DOM text and attributes");
ok(/sanitize_properties:\s*sanitizeAnalyticsProperties/.test(provider), "provider applies URL redaction to every PostHog payload");

// Public page names stay readable; secrets stay redacted (2026-09-30: every
// 28+ char guide slug used to read "/guides/:private" in the Command Center).
equal(analytics.safePagePath("/guides/things-to-do-orlando-not-theme-parks"), "/guides/things-to-do-orlando-not-theme-parks", "a long editorial slug is a public page name");
equal(analytics.safePagePath("/events/sarasota/sarasota-jazz-festival-2026"), "/events/sarasota/sarasota-jazz-festival-2026", "a dated event slug is a public page name");
equal(analytics.safePagePath("/p/ChIJd_yTxUh054gR9cGD0gI_yHw"), "/p/ChIJd_yTxUh054gR9cGD0gI_yHw", "a Google place id (public business id) is kept");
equal(analytics.safePagePath("/x/3fa85f64-5717-4562-b3fc-2c963f66afa6"), "/x/:private", "a UUID is still redacted even though it is lowercase and hyphenated");
equal(analytics.safePagePath("/x/k3j2-9dk2-x8s7-2jd9-a8s7-2kd8-q9w8"), "/x/:private", "a hyphenated random token is not mistaken for a slug");
equal(analytics.safePagePath("/x/aB3dE5gH7jK9mN1pQ3sT5vW7yZ9bC1dE"), "/x/:private", "a long mixed-case token is still redacted");
equal(analytics.safePagePath("/s/weekend-in-orlando-with-the-family-list"), "/s/:private", "anything under a share parent stays private, slug-shaped or not");
equal(analytics.safePagePath("/x/someone%40example.com"), "/x/:private", "an encoded email is always private");
// Card taps name their place; our earning redirect is a partner click.
const placeHost = { getAttribute: (name) => (name === "data-wf-position-key" ? "place-ChIJu3hNU-N654gR0x0I9_3iNvc" : null) };
const cardButton = { tagName: "BUTTON", textContent: "Lake Eola Park 9.1", getAttribute: () => null, closest: (sel) => (sel.startsWith("[data") ? placeHost : cardButton) };
equal(analytics.clickProperties(cardButton, { origin: "https://gowayfind.com" }), { element_type: "button", destination_type: "none", place_id: "ChIJu3hNU-N654gR0x0I9_3iNvc" }, "a home card tap carries the place id, never the card text");
const railHost = { getAttribute: (name) => (name === "data-place-id" ? "ChIJrailcard123" : null) };
const railCard = { tagName: "ARTICLE", textContent: "", getAttribute: (name) => (name === "role" ? "button" : null), closest: (sel) => (sel.startsWith("[data") ? railHost : railCard) };
equal(analytics.clickProperties(railCard, { origin: "https://gowayfind.com" }).place_id, "ChIJrailcard123", "a RailCard tap carries its data-place-id");
const goLink = { tagName: "A", textContent: "Book", getAttribute: (name) => (name === "href" ? "/api/commerce/go?provider=viator&offer=5039P5&click_id=abc" : null), closest: (sel) => (sel.startsWith("[data") ? null : goLink) };
equal(analytics.clickProperties(goLink, { origin: "https://gowayfind.com" }), { element_type: "link", destination_type: "partner", element_label: "Book", destination_path: "/api/commerce/go" }, "a click into /api/*/go is a partner click and drops its query (offer, click id)");
const placeLink = { tagName: "A", textContent: "Open place", getAttribute: (name) => (name === "href" ? "/places/ChIJGSMzu2Oi54gR-rlDDL6V3Qs" : null), closest: (sel) => (sel.startsWith("[data") ? null : placeLink) };
equal(analytics.clickProperties(placeLink, { origin: "https://gowayfind.com" }).place_id, "ChIJGSMzu2Oi54gR-rlDDL6V3Qs", "a link to a place page names that place");

{
  const id = analytics.analyticsUuidV7(1_700_000_000_000, new Uint8Array(16));
  ok(analytics.isAnalyticsUuidV7(id), "analyticsUuidV7 is a version 7 uuid PostHog will bootstrap, got " + id);
  const body = analytics.earlyPageviewBody({ apiKey: "phc_testkey", distinctId: "person-1", sessionId: id, origin: "https://www.gowayfind.com", pathname: "/christmas-in-florida?fbclid=secret", timestamp: "2026-11-23T00:00:00.000Z" });
  equal(body.event, "$pageview", "early body is a pageview");
  equal(body.properties.$current_url, "https://www.gowayfind.com/christmas-in-florida", "the landing URL drops the query");
  equal(body.properties.$pathname, "/christmas-in-florida", "pathname is the page path");
  equal(body.properties.$session_id, id, "the pageview carries the bootstrapped session");
  ok(analytics.earlyPageviewScript("") === "void 0" && analytics.earlyPageviewScript("not-a-key") === "void 0", "a missing or malformed PostHog key emits no script");
  const script = analytics.earlyPageviewScript("phc_abc123");
  ok(script.includes('"$pageview"') && script.includes("https://us.i.posthog.com/capture/") && script.includes("wf_internal_browser_v1") && script.includes('addEventListener("pagehide"'), "the head script can beacon a pageview, and only from pagehide");
  // 2026-11-24: the landing beacon carried no referrer, campaign or device, so
  // every Google landing since #2734 read as unattributed. Run the REAL head
  // script in a sandbox and read what it would send. It must not send on load:
  // that beacon has no $browser, and it used to block the SDK pageview.
  {
    const vm = await import("node:vm");
    const beacons = [];
    const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
    const runHead = (referrer, search, userAgent, { leave = true, ready = false } = {}) => {
      beacons.length = 0;
      const listeners = [];
      const sandbox = {
        navigator: { webdriver: false, userAgent, sendBeacon: (url, blob) => { beacons.push(blob); return true; } },
        location: { pathname: "/christmas-in-florida", origin: "https://www.gowayfind.com", search },
        document: { referrer },
        localStorage: new Storage(), sessionStorage: new Storage(),
        crypto: { getRandomValues: (b) => b, randomUUID: () => "22222222-2222-4222-8222-222222222222" },
        addEventListener: (type, fn) => { if (type === "pagehide") listeners.push(fn); },
        Blob, URL, URLSearchParams, JSON, Date, Math, RegExp, String, Object, Uint8Array,
      };
      sandbox.window = sandbox;
      if (ready) sandbox._phInit = "ready";
      vm.runInNewContext(script, sandbox);
      if (beacons.length !== 0) return Promise.resolve("sent-on-load");
      if (!leave) return Promise.resolve(listeners.length === 1 ? "armed" : "not-armed");
      listeners.forEach((fn) => fn());
      return beacons.length === 1 ? beacons[0].text().then((t) => JSON.parse(t).properties) : Promise.resolve(null);
    };
    const g = await runHead("https://www.google.com/", "", iphone);
    ok(g && g.$referring_domain === "www.google.com" && g.$referrer === "https://www.google.com/" && g.$device_type === "Mobile" && g.$raw_user_agent === iphone, "head beacon: a Google phone landing carries its referrer and device");
    const m = await runHead("https://m.facebook.com/some/path?x=1", "?utm_source=meta&utm_campaign=xmas&fbclid=SECRETCLICK", iphone);
    ok(m && m.utm_source === "meta" && m.utm_campaign === "xmas" && m.has_fbclid === true && m.$referrer === "https://m.facebook.com/", "head beacon: an ad landing carries its campaign and the presence of a click id");
    ok(m && !JSON.stringify(m).includes("SECRETCLICK") && !JSON.stringify(m).includes("some/path"), "head beacon: the click id value and the referrer path never leave the browser");
    ok(m && m.$current_url === "https://www.gowayfind.com/christmas-in-florida", "head beacon: the landing URL still drops the query");
    const d = await runHead("", "?utm_source=a@b.com", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36");
    ok(d && d.$referring_domain === "$direct" && d.$device_type === "Desktop" && d.utm_source === undefined, "head beacon: a direct desktop visit reads $direct and an email-shaped utm is dropped");
    const t = await runHead("", "", "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148");
    ok(t && t.$device_type === "Tablet", "head beacon: an iPad is a tablet");
    ok(await runHead("", "", iphone, { leave: false }) === "armed", "the head script arms pagehide and does not send a pageview on load");
    ok(await runHead("", "", iphone, { ready: true }) === null, "once the SDK is ready, leaving does not beacon a second pageview");
    // 2026-12-07: #3329 moved the landing to the SDK and has_gclid vanished
    // from every Google ad landing. The head script must record the presence
    // of the click id on load, for the SDK landing pageview to carry.
    {
      const box = {
        navigator: { webdriver: false, userAgent: iphone, sendBeacon: () => true },
        location: { pathname: "/christmas-in-florida", origin: "https://www.gowayfind.com", search: "?gclid=SECRETGCLID&utm_source=google" },
        document: { referrer: "https://www.google.com/" },
        localStorage: new Storage(), sessionStorage: new Storage(),
        crypto: { getRandomValues: (b) => b, randomUUID: () => "33333333-3333-4333-8333-333333333333" },
        addEventListener: () => {},
        Blob, URL, URLSearchParams, JSON, Date, Math, RegExp, String, Object, Uint8Array,
      };
      box.window = box;
      vm.runInNewContext(script, box);
      const rec = box.__WF_LANDING_CLICK;
      ok(rec && rec.has_gclid === true && !JSON.stringify(rec).includes("SECRETGCLID") && rec.utm_source === undefined, "head script: records only the presence of the ad click id on load");
    }
  }
  const sent = [];
  const store = new Storage();
  const ss = new Storage();
  const win = {
    webdriver: false,
    location: { pathname: "/christmas-in-florida", origin: "https://www.gowayfind.com", search: "?fbclid=secret" },
    navigator: { webdriver: false, userAgent: "Mozilla/5.0", sendBeacon: (url, blob) => { sent.push({ url, blob }); return true; } },
    crypto: { getRandomValues: (b) => b, randomUUID: () => "11111111-1111-4111-8111-111111111111" },
    sessionStorage: ss,
    localStorage: store,
    Blob,
  };
  // The script closes over the real navigator/location/window names. Run a
  // stand-in of dispatchEarlyPageview, which is the same beacon the pagehide
  // fallback uses, so a failed head beacon still records the landing.
  ok(analytics.dispatchEarlyPageview(win, "phc_abc123") === true, "a fast leave beacons the landing pageview");
  ok(win.__WF_EARLY_PAGEVIEW === 1 && sent.length === 1 && sent[0].url === "https://us.i.posthog.com/capture/", "the beacon hits the capture endpoint once and marks the landing sent");
  const parsed = JSON.parse(await sent[0].blob.text());
  equal(parsed.event, "$pageview", "the beacon body is a pageview");
  equal(parsed.properties.$current_url, "https://www.gowayfind.com/christmas-in-florida", "the beacon URL has no click id");
  ok(parsed.properties.has_fbclid === true && !JSON.stringify(parsed).includes("secret") && parsed.properties.$referring_domain === "$direct", "the fallback beacon carries the same attribution as the head script, never the click id value");
  ok(analytics.isAnalyticsUuidV7(parsed.properties.$session_id), "the beacon session id is a uuid v7");
  ok(analytics.dispatchEarlyPageview(win, "phc_abc123") === false && sent.length === 1, "a second leave does not send a second pageview");
  const owner = { ...win, __WF_EARLY_PAGEVIEW: 0, __WF_ANALYTICS_SUPPRESSED: "internal", navigator: { ...win.navigator, sendBeacon: () => { sent.push("nope"); return true; } } };
  ok(analytics.dispatchEarlyPageview(owner, "phc_abc123") === false, "a suppressed browser does not beacon a pageview");
  const group = { ...win, __WF_EARLY_PAGEVIEW: 0, __WF_ANALYTICS_SUPPRESSED: undefined, location: { pathname: "/group-plans/abc", origin: "https://www.gowayfind.com" }, navigator: { ...win.navigator, sendBeacon: () => { sent.push("group"); return true; } } };
  ok(analytics.dispatchEarlyPageview(group, "phc_abc123") === false && !sent.includes("group"), "a private group plan does not beacon a pageview");
  ok(/earlyPageviewScript\(process\.env\.NEXT_PUBLIC_POSTHOG_KEY\)/.test(readFileSync(new URL("../app/layout.js", import.meta.url), "utf8")), "the root layout renders the early pageview script");
  ok(/capture_pageview:\s*false/.test(provider), "the SDK is told not to capture pageviews; history_change is truthy and would repeat the landing");
  ok(/captureLandingPageview\(window\)/.test(provider) && provider.indexOf("captureLandingPageview(window)") < provider.indexOf("drainPreReadyQueue(window, ph)"), "init records one SDK landing pageview before a queued navigation is drained");
  ok(/captureSpaPageview\(window\)/.test(provider) && /if \(!landingPageview\.current\)/.test(provider), "the landing pathname is skipped and each later pathname is one pageview");
  const spa = [];
  const spaWin = {
    location: { pathname: "/guides/things-to-do-sarasota", origin: "https://www.gowayfind.com" },
    navigator: { userAgent: "Mozilla/5.0", webdriver: false },
    _phInit: "ready",
    posthog: { capture: (name, props) => spa.push([name, props]) },
  };
  ok(analytics.captureSpaPageview(spaWin) === "captured" && spa.length === 1 && spa[0][0] === "$pageview" && spa[0][1].$pathname === "/guides/things-to-do-sarasota", "a client navigation captures one pageview");
  ok(analytics.captureSpaPageview(spaWin) === false && spa.length === 1, "the same pathname is not a second pageview");
  spaWin.location = { pathname: "/christmas-in-florida", origin: "https://www.gowayfind.com" };
  ok(analytics.captureSpaPageview(spaWin) === "captured" && spa.length === 2, "a different in-site pathname counts once");
  spaWin.__WF_ANALYTICS_SUPPRESSED = "internal";
  spaWin.location = { pathname: "/guides/anna-maria-island-day-trip", origin: "https://www.gowayfind.com" };
  ok(analytics.captureSpaPageview(spaWin) === false && spa.length === 2, "a suppressed browser does not record a navigation pageview");
  const pageEvents = [];
  const page = {
    location: { pathname: "/", origin: "https://www.gowayfind.com" },
    navigator: { userAgent: "Mozilla/5.0", webdriver: false, sendBeacon: () => false },
    _phInit: "ready",
    __WF_LANDING_PATH: "/",
    __WF_LANDING_AT: "2026-11-23T00:00:00.000Z",
    posthog: { capture: (name, props, opts) => pageEvents.push([name, props, opts]) },
    Blob,
  };
  ok(analytics.captureLandingPageview(page) === "captured" && pageEvents.length === 1 && pageEvents[0][0] === "$pageview" && pageEvents[0][2] && pageEvents[0][2].timestamp.toISOString() === "2026-11-23T00:00:00.000Z", "a page load captures one $pageview");
  ok(!pageEvents[0][1].$pathname, "the landing capture leaves the URL to the SDK on the current document");
  ok(analytics.captureLandingPageview(page) === false && pageEvents.length === 1, "the same document does not capture a second $pageview");
  ok(analytics.captureSpaPageview(page) === false && pageEvents.length === 1, "the landing pathname is not also a navigation $pageview");
  page.location = { pathname: "/guides/things-to-do-sarasota", origin: "https://www.gowayfind.com" };
  ok(analytics.captureSpaPageview(page) === "captured" && pageEvents.length === 2 && pageEvents[1][1].$pathname === "/guides/things-to-do-sarasota", "a client navigation captures one more $pageview");
  ok(analytics.captureSpaPageview(page) === false && pageEvents.length === 2, "that navigation is not counted twice");
  ok(analytics.dispatchEarlyPageview(page, "phc_abc123") === false, "after the SDK pageview, leaving does not beacon another");
  const moved = [];
  const movedWin = {
    location: { pathname: "/map", origin: "https://www.gowayfind.com" },
    navigator: { userAgent: "Mozilla/5.0", webdriver: false },
    _phInit: "ready",
    __WF_LANDING_PATH: "/",
    __WF_LAST_PAGEVIEW_PATH: "/map",
    posthog: { capture: (name, props) => moved.push([name, props]) },
  };
  ok(analytics.captureLandingPageview(movedWin) === "captured" && moved.length === 1 && moved[0][1].$pathname === "/" && movedWin.__WF_LAST_PAGEVIEW_PATH === "/map", "a navigation before init still records the loaded document once");
  ok(analytics.captureSpaPageview(movedWin) === false && moved.length === 1, "the navigation already taken is not captured a second time");
  // The SDK landing pageview carries has_gclid, like the head beacon did.
  const adEvents = [];
  const adWin = {
    location: { pathname: "/christmas-in-florida", origin: "https://www.gowayfind.com", search: "" },
    navigator: { userAgent: "Mozilla/5.0", webdriver: false },
    _phInit: "ready",
    __WF_LANDING_PATH: "/christmas-in-florida",
    __WF_LANDING_CLICK: { has_gclid: true, has_evil: true, $referrer: "x" },
    posthog: { capture: (name, props) => adEvents.push([name, props]) },
  };
  ok(analytics.captureLandingPageview(adWin) === "captured" && adEvents.length === 1 && adEvents[0][1].has_gclid === true, "an ad landing's SDK pageview carries has_gclid even after the address lost its query");
  ok(adEvents[0][1].has_evil === undefined && adEvents[0][1].$referrer === undefined && !adEvents[0][1].$pathname, "only known click-id presence flags are copied, and the URL is still left to the SDK");
  const liveEvents = [];
  const liveWin = {
    location: { pathname: "/christmas-in-florida", origin: "https://www.gowayfind.com", search: "?gbraid=SECRETGBRAID" },
    navigator: { userAgent: "Mozilla/5.0", webdriver: false },
    _phInit: "ready",
    posthog: { capture: (name, props) => liveEvents.push([name, props]) },
  };
  ok(analytics.captureLandingPageview(liveWin) === "captured" && liveEvents[0][1].has_gbraid === true && !JSON.stringify(liveEvents[0][1]).includes("SECRETGBRAID"), "without a head record, the live address supplies the flag and never the value");
  const plainEvents = [];
  const plainWin = { ...liveWin, __WF_EARLY_PAGEVIEW: 0, location: { ...liveWin.location, search: "" }, posthog: { capture: (n, p) => plainEvents.push([n, p]) } };
  ok(analytics.captureLandingPageview(plainWin) === "captured" && Object.keys(plainEvents[0][1]).every((k) => !k.startsWith("has_")), "an organic landing carries no click-id flag");
  const queuedWin = {
    location: { pathname: "/christmas-in-florida", origin: "https://www.gowayfind.com", search: "" },
    navigator: { userAgent: "Mozilla/5.0", webdriver: false },
    __WF_LANDING_CLICK: { has_gclid: true },
  };
  analytics.captureLandingPageview(queuedWin);
  const queuedRow = (queuedWin.__WF_PH_QUEUE || []).find((row) => row && row[0] === "$pageview");
  ok(queuedRow && queuedRow[1].has_gclid === true && queuedRow[1].$pathname === "/christmas-in-florida", "a landing queued before the SDK is ready keeps has_gclid");
}

console.log(`test-browser-analytics: OK — ${passed} assertions (owner/bot gate, URL redaction, safe clicks, incremental attention + visible duration, early pageview)`);
