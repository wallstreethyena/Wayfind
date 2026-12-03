// The required rendered UI gate invokes this with --require-browser.
// Collection pages keep their titles and actions without the photo intro.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { launchChromium, launchRequiredChromium, resolvePlaywright } from "./lib/synthetic/chromium.mjs";
import { INTENT_PAGES } from "../lib/intentPages.js";
import { editorialIntentHeader } from "../lib/collectionHeader.js";
import { areaSeasonalContext } from "../lib/areaSeasonalContext.js";
import { activityHref } from "../lib/dateInvite.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const { default: Ranked } = await loadComponent(path.join(root, "app/components/RankedExperiencePage.js"), root);
const { default: Hero, editorialHeroCss } = await loadComponent(path.join(root, "app/components/EditorialLandingHero.js"), root);
const evidence = path.join(root, "artifacts/editorial-hero-layout");
mkdirSync(evidence, { recursive: true });

// Artwork still serves the experience cards and sharing surfaces. Read all
// scanlines to catch truncated posters that pass a dimensions check.
const images = [...new Set(Object.values(INTENT_PAGES).flatMap(({ art, card }) => [art, card.art]).map((src) => src.split("?")[0]))];
for (const src of images) {
  const file = path.join(root, "public", src);
  assert.ok(existsSync(file), src);
  const { info } = await sharp(file, { failOn: "warning" }).raw().toBuffer({ resolveWithObject: true });
  assert.ok(info.width > 0 && info.height > 0, `${src}: every pixel decodes`);
}
const poster = readFileSync(path.join(root, "public", INTENT_PAGES["date-night"].art.split("?")[0]));
await assert.rejects(sharp(poster.subarray(0, Math.floor(poster.length / 2)), { failOn: "warning" }).raw().toBuffer(), undefined, "truncated poster must fail");
assert.ok(activityHref("dinner", "Parrish", { lat: 27.5878, lng: -82.4251 }).startsWith("/date-night?city=Parrish&lat="), "invitation preserves destination and location");

const shareButton = React.createElement("button", { type: "button" }, "Share this list");
const fixtures = Object.keys(INTENT_PAGES).flatMap((intent) => ["Parrish", "Lauderdale-by-the-Sea"].map((city) => {
  const { title, deck } = editorialIntentHeader(intent, city, areaSeasonalContext(city, "summer"));
  return {
    name: city === "Parrish" ? intent : `${intent}-long-city`,
    prefix: "wf-intent-editorial",
    title,
    deck,
    action: "Share this list",
    result: "Places near you",
    picks: [],
    html: renderToStaticMarkup(React.createElement(Ranked, {
      titleTop: title,
      subtitle: deck,
      actionSlot: shareButton,
    }, React.createElement("h2", null, "Places near you"))),
  };
}));

for (const prefix of ["wf-beach-premium", "wf-eat-premium", "wf-experience-editorial", "wf-surprise-editorial"]) {
  const title = "Find your next spot in Lauderdale-by-the-Sea";
  const deck = "Browse the places and see what each one offers before you go.";
  const action = prefix === "wf-eat-premium" ? "Browse cuisines" : "See the picks";
  const picks = ["wf-beach-premium", "wf-eat-premium"].includes(prefix) ? [
    { label: "First choice", name: "A real place" },
    { label: "Another idea", name: "A second place" },
  ] : [];
  fixtures.push({
    name: prefix,
    prefix,
    title,
    deck,
    action,
    picks,
    html: `<style>${editorialHeroCss(prefix)}</style>` + renderToStaticMarkup(React.createElement(Hero, {
      prefix,
      headline: title,
      dekBody: deck,
      quickTitle: "Quick picks",
      quickPicks: picks,
      actionSlot: React.createElement("a", { href: "#picks" }, action),
      trustLines: ["Ranked using available evidence.", "No paid placement."],
    })),
  });
}

const required = process.argv.includes("--require-browser");
const executablePath = process.argv.find((arg) => arg.startsWith("--browser="))?.slice(10);
const browser = executablePath
  ? await (await resolvePlaywright()).launch({ executablePath })
  : required ? await launchRequiredChromium() : await launchChromium();
if (!browser) {
  console.log(`test-editorial-hero-layout: ${images.length} images fully decoded; BROWSER CHECK NOT RUN — required CI verifies the header`);
  process.exit(0);
}

const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.route("**/*", async (route) => {
  const url = new URL(route.request().url());
  const file = path.join(root, "public", decodeURIComponent(url.pathname));
  if (url.hostname === "layout.wayfind.test" && existsSync(file)) await route.fulfill({ path: file });
  else await route.abort();
});

async function mount(fixture, width) {
  await page.setViewportSize({ width, height: 844 });
  // The header owns its containment without a global box-sizing reset.
  await page.setContent(`<!doctype html><html><head><base href="https://layout.wayfind.test/">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <style>body{margin:0;background:#040810;color:white;font:16px Arial,sans-serif;--wf-sans:Arial,sans-serif}button{font:inherit;padding:10px 16px;min-height:44px;max-width:100%}</style>
    </head><body>${fixture.html}</body></html>`);
  await page.waitForFunction(() => [...document.images].every((img) => img.complete));
}

function measure({ prefix, action, result }) {
  return page.evaluate(({ prefix, action, result }) => {
    const selector = (part) => `.${prefix}-${part}`;
    const header = document.querySelector(selector("wrap"));
    const panel = header?.querySelector(selector("panel"));
    const rect = (element) => {
      if (!element) return null;
      const { x, y, width, height, right, bottom } = element.getBoundingClientRect();
      return { x, y, width, height, right, bottom };
    };
    const visible = (element) => element.getBoundingClientRect().height > 0
      && getComputedStyle(element).visibility !== "hidden";
    const headings = [...document.querySelectorAll("h1")].filter(visible);
    const deck = panel?.querySelector(selector("dek"));
    const control = [...header?.querySelectorAll("button, a[href]") || []].find((element) => (
      visible(element) && element.textContent.trim() === action
    ));
    const brand = header?.querySelector(`${selector("brand")} img`);
    const back = header?.querySelector(selector("back"));
    const results = result ? [...document.querySelectorAll("h2")].find((item) => item.textContent.trim() === result) : null;
    return {
      viewport: innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      header: rect(header),
      panel: rect(panel),
      background: panel ? getComputedStyle(panel).backgroundColor : null,
      backgroundImage: panel ? getComputedStyle(panel).backgroundImage : null,
      shadow: panel ? getComputedStyle(panel).boxShadow : null,
      oldIntro: Boolean(header?.querySelector([selector("hero"), selector("media"), selector("image-copy")].join(", "))),
      images: [...header?.querySelectorAll("img") || []].filter((image) => image !== brand).length,
      brandLoaded: Boolean(brand?.naturalWidth),
      backHref: back?.getAttribute("href"),
      headings: headings.map((heading) => ({ text: heading.textContent.trim(), ...rect(heading) })),
      deck: deck ? { text: deck.textContent.trim(), ...rect(deck) } : null,
      action: rect(control),
      picks: [...panel?.querySelectorAll(selector("pick")) || []].filter(visible).map((pick) => ({
        label: pick.querySelector(selector("pick-label"))?.textContent.trim(),
        name: pick.querySelector(selector("pick-name"))?.textContent.trim(),
      })),
      results: rect(results),
    };
  }, { prefix, action, result });
}

function validate(metrics, fixture, width) {
  assert.equal(metrics.viewport, width, "achieved viewport");
  assert.ok(!metrics.oldIntro && metrics.images === 0, "removed photo intro must not render");
  assert.ok(metrics.header?.height > 0 && metrics.panel?.height > 0, "header and its content render");
  assert.equal(metrics.background, "rgba(0, 0, 0, 0)", "the heading sits on the page background");
  assert.equal(metrics.backgroundImage, "none", "the heading has no decorative background");
  assert.equal(metrics.shadow, "none", "the heading has no raised card");
  assert.equal(metrics.headings.length, 1, "exactly one visible page heading");
  assert.equal(metrics.headings[0].text, fixture.title, "page title survives");
  assert.equal(metrics.deck?.text, fixture.deck, "page description survives");
  assert.ok(metrics.action?.height > 0, "collection action stays visible");
  assert.deepEqual(metrics.picks, fixture.picks, "quick picks remain visible");
  assert.ok(metrics.brandLoaded && metrics.backHref === "/", "navigation and wordmark survive");
  assert.ok(metrics.scrollWidth <= width + 1, "page stays inside the viewport");
  const visibleItems = [metrics.header, metrics.panel, ...metrics.headings, metrics.deck, metrics.action];
  for (const item of visibleItems) {
    assert.ok(item.width > 0 && item.x >= -1 && item.right <= width + 1, "header content stays inside the viewport");
  }
  if (fixture.result) {
    assert.ok(metrics.results?.height > 0 && metrics.results.y >= metrics.header.bottom - 1, "collection results follow the heading");
  }
  if (!fixture.picks.length) {
    assert.ok(metrics.action.y - metrics.deck.bottom < 80, "no large gap between the description and its action");
  }
}

const measurements = [];
try {
  for (const fixture of fixtures) {
    for (const width of [320, 390, 430, 768, 1024, 1440]) {
      await mount(fixture, width);
      const metrics = await measure(fixture);
      try {
        validate(metrics, fixture, width);
      } catch (error) {
        throw new Error(`${fixture.name}/${width}: ${error.message}`, { cause: error });
      }
      measurements.push({ fixture: fixture.name, width, ...metrics });
      if ((width === 390 && ["best-of", "date-night", "family", "hidden-gems"].includes(fixture.name)) || (width === 1440 && fixture.name === "best-of")) {
        await page.screenshot({ path: path.join(evidence, `${fixture.name}-${width}.png`), fullPage: true });
      }
    }
  }

  const bestOf = fixtures.find((fixture) => fixture.name === "best-of");
  await mount(bestOf, 1440);
  await page.locator(".wf-intent-editorial-panel").evaluate((panel) => {
    const intro = document.createElement("section");
    intro.className = "wf-intent-editorial-hero";
    intro.innerHTML = '<div class="wf-intent-editorial-media"><img alt=""></div>';
    panel.before(intro);
  });
  const restoredIntro = await measure(bestOf);
  assert.throws(() => validate(restoredIntro, bestOf, 1440), /removed photo intro/, "the old layout must fail");

  await mount(bestOf, 390);
  await page.getByRole("button", { name: bestOf.action }).evaluate((button) => button.remove());
  const missingAction = await measure(bestOf);
  assert.throws(() => validate(missingAction, bestOf, 390), /collection action stays visible/, "a missing share button must fail");

  writeFileSync(path.join(evidence, "measurements.json"), JSON.stringify(measurements, null, 2));
  console.log(`test-editorial-hero-layout: OK — ${images.length} images fully decoded; ${fixtures.length} rendered variants, ${measurements.length} viewport cases, 3 negative controls`);
} finally {
  await browser.close();
}
