// scripts/test-light-photo.mjs — card photos download at card size (audit 2026-12-10).
// Christmas and holiday cards drew raw 1280x853 JPEGs (200 to 290 KB) into 300 to 470px frames: about
// 1 MB of wasted image bytes per hub page on a phone. app/components/LightPhoto.js sends a local photo
// through Next's image optimizer at a width Next accepts (any other width answers HTTP 400), keeps remote
// and /api photos as they are, and falls back to the original once if the optimized copy fails.
// Renders the real components (server markup) and asserts on what they draw.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let failed = 0, count = 0;
const ok = (cond, msg) => { count++; if (!cond) { failed++; console.error("test-light-photo: FAIL - " + msg); } };
// Next.js default deviceSizes + imageSizes; next.config.js sets no images block, so these are the only widths /_next/image serves.
const NEXT_WIDTHS = new Set([16, 32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840]);

const LightPhoto = (await loadComponent(path.join(ROOT, "app/components/LightPhoto.js"), ROOT)).default;
const draw = (props) => renderToStaticMarkup(React.createElement(LightPhoto, { alt: "x", width: 1280, height: 853, ...props }));
const srcOf = (html) => (/<img[^>]+src="([^"]+)"/.exec(html) || [])[1]?.replace(/&amp;/g, "&") || "";

const local = "/place-photos/batch-2026-12g/ChIJ001Ra3p754gRq1bFeHUUxXY/pl_f12eb2e09b76c51b.jpg";
let s = srcOf(draw({ src: local, cardWidth: 828 }));
ok(s.startsWith("/_next/image?url=" + encodeURIComponent(local) + "&w=828&q="), "a local photo is optimized at 828: " + s);
s = srcOf(draw({ src: local, cardWidth: 640 }));
ok(/&w=640&/.test(s), "a pick photo is optimized at 640: " + s);
for (const src of ["https://s1.ticketm.net/dam/a/abc/photo.jpg", "/api/photo?place=ChIJabc&w=640", "/_next/image?url=%2Fa.jpg&w=640&q=75", "/icons/tree.svg"]) {
  ok(srcOf(draw({ src, cardWidth: 828 })) === src, "left as it is: " + src);
}
ok(/<img[^>]+width="1280"[^>]+height="853"/.test(draw({ src: local, cardWidth: 828 })), "the photo's own width and height still reach the img (no layout shift)");

// Positive control for the absence probe below: it does find a GuidePhoto where one is drawn.
const lpCode = readFileSync(path.join(ROOT, "app/components/LightPhoto.js"), "utf8").replace(/\/\/.*$/gm, "");
ok(/<GuidePhoto[\s>]/.test(lpCode), "positive control: the GuidePhoto probe finds the one LightPhoto draws");
ok(/<GuidePhoto[\s>]/.test("<GuidePhoto src={photo.src} />") && !/<GuidePhoto[\s>]/.test("<LightPhoto src={photo.src} />"), "the probe matches a GuidePhoto tag and not a LightPhoto tag");

// The widths the cards ask for must be widths Next serves.
for (const file of ["app/components/ChristmasTicketCard.js", "app/components/ChristmasTickets.js"]) {
  const code = readFileSync(path.join(ROOT, file), "utf8").replace(/\/\/.*$/gm, "");
  const widths = [...code.matchAll(/<LightPhoto[\s\S]*?cardWidth=\{(\d+)\}/g)].map((m) => Number(m[1]));
  ok(widths.length >= 1, file + " draws its card photo with LightPhoto");
  ok(widths.every((w) => NEXT_WIDTHS.has(w)), file + " asks only for widths Next serves: " + widths);
  ok(!/<GuidePhoto[\s>]/.test(code), file + " no longer draws a raw GuidePhoto for card photos");
}

// The fallback: a failed optimized copy retries the original once, and only then reports the failure.
const lp = readFileSync(path.join(ROOT, "app/components/LightPhoto.js"), "utf8");
ok(/onFailure=\{useLight \? \(\) => setRaw\(true\) : onFailure\}/.test(lp), "an optimized copy that fails falls back to the original before reporting failure");

if (failed) { console.error(`test-light-photo: ${failed} of ${count} FAILED`); process.exit(1); }
console.log(`test-light-photo: OK (${count} assertions: local photos at card size, remote and /api untouched, Next widths only, original as fallback)`);
