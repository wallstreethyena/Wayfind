import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { chromium } from "@playwright/test";
import { cardPhotoRequest, fetchCardPhoto } from "../lib/cardPhotoRequest.js";
import { resetPhotoAnswers } from "../lib/photoAnswers.js";
import { loadComponent } from "./lib/jsxLoad.mjs";

const { WF_PLACE_CARD_CSS } = await loadComponent(new URL("../app/components/css.js", import.meta.url).pathname, new URL("../", import.meta.url).pathname);
// Match the home card's hit-testing contract, including FallbackImg's extra
// wrapper. Its content passes clicks through to a sibling Open button;
// individual photo controls must explicitly opt back into pointer events.
const homeSource = readFileSync(new URL("../app/home.js", import.meta.url), "utf8");
assert.match(homeSource, /className="wf-place-card-layout" style=\{\{ position: "relative", zIndex: 1, pointerEvents: "none" \}\}/);
assert.match(homeSource, /className="wf-place-card-open"[^\n]+zIndex: 0/);
assert.match(homeSource, /if \(cardPhotoRequest\(activeSrc\)\) return <div[^\n]+position: "relative", overflow: "hidden"[^\n]+<CardPhoto/);

const source = "/api/photo?place=ChIJCardPhotoTest0001";
const request = cardPhotoRequest(source);
assert.match(request, /s=card&fmt=json/);
assert.match(cardPhotoRequest(source + "&nospend=1"), /nospend=1/);
assert.equal(cardPhotoRequest("https://other.example" + source), null);
assert.equal(cardPhotoRequest("/api/photo?place=bad"), null);
const savedSource = "/api/photo/stored/ChIJCardPhotoTest0001?v=hash";
assert.match(cardPhotoRequest(savedSource), /place=ChIJCardPhotoTest0001/);
assert.match(cardPhotoRequest(savedSource), /nospend=1/, "saved photo metadata lookup cannot acquire a photo");

let calls = 0, release;
const wait = new Promise((r) => { release = r; });
const fake = async () => { calls++; await wait; return { ok: true, json: async () => ({ src: "https://photo.test/a.jpg", source: "google", credit: { mapsUri: "https://maps.google.com/photo/a" } }) }; };
const one = fetchCardPhoto(request, fake), two = fetchCardPhoto(request, fake);
assert.equal(one, two);
release(); await one;
assert.equal(calls, 1);
await fetchCardPhoto(request, fake);
assert.equal(calls, 1, "a completed answer is reused for the page session: no second purchase on remount");
resetPhotoAnswers();
const noMapsUri = await fetchCardPhoto(request, async () => ({ ok: true, json: async () => ({ src: "https://photo.test/a.jpg", source: "google", credit: {} }) }));
assert.match(noMapsUri.credit.mapsUri, /^https:\/\/www\.google\.com\/maps\/.*ChIJCardPhotoTest0001/, "missing source link falls back to this place's Google Maps link; the photo is not hidden");
resetPhotoAnswers();
assert.equal((await fetchCardPhoto(request, async () => ({ ok: true, json: async () => ({ src: "/images/owned.jpg", source: "wayfind", credit: null }) }))).src, "/images/owned.jpg", "local owned images remain available");

let browser;
try { browser = await chromium.launch({ headless: true, executablePath: process.argv.find((a) => a.startsWith("--browser="))?.slice(10) || undefined, args: ["--no-sandbox"] }); }
catch (e) {
  if (process.argv.includes("--require-browser")) throw e;
  console.log("test-card-photo-viewer: request tests passed; browser unavailable, rendered behavior NOT verified");
  process.exit(0);
}
const compile = (file) => ts.transpileModule(readFileSync(new URL(file, import.meta.url), "utf8"), { compilerOptions: { jsx: ts.JsxEmit.React, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
const partnerImage = compile("../lib/partnerImageUrl.js");
const hostPolicy = compile("../lib/imageHostPolicy.js"), placePhoto = compile("../lib/placePhoto.js"), answers = compile("../lib/photoAnswers.js"), helper = compile("../lib/cardPhotoRequest.js"), shortCredit = compile("../lib/shortPhotoCredit.js"), component = compile("../app/components/CardPhoto.js"), recovery = compile("../app/components/cardPhotoRecovery.js"), creditLink = compile("../app/components/PhotoCreditLink.js"), tile = compile("../app/components/PhotoFallbackTile.js");
try {
  for (const width of [390, 768, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    let photoCalls = 0, paidCalls = 0, responseMode = "success", lastPhotoRequest = null; const deniedSeen = new Set(); const storedFailures = new Map(); let resavedVersion = "old", staleVersionRejects = 0;
    const photo = { src: "https://photo.test/exact.jpg", source: "google", credit: { mapsUri: "https://maps.google.com/photo/exact", authors: [{ name: "First Author", uri: "https://maps.google.com/contrib/first", photoUri: "https://photo.test/avatar.jpg" }, { name: "Second Author", uri: "https://maps.google.com/contrib/second" }] } };
    await page.route("**/*", async (route) => {
      const u = new URL(route.request().url());
      if (u.pathname === "/api/photo") {
        photoCalls++; lastPhotoRequest = u.href;
        if (u.searchParams.get("nospend") !== "1") paidCalls++;
        assert.equal(u.searchParams.get("s"), "card");
        assert.equal(u.searchParams.get("fmt"), "json");
        if (responseMode === "miss") return route.fulfill({ json: { src: null, source: "none", credit: null }, headers: { "x-wayfind-photo-result": "no-photo" } });
        if (responseMode === "denied-once" && !deniedSeen.has(u.searchParams.get("place"))) { deniedSeen.add(u.searchParams.get("place")); return route.fulfill({ json: { src: null, source: "none", credit: null }, headers: { "x-wayfind-photo-result": "spend-denied" } }); }
        if (responseMode === "stored-blip") return route.fulfill({ json: { ...photo, src: "/api/photo/stored/" + u.searchParams.get("place") + "?v=blip" } });
        if (responseMode === "resaved") return route.fulfill({ json: { ...photo, src: "/api/photo/stored/" + u.searchParams.get("place") + "?v=" + resavedVersion } });
        if (responseMode === "always-denied") return route.fulfill({ json: { src: null, source: "none", credit: null }, headers: { "x-wayfind-photo-result": "quota-open" } });
        const own = { ...photo, src: "https://photo.test/" + u.searchParams.get("place") + ".jpg", credit: { ...photo.credit, mapsUri: "https://maps.google.com/photo/" + u.searchParams.get("place"), authors: [{ name: "Author of " + u.searchParams.get("place"), uri: "https://maps.google.com/contrib/x" }] } };
        return route.fulfill({ json: responseMode === "retained" ? { ...photo, src: "/api/photo/stored/ChIJCardPhotoTest0001?v=hash" } : responseMode === "broken" ? { ...photo, src: "https://photo.test/broken.jpg" } : u.searchParams.get("place") === "ChIJCardPhotoTest0001" ? photo : own });
      }
      if (u.pathname === "/broken.jpg") return route.fulfill({ status: 404, body: "Unavailable" });
      // Saved-photo route: a scripted number of 404 blips per path, and a stale version after a re-save.
      if (u.pathname.startsWith("/api/photo/stored/") && (storedFailures.get(u.pathname) || 0) > 0) { storedFailures.set(u.pathname, storedFailures.get(u.pathname) - 1); return route.fulfill({ status: 404, body: "" }); }
      if (u.pathname.startsWith("/api/photo/stored/") && u.searchParams.get("v") === "old" && resavedVersion !== "old") { staleVersionRejects++; return route.fulfill({ status: 404, body: "" }); }
      if (u.hostname === "photo.test" || u.pathname.startsWith("/api/photo/stored/") || u.pathname.startsWith("/place-photos/")) return route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#446655"/></svg>' });
      return route.fulfill({ contentType: "text/html", body: `<style>${WF_PLACE_CARD_CSS}</style><div style="height:1400px"></div><article class="wf-place-card" style="position:relative"><button type="button" class="wf-place-card-open" aria-label="Open test venue" style="position:absolute;inset:0;z-index:0;width:100%;height:100%;opacity:0;border:0;padding:0;cursor:pointer;background:transparent"></button><div class="wf-place-card-layout" style="position:relative;z-index:1;pointer-events:none"><div class="wf-place-card-media"><div id="root" style="position:relative;overflow:hidden"></div></div><div id="card-content">Test venue</div></div></article>` });
    });
    await page.goto("https://wayfind.test/");
    assert.equal(await page.evaluate(() => window.innerWidth), width, "achieved viewport matches the tested size");
    await page.addScriptTag({ path: new URL("../node_modules/react/umd/react.development.js", import.meta.url).pathname });
    await page.addScriptTag({ path: new URL("../node_modules/react-dom/umd/react-dom.development.js", import.meta.url).pathname });
    await page.addScriptTag({ path: new URL("../node_modules/react-dom/umd/react-dom-server-legacy.browser.development.js", import.meta.url).pathname });
    await page.addScriptTag({ content: `window.partnerImageModule={};(function(exports){${partnerImage}})(partnerImageModule);window.hostPolicy={};(function(exports){${hostPolicy}})(hostPolicy);window.placePhotoMod={};(function(exports,require){${placePhoto}})(placePhotoMod,id=>hostPolicy);window.photoAnswers={};(function(exports,require){${answers}})(photoAnswers,id=>placePhotoMod);window.photoHelpers={};(function(exports,require){${helper}})(photoHelpers,id=>id.includes('placePhoto')?placePhotoMod:photoAnswers);window.creditLinkModule={};(function(exports){${creditLink}})(creditLinkModule);window.tileModule={};(function(exports,require){${tile}})(tileModule,id=>React);window.shortCreditModule={};(function(exports){${shortCredit}})(shortCreditModule);window.photoModule={};(function(exports,require){${component}})(photoModule,id=>id.includes('shortPhotoCredit')?shortCreditModule:id==='react'?React:id==='react-dom'?ReactDOM:id==='./PhotoCreditLink.js'?creditLinkModule:id==='./PhotoFallbackTile.js'?tileModule:id==='../../lib/partnerImageUrl.js'?partnerImageModule:id==='../../lib/photoAnswers.js'?photoAnswers:id.includes('imageHostPolicy')?hostPolicy:photoHelpers);window.__cardPhotoRecovery={};(function(exports,require){${recovery}})(__cardPhotoRecovery,id=>id.indexOf('photoAnswers')>=0?photoAnswers:photoHelpers);window.root=ReactDOM.createRoot(document.getElementById('root'));root.render(React.createElement(photoModule.default,{src:${JSON.stringify(source)},alt:'Test venue',style:{width:'100%',height:'100%',objectFit:'cover'}}));` });
    await page.waitForTimeout(100);
    assert.equal(photoCalls, 0, "offscreen card makes no request");
    // An SSR image may have finished loading before React listens for errors.
    // Hydrate actual completed DOM nodes and keep the successful control intact.
    await page.evaluate(async (photo) => {
      window.__earlyPhotoFailures = 0;
      window.__earlyPhotoRoots = [];
      const host = document.createElement("div");
      host.id = "pre-hydration-photos";
      document.body.appendChild(host);
      for (const [id, url] of [["default", "broken.jpg"], ["parent", "broken.jpg"], ["good", "exact.jpg"]]) {
        const box = document.createElement("div");
        box.id = "early-photo-" + id;
        box.innerHTML = '<img alt="Venue" src="https://photo.test/' + url + '">';
        host.appendChild(box);
        const before = box.querySelector("img");
        await before.decode().catch(() => {});
        box.dataset.earlyWidth = String(before.naturalWidth);
        function OwnedPhoto() {
          const [lost, setLost] = React.useState(false);
          if (lost) return React.createElement("span", { "data-parent-fallback": true }, "Venue photo unavailable");
          const onError = id === "parent" ? (event) => {
            if (event.currentTarget !== before) throw Error("Expected the hydrated image");
            window.__earlyPhotoFailures++;
            setLost(true);
          } : undefined;
          return React.createElement(photoModule.default, { src: "https://photo.test/" + url, alt: "Venue", onError });
        }
        window.__earlyPhotoRoots.push(ReactDOM.hydrateRoot(box, React.createElement(OwnedPhoto)));
      }
      // A hotel can be both the event venue and a nearby stay. Its hero
      // seeds a credited photo before the server-rendered stay card hydrates.
      const id = "ChIJCardPhotoStay0001";
      const stay = document.createElement("div");
      stay.id = "stay-photo";
      host.appendChild(stay);
      const tree = React.createElement("article", null, React.createElement(photoModule.default, { src: "/api/photo?place=" + id, alt: "Hotel" }));
      stay.innerHTML = ReactDOMServer.renderToString(tree);
      if (!stay.querySelector("[data-card-photo-request]")) throw Error("Expected a pending stay photo in the server markup");
      window.__serverStay = stay.firstElementChild;
      window.__stayErrors = [];
      photoAnswers.seedPlacePhoto(id, { ...photo, src: "/api/photo/stored/" + id + "?v=hero" });
      window.__earlyPhotoRoots.push(ReactDOM.hydrateRoot(stay, tree, { onRecoverableError: (error) => window.__stayErrors.push(error.message) }));
    }, photo);
    await page.locator('#stay-photo img[alt="Hotel"]').waitFor({ state: "attached", timeout: 3500 });
    assert.deepEqual(await page.evaluate(() => window.__stayErrors), [], "a warm photo must not cause a hydration mismatch");
    assert.ok(await page.evaluate(() => document.querySelector("#stay-photo article") === window.__serverStay), "React retained the server card");
    assert.equal(await page.locator("#stay-photo img").getAttribute("src"), "/api/photo/stored/ChIJCardPhotoStay0001?v=hero");
    assert.equal(await page.locator("#stay-photo [data-card-photo-credit] a").getAttribute("href"), photo.credit.mapsUri);
    assert.equal(photoCalls, 0, "hydration reuses the hero photo without requesting another answer");
    await page.locator('#early-photo-default [data-photo-fallback="unavailable"]').waitFor({ state: "attached", timeout: 3500 });
    assert.equal(await page.locator("#early-photo-default").getAttribute("data-early-width"), "0", "the raw photo failed before hydration");
    assert.equal(await page.locator("#early-photo-parent [data-parent-fallback]").count(), 1, "the caller's own retry or fallback receives an early failure");
    assert.equal(await page.evaluate(() => window.__earlyPhotoFailures), 1, "an early failure is reported once");
    assert.ok(Number(await page.locator("#early-photo-good").getAttribute("data-early-width")) > 0, "a completed valid image stays visible");
    await page.evaluate(() => {
      window.__earlyPhotoRoots.forEach((root) => root.unmount());
      document.getElementById("pre-hydration-photos").remove();
    });
    await page.locator("#root").scrollIntoViewIfNeeded();
    const button = page.getByRole("button", { name: "View larger photo of Test venue and photographer credit" });
    await button.waitFor();
    assert.equal(await button.evaluate((el) => el.tagName), "IMG", "photo itself opens the viewer");
    assert.equal(await page.getByText("View photo", { exact: true }).count(), 0, "no visible View photo button");
    assert.equal(photoCalls, 1);
    const thumb = await page.locator("#root > img").getAttribute("src");
    await page.evaluate(() => {
      window.parentKeyActivations = 0;
      window.parentClickActivations = 0;
      window.placeOpenActivations = 0;
      document.querySelector(".wf-place-card-open").addEventListener("click", () => window.placeOpenActivations++);
      document.body.addEventListener("click", () => window.parentClickActivations++);
      document.body.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); window.parentKeyActivations++; }
      });
    });
    const photoCenter = await button.evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await page.mouse.click(photoCenter.x, photoCenter.y);
    assert.equal(await page.evaluate(() => window.placeOpenActivations), 0, "photo pointer click must not pass through to the home card Open button");
    await page.locator("dialog[open]").waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await button.evaluate((el) => getComputedStyle(el).pointerEvents), "auto", "credited photo opts into pointer events inside the home layout");
    assert.ok(await button.evaluate((el) => { const r = el.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === el; }), "photo receives hits above the sibling Open button");
    await button.focus();
    assert.notEqual(await button.evaluate((el) => getComputedStyle(el).outlineStyle), "none", "keyboard focus is visible on the photo");
    await page.keyboard.press("Enter");
    await page.locator("dialog[open]").waitFor();
    assert.equal(await page.locator("dialog > img").getAttribute("src"), thumb);
    assert.ok(await page.getByRole("link", { name: "First Author (opens in a new tab)", exact: true }).isVisible());
    assert.ok(await page.getByRole("link", { name: "Second Author (opens in a new tab)", exact: true }).isVisible());
    assert.equal(await page.locator("dialog a[translate=no]").getAttribute("href"), photo.credit.mapsUri);
    assert.equal(photoCalls, 1, "viewer never purchases another photo");
    assert.equal(await page.evaluate(() => window.parentKeyActivations), 0, "viewer controls do not activate the enclosing card");
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("dialog").count(), 0);
    assert.ok(await button.evaluate((el) => document.activeElement === el), "closing restores focus to photo");
    await page.keyboard.press("Space");
    await page.locator("dialog[open]").waitFor();
    await page.keyboard.press("Escape");
    await button.click();
    await page.locator("dialog[open]").waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await page.evaluate(() => window.parentKeyActivations), 0);
    assert.equal(await page.evaluate(() => window.parentClickActivations), 0, "photo click does not open enclosing card");
    assert.equal(await page.evaluate(() => window.placeOpenActivations), 0, "all photo activation paths leave home place details closed");
    assert.equal(photoCalls, 1, "reopening keeps the same photo without extra API calls");
    const badge = await page.locator("[data-card-photo-credit] a").boundingBox();
    const bounds = await page.locator("#root").boundingBox();
    assert.ok(badge.x >= bounds.x && badge.x + badge.width <= bounds.x + bounds.width);
    assert.ok(badge.height <= 16, "credit remains a compact single line without box padding");
    assert.equal(await page.locator("[data-card-photo-credit] a").evaluate((el) => getComputedStyle(el).fontSize), "9.5px", "credit is the tiny on-photo line");
    const creditStyle = await page.locator("[data-card-photo-credit] a").evaluate((el) => { const s = getComputedStyle(el); return { background: s.backgroundColor, color: s.color, padding: s.padding, halo: s.textShadow }; });
    assert.equal(creditStyle.background, "rgba(0, 0, 0, 0)", "source label has no background rectangle");
    assert.equal(creditStyle.color, "rgba(255, 255, 255, 0.6)", "source label is muted white");
    assert.equal(creditStyle.padding, "0px", "source label has no box padding");
    assert.match(creditStyle.halo, /rgba\(0, 0, 0, 0\.65\)/, "credit has a soft text shadow");
    const content = await page.locator("#card-content").boundingBox();
    await page.mouse.click(content.x + content.width / 2, content.y + content.height / 2);
    assert.equal(await page.evaluate(() => window.placeOpenActivations), 1, "ordinary card content still opens place details");
    assert.equal(await page.locator("dialog").count(), 0, "ordinary card click does not open the photo viewer");
    const render = (id, alt) => page.evaluate(({ id, alt }) => {
      root.render(React.createElement(photoModule.default, { src: "/api/photo?place=" + id, alt, style: { width: "100%", height: "100%", objectFit: "cover" } }));
    }, { id, alt });
    // A retained Google photo on a linked commerce card keeps navigation on
    // the image and exposes its same-photo credit OUTSIDE the link's DOM.
    responseMode = "retained";
    await page.evaluate(() => {
      window.linkedNavigations = 0;
      root.render(React.createElement("a", { href: "#commerce", style: { pointerEvents: "auto" }, onClick: (e) => { e.preventDefault(); window.linkedNavigations++; } },
        React.createElement(photoModule.default, { src: "/api/photo/stored/ChIJCardPhotoTest0001?v=hash", inLink: true, alt: "Linked venue", style: { width: "100%", height: "100%", objectFit: "cover" } })));
    });
    const linkedCredit = page.getByRole("button", { name: "View photo and photographer credit for Linked venue", exact: true });
    await linkedCredit.waitFor();
    assert.match(lastPhotoRequest, /nospend=1/);
    assert.equal(await linkedCredit.evaluate((el) => el.closest("a, [role=link]") === null && el.parentElement === document.body), true, "credit control never nests inside a navigation target");
    const linkedPlace = await linkedCredit.evaluate((el) => {
      const img = document.querySelector("#root img");
      const c = el.getBoundingClientRect();
      const i = img.getBoundingClientRect();
      const s = getComputedStyle(el);
      return { inside: c.top >= i.top && c.bottom <= i.bottom + 1 && c.left >= i.left - 1, bg: s.backgroundColor, size: s.fontSize };
    });
    assert.equal(linkedPlace.inside, true, "linked Google credit sits inside the photo");
    assert.equal(linkedPlace.size, "9.5px", "linked Google credit is the tiny line");
    assert.equal(linkedPlace.bg, "rgba(0, 0, 0, 0)", "linked Google credit has no background chip");
    assert.equal(await page.locator("#root a a, #root a button").count(), 0, "no nested interactive links/buttons");
    await page.locator("#root > a > img").click({ position: { x: 20, y: 20 } });
    assert.equal(await page.evaluate(() => linkedNavigations), 1, "image still follows the linked card");
    const callsBeforeLinkedViewer = photoCalls;
    await linkedCredit.focus(); await page.keyboard.press("Enter");
    await page.locator("dialog[open]").waitFor();
    assert.equal(await page.locator("dialog > img").getAttribute("src"), savedSource);
    assert.ok(await page.getByRole("link", { name: "First Author (opens in a new tab)", exact: true }).isVisible());
    assert.ok(await page.getByRole("link", { name: "Second Author (opens in a new tab)", exact: true }).isVisible());
    assert.equal(photoCalls, callsBeforeLinkedViewer, "linked viewer never acquires another photo");
    assert.equal(await page.evaluate(() => linkedNavigations), 1);
    await page.keyboard.press("Escape");
    assert.ok(await linkedCredit.evaluate((el) => document.activeElement === el), "linked credit restores keyboard focus");
    responseMode = "miss";
    await render("ChIJCardPhotoFail0001", "Missing photo");
    await page.locator('[data-photo-fallback="unavailable"]').first().waitFor();
    assert.equal(await page.locator("#root > img").count(), 0);
    assert.equal(await page.locator("[data-card-photo-credit]").count(), 0);
    responseMode = "success";
    await render("ChIJCardPhotoGood0002", "Other photo");
    await page.locator('#root > img[alt="Other photo"]').waitFor();
    // Pairing: the viewer for place Good0002 shows Good0002's photo AND its own author, never the previous place's.
    await page.locator('#root > img[alt="Other photo"]').click();
    await page.locator("dialog[open]").waitFor();
    assert.equal(await page.locator("dialog > img").getAttribute("src"), "https://photo.test/ChIJCardPhotoGood0002.jpg");
    assert.ok(await page.getByRole("link", { name: "Author of ChIJCardPhotoGood0002 (opens in a new tab)", exact: true }).isVisible());
    assert.equal(await page.locator("dialog a[translate=no]").getAttribute("href"), "https://maps.google.com/photo/ChIJCardPhotoGood0002");
    // Place-id change while the viewer is OPEN: the old photo/credit pair must disappear at once.
    await render("ChIJCardPhotoGood0005", "Third photo");
    await page.locator("dialog").waitFor({ state: "detached", timeout: 5000 });
    assert.equal(await page.locator("dialog[open]").count(), 0, "changing the place closes the viewer; a stale photo/credit pair never renders under the new place");
    await page.locator('#root > img[alt="Third photo"]').waitFor();
    assert.equal(await page.locator("#root > img").getAttribute("src"), "https://photo.test/ChIJCardPhotoGood0005.jpg");
    const callsBeforeReturn = photoCalls;
    await render("ChIJCardPhotoGood0002", "Other photo again");
    await page.locator('#root > img[alt="Other photo again"]').waitFor();
    assert.equal(photoCalls, callsBeforeReturn, "returning to an already shown place reuses its photo: no second purchase");
    await render("ChIJCardPhotoFail0001", "Missing again");
    await page.locator('[data-photo-fallback="unavailable"]').first().waitFor();
    assert.equal(photoCalls, callsBeforeReturn, "a genuine no-photo place is not asked again");
    responseMode = "broken";
    const paidBeforeBroken = paidCalls;
    await render("ChIJCardPhotoBroken03", "Broken photo");
    await page.locator('[data-photo-fallback="unavailable"]').first().waitFor({ timeout: 15000 });
    assert.equal(await page.locator("#root > img").count(), 0);
    assert.equal(await page.locator("[data-card-photo-credit]").count(), 0);
    await page.waitForTimeout(7000);
    assert.equal(paidCalls, paidBeforeBroken + 1, "image failures never retry the PAID photo request");
    assert.equal(photoCalls, callsBeforeReturn + 3, "a persistently broken image: 1 request + exactly 2 free (nospend) recovery re-asks, then stop, no loop");
    assert.match(lastPhotoRequest, /nospend=1/, "recovery re-asks are nospend (can never buy)");
    // A saved photo whose image load blips once must recover on its own, never landing on "Photo unavailable".
    responseMode = "stored-blip";
    storedFailures.set("/api/photo/stored/ChIJCardPhotoBlip0007", 1);
    const paidBeforeBlip = paidCalls;
    await render("ChIJCardPhotoBlip0007", "Blip photo");
    await page.locator('#root > img[alt="Blip photo"]').waitFor();
    const blipSeen = await page.evaluate(async () => { for (let i = 0; i < 80; i++) { const img = document.querySelector("#root > img"); if (img && img.complete && img.naturalWidth > 0) return img.getAttribute("src"); if (document.querySelector('[data-photo-fallback="unavailable"]')) return "UNAVAILABLE"; await new Promise((r) => setTimeout(r, 100)); } return "TIMEOUT"; });
    assert.match(blipSeen, /^\/api\/photo\/stored\/ChIJCardPhotoBlip0007\?v=blip&retry=1$/, "the same saved photo reloads after a blip (got " + blipSeen + ")");
    assert.equal(paidCalls, paidBeforeBlip + 1, "blip recovery took no paid request");
    // A photo re-saved under a new version while the tab was open: the card picks up the new version.
    responseMode = "resaved"; resavedVersion = "old";
    await render("ChIJCardPhotoResave08", "Resaved photo");
    await page.locator('#root > img[alt="Resaved photo"]').waitFor();
    await page.evaluate(async () => { for (let i = 0; i < 50; i++) { const img = document.querySelector("#root > img"); if (img && img.complete && img.naturalWidth > 0) return; await new Promise((r) => setTimeout(r, 100)); } });
    resavedVersion = "new";
    await render("ChIJCardPhotoBlip0007", "Blip photo again");
    await page.locator('#root > img[alt="Blip photo again"]').waitFor();
    await render("ChIJCardPhotoResave08", "Resaved photo again"); // remount: the kept answer still says v=old
    // Blink may retain the already decoded old image across remounts, even
    // with routing/HTTP caching disabled. Force a fresh stale-version request
    // only in that case so this fixture actually exercises its intended 404.
    await page.locator('#root > img[alt="Resaved photo again"]').waitFor();
    await page.evaluate(() => {
      const img = document.querySelector('#root > img[alt="Resaved photo again"]');
      if (img?.complete && img.naturalWidth > 0 && img.getAttribute("src") === "/api/photo/stored/ChIJCardPhotoResave08?v=old") img.src += "&stale_probe=1";
    });
    const resavedSeen = await page.evaluate(async () => { for (let i = 0; i < 80; i++) { const img = document.querySelector("#root > img"); if (img && img.complete && img.naturalWidth > 0 && img.getAttribute("src").includes("v=new")) return img.getAttribute("src"); if (document.querySelector('[data-photo-fallback="unavailable"]')) return "UNAVAILABLE"; await new Promise((r) => setTimeout(r, 100)); } return "TIMEOUT"; });
    assert.equal(resavedSeen, "/api/photo/stored/ChIJCardPhotoResave08?v=new", "a re-saved photo is picked up instead of 'Photo unavailable'");
    assert.equal(staleVersionRejects, 1, "the stale version really returned 404 before recovery, including a decoded-image cache hit");
    // Temporary refusal (budget/quota): one delayed retry recovers; a persistent refusal stops after exactly 2 requests.
    await page.clock.install();
    responseMode = "denied-once";
    const base = photoCalls;
    await render("ChIJCardPhotoTemp0004", "Temp photo");
    await page.locator('[data-photo-fallback="unavailable"]').first().waitFor();
    assert.equal(photoCalls, base + 1);
    await page.clock.fastForward(25000);
    await page.locator('#root > img[alt="Temp photo"]').waitFor();
    assert.equal(photoCalls, base + 2, "temporary failure recovered with exactly one delayed retry");
    responseMode = "always-denied";
    await render("ChIJCardPhotoDown0006", "Down photo");
    await page.locator('[data-photo-fallback="unavailable"]').first().waitFor();
    await page.clock.fastForward(25000);
    await page.clock.fastForward(25000);
    await page.clock.fastForward(25000);
    await page.waitForTimeout(100);
    assert.equal(photoCalls, base + 4, "exhausted retries: 2 requests for a persistently refused place, then none, no loop");
    // Owner 2026-11-23: seeded GoWayfind photos render synchronously on frame 1 (even offscreen) with 0 /api/photo calls and intact credits.
    const SEEDED_G = "ChIJCardPhotoSeededG001";
    const SEEDED_CC = "ChIJCardPhotoSeededCC02";
    const callsBeforeSeeded = photoCalls;
    await page.evaluate(({ gId, ccId }) => {
      window.photoAnswers.seedPlacePhoto(gId, {
        src: "/api/photo/stored/" + gId + "?v=" + "a".repeat(64),
        source: "google",
        credit: { name: "Seeded Photog", mapsUri: "https://maps.google.com/?cid=seed1", authors: [{ name: "Seeded Photog", uri: "https://maps.google.com/contrib/seed1" }] },
      });
      window.photoAnswers.seedPlacePhoto(ccId, {
        src: "/place-photos/batch-1/seeded.jpg",
        source: "licensed",
        credit: { name: "Seeded CC Author", uri: "https://commons.wikimedia.org/wiki/File:Seeded.jpg", license: "cc-by-sa-4.0" },
      });
      window.scrollTo(0, 0);
      root.render(React.createElement("div", null,
        React.createElement(photoModule.default, { src: "/api/photo/stored/" + gId + "?v=" + "a".repeat(64), alt: "Seeded Google", style: { width: "100%", height: "100%", objectFit: "cover" } }),
        React.createElement(photoModule.default, { src: "/api/photo?place=" + ccId + "&w=640&nospend=1", alt: "Seeded CC", style: { width: "100%", height: "100%", objectFit: "cover" } }),
      ));
    }, { gId: SEEDED_G, ccId: SEEDED_CC });
    await page.locator('#root img[alt="Seeded Google"]').waitFor();
    await page.locator('#root img[alt="Seeded CC"]').waitFor();
    assert.equal(photoCalls, callsBeforeSeeded, "seeded GoWayfind Google + CC photos render immediately offscreen with 0 /api/photo network calls");
    assert.ok((await page.locator('[data-card-photo-credit] a[translate="no"]').textContent()).includes("Google Maps"), "seeded Google photo keeps required Google Maps credit");
    assert.ok((await page.locator('[data-card-photo-credit] a').allTextContents()).some((t) => t.includes("Seeded CC Author · CC BY-SA 4.0")), "seeded CC photo keeps formatted CC credit");
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log("test-card-photo-viewer: Chromium 390/768/1440 passed: home overlay hit testing, ordinary card click, photo click/Enter/Space, visible focus and restoration, compact credit, same image, all authors, source link, shared photo reuse, credit stays with its own photo across place changes, seeded frame-1 zero-API-call rendering, temporary-failure recovery, bounded retries");
} finally { await browser.close(); }
