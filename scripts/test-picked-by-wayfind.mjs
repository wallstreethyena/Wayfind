#!/usr/bin/env node
// Locks the free "Picked by Wayfind" website badge:
//   public /picked-by-wayfind hub, place and guide URL selector, official
//   wordmark SVG, copy paste HTML, sitemap, schema, and zero dash copy.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { SITE_URL } from "../lib/site.js";
import { jsonLdProblems } from "../lib/jsonLdCheck.js";
import { GUIDES } from "../lib/guides.js";
import { STANDALONE_GUIDE_INDEX } from "../lib/guideDedicatedRoutes.js";
import { placePath } from "../lib/placePaths.js";
import { LOGO_INNER, LOGO_VIEWBOX } from "../lib/topRatedBadge.js";
import {
  PICKED_BADGE_COPY,
  PICKED_BADGE_DEFAULT_GUIDE,
  PICKED_BADGE_DEFAULT_PLACE,
  PICKED_BADGE_DESCRIPTION,
  PICKED_BADGE_H,
  PICKED_BADGE_PATH,
  PICKED_BADGE_TITLE,
  PICKED_BADGE_W,
  defaultPickedBadgeTarget,
  parsePickedBadgeInput,
  pickedBadgeCopyHasDash,
  pickedBadgeEmbedHtml,
  pickedBadgeHref,
  pickedBadgeHubSchema,
  pickedBadgeImgSrc,
  pickedBadgeSvg,
} from "../lib/pickedByWayfind.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/gm, "$1");

let fails = 0;
let checks = 0;
function ok(cond, msg) {
  checks++;
  if (!cond) {
    fails++;
    console.error("FAIL: " + msg);
  }
}

const guideSlugs = [
  ...Object.keys(GUIDES),
  ...STANDALONE_GUIDE_INDEX.map((row) => row.slug),
];

ok(PICKED_BADGE_PATH === "/picked-by-wayfind", "hub path stays /picked-by-wayfind");
ok(PICKED_BADGE_TITLE.length <= 60 && !pickedBadgeCopyHasDash(PICKED_BADGE_TITLE), "title fits 60 chars with no dashes");
ok(
  PICKED_BADGE_DESCRIPTION.length >= 120 &&
    PICKED_BADGE_DESCRIPTION.length <= 155 &&
    !pickedBadgeCopyHasDash(PICKED_BADGE_DESCRIPTION),
  "description fits 120 to 155 chars with no dashes",
);
ok(Object.values(PICKED_BADGE_COPY).every((line) => !pickedBadgeCopyHasDash(line)), "every user facing copy line has no dashes");
ok(/never for sale/i.test(PICKED_BADGE_COPY.ranking), "ranking is never for sale is stated in the open");
ok(/100% free/i.test(PICKED_BADGE_COPY.ranking), "the badge is described as 100% free");
ok(pickedBadgeCopyHasDash("copy-and-paste") === false, "hyphenated tokens that are not dash punctuation stay allowed in the detector control");
ok(pickedBadgeCopyHasDash("free — forever") === true, "positive control: the dash detector catches an em dash");

ok(!!GUIDES[PICKED_BADGE_DEFAULT_GUIDE], "default farm guide is a real GUIDES slug");
const place = parsePickedBadgeInput(PICKED_BADGE_DEFAULT_PLACE, guideSlugs);
ok(place && place.kind === "place" && place.path === placePath(place.id), "default place slug resolves to its canonical /places path");
ok(place && place.path === "/places/lummus-park-miami-beach", "Lummus Park keeps its clean public slug");

const fromUrl = parsePickedBadgeInput("https://www.gowayfind.com/places/lummus-park-miami-beach?utm_source=test", guideSlugs);
ok(fromUrl && fromUrl.id === place.id, "full place URL resolves to the same canonical place");
const fromBareHost = parsePickedBadgeInput("https://gowayfind.com/places/lummus-park-miami-beach", guideSlugs);
ok(fromBareHost && fromBareHost.path === place.path, "bare gowayfind.com host is accepted");
const fromP = parsePickedBadgeInput("/p/" + place.id, guideSlugs);
ok(fromP && fromP.path === place.path, "/p/{id} resolves to the canonical /places path");

const guide = parsePickedBadgeInput("/guides/" + PICKED_BADGE_DEFAULT_GUIDE, guideSlugs);
ok(guide && guide.kind === "guide" && guide.path === "/guides/pintos-farm-miami-2026", "guide path resolves to the canonical guide URL");
const guideUrl = parsePickedBadgeInput("https://www.gowayfind.com/guides/pintos-farm-miami-2026", guideSlugs);
ok(guideUrl && guideUrl.slug === PICKED_BADGE_DEFAULT_GUIDE, "full guide URL resolves");
ok(parsePickedBadgeInput("https://evil.example/places/lummus-park-miami-beach", guideSlugs) == null, "foreign hosts are refused");
ok(parsePickedBadgeInput("javascript:alert(1)", guideSlugs) == null, "javascript URLs are refused");
ok(parsePickedBadgeInput("/badge/lummus-park-miami-beach", guideSlugs) == null, "Top Rated badge tool URLs are not treated as place pages");
ok(parsePickedBadgeInput("/guides/not-a-real-guide", guideSlugs) == null, "unknown guide slugs are refused");
ok(parsePickedBadgeInput("not a url", guideSlugs) == null, "plain words are refused");
ok(defaultPickedBadgeTarget(guideSlugs).path === place.path, "empty selector falls back to the default place");

const href = pickedBadgeHref(SITE_URL, place);
ok(href.startsWith(SITE_URL + "/places/lummus-park-miami-beach?"), "badge link uses the canonical place URL");
ok(href.includes("utm_campaign=picked"), "badge link carries the picked campaign tag");
const html = pickedBadgeEmbedHtml({ siteUrl: SITE_URL, target: place, theme: "light" });
const doc = new JSDOM(html);
const link = doc.window.document.querySelector("a");
ok(link && link.getAttribute("href") === href, "embed HTML href is the canonical destination");
ok(link.relList.contains("nofollow") && link.relList.contains("noopener"), "embed link is nofollow noopener");
ok(link.querySelector("img").getAttribute("src") === pickedBadgeImgSrc(SITE_URL, "light"), "embed image loads the hosted badge");
ok(link.querySelector("img").getAttribute("width") === String(PICKED_BADGE_W), "embed reserves badge width");
ok(link.querySelector("img").getAttribute("height") === String(PICKED_BADGE_H), "embed reserves badge height");
ok(!pickedBadgeCopyHasDash(link.getAttribute("title") + link.querySelector("img").alt), "embed title and alt have no dashes");
doc.window.close();

const guideHtml = pickedBadgeEmbedHtml({ siteUrl: SITE_URL, target: guide, theme: "dark" });
ok(guideHtml.includes(SITE_URL + "/guides/pintos-farm-miami-2026?"), "guide embed links the canonical guide page");

const evil = parsePickedBadgeInput('"><script>alert(1)</script>', guideSlugs);
ok(evil == null, "hostile selector input is refused before a snippet is built");
const safeHtml = pickedBadgeEmbedHtml({
  siteUrl: SITE_URL,
  target: { path: '/places/x" onclick="alert(1)' },
  theme: "dark",
});
ok(!/\son\w+=/i.test(safeHtml.replace(/="[^"]*"/g, '=""')), "embed HTML escapes a hostile path");

const logoFile = read("public/brand/wayfind-official-white.svg");
const inner = (logoFile.match(/^<svg[^>]*>([\s\S]*)<\/svg>\s*$/) || [])[1];
ok(!!inner, "official wordmark file is readable");
ok(inner && inner.replace('fill="#FFFFFF"', 'fill="__INK__"') === LOGO_INNER, "badge wordmark still matches the official file");
ok((logoFile.match(/viewBox="([^"]+)"/) || [])[1] === LOGO_VIEWBOX, "badge wordmark viewBox matches the official file");

const darkSvg = pickedBadgeSvg({ theme: "dark" });
const lightSvg = pickedBadgeSvg({ theme: "light" });
ok(darkSvg.includes("PICKED BY") && darkSvg.includes('fill="#FFFFFF"') && darkSvg.includes('fill="#FD5F00"'), "dark badge uses white wordmark ink and the official orange pin");
ok(lightSvg.includes('fill="#0E1116"') && lightSvg.includes('fill="#FD5F00"'), "light badge uses dark wordmark ink and keeps the orange pin");
ok(darkSvg.includes(`viewBox="${LOGO_VIEWBOX}"`) && lightSvg.includes(LOGO_INNER.replace("__INK__", "#0E1116").slice(0, 40)), "both themes nest the official wordmark");
ok(!/<script|href=|xlink:href|@import|url\(http/i.test(darkSvg + lightSvg), "badge SVG is self contained");
ok(!pickedBadgeCopyHasDash(darkSvg.replace(/<[^>]+>/g, " ")), "visible badge text has no dashes");

assertJsonLd();
function assertJsonLd() {
  const problems = jsonLdProblems(pickedBadgeHubSchema({ siteUrl: SITE_URL }), "pickedBadgeHubSchema");
  ok(Array.isArray(problems) && problems.length === 0, "hub JSON LD passes the shared validator: " + problems.join("; "));
}

const pageSrc = strip(read("app/picked-by-wayfind/page.js"));
ok(pageSrc.includes("canonical:") && !/<main\b/.test(pageSrc) && (pageSrc.match(/<h1\b/g) || []).length === 1, "hub declares self canonical, no nested main, and one h1");
ok(/<ShareButton\b/.test(pageSrc) && pageSrc.includes('pageShareUrl("/picked-by-wayfind")'), "hub renders ShareButton over its own URL");
ok(pageSrc.includes("export const revalidate = 86400"), "hub stays ISR safe");
ok(pageSrc.includes("<PickedBadgeClient"), "hub renders the badge builder");
ok(!pickedBadgeCopyHasDash(pageSrc.replace(/https?:\/\/\S+/g, "").replace(/PICKED_BADGE_[A-Z_]+/g, "")), "hub source copy has no dash punctuation");

const layout = strip(read("app/layout.js"));
ok(layout.includes('href="/picked-by-wayfind"'), "footer links the new hub");
const sitemap = strip(read("app/sitemap.js"));
ok(sitemap.includes("PICKED_BADGE_PATH"), "sitemap registers the hub");
const llms = strip(read("app/llms.txt/route.js"));
ok(llms.includes("PICKED_BADGE_PATH"), "llms.txt lists the hub");
const mw = read("middleware.js");
ok(!/picked-by-wayfind/.test(mw), "badge image route is not same origin gated");

const api = await loadComponent(path.join(ROOT, "app/api/picked-by-wayfind/route.js"), ROOT);
const darkRes = await api.GET(new Request(`${SITE_URL}/api/picked-by-wayfind?theme=dark`));
const lightRes = await api.GET(new Request(`${SITE_URL}/api/picked-by-wayfind?theme=neon`));
const darkBody = await darkRes.text();
const lightBody = await lightRes.text();
ok(darkRes.status === 200 && darkRes.headers.get("content-type").includes("image/svg+xml"), "API returns SVG");
ok(darkRes.headers.get("access-control-allow-origin") === "*", "API allows other origins to load the image");
ok(darkBody.includes("PICKED BY") && darkBody.includes('fill="#FFFFFF"'), "dark API image is the dark badge");
ok(lightRes.status === 200 && lightBody.includes('fill="#FFFFFF"'), "unknown theme falls back to the dark badge");

const pageMod = await loadComponent(path.join(ROOT, "app/picked-by-wayfind/page.js"), ROOT);
const pageHtml = renderToStaticMarkup(pageMod.default());
ok(pageHtml.includes("Picked by Wayfind website badge"), "rendered hub shows the public headline");
ok(pageHtml.includes("Ranking is never for sale"), "rendered hub states ranking is never for sale");
ok(pageHtml.includes("100% free"), "rendered hub states the badge is free");
ok(pageHtml.includes('href="/places/lummus-park-miami-beach"'), "rendered hub defaults to a real place page");
ok(pageHtml.includes("utm_campaign=picked"), "rendered snippet carries the picked campaign");
ok(pageHtml.includes("/api/picked-by-wayfind?theme="), "rendered hub previews the hosted badge");
ok(!/<main\b/.test(pageHtml), "rendered hub does not nest a second main");
ok((pageHtml.match(/<h1\b/g) || []).length === 1, "rendered hub has one h1");
const visible = pageHtml.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ");
ok(!pickedBadgeCopyHasDash(visible), "rendered visitor copy has no dashes");

if (fails) {
  console.error(`test-picked-by-wayfind: ${fails} failed, ${checks} checks`);
  process.exit(1);
}
console.log(`test-picked-by-wayfind: OK ${checks} assertions`);
