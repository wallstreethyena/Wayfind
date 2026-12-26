#!/usr/bin/env node
// scripts/test-chunk-recovery.mjs — a failed JavaScript chunk must never leave a
// blank page, and the recovery must never loop.
//
// 2026-09-30: production served Next's bare "Application error" white page when
// one /_next/static chunk answered 502 (see lib/chunkRecovery.js). CALL-based:
// the ACTUAL inline-script string the layout renders is executed in a sandbox
// with fake DOM events, sessionStorage and a controllable clock; the real
// RecoveryScreen / app/error.js / app/global-error.js are rendered through
// scripts/lib/jsxLoad.mjs. Structural checks are limited to what cannot run
// here (the useEffect body, the root layout's placement, the import-free rule
// that keeps the boundaries off the "/" bundle budget) and are comment-stripped.
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { captureOrQueue } from "../lib/browserAnalytics.js";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { CHUNK_MESSAGE_RX_SOURCES, RELOAD_STAMP_KEY, RELOAD_WINDOW_MS, chunkRecoveryScript, isChunkLoadError } from "../lib/chunkRecovery.js";

const REPO = fileURLToPath(new URL("..", import.meta.url));
let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };
const stripComments = (src) => src.replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

// ── 1. what counts as a chunk failure (the plain-JS oracle) ────────────────
const chunkErr = (message, name = "Error") => Object.assign(new Error(message), { name });
const POSITIVES = [
  chunkErr("Loading chunk 4968 failed.\n(error: https://www.gowayfind.com/_next/static/chunks/4968-2dcc614085e487b1.js)", "ChunkLoadError"), // the production message
  chunkErr("Loading chunk app-pages-internals failed."),
  chunkErr("Loading CSS chunk 311 failed. (/_next/static/css/abc.css)"),
  chunkErr("Failed to fetch dynamically imported module: https://x/_next/static/chunks/a.js", "TypeError"),
  chunkErr("error loading dynamically imported module", "TypeError"),
  chunkErr("Importing a module script failed.", "TypeError"),
  Object.assign(new Error("anything"), { name: "ChunkLoadError" }),
];
const NEGATIVES = [null, undefined, "", new TypeError("Cannot read properties of undefined (reading 'map')"), new Error("Failed to fetch"), new Error("Loading places failed"), { message: 42 }];
POSITIVES.forEach((e, i) => ok(isChunkLoadError(e), `1: chunk failure #${i} (${e.name}: ${e.message.slice(0, 40)}) must be recognised`));
NEGATIVES.forEach((e, i) => ok(!isChunkLoadError(e), `1: non-chunk error #${i} must NOT be treated as a chunk failure (a real bug would auto-reload)`));
ok(CHUNK_MESSAGE_RX_SOURCES.length === 5, `1: five engine message shapes are covered, got ${CHUNK_MESSAGE_RX_SOURCES.length}`);

// ── 2. the inline script, EXECUTED ─────────────────────────────────────────
function run({ getThrows = false, setThrows = false, now = 1_790_000_000_000 } = {}) {
  const store = new Map();
  const clock = { now };
  const listeners = {};
  const w = {
    reloads: 0,
    location: { origin: "https://www.gowayfind.com", reload() { w.reloads++; } },
    sessionStorage: {
      getItem(k) { if (getThrows) throw new Error("denied"); return store.has(k) ? store.get(k) : null; },
      removeItem(k) { store.delete(k); },
      setItem(k, v) { if (setThrows) throw new Error("quota"); store.set(k, String(v)); },
    },
    addEventListener(type, fn, capture) { (listeners[type] = listeners[type] || []).push({ fn, capture }); },
  };
  const FakeDate = { now: () => clock.now };
  const appended = [];
  const byId = new Map();
  const el = (tag) => ({ tagName: tag.toUpperCase(), style: {}, children: [], attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, appendChild(c) { this.children.push(c); }, set id(v) { this._id = v; byId.set(v, this); }, get id() { return this._id; } });
  const document = {
    body: { appendChild(c) { appended.push(c); } },
    createElement: el,
    getElementById: (id) => byId.get(id) || null,
    querySelector: (sel) => (sel === "[data-wf-recovery]" && w.__recoveryShown ? {} : null),
    addEventListener() {},
  };
  vm.runInContext(chunkRecoveryScript(), vm.createContext({ window: w, document, Date: FakeDate, URL, Number, String, RegExp, isFinite }));
  const fire = (type, ev) => { for (const l of listeners[type] || []) l.fn(ev); };
  w.__listeners = listeners;
  return { w, store, clock, listeners, fire, appended };
}
const SCRIPT = (src) => ({ target: { tagName: "SCRIPT", src } });
const OWN_CHUNK = "https://www.gowayfind.com/_next/static/chunks/4968-2dcc614085e487b1.js";
{
  const { w, listeners, fire, store, clock } = run();
  ok((listeners.error || []).length === 1 && listeners.error[0].capture === true,
    "2: listens for resource errors in the CAPTURE phase (a failed <script src> does not bubble to window)");
  ok((listeners.unhandledrejection || []).length === 1, "2: listens for unhandled rejections");
  ok(typeof w.__wfChunkRecover === "function", "2: exposes window.__wfChunkRecover for the React boundaries");
  fire("error", SCRIPT(OWN_CHUNK));
  ok(w.reloads === 1, `2: a failed /_next/static chunk reloads once (reloads=${w.reloads})`);
  ok(store.get(RELOAD_STAMP_KEY) === String(clock.now), "2: the stamp is written BEFORE the reload");
  clock.now += 2000;
  fire("error", SCRIPT(OWN_CHUNK));
  ok(w.reloads === 1, "2: a second failure 2s later does NOT reload (the loop guard)");
  clock.now += RELOAD_WINDOW_MS - 2000 - 1;
  ok(w.__wfChunkRecover(POSITIVES[0]) === true && w.reloads === 1, "2: still inside the window: recognised, but no reload");
  clock.now += 1;
  fire("error", SCRIPT(OWN_CHUNK));
  ok(w.reloads === 2, "2: a full window later a fresh failure may reload again");
}
{
  const { w, fire } = run();
  fire("error", SCRIPT("https://maps.googleapis.com/maps/api/js"));
  fire("error", SCRIPT("https://us-assets.i.posthog.com/static/array.js"));
  fire("error", { target: { tagName: "IMG", src: "https://www.gowayfind.com/_next/static/media/x.png" } });
  fire("error", { target: w, message: "Script error." });
  ok(w.reloads === 0, "2: third-party scripts, images and ordinary window errors never reload");
  fire("error", { target: { tagName: "LINK", href: "https://www.gowayfind.com/_next/static/css/app.css" } });
  ok(w.reloads === 1, "2: a failed first-party stylesheet reloads once");
}
{
  const { w, fire } = run();
  fire("unhandledrejection", { reason: new TypeError("Cannot read properties of null") });
  ok(w.reloads === 0, "2: an unrelated rejection does not reload");
  fire("unhandledrejection", { reason: Object.assign(new Error("x"), { name: "ChunkLoadError" }) });
  ok(w.reloads === 1, "2: an unhandled ChunkLoadError reloads once");
}
// A corrupt first-party JavaScript response can load successfully and then fail to parse.
{
  const { w, fire, appended } = run();
  const parseError = { target: w, error: new SyntaxError("Unexpected token '<'"), filename: OWN_CHUNK };
  for (const other of [
    { filename: OWN_CHUNK.replace("www.gowayfind.com", "outside.example") },
    { filename: "https://www.gowayfind.com/page?next=/_next/static/chunks/test.js" },
    { filename: OWN_CHUNK.replace(".js", ".css") },
    { filename: "" },
    { error: new TypeError("normal application failure") },
  ]) fire("error", { ...parseError, ...other });
  ok(w.reloads === 0 && !appended.length, "ordinary runtime and unrelated script failures leave the page alone");
  fire("error", parseError);
  ok(w.reloads === 1 && !appended.length, "corrupt first-party JavaScript reloads once");
  fire("error", parseError);
  ok(w.reloads === 1 && appended.length === 1, "persistent parse failure paints the existing recovery bar");
}
// The next successful analytics boot consumes only one sanitized report for an episode.
{
  const { w, store, fire, clock } = run();
  const incidentKey = "wf_chunk_incident_v1";
  const secretTail = "?secret=sensitive#private";
  fire("error", SCRIPT(OWN_CHUNK + secretTail));
  const pending = JSON.parse(store.get(incidentKey) || "null");
  ok(pending?.[0] === "reload" && pending[1] === new URL(OWN_CHUNK).pathname && pending[2] === clock.now,
    "a first-party failure persists its decision, bare asset path and timestamp");
  fire("error", SCRIPT(OWN_CHUNK + secretTail));
  const report = w.__wfTakeChunkIncident?.();
  ok(report?.action === "bar" && report.asset_path === new URL(OWN_CHUNK).pathname && report.failed_at === clock.now,
    "persistent failure updates the original episode to the visible bar");
  ok(!store.has(incidentKey) && !w.__wfTakeChunkIncident?.(), "reading the pending report consumes it exactly once");
  store.set(incidentKey, JSON.stringify(["reload", "https://outside.test/private?q=sensitive", clock.now]));
  ok(w.__wfTakeChunkIncident?.()?.asset_path === "", "untrusted storage cannot emit a third-party URL");
  store.set(incidentKey, "broken");
  ok(!w.__wfTakeChunkIncident?.() && !store.has(incidentKey), "invalid stored data is discarded");
  const privateTab = run();
  privateTab.w.location.pathname = "/group-plans/shared";
  privateTab.fire("error", SCRIPT(OWN_CHUNK));
  ok(privateTab.w.reloads === 1 && !privateTab.store.has(incidentKey), "a private group link still recovers without recording an incident");
  const muted = run();
  muted.w.__WF_ANALYTICS_SUPPRESSED = "internal";
  muted.fire("error", SCRIPT(OWN_CHUNK));
  ok(!muted.store.has(incidentKey), "a suppressed browser never persists an incident");
  w._phInit = "ready";
  fire("unhandledrejection", { reason: { name: "ChunkLoadError", request: OWN_CHUNK } });
  ok(!store.has(incidentKey), "post-hydration failures stay with the existing boundary reporting");
}
// Execute the provider's real analytics-ready statements twice with an intercepted client.
{
  const provider = readFileSync(new URL("../app/components/PostHogProvider.js", import.meta.url), "utf8");
  const ready = provider.indexOf('window._phInit = "ready";');
  const end = provider.indexOf("while (pendingEvents.length)", ready);
  ok(ready >= 0 && end > ready, "the analytics-ready boot phase is present");
  const phase = provider.slice(ready, end);
  for (const muted of [false, true]) {
    const { w, fire } = run();
    const events = [];
    fire("error", SCRIPT(OWN_CHUNK + "?token=private"));
    w.navigator = { userAgent: "Mozilla/5.0 Chrome/141 Safari/537.36" };
    w.posthog = { capture: (name, props) => events.push([name, props]) };
    w.__WF_ANALYTICS_SUPPRESSED = muted;
    for (let repeat = 0; repeat < 2; repeat++) vm.runInNewContext(phase, { window: w, captureOrQueue });
    ok(muted ? events.length === 0 : events.length === 1 && events[0][0] === "chunk_recovery" && events[0][1].asset_path === new URL(OWN_CHUNK).pathname,
      muted ? "analytics suppression discards the recovered episode" : "the successful provider boot emits exactly one sanitized event");
  }
}
// The script and the plain-JS oracle must agree on every case.
[...POSITIVES, ...NEGATIVES].forEach((e, i) => {
  const { w } = run();
  const got = w.__wfChunkRecover(e);
  ok(got === isChunkLoadError(e), `2: inline script and lib isChunkLoadError agree on case #${i} (script=${got})`);
  ok(w.reloads === (got ? 1 : 0), `2: __wfChunkRecover reloads exactly when it recognises a chunk failure (case #${i})`);
});
{
  const noRead = run({ getThrows: true });
  noRead.fire("error", SCRIPT(OWN_CHUNK));
  ok(noRead.w.reloads === 0, "2: sessionStorage unreadable ⇒ never auto-reload (cannot prove it is not a loop)");
  const noWrite = run({ setThrows: true });
  noWrite.fire("error", SCRIPT(OWN_CHUNK));
  ok(noWrite.w.reloads === 0, "2: stamp cannot be written ⇒ no reload (could loop)");
  const future = run();
  future.store.set(RELOAD_STAMP_KEY, String(future.clock.now + 60_000));
  future.fire("error", SCRIPT(OWN_CHUNK));
  ok(future.w.reloads === 1, "2: a stamp from the future (clock moved back) resets instead of blocking forever");
}

// The dead-page fallback: once the one reload is spent, a repeat failure
// BEFORE React is alive paints the bar instead of reloading again.
{
  const { w, fire, appended, clock } = run();
  fire("error", SCRIPT(OWN_CHUNK));
  ok(w.reloads === 1 && appended.length === 0, "2: first failure reloads, no bar yet");
  clock.now += 1000;
  fire("error", SCRIPT(OWN_CHUNK));
  const bar = appended[0];
  ok(w.reloads === 1 && appended.length === 1 && bar && bar.id === "wf-chunk-bar" && bar.attrs.role === "alert",
    "2: a repeat failure inside the window shows ONE #wf-chunk-bar (role=alert) instead of reloading again");
  ok(bar && bar.attrs["data-nosnippet"] === "", "2: the bar is marked data-nosnippet, so its \"didn't finish loading\" words never show in a Google snippet");
  const btn = bar && bar.children.find((c) => c.tagName === "BUTTON");
  ok(btn && /min-height:44px/.test(btn.style.cssText) && btn.textContent === "Reload", "2: the bar carries a 44px Reload button");
  // The tap must be handled at WINDOW capture: live 2026-10-01, React 18's
  // document-level root listener stopPropagation()s clicks into a page stuck
  // mid-hydration, so a handler on the button itself never runs. Model that:
  // dispatch only through window-capture listeners, never the button.
  ok(btn && typeof btn.onclick !== "function", "2: the bar's Reload does not rely on the button's own onclick (React swallows it mid-hydration)");
  const winCapture = (w.__listeners.click || []).filter((l) => l.capture === true);
  ok(winCapture.length === 1, `2: exactly one window CAPTURE click listener handles the bar (got ${winCapture.length})`);
  const tapTarget = { closest: (sel) => (sel === "[data-wf-chunk-reload]" && btn && btn.attrs["data-wf-chunk-reload"] === "1" ? btn : null) };
  for (const l of winCapture) l.fn({ target: tapTarget });
  ok(w.reloads === 2, "2: a tap on the bar's Reload reloads via the window-capture listener (a user action, not a loop)");
  for (const l of winCapture) l.fn({ target: { closest: () => null } });
  ok(w.reloads === 2, "2: a tap anywhere else on the page does not reload");
  fire("error", SCRIPT(OWN_CHUNK));
  ok(appended.length === 1, "2: the bar is never stacked");
}
{
  const { w, appended, clock } = run();
  w.__wfChunkRecover(POSITIVES[0]);
  clock.now += 1000;
  ok(w.__wfChunkRecover(POSITIVES[0]) === true && w.reloads === 1 && appended.length === 0,
    "2: a failure a React boundary caught never paints the bar (the boundary's own screen is showing)");
}
{
  // One prompt at a time: a React recovery screen already showing suppresses
  // the bar (positive control: the same failure paints it when none is shown).
  const shown = run({ getThrows: true });
  shown.w.__recoveryShown = true;
  shown.fire("error", SCRIPT(OWN_CHUNK));
  ok(shown.appended.length === 0, "2: the bar never paints over a React recovery screen ([data-wf-recovery])");
}
{
  const { w, fire, appended } = run({ getThrows: true });
  fire("error", SCRIPT(OWN_CHUNK));
  ok(w.reloads === 0 && appended.length === 1, "2: no sessionStorage ⇒ no automatic reload, but the reader still gets the bar");
}
{
  const { w, fire, appended } = run();
  fire("error", SCRIPT("https://maps.googleapis.com/maps/api/js"));
  ok(w.reloads === 0 && appended.length === 0, "2: a third-party failure shows nothing (positive control above proves the bar can appear)");
}

// ── 3. the recovery screen and both boundaries, RENDERED ───────────────────
const screenMod = await loadComponent(fileURLToPath(new URL("../app/components/RecoveryScreen.js", import.meta.url)), REPO);
const html = renderToStaticMarkup(createElement(screenMod.default, { error: POSITIVES[0], reset() {}, boundary: "route" }));
ok(/role="alert"/.test(html), "3: the screen is announced (role=alert)");
ok(/data-wf-recovery="1"/.test(html), "3: the screen carries data-wf-recovery, which the pre-React bar defers to");
ok(/<main[^>]*data-nosnippet=""/.test(html), "3: the recovery screen is marked data-nosnippet, so its words never show in a Google snippet");
ok(/That took a wrong turn/.test(html) && /Reload Wayfind/.test(html), "3: the home screen's own words and its Reload Wayfind button");
ok(/Try again/.test(html), "3: first paint offers Try again (reset) — the chunk-only copy swaps in after the effect asks the inline script");
ok(/href="\/"/.test(html), "3: there is always a way home");
ok(!/Application error/.test(html), "3: never Next's bare 'Application error' text");
const heights = [...html.matchAll(/<(button|a)[^>]*style="[^"]*min-height:(\d+)px/g)].map((m) => Number(m[2]));
ok(heights.length === 3 && heights.every((h) => h >= 44), `3: all three controls are >=44px tap targets (got ${JSON.stringify(heights)})`);

const routeMod = await loadComponent(fileURLToPath(new URL("../app/error.js", import.meta.url)), REPO);
const routeHtml = renderToStaticMarkup(createElement(routeMod.default, { error: new Error("boom"), reset() {} }));
const globalMod = await loadComponent(fileURLToPath(new URL("../app/global-error.js", import.meta.url)), REPO);
const globalHtml = renderToStaticMarkup(createElement(globalMod.default, { error: POSITIVES[0], reset() {} }));
// One probe for "renders its own document", proven on the boundary that must
// (positive control) before it is trusted on the one that must not.
const OWN_DOCUMENT = /^<html[^>]*>[\s\S]*<body/;
ok(OWN_DOCUMENT.test(globalHtml) && /Reload Wayfind/.test(globalHtml),
  "3: app/global-error.js supplies its own <html>/<body> (it replaces the root layout) and renders the screen");
ok(/That took a wrong turn/.test(routeHtml), "3: app/error.js renders the recovery screen");
ok(!OWN_DOCUMENT.test(routeHtml), "3: app/error.js renders INSIDE the root layout — no second <html>/<body>");

// ── 4. what cannot execute here, checked structurally ──────────────────────
{
  const screen = stripComments(readFileSync(new URL("../app/components/RecoveryScreen.js", import.meta.url), "utf8"));
  const effect = /useEffect\(\(\) => \{([\s\S]*?)\}, \[/.exec(screen);
  ok(effect && /window\.reportError\(error\)/.test(effect[1]),
    "4: the boundary effect reports every caught error via reportError() (Sentry's global handler + the early shim capture it) — none is swallowed");
  ok(effect && /getElementById\("wf-chunk-bar"\)[\s\S]*\.remove\(\)/.test(effect[1]),
    "4: the boundary effect removes a #wf-chunk-bar painted for the same failure (one prompt at a time)");
  ok(effect && /window\.__wfChunkRecover\(error\)/.test(effect[1]),
    "4: the boundary effect applies the ONE chunk rule through window.__wfChunkRecover (reload once, never a loop)");
  // 2026-10-27: app/home.js has a THIRD boundary (ErrorBoundary) that sent
  // untagged app_error events, so a timed-out CommunityFooter chunk paged as
  // "Build v8.63.0 is crashing for real users". It must apply the same hook
  // and tag `chunk`, and the optional chrome it lazy-loads must swallow its
  // own chunk failure (render nothing + chunk_load_failed) instead of
  // throwing into that boundary.
  // Raw source on purpose: the local stripComments treats a JSX `{/*` as the
  // start of a block comment and swallows home.js up to a far `*/}`.
  const home = readFileSync(new URL("../app/home.js", import.meta.url), "utf8");
  const homeCatch = (/class ErrorBoundary extends Component \{[\s\S]*?componentDidCatch\(error\) \{([\s\S]*?)\n  \}/.exec(home) || [])[1] || "";
  ok(homeCatch.length > 40, "4: found home.js ErrorBoundary.componentDidCatch (positive control)");
  ok(/window\.__wfChunkRecover\(error\)/.test(homeCatch), "4: home's boundary applies the ONE chunk rule through window.__wfChunkRecover too");
  ok(/captureOrQueue\(window, "app_error", \{[^}]*\bchunk\b/.test(homeCatch), "4: home's boundary tags app_error with `chunk` so a missing script is not counted as a crash");
  const optional = (/const optionalChunk = [\s\S]*?\{ ssr: false \}\);/.exec(home) || [""])[0];
  ok(/\.catch\(\(\) => load\(\)\)/.test(optional) && /default: \(\) => null/.test(optional) && /"chunk_load_failed"/.test(optional),
    "4: optionalChunk retries the import once, then renders nothing and records chunk_load_failed (never throws into the boundary)");
  ok(/getElementById\("wf-chunk-bar"\)[\s\S]*?\.remove\(\)/.test(optional),
    "4: optionalChunk removes a #wf-chunk-bar painted for its own failure — the page works without optional chrome, so no prompt stays up (production, 2026-10-27)");
  for (const name of ["CommunityFooter", "PoweredByStrip"]) {
    ok(new RegExp(`const ${name} = optionalChunk\\(`).test(home), `4: ${name} (optional chrome) is loaded through optionalChunk`);
  }
  // Bundle ratchet (scripts/check-bundle.mjs, 498KB, 0.3KB headroom on
  // 2026-09-30): importing lib/chunkRecovery or lazy SDK loaders into a root
  // boundary measured +0.4KB and failed it. Every import in these three files
  // is paid on "/"; only react and the screen itself are allowed.
  // lib/browserAnalytics is the one exception: it is already in the root bundle
  // (app/components/VersionWatch.js), measured +0KB, and captureOrQueue is the
  // repo's required path for PostHog events (test-commerce-emit-queue).
  const files = { "app/components/RecoveryScreen.js": /^(react|\.\.\/\.\.\/lib\/browserAnalytics)$/, "app/error.js": /^\.\/components\/RecoveryScreen$/, "app/global-error.js": /^\.\/components\/RecoveryScreen$/ };
  for (const [file, allowed] of Object.entries(files)) {
    const code = stripComments(readFileSync(new URL("../" + file, import.meta.url), "utf8"));
    const specs = [...code.matchAll(/\bimport\s*(?:[^"';]*?\sfrom\s*)?["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']\s*\)/g)].map((m) => m[1] || m[2]);
    ok(specs.length >= 1, `4: import scan found ${file}'s own imports (positive control)`);
    const bad = specs.filter((s) => !allowed.test(s));
    ok(bad.length === 0, `4: ${file} stays import-free beyond ${allowed} (found ${JSON.stringify(bad)}) — anything else is paid on "/" against the bundle ratchet`);
  }
  // The inline layer is the FIRST element of the layout's <head>. Measured
  // 2026-09-30: from <body> it registered too late — a chunk that answered 502
  // fast failed before the listener existed and the page stayed dead. (The
  // root layout imports server-only modules this harness cannot load.)
  const layout = stripComments(readFileSync(new URL("../app/layout.js", import.meta.url), "utf8"));
  ok(/import\s*\{\s*chunkRecoveryScript\s*\}\s*from\s*"\.\.\/lib\/chunkRecovery"/.test(layout), "4: layout imports chunkRecoveryScript from lib/chunkRecovery");
  ok((layout.match(/chunkRecoveryScript\(\)/g) || []).length === 1, "4: the inline layer is rendered exactly once");
  const headBlock = (/<head>([\s\S]*?)<\/head>/.exec(layout) || [])[1] || "";
  ok(headBlock.length > 0, "4: the layout renders an explicit <head> (positive control for the placement probe)");
  ok(/^\s*<script dangerouslySetInnerHTML=\{\{ __html: chunkRecoveryScript\(\) \}\} \/>/.test(headBlock),
    "4: the recovery script is the FIRST element in <head>, listening before a fast-failing chunk can fire");
  ok(!/<body\b[^>]*>[\s\S]*chunkRecoveryScript\(\)/.test(layout), "4: it is not (also) rendered in <body>, where it registers too late");
}

if (fail.length) {
  console.error(`test-chunk-recovery: ${pass} passed, ${fail.length} FAILED`);
  for (const f of fail) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`test-chunk-recovery: OK — ${pass} assertions; inline script executed against ${POSITIVES.length + NEGATIVES.length} oracle cases + resource/rejection/timing scenarios; 3 boundary renders; 3 boundary files held import-free`);
