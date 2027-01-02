// Measure the shipped slide, image and attribution together after decode.
// The lifecycle guard supplies the actual sheet JSX. Use a local answer and
// generated image bytes so this never contacts the photo provider.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { chromium } from "@playwright/test";
import ts from "typescript";
import { detailHeroLayout } from "../../lib/detailHero.js";
import { PLACE_DETAIL_PHOTO_STANDARD } from "../../lib/placeDetailPhotoStandard.js";

const require = createRequire(import.meta.url);
const read = file => readFileSync(file, "utf8");
const component = name => read("app/components/" + name + ".js")
  .replace(/^import [^;]+;/gm, "").replace(/export default /g, "").replace(/^export /gm, "");

export async function checkDetailFrames(heroText) {
  const home = read("app/home.js");
  const fallback = home.match(/function FallbackImg\([^]*?\n\}/)?.[0];
  assert.ok(fallback?.includes("<CardPhoto"), "found the real nested image path");
  const waiting = detailHeroLayout(null, "fixture", false, true);
  const ready = detailHeroLayout(waiting, "fixture", true);
  assert.ok(waiting.compact && !ready.compact);
  const fixture = `
    const { useState, useRef, useCallback, useEffect } = React;
    ${component("PortraitAwareImg")}
    const SavedPhotoCredit = () => null;
    ${component("CardPhoto")}
    ${component("PhotoCredit")}
    ${component("PhotoCreditLink")}
    ${fallback}
    const PLACE_DETAIL_PHOTO_STANDARD = ${JSON.stringify(PLACE_DETAIL_PHOTO_STANDARD)};
    const C = {}, primaryCategory = () => "Food", FeedbackSlot = () => null;
    const galleryRef = null, onGalleryScroll = () => {}, creditCommission = null, galleryIdx = 0;
    const cardPhotoRequest = src => src.startsWith("/api/photo/") ? src : null;
    const photoPlaceIdFromSrc = () => "fixture", isRepresentativePlacePhotoUrl = () => false;
    const upgradePartnerImageUrl = src => src, peekPlacePhoto = () => answer;
    const imageDisplayState = ({loaded}) => loaded ? "image" : "skeleton";
    const isPortrait = (w, h) => h > w * 1.05;
    const heroCredit = {source:"google",name:"Photo: Fixture · Google Maps",uri:"https://example.org/author",mapsUri:"https://maps.google.com/?cid=1"};
    let answer;
    const root = ReactDOM.createRoot(document.getElementById("root"));
    window.draw = (width, height, stored, key) => {
      const image = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'"><rect width="100%" height="100%" fill="teal"/></svg>');
      const src = stored ? "/api/photo/stored/fixture?v=1" : image;
      answer = {src:image, source:"google",credit:heroCredit};
      const detail = { name:"Fixture", id:"fixture", _live:{src, credit:heroCredit} };
      const galleryPhotos = [src], showHero = true;
      const {expanded:expandedHero,compact:compactHero} = ${JSON.stringify(ready)};
      root.render(<div key={key} data-case={key}>${heroText}</div>);
    };
  `;
  const code = ts.transpileModule(fixture, { compilerOptions: {
    target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.React,
  }}).outputText;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.route("**/*", route => route.abort());
    await page.setContent('<style>body{margin:0}#root{max-width:800px}</style><div id="root"></div>');
    for (const pkg of ["react", "react-dom"]) {
      await page.addScriptTag({ path: join(dirname(require.resolve(pkg)), "umd", pkg + ".production.min.js") });
    }
    await page.addScriptTag({ content: code });
    let count = 0;
    for (const width of [320, 390, 440, 768, 1440]) {
      await page.setViewportSize({width, height: 900});
      for (const [w,h] of [[900,1600],[900,900],[1600,900]]) for (const stored of [true,false]) {
        const key = ++count;
        await page.evaluate(args => window.draw(...args), [w,h,stored,key]);
        const img = page.locator('[data-case="' + key + '"] [data-detail-photo-media] img');
        await img.waitFor({state:"attached", timeout:5000});
        const result = await img.evaluate(async el => {
          await el.decode();
          await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
          const frame = el.closest("[data-detail-photo-media]");
          const credits = frame.querySelectorAll("[data-photo-credit],[data-card-photo-credit]");
          const rect = el.getBoundingClientRect(), box = frame.getBoundingClientRect();
          return [innerWidth, box.width, box.height, rect.width, rect.height, rect.left - box.left,
            getComputedStyle(el).objectFit, el.naturalWidth, el.naturalHeight,
            credits.length, credits[0]?.textContent, credits[0]?.querySelectorAll("a").length];
        });
        const full = Math.min(width,800), height = Math.min(420, Math.max(220, full*9/16));
        assert.deepEqual(result, [width,full,height,full,height,0,"cover",w,h,1,"Photo: Fixture · Google Maps",2],
          JSON.stringify({width,w,h,stored,result,errors}));
      }
    }
    assert.deepEqual(errors, []);
    assert.equal(count, 30);
    console.log("Detail browser: 30 decoded frames, full width and exactly one linked credit");
  } finally { await browser.close(); }
}
