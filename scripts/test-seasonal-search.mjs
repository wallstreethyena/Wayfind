import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { SEASONAL_SEARCH_HUBS, seasonalSearchHub, seasonalSearchSections, seasonalHubsForGuide } from "../lib/seasonalSearch.js";
import { GUIDES } from "../lib/guides.js";

const root = process.cwd();
const { default: Hub, seasonalSearchMetadata } = await loadComponent(path.join(root, "app/components/SeasonalSearchHub.js"), root);
// 2026-11-27: fifth hub, Valentine's Day in Florida (lib/valentines.js page).
assert.equal(SEASONAL_SEARCH_HUBS.length, 5);
assert.equal(new Set(SEASONAL_SEARCH_HUBS.map((h) => h.slug)).size, 5);
assert.equal(seasonalSearchHub("missing"), null);
assert.throws(() => seasonalSearchMetadata("missing"));
assert.throws(() => seasonalSearchSections(SEASONAL_SEARCH_HUBS[0], ""));
for (const hub of SEASONAL_SEARCH_HUBS) {
  const metadata = seasonalSearchMetadata(hub.slug);
  assert.equal(metadata.alternates.canonical, "https://www.gowayfind.com/" + hub.slug);
  assert.equal(metadata.robots.index, true);
  assert.equal(metadata.openGraph.url, metadata.alternates.canonical);
  const html = renderToStaticMarkup(React.createElement(Hub, { slug: hub.slug, today: "2026-10-09" }));
  assert.equal((html.match(/<h1\b/g) || []).length, 1, hub.slug + " has one rendered H1");
  assert.ok(html.includes(hub.intro.replace(/'/g, "&#x27;")), hub.slug + " has crawlable introduction");
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const collection = schema["@graph"].find((item) => item["@type"] === "CollectionPage");
  assert.equal(collection.url, metadata.alternates.canonical);
  for (const section of seasonalSearchSections(hub, "2026-10-09")) {
    assert.ok(html.includes('id="' + section.id + '"'));
    for (const link of section.links) {
      const attr = link.href.replace(/&/g, "&amp;");
      assert.ok(html.includes('href="' + attr + '"'), "visible link: " + link.href);
      if (link.sponsored) {
        // 2026-10-21: ticket links only via the tracked redirect, from the registry.
        assert.match(link.href, /^\/api\/commerce\/go\?provider=undercover_tourist&offer=\d+&surface=seasonal_hub&content=[a-z0-9-]+$/, "tracked ticket link: " + link.href);
        assert.ok(html.includes('href="' + attr + '" rel="sponsored nofollow noopener"'), "sponsored rel: " + link.href);
        assert.ok(!collection.mainEntity.itemListElement.some((item) => item.url.includes("/api/commerce/go")), "no redirect in schema");
        assert.ok(html.includes("Some links on this page and in our guides are affiliate links"), hub.slug + " discloses on-page affiliate links");
      }
      if (link.href.startsWith("/guides/")) {
        const slug = link.href.slice(8);
        assert.ok(GUIDES[slug] || existsSync(path.join(root, "app", link.href, "page.js")), "real guide: " + slug);
      }
    }
  }
  const future = renderToStaticMarkup(React.createElement(Hub, { slug: hub.slug, today: "2027-02-01" }));
  for (const section of hub.sections) for (const link of section.links) {
    if (link.endsOn && link.endsOn < "2027-02-01") assert.ok(!future.includes('href="' + link.href.replace(/&/g, "&amp;") + '"'), "expired edition removed: " + link.href);
  }
  assert.ok(!future.includes("countdown to 2027"), "expired NYE announcement is not promoted");
}
const sponsoredCount = (slug) => SEASONAL_SEARCH_HUBS.find((h) => h.slug === slug).sections.flatMap((s) => s.links).filter((l) => l.sponsored).length;
assert.equal(sponsoredCount("fall-in-florida"), 2, "fall hub ticket links");
assert.equal(sponsoredCount("halloween-in-florida"), 1, "halloween hub drops the ended event tickets and keeps the still live park admission link");
const fall = SEASONAL_SEARCH_HUBS[0];
assert.ok(seasonalSearchSections(fall, "2026-11-30")[0].links.some((l) => l.href.includes("fall-festivals")));
assert.ok(!seasonalSearchSections(fall, "2026-12-01")[0].links.some((l) => l.href.includes("fall-festivals")));
const fallLinksOnNov30 = seasonalSearchSections(fall, "2026-11-30").flatMap((section) => section.links);
assert.ok(!fallLinksOnNov30.some((link) => link.href === "/guides/florida-thanksgiving-weekend-2026"), "Thanksgiving weekend guide leaves the fall hub on November 30");
assert.ok(!fallLinksOnNov30.some((link) => link.href === "/guides/fall-events-orlando-2026"), "Orlando fall guide leaves the fall hub on November 30");
assert.ok(seasonalHubsForGuide("florida-holiday-nights-out-2026").some((h) => h.slug === "christmas-in-florida"));
assert.equal(seasonalHubsForGuide("unrelated-guide").length, 0);
const sitemap = readFileSync("app/sitemap.js", "utf8");
assert.match(sitemap, /SEASONAL_SEARCH_HUBS\.map/);
assert.match(sitemap, /return \[\.\.\.core, \.\.\.seasonal,/);
for (const file of ["app/layout.js", "app/guides/page.js", "app/guides/[slug]/page.js"]) assert.match(readFileSync(file, "utf8"), /<SeasonalSearchNav[\s/>]/);
// 2026-12-16: dated guides people search now lead the sitewide footer, and only while current.
const { footerGuides, FOOTER_GUIDE_LEADS, FOOTER_GUIDE_COUNT } = await import("../lib/footerGuides.js");
for (const lead of FOOTER_GUIDE_LEADS) assert.ok(GUIDES[lead.slug] && GUIDES[lead.slug].endsOn, "footer lead is a real guide with a last day: " + lead.slug);
const decFooter = footerGuides(GUIDES, "2026-12-16");
assert.deepEqual(decFooter.slice(0, 2).map((g) => g.slug), FOOTER_GUIDE_LEADS.map((g) => g.slug));
assert.equal(decFooter.length, FOOTER_GUIDE_LEADS.length + FOOTER_GUIDE_COUNT);
assert.equal(new Set(decFooter.map((g) => g.slug)).size, decFooter.length, "no guide twice in the footer");
assert.ok(!footerGuides(GUIDES, "2027-01-31").some((g) => FOOTER_GUIDE_LEADS.some((l) => l.slug === g.slug)), "an ended lead leaves the footer");
assert.match(readFileSync("app/layout.js", "utf8"), /footerGuides\(GUIDES\)\.map\(/);
console.log("PASS: five rendered seasonal hubs, real guide destinations, canonical/schema parity, expiration boundaries and discovery links");
