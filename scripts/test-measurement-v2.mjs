#!/usr/bin/env node
// Execute the production persistence state machine, native tracker, commerce
// emitter and exact JSX click-handler bodies with deterministic browser/auth
// fixtures. No network, paid service, React renderer or production writes.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { verifyGuideActionStartup } from "./lib/guideActionStartupFixture.mjs";
import { loadComponent } from "./lib/jsxLoad.mjs";
import * as A from "../lib/browserAnalytics.js";
import { emitCommerce } from "../lib/commerce.js";
import { articleLinkMeasurement } from "../lib/articleLinkMeasurement.js";
import { FIELD_ARTICLES, STRAWBERRY_FESTIVAL_ARTICLE } from "../lib/floridaFieldArticles.js";

let checks = 0;
const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
const ok = (value, message) => { assert.ok(value, message); checks++; };
const read = (file) => readFileSync(new URL("../" + file, import.meta.url), "utf8");
class Storage {
  constructor() { this.values = new Map(); }
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.values.set(key, String(value)); }
}
const ua = "Mozilla/5.0 AppleWebKit/537.36 Chrome/149.0.0.0 Safari/537.36";
let id = 0;
function browser(path = "/guides/field-guide") {
  return {
    location: { href: "https://www.gowayfind.com" + path + "?private=secret#private", origin: "https://www.gowayfind.com" },
    navigator: { userAgent: ua, webdriver: false }, localStorage: new Storage(), sessionStorage: new Storage(),
    __WF_AUTH_CLASSIFIED: true, innerWidth: 390, innerHeight: 844, scrollY: 0,
    crypto: { randomUUID: () => "00000000-0000-4000-8000-" + String(++id).padStart(12, "0") },
    addEventListener() {}, removeEventListener() {}, setInterval() { return 1; }, clearInterval() {},
  };
}

const w = browser();
eq(A.measurementAudience(w).audience_class, "external", "verified production browser has explicit external classification");
delete w.__WF_AUTH_CLASSIFIED;
eq(A.measurementAudience(w).internal_traffic, null, "unresolved auth is unknown, not false");
eq(A.measurementAudience(w).audience_class, "unknown", "unknown auth cannot enter external denominator");
w.__WF_AUTH_CLASSIFIED = true;
w.localStorage = { getItem() { throw Error("blocked"); } };
eq(A.measurementAudience(w).audience_class, "unknown", "blocked policy storage cannot enter external denominator");
const preview = browser(); preview.location.href = "https://branch.vercel.app/guides/field-guide";
eq(A.measurementAudience(preview).audience_class, "preview", "known preview host is excluded");
const automation = browser(); automation.navigator.webdriver = true;
eq(A.measurementAudience(automation).audience_class, "headless", "webdriver is classified and still suppressed");
eq(A.captureOrQueue(automation, "directions", {}), false, "v2 keeps the existing automation suppression");
const tester = browser(); tester.sessionStorage.setItem("wf_test_v1", "measurement-qa");
eq(A.measurementAudience(tester).audience_class, "internal", "explicit QA session is internal");

function capturedPaths(properties) {
  return { page_path: properties.page_path, source_canonical: properties.source_canonical };
}

const privatePaths = [
  ["/account/synthetic@example.test", "/account/:private"],
  ["/account/synthetic%40example.test", "/account/:private"],
  ["/account/synthetic%2540example.test", "/account/:private"],
  ["/account/synthetic%252540example.test", "/account/:private"],
  ["/account/synthetic%40example.test%", "/account/:private"],
];
for (const [path, safePath] of privatePaths) {
  const expected = { page_path: safePath, source_canonical: "https://www.gowayfind.com" + safePath };
  const immediate = browser(path);
  const immediateEvents = [];
  const client = { capture: (_event, props) => immediateEvents.push(capturedPaths(A.sanitizeAnalyticsProperties(props))) };
  immediate.posthog = client;
  eq(A.captureOrQueue(immediate, "directions", A.activationContext(immediate)), "captured", "send a measured event through the ready capture path");
  eq(immediateEvents, [expected], "ready capture redacts personal paths and strips query and fragment");

  const pending = browser(path);
  eq(A.captureOrQueue(pending, "directions", A.activationContext(pending)), "queued", "hold a measured event before PostHog is ready");
  eq(capturedPaths(pending[A.PRE_READY_QUEUE_KEY][0][1]), expected, "the queue itself never holds the personal path");
  pending.location.href = "https://www.gowayfind.com/guides/field-guide";
  immediateEvents.length = 0;
  eq(A.drainPreReadyQueue(pending, client), 1, "drain the pending event after navigation");
  eq(immediateEvents, [expected], "drain preserves the redacted occurrence path");
}
eq(A.sanitizeAnalyticsProperties({ page_path: "/x/synthetic%2540example.test?q=sensitive", source_canonical: "https://www.gowayfind.com/x/synthetic@example.test#sensitive", $pathname: "/x/synthetic@example.test" }), {
  page_path: "/x/:private", source_canonical: "https://www.gowayfind.com/x/:private", $pathname: "/x/:private",
}, "the PostHog sanitizer protects all path fields even when a direct caller skips measurement context");
for (const [path, safePath] of [
  ["/reserve/manage/short-secret/details", "/reserve/manage/:private"],
  ["/api/reserve/%6danage/short-secret", "/api/reserve/manage/:private"],
  ["/group-plans/short-secret/invitee", "/group-plans/:private"],
  ["/group-plans/new", "/group-plans/new"],
  ["/trips/short-secret", "/trips/:private"],
  ["/api/trips/live/short-secret", "/api/trips/live/:private"],
  ["/s/short-secret", "/s/:private"],
  ["/auth/confirm", "/auth/:private"],
  ["/l/published-list", "/l/published-list"],
  ["/p/ChIJd_yTxUh054gR9cGD0gI_yHw", "/p/ChIJd_yTxUh054gR9cGD0gI_yHw"],
]) {
  eq(A.safePagePath(path), safePath, "redact known private route tails and preserve public route identities");
}

// Native lifetime: a start before a reporting cutoff can exit afterwards. The
// event identity and incremental/cumulative meanings must not change.
const native = browser();
const listeners = {}; let clock = 0; const timing = [];
const doc = { visibilityState: "visible", hasFocus: () => true, referrer: "", documentElement: { scrollHeight: 2000 },
  querySelector: () => null, addEventListener(name, fn) { listeners[name] = fn; }, removeEventListener() {} };
const tracker = A.createPageVisitTracker({ win: native, doc, now: () => clock, capture: (event, props) => timing.push({ event, props, at: clock }) });
const start = timing.find((row) => row.event === "page_visit");
const activation = A.activationContext(native, "same-click-id");
eq(activation.visit_id, start.props.visit_id, "business activation joins the real native start");
eq(activation.source_canonical, "https://www.gowayfind.com/guides/field-guide", "canonical strips query and fragment");
eq(A.measurementContext(native, { source_canonical: "https://evil.example/?private=secret", page_path: "/guides/field-guide?token=secret" }).source_canonical, activation.source_canonical, "caller cannot smuggle raw URLs through canonical context");
clock = 12000; doc.visibilityState = "hidden"; listeners.visibilitychange();
eq(timing.filter((row) => row.event === "page_exit").length, 0, "hidden does not terminate the visit");
clock = 20000; doc.visibilityState = "visible"; listeners.visibilitychange();
clock = 23000; tracker.stop();
const exit = timing.find((row) => row.event === "page_exit");
eq(exit.props.active_ms, 15000, "cumulative exit includes visible time on both sides of the cutoff");
eq(timing.filter((row) => row.event === "page_active_time").reduce((sum, row) => sum + row.props.active_ms, 0), 15000, "incremental flushes do not double-count cumulative exit");
eq(exit.props.visit_id, start.props.visit_id, "late exit keeps the cohort visit identity");
eq(exit.props.measurement_version, 2, "native activity carries v2 contract");
eq(A.activationContext(native).visit_id, null, "a finished tracker cannot supply stale visit identity");
native.location.href = "https://www.gowayfind.com/next";
eq(A.measurementEventProperties(native, "content_save_result", activation).source_canonical, activation.source_canonical, "late persistence response keeps original canonical");
eq(A.measurementEventProperties(native, "content_save_result", activation).visit_id, activation.visit_id, "late persistence response keeps original visit");

// Run the actual shared hook with deterministic React boundary and service
// substitutes. The mutation/persistence code is not reimplemented in the test.
let fixtureNumber = 0;
async function saveFixture({ signedIn = true, save = async () => true, remove = async () => true, storage = new Storage(), authError = null } = {}) {
  const win = browser(); win.localStorage = storage;
  win[A.MEASUREMENT_VISIT_KEY] = { visit_id: "actual-native-visit", page_path: "/guides/field-guide" };
  globalThis.window = win; globalThis.localStorage = storage;
  const events = [];
  globalThis.__WF_V2_TEST = {
    track: (event, props) => events.push({ event, props }),
    supabase: { auth: { getUser: async () => ({ data: { user: signedIn ? { id: "fixture-user" } : null }, error: authError }) } },
    saved: { saveItem: save, removeSavedItem: remove },
  };
  const stub = "data:text/javascript;base64," + Buffer.from(`export const useMemo=f=>f(); export const useSyncExternalStore=(_sub,get)=>get(); export const openShareFlow=()=>null; export const groupSubjectId=()=>null; export const track=(...args)=>globalThis.__WF_V2_TEST.track(...args);`).toString("base64");
  let source = read("lib/contentCardActions.js");
  for (const name of ["react", "./shareFlow.js", "./shareContext.js", "./track"]) source = source.replace(`from "${name}"`, `from "${stub}"`);
  source = source.replace('from "./browserAnalytics.js"', `from "${new URL("../lib/browserAnalytics.js", import.meta.url)}"`)
    .replace('import("./supabase")', 'Promise.resolve({supabase:globalThis.__WF_V2_TEST.supabase})')
    .replace('import("./savedItems")', 'Promise.resolve(globalThis.__WF_V2_TEST.saved)');
  const module = await import("data:text/javascript;base64," + Buffer.from(source + `\n// fixture ${++fixtureNumber}`).toString("base64"));
  const item = { id: "guide:field-guide", type: "guide", title: "Fixture guide", url: "https://www.gowayfind.com/guides/field-guide" };
  return { win, events, actions: () => module.useContentCardActions(item) };
}

let releaseSave; const order = [];
const saves = await saveFixture({ save: () => { order.push("save-start"); return new Promise((resolve) => { releaseSave = resolve; }); }, remove: async () => { order.push("unsave"); return true; } });
const first = saves.actions().toggleSave();
eq(saves.events[0].event, "content_save", "legacy save request fires exactly once at activation");
eq(saves.events[0].props.persisted, false, "request never claims persistence before acknowledgment");
eq(saves.events[0].props.persistence_status, "pending", "pending is explicit, not failure");
eq(JSON.parse(saves.win.localStorage.getItem("wf_content_card_actions_v1")).saved["guide:guide:field-guide"], true, "article shares exact existing guide-card namespace");
const second = saves.actions().toggleSave();
eq(saves.events[1].props.save_state, "unsaved", "rapid second toggle uses current shared state");
await new Promise((resolve) => setImmediate(resolve));
eq(order, ["save-start"], "unsave is serialized behind pending save");
saves.win.location.href = "https://www.gowayfind.com/elsewhere";
releaseSave(true); await Promise.all([first, second]);
eq(order, ["save-start", "unsave"], "backend writes finish in user activation order");
const outcomes = saves.events.filter((row) => row.event === "content_save_result");
eq(outcomes.map((row) => row.props.save_state), ["saved", "unsaved"], "save and unsave acknowledgments are distinct");
eq(outcomes.map((row) => row.props.persisted), [true, true], "literal server true confirms both operations");
eq(outcomes[0].props.persistence_scope, "server", "server persistence is explicit");
eq(outcomes[0].props.activation_id, saves.events[0].props.activation_id, "request and result share activation identity");
eq(outcomes[0].props.source_canonical, saves.events[0].props.source_canonical, "navigation cannot move a save result to another source");
eq(saves.events.filter((row) => row.event === "content_save").length, 2, "results do not inflate original v1 tap count");

const failed = await saveFixture({ save: async () => false });
const failedResult = await failed.actions().toggleSave();
eq(failedResult.persisted, false, "false-returning backend helper is not counted as persisted");
eq(failedResult.local_persisted, true, "local success cannot hide server failure");
eq(failedResult.server_persisted, false, "server failure is explicit");
const anonymous = await saveFixture({ signedIn: false });
eq((await anonymous.actions().toggleSave()).persistence_scope, "local", "signed-out persistence is scoped to this browser");
const missingSession = await saveFixture({ signedIn: false, authError: { name: "AuthSessionMissingError" } });
eq((await missingSession.actions().toggleSave()).persisted, true, "known missing auth session still confirms an acknowledged local save");
const thrown = await saveFixture({ save: async () => { throw Error("network"); } });
eq((await thrown.actions().toggleSave()).persisted, false, "thrown backend failure never becomes persistence success");
const blocked = await saveFixture({ signedIn: false, storage: { getItem() { throw Error("denied"); }, setItem() { throw Error("denied"); } } });
eq((await blocked.actions().toggleSave()).persisted, false, "blocked localStorage never produces persisted success");
const silent = await saveFixture({ signedIn: false, storage: { getItem() { return null; }, setItem() {} } });
eq((await silent.actions().toggleSave()).persisted, false, "silent local write failure is caught by readback");
const unknownAuth = await saveFixture({ signedIn: false, authError: { name: "NetworkError" } });
eq((await unknownAuth.actions().toggleSave()).persisted, false, "unverified auth cannot claim a completed persistence operation");

// Execute the actual CTA callback body. This pins shared identity + repeat
// behavior while leaving the component's layout to the existing renderer suite.
const daySource = read("app/components/GuideDayAction.js");
const bodyStart = daySource.indexOf("onClick={(event) => {") + "onClick={(event) => {".length;
const bodyEnd = daySource.indexOf("\n    }}", bodyStart);
ok(bodyStart > 20 && bodyEnd > bodyStart, "locate the real GuideDayAction handler");
function runCta(action) {
  const win = browser(); win[A.MEASUREMENT_VISIT_KEY] = { visit_id: "cta-native-visit", page_path: "/guides/field-guide" };
  const calls = [], attrs = new Map([["data-wf-click-ts", "10000"], ["data-wf-click-id", "00000000-0000-4000-8000-000000000042"]]);
  const anchor = { getAttribute: (key) => attrs.get(key), setAttribute: (key, value) => attrs.set(key, value), removeAttribute: (key) => attrs.delete(key) };
  const monetized = vm.runInNewContext(daySource.match(/const monetized = ([^;\n]+);/)[1], { action });
  const context = { window: win, Date: { now: () => 10000 }, action, monetized, earningGo: monetized, href: action.href,
    lastActivation: { current: null }, sanitizeClientClickId: (value) => value, mintClickId: () => "new-activation",
    withClickId: (href, id) => href + "&click_id=" + id, activationContext: A.activationContext,
    slug: "field-guide", region: "test", placement: "hero", track: (event, props) => calls.push({ event, props }),
    commerceProps: (placement, id) => ({ click_id: id, placement, cta_kind: action.kind, monetized }),
    emitCommerce: (event, props) => calls.push({ event, props }),
  };
  const handler = vm.runInNewContext(`(event) => {${daySource.slice(bodyStart, bodyEnd)}\n}`, context);
  handler({ currentTarget: anchor }); handler({ currentTarget: anchor });
  return { calls, attrs };
}
const earning = runCta({ kind: "deal", monetized: true, href: "/api/commerce/go?offer=fixture" });
eq(earning.calls.map((row) => row.event), ["guide_cta_clicked", "commerce_cta_clicked"], "repeat tap emits only one event in each intentionally overlapping series");
eq(earning.calls[0].props.activation_id, earning.calls[1].props.click_id, "product, commerce and redirect use same captured click id");
eq(earning.calls[1].props.activation_id, earning.calls[0].props.activation_id, "both series have identical activation_id");
ok(earning.attrs.get("href").includes(earning.calls[0].props.activation_id), "redirect contains exact shared activation id");
const official = runCta({ kind: "official", monetized: true, href: "https://operator.example/visit" });
eq(official.calls.map((row) => row.event), ["guide_cta_clicked"], "official action stays outside commerce even if metadata is inconsistent");
eq(official.calls[0].props.monetized, false, "official planning CTA is explicitly nonmonetized");

globalThis.window = browser(); const emitted = [];
window.posthog = { capture: (event, props) => emitted.push({ event, props }) };
window[A.MEASUREMENT_VISIT_KEY] = { visit_id: "commerce-native-visit", page_path: "/guides/field-guide" };
emitCommerce("commerce_cta_clicked", { surface: "guide", provider: "viator", offer_id: "fixture", click_id: "shared-id", cta_kind: "deal", monetized: true });
eq(emitted[0].props.activation_id, "shared-id", "real commerce emitter uses existing click id");
eq(emitted[0].props.visit_id, "commerce-native-visit", "real commerce emitter retains real native visit");
eq(emitCommerce("commerce_cta_clicked", { cta_kind: "official", monetized: false }), false, "commerce emitter rejects official planning traffic");

const search = articleLinkMeasurement("https://www.google.com/maps/search/?api=1&query=private-destination", "Find starting point");
eq(search.event, "map_open", "Maps search is not fabricated as a directions request");
eq(articleLinkMeasurement("https://www.google.com/maps/dir/?api=1&destination=x").event, "directions", "route URL is explicit directions");
eq(articleLinkMeasurement("https://flstrawberryfestival.com/information/directions/", "Directions and official parking").map_action, "information", "official directions resource is separately typed");
eq(articleLinkMeasurement("https://renningers.net/mt-dora/contact/", "Operator market directory and directions").map_action, "information", "reviewed direction-information contact page is covered without calling it navigation");
eq(articleLinkMeasurement("https://operator.example/tickets", "Tickets"), null, "ordinary official link is not misclassified as a map");
const pilotSlugs = ["angell-phelps-chocolate-daytona-beach", "la-segunda-bakery-ybor-seminole-heights", "black-point-wildlife-drive-merritt-island", "ding-darling-wildlife-drive-sanibel", "john-gorrie-museum-apalachicola", "gainesville-hawthorne-state-trail-boulware-springs", "renningers-mount-dora-antique-flea-market", "kermits-key-lime-pie-key-west", "st-augustine-lighthouse-with-kids"];
for (const slug of [...pilotSlugs, STRAWBERRY_FESTIVAL_ARTICLE.slug]) {
  const page_path = "/guides/" + slug;
  eq(capturedPaths(A.activationContext(browser(page_path))), { page_path, source_canonical: "https://www.gowayfind.com" + page_path }, "keep each public guide canonical, without its query and fragment");
}
const pilotLinks = [...pilotSlugs.map((slug) => FIELD_ARTICLES[slug]), STRAWBERRY_FESTIVAL_ARTICLE].flatMap((article) => [["Find the starting point on a map", article.directions], ...article.related, ...article.sources]).filter(([label, href]) => /maps|directions/i.test(label + " " + href));
ok(pilotLinks.length >= 13 && pilotLinks.every(([label, href]) => articleLinkMeasurement(href, label)), "all current ten pilot map/direction-labelled anchors reach an explicit measured intent");
const linkSource = read("app/components/MeasuredArticleLink.js");
const linkStart = linkSource.indexOf("onClick={() => {") + "onClick={() => {".length;
const linkEnd = linkSource.indexOf("\n  }}", linkStart);
const inlineEvents = [];
const inline = vm.runInNewContext(`() => {${linkSource.slice(linkStart, linkEnd)}\n}`, { window, measurement: search, activationContext: A.activationContext, track: (event, props) => inlineEvents.push({ event, props }) });
inline();
eq(inlineEvents.map((row) => row.event), ["map_open"], "inline handler emits exactly its one explicit series");
eq(inlineEvents[0].props.placement, "article_inline", "inline placement remains distinct from guide CTA");
ok(!JSON.stringify(inlineEvents).includes("private-destination"), "map destination query is not copied into analytics");
ok(read("app/components/FieldGuideArticle.js").includes('<SaveContentButton id={`guide:${slug}`} type="guide"'), "field guide mounts shared save control");
ok(read("app/florida-events/[slug]/SaveEventButton.js").includes('<SaveContentButton id={id} type="event"'), "event wrapper retains original content identity");
ok(read("scripts/guards.txt").split(/\r?\n/).includes("node scripts/test-measurement-v2.mjs"), "regression test is registered in prebuild guards");

const root = fileURLToPath(new URL("../", import.meta.url));
const { track } = await loadComponent(root + "lib/track.js", root);
const action = { placement: "article_inline", click_id: "fixture-click" };
for (const ready of [true, false]) {
  const win = browser();
  globalThis.window = win;
  const hooks = [];
  const captures = [];
  win.__WF_REENGAGE_HOOK = (name, props) => hooks.push([name, props]);
  const ph = { capture: (name, props) => captures.push([name, props]) };
  if (ready) win.posthog = ph;
  track("map_open", action);
  if (!ready) A.drainPreReadyQueue(win, ph);
  const clicks = captures.filter(([name]) => name === "map_open");
  eq(clicks.length, 1, "a map click is delivered once whether the SDK is ready or queued");
  eq(clicks[0][1].activation_id, action.click_id, "PostHog receives the activation belonging to this map click");
  eq(clicks[0][1].page_path, "/guides/field-guide", "PostHog receives the original guide path");
  const localClick = hooks.find(([name]) => name === "map_open");
  eq(localClick[1].placement, action.placement, "the local hook receives the original action");
  ok(!("page_path" in localClick[1]) && !("activation_id" in localClick[1]), "measurement fields remain private to the analytics capture");
}
const startupCases = await verifyGuideActionStartup();
delete globalThis.window; delete globalThis.document; delete globalThis.localStorage; delete globalThis.__WF_V2_TEST;
console.log(`test-measurement-v2: OK — ${checks} assertions and ${startupCases} guide startup cases; real save persistence, native timing/correlation, audience exclusions, CTA repeat identity and inline link semantics`);
