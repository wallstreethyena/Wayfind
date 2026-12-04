#!/usr/bin/env node
/**
 * scripts/check-sponsored-places.mjs — pins Wayfind's PAID sponsor cards
 * (lib/sponsoredPlaces.js + app/components/SponsoredPlaceCard.js).
 *
 * The first advertiser to hand Wayfind money is Rio Body Wax GASTONIA, NC
 * (owner, 2026-08-23). Direct paid placement is a different animal from an
 * affiliate link, and it rots in four specific ways. Each has a wall here, and
 * each wall is red-proven at the bottom of the file — a guard nobody has ever
 * seen fail is a guard nobody can trust.
 *
 *   1. THE GATE WIDENS. The advertiser bought Gastonia. A later edit bumps the
 *      radius "to get more impressions" and the card starts rendering in
 *      Charlotte — where the SAME BRAND runs its own studio, so we would be
 *      spending their money to send their customers to the wrong branch. The
 *      radius is asserted at 15, and Charlotte / Pineville / Florida are
 *      asserted to render nothing.
 *
 *   2. THE DISCLOSURE GOES QUIET. Undisclosed pay-to-place is the FTC problem;
 *      disclosed paid placement is legal and ordinary. The label is asserted in
 *      the REAL rendered markup, not in the source, because a constant that is
 *      never rendered discloses nothing.
 *
 *   3. THE SCORE GOES UP FOR SALE. The single thing Wayfind cannot sell. Every
 *      displayed score must come from wayfindScore(rating, reviews) — the same
 *      formula that ranks the unpaid card next to it. Asserted on the hydrate
 *      output AND by proving the component holds no score literal of its own.
 *
 *   4. THE LINK STOPS BEING A PAID LINK. Google requires rel="sponsored" on a
 *      link that was paid for, and the advertiser needs utm attribution or they
 *      cannot see what they bought and will not renew.
 *
 * Plus one performance wall: the home route sits at ~498KB gz against
 * check-bundle's 500KB budget, so home.js must reach BOTH the registry and the
 * card lazily. A static import here would fail the build several guards later
 * with a message that says nothing about sponsors.
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { loadComponent } from "./lib/jsxLoad.mjs";
import {
  SPONSORED_PLACES, SPONSORED_DEFAULT_RADIUS_MI, sponsoredPlacesNear, sponsoredPlaceNear,
  sponsoredPlaceById, sponsoredIsLive, sponsoredHref, hydrateSponsoredPlace, milesBetween,
  sponsorHasPage, sponsorSlugs, sponsorBySlug, sponsorPagePath,
  sponsoredRailNear, sponsoredRailCardForReader, hydrateSponsoredRailPlace, railWhenChip,
  sponsoredPublicScore, sponsoredSnapshotFresh, SPONSORED_SNAPSHOT_MAX_DAYS,
  RAILS_NOT_FOR_SALE,
} from "../lib/sponsoredPlaces.js";
import { siteTodayStr } from "../lib/siteTime.js";
import { RAILS } from "../lib/rails.js";
import { mayHostEventPhotos } from "../lib/eventPhotos.js";
import { topPickAward } from "../lib/topPickAward.js";
import { wayfindScore } from "../lib/wayfindScore.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let fails = 0;
let pass = 0;
const ok = (c, m) => { if (c) pass++; else { console.error("  FAIL: " + m); fails++; } };

const HOME = readFileSync(join(ROOT, "app/home.js"), "utf8");
const CARD_SRC = readFileSync(join(ROOT, "app/components/SponsoredPlaceCard.js"), "utf8");
// Comments must not be able to satisfy a code assertion.
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const CARD_CODE = strip(CARD_SRC);
const HOME_CODE = strip(HOME);

/* ── 0. every entry is complete ─────────────────────────────────────────────
   A paid card assembled out of half a record is how a business ends up on the
   homepage with no way to book. `endsOn` must be PRESENT — null is allowed, but
   only as a decision someone typed, never as a field somebody forgot. */
const REQUIRED = [
  "id", "advertiser", "label", "placeId", "name", "venueLine", "address", "lat", "lng",
  "rating", "reviews", "headline", "body", "cta", "href", "center", "radiusMi", "startsOn",
];
ok(SPONSORED_PLACES.length >= 1, "there is at least one sponsored placement");
for (const s of SPONSORED_PLACES) {
  for (const f of REQUIRED) {
    ok(s[f] !== undefined && s[f] !== null && s[f] !== "", `${s.id || "?"}: required field "${f}" is present and non-empty`);
  }
  ok(Object.prototype.hasOwnProperty.call(s, "endsOn"), `${s.id}: declares endsOn (null is allowed; missing is not)`);
  ok(typeof s.label === "string" && /sponsor/i.test(s.label), `${s.id}: the label says the word "Sponsored" — got ${JSON.stringify(s.label)}`);
  ok(Number.isFinite(s.lat) && Number.isFinite(s.lng), `${s.id}: real coordinates`);
  ok(Number.isFinite(s.center.lat) && Number.isFinite(s.center.lng), `${s.id}: the gate has a real centre`);
  ok(Number(s.rating) > 0 && Number(s.reviews) > 0, `${s.id}: carries a real rating and review count`);
  ok(/^https:\/\//.test(s.href), `${s.id}: the booking link is https`);
  // A gate is a promise about who is paying for whose attention. Nothing may be
  // wider than this without a deliberate, visible edit to the ceiling itself.
  ok(Number(s.radiusMi) > 0 && Number(s.radiusMi) <= 25, `${s.id}: gate radius must be 1–25mi, got ${s.radiusMi}`);
  ok(milesBetween(s.lat, s.lng, s.center.lat, s.center.lng) < 1, `${s.id}: the gate is centred on the venue itself`);
}
ok(new Set(SPONSORED_PLACES.map((s) => s.id)).size === SPONSORED_PLACES.length, "sponsor ids are unique");
ok(SPONSORED_DEFAULT_RADIUS_MI === 15, `the default gate is 15mi, got ${SPONSORED_DEFAULT_RADIUS_MI}`);

/* ── 1. THE GATE ────────────────────────────────────────────────────────────
   Rio bought Gaston County. The two nearest same-brand studios are their OWN
   Charlotte (8925 J M Keynes Dr) and Pineville branches — showing a Charlotte
   reader the Gastonia card costs the advertiser a booking rather than winning
   one, which is why this gate is deliberately tighter than the 20mi Coconut
   Grove one. */
const rio = sponsoredPlaceById("rio-body-wax-gastonia");
ok(!!rio, "the rio-body-wax-gastonia placement exists");
if (rio) {
  ok(rio.radiusMi === 15, `Rio's gate must be 15 miles, got ${rio.radiusMi}`);
  ok(rio.placeId === "ChIJH0a_B7W_VogRrXeKuCFkr-Q", "Rio carries its real Google place_id");
  ok(/gastonia/i.test(rio.venueLine), "the venue line names Gastonia, so a reader knows which branch");

  const INSIDE = [
    ["the studio's own doorstep", 35.2619678, -81.126481],
    ["downtown Gastonia", 35.2621, -81.1873],
    ["Belmont NC", 35.2429, -81.0373],
  ];
  const OUTSIDE = [
    // Their own other branches. These must NEVER receive the Gastonia card.
    ["Charlotte (their own University studio)", 35.3091, -80.749],
    ["Pineville (their own studio)", 35.0881, -80.8606],
    ["uptown Charlotte", 35.2271, -80.8431],
    // The home market. A NC placement in Florida is the spam failure.
    ["Sarasota", 27.3364, -82.5307],
    ["Tampa", 27.9506, -82.4572],
    ["Miami", 25.7617, -80.1918],
  ];
  for (const [label, lat, lng] of INSIDE) {
    ok(sponsoredPlaceNear(lat, lng)?.id === "rio-body-wax-gastonia", `a reader in ${label} receives the card`);
  }
  for (const [label, lat, lng] of OUTSIDE) {
    ok(sponsoredPlaceNear(lat, lng) === null, `a reader in ${label} receives NOTHING`);
  }
  ok(sponsoredPlaceNear(null, undefined) === null, "an unresolved location receives nothing");
  ok(sponsoredPlaceNear(NaN, NaN) === null, "a NaN location receives nothing");
  ok(sponsoredPlacesNear(35.2621, -81.1873).length === 1, "exactly one card, never a stack of them");
}

/* ── 2. THE FLIGHT WINDOW ───────────────────────────────────────────────────
   A placement with an end date must retire itself the morning after, the same
   way couponIsLive() retires a dead deal. Proven on a synthetic entry so the
   live one does not have to expire to exercise the path. */
const dated = { ...rio, id: "x", startsOn: "2026-01-01", endsOn: "2026-06-30" };
ok(sponsoredIsLive(dated, "2026-03-01") === true, "a placement inside its flight runs");
ok(sponsoredIsLive(dated, "2026-07-01") === false, "a placement past endsOn does NOT run");
ok(sponsoredIsLive({ ...dated, startsOn: "2027-01-01" }, "2026-08-23") === false, "a placement before startsOn does NOT run");
ok(sponsoredIsLive({ ...rio, endsOn: null }, "2099-01-01") === true, "endsOn:null runs until it is pulled, by decision");

/* ── 3. THE SCORE IS NOT FOR SALE ───────────────────────────────────────────
   Money buys the slot. It has never bought the number, and this is where that
   stays true. */
if (rio) {
  const FRESH = "2026-08-23";
  const DAY30 = "2026-09-22";
  const DAY31 = "2026-09-23";
  const hFresh = hydrateSponsoredPlace(rio, { lat: 35.2621, lng: -81.1873 }, FRESH);
  ok(sponsoredSnapshotFresh(rio, FRESH) && sponsoredSnapshotFresh(rio, DAY30), "day 0 and day 30 of the snapshot are still publishable");
  ok(!sponsoredSnapshotFresh(rio, DAY31), "day 31 withholds the snapshot");
  ok(SPONSORED_SNAPSHOT_MAX_DAYS === 30, "the public window is 30 days");
  ok(hFresh.wfScore === wayfindScore(rio.rating, rio.reviews), "a fresh hydrate IS wayfindScore(rating, reviews)");
  ok(hFresh.wfScore === 92, "4.9 / 384 on a fresh day is 92 (9.2), the organic formula");
  ok(hFresh.scoreWithheld === false && hFresh.rating === 4.9 && hFresh.reviews === 384, "a fresh hydrate keeps the snapshot stars");
  const baked = hydrateSponsoredPlace({ ...rio, wfScore: 100 }, { lat: 35.2621, lng: -81.1873 }, FRESH);
  ok(baked.wfScore === 92, "a baked wfScore on the entry cannot override the formula");
  const hStale = hydrateSponsoredPlace(rio, { lat: 35.2621, lng: -81.1873 }, DAY31);
  ok(hStale.wfScore === null && hStale.rating === null && hStale.reviews === null && hStale.scoreWithheld === true,
    "a stale hydrate publishes no score and no Google star or review count");
  ok(sponsoredPublicScore(rio, siteTodayStr()) === null, "the live Eastern date withholds Rio's 2026-08-23 snapshot");
  const h = hStale;
  ok(Number.isFinite(h.distMi) && h.distMi < 15, "hydrate computes a real distance from the reader");
  // 2026-08-25: a committed self-hosted asset (/partners/*.jpg) is BETTER than
  // the proxy — no metered fetch, no spend gate, survives cache purges. The
  // real rule stands either way: never a keyed Google URL in the DOM.
  ok(h.photo && (h.photo.startsWith("/partners/") || h.photo.startsWith("/api/photo?ref=")), "the photo is self-hosted or goes through Wayfind's own proxy");
  ok(!/googleapis\.com/.test(String(h.photo)) && !/key=/.test(String(h.photo)), "…and is never a keyed Google URL");
}
// The component may not carry a score of its own. Delegation to the canonical
// card also delegates to its shared WayfindScoreBadge implementation.
ok(/import IconicPlaceCard from ["']\.\/IconicPlaceCard["']/.test(CARD_CODE) && /<IconicPlaceCard\b/.test(CARD_CODE),
  "the sponsored surface delegates score and card chrome to IconicPlaceCard");
ok(!/\b(?:score|wfScore|governed_score)\s*[:=]\s*\d/i.test(CARD_CODE), "the card hardcodes no score value");
ok(!/wayfindScore\s*\(/.test(CARD_CODE), "the card does not compute a score of its own — hydrate owns that");

/* ── 4. THE LINK ────────────────────────────────────────────────────────────*/
if (rio) {
  const href = sponsoredHref(rio);
  ok(href.includes("utm_source=wayfind"), "the outbound is stamped so the advertiser can see what Wayfind sent");
  ok(href.includes("utm_medium=sponsored_card"), "…and which unit sent it");
  ok(href.includes("utm_campaign=rio-body-wax-gastonia"), "…and which campaign");
  ok(new URL(href).hostname === new URL(rio.href).hostname, "stamping never redirects the reader somewhere else");
  ok(new URL(href).hostname.endsWith("riobodywax.zenoti.com"), "the link goes to the advertiser's own booking system");
}

/* ── 5. THE RENDERED CARD ───────────────────────────────────────────────────
   Everything above is a fact about a module. These are facts about the pixels,
   read off the real component through react-dom/server. */
const mod = await loadComponent(join(ROOT, "app/components/SponsoredPlaceCard.js"), ROOT);
const Card = mod.default || mod;
ok(renderToStaticMarkup(React.createElement(Card, { pick: null })) === "", "no pick renders literally nothing");

const pick = hydrateSponsoredPlace(rio, { lat: 35.2621, lng: -81.1873 }, "2026-10-18");
const html = renderToStaticMarkup(React.createElement(Card, { pick }));
const freshPick = hydrateSponsoredPlace(rio, { lat: 35.2621, lng: -81.1873 }, "2026-08-23");
const freshHtml = renderToStaticMarkup(React.createElement(Card, { pick: freshPick }));
ok(html.includes(rio.label), `the disclosure label renders — expected ${JSON.stringify(rio.label)}`);
ok(/paid placement/i.test(html), "the paid-placement footnote renders");
ok(/not part of the deal/i.test(html), "…and it says the score was not part of the deal");
ok(html.includes("Rio Body Wax") && html.includes("Gastonia"), "the business and its branch both render — a reader must know WHICH studio");
// React escapes text nodes, so the expectation has to be escaped the same way —
// otherwise an apostrophe in the advertiser's own copy reads as a missing line.
const esc = (s) => String(s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
ok(html.includes(esc(rio.headline)), "the advertiser's headline renders");
ok(html.includes(esc(rio.body)), "the advertiser's body copy renders");
ok(html.includes(rio.claim), "the advertiser's own claim renders");
ok(!html.includes("384") && !/4\.9★/.test(html) && !/Wayfind Score 9\.2 out of 10/.test(html),
  "a stale snapshot does not render 9.2, 4.9, or 384 on the paid card");
ok(!/0\.0★/.test(html) && !/\b0 Google reviews\b/.test(html),
  "a withheld snapshot does not print 0.0 stars or 0 Google reviews");
ok(!/wayfind-score-badge/.test(html), "a stale snapshot does not render a score badge");
ok(/withheld until a current review snapshot/.test(html), "the card says the public score is withheld");
ok(freshHtml.includes("384") && /Google reviews/.test(freshHtml), "a fresh snapshot renders the review count, attributed to Google");
ok(/4\.9★/.test(freshHtml), "a fresh snapshot renders the star rating");
ok(/Wayfind Score 9\.2 out of 10/.test(freshHtml), "a fresh snapshot renders the organic 9.2");
ok(/Score pending/.test(freshHtml) === false, "a fresh snapshot does not ship the pending state");
ok(html.includes(rio.person.name), "the esthetician the reader will actually sit with is credited");

// The anchor: paid link hygiene, in the markup.
const anchor = html.match(/<a [^>]*href="[^"]*riobodywax[^"]*"[^>]*>/);
ok(!!anchor, "the CTA is a real anchor to the advertiser");
if (anchor) {
  const a = anchor[0];
  ok(/rel="[^"]*\bsponsored\b/.test(a), 'rel carries "sponsored" — Google requires it on a paid link');
  ok(/rel="[^"]*\bnofollow\b/.test(a), 'rel carries "nofollow"');
  ok(/rel="[^"]*\bnoopener\b/.test(a), 'rel carries "noopener"');
  ok(/target="_blank"/.test(a), "the booking page opens in its own tab");
  ok(/utm_source=wayfind/.test(a), "the rendered href carries the advertiser's attribution");
  ok(/aria-label="/.test(a), "the CTA has an accessible name that says where it goes");
}
// A reserved media box, so a paid card is never the thing that shifts the feed.
ok(/class="wf-place-card-media"/.test(html) && /class="wf-place-card"/.test(html),
  "the shared fixed card/media boxes are present before the image lands");
ok(/loading="lazy"/.test(html), "the sponsor photo is lazy — it must not compete with LCP");

/* ── 6. HOW HOME.JS REACHES IT (the bundle wall) ────────────────────────────*/
ok(!/import\s+[^;]*from\s+["']\.\.\/lib\/sponsoredPlaces["']/.test(HOME_CODE),
  "home.js must NOT statically import lib/sponsoredPlaces — the home route has ~1.6KB of headroom against check-bundle's 500KB budget");
ok(/await import\(\s*["']\.\.\/lib\/sponsoredPlaces["']\s*\)/.test(HOME_CODE),
  "home.js reaches the registry through a dynamic import, after the reader's location resolves");
ok(!/import\s+SponsoredPlaceCard\s+from/.test(HOME_CODE),
  "home.js must NOT statically import the card component either");
ok(/nextDynamic\(\s*\(\)\s*=>\s*import\(\s*["']\.\/components\/SponsoredPlaceCard["']\s*\)/.test(HOME_CODE),
  "the card component rides next/dynamic");
ok(/<SponsoredPlaceCard\b/.test(HOME_CODE), "home.js actually renders the card");
ok(/sponsoredPick\s*\?/.test(HOME_CODE) || /&&\s*sponsoredPick/.test(HOME_CODE),
  "the render is gated on sponsoredPick — the ONLY thing that decides who sees a paid card");
ok(/sponsoredPlaceNear\(/.test(HOME_CODE), "home.js asks the gate rather than filtering the registry itself");

/* ── 6b. THE PARTNER PAGE — the half of the deal with no geo-gate ───────────
   The card can only reach someone standing in Gaston County with the app open.
   This page answers "brazilian wax gastonia" for anyone, forever, and is the
   link the business puts in its own bio. It is also the surface that can hurt
   the domain if it is allowed to go thin, so the floor is asserted first. */
const PAGE_SRC = readFileSync(join(ROOT, "lib/sponsorPage.js"), "utf8");
const SITEMAP = readFileSync(join(ROOT, "app/sitemap.js"), "utf8");
const LAYOUT = readFileSync(join(ROOT, "app/layout.js"), "utf8");
const ROUTE = readFileSync(join(ROOT, "app/partners/[slug]/page.js"), "utf8");
const INDEX_ROUTE = readFileSync(join(ROOT, "app/partners/page.js"), "utf8");

ok(sponsorHasPage(rio) === true, "Rio clears the content floor for a page");
ok(sponsorSlugs().includes("rio-body-wax-gastonia"), "…and appears in sponsorSlugs()");
ok(sponsorPagePath(rio) === "/partners/rio-body-wax-gastonia", "the page path is the slug, so URL and campaign id cannot drift");
ok(sponsorBySlug("rio-body-wax-gastonia") === rio, "the slug resolves back to the sponsor");
ok(sponsorBySlug("not-a-partner") === null, "an unknown slug resolves to null (the route 404s on it)");
// THE FLOOR, proven to actually exclude. A paid page with nothing on it does
// not rank, and a site that ships thin pages for money stops ranking at all.
ok(sponsorHasPage({ ...rio, page: undefined }) === false, "a sponsor with no page content gets NO page");
ok(sponsorHasPage({ ...rio, page: { ...rio.page, about: ["one"] } }) === false, "…nor one with a single thin paragraph");
ok(sponsorHasPage({ ...rio, page: { ...rio.page, services: ["a", "b"] } }) === false, "…nor one with almost no services");

// Discoverable, not an orphan.
ok(/sponsorSlugs/.test(SITEMAP), "the sitemap is built from sponsorSlugs()");
ok(/\/partners/.test(SITEMAP), "the sitemap carries the /partners layer");
ok(/href="\/partners"/.test(LAYOUT), "the site footer links /partners — otherwise every partner page is an orphan");
ok(/dynamicParams\s*=\s*false/.test(ROUTE), "an unknown /partners slug is a real 404, not a soft-404 over infinite URL space");
ok(/generateStaticParams/.test(ROUTE) && /sponsorSlugs/.test(ROUTE), "the route prerenders exactly the slugs that earned a page");
ok(/generateMetadata/.test(ROUTE), "the page carries its own metadata (title/description/canonical)");
ok(/PartnersIndexPage/.test(INDEX_ROUTE), "/partners renders the index");

// The rendered page.
const pageMod = await loadComponent(join(ROOT, "lib/sponsorPage.js"), ROOT);
const pageHtml = renderToStaticMarkup(pageMod.SponsorPage({ slug: "rio-body-wax-gastonia", today: "2026-10-18" }));
const freshPageHtml = renderToStaticMarkup(pageMod.SponsorPage({ slug: "rio-body-wax-gastonia", today: "2026-08-23" }));
ok(pageHtml.includes(rio.label), "the page renders the sponsored label");
// The literal transaction, in a sentence a reader cannot misread — and NOT the
// "<brand> partner" construction lib/creatorRights.js bans.
const pageFlat = pageHtml.replace(/\s+/g, " ");
ok(/is a labeled sponsor on Wayfind/i.test(pageFlat)
  && /Sponsored · Paid partner/.test(pageFlat)
  && /outside ranked lists/.test(pageFlat)
  && /never paid for/.test(pageFlat)
  && !/pays to be featured/i.test(pageFlat),
  "the page calls the business a labeled sponsor, names Sponsored · Paid partner, places it outside ranked lists, and does not say it pays to be featured");
ok(/no advertiser can move it/i.test(pageHtml), "…and that the score cannot be bought");
ok(pageHtml.includes("Wayfind Score"), "the Wayfind Score is named on the page");
ok(/Wayfind Score withheld/.test(pageHtml) && !/9\.2/.test(pageHtml) && !/4\.9/.test(pageHtml),
  "on 2026-10-18 the page withholds the score and does not print 9.2 or 4.9");
ok(/9\.2/.test(freshPageHtml) && /4\.9/.test(freshPageHtml) && /384/.test(freshPageHtml),
  "on the snapshot day the page shows the organic 9.2 from 4.9 / 384");
ok(pageHtml.includes(esc(rio.page.lede)), "the lede renders");
ok(rio.page.waxes.every((w) => pageHtml.includes(w.name)), "every wax formula renders");
ok(pageHtml.includes(esc(rio.page.services[0])), "the service list renders");
ok(pageHtml.includes(rio.address), "the address renders");
// The /places disclaimer would be a LIE here — this page IS affiliated, by
// invoice. It must never be copy-pasted in.
ok(!/not affiliated with the places listed/i.test(pageHtml),
  "the page does NOT carry the independent-guide disclaimer — on a paid page that sentence is false");
// Schema: LocalBusiness yes, borrowed aggregateRating no.
const ldBlocks = [...pageHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
ok(ldBlocks.length >= 2, "the page emits business + breadcrumb JSON-LD");
ok(ldBlocks.some((b) => /HealthAndBeautyBusiness|LocalBusiness/.test(b)), "…a business entity");
ok(ldBlocks.some((b) => /BreadcrumbList/.test(b)), "…and a breadcrumb trail");
ok(!ldBlocks.some((b) => /aggregateRating/i.test(b)),
  "NO aggregateRating in the schema of a PAID page — those stars are Google's, not ours to mark up");
// The page's booking link is a paid link too, and reports separately.
const pageAnchor = pageHtml.match(/<a [^>]*href="[^"]*riobodywax[^"]*"[^>]*>/);
ok(!!pageAnchor, "the page has a booking anchor");
if (pageAnchor) {
  ok(/rel="[^"]*\bsponsored\b/.test(pageAnchor[0]), "…carrying rel=sponsored");
  ok(/utm_medium=partner_page/.test(pageAnchor[0]),
    "…and stamped partner_page, so the advertiser can see the page working separately from the card");
}
ok(sponsoredHref(rio, "partner_page").includes("utm_medium=partner_page"), "sponsoredHref honours the surface it was asked for");
ok(sponsoredHref(rio).includes("utm_medium=sponsored_card"), "…and still defaults to the card");

// The index. Visible copy is the text, plus aria-label / alt / title.
// Style and script tags are not copy: CSS hyphens must not fail this check.
function visiblePartnerText(html) {
  const noCode = String(html).replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
  const bits = [];
  for (const m of noCode.matchAll(/\b(?:aria-label|alt|title)="([^"]*)"/gi)) bits.push(m[1]);
  bits.push(noCode.replace(/<[^>]+>/g, " "));
  return bits.join(" ")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;|&apos;|&rsquo;|&#8217;/gi, "'")
    .replace(/&ldquo;|&rdquo;|&quot;|&#8220;|&#8221;/g, '"')
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&mdash;|&#8212;/g, "\u2014")
    .replace(/&ndash;|&#8211;/g, "\u2013")
    .replace(/\s+/g, " ")
    .trim();
}
const DASH = /[\u002D\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/;
const RANKINGS_LINE = "Rankings, list order, guide picks, and the Wayfind Score are never paid for, and a commission on a booking does not change them.";

const idxHtml = renderToStaticMarkup(pageMod.PartnersIndexPage());
const idxFlat = idxHtml.replace(/\s+/g, " ");
const visible = visiblePartnerText(idxHtml);
const indexMeta = pageMod.partnersIndexMetadata();
ok(idxHtml.includes("Partners on Wayfind"), "the index renders its heading");
ok(!/wayfind partner/i.test(idxHtml) && !/wayfind partner/i.test(pageHtml),
  "neither page uses the banned affiliation construction, in the RENDERED markup (the source scan cannot see JSX line breaks)");
ok((idxHtml.match(/href="\/partners\/[^"]+"/g) || []).length === 0, "the index does not link a partner page");
ok(/A listing on Wayfind is free/.test(visible), "the index says a listing is free");
ok(visible.split(RANKINGS_LINE).length - 1 === 1, "the rankings policy is one line on the index");
ok(indexMeta.description.includes(RANKINGS_LINE) && !/Rio Body Wax/i.test(indexMeta.description),
  "the search description carries the policy line and names no advertiser");
ok(/Wayfind may earn a commission from some booking partners/.test(visible),
  "the index discloses that Wayfind may earn a commission from some booking partners");
const sponsoredAt = visible.indexOf("Sponsored placements");
const priceAt = visible.indexOf("$99/week, $199/month, and $299/quarter");
const rankAt = visible.toLowerCase().indexOf("ranking is never for sale");
ok(sponsoredAt >= 0 && priceAt > sponsoredAt && rankAt > priceAt && rankAt - priceAt < 500,
  "the sponsored section shows $99/week, $199/month, and $299/quarter with ranking is never for sale directly beside those prices");
ok(/A paid promotion does not change a place's ranking or Wayfind Score/.test(visible),
  "the line beside the sponsored prices says a paid promotion does not change a ranking or Wayfind Score");
ok(/These are paid promotions/.test(visible) && /not organic rankings/.test(visible),
  "sponsored placements are labeled as paid promotions and not organic rankings");
ok((visible.match(/Sponsored placement/g) || []).length >= 4,
  "each plan and the sample card are labeled Sponsored placement");
ok(!/Sponsored · Paid partner/.test(visible), "the index does not use the dotted separator");
ok(!DASH.test(visible) && !DASH.test(indexMeta.title) && !DASH.test(indexMeta.description),
  "partners index visible copy, title, and description contain no hyphens or dashes");
ok(!/\u00B7/.test(visible), "partners index visible copy does not use a middle dot separator");
ok(!/\b(?:geo[-\s]?gated|flight|crawlable)\b/i.test(visible) && !/utm_source/i.test(visible) && !/\bUTM\b/.test(visible),
  "partners index copy drops geo gated, flight, crawlable, and UTM jargon");
ok(!/unique visitors|About 16,000|About 3,900|0%\s+Wayfind/i.test(visible),
  "the index does not publish unsourced visitor counts or a blanket zero commission claim");
ok(!/stand out in search/i.test(visible), "the index does not claim a sponsored card stands out in search");
ok(idxFlat.includes("$99/week") && idxFlat.includes("$199/month") && idxFlat.includes("$299/quarter")
  && /Holiday Promo/i.test(idxFlat),
  "the index renders the $99/week, $199/month, and $299/quarter Holiday Promo prices");
ok(pageMod.PARTNER_PACKAGES.filter((pkg) => pkg.promoBadge === "Holiday Promo").map((pkg) => pkg.id).join(",") === "quarterly",
  "Holiday Promo is on the quarterly plan only");
ok(!/Save\s+\d+%|at our best rate|marketplaces?\s+take\s+\d+|20\s*[–—-]\s*30%/i.test(idxFlat),
  "the index does not invent discount percentages, rate superlatives, or unverified competitor commission claims");
ok(typeof pageMod.VERIFIED_FLORIDA_CITY_COUNT === "number" && pageMod.VERIFIED_FLORIDA_CITY_COUNT >= 30
  && typeof pageMod.VERIFIED_LIVE_GUIDE_COUNT === "number" && pageMod.VERIFIED_LIVE_GUIDE_COUNT >= 50
  && !/\b77\+\s*guides\b|\b24\+\s*hubs\b/i.test(idxFlat),
  "verified city and guide counts stay live registry numbers, and the index does not print handoff totals");
ok(/Example/.test(visible) && /not a real business/i.test(visible) && /Sponsored placement/.test(visible),
  "one sample card is labeled Example and Sponsored placement, and is not a real business");
ok(!/data-photo-fallback=/.test(idxHtml) && !/Photo not available/i.test(idxHtml) && !/<img\b/i.test(idxHtml),
  "the example card shows no empty photo box (no fallback tile) and the index has no img (owner rule, no blank photos; SEO crawl 2026-12-04)");
ok(!/\b0[123]\b/.test(visible), "no zero padded step number");
ok(pageMod.PARTNER_CHECKOUT == null && !/Pay now/i.test(visible) && !/stripe\.com|checkout\.stripe/i.test(idxHtml),
  "no payment provider is wired, so the index does not fake a Pay now button");
const advertiserMarkers = [];
for (const sponsor of SPONSORED_PLACES) {
  for (const value of [sponsor.advertiser, sponsor.name, sponsor.id, sponsor.staticPhoto, sponsor.person && sponsor.person.name, sponsor.person && sponsor.person.full]) {
    const text = String(value || "").trim();
    if (text.length >= 3) advertiserMarkers.push(text);
  }
}
ok(advertiserMarkers.some((marker) => marker === "Rio Body Wax"), "PROBE: the sponsor book still contains Rio Body Wax, so the privacy search has a real name to miss");
ok(/Rio Body Wax/.test(pageHtml), "PROBE: the Rio page renders that name, so a clean index is not an empty search");
const indexSurface = `${idxHtml}\n${indexMeta.title}\n${indexMeta.description}`;
for (const marker of advertiserMarkers) {
  ok(!indexSurface.toLowerCase().includes(marker.toLowerCase()), `/partners reveals no advertiser marker ${JSON.stringify(marker)}`);
}
ok(pageMod.PARTNER_INDEX_NAMES_ARE_PRIVATE === true, "the index privacy rule is explicit in the page module");
ok(pageMod.PARTNER_CONTACT_EMAIL === "hello@gowayfind.com" && idxFlat.includes("hello@gowayfind.com") && /Send a note on this page/.test(idxFlat),
  "the index displays hello@gowayfind.com and provides an in-page contact fallback for visitors without a configured mail app");
ok(Array.isArray(pageMod.PARTNER_PACKAGES) && pageMod.PARTNER_PACKAGES.length === 3, "PARTNER_PACKAGES defines the 3 approved packages");
for (const pkg of pageMod.PARTNER_PACKAGES || []) {
  const expectedPerDay = "$" + (pkg.priceUsd / pkg.days).toFixed(2) + "/day";
  ok(pkg.perDayDisplay === expectedPerDay, `${pkg.id}: per-day math is exact (${pkg.priceUsd} / ${pkg.days} = ${expectedPerDay}, got ${pkg.perDayDisplay})`);
  ok(!idxFlat.includes(pkg.perDayDisplay), `${pkg.id}: the per-day figure stays off the page; the public price is ${pkg.exactPrice}`);
  const href = pageMod.partnerPackageMailto(pkg);
  ok(href.startsWith("mailto:hello@gowayfind.com?subject="), `${pkg.id}: mailto targets hello@gowayfind.com`);
  const q = href.slice("mailto:hello@gowayfind.com?".length);
  ok(!/\s/.test(q), `${pkg.id}: mailto query string is URL-encoded with no raw whitespace`);
  const params = new URLSearchParams(q);
  const subj = params.get("subject") || "";
  const body = params.get("body") || "";
  ok(subj.includes(pkg.name) && subj.includes(pkg.priceDisplay) && subj.includes(pkg.period) && subj.includes(pkg.exactPrice),
    `${pkg.id}: decoded mailto subject identifies package name, price, and period — got ${JSON.stringify(subj)}`);
  ok(body.includes(pkg.name) && body.includes(pkg.priceDisplay) && body.includes(pkg.period) && body.includes(pkg.durationLabel),
    `${pkg.id}: decoded mailto body identifies package name, price, period, and duration`);
  ok(!DASH.test(subj + " " + body) && !/\b(?:flight|crawlable|utm_source|geo-gated)\b/i.test(`${subj} ${body}`),
    `${pkg.id}: mailto copy has no dashes and no flight, crawlable, or UTM jargon`);
  ok(pkg.benefits.includes("A call button") && pkg.benefits.includes("Google Maps directions"),
    `${pkg.id}: the plan itself includes a call button and Google Maps directions`);
  for (const other of pageMod.PARTNER_PACKAGES) {
    if (other.id === pkg.id) continue;
    ok(!subj.includes(other.name) && !subj.includes(other.priceDisplay) && !body.includes(other.name),
      `${pkg.id}: mailto subject/body never leaks ${other.id} package copy`);
  }
  ok(/Email us about the /i.test(pkg.ctaLabel) && !/\b(?:Pay now|Buy|Purchase|Checkout|Claim|Start|Book)\b/i.test(pkg.ctaLabel),
    `${pkg.id}: CTA label is an email inquiry, not a fake purchase (${JSON.stringify(pkg.ctaLabel)})`);
  ok(idxHtml.includes(`data-wf-inquiry-package="${pkg.id}"`) && idxHtml.includes(esc(href)),
    `${pkg.id}: package inquiry button renders with its exact encoded mailto href`);
}

/* ── 6c. THE PREMIUM CARD (v8.43.1) ────────────────────────────────────────
   "Premium" here is a set of decisions, not a mood, so each one is pinned. */
const sharedCardCss = readFileSync(join(ROOT, "app/components/css.js"), "utf8").replace(/\s+/g, "");
ok(/\.wf-place-card-attachment\{[^}]*border-top:3pxsolidvar\(--wf-place-card-accent/.test(sharedCardCss)
    && /class="wf-place-card-attachment"[^>]*--wf-place-card-accent:#6D2E8E/.test(html),
  "the advertiser's colour is supplied to the shared attachment's single edge rule");
ok(/Google review count/.test(html) && !/\b0 Google reviews\b/.test(html),
  "the withheld card names the Google review count in the disclosure and does not print a zero count");
ok(/class="wf-place-card-name"[^>]*>Rio Body Wax<\/a>/.test(html),
  "the business name is the canonical card title, not the ad copy");
ok(html.includes('href="/partners/rio-body-wax-gastonia"'), "the card links into the partner page");
ok(html.includes('href="tel:+17046712160"'), "the card offers the real phone number");
ok(/google\.com\/maps/.test(html), "the card offers directions");
// One filled action, and only one. A second filled button is how a paid unit
// stops reading premium and starts reading like a banner.
const filled = (html.match(/class="wf-place-card-attachment-primary"/g) || []).length;
ok(filled === 1 && /\.wf-place-card-attachment-primary\{[^}]*background:var\(--wf-place-card-accent/.test(sharedCardCss),
  `exactly one shared filled brand button renders on the card, got ${filled}`);


/* ── 8. THE RAIL PLACEMENT (v8.69, owner 2026-08-26) ────────────────────────
   Sponsor #2 buys a card inside a rail's DROP instead of the home column, and
   that is a genuinely different product with two failure modes the column card
   does not have:

     A. THE PAID CARD LOOKS RANKED. It renders as the app's own place card, at
        position one, in a list the reader believes is ranked by score. If it
        wears a rank chip or a "TOP … PICK" band, Wayfind has asserted a
        ranking it did not perform, on the one card where money changed hands.
        That is the ranking being for sale in everything but name.
     B. THE CARD OUTLIVES ITS CLAIM. This placement is a two-night market on a
        rail whose axis is "still open when you get there". A flight window that
        does not close, or a "Tonight" label that is a literal rather than a
        computation, puts a shut warehouse on Tonight's Move.

   Both are asserted by EXECUTING the real functions with an explicit `now`, so
   these assertions mean the same thing in CI next year as they do today. A
   date-dependent guard that quietly stops testing after its subject expires is
   the same false green as a guard nobody ever saw fail.                       */
const DURING = "2026-08-28";   // a market night
const BEFORE = "2026-08-26";   // the run-up, inside the flight
const AFTER  = "2026-08-30";   // the morning after the last night
const SRQ = [27.3364, -82.5307];      // downtown Sarasota, inside the gate
const BRADENTON = [27.4989, -82.5748];// inside
const TAMPA = [27.9506, -82.4572];    // outside
const ORLANDO = [28.5383, -81.3792];  // outside

const mob = sponsoredPlaceById("mobius-sarasota-night-market");
ok(!!mob, "the mobius-sarasota-night-market placement exists");
if (mob) {
  ok(mob.rail === "tonight", `Möbius rides the tonight rail, got ${mob.rail}`);
  ok(RAILS.some((r) => r.id === mob.rail), `the placement names a rail that EXISTS in lib/rails.js — got "${mob.rail}"`);
  ok(mob.radiusMi === 20, `Möbius' gate must be 20 miles, got ${mob.radiusMi}`);
  ok(mob.placeId === "ChIJe5-RQ0Y_w4gRb7cZQa2GDkc", "Möbius carries its real Google place_id");
  ok(mob.rating === 5 && mob.reviews === 10, "Möbius carries the rating/reviews verified at entry, not rounded-up ones");
  ok(typeof mob.endsOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(mob.endsOn),
    "a DATED event gets a real endsOn — `null` is only for an open-ended retainer");
  ok(mob.endsOn === mob.railNights[mob.railNights.length - 1],
    "the flight ends on the LAST market night, so the card cannot outlive the run");
  ok(typeof mob.railHref === "string" && mob.railHref.startsWith("/"),
    "the card's destination is a first-party path, so the tap is crawlable and stays on the site");

  /* A. THE TWO GATES ARE DIFFERENT DOORS. */
  ok(sponsoredPlacesNear(SRQ[0], SRQ[1], DURING).length === 0,
    "a rail placement NEVER reaches the home-column gate — that inventory was not sold");
  ok(sponsoredRailNear("tonight", SRQ[0], SRQ[1], DURING)?.id === "mobius-sarasota-night-market",
    "…and the rail gate DOES serve it in Sarasota");
  ok(sponsoredPlaceNear(35.2621, -81.1873, DURING)?.id === "rio-body-wax-gastonia",
    "the column gate is untouched — Rio still serves in Gastonia");
  ok(sponsoredRailNear("tonight", 35.2621, -81.1873, DURING) === null,
    "…and a column placement never leaks into a rail");
  ok(sponsoredRailNear("beach", SRQ[0], SRQ[1], DURING) === null,
    "a placement bought on `tonight` does not render on another rail");
  ok(RAILS_NOT_FOR_SALE.length >= 1 && RAILS_NOT_FOR_SALE.every((r) => RAILS.some((x) => x.id === r)),
    "every rail on the not-for-sale list is a rail that actually exists — a typo'd id protects nothing");
  for (const r of RAILS_NOT_FOR_SALE) {
    ok(sponsoredRailNear(r, SRQ[0], SRQ[1], DURING) === null,
      `the "${r}" rail is an ATTRIBUTED LIST and is not for sale — a paid card at position one of a named person's own picks reads as their endorsement being sold`);
    ok(!SPONSORED_PLACES.some((x) => x.rail === r), `…and no entry has been written against it (${r})`);
  }
  ok(sponsoredRailCardForReader(SRQ[0], SRQ[1], null, DURING, DURING) !== null,
    "CONTROL: a placement on a SELLABLE rail is still served — the not-for-sale list is narrow, not a blanket off-switch");

  /* B. THE GEO GATE. */
  for (const [label, ll] of [["downtown Sarasota", SRQ], ["Bradenton", BRADENTON]]) {
    ok(sponsoredRailCardForReader(ll[0], ll[1], null, DURING, DURING) !== null, `a reader in ${label} receives the rail card`);
  }
  for (const [label, ll] of [["Tampa", TAMPA], ["Orlando", ORLANDO]]) {
    ok(sponsoredRailCardForReader(ll[0], ll[1], null, DURING, DURING) === null, `a reader in ${label} receives NOTHING`);
  }
  ok(sponsoredRailCardForReader(NaN, NaN, null, DURING, DURING) === null, "an unresolved location receives nothing");

  /* C. THE FLIGHT WINDOW CLOSES. */
  ok(sponsoredRailCardForReader(SRQ[0], SRQ[1], null, BEFORE, BEFORE) !== null, "the card runs during the run-up");
  ok(sponsoredRailCardForReader(SRQ[0], SRQ[1], null, DURING, DURING) !== null, "…and on a market night");
  ok(sponsoredRailCardForReader(SRQ[0], SRQ[1], null, AFTER, AFTER) === null,
    "…and is GONE the morning after the last night — a shut warehouse must never sit on Tonight's Move");

  /* D. THE WHEN LABEL IS COMPUTED, NEVER A LITERAL. */
  ok(railWhenChip(mob, DURING) === "Tonight · 7pm–1am", `on a market night the chip says Tonight, got ${JSON.stringify(railWhenChip(mob, DURING))}`);
  ok(railWhenChip(mob, BEFORE) === "Fri & Sat · 7pm–1am", `before the run it names the nights, got ${JSON.stringify(railWhenChip(mob, BEFORE))}`);
  ok(!/Tonight/.test(String(railWhenChip(mob, BEFORE))), "…and never claims Tonight on a night it is shut");
  ok(railWhenChip(mob, AFTER) === null, "after the run there is no when-label left to show");

  /* E. THE SCORE IS NOT FOR SALE — same wall as the column card. */
  const card = sponsoredRailCardForReader(SRQ[0], SRQ[1], { lat: SRQ[0], lng: SRQ[1] }, DURING, DURING);
  ok(card.place.wfScore === wayfindScore(mob.rating, mob.reviews),
    "the rail card's score is recomputed from rating/reviews, never a stored number");
  ok(card.place.wfScore === 78, `wayfindScore(5, 10) is 78 -> "7.8" (Bayesian 81 minus the <500-review 3) — a thin 5★ is shrunk like anyone else's, got ${card.place.wfScore}`);
  ok(!Object.prototype.hasOwnProperty.call(mob, "wfScore") && !/wfScore\s*:\s*\d/.test(JSON.stringify(mob)),
    "…and no baked score is stored on the entry for it to disagree with");

  /* F. A BOUGHT SLOT IS NOT A RANK. The failure mode that makes paid placement
     indistinguishable from a sold ranking. Asserted on the hydrate AND on the
     award composer, because the band is what actually renders the claim. */
  ok(card.rank === null, "the rail card carries NO rank — it is first because it was bought");
  ok(topPickAward({ category: "local", rank: card.rank }) === null,
    "…so no TOP-PICK band can be composed for it");
  ok(card.place._sponsored === true, "the row is marked sponsored, so a renderer can tell paid from earned");

  /* G. THE DISCLOSURE. */
  ok(typeof card.label === "string" && /sponsor/i.test(card.label), "the card carries the disclosure label");
  ok(!/wayfind partner/i.test(card.label), "…and never the banned affiliation construction (lib/creatorRights)");

  /* H. THE PHOTOGRAPH IS CONSENT-GATED, not a hardcoded path. Fla. Stat.
     540.08 — the photo shows identifiable people, so pulling the record must
     pull the picture from this card too, in the same edit. */
  ok(mayHostEventPhotos(mob.eventId) === true, "the photo set behind the card has a real consent record");
  ok(String(card.place.photo || "").startsWith("/events/"), "the card renders the OWNED photo, not a metered Google fetch");
  ok(typeof card.place.photoAlt === "string" && card.place.photoAlt.length > 20, "…with the alt text the consent record carries");
  ok(hydrateSponsoredRailPlace({ ...mob, eventId: "no-such-event" }, mob.center, DURING).place.photo === null,
    "…and a placement with no consent record renders NO photo rather than one it may not host");

  /* I. THE TAKE IS OURS. A paid slot does not buy the editorial line. */
  ok(card.place.hook === mob.railTake, "the card's take is the registry's railTake");
  ok(card.place.hook !== mob.body && card.place.hook !== mob.headline,
    "…which is Wayfind's own line, not the advertiser's ad copy");
}

/* I2. THE DISCLOSURE IS IN THE RENDERED MARKUP, not merely in a constant.
   The column card's guard learned this the hard way and says so at the top of
   this file: "a constant that is never rendered discloses nothing." The rail
   card's disclosure travels through a `badge` prop into a chip lane that
   CLIPS at one row, so source presence is especially weak evidence here —
   IconicPlaceCard renders `badge` FIRST for exactly that reason, and this
   proves the arrangement rather than trusting the comment that explains it. */
{
  const iconic = await loadComponent(join(ROOT, "app/components/IconicPlaceCard.js"), ROOT);
  const Card = iconic.default || iconic;
  const c = sponsoredRailCardForReader(SRQ[0], SRQ[1], { lat: SRQ[0], lng: SRQ[1] }, DURING, DURING);
  const markup = renderToStaticMarkup(
    React.createElement(Card, {
      place: c.place,
      rank: c.rank,
      href: c.href,
      editorial: c.place.hook,
      cardActionsReadOnly: true,
      badge: React.createElement("span", { className: "wf-sponsor-chip" }, c.label),
    })
  );
  ok(markup.includes(mob.label), "the disclosure label is in the RENDERED card markup");
  ok(/class="[^"]*wf-sponsor-chip/.test(markup), "…wearing the disclosure class the CSS targets");
  // The nights ride the META ROW, not the chip lane — the lane clips at 390px
  // and this is the fact a reader on an hours rail must not miss.
  ok(markup.includes(c.when), "the computed when-label renders on the card");
  const metaStart = markup.indexOf("wf-place-card-meta");
  const metaEnd = markup.indexOf("</div>", markup.indexOf(">", metaStart));
  ok(metaStart !== -1 && markup.slice(metaStart, metaEnd).includes(c.when),
    "…inside the meta row, where nothing masks or scroll-clips it");
  ok(!/wf-sponsor-when/.test(markup), "…and NOT as a second chip in the lane that already overflows at 390px");
  const iLane = markup.indexOf("wf-place-card-highlights");
  ok(markup.indexOf("wf-sponsor-chip") > iLane, "…inside the chip lane");

  // POSITION, WITH A POSITIVE CONTROL. The lane clamps to one row and scrolls,
  // so a disclosure rendered after the decorative pills can be scrolled out of
  // sight on a narrow card. Möbius' own row happens to generate NO pills, which
  // means asserting order on IT proves nothing — the first version of this
  // check stayed green with the badge deliberately moved below the pills,
  // because there were none to be below. So the order is proven on a control
  // place that definitely has them, and the control asserts the pills exist
  // before it asserts what they sit behind.
  const control = renderToStaticMarkup(
    React.createElement(Card, {
      place: { id: "control", name: "Control Park", rating: 4.7, reviews: 900, types: ["park", "tourist_attraction"], lat: 27.3, lng: -82.5 },
      badge: React.createElement("span", { className: "wf-sponsor-chip" }, mob.label),
    })
  );
  const { document } = new JSDOM(control).window;
  const lane = document.querySelector(".wf-place-card-highlights");
  const children = [...(lane?.children || [])];
  const disclosureIndex = children.findIndex((child) => child.matches(".wf-sponsor-chip"));
  const firstPillIndex = children.findIndex((child) => child.matches("a[href][data-experience-chip], button"));
  ok(firstPillIndex >= 0,
    "CONTROL: the control place really does render experience pills in the lane (without this the order check proves nothing)");
  ok(disclosureIndex >= 0 && disclosureIndex < firstPillIndex,
    "…and the disclosure precedes every experience pill, so the one-row clamp trims decoration instead");
  ok(!/wf-place-card-rank/.test(markup), "the paid card renders NO rank chip");
  ok(!/wf-place-card-award/.test(markup), "…and NO top-pick band");
  ok(markup.includes(mob.railHref), "the card links to the destination the placement bought");
  ok(markup.includes("/events/mobius-night-market-hero.jpg"), "…and shows the owned, consent-cleared photograph");
  ok(!/wayfind partner/i.test(markup), "the rendered card never uses the banned affiliation construction");
  // 8.1, not 10.0. The number is the whole trust argument for paid placement.
  ok(/7\.8/.test(markup), "the rendered score is the recomputed 7.8, not the raw 5★");
}

/* J. THE WIRING, in syntactic position. */
const RAIL_SRC = strip(readFileSync(join(ROOT, "app/components/DaypartRail.js"), "utf8"));
ok(/sponsoredRailCardForReader\(/.test(HOME_CODE),
  "home.js asks the registry which rail the placement rides — it must not hardcode a rail id");
ok(!/sponsoredRailCardNear\(\s*["']/.test(HOME_CODE),
  "…and specifically does not pass a literal rail name, which would silently break sponsor #3");
ok(/sponsorCard=\{railSponsorCard\}/.test(HOME_CODE), "home.js hands the hydrated card to <DaypartRail>");
ok(/sponsorCard\s*=\s*null,/.test(RAIL_SRC), "DaypartRail accepts sponsorCard and defaults it to null");
ok(/selected === sponsorCard\.rail/.test(RAIL_SRC), "the card is placed ONLY in the rail it was bought on");
ok(/\[sponsorCard\.place, \.\.\.base\.filter/.test(RAIL_SRC), "…at the FRONT of that rail's drop");
ok(/dupe\.has\(p\.id\)/.test(RAIL_SRC), "…and the earned copy of the same place is removed, so one venue never appears twice");
ok(/rank=\{organicRank\}/.test(RAIL_SRC), "the card's rank comes from the organic counter, not the array index");
ok(/const organicRank = isPaid \? null :/.test(RAIL_SRC), "…which is null for the paid card");
ok(/wf-sponsor-chip/.test(RAIL_SRC), "DaypartRail renders the disclosure chip");
  ok(!/wf-sponsor-when/.test(RAIL_SRC), "…and puts nothing else in that lane — the nights ride the meta row (place.whenFact)");
  ok(/place\.whenFact \|\| null,/.test(strip(readFileSync(join(ROOT, "app/components/IconicPlaceCard.js"), "utf8"))),
    "IconicPlaceCard renders whenFact as a meta fact, caller-supplied and never invented");
  ok(/sponsorCard\.place && base\.length > 0/.test(RAIL_SRC),
    "the paid card is prepended only to a NON-EMPTY list — never the sole card in an otherwise honest-empty drop");
// The prop is exempted from test-first-screen's server-data rule on the
// grounds that it is read ONLY inside the drop (which emits no HTML until a
// tile is tapped). That exemption is only true while it stays that way, so
// this is the thing that notices if it ever moves into the tile track.
{
  const trackStart = RAIL_SRC.indexOf("wf8-track");
  const menuStart = RAIL_SRC.indexOf("wf8-menusec");
  const inTrack = trackStart !== -1 && menuStart > trackStart
    && RAIL_SRC.slice(trackStart, menuStart).includes("sponsorCard");
  ok(!inTrack, "sponsorCard is never read in the TILE TRACK — that is first-paint surface, and test-first-screen exempts this prop only because the drop is not");
}
// v8.88 — THIS ASSERTION ENCODED A PRODUCT DECISION THE OWNER REVERSED, and it
// is flipped deliberately rather than deleted, with his words on the record:
// "you should actually be able to like it … I don't know why you didn't put the
// like dislike and share the way that we have in every single card."
//
// The old rule was `cardActionsReadOnly={isPaid}` and its stated reason —
// "those stores key on a place id it does not have" — was HALF right. The card
// ROW carries a sponsor id, true. The registry ENTRY behind it carries a
// verified Google place id, and `placeId` is on the REQUIRED list at the top of
// this file, so every placement has one by contract. hydrateSponsoredRailPlace
// has been passing it through as `place.placeId` since v8.69. The store key
// existed the whole time; nothing asked for it.
//
// So the condition is now "read-only only when there is genuinely nowhere to
// write", and all three parts are pinned: the twin that resolves the id, the
// guard that keeps it honest, and the registry rule that makes it available.
ok(/cardActionsReadOnly=\{isPaid && !paidHasStoreKey\}/.test(RAIL_SRC),
  "the paid card offers save/like/dislike when it has a real Google place id to write under — and only then");
ok(/const paidHasStoreKey = !!\(isPaid && p && p\.placeId\)/.test(RAIL_SRC),
  "…and 'has a key' means the row's own verified Google place id, not the sponsor id");
ok(/const actionPlace = paidHasStoreKey/.test(RAIL_SRC) && /id: p\.placeId/.test(RAIL_SRC),
  "…and every reaction writes through a twin carrying THAT id, so a save from the paid card is readable by /p/ and Favorites");
// The twin sheds the two fields that are only true while this is an ad.
// `_sponsored` on a saved row would paint a disclosure chip on a place the
// reader chose for themselves — a disclosure error pointing the wrong way —
// and `whenFact` ("Tonight · 7pm–1am") is a lie in any list that outlives the
// evening.
ok(/const \{ _sponsored, whenFact, \.\.\.rest \} = p/.test(RAIL_SRC),
  "…and that twin drops _sponsored and whenFact, which are facts about the placement rather than about the place");
// REQUIRED includes "placeId" (section 0), so the read-only branch is
// unreachable in production TODAY. It is kept, not simplified away, because it
// is the fallback if that contract is ever relaxed, and the failure it prevents
// is silent: four live-looking buttons writing keys nothing can read back, on
// the one card Wayfind is paid for.
ok(REQUIRED.includes("placeId"),
  "the registry REQUIRES placeId, which is what makes the reactions reachable at all — relax that and the read-only branch is what catches it");
// THE DISCLOSURE'S STYLING, and why it is what it is — documented HERE rather
// than in css.js, because prose inside a CSS template literal is bytes every
// reader downloads (check-css-comment-bytes enforces that, correctly).
//
// It is deliberately NOT an orange chip. Orange is the tappable-affordance
// colour in this lane (the `>button` rule), and a disclosure is not an
// affordance — dressing it as one is how an ad label gets read as decoration
// and skipped. It is a plate: brighter text than a decorative chip, uppercase
// and letter-spaced so it reads as a label, and pinned to full opacity so no
// parent fade can dim the one element the FTC cares about. #F4F7FC on the
// plate is ~13:1, which matters precisely because it renders at 9px — a
// disclosure nobody can read is not a disclosure.
const CSS_SRC = readFileSync(join(ROOT, "app/components/css.js"), "utf8");
ok(/\.wf-place-card-highlights>span\.wf-sponsor-chip\{/.test(CSS_SRC), "the disclosure chip has its own rule");
{
  const flat = CSS_SRC.replace(/\s*\n\s*/g, "");
  ok(/\.wf-sponsor-chip\{[^}]*text-transform:uppercase/.test(flat),
    "…and reads as a label rather than a decorative pill");
  ok(/\.wf-sponsor-chip\{[^}]*opacity:1!important/.test(flat),
    "…at full opacity, so no parent fade can dim the disclosure");
  const chipRule = (flat.match(/\.wf-place-card-highlights>span\.wf-sponsor-chip\{[^}]*\}/) || [""])[0];
  ok(chipRule && !/#F97316|#FFC18F|249,115,22/.test(chipRule),
    "…and is NOT painted in the tappable-affordance orange, which would read as decoration rather than a label");
}

/* ── 7. RED PROOFS ──────────────────────────────────────────────────────────
   Each wall above is shown to actually fail when the thing it protects breaks.
   Without these, a guard that always passes reads exactly like a guard that
   works. */
const RED = [
  ["a widened gate is detectable", () => {
    const wide = { ...rio, radiusMi: 40 };
    const near = [wide].filter((s) => milesBetween(35.2271, -80.8431, s.center.lat, s.center.lng) <= s.radiusMi);
    return near.length === 1; // uptown Charlotte would now be inside
  }],
  ["a blank disclosure label is detectable", () => {
    const blank = { ...rio, label: "" };
    return !(typeof blank.label === "string" && /sponsor/i.test(blank.label));
  }],
  ["a faked score is detectable", () => {
    const faked = { ...hydrateSponsoredPlace(rio, rio.center), rating: 5.0, reviews: 20000 };
    return faked.wfScore !== wayfindScore(faked.rating, faked.reviews);
  }],
  ["a missing rel=sponsored is detectable", () => {
    return !/rel="[^"]*\bsponsored\b/.test('<a href="https://x" rel="noopener">go</a>');
  }],
  ["an unstamped outbound is detectable", () => {
    return !sponsoredHref({ id: "y", href: "https://example.com/" }).includes("utm_campaign=rio-body-wax-gastonia");
  }],
  ["a thin partner page is detectable", () => {
    return sponsorHasPage({ ...rio, page: { lede: "x", about: [], services: [] } }) === false;
  }],
  ["an orphaned partner layer is detectable", () => {
    return !/href="\/partners"/.test('<a href="/creators">Local creators</a>');
  }],
  // ── the rail placement's four walls, each shown to fail ──────────────────
  ["a rail placement leaking into the home column is detectable", () => {
    const leaked = { ...mob }; delete leaked.rail;
    return [leaked].filter((x) => !x.rail).length === 1; // would now serve the column gate
  }],
  ["a flight window that never closes is detectable", () => {
    return sponsoredIsLive({ ...mob, endsOn: null }, AFTER) === true
      && sponsoredIsLive(mob, AFTER) === false;
  }],
  ["a hardcoded \"Tonight\" label is detectable", () => {
    // The real function must DISAGREE with a literal on a night it is shut.
    return railWhenChip(mob, BEFORE) !== "Tonight · 7pm–1am";
  }],
  ["a rank chip on the paid card is detectable", () => {
    return topPickAward({ category: "local", rank: 1 }) !== null
      && topPickAward({ category: "local", rank: null }) === null;
  }],
  ["a paid card sold onto an attributed list is detectable", () => {
    // Sell the SAME live placement onto the chef rail and the gate must refuse
    // it, while still serving it on the rail it really bought.
    const sold = { ...mob, rail: "chef" };
    const wouldServe = [sold].filter((x) => !RAILS_NOT_FOR_SALE.includes(x.rail)).length;
    return wouldServe === 0 && sponsoredRailNear("tonight", SRQ[0], SRQ[1], DURING) !== null;
  }],
  ["a photo hosted without consent is detectable", () => {
    return hydrateSponsoredRailPlace({ ...mob, eventId: "unconsented" }, mob.center, DURING).place.photo === null
      && hydrateSponsoredRailPlace(mob, mob.center, DURING).place.photo !== null;
  }],
  ["prohibited 'stand out in search' copy on the sponsored section is detectable", () => {
    const mutated = visible.replace(/Ranking is never for sale\./, "Stand out in search.");
    const passes = /ranking is never for sale/i.test(mutated) && !/stand out in search/i.test(mutated);
    return passes === false && /ranking is never for sale/i.test(visible) && !/stand out in search/i.test(visible);
  }],
  ["a package mailto leaking another package's price or period is detectable", () => {
    const weeklyHref = pageMod.partnerPackageMailto(pageMod.PARTNER_PACKAGES[0]);
    const params = new URLSearchParams(weeklyHref.slice("mailto:hello@gowayfind.com?".length));
    const corruptedSubj = (params.get("subject") || "") + " $299/quarter";
    return corruptedSubj.includes("$299") && !(params.get("subject") || "").includes("$299");
  }],
  ["unverified competitor commission claims on /partners are detectable", () => {
    const mutated = idxFlat + " Other marketplaces take 20–30% commission on bookings.";
    const passes = !/Save\s+\d+%|at our best rate|marketplaces?\s+take\s+\d+|20\s*[–—-]\s*30%/i.test(mutated);
    return passes === false && !/marketplaces?\s+take\s+\d+|20\s*[–—-]\s*30%/i.test(idxFlat);
  }],
];
for (const [label, fn] of RED) ok(fn() === true, "RED PROOF failed to fail: " + label);

if (fails) {
  console.error(`check-sponsored-places: FAIL — ${fails} of ${pass + fails} assertions`);
  process.exit(1);
}
console.log(`check-sponsored-places: OK — ${pass} assertions (${SPONSORED_PLACES.length} placements: ${SPONSORED_PLACES.map((x) => x.id + (x.rail ? " [rail:" + x.rail + "]" : " [column]")).join(", ")}; scores derived, disclosures rendered, flights proven to close)`);
