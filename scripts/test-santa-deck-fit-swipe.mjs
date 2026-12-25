// scripts/test-santa-deck-fit-swipe.mjs — the chat's pick cards fit the phone and turn under a finger.
//
// Owner, 2026-12-25 (iPhone screenshot): "it does not fit the screen properly also it does not allow me to swipe
// through the cards". A one line reason stretched the deck's grid column to its full text width (front card right edge
// at 623px on a 390px phone), and iPhone Safari gave the sideways drag to the chat's scroll and cancelled the pointer
// events the deck listened for. This mounts the REAL deck in a DOM and sends it touches; when a browser is available it
// also measures the real markup at phone widths.
import path from "node:path";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { loadComponent } from "./lib/jsxLoad.mjs";

// Vercel runs the guards inside a production build, and React refuses act() there (2026-12-25: this guard was green in
// CI and stopped the deploy). React picks its build when it is first imported, below, so the mode is set before that.
process.env.NODE_ENV = "test";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const fail = [];
const ok = (v, m) => { if (v) pass += 1; else fail.push(m); };

const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "https://gowayfind.com/", pretendToBeVisual: true });
const { window } = dom;
for (const k of ["window", "document", "HTMLElement", "Element", "Node", "Event"]) globalThis[k] = k === "window" ? window : window[k];
Object.defineProperty(globalThis, "navigator", { value: window.navigator, configurable: true });
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const React = (await import("react")).default;
const { act } = await import("react");
const { createRoot } = await import("react-dom/client");
const { renderToStaticMarkup } = await import("react-dom/server");
const mod = await loadComponent(path.join(ROOT, "app/components/PlannerRecs.js"), ROOT);
const PlannerRecs = mod.default;

const LONG = "Italian just 0.9 miles away, but holiday hours aren't confirmed for tonight, so call before you drive over there with everyone.";
const picks = ["a", "b", "c"].map((id, i) => ({ id, name: "Restaurant " + id, type: "Italian restaurant", take: LONG, distanceMi: 0.9 + i, status: "unknown", statusLabel: "Holiday hours not confirmed", score: 8.9, href: "/p/" + id }));

// ---- 1. a finger turns the real deck ----
const root = createRoot(document.getElementById("root"));
await act(async () => { root.render(React.createElement(PlannerRecs, { picks })); });
const stage = document.querySelector("[data-wf-rec-stage]");
const front = () => document.querySelector('[data-wf-rec-slot="front"] [data-wf-rec]')?.getAttribute("data-wf-rec");
const fire = async (type, x, y, touches = 1) => {
  const e = new window.Event(type, { bubbles: true, cancelable: true });
  const t = { identifier: 1, clientX: x, clientY: y };
  e.touches = type === "touchend" || type === "touchcancel" ? [] : Array.from({ length: touches }, (_, i) => ({ ...t, identifier: 1 + i }));
  await act(async () => { stage.dispatchEvent(e); });
  return e.defaultPrevented;
};
const drag = async (dx, dy, last = "touchend") => {
  await fire("touchstart", 200, 300);
  const first = await fire("touchmove", 200 + dx * 0.1, 300 + dy * 0.1);
  await fire("touchmove", 200 + dx, 300 + dy);
  const during = document.querySelector('[data-wf-rec-slot="front"]').style.transform;
  await fire(last, 200 + dx, 300 + dy);
  return { first, during };
};
ok(front() === "a", "the first pick starts in front");
let r = await drag(-90, 6);
ok(front() === "b", "a left swipe brings the next card to the front");
ok(r.first === true, "a sideways drag is claimed on its FIRST move, before Safari starts scrolling the chat");
ok(/translateX\(-90px\)/.test(r.during), "the front card follows the finger: " + r.during);
await drag(90, -6);
ok(front() === "a", "a right swipe brings the one before back");
await drag(-90, 4, "touchcancel");
ok(front() === "b", "a swipe the phone cancels partway still turns the card");
r = await drag(-20, 2);
ok(front() === "b" && document.querySelector('[data-wf-rec-slot="front"]').style.transform === "none", "a short nudge springs back to the same card");
r = await drag(-40, 160);
ok(front() === "b" && r.first === false, "an up or down drag is left alone, so the chat still scrolls over the cards");
await fire("touchstart", 200, 300, 2);
await fire("touchmove", 100, 300, 2);
await fire("touchend", 100, 300);
ok(front() === "b", "a two finger pinch never turns a card");
const waiting = [...document.querySelectorAll('[data-wf-rec-slot="left"] [data-wf-rec],[data-wf-rec-slot="right"] [data-wf-rec]')];
ok(waiting.length === 2 && waiting.every((el) => el.hasAttribute("inert")), "the cards waiting behind are truly inert in the browser");
ok(!document.querySelector('[data-wf-rec-slot="front"] [data-wf-rec]').hasAttribute("inert"), "control: the front card is not inert");
await act(async () => { root.unmount(); });

// ---- 2. no text can widen the deck: every grid around the cards has a column that may shrink ----
const html = renderToStaticMarkup(React.createElement(PlannerRecs, { picks }));
const holder = new JSDOM(html).window.document;
const grids = [];
for (let el = holder.querySelector("[data-wf-rec-slot]").parentElement; el && el.tagName !== "BODY"; el = el.parentElement) if (/display:\s*grid/.test(el.getAttribute("style") || "")) grids.push(el);
ok(grids.length === 3, `the stage, the step and the list are the grids around a card (${grids.length})`);
ok(grids.every((g) => /grid-template-columns:\s*minmax\(0(?:px)?,\s*1fr\)/.test(g.getAttribute("style"))), "each of them uses minmax(0, 1fr), never a column sized by its longest line");
const sheet = readFileSync(path.join(ROOT, "app/components/WayfindPlannerSheet.js"), "utf8");
ok(/\.wfp-body\{[^}]*overflow-x:hidden;overflow-y:auto/.test(sheet), "the chat thread scrolls up and down only");

// ---- 3. measured in a browser when one is installed ----
let measured = "browser layout not run (no browser here)";
try {
  const { chromium } = await import("playwright");
  const dir = "/opt/pw-browsers";
  const exe = existsSync(dir) ? readdirSync(dir).filter((d) => /^chromium_headless_shell-/.test(d)).map((d) => path.join(dir, d, "chrome-headless-shell-linux64/chrome-headless-shell")).find(existsSync) : null;
  const browser = await chromium.launch(exe ? { executablePath: exe } : {}).catch(() => null);
  if (browser) {
    for (const w of [320, 390, 430]) {
      const page = await browser.newPage({ viewport: { width: w, height: 844 } });
      await page.setContent(`<!doctype html><style>body{margin:0;font-family:sans-serif}</style><div id="b" style="overflow-y:auto;padding:10px 12px;display:flex;flex-direction:column"><div style="margin-left:35px;max-width:calc(100% - 35px)">${html}</div></div>`);
      const m = await page.evaluate(() => { const b = document.getElementById("b"); const f = document.querySelector('[data-wf-rec-slot="front"]').getBoundingClientRect(); return { over: b.scrollWidth - b.clientWidth, left: f.left, right: f.right }; });
      ok(m.over === 0 && m.left >= 0 && m.right <= w, `at ${w}px the front card is whole on screen (${Math.round(m.left)} to ${Math.round(m.right)}, sideways overflow ${m.over})`);
      await page.close();
    }
    await browser.close();
    measured = "measured at 320, 390 and 430px";
  }
} catch (e) { if (!/Cannot find (package|module)/.test(String(e && e.message))) throw e; }

if (fail.length) { console.error("test-santa-deck-fit-swipe: FAIL"); for (const m of fail) console.error("  - " + m); process.exit(1); }
console.log(`test-santa-deck-fit-swipe: ${pass} assertions passed; real deck mounted and swiped; ${measured}`);
process.exit(0);
