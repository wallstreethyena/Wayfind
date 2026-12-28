#!/usr/bin/env node
// Exercise the published guide catalog and the server-rendered visitor copy.
// No network or credentials are used.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { GUIDES } from "../lib/guides.js";
import { FIELD_ARTICLES, STRAWBERRY_FESTIVAL_ARTICLE } from "../lib/floridaFieldArticles.js";
import { FIELD_IMAGES } from "../lib/fieldGuideImages.js";
import { resolveInternalHref } from "../lib/internalHref.js";
import { guideHero, GUIDE_IMAGE_BRIEFS } from "../lib/guideHero.js";
import { guideImageProblems } from "../lib/guideImagePolicy.js";
import { guideRegions } from "../lib/guideIndex.js";
import { currentGuides, isGuidePast } from "../lib/guideLifecycle.js";
import { buildSearchCatalog } from "../lib/searchCatalog.js";
import { guideCardPhoto } from "../lib/guideCardPhoto.js";
import { resolveGuideHeroSource } from "../lib/heroSource.js";
import { heroCardModel } from "../lib/heroCard.js";
import { SITE_URL } from "../lib/site.js";
import { loadComponent } from "./lib/jsxLoad.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const guidePage = path.join(root, "app/guides/[slug]/page.js");
const route = await loadComponent(guidePage, root, { sourceOverrides: new Map([
  [guidePage, readFileSync(guidePage, "utf8").replace('from "next/navigation"', 'from "next/navigation.js"')],
]) });
const components = await loadComponent(path.join(root, "app/components/FloridaFieldArticle.js"), root);
const docs = buildSearchCatalog({ today: "2026-11-30" });
const hub = guideRegions(currentGuides(GUIDES, "2026-11-30")).flatMap((group) => group.guides);
const places = [
  ["angell-phelps-chocolate-daytona-beach", "has ended its guided tours"],
  ["la-segunda-bakery-ybor-seminole-heights", "5150 N. Florida Avenue"],
  ["black-point-wildlife-drive-merritt-island", "did not establish that Black Point was open"],
  ["ding-darling-wildlife-drive-sanibel", "except Friday"],
  ["john-gorrie-museum-apalachicola", "46 Sixth Street"],
  ["gainesville-hawthorne-state-trail-boulware-springs", "mile 1.8"],
  ["renningers-mount-dora-antique-flea-market", "Friday office hours are for market business"],
  ["kermits-key-lime-pie-key-west", "200 Elizabeth Street"],
  ["st-augustine-lighthouse-with-kids", "44 inches"],
  ["apollo-beach-manatee-viewing-center", "6990 Dickman"],
  ["tampa-gasparilla-parades-2027", "333 S. Franklin"],
  ["sarasota-bradenton-spring-training", "2700 12th"],
  ["jupiter-west-palm-beach-spring-training", "4751 Main"],
  ["tampa-bay-holiday-planner-december-2-2026", "215 Sydney Washer Road"],
];
assert.deepEqual(Object.keys(FIELD_ARTICLES).sort(), places.map(([slug]) => slug).sort());
assert.deepEqual(Object.keys(GUIDES).filter((s) => GUIDES[s].fieldArticle).sort(), Object.keys(FIELD_ARTICLES).sort());
function page(element) { return new JSDOM(renderToStaticMarkup(element)).window.document; }

function verifyPhoto(document, image) {
  const figure = document.querySelector("figure[data-full-frame]");
  assert.ok(figure, "the complete documentary photograph must be displayed");
  const img = figure.querySelector("img");
  assert.equal(img.getAttribute("src"), image.src);
  assert.equal(img.alt, image.alt);
  assert.equal(img.width, image.width);
  assert.equal(img.height, image.height);
  assert.ok(figure.textContent.includes(image.caption));
  assert.ok([...figure.querySelectorAll("a")].some((a) => a.href === image.source && a.textContent.includes(image.credit)));
  assert.ok([...figure.querySelectorAll("a")].some((a) => a.href === image.licenseUrl && a.textContent.includes(image.license)));
}

function verifyArticle(document, article) {
  for (const [heading, ...paragraphs] of article.sections) {
    assert.ok([...document.querySelectorAll("h2, h3")].some((h) => h.textContent === heading));
    for (const text of paragraphs) assert.ok([...document.querySelectorAll("p")].some((p) => p.textContent === text));
  }
  for (const [name, value] of article.facts) {
    const fact = [...document.querySelectorAll("dt")].find((dt) => dt.textContent === name);
    assert.equal(fact?.nextElementSibling?.textContent, value);
  }
  const seenFinal = new Set();
  for (const [label, href] of [...article.sources, ...article.related, ["Find the starting point on a map", article.directions]]) {
    // Internal data hrefs render at their FINAL address (a raw /places/<id> is a 308 hop), and two
    // entries that resolve to the same address render once (the first label wins).
    const final = resolveInternalHref(href);
    const repeat = seenFinal.has(final);
    seenFinal.add(final);
    assert.ok([...document.querySelectorAll("a")].some((a) => a.getAttribute("href") === final && (repeat || a.textContent === label)), label);
  }
  if (article.byline) {
    assert.ok([...document.querySelectorAll('a[href="/editorial-policy"]')].some((a) => a.textContent === article.byline));
  } else {
    assert.ok(document.querySelector('a[href="/about"]').textContent.includes("Gabriel Pereira"));
  }
  if (article.disclosure) {
    assert.equal(document.querySelector("[data-editorial-disclosure] strong")?.textContent, article.disclosure);
  }
  assert.ok(!/Private editorial review|Editorial handoff|Proposed byline|Publication gate/i.test(document.body.textContent));
}

for (const [slug, decision] of places) {
  const guide = GUIDES[slug], article = FIELD_ARTICLES[slug], image = guideHero(slug);
  const expectedUrl = SITE_URL + "/guides/" + slug;
  assert.equal(docs.filter((doc) => doc.href === "/guides/" + slug).length, 1);
  assert.equal(hub.filter((g) => g.slug === slug).length, 1);
  assert.deepEqual(guideImageProblems(image, GUIDE_IMAGE_BRIEFS[slug]), []);
  assert.equal(guideCardPhoto({ slug }).src, image.src);
  assert.equal(guideCardPhoto({ slug }).fullFrame, true);
  assert.equal(readFileSync(path.join(root, "public", image.src)).length, image.bytes);
  const params = { slug };
  assert.ok(route.generateStaticParams().some((entry) => entry.slug === slug));
  const meta = await route.generateMetadata({ params });
  assert.equal(meta.alternates.canonical, expectedUrl);
  assert.equal(meta.title, guide.seoTitle + " | Wayfind");
  assert.equal(meta.openGraph.title, guide.seoTitle);
  assert.equal(meta.robots.index, !isGuidePast(guide));
  const dom = page(await route.default({ params }));
  assert.equal(dom.querySelectorAll("h1").length, 1);
  assert.equal(dom.querySelector("h1").textContent, guide.title);
  assert.ok(dom.body.textContent.includes(decision), slug);
  const heroAction = dom.querySelector('[data-guide-conversion="hero"]');
  if (isGuidePast(guide)) assert.notEqual(heroAction?.getAttribute("href"), guide.officialAction.href);
  else assert.equal(heroAction?.getAttribute("href"), guide.officialAction.href);
  assert.ok(dom.body.textContent.includes("may earn a commission"));
  const ld = [...dom.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent));
  const schema = ld.find((item) => item["@type"] === "Article");
  assert.equal(schema.mainEntityOfPage, expectedUrl);
  assert.equal(schema.image.url, SITE_URL + image.src);
  assert.equal(schema.author.name, article.byline || "Gabriel Pereira");
  assert.equal(schema.author["@type"], article.byline ? "Organization" : "Person");
  assert.equal(ld.find((s) => s["@type"] === "BreadcrumbList").itemListElement.at(-1).item, expectedUrl);
  assert.ok(schema.datePublished.startsWith(guide.published));
  const anchors = [...dom.querySelectorAll('nav[aria-label="In this guide"] a')];
  assert.equal(anchors.length, article.sections.length + 3);
  for (const anchor of anchors) assert.ok(dom.getElementById(anchor.hash.slice(1)));
  if (slug === "sarasota-bradenton-spring-training") {
    const firstScreen = Object.fromEntries([...dom.querySelectorAll(".wf-event-fact")].map(row =>
      [row.querySelector("dt").textContent, row.querySelector("dd").textContent]));
    assert.match(firstScreen.When, /Both home openers start at 1:05 p\.m\. Eastern on Friday, February 19, 2027/);
    assert.match(firstScreen.Cost, /Each game requires its own ticket/);
    const visit = dom.querySelector("#visit-facts");
    assert.match(visit.textContent, /Atlanta Braves at Baltimore Orioles, 1:05 p\.m\. Eastern\. Ed Smith Stadium, 2700 12th Street, Sarasota, FL 34237/);
    assert.match(visit.textContent, /Toronto Blue Jays at Pittsburgh Pirates, 1:05 p\.m\. Eastern\. LECOM Park, 1611 9th Street West, Bradenton, FL 34205/);
    const plans = dom.querySelector("#visit-links");
    assert.match(plans.querySelector('a[href="https://www.mlb.com/orioles/tickets/spring-training"]').textContent, /Orioles.*tickets.*Sarasota/);
    assert.match(plans.querySelector('a[href="https://www.mlb.com/pirates/tickets/spring-training"]').textContent, /Pirates.*tickets.*Bradenton/);
    assert.equal(heroAction.getAttribute("href"), "https://www.mlb.com/schedule/2027-02-19");
    assert.ok(dom.querySelector('a[href="https://bishopscience.org/"]'));
  }
  verifyArticle(dom, article);
  verifyPhoto(dom, image);
  const source = resolveGuideHeroSource(SITE_URL, slug);
  const socialTitle = new URL(meta.openGraph.images[0].url).searchParams.get("t");
  assert.equal(socialTitle, guide.shareTitle || guide.title);
  const card = heroCardModel({ kind: "guide", title: socialTitle, fullFrameCredit: source.fullFrameCredit });
  assert.equal(card.fullFrameCredit, image.credit + " · " + image.license);
  assert.ok(card.fitted && card.lines.length > 0, slug + " fits its branded card");
}

await assert.rejects(() => route.default({ params: { slug: "missing-field-guide-fixture" } }), /NEXT_HTTP_ERROR_FALLBACK;404|NEXT_NOT_FOUND/);
const event = STRAWBERRY_FESTIVAL_ARTICLE;
assert.equal(event.slug, "florida-strawberry-festival-2027");
assert.equal(GUIDES[event.slug], undefined);
assert.ok(!docs.some((d) => d.href === "/guides/" + event.slug));
const eventDom = page(React.createElement(components.EventFieldArticle, { article: event }));
assert.equal(eventDom.querySelector("#visit-guide h2").textContent, event.title);
assert.equal(eventDom.querySelectorAll('h1,script[type="application/ld+json"]').length, 0);
assert.ok(eventDom.body.textContent.includes("$54 with one official parking space"));
verifyArticle(eventDom, event);
verifyPhoto(eventDom, FIELD_IMAGES[event.slug]);

// 2026-12-26: the 2027 headline lineup from the organizer's page renders whole,
// each show with its day, time, organizer price and the organizer's own Etix link,
// plus one "Concert tickets" button to the organizer's seller. No past on-sale
// wording, and nothing is ever labelled sold out from here.
{
  const c = event.concerts;
  assert.equal(c.shows.length, 21);
  assert.equal(c.action.label, "Concert tickets");
  assert.equal(c.action.href, "https://www.etix.com/ticket/v/5701/florida-strawberry-festival");
  const section = eventDom.querySelector("#visit-concerts");
  assert.ok(section, "concert section renders");
  assert.equal(section.querySelector("h3").textContent, "2027 headline concerts");
  const button = section.querySelector('a[href="' + c.action.href + '"]');
  assert.equal(button?.textContent, "Concert tickets ↗");
  assert.equal(button?.getAttribute("data-wf-outbound-ticket"), "organizer");
  const rows = [...section.querySelectorAll("ol > li")];
  assert.equal(rows.length, c.shows.length);
  let last = "";
  c.shows.forEach((show, i) => {
    assert.ok(show.date >= "2027-03-04" && show.date <= "2027-03-14", show.act + " inside festival dates");
    assert.ok(show.date >= last, "shows in date order");
    last = show.date;
    assert.match(show.href, /^https:\/\/www\.etix\.com\/ticket\/p\/\d+\/[a-z0-9-]+-plant-city-florida-strawberry-festival$/);
    const row = rows[i];
    assert.equal(row.querySelector("strong").textContent, show.act);
    assert.equal(row.querySelector("time").getAttribute("datetime"), show.date);
    assert.equal(row.querySelector("time").textContent, show.day + " · " + show.time);
    assert.equal(row.querySelector("strong").nextElementSibling.textContent, components.concertPriceLabel(show.price));
    // 2026-12-27: a real licensed photo of that act with its credit, or the shared no-photo tile.
    if (show.photo) {
      const img = row.querySelector("figure img");
      assert.equal(img?.getAttribute("src"), show.photo.src, show.act + " photo renders");
      assert.ok(existsSync(path.join(root, "public", show.photo.src)), show.act + " photo file exists");
      assert.ok(show.photo.alt && img.getAttribute("alt") === show.photo.alt);
      assert.match(show.photo.source, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      assert.ok(/^(CC BY(-SA)? [0-9.]+|Public domain)$/.test(show.photo.license), show.act + " licence is free");
      const credit = row.querySelector("figcaption[data-photo-credit]");
      assert.ok(credit?.textContent.includes("Photo: " + show.photo.credit) && credit.textContent.includes(show.photo.license));
      assert.equal(credit.querySelector("a").getAttribute("href"), show.photo.source);
    } else {
      assert.ok(row.querySelector("[data-photo-fallback]"), show.act + " shows the no-photo tile");
      assert.equal(row.querySelector("img"), null);
    }
    const link = [...row.querySelectorAll("a")].at(-1);
    assert.equal(link.getAttribute("href"), show.href);
    assert.equal(link.getAttribute("data-wf-outbound-ticket"), "organizer");
    if (show.price) assert.ok(show.price[0] <= show.price[1]);
    else assert.match(show.href, /gate-admission/);
  });
  assert.equal(components.concertPriceLabel([55, 80]), "$55 to $80");
  assert.equal(components.concertPriceLabel(null), "Free with paid gate admission");
  for (const act of ["Styx", "Shaboozey", "Train"]) assert.ok(c.shows.some((s) => s.act === act), act);
  assert.deepEqual(c.shows.filter((s) => !s.photo).map((s) => s.act), ["Max McNown", "Grand Funk Railroad"]);
  // The page's ".event figure" rule adds a 1.5rem margin; concert photos must sit flush in their card.
  const fieldCss = readFileSync(path.join(root, "app/components/FloridaFieldArticle.module.css"), "utf8");
  assert.match(fieldCss, /\.event \.concerts \.showPhoto[^{]*\{[^}]*margin: 0;[^}]*max-width: none;/, "concert photo cards override the .event figure margin");
  assert.ok(!/go on sale|sold out/i.test(eventDom.body.textContent), "no past on-sale line or sold out label");
  assert.ok(eventDom.body.textContent.includes("does not include festival gate admission"));
  assert.ok(eventDom.querySelector('time[datetime="2026-12-26"]'), "byline shows the update date");
}
const daytona = FIELD_IMAGES[places[0][0]];
assert.equal(createHash("sha256").update(readFileSync(path.join(root, "public", daytona.src))).digest("hex"), "92b083c3a44fb681e762b2f59a2eee6c4d0a282d1b534c70313dbe7825f0656c");
assert.equal(daytona.source, "https://www.flickr.com/photos/scubabix/5207589937/");
assert.equal(daytona.license, "CC BY 2.0");

// Removing an actual rendered attribution or substituting a figure from another
// place must fail the very same assertions as a release.
const creditless = eventDom.cloneNode(true);
creditless.querySelector('figure a').remove();
assert.throws(() => verifyPhoto(creditless, FIELD_IMAGES[event.slug]), assert.AssertionError);
assert.throws(() => verifyPhoto(eventDom, daytona), assert.AssertionError);
console.log(`Florida field articles: ${places.length} searchable guides and one existing event enrichment, exact photos, sources, bylines, directions and social credits verified.`);
