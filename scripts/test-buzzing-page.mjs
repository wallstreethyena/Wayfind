// Render the public route with a local cache fixture. No providers or paid jobs.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { FIELD_GUIDES } from "../lib/fieldGuideIndex.js";
import { siteTodayStr } from "../lib/siteTime.js";
import { guideHero } from "../lib/guideHero.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const entry = path.join(root, "app/buzzing/page.js");
const { default: Page } = await loadComponent(entry, root, {
  // Plain Node requires the extension on Next's navigation entry.
  sourceOverrides: new Map([[entry, readFileSync(entry, "utf8").replace('"next/navigation"', '"next/navigation.js"')]]),
});
process.env.WAYFIND_GROK_BUZZ_ENABLED = "1";
process.env.SUPABASE_URL = "https://cache.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "local-fixture";

// X post IDs encode creation time. Keep the ready fixture inside the public citation window.
const postTime = Date.parse(siteTodayStr() + "T12:00:00Z");
const firstPostId = (BigInt(postTime) - 1288834974657n) << 22n;
const items = [1, 2, 3].map((id) => ({
  placeId: "fixture" + id, href: "/p/fixture" + id, name: "Florida venue " + id, town: "Tampa",
  address: id + " Bay St, Tampa, FL 33602", mapsUrl: "https://www.google.com/maps/search/?api=1&query=fixture" + id,
  photo: "/fixture-" + id + ".jpg", citations: ["https://x.com/fixture/status/" + (firstPostId + BigInt(id))],
}));
const requests = [];
let cached = [];
globalThis.fetch = async (url) => {
  requests.push(String(url));
  return Response.json([{ payload: { items: cached } }]);
};

async function render() {
  return new JSDOM(renderToStaticMarkup(await Page())).window.document;
}

for (const count of [0, 2]) {
  cached = items.slice(0, count);
  const doc = await render();
  assert.equal(doc.querySelector("h1")?.textContent, "Buzzing now in Florida");
  assert.equal(doc.defaultView.getComputedStyle(doc.querySelector("h1")).color, "rgb(241, 245, 249)", "the title uses the light collection heading on the dark canvas");
  assert.ok(doc.querySelector('button[aria-label^="Share"]'));
  assert.match(doc.querySelector("h2")?.textContent || "", /Wayfind.*field guides/);
  assert.equal(doc.querySelectorAll('.wf-rail, script[type="application/ld+json"]').length, 0);
  assert.ok(doc.querySelector('a[href="/florida-events"]'));
  const cards = [...doc.querySelectorAll('a[href^="/guides/"]')];
  assert.ok(cards.length >= 3, "there are three distinct editorial destinations to explore");
  assert.equal(new Set(cards.map((a) => a.href)).size, cards.length);
  for (const card of cards) {
    const slug = card.getAttribute("href").split("/").pop();
    const image = guideHero(slug);
    assert.equal(card.querySelector("h3").textContent, FIELD_GUIDES[slug].title);
    assert.equal(image.kind, "documentary");
    assert.equal(card.querySelector("img").getAttribute("src"), image.src);
    assert.ok(existsSync(path.join(root, "public", image.src)));
    const article = card.closest("article");
    assert.ok(article.querySelector(`a[href="${image.source}"]`)?.textContent.includes(image.credit));
    assert.ok(article.querySelector(`a[href="${image.licenseUrl}"]`)?.textContent.includes(image.license));
  }
}
cached = items;
const ready = await render();
assert.equal(ready.querySelectorAll('[data-rail="buzzing-picks"] .wf-place-card').length, items.length);
assert.equal(ready.querySelectorAll('a[href^="/guides/"]').length, 0);
assert.ok(ready.querySelector('button[aria-label="Next places"]'));
assert.equal(ready.querySelectorAll('details a[href^="https://x.com/"]').length, items.length);
assert.equal(JSON.parse(ready.querySelector('script[type="application/ld+json"]').textContent).itemListElement.length, items.length);
delete process.env.WAYFIND_GROK_BUZZ_ENABLED;
await assert.rejects(Page, /404/);
assert.equal(requests.length, 3);
assert.ok(requests.every((url) => url.startsWith("https://cache.test/rest/v1/wf_grok_buzz?")));
console.log("test-buzzing-page: OK (empty, sub-threshold, ready, disabled; guide images, credits, rail, sources and cache-only reads)");
