// Head-to-head comparison pages (/compare, owner 2026-12-04).
// Locks the rules in lib/comparePages.js: two sides with a ticket button each
// through our own redirect, no prices or hours in copy, licensed and credited
// photos, year-free URLs, FAQ schema that matches the visible FAQ, sold-out
// holiday events never get a buy button, sitemap and event page links wired.
// Every check calls the real function or renders the real page; the few static
// source checks are named as such.
import { existsSync, readFileSync } from "node:fs";
import {
  COMPARE_PAGES, COMPARE_SLUGS, COMPARE_GUIDE_LINKS, COMPARE_SURFACE, comparePage, comparePath, compareTicketHref, compareStayHref,
  compareLinksForEventSeries, moreComparisonLinks, currentSeriesEvent, isSoldOutEvent, eventDateRange, eventPagePath, comparePageSchema, compareHubSchema, compareSitemapRows,
} from "../lib/comparePages.js";
import { PROVIDERS } from "../lib/commerceProviders.js";
import { partnerOfferById } from "../lib/partnerOfferRegistry.js";
import { isDeniedViatorSku } from "../lib/viatorDenylist.js";
import { isBlockedPartnerOffer } from "../lib/partnerOfferHolds.js";
import { RETIRED_VIATOR_PINS } from "../lib/placePartnerPicks.js";
import { isSeoRedirectedPath } from "../lib/seoRedirects.js";
import { PRESS_PATH, REPORTS_PATH } from "../lib/pressResource.js";
import { GUIDES } from "../lib/guides.js";

let pass = 0; const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };
const root = new URL("..", import.meta.url).pathname;

// 0. Positive controls: the probes below can see what they look for.
const PRICE = /\$\s?\d|\b\d+(?:\.\d+)?\s?(?:dollars|usd)\b/i;
const HOURS = /\b\d{1,2}(?::\d{2})?\s?(?:a\.?m\.?|p\.?m\.?)\b/i;
const YEAR = /\b20\d\d\b/;
ok(PRICE.test("from $109") && HOURS.test("opens 9am") && HOURS.test("7:30 PM") && YEAR.test("vs-2026"), "probes catch a price, an hour and a year (positive control)");
ok(!PRICE.test("2.5 miles of white sand") && !HOURS.test("Pier 60") && !YEAR.test("disney-vs-universal"), "probes leave ordinary copy alone (negative control)");

// 1. The set: sixteen matchups, unique, year-free slugs.
ok(COMPARE_PAGES.length === 16, "sixteen comparison pages (" + COMPARE_PAGES.length + ")");
const RETIRED_VIATOR = new Set(RETIRED_VIATOR_PINS.map((r) => String(r.offerId).toUpperCase()));
const DASH = /—|–| - /;
ok(new Set(COMPARE_SLUGS).size === COMPARE_SLUGS.length, "slugs are unique");
for (const slug of COMPARE_SLUGS) {
  ok(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && /-vs-/.test(slug), slug + ": clean -vs- slug");
  ok(!YEAR.test(slug), slug + ": URL carries no year, so it keeps its rankings every season");
  ok(!GUIDES[slug] && !GUIDES[slug + "-2026"], slug + ": no guide already owns this matchup");
}
// 1b. "More Florida comparisons": CALLED for every page. One entry per href, nothing lost.
let moreDupesSeen = 0;
for (const p of COMPARE_PAGES) {
  const more = moreComparisonLinks(p);
  const hrefs = more.map((m) => m.href);
  ok(more.length > 0 && hrefs.every((h) => typeof h === "string" && h), p.slug + ": more-comparisons list is non-empty");
  ok(new Set(hrefs).size === hrefs.length, p.slug + ": more-comparisons hrefs are unique (" + hrefs.length + " entries)");
  ok(COMPARE_PAGES.filter((o) => o.slug !== p.slug).every((o) => hrefs.includes(comparePath(o.slug))), p.slug + ": every other compare page is still linked");
  ok(!hrefs.includes(comparePath(p.slug)), p.slug + ": no self link in more-comparisons");
  ok((p.related || []).every((r) => hrefs.includes(r.href)), p.slug + ": every related href is still linked");
  moreDupesSeen += (COMPARE_PAGES.filter((o) => o.slug !== p.slug).length + (p.related || []).length) - hrefs.length;
}
// Positive control on a synthetic page (not on today's data, which may lose its repeats): a related
// link that repeats another compare page, and a related link listed twice, each render once, first label wins.
{
  const [p0, p1] = COMPARE_PAGES;
  const fx = moreComparisonLinks({ slug: p0.slug, related: [{ href: comparePath(p1.slug), label: "repeat" }, { href: "/guides/fixture", label: "a" }, { href: "/guides/fixture", label: "b" }] });
  const hits = (h) => fx.filter((m) => m.href === h);
  ok(hits(comparePath(p1.slug)).length === 1 && hits(comparePath(p1.slug))[0].label === p1.navTitle && hits("/guides/fixture").length === 1 && hits("/guides/fixture")[0].label === "a",
    "positive control: a repeated href renders once and the first label wins (synthetic page; today's data repeats " + moreDupesSeen + " hrefs)");
}
const stripC = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
const pageSrc = stripC(readFileSync(root + "app/compare/[slug]/page.js", "utf8"));
ok(/\bmoreLinks\s*=\s*moreComparisonLinks\(\s*page\s*\)/.test(pageSrc) && /moreLinks\.map\(\(\w+\)\s*=>\s*<li[^>]*><a href=\{\w+\.href\}>/.test(pageSrc), "compare page renders moreComparisonLinks(page) into <a href> items (static source check)");
ok(/shownHrefs\s*=\s*new Set\(\s*moreLinks\.map/.test(pageSrc), "trip link dedupe set is built from the same moreLinks list (static source check)");
ok(!/\bothers\.map\(/.test(pageSrc) && !/page\.related\.map\(/.test(pageSrc), "the old inline others.map + page.related.map double list is gone (static source check)");
for (const g of COMPARE_GUIDE_LINKS) ok(!!GUIDES[g.href.replace("/guides/", "")], "hub links a real guide matchup: " + g.href);

// 2. Every page: two sides, each with a resolvable ticket through our redirect.
const resolvable = (o) => {
  if (!o || !PROVIDERS[o.provider]) return false;
  if (isBlockedPartnerOffer(o.offerId)) return false;
  if (o.provider === "tiqets" || o.provider === "klook") return !!partnerOfferById(o.offerId, o.provider);
  if (o.provider === "viator") return /^[0-9A-Za-z_]+$/.test(o.offerId) && !isDeniedViatorSku(o.offerId) && !RETIRED_VIATOR.has(String(o.offerId).toUpperCase());
  if (o.provider === "undercover_tourist") return /^\d+$/.test(o.offerId);
  return false;
};
const copyOf = (p) => [p.title, p.description, p.answer, p.pickA, p.pickB, p.verdict, ...p.rows.flatMap((r) => [r.label, r.a, r.b]), ...p.faqs.flatMap((f) => [f.q, f.a]), ...p.sides.flatMap((s) => [s.name, ...s.bestFor, s.ticket.label, s.ticket.via])].join("\n");
for (const p of COMPARE_PAGES) {
  ok(p.sides.length === 2, p.slug + ": exactly two sides");
  for (const s of p.sides) {
    ok(resolvable(s.ticket), `${p.slug}/${s.key}: ticket offer resolves (${s.ticket.provider} ${s.ticket.offerId})`);
    const href = compareTicketHref(p, s.ticket);
    ok(typeof href === "string" && href.startsWith("/api/commerce/go?") && href.includes("surface=" + COMPARE_SURFACE) && href.includes("content=" + p.slug), `${p.slug}/${s.key}: ticket goes through /api/commerce/go with the compare surface`);
    ok(!/https?:\/\//.test(href), `${p.slug}/${s.key}: no partner URL in the page`);
    if (s.ticket.also) {
      ok(resolvable(s.ticket.also) && s.ticket.also.provider !== s.ticket.provider && !!s.ticket.also.seller, `${p.slug}/${s.key}: the "Also on" seller resolves and is a different seller`);
    }
    ok(s.bestFor.length >= 2, `${p.slug}/${s.key}: says who it is best for`);
    const ph = s.photo;
    ok(ph && ph.alt && ph.credit && /^https:\/\//.test(ph.creditHref) && ph.license && /^https:\/\//.test(ph.licenseUrl) && ph.width > 0 && ph.height > 0, `${p.slug}/${s.key}: photo carries alt, credit, licence and size`);
    if (/^https?:/.test(ph.src)) ok(/^https:\/\/images\.unsplash\.com\//.test(ph.src) && ph.license === "Unsplash License", `${p.slug}/${s.key}: a remote photo is Unsplash under the Unsplash License`);
    else ok(existsSync(root + "public" + ph.src), `${p.slug}/${s.key}: photo file exists (${ph.src})`);
    const stay = compareStayHref(p, s);
    ok(typeof stay === "string" && /^https:\/\/www\.stay22\.com\/allez\/booking\?/.test(stay) && stay.includes("aid=wayfindllc"), `${p.slug}/${s.key}: Stay nearby link is attributed Stay22 in the HTML`);
  }
  const copy = copyOf(p);
  ok(!PRICE.test(copy), p.slug + ": no prices in copy (the partner page shows the live figure)");
  ok(!HOURS.test(copy), p.slug + ": no opening hours in copy");
  ok(p.rows.length >= 4 && p.rows.every((r) => r.label && r.a && r.b), p.slug + ": side by side table has at least four complete rows");
  ok(p.faqs.length >= 4 && p.faqs.every((f) => /\?$/.test(f.q) && f.a.length > 40), p.slug + ": at least four real FAQs");
  ok(p.sources.length >= 2 && p.sources.every((s) => /^https:\/\//.test(s.url)), p.slug + ": cites at least two sources");
  ok((p.title + " | Wayfind").length <= 60 && !DASH.test(p.title) && p.description.length <= 155 && !DASH.test(p.description), `${p.slug}: title ${(p.title + " | Wayfind").length} and description ${p.description.length} fit search results without dashes`);
  const ld = comparePageSchema(p);
  const faq = ld.find((x) => x["@type"] === "FAQPage");
  ok(faq && faq.mainEntity.length === p.faqs.length && faq.mainEntity.every((q, i) => q.name === p.faqs[i].q && q.acceptedAnswer.text === p.faqs[i].a), p.slug + ": FAQPage markup matches the visible FAQ word for word");
  ok(ld.some((x) => x["@type"] === "BreadcrumbList") && ld.some((x) => x["@type"] === "Article"), p.slug + ": Article and breadcrumb markup");
  for (const r of p.related) ok(/^\/[a-z0-9/-]*$/.test(r.href) && !isSeoRedirectedPath(r.href), `${p.slug}: related link is internal and non-redirected (${r.href})`);
  if (p.seasonal) ok(p.sides.every((s) => (s.series || []).length > 0), p.slug + ": every holiday side names the event series it reads");
}
ok(compareHubSchema()[0].itemListElement.length === COMPARE_PAGES.length, "hub ItemList lists every page");
ok(comparePage("nope") === null && comparePath("a-vs-b") === "/compare/a-vs-b", "unknown slug is null; path helper");

// 3. Holiday rows: current edition, ended editions dropped, sold out detected.
const rows = [
  { event_series_id: "mvmcp", slug: "mvmcp-2025", start_date: "2025-11-07", end_date: "2025-12-19", ticket_status: "sold_out" },
  { event_series_id: "mvmcp", slug: "mvmcp-2026", start_date: "2026-11-08", end_date: "2026-12-22", ticket_status: "sold_out" },
  { event_series_id: "christmas-town", slug: "ct-2026", start_date: "2026-11-13", end_date: "2027-01-04", ticket_status: "on_sale" },
];
ok(currentSeriesEvent(rows, "mvmcp", "2026-12-04")?.slug === "mvmcp-2026", "current edition picked, last year's dropped");
ok(currentSeriesEvent(rows, "mvmcp", "2026-12-23") === null, "an ended season yields no row (no stale dates)");
ok(currentSeriesEvent(rows, "nope", "2026-12-04") === null, "unknown series yields no row");
ok(isSoldOutEvent(rows[1]) && !isSoldOutEvent(rows[2]) && isSoldOutEvent({ event_status: "sold_out" }), "sold out detected from ticket or event status");
ok(eventDateRange(rows[1]) === "Nov 8 – Dec 22, 2026" && eventDateRange(rows[2]) === "Nov 13, 2026 – Jan 4, 2027", "date ranges read cleanly across a new year");
ok(eventPagePath(rows[2]) === "/florida-events/ct-2026", "event rows link to their Wayfind event page");
ok(compareLinksForEventSeries("christmas-town").some((l) => l.href === "/compare/busch-gardens-vs-seaworld-christmas") && compareLinksForEventSeries("mvmcp").some((l) => l.href === "/compare/disney-vs-universal-christmas"), "event series map to their comparison pages");
ok(compareLinksForEventSeries("not-a-series").length === 0 && compareLinksForEventSeries(null).length === 0, "unrelated events get no compare link (negative control)");

// 4. Sitemap and event page wiring.
const sm = compareSitemapRows("https://www.gowayfind.com");
ok(sm.length === COMPARE_PAGES.length + 1 && sm[0].url === "https://www.gowayfind.com/compare" && sm.every((r) => r.lastModified instanceof Date), "sitemap rows: hub plus every page, with lastmod");
const smSrc = readFileSync(root + "app/sitemap.js", "utf8").replace(/\/\/[^\n]*/g, "");
ok(/const compare = compareSitemapRows\(/.test(smSrc) && /\.\.\.compare,/.test(smSrc), "static: app/sitemap.js spreads the compare rows into the sitemap");
ok(smSrc.includes("PRESS_PATH") && smSrc.includes("REPORTS_PATH"), "static: app/sitemap.js includes /press and /reports");
const evSrc = readFileSync(root + "app/florida-events/[slug]/page.js", "utf8");
ok(/compareLinksForEventSeries\(e\.event_series_id\)/.test(evSrc), "static: event pages render their compare links");

// 5. Render smoke: the real pages render (build mode, zero network).
{
  const { loadComponent } = await import("./lib/jsxLoad.mjs");
  const { renderToStaticMarkup } = await import("react-dom/server");
  process.env.NEXT_PHASE = "phase-production-build";
  try {
    const mod = await loadComponent(root + "app/compare/[slug]/page.js", root);
    const statics = mod.generateStaticParams().map((x) => x.slug);
    ok(statics.length === COMPARE_PAGES.filter((p) => !p.seasonal).length && COMPARE_PAGES.filter((p) => p.seasonal).every((p) => !statics.includes(p.slug)), "evergreen pages prebuilt; holiday pages render on first request with live dates");
    for (const p of COMPARE_PAGES) {
      const html = renderToStaticMarkup(await mod.default({ params: { slug: p.slug } }));
      const moreHtml = (/<ul class="cmp-more">([\s\S]*?)<\/ul>/.exec(html) || [])[1] || "";
      const moreHrefs = [...moreHtml.matchAll(/<a href="([^"]+)"/g)].map((m) => m[1]);
      ok(moreHrefs.length > 0 && JSON.stringify(moreHrefs) === JSON.stringify(moreComparisonLinks(p).map((m) => m.href)), p.slug + ": rendered More comparisons list equals moreComparisonLinks(page), no duplicate hrefs (" + moreHrefs.length + ")");
      ok((html.match(/<h1(?:\s[^>]*)?>/g) || []).length === 1 && html.includes(">" + p.h1 + "</h1>"), p.slug + ": exactly one h1");
      const buys = html.match(/class="cmp-buy-main" href="\/api\/commerce\/go\?/g) || [];
      ok(buys.length === 4, p.slug + ": a ticket button on both sides, twice (" + buys.length + ")");
      ok(p.sides.every((s) => html.includes('data-compare-side="' + s.key + '"')), p.slug + ": both sides render");
      ok(html.includes("data-compare-credits") && p.sides.every((s) => html.includes(s.photo.credit)), p.slug + ": photo credits render under the photos");
      ok(html.includes('"@type":"FAQPage"') && p.faqs.every((f) => html.includes(f.q.replace(/'/g, "&#x27;"))), p.slug + ": FAQ renders with its markup");
      ok(html.includes("data-compare-stay") && /stay22\.com\/allez\/booking/.test(html), p.slug + ": Stay nearby box renders");
      ok(!/\bhttps?:\/\/(?:www\.)?(?:viator|undercovertourist|tiqets|klook)\.com/.test(html), p.slug + ": no raw partner URL in the HTML");
      if (p.seasonal) ok(html.includes("data-compare-dates-unavailable") && !html.includes("data-compare-offseason"), p.slug + ": with no event data the page says dates are refreshing, never that the season ended");
    }
    const hub = await loadComponent(root + "app/compare/page.js", root);
    const hubHtml = renderToStaticMarkup(hub.default());
    ok(COMPARE_PAGES.every((p) => hubHtml.includes('href="/compare/' + p.slug + '"')) && hubHtml.includes('"@type":"ItemList"'), "hub links every comparison with ItemList markup");
    const llms = await loadComponent(root + "app/llms.txt/route.js", root);
    const llmsText = await (await llms.GET()).text();
    ok(llmsText.includes("https://www.gowayfind.com/compare") && COMPARE_PAGES.every((p) => llmsText.includes("https://www.gowayfind.com/compare/" + p.slug)), "llms.txt lists the compare hub and every comparison page");
    ok(llmsText.includes("https://www.gowayfind.com" + PRESS_PATH) && llmsText.includes("https://www.gowayfind.com" + REPORTS_PATH), "llms.txt lists /press and /reports");
  } finally {
    delete process.env.NEXT_PHASE;
  }
}

if (fail.length) { console.error("test-compare-pages: FAIL"); for (const f of fail) console.error("  - " + f); process.exit(1); }
console.log(`test-compare-pages: OK - ${pass} assertions across ${COMPARE_PAGES.length} comparison pages`);
