// scripts/test-christmas-small-photos.mjs — small Christmas photos load at their own size (audit 2026-12-10).
// The "This weekend" tiles (260px wide, 118px tall) and the "My Christmas plan" thumbnails (64px)
// drew raw 1280px place photos, up to 276 KB each, on /christmas-in-florida (Lighthouse, mobile,
// 2026-12-10: 542 KiB of image savings on the hub). Both now load a local photo through Next's image
// optimizer at a width Next serves (640 for a tile, 256 for a thumbnail), keep remote photos as they
// are, and try the original once when the optimized copy fails before hiding the photo.
// Renders the real components and fires real error events in jsdom.
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { loadComponent } from "./lib/jsxLoad.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let failed = 0, count = 0;
const ok = (cond, msg) => { count++; if (!cond) { failed++; console.error("test-christmas-small-photos: FAIL - " + msg); } };
const NEXT_WIDTHS = new Set([16, 32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840]);
const srcOf = (html) => ((/<img[^>]+src="([^"]+)"/.exec(html) || [])[1] || "").replace(/&amp;/g, "&");
const local = "/place-photos/batch-2026-12g/ChIJ001Ra3p754gRq1bFeHUUxXY/pl_f12eb2e09b76c51b.jpg";
const remote = "https://dynamic-media-cdn.tripadvisor.com/media/photo-o/32/0d/97/da/caption.jpg?w=720&h=480&s=1";

const cases = [
  { file: "app/components/ChristmasWeekendRow.js", name: "TilePhoto", width: 640 },
  { file: "app/components/ChristmasPlan.js", name: "Thumb", width: 256 },
];

for (const c of cases) {
  const mod = await loadComponent(path.join(ROOT, c.file), ROOT);
  const Comp = mod[c.name];
  ok(typeof Comp === "function", `${c.file} exports ${c.name}`);
  if (typeof Comp !== "function") continue;
  ok(NEXT_WIDTHS.has(c.width), `${c.name} width ${c.width} is one Next serves`);
  const s = srcOf(renderToStaticMarkup(React.createElement(Comp, { src: local })));
  ok(s === `/_next/image?url=${encodeURIComponent(local)}&w=${c.width}&q=72`, `${c.name} loads a local photo at ${c.width}: ${s}`);
  ok(srcOf(renderToStaticMarkup(React.createElement(Comp, { src: remote }))) === remote, `${c.name} leaves a remote photo as it is`);
  ok(renderToStaticMarkup(React.createElement(Comp, { src: "" })) === "", `${c.name} draws nothing without a photo`);

  // Error path: optimized copy fails -> original once -> hidden.
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "https://www.gowayfind.com/christmas-in-florida" });
  const prevWin = globalThis.window, prevDoc = globalThis.document;
  globalThis.window = dom.window; globalThis.document = dom.window.document;
  try {
    const { createRoot } = await import("react-dom/client");
    const { flushSync } = await import("react-dom");
    const rootEl = dom.window.document.getElementById("root");
    const root = createRoot(rootEl);
    flushSync(() => root.render(React.createElement(Comp, { src: local })));
    const img1 = rootEl.querySelector("img");
    ok(!!img1 && img1.getAttribute("src").startsWith("/_next/image?"), `${c.name} mounts the optimized copy first`);
    flushSync(() => img1.dispatchEvent(new dom.window.Event("error")));
    const img2 = rootEl.querySelector("img");
    ok(!!img2 && img2.getAttribute("src") === local, `${c.name} falls back to the original once the optimized copy fails`);
    flushSync(() => img2.dispatchEvent(new dom.window.Event("error")));
    ok(!rootEl.querySelector("img"), `${c.name} hides the photo when the original fails too`);
    flushSync(() => root.unmount());
  } finally {
    globalThis.window = prevWin; globalThis.document = prevDoc;
  }
}

if (failed) { console.error(`test-christmas-small-photos: ${failed} of ${count} FAILED`); process.exit(1); }
console.log(`test-christmas-small-photos: OK (${count} assertions: weekend tiles at 640, plan thumbnails at 256, remote untouched, original as fallback)`);
