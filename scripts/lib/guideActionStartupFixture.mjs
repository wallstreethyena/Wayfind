// Mount the production provider, save button and links. Auth, idle boot and
// the PostHog boundary are controlled locally. Nothing can leave the fixture.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mock } from "node:test";
import { PassThrough } from "node:stream";
import { text } from "node:stream/consumers";
import { fileURLToPath } from "node:url";
import React from "react";
import { flushSync } from "react-dom";
import { hydrateRoot } from "react-dom/client";
import { renderToPipeableStream, renderToString } from "react-dom/server";
import { MEASUREMENT_VISIT_KEY } from "../../lib/browserAnalytics.js";
import { JSDOM } from "jsdom";
import { loadComponent } from "./jsxLoad.mjs";

const rootDir = fileURLToPath(new URL("../../", import.meta.url));
const path = "/guides/field-guide";
const key = "phc_GuideFixtureOnly";
const links = { map_open: "https://www.google.com/maps/search/?query=fixture", directions: "https://www.google.com/maps/dir/?destination=fixture" };
const asModule = code => '"data:text/javascript;base64,' + Buffer.from(code).toString("base64") + '"';
const sdkModule = asModule('export default new Proxy({}, {get: (_, name) => window.fixtureSdk[name]});');
const provider = rootDir + "app/components/PostHogProvider.js";
const source = readFileSync(provider, "utf8").replaceAll('"posthog-js"', sdkModule)
  .replace('"next/navigation"', asModule('export const usePathname = () => window.location.pathname;'));
const linkFile = rootDir + "app/components/MeasuredArticleLink.js";
const overrides = new Map([
  [linkFile, readFileSync(linkFile, "utf8").replaceAll('"posthog-js"', sdkModule)],
  [provider, source + '\nexport { default as Save } from "./SaveContentButton.js";\nexport { fieldArticleSections } from "./FloridaFieldArticle.js";'],
  [rootDir + "lib/supabase.js", 'export const supabase = {auth: {getSession: () => window.fixtureSession(), getUser: () => window.fixtureUser(), onAuthStateChange: () => ({data: {subscription: {unsubscribe(){}}}})}};'],
  [rootDir + "lib/savedItems.js", 'export function saveItem(){throw Error("Unexpected server write")} export const removeSavedItem = saveItem;'],
]);

const settle = () => new Promise(resolve => setImmediate(resolve));

async function waitFor(promise, label) {
  let timer;
  try {
    await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error(label + " did not complete")), 5000);
    })]);
  } finally { clearTimeout(timer); }
}

// Exercise both the HTML that can stream while the leaf is loading and the
// resolved HTML React hydrates. The user can follow the link in either state.
async function verifyServerLinks(plan) {
  const assertAnchor = html => {
    const anchors = JSDOM.fragment(html).querySelectorAll("a");
    assert.deepEqual(Array.from(anchors, a => [a.href, a.textContent]), [
      [links.map_open, "Find the starting point on a map"], [links.directions, "Directions"],
    ]);
  };
  assertAnchor(renderToString(plan));
  const output = new PassThrough();
  const html = text(output);
  const server = renderToPipeableStream(plan, {
    onAllReady() { server.pipe(output); },
    onError(error) { output.destroy(error); },
  });
  assertAnchor(await html);
}

function RouteCommit({ pathname, onCommit }) {
  React.useEffect(() => { if (pathname !== path) onCommit(); }, [pathname, onCommit]);
  return null;
}

export async function verifyGuideActionStartup() {
  const { default: Provider, Save, fieldArticleSections } = await loadComponent(provider, rootDir, { sourceOverrides: overrides });
  const sections = fieldArticleSections({
    directions: links.map_open, related: [["Directions", links.directions]],
    facts: [], sections: [], sources: [],
  });
  const plan = sections.find(section => section.id === "visit-links").body;
  await verifyServerLinks(plan);
  const scenarios = ["early save", "marked early save", "auth error save", "ready save", "early map_open", "ready map_open", "early directions", "ready directions", "unresolved departure", "opted out departure", "GPC departure", "DNT departure", "site opt-out departure", "revoked departure", "revoked result", "opted-in after tap", "suppressed save", "public SPA", "private SPA", "BFCache restore"];
  const errors = [];
  const previousKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  process.env.NEXT_PUBLIC_POSTHOG_KEY = key;
  const originalFetch = globalThis.fetch;
  const originalEvent = globalThis.Event, originalCustomEvent = globalThis.CustomEvent;
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  globalThis.fetch = () => { throw Error("Network unavailable in guide fixture"); };
  try {
    for (const scenario of scenarios) {
      const dom = new JSDOM('<main></main>', { url: "https://www.gowayfind.com" + path, pretendToBeVisual: true });
      const win = dom.window;
      globalThis.window = win;
      globalThis.document = win.document;
      globalThis.Event = win.Event; globalThis.CustomEvent = win.CustomEvent;
      Object.defineProperty(globalThis, "navigator", { value: win.navigator, configurable: true });
      globalThis.localStorage = win.localStorage;
      const events = [], beacons = [], sdkBatch = [];
      let runIdle, originalRequest, sdkSession = 0, sdkReady = false, optedOut = false;
      const earlySave = scenario.endsWith("save") && scenario !== "ready save";
      const flushBatch = () => events.push(...sdkBatch.splice(0));
      win.Blob = Blob;
      const sessionRequested = Promise.withResolvers(), session = Promise.withResolvers();
      const userRequested = Promise.withResolvers(), verifiedUser = Promise.withResolvers();
      const saveResult = Promise.withResolvers();
      win.fixtureSession = () => { sessionRequested.resolve(); return session.promise; };
      win.fixtureUser = () => { userRequested.resolve(); return verifiedUser.promise; };
      if (!["revoked result", "opted-in after tap"].includes(scenario) && !scenario.endsWith("SPA")) verifiedUser.resolve({data: {user: null}});
      win.__WF_REENGAGE_HOOK = (name, props) => {
        if (name === "content_save") originalRequest = props;
        if (name === "content_save_result") saveResult.resolve();
      };
      win.requestIdleCallback = callback => { runIdle = callback; return 1; };
      win.cancelIdleCallback = () => {};
      win.navigator.sendBeacon = (_url, body) => { beacons.push(body); return true; };
      win.fixtureSdk = {
        init() {
          sdkReady = true; sdkSession++;
          win.addEventListener("pagehide", flushBatch);
        },
        register() {}, register_for_session() {}, opt_out_capturing() { optedOut = true; },
        has_opted_out_capturing: () => optedOut,
        capture(name, properties, options) {
          if (!sdkReady || optedOut) return;
          const outgoing = options?.send_instantly || options?.transport === "sendBeacon" ? events : sdkBatch;
          outgoing.push({ name, sdkSession, p: properties || {}, time: Number(options?.timestamp || Date.now()) });
        },
      };
      let root;
      const h = React.createElement;
      const id = "guide:" + scenario;
      const auth = async (user = null) => { session.resolve({data: {session: user ? {user} : null}, error: scenario === "auth error save" ? {name: "NetworkError"} : null}); await settle(); };
      const idle = async () => { if (runIdle) await runIdle(); await settle(); };
      const click = name => {
        if (name === "save") { win.document.querySelector("button").click(); return; }
        const anchor = win.document.querySelector(`[href="${links[name]}"]`);
        let navigationAllowed = false;
        if (scenario === "early directions") {
          anchor.focus();
          anchor.dispatchEvent(new win.Event("pointerdown", { bubbles: true }));
        }
        win.document.addEventListener("click", event => {
          navigationAllowed = !event.defaultPrevented;
          event.preventDefault(); // stop only jsdom's default navigation
        }, { once: true });
        anchor.click();
        assert.ok(navigationAllowed, "the native link remains navigable");
      };
      const leave = () => win.dispatchEvent(new win.Event("pagehide"));
      const rows = name => events.filter(row => row.name === name);
      try {
        mock.timers.enable({ apis: ["Date"], now: Date.UTC(2026, 0, 1) });
        if (scenario === "marked early save") win.sessionStorage.setItem("wf_test_v1", "measurement-qa");
        if (scenario === "GPC departure") Object.defineProperty(win.navigator, "globalPrivacyControl", { value: true });
        if (scenario === "DNT departure") Object.defineProperty(win.navigator, "doNotTrack", { value: "1" });
        if (scenario === "site opt-out departure") win.localStorage.setItem("wf_optout", "1");
        if (scenario === "opted out departure") {
          optedOut = true;
          win.localStorage.setItem("__ph_opt_in_out_" + key, "0");
        }
        const navigated = Promise.withResolvers();
        const article = () => h(Provider, null, h(RouteCommit, {pathname: win.location.pathname, onCommit: navigated.resolve}), h(Save, { id, type: "guide", title: "Fixture", url: path }),
          scenario === "early save" ? null : plan);
        const main = win.document.querySelector("main");
        main.innerHTML = renderToString(article().props.children);
        const beforeHydration = main.querySelector("a");
        flushSync(() => {
          root = hydrateRoot(main, article(), {onRecoverableError: error => errors.push(scenario + ": " + error.message)});
        });
        await waitFor(sessionRequested.promise, "guide session lookup");
        assert.equal(main.querySelector("a"), beforeHydration, "hydration preserves the server-rendered link");
        if (scenario.endsWith("SPA")) {
          click("save");
          await waitFor(userRequested.promise, "pending save verification");
          const sourceId = win[MEASUREMENT_VISIT_KEY]?.visit_id;
          assert.ok(sourceId && originalRequest?.activation_id);
          const isPrivate = scenario === "private SPA";
          const nextPath = isPrivate ? "/group-plans/fixture" : "/guides/second-fixture";
          win.history.pushState(null, "", nextPath);
          // Next schedules soft navigation as a transition so any still-hydrating
          // Suspense boundaries can finish before the route updates.
          React.startTransition(() => root.render(article()));
          await waitFor(navigated.promise, "SPA route commit");
          await auth();
          await idle();
          verifiedUser.resolve({data: {user: null}});
          await settle();
          flushBatch();
          if (isPrivate) {
            assert.equal(events.length, 0, "entering a private route closes the pending analytics path");
            continue;
          }
          const source = events.filter(row => row.p.visit_id === sourceId);
          const actions = source.filter(row => ["content_save", "content_save_result"].includes(row.name));
          assert.deepEqual(actions.map(row => row.name), ["content_save", "content_save_result"]);
          const sourceVisits = source.filter(row => row.name === "page_visit");
          assert.equal(sourceVisits.length, 1);
          for (const row of [...sourceVisits, ...actions]) {
            assert.equal(row.p.audience_class, "unknown", "a departed source keeps its original unverified audience");
            assert.equal(row.p.source_canonical, "https://www.gowayfind.com" + path);
            assert.equal(row.sdkSession, 1);
          }
          assert.ok(actions.every(row => row.p.activation_id === originalRequest.activation_id));
          assert.deepEqual([actions[1].p.persisted, actions[1].p.persistence_scope], [true, "local"]);
          assert.equal(rows("page_visit").filter(row => row.p.page_path === nextPath && row.p.visit_id !== sourceId).length, 1);
          assert.equal(rows("content_save").length + rows("content_save_result").length, 2);
          continue;
        }
        if (scenario === "BFCache restore") {
          click("map_open");
          const oldVisit = win[MEASUREMENT_VISIT_KEY]?.visit_id;
          assert.ok(oldVisit);
          win.dispatchEvent(new win.PageTransitionEvent("pagehide", { persisted: true }));
          win.dispatchEvent(new win.PageTransitionEvent("pageshow", { persisted: true }));
          await auth();
          await idle();
          flushBatch();
          assert.equal(rows("map_open").length, 0, "restoring a document never authorizes its earlier departure");
          assert.ok(events.every(row => row.p.visit_id !== oldVisit), "the old unverified visit stays withheld");
          click("map_open");
          leave(); flushBatch();
          assert.equal(rows("map_open").length, 1);
          const [fresh] = rows("map_open");
          assert.ok(fresh.p.visit_id && fresh.p.visit_id !== oldVisit);
          assert.equal(rows("page_visit").filter(row => row.p.visit_id === fresh.p.visit_id).length, 1);
          continue;
        }
        if (earlySave) {
          mock.timers.tick(10);
          click("save"); await waitFor(saveResult.promise, "local save result");
          assert.equal(events.length + sdkBatch.length + beacons.length, 0, "unresolved identity sends nothing");
          mock.timers.tick(1000);
          await auth(scenario === "suppressed save" ? {user_metadata: {user_name: "gabrielpereira"}} : null);
        } else if (scenario !== "unresolved departure") await auth();
        if (scenario.startsWith("ready")) await idle();
        if (scenario === "revoked result" || scenario === "opted-in after tap") {
          await idle();
          const initiallyDenied = scenario === "opted-in after tap";
          if (initiallyDenied) win.localStorage.setItem("wf_optout", "1");
          click("save");
          await waitFor(userRequested.promise, "save auth lookup");
          if (initiallyDenied) win.localStorage.removeItem("wf_optout");
          else win.localStorage.setItem("wf_optout", "1");
          verifiedUser.resolve({data: {user: null}});
          await settle();
          flushBatch();
          assert.equal(rows("content_save").length, initiallyDenied ? 0 : 1, "the tap-time decision controls the request");
          assert.equal(rows("content_save_result").length, 0, "confirmation rechecks the latest preference");
        } else if (scenario.endsWith("save")) {
          if (scenario === "ready save") { mock.timers.tick(10); click("save"); await waitFor(saveResult.promise, "ready save result"); }
          await idle();
          flushBatch();
          if (scenario === "suppressed save") {
            assert.deepEqual(events, [], "owner classification discards staged actions and native visits");
            continue;
          }
          if (scenario === "auth error save") {
            const measured = events.filter(row => ["page_visit", "content_save", "content_save_result"].includes(row.name));
            assert.ok(measured.every(row => row.p.audience_class === "unknown"), "unverified visitors never enter external reporting");
            if (!rows("content_save").length) {
              assert.equal(rows("content_save_result").length, 0, "withheld saves cannot produce orphan confirmations");
              continue;
            }
          }
          const [visit] = rows("page_visit"), [request] = rows("content_save"), [result] = rows("content_save_result");
          assert.deepEqual([rows("page_visit").length, rows("content_save").length, rows("content_save_result").length], [1, 1, 1]);
          assert.ok(visit.p.visit_id && request.p.activation_id);
          assert.deepEqual([request.p.visit_id, result.p.visit_id], [visit.p.visit_id, visit.p.visit_id], "save and its result join the native start");
          assert.ok(visit.time <= request.time && request.time <= result.time, "occurrence order survives deferred auth and SDK boot");
          assert.equal(request.p.activation_id, result.p.activation_id);
          const audience = scenario === "marked early save" ? "internal" : scenario === "auth error save" ? "unknown" : "external";
          assert.equal(visit.p.audience_class, audience, "native visit reflects verified classification at admission");
          assert.equal(request.p.audience_class, result.p.audience_class);
          assert.equal(request.p.audience_class, audience, "the active visit and its save share the verified classification");
          assert.deepEqual([result.p.save_state, result.p.persisted, result.p.persistence_scope], ["saved", true, "local"]);
        } else {
          const name = scenario.endsWith("directions") ? "directions" : "map_open";
          if (scenario === "revoked departure") win.localStorage.setItem("wf_optout", "1");
          click(name);
          leave(); // Same task, before the next idle callback or microtask.
          const denied = scenario.endsWith("departure");
          if (!denied) {
            assert.equal(rows(name).length, 1, "same-tab departure receives the activation before idle");
            const [visit] = rows("page_visit"), [action] = rows(name);
            assert.ok(visit?.p.visit_id && visit.p.visit_id === action.p.visit_id);
            assert.ok(action.p.activation_id && action.p.monetized === false);
            assert.equal(action.p.source_canonical, "https://www.gowayfind.com" + path);
          } else {
            assert.equal(rows(name).length, 0, "unresolved or opted-out visitors send no action");
          }
          if (!denied) {
            await idle();
            flushBatch();
            assert.equal(rows(name).length, 1, "idle boot cannot duplicate a departed activation");
            assert.equal(rows("page_visit").length, 1, "exactly one native start for each admitted visit");
          }
          assert.equal(rows("commerce_cta_clicked").length, 0);
          for (const body of beacons) {
            const raw = JSON.parse(await body.text());
            assert.equal(raw.event, "$pageview", "guide actions must use the consent-aware SDK");
          }
        }
      } catch (error) { errors.push(`${scenario}: ${error.message}`); }
      finally { if (root) flushSync(() => root.unmount()); win.close(); mock.timers.reset(); }
    }
    assert.deepEqual(errors, [], "guide startup measurement cases");
    return scenarios.length;
  } finally {
    if (previousKey === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
    else process.env.NEXT_PUBLIC_POSTHOG_KEY = previousKey;
    globalThis.fetch = originalFetch;
    globalThis.Event = originalEvent; globalThis.CustomEvent = originalCustomEvent;
    if (originalNavigator) Object.defineProperty(globalThis, "navigator", originalNavigator);
    else delete globalThis.navigator;
  }
}
