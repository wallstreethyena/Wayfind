#!/usr/bin/env node
// Guides, blogs, and /florida-events pages share one frame: the UTC Holidays
// page (docs/GUIDE_BLOG_STANDARD.md). This guard renders that frame and fails
// when a route skips it or a fixture is missing a required section.
//
// The broken fixture is scripts/fixtures/editorial-standard-broken.html.
// editorialStandardGaps() must report it, and must stay quiet on the real frame.
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { editorialStandardGaps, guideEditorialFacts, NOT_STATED } from "../lib/editorialStandard.js";
import { GUIDES } from "../lib/guides.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

const ROUTES = [
  "app/florida-events/[slug]/page.js",
  "app/guides/[slug]/page.js",
  "app/components/GuideStandardShell.js",
  "app/components/SeasonalEditorialPage.js",
];
for (const rel of ROUTES) {
  const src = strip(read(rel));
  ok(/<EditorialStandard[\s>]/.test(src), `${rel} renders <EditorialStandard>`);
}
ok(/<EventDetailShell[\s>]/.test(strip(read("app/florida-events/[slug]/page.js"))), "the Florida event page still fills the shared frame with EventDetailShell");
ok(/<EventWhere[\s>]/.test(strip(read("app/florida-events/[slug]/page.js"))), "the Florida event page still passes EventWhere into the frame");
ok(/<EventWhere[\s>]/.test(strip(read("app/guides/[slug]/page.js"))), "the guide template still passes EventWhere into the frame");

const whereSrc = read("app/components/EventWhere.js");
ok(whereSrc.includes("Where it is"), "EventWhere renders the Where it is heading");
ok(whereSrc.includes("Plan your drive"), "EventWhere renders Plan your drive");
ok(read("lib/eventOuting.js").includes("Before and after"), "before and after copy still lives on the outing rail the UTC page uses");
ok(strip(read("app/guides/[slug]/page.js")).includes("Before and after"), "the guide template renders a Before and after section");
ok(strip(read("app/components/GuideStandardShell.js")).includes("Before and after"), "dedicated guide routes render a Before and after section through the shell");

const guidesDir = path.join(ROOT, "app/guides");
const dedicated = readdirSync(guidesDir).filter((name) => {
  const full = path.join(guidesDir, name);
  return name !== "[slug]" && statSync(full).isDirectory() && existsSync(path.join(full, "page.js"));
});
ok(dedicated.length >= 3, "positive control: dedicated guide routes exist");
for (const name of dedicated) {
  if (name === "past") continue;
  const src = strip(read(`app/guides/${name}/page.js`));
  ok(/<GuideStandardShell[\s>]/.test(src), `app/guides/${name}/page.js renders through GuideStandardShell`);
}
ok(!existsSync(path.join(ROOT, "app/blog")), "no parallel app/blog route; guides are the blog articles in this repo");

for (const route of ["new-years-in-florida", "spring-break-in-florida", "valentines-day-in-florida"]) {
  // The New Year's and spring break hubs wear the Christmas page frame (holiday page standard,
  // owner 2026-12-04 and 2026-12-16); their area pages keep the editorial frame.
  const variants = route === "new-years-in-florida" || route === "spring-break-in-florida" ? ["[region]/page.js"] : ["page.js", "[region]/page.js"];
  for (const variant of variants) {
    const rel = `app/${route}/${variant}`;
    ok(/<SeasonalEditorialPage[\s>]/.test(strip(read(rel))), `${rel} uses the shared editorial frame`);
  }
}
const sbHub = strip(read("app/spring-break-in-florida/page.js"));
ok(/<main[^>]*data-sb-hub=""[^>]*data-wf-own-theme=""/.test(sbHub) && /<StatewideHolidayHeader\s*\/>/.test(sbHub) && /<ShareButton[\s>]/.test(sbHub), "the spring break hub wears the holiday frame: own theme, shared header, Share");
const nyeHub = strip(read("app/new-years-in-florida/page.js"));
const holidayHeader = strip(read("app/components/StatewideHolidayHeader.js"));
const nyeBrowse = nyeHub.indexOf("<NewYearsHolidayBrowse ");
ok(/<main[^>]*data-nye-hub=""[^>]*data-wf-own-theme=""/.test(nyeHub)
  && /<StatewideHolidayHeader\s*\/>/.test(nyeHub)
  && /href="\/">Go to Wayfind/.test(holidayHeader)
  && /<ShareButton[\s>]/.test(nyeHub)
  && /<FeaturedTickets[\s>]/.test(nyeHub)
  && nyeBrowse !== -1 && nyeHub.indexOf("<SeasonalSearchHub ") > nyeBrowse
  && /<SeasonalSearchHub[^>]*\bseoOnly\b/.test(nyeHub)
  && !/<SeasonalEditorialPage[\s>]/.test(nyeHub), "the statewide New Year's Eve ticket page uses its holiday frame, with plans before the guide content");
// Owner 2026-12-04: the Christmas topic and region pages carry the hub's own
// standard, so they render in the hub's holiday frame (ChristmasTickets).
const xmasTopic = strip(read("app/christmas-in-florida/[topic]/page.js"));
ok(/<ChristmasTickets[\s>]/.test(xmasTopic) && /<ChristmasBrowseCard[\s>]/.test(xmasTopic) && /<ShareButton[\s>]/.test(xmasTopic) && !/<SeasonalEditorialPage[\s>]/.test(xmasTopic), "Christmas topic pages use the Christmas hub's holiday frame and card");
ok(/<SeasonalSearchHub[\s>]/.test(strip(read("app/fall-in-florida/page.js")))
  && /<SeasonalEditorialPage[\s>]/.test(strip(read("app/components/SeasonalSearchHub.js"))), "the fall guide uses the shared editorial frame through SeasonalSearchHub");

for (const rel of ["app/components/EditorialStandard.js", "app/guides/[slug]/page.js", "app/components/GuideStandardShell.js"]) {
  const src = strip(read(rel));
  ok(!/href=["']\/date-night(?:[?"']|$)/.test(src), `${rel} does not link /date-night`);
  ok(!/Photo unavailable/i.test(src), `${rel} does not render a Photo unavailable placeholder`);
}
ok(!/href=["']\/date-night(?:[?"']|$)/.test(strip(read("lib/editorialStandard.js"))), "lib/editorialStandard.js does not link /date-night");

const chrome = [NOT_STATED, "No separate nearby picks are listed on this page.", "Nearby picks are on the map above.", "Before and after", "All guides"];
ok(chrome.every((line) => !/[—–]| - /.test(line)), "new chrome copy has no dashes");
ok(/[—–]/.test("a — b"), "positive control: the dash probe catches an em dash");

const tampa = guideEditorialFacts(GUIDES["tampa-restaurants"]);
ok(tampa.map((f) => f.label).join("|") === "When|Where|Cost|Who it is for", "tampa-restaurants gets the four fact rows");
ok(tampa.find((f) => f.label === "Where").value === "Tampa", "tampa-restaurants Where is the guide's own region");
ok(tampa.find((f) => f.label === "Cost").value === NOT_STATED, "tampa-restaurants does not invent a price");
const river = guideEditorialFacts(GUIDES["river-of-lights-tampa-2026"]);
ok(/November 21, 2026/.test(river.find((f) => f.label === "When").value), "river of lights When copies the pick's own date line");
ok(/ticket price is not posted/.test(river.find((f) => f.label === "Cost").value), "river of lights Cost copies the pick's own price note");

const Mod = await loadComponent(path.join(ROOT, "app/components/EditorialStandard.js"), ROOT);
const EditorialStandard = Mod.default;
const photograph = { src: "/guides/fixture.jpg", alt: "Fixture", credit: "Fixture Source", creditHref: "https://example.org/author", license: { label: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" }, caption: "The venue.", modificationNotice: "Cropped to fit." };
const mediaMarkup = renderToStaticMarkup(React.createElement(Mod.EditorialHeroMedia, { image: photograph }));
const creditMarkup = mediaMarkup + renderToStaticMarkup(React.createElement(Mod.EditorialHeroCredit, { image: photograph }));
ok(/class="wf-event-photo-credit"[^>]*data-editorial-credit=""/.test(mediaMarkup), "the credit sits on the hero photo itself (owner, 2026-12-22)");
ok(creditMarkup.includes(photograph.creditHref) && creditMarkup.includes(photograph.license.url) && creditMarkup.includes(photograph.modificationNotice), "the shared hero keeps photographer, license link and modification notice");
ok(!renderToStaticMarkup(React.createElement(Mod.EditorialHeroMedia, { image: { src: "/api/photo?ref=fixture", source: "google" } })), "an uncredited Google photo cannot enter the shared hero");
const good = renderToStaticMarkup(React.createElement(EditorialStandard, {
  title: "Fixture guide",
  heroSrc: "/guides/fixture.jpg",
  facts: [
    { label: "When", value: "November 21, 2026 to January 3, 2027" },
    { label: "Where", value: "Tampa" },
    { label: "Cost", value: "A ticket price is not posted." },
    { label: "Who it is for", value: "Families" },
  ],
  story: React.createElement("p", { "data-editorial-summary": "" }, "A short summary of the fixture."),
  note: "Confirm hours on the official listing before you go.",
  media: React.createElement(Mod.EditorialHeroMedia, { image: photograph }),
  credit: React.createElement(Mod.EditorialHeroCredit, { image: photograph }),
  where: React.createElement("section", null,
    React.createElement("p", null, "Where it is"),
    React.createElement("a", { href: "#event-route" }, "Plan your drive")),
  afterWhere: React.createElement("section", { "data-editorial-nearby": "" },
    React.createElement("h2", null, "Before and after")),
}));
const goodGaps = editorialStandardGaps(good);
ok(goodGaps.length === 0, "the shared frame renders every UTC section (gaps: " + goodGaps.join("; ") + ")");
ok(good.includes("Fixture guide") && good.includes("A short summary"), "the frame renders the title and the summary");

const broken = read("scripts/fixtures/editorial-standard-broken.html");
const brokenGaps = editorialStandardGaps(broken);
ok(brokenGaps.length >= 6, "the non-conforming fixture fails the standard (" + brokenGaps.join("; ") + ")");
ok(editorialStandardGaps(good.replace("Plan your drive", "Go there")).includes("missing Plan your drive"), "red-prove: dropping Plan your drive is a gap");
ok(!editorialStandardGaps(good).includes("missing Plan your drive"), "red-prove control: the intact frame still has Plan your drive");

const { default: SeasonalEditorialPage } = await loadComponent(path.join(ROOT, "app/components/SeasonalEditorialPage.js"), ROOT);
const seasonal = renderToStaticMarkup(React.createElement(SeasonalEditorialPage, {
  title: "Florida seasonal guide",
  summary: "Choose a plan by region.",
  image: photograph,
  region: "Florida",
  facts: { when: "Spring", cost: "Prices vary by outing", audience: "Families" },
  jumpHref: "#listings",
  jumpLabel: "See plans",
}, React.createElement("div", { id: "listings" }, "Original listings")));
const seasonalGaps = editorialStandardGaps(seasonal);
ok(seasonalGaps.length === 1 && seasonalGaps[0] === "missing Plan your drive", "the seasonal roundup has every applicable section without routing to a single venue");
ok(seasonal.match(/<h1[\s>]/g)?.length === 1 && seasonal.includes('href="#listings"') && seasonal.includes("Original listings"), "the seasonal frame keeps one heading and the jump to its listings");

let threw = false;
try {
  renderToStaticMarkup(React.createElement(EditorialStandard, { title: "No where block" }));
} catch (e) {
  threw = /Where it is/.test(String(e && e.message));
}
ok(threw, "a frame with no Where it is block throws");

if (fail.length) {
  console.error("check-editorial-standard: FAIL");
  for (const item of fail) console.error("  - " + item);
  process.exit(1);
}
console.log(`check-editorial-standard: OK — ${pass} assertions; shared frame matches the UTC page; broken fixture gaps: ${brokenGaps.join("; ")}`);
