import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import ts from "typescript";
import { loadComponent } from "./lib/jsxLoad.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const entry = path.join(root, "app/components/SiteFeedback.js");
const { default: SiteFeedback, SiteFeedbackPanel, feedbackPathname } = await loadComponent(entry, root);
const renderRoute = (pathname) => renderToStaticMarkup(createElement(PathnameContext.Provider, { value: pathname }, createElement(SiteFeedback)));

for (const route of ["/guides", "/guides/orlando-date", "/p/ChIJ_place", "/places/cafe", "/restaurants/orlando", "/eat/tampa/italian", "/trending", "/trending-now", "/events/orlando/concert", "/best-of", "/go/florida", "/creators/sam"]) {
  const html = renderRoute(route);
  assert.match(html, />Feedback<\/button>/, route);
  assert.match(html, /aria-expanded="false"/, "each new route starts closed");
  assert.doesNotMatch(html, /<textarea|<form|role="dialog"/, "navigation never opens or traps a form");
  if (route === "/p/ChIJ_place") assert.doesNotMatch(html, /class="wf-site-feedback-trigger wf-site-feedback-doc"/, "the app shell keeps the floating control above its own tab bar");
  else assert.match(html, /class="wf-site-feedback-trigger wf-site-feedback-doc"/, route + " reserves a phone bar so the control cannot cover copy");
}
for (const route of ["/", "", null, "/command-center", "/admin/feedback", "/auth/callback", "/login", "/account", "/favorites", "/itinerary", "/design/beach-review", "/api/feedback", "/unknown", "//example.com/guides"]) {
  assert.equal(renderRoute(route), "", `${route} must not acquire a public feedback overlay`);
}
assert.equal(feedbackPathname("/guides/orlando/?email=private@example.com#token"), "/guides/orlando");
const openHtml = renderToStaticMarkup(createElement(SiteFeedbackPanel, { pathname: "/guides/orlando?token=private-token", onClose() {} }));
assert.match(openHtml, /data-feedback-path="\/guides\/orlando"/);
assert.match(openHtml, /aria-label="Close feedback"/);
assert.match(openHtml, /Your feedback/);
assert.match(openHtml, /<textarea/);
assert.match(openHtml, /Shared with the Wayfind team\. No email required\./);
assert.doesNotMatch(openHtml, /private-token|Instagram|mailto:|role="dialog"/);
assert.equal(renderToStaticMarkup(createElement(SiteFeedbackPanel, { pathname: "/auth/callback" })), "");

// Execute the actual routing function and close callback as well as rendering
// above. React elements preserve keys even though HTML does not expose them.
const source = readFileSync(entry, "utf8");
const ast = ts.createSourceFile(entry, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JSX);
const functions = new Map();
function visit(node) {
  if (ts.isFunctionDeclaration(node) && node.name) functions.set(node.name.text, node.getText(ast));
  ts.forEachChild(node, visit);
}
visit(ast);
const routeSource = ts.transpileModule(functions.get("SiteFeedback").replace("export default ", ""), { compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 } }).outputText;
let pathname = "/guides/first?token=secret";
const routeView = new Function("React", "feedbackPathname", "usePathname", "FeedbackControl", `${routeSource}; return SiteFeedback;`)(React, feedbackPathname, () => pathname, () => null);
const first = routeView();
assert.equal(first.key, "/guides/first");
assert.equal(first.props.pathname, "/guides/first");
pathname = "/events/orlando/concert";
assert.notEqual(routeView().key, first.key, "changing paths remounts the form and discards its old state");
pathname = "/";
assert.equal(routeView(), null);
let open = true;
let focused = false;
let afterPaint;
const close = new Function("setOpen", "triggerRef", "requestAnimationFrame", `${functions.get("closeFeedback")}; return closeFeedback;`)(
  (value) => { open = value; }, { current: { focus() { focused = true; } } }, (callback) => { afterPaint = callback; },
);
close();
assert.equal(open, false);
assert.equal(focused, false, "focus waits until the previously hidden trigger is visible");
afterPaint();
assert.equal(focused, true);

const layout = readFileSync(path.join(root, "app/layout.js"), "utf8");
assert.match(layout, /<Suspense fallback=\{null\}><SiteFeedback \/><\/Suspense>/, "the actual root layout mounts the route-aware control inside Suspense");
const scrollAt = layout.indexOf('<div id="wf-scroll">');
const feedbackAt = layout.indexOf("<Suspense fallback={null}><SiteFeedback /></Suspense>");
assert.ok(scrollAt !== -1 && feedbackAt > scrollAt, "#wf-scroll exists and the feedback control follows it");
const scrollRegion = layout.slice(scrollAt, feedbackAt);
assert.equal((scrollRegion.match(/<div\b/g) || []).length, (scrollRegion.match(/<\/div>/g) || []).length, "the feedback control is a sibling after #wf-scroll, so a phone dock can sit outside the scroller");
// The dock CSS lives in siteFeedbackDock.js (2026-12-26) so the layout can
// server-render it; the control imports that same string.
const dockPath = path.join(root, "app/components/siteFeedbackDock.js");
const dockSource = readFileSync(dockPath, "utf8");
assert.match(source, /import \{ SITE_FEEDBACK_CSS as CSS, feedbackPathname, feedbackReservesSpace \} from "\.\/siteFeedbackDock\.js"/, "the control uses the shared dock CSS and route rules");
assert.match(dockSource, /body:has\(\.wf-site-feedback-doc\)\{display:flex;flex-direction:column;height:100dvh/, "phone document routes lock the body and scroll inside #wf-scroll");
assert.match(dockSource, /body:has\(\.wf-site-feedback-doc\) \.wf-site-feedback-trigger\{position:static/, "the phone trigger leaves the overlay and sits in the dock");

// The phone column layout must be in the FIRST paint (Dec 26 phone lab: when it
// arrived with the lazy control ~5 s in, the scroll container switched, every
// title was laid out again and LCP was re-timed from ~1.0 s to 5-6 s). The
// entry's server render (= its first client render) carries the inert shell on
// public document routes, and nothing on the home routes (no #418).
const { default: SiteFeedbackEntry } = await loadComponent(path.join(root, "app/components/SiteFeedbackEntry.js"), root);
const renderEntry = (pathname) => renderToStaticMarkup(createElement(PathnameContext.Provider, { value: pathname }, createElement(SiteFeedbackEntry)));
for (const route of ["/florida-events/light-up-the-bayou-tarpon-springs-2026", "/guides/orlando-date", "/places/cafe"]) {
  const shellHtml = renderEntry(route);
  assert.match(shellHtml, /data-feedback-shell=""/, route + " server-renders the dock shell");
  assert.match(shellHtml, /class="wf-site-feedback-trigger wf-site-feedback-doc"[^>]*aria-hidden="true"|aria-hidden="true"[^>]*class="wf-site-feedback-trigger wf-site-feedback-doc"/, route + " shell carries the doc marker, hidden from screen readers");
  assert.match(shellHtml, /body:has\(\.wf-site-feedback-doc\)\{display:flex/, route + " shell carries the phone column CSS in the first paint");
  assert.doesNotMatch(shellHtml, /<button/, route + " shell has no control that does nothing yet");
}
{
  const pShell = renderEntry("/p/ChIJ_place");
  assert.match(pShell, /class="wf-site-feedback-trigger"/, "control: /p renders the shell trigger");
  assert.doesNotMatch(pShell, /class="[^"]*\bwf-site-feedback-doc(?:"|\s)/, "the app shell (/p) keeps the floating control, no column layout");
}
for (const route of ["/", "/start", "/index", "/command-center", "/account"]) assert.equal(renderEntry(route), "", route + " renders nothing on the server (no shell, no #418)");
assert.doesNotMatch(source, /beforeunload|popstate|history\.(push|replace)State/, "feedback does not intercept exits or browser navigation");
console.log("test-site-feedback: OK — real public-route rendering, reusable open form, private route exclusions, path-only context, route reset and close focus");
