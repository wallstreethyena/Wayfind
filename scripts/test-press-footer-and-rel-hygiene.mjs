#!/usr/bin/env node
/**
 * scripts/test-press-footer-and-rel-hygiene.mjs
 *
 * Locks two Wave 2 sitewide contracts:
 *   1. Footer discovery: app/layout.js links /press right beside /partners inside
 *      <nav className="wf-footer-company"> and links /reports in the Explore
 *      footer column alongside the published Florida reports.
 *   2. Non-guide affiliate rel hygiene: every monetized / affiliate anchor across
 *      non-guide app/ and lib/ surfaces carries BOTH rel="sponsored" AND
 *      rel="nofollow" (Google + non-Google crawlers), while non-monetized
 *      official/internal links never receive sponsored.
 *
 * Hermetic: zero network, zero live DB, zero process.env reads, zero React.act().
 * Must pass identically under both default NODE_ENV and NODE_ENV=production.
 */
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { nyeModel } from "../lib/newYearsEve.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const stripComments = (src) => src
  .replace(/\/\*[\s\S]*?\*\//g, " ")
  .replace(/(^|[^:"'`\\])\/\/[^\n]*/gm, "$1");

let pass = 0;
const failures = [];
function ok(cond, msg) {
  if (cond) pass++;
  else failures.push(msg);
}

function relTokensFromHtml(html) {
  const out = [];
  for (const m of html.matchAll(/<a\b[^>]*>/g)) {
    const tag = m[0];
    const hrefMatch = /\bhref="([^"]*)"/.exec(tag);
    const relMatch = /\brel="([^"]*)"/.exec(tag);
    const tokens = relMatch ? relMatch[1].trim().split(/\s+/).filter(Boolean) : [];
    out.push({ tag, href: hrefMatch ? hrefMatch[1] : "", rel: relMatch ? relMatch[1] : "", tokens });
  }
  return out;
}

function hasBothSponsoredAndNofollow(tokens) {
  return tokens.includes("sponsored") && tokens.includes("nofollow");
}

function walkJsFiles(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkJsFiles(full, out);
    else if (/\.(js|jsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

/**
 * Finds every JSX `rel="..."`, `rel={...}`, or object property `rel: "..."`
 * expression whose value mentions the token `sponsored` without ALSO mentioning
 * `nofollow` within the same rel expression.
 */
function findSponsoredWithoutNofollow(sourceText) {
  const clean = stripComments(sourceText);
  const violations = [];

  // 1) Quoted attribute rel="..." or rel='...'
  for (const m of clean.matchAll(/\brel\s*=\s*(["'])([^"']*)\1/g)) {
    const expr = m[2];
    if (/\bsponsored\b/.test(expr) && !/\bnofollow\b/.test(expr)) {
      violations.push(m[0]);
    }
  }

  // 2) JSX expression attribute rel={...} (balanced braces so concatenations like
  //    (sponsoredWebsite ? "sponsored " : "") + "nofollow noopener" are read whole)
  const attrStart = /\brel\s*=\s*\{/g;
  let m;
  while ((m = attrStart.exec(clean)) !== null) {
    let i = m.index + m[0].length;
    let depth = 1;
    let quote = null;
    while (i < clean.length && depth > 0) {
      const ch = clean[i];
      if (quote) {
        if (ch === "\\") { i += 2; continue; }
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'" || ch === "`") {
        quote = ch;
      } else if (ch === "{") {
        depth++;
      } else if (ch === "}") {
        depth--;
      }
      i++;
    }
    const expr = clean.slice(m.index + m[0].length, Math.max(m.index + m[0].length, i - 1));
    if (/\bsponsored\b/.test(expr) && !/\bnofollow\b/.test(expr)) {
      violations.push(`rel={${expr.trim()}}`);
    }
  }

  // 3) Object literal property rel: "..." or rel: '...' or rel: ternary
  for (const prop of clean.matchAll(/\brel\s*:\s*([^,\n}\)]+)/g)) {
    const expr = prop[1];
    if (/["'`][^"'`]*\bsponsored\b[^"'`]*["'`]/.test(expr) && !/\bnofollow\b/.test(expr)) {
      violations.push(prop[0].trim());
    }
  }

  return violations;
}

// ── 0. Self-test the violation scanner on negative fixtures (red-prove) ─────
{
  const bad1 = findSponsoredWithoutNofollow(`<a href="/api/commerce/go?x=1" rel="sponsored noopener">Book</a>`);
  const bad2 = findSponsoredWithoutNofollow(`<a href={u} rel={earning ? "noreferrer sponsored" : "noreferrer"}>Go</a>`);
  const bad3 = findSponsoredWithoutNofollow(`const props = { target: "_blank", rel: "noopener sponsored" };`);
  const good1 = findSponsoredWithoutNofollow(`<a href={u} rel={(sponsoredWebsite ? "sponsored " : "") + "nofollow noopener"}>Go</a>`);
  const good2 = findSponsoredWithoutNofollow(`<a href={u} rel="sponsored nofollow noopener">Go</a>`);
  ok(bad1.length === 1, `self-test: scanner catches rel="sponsored noopener" (got ${bad1.length})`);
  ok(bad2.length === 1, `self-test: scanner catches rel={earning ? "noreferrer sponsored" : ...} (got ${bad2.length})`);
  ok(bad3.length === 1, `self-test: scanner catches { rel: "noopener sponsored" } (got ${bad3.length})`);
  ok(good1.length === 0, `self-test: scanner accepts concatenated sponsored + nofollow expression (got ${good1.length})`);
  ok(good2.length === 0, `self-test: scanner accepts rel="sponsored nofollow noopener" (got ${good2.length})`);
}

// ── 1. Footer discovery: /press beside /partners + /reports hub link ────────
{
  const layout = stripComments(read("app/layout.js"));
  const companyNav = /<nav\s+className="wf-footer-company"[^>]*>([\s\S]*?)<\/nav>/.exec(layout);
  ok(!!companyNav, 'app/layout.js renders <nav className="wf-footer-company">');
  const navBody = companyNav ? companyNav[1] : "";
  ok(navBody.includes('<a href="/partners">Partners</a>'), 'wf-footer-company includes <a href="/partners">Partners</a>');
  ok(navBody.includes('<a href="/press">Press</a>'), 'wf-footer-company includes <a href="/press">Press</a>');
  ok(/<a href="\/partners">Partners<\/a>\s*<a href="\/press">Press<\/a>/.test(navBody),
    'wf-footer-company places <a href="/press">Press</a> immediately beside <a href="/partners">Partners</a>');

  const exploreCol = /<h2>Explore<\/h2>([\s\S]*?)<\/div>/.exec(layout);
  ok(!!exploreCol, "app/layout.js renders the Explore footer column");
  const exploreBody = exploreCol ? exploreCol[1] : "";
  ok(exploreBody.includes('<a href="/reports">Florida data reports</a>'),
    'Explore footer column links to the /reports Florida data reports hub');
  ok(exploreBody.includes('href="/reports/florida-holiday-lights-index-2026"')
    && exploreBody.includes('href="/reports/florida-holiday-events-2026"'),
    "Explore footer column keeps both published Florida report links");
  ok(existsSync(path.join(ROOT, "app/press/page.js")), "app/press/page.js exists on disk");
  ok(existsSync(path.join(ROOT, "app/reports/page.js")), "app/reports/page.js exists on disk");
}

// ── 2. Real SSR render / CALL verification across non-guide components ──────
{
  const { default: TrackedOfferLink } = await loadComponent(path.join(ROOT, "app/components/TrackedOfferLink.js"), ROOT);
  const trackedHtml = renderToStaticMarkup(createElement(TrackedOfferLink, {
    href: "/api/viator/go?q=Tampa&city=Tampa&surface=culture",
    label: "See tours",
    surface: "culture",
    slugKey: "culture_slug",
    slug: "tampa",
    city: "Tampa",
    category: "tours",
    provider: "viator",
    offerId: "search:Tampa",
    variant: "culture_item_v1",
    position: 1,
  }));
  const trackedAnchors = relTokensFromHtml(trackedHtml);
  ok(trackedAnchors.length === 1 && hasBothSponsoredAndNofollow(trackedAnchors[0].tokens),
    `TrackedOfferLink renders rel with sponsored + nofollow (got "${trackedAnchors[0]?.rel || ""}")`);

  const { default: HubConversion } = await loadComponent(path.join(ROOT, "app/components/HubConversion.js"), ROOT);
  const hubPaidHtml = renderToStaticMarkup(createElement(HubConversion, {
    surface: "culture",
    slugKey: "culture_slug",
    slug: "tampa",
    cta: {
      href: "/api/viator/go?q=Tampa&city=Tampa&surface=culture",
      label: "See tours in Tampa",
      monetized: true,
      provider: "viator",
      offerId: "search:Tampa",
      city: "Tampa",
      category: "tours",
    },
  }));
  const hubPaidAnchors = relTokensFromHtml(hubPaidHtml).filter((a) => a.href.startsWith("/api/viator/go"));
  ok(hubPaidAnchors.length === 1 && hasBothSponsoredAndNofollow(hubPaidAnchors[0].tokens),
    `HubConversion monetized CTA renders sponsored + nofollow (got "${hubPaidAnchors[0]?.rel || ""}")`);

  const hubFreeHtml = renderToStaticMarkup(createElement(HubConversion, {
    surface: "culture",
    slugKey: "culture_slug",
    slug: "tampa",
    cta: {
      href: "/things-to-do/tampa",
      label: "Explore Tampa",
      monetized: false,
    },
  }));
  const hubFreeAnchors = relTokensFromHtml(hubFreeHtml).filter((a) => a.href === "/things-to-do/tampa");
  ok(hubFreeAnchors.length === 1 && !hubFreeAnchors[0].tokens.includes("sponsored"),
    `HubConversion non-monetized CTA does not carry sponsored (got "${hubFreeAnchors[0]?.rel || ""}")`);

  const { default: PlacePageBookLink } = await loadComponent(path.join(ROOT, "app/components/PlacePageBookLink.js"), ROOT);
  const ppHtml = renderToStaticMarkup(createElement(PlacePageBookLink, {
    provider: "viator",
    offerId: "12345P1",
    contentId: "ChIJTestPlace",
    merchant: "Viator",
    product: "tickets",
  }));
  const ppAnchors = relTokensFromHtml(ppHtml);
  ok(ppAnchors.length === 1 && hasBothSponsoredAndNofollow(ppAnchors[0].tokens),
    `PlacePageBookLink renders sponsored + nofollow (got "${ppAnchors[0]?.rel || ""}")`);

  const { default: PlaceDealOffer } = await loadComponent(path.join(ROOT, "app/components/PlaceDealOffer.js"), ROOT);
  const dealPaidHtml = renderToStaticMarkup(createElement(PlaceDealOffer, {
    deal: {
      id: "d1",
      title: "Save on tickets",
      href: "/api/commerce/go?provider=undercover_tourist&offer=42&surface=place_deal",
      commerce: true,
      external: true,
      provider: "undercover_tourist",
      merchant: "Undercover Tourist",
      cta: "View deal",
    },
  }));
  const dealPaidAnchors = relTokensFromHtml(dealPaidHtml);
  ok(dealPaidAnchors.length === 1 && hasBothSponsoredAndNofollow(dealPaidAnchors[0].tokens),
    `PlaceDealOffer commerce deal renders sponsored + nofollow (got "${dealPaidAnchors[0]?.rel || ""}")`);

  const dealFreeHtml = renderToStaticMarkup(createElement(PlaceDealOffer, {
    deal: {
      id: "d2",
      title: "Free local promo",
      href: "https://localspot.example.org/specials",
      commerce: false,
      external: true,
      cta: "See special",
    },
  }));
  const dealFreeAnchors = relTokensFromHtml(dealFreeHtml);
  ok(dealFreeAnchors.length === 1 && !dealFreeAnchors[0].tokens.includes("sponsored"),
    `PlaceDealOffer non-commerce deal does not carry sponsored (got "${dealFreeAnchors[0]?.rel || ""}")`);

  const { default: TicketButton } = await loadComponent(path.join(ROOT, "app/events/[city]/[slug]/TicketButton.js"), ROOT);
  const tmHtml = renderToStaticMarkup(createElement(TicketButton, {
    url: "https://www.ticketmaster.com/test-show/event/0D0060000001",
    label: "Get tickets",
    eventId: "ev-tm-1",
  }));
  const tmAnchors = relTokensFromHtml(tmHtml);
  ok(tmAnchors.length === 1 && tmAnchors[0].href.startsWith("/api/ticketmaster/go?") && hasBothSponsoredAndNofollow(tmAnchors[0].tokens),
    `TicketButton Ticketmaster CTA renders /api/ticketmaster/go with sponsored + nofollow (got "${tmAnchors[0]?.rel || ""}")`);

  const orgHtml = renderToStaticMarkup(createElement(TicketButton, {
    url: "https://localtheater.example.org/tickets",
    label: "Get tickets",
    eventId: "ev-org-1",
  }));
  const orgAnchors = relTokensFromHtml(orgHtml);
  ok(orgAnchors.length === 1 && !orgAnchors[0].tokens.includes("sponsored"),
    `TicketButton non-earning organizer link does not carry sponsored (got "${orgAnchors[0]?.rel || ""}")`);

  const { default: MovieTicketButton } = await loadComponent(path.join(ROOT, "app/movies/[slug]/MovieTicketButton.js"), ROOT);
  const movieHtml = renderToStaticMarkup(createElement(MovieTicketButton, {
    href: "/api/commerce/go?provider=fandango&offer=999&surface=movie_detail",
    label: "Get tickets at Fandango",
    movieId: "movie-999",
    provider: "fandango",
    offerId: "999",
  }));
  const movieAnchors = relTokensFromHtml(movieHtml);
  ok(movieAnchors.length === 1 && hasBothSponsoredAndNofollow(movieAnchors[0].tokens),
    `MovieTicketButton renders sponsored + nofollow (got "${movieAnchors[0]?.rel || ""}")`);

  const { default: RailCard } = await loadComponent(path.join(ROOT, "app/components/RailCard.js"), ROOT);
  const railSameTabHtml = renderToStaticMarkup(createElement(RailCard, {
    title: "NYE Concert",
    cta: {
      label: "Get tickets",
      href: "/api/ticketmaster/go?u=https%3A%2F%2Fwww.ticketmaster.com%2Ftest&surface=nye_hub",
      external: false,
      sponsored: true,
    },
  }));
  const railSameTabAnchors = relTokensFromHtml(railSameTabHtml).filter((a) => a.href.startsWith("/api/ticketmaster/go"));
  ok(railSameTabAnchors.length === 1 && hasBothSponsoredAndNofollow(railSameTabAnchors[0].tokens),
    `RailCard same-tab sponsored CTA (external=false) renders sponsored + nofollow (got "${railSameTabAnchors[0]?.rel || ""}")`);

  const railNewTabHtml = renderToStaticMarkup(createElement(RailCard, {
    title: "Florida Aquarium",
    cta: {
      label: "Tickets",
      href: "/api/commerce/go?provider=viator&offer=501P1&surface=intent_rail",
      external: true,
      sponsored: true,
    },
  }));
  const railNewTabAnchors = relTokensFromHtml(railNewTabHtml).filter((a) => a.href.startsWith("/api/commerce/go"));
  ok(railNewTabAnchors.length === 1 && hasBothSponsoredAndNofollow(railNewTabAnchors[0].tokens) && railNewTabAnchors[0].tokens.includes("noopener"),
    `RailCard external sponsored CTA renders sponsored + nofollow + noopener (got "${railNewTabAnchors[0]?.rel || ""}")`);

  const railFreeHtml = renderToStaticMarkup(createElement(RailCard, {
    title: "Free Park Event",
    cta: {
      label: "Event details",
      href: "/florida-events/free-park-day",
      external: false,
      sponsored: false,
    },
  }));
  const railFreeAnchors = relTokensFromHtml(railFreeHtml).filter((a) => a.href === "/florida-events/free-park-day");
  ok(railFreeAnchors.length === 1 && !railFreeAnchors[0].tokens.includes("sponsored"),
    `RailCard non-sponsored internal CTA does not carry sponsored (got "${railFreeAnchors[0]?.rel || ""}")`);

  // Valentine's, Spring Break, Fall and Halloween listings all draw this card (HolidayPage).
  const { TicketCard } = await loadComponent(path.join(ROOT, "app/components/ChristmasTicketCard.js"), ROOT);
  const vdayHtml = renderToStaticMarkup(createElement(TicketCard, {
    row: { id: "v1", name: "Sunset Sail", chip: "Date idea", city: "Sarasota", photos: [], placeholder: { label: "Date idea" },
      price: { kind: "from", text: "$89" }, cta: { kind: "affiliate", href: "/api/commerce/go?provider=viator&offer=777P1&surface=valentines", label: "See availability ↗", via: "Tour tickets at Viator" } },
    chrome: {}, idPrefix: "hp-", surface: "valentines",
  }));
  const vdayAnchors = relTokensFromHtml(vdayHtml).filter((a) => a.href.startsWith("/api/commerce/go"));
  ok(vdayAnchors.length === 1 && hasBothSponsoredAndNofollow(vdayAnchors[0].tokens),
    `Holiday listing cards render sponsored + nofollow (got "${vdayAnchors[0]?.rel || ""}")`);

  const { offerLinkRel } = await loadComponent(path.join(ROOT, "app/components/sheets/Detail.js"), ROOT);
  const relPaid = offerLinkRel({ commerce: true }, "/api/commerce/go?provider=viator&offer=1");
  const relFree = offerLinkRel({}, "https://restaurant.example.org/menu");
  ok(/\bsponsored\b/.test(relPaid) && /\bnofollow\b/.test(relPaid),
    `Detail.offerLinkRel returns sponsored + nofollow for commerce offers (got "${relPaid}")`);
  ok(!/\bsponsored\b/.test(relFree),
    `Detail.offerLinkRel does not mark free operator offers sponsored (got "${relFree}")`);

  // lib/newYearsEve.js real builder check
  const nye = nyeModel([], "2026-12-09");
  const nyeAllCards = nye.all || [];
  const nyeAffiliateCards = nyeAllCards.filter((c) => c.ticket && c.ticket.href.startsWith("/api/"));
  const nyeOrganizerCards = nyeAllCards.filter((c) => c.ticket && !c.ticket.href.startsWith("/api/"));
  ok(nyeAffiliateCards.length > 0, `nyeModel produces real affiliate ticketed cards (got ${nyeAffiliateCards.length})`);
  ok(nyeAffiliateCards.every((c) => hasBothSponsoredAndNofollow(String(c.ticket.rel || "").split(/\s+/))),
    "every NYE affiliate ticket card emits sponsored + nofollow");
  ok(nyeOrganizerCards.every((c) => !String(c.ticket.rel || "").split(/\s+/).includes("sponsored") && String(c.ticket.rel || "").split(/\s+/).includes("nofollow")),
    "every NYE organizer ticket card emits nofollow without sponsored");
}

// ── 3. Repo-wide non-guide sweep: ZERO sponsored-without-nofollow anywhere ──
{
  const files = [
    ...walkJsFiles(path.join(ROOT, "app")),
    ...walkJsFiles(path.join(ROOT, "lib")),
  ].filter((full) => {
    const rel = path.relative(ROOT, full).replace(/\\/g, "/");
    if (rel === "app/home.js") return false;
    if (rel.startsWith("app/guides/")) return false;
    if (rel.startsWith("app/components/Guide")) return false;
    if (rel.startsWith("app/api/")) return false;
    return true;
  });

  ok(files.length >= 100, `repo-wide non-guide sweep scanned at least 100 files (scanned ${files.length})`);

  const allLeaks = [];
  for (const full of files) {
    const rel = path.relative(ROOT, full).replace(/\\/g, "/");
    const leaks = findSponsoredWithoutNofollow(read(rel));
    for (const leak of leaks) allLeaks.push(`${rel}: ${leak}`);
  }
  ok(allLeaks.length === 0,
    `zero non-guide files emit rel=sponsored without nofollow (found ${allLeaks.length}: ${allLeaks.slice(0, 8).join(" | ")})`);
}

// ── 4. Targeted checks for non-SSR commercial anchor wiring ─────────────────
{
  const areaInsight = stripComments(read("app/components/AreaInsight.js"));
  ok(/<a\s+href=\{book\}[^>]*rel="sponsored nofollow noreferrer"/.test(areaInsight),
    "AreaInsight Viator /api/viator/go Book link carries rel=\"sponsored nofollow noreferrer\"");

  const bestNearby = stripComments(read("app/components/BestNearby.js"));
  ok(/commerceHref\(\{\s*provider:\s*partner\.provider,[\s\S]{0,160}external:\s*true,\s*sponsored:\s*true/.test(bestNearby),
    "BestNearby partner RailCard CTA passes sponsored: true");
  ok(/cta=\{r\.booking_url\s*\?\s*\{\s*label:\s*"Book \\u2197",\s*href:\s*r\.booking_url,\s*external:\s*true,\s*sponsored:\s*true\s*\}/.test(bestNearby),
    "BestNearby Viator experience RailCard CTA passes sponsored: true");

  const intentRail = stripComments(read("app/components/IntentRail.js"));
  ok(/commerceHref\(\{\s*provider:\s*partner\.provider,[\s\S]{0,160}external:\s*true,\s*sponsored:\s*true/.test(intentRail),
    "IntentRail partner RailCard CTA passes sponsored: true");

  const mapScreen = stripComments(read("app/components/screens/Map.js"));
  ok(/evEarning\s*\?\s*"noreferrer sponsored nofollow"\s*:\s*"noreferrer"/.test(mapScreen),
    "Map event preview ticket anchor marks earning /api/*/go links sponsored + nofollow");

  const detailSheet = stripComments(read("app/components/sheets/Detail.js"));
  ok(/isEarningGoHref\(_href\)\s*\?\s*"noreferrer sponsored nofollow"\s*:\s*"noreferrer"/.test(detailSheet),
    "Detail nearby events ticket anchor marks earning /api/*/go links sponsored + nofollow");
}

if (failures.length > 0) {
  console.error(`test-press-footer-and-rel-hygiene: FAIL (${failures.length} failure(s), ${pass} passed):`);
  for (const f of failures) console.error("  - " + f);
  process.exit(1);
}

console.log(`test-press-footer-and-rel-hygiene: OK — ${pass} assertions passed (footer /press + /reports links, SSR render/CALL rel checks, zero non-guide sponsored-without-nofollow leaks)`);
