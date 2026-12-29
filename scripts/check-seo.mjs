// Guardrail: the SEO architecture contract (launch rules + audit, July 2026).
//
// 1. EVERY route must either declare its own canonical or be noindexed —
//    the root layout carries canonical "/" and Next.js metadata inheritance
//    hands it to any page that doesn't override, silently telling Google
//    that page is a duplicate of the homepage (the bug that flattened the
//    site's architecture).
// 2. ONE H1 per page: the layout footer heading stays demoted to a div.
// 3. Honest CTAs: "Book this experience" may not label related-product links.
// 4. E-E-A-T surfaces stay: named attribution plus the site-level /about,
//    /editorial-policy and /how-wayfind-ranks pages. Guide body copy stays experience-first.
// 5. Thin utility pages (/coupons, /map) stay noindexed until they render real
//    crawlable inventory. (/events graduated 2026-11-03: it now renders curated listings.)
import { readFileSync, readdirSync, statSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath, pathToFileURL } from "url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const fail = (m) => { console.error("check-seo: FAIL — " + m); process.exit(1); };

// 1. canonical-or-noindex on every page.js under app/ (the app-shell
//    homepage inherits its canonical from the root layout by design).
const pages = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) { if (f !== "api" && f !== "components") walk(p); } else if (f === "page.js") pages.push(p); } };
walk(join(root, "app"));
// landingMetadata() / trending metadata carry the canonical for their pages —
// assert that once each, then accept the call sites.
if (!readFileSync(join(root, "lib", "landing.js"), "utf8").includes("alternates: { canonical: url }")) fail("landingMetadata lost its canonical");
const trendingLib = readFileSync(join(root, "lib", "trending.js"), "utf8");
if (!trendingLib.includes("alternates: { canonical: url }")) fail("trending metadata lost its canonical");
if (!readFileSync(join(root, "lib", "placeData.js"), "utf8").includes("alternates: { canonical: url }")) fail("place-page metadata lost its canonical");
// VideoObject rich-result schema is DEFERRED (owner decision; no re-hosting of a
// creator's frame) behind lib/videoObjectGate.js. Enforce that no VideoObject JSON-LD
// or og:video meta is actually EMITTED until that gate is deliberately wired. Match
// real emission (quoted @type / quoted meta value), not prose that mentions them.
if (/"@type"\s*:\s*"VideoObject"|["']og:video["']/.test(trendingLib)) fail("VideoObject/og:video is gated (lib/videoObjectGate.js) — do not emit until every eligibility condition is met (creator permission + a real self-served thumbnail + no-click render + verification)");
// v8.33 — the /creators layer delegates its metadata the same way /trending
// does, so it gets the same treatment: assert the canonical ONCE here, then
// accept the call sites below. The VideoObject gate is asserted for this module
// too — it renders the same creator videos /trending does, so it is exactly as
// able to reintroduce the schema the owner deferred.
const creatorLib = readFileSync(join(root, "lib", "creatorPages.js"), "utf8");
if (!creatorLib.includes("alternates: { canonical: url }")) fail("creator-page metadata lost its canonical");
if (/"@type"\s*:\s*"VideoObject"|["']og:video["']/.test(creatorLib)) fail("VideoObject/og:video is gated (lib/videoObjectGate.js) — lib/creatorPages.js must not emit it either");
// v8.43.1 — /partners delegates its metadata identically. Accepting the
// delegation below without asserting the canonical HERE would be loosening the
// guard for a PAID page, which is the last one that should get a pass.
const sponsorLib = readFileSync(join(root, "lib", "sponsorPage.js"), "utf8");
if (!sponsorLib.includes("alternates: { canonical: url }")) fail("partner-page metadata lost its canonical");
// A paid page must never mark up review stars it did not collect (Google's own
// structured-data policy). The rating is SHOWN and attributed instead.
// Matches an EMITTED object key (`aggregateRating:`), not the prose above it
// explaining why there isn't one — the same distinction the VideoObject gate
// draws two lines up.
if (/aggregateRating\s*:/.test(sponsorLib)) fail("lib/sponsorPage.js must not emit aggregateRating — those reviews are Google's, and the page is paid");
for (const p of pages) {
  if (p === join(root, "app", "page.js")) continue;
  const s = readFileSync(p, "utf8");
  if (!(s.includes("canonical") || s.includes("index: false") || s.includes("landingMetadata(") || s.includes("trendingMetadata(") || s.includes("trendingIndexMetadata(") || s.includes("placePageMetadata(") || s.includes("placesIndexMetadata(") || s.includes("creatorMetadata(") || s.includes("creatorsIndexMetadata(") || s.includes("sponsorPageMetadata(") || s.includes("partnersIndexMetadata("))) fail(`route ${p.slice(root.length)} declares neither a canonical nor noindex — it inherits canonical "/" and reads as a homepage duplicate`);
}

// 2. layout contract: NO global canonical (so 404 pages never inherit "/"),
//    explicit "/" canonical on app/page.js & app/start/page.js, JSON-LD, footer links, no H1.
const lay = readFileSync(join(root, "app", "layout.js"), "utf8");
if (/alternates:\s*\{\s*canonical:\s*"\/"\s*\}/.test(lay)) fail("root layout must not set global canonical \"/\" — 404 pages inherit it and tell Google they are homepage duplicates");
const startRoute = readFileSync(join(root, "app", "start", "page.js"), "utf8");
if (!/alternates:\s*\{\s*canonical:\s*"\/"\s*\}/.test(startRoute)) fail("app/start/page.js must explicitly declare canonical \"/\"");
if (lay.includes("<h1")) fail("the shared layout renders an H1 — every article would carry a duplicate H1 (demote to div)");
if (!lay.includes('type="application/ld+json"')) fail("JSON-LD missing from layout");
for (const t of ['href={"/guides/', 'href={"/culture/', 'href="/terms"', 'href="/about"', 'href="/editorial-policy"', 'href="/how-wayfind-ranks"']) if (!lay.includes(t)) fail("footer links missing: " + t);
if (!lay.includes("Quick plans")) fail("use-case links missing from server footer");
if (!lay.includes("affiliate links")) fail("affiliate disclosure missing from server footer");
if (!lay.includes('rel="preconnect"')) fail("preconnect hints missing");
if (/\n  title: "Wayfind",/.test(lay)) fail("homepage title must carry search intent, not just the brand");
if (!lay.includes("AI Local Decision Engine")) fail("homepage title lost the category line");

// 3. app shell: nav anchors + go-param handoff survive.
const page = readFileSync(join(root, "app", "home.js"), "utf8");
// v8.2 — RE-POINTED, NOT RELAXED. The six routes moved into one
// WF_DESTINATIONS list in app/home.js because the destinations now render
// TWICE: the lab's top nav row and the mobile bottom bar the owner kept. Two
// hand-kept copies of a nav is how one of them quietly loses an href.
//
// The old line pinned the inline object literal inside the bottom bar, and its
// dangerous half was the inverse: it would have gone GREEN the moment those
// anchors moved anywhere else — including into <button onClick> elements with
// no href at all, which is precisely the crawlability regression it exists to
// stop. What follows asserts the invariant instead, and covers strictly more:
// every destination resolves to its real route, AND every nav that renders the
// list emits a real <a href> a crawler can follow.
const destDecl = page.match(/const WF_DESTINATIONS = \[([\s\S]*?)\n\];/);
if (!destDecl) fail("WF_DESTINATIONS is gone — the nav routes have no single source, so nothing can prove the two bars agree");
const declared = new Map([...destDecl[1].matchAll(/id: "([a-z]+)"[\s\S]{0,120}?href: "([^"]+)"/g)].map((m) => [m[1], m[2]]));
for (const [id, href] of Object.entries({ events: "/events", coupons: "/coupons", map: "/map", saved: "/favorites", itinerary: "/itinerary" })) {
  if (!declared.has(id)) fail(`WF_DESTINATIONS lost "${id}" — a nav destination no crawler can reach any more`);
  else if (declared.get(id) !== href) fail(`WF_DESTINATIONS."${id}" points at ${declared.get(id)}, expected ${href}`);
}
// Owner direction, 2026-10-09: Home leaves the menu; the header logo returns home.
if (declared.has("home")) fail("Home must not return to the destinations menu");
// Both bars, and both must emit anchors. A count alone would pass on one bar
// rendering twice, so each render site is inspected on its own.
// v8.3 — RE-POINTED. This required TWO render sites because v8.2 shipped two
// bars (the lab's top row and the mobile bottom bar) and the risk being guarded
// was that they drift apart. The owner then removed the bottom bar as
// duplication ("we are only keeping one which is the one underneath the search
// bar"), so requiring two now fires on correct code.
//
// The drift rationale retired with the second bar; the CRAWLABILITY rationale
// did not, and it is the one this file exists for. So: at least one nav must
// render the list, and every site that does must emit real anchors — which is
// asserted in the loop below and is the half that actually protects the routes.
const navSites = [...page.matchAll(/WF_DESTINATIONS\.map\(\((\w+)\) =>/g)];
if (navSites.length < 1) fail("no nav renders WF_DESTINATIONS — the destinations are unreachable and uncrawlable");
for (const site of navSites) {
  const body = page.slice(site.index, site.index + 1400);
  const v = site[1];
  if (!new RegExp("<a\\b[^>]{0,400}href=\\{" + v + "\\.href\\}").test(body.replace(/\n/g, " "))) {
    fail(`a WF_DESTINATIONS nav at index ${site.index} does not render <a href={${v}.href}> — a button navigates for a human and is invisible to a crawler`);
  }
}
if (!page.includes('get("go")')) fail("go-param handoff missing");

// 4. indexing rules per route class.
for (const r of ["favorites", "itinerary"]) { const s = readFileSync(join(root, "app", r, "page.js"), "utf8"); if (!s.includes("index: false")) fail("/" + r + " must be noindex (private)"); }
for (const r of ["coupons", "map", "search"]) { const s = readFileSync(join(root, "app", r, "page.js"), "utf8"); if (!s.includes("index: false")) fail("/" + r + " is indexable but renders no crawlable inventory — noindex it or render real listings"); }
// /search canonicalizes to the homepage: the search is homepage app state
// (home.js restores /?q=), never a self-canonical hub an arbitrary query
// combination could inherit.
{ const s = readFileSync(join(root, "app", "search", "page.js"), "utf8"); if (!s.includes('canonical: "/"')) fail("/search lost its canonical to the homepage — query combinations must not read as their own hub"); }
for (const r of [["l", "[key]"], ["w"], ["s", "[code]"], ["p", "[id]"]]) { const s = readFileSync(join(root, "app", ...r, "page.js"), "utf8"); if (!s.includes("index: false")) fail("/" + r[0] + " share/app-state pages must be noindexed (infinite query space)"); }

// 5. sitemap lists only index-worthy routes.
const sm = readFileSync(join(root, "app", "sitemap.js"), "utf8");
for (const t of ['"/about"', '"/editorial-policy"', '"/how-wayfind-ranks"', '"/guides"']) if (!sm.includes(t)) fail("sitemap missing " + t);
for (const t of ['"/map"']) if (sm.includes(t)) fail("sitemap lists noindexed route " + t);
// /events is indexable and sitemapped because it renders real inventory. Assert the syntactic roles.
{
  const ev = readFileSync(join(root, "app", "events", "page.js"), "utf8").replace(/\/\/.*$/gm, "");
  if (!/import\s*\{[^}]*\bfetchCuratedEvents\b[^}]*\}\s*from\s*["'][^"']*curatedEvents(?:\.js)?["']/.test(ev)) fail("/events must import fetchCuratedEvents: it is indexable only because it renders curated listings");
  if (!/\bfetchCuratedEvents\(/.test(ev)) fail("/events imports fetchCuratedEvents but never calls it");
  if (!/robots:\s*\{\s*index:\s*true\b/.test(ev)) fail("/events must declare robots index: true (it renders real inventory)");
  if (!/\{\s*url:\s*SITE_URL\s*\+\s*p\s*\}/.test(sm) || !/"\/events"/.test(sm)) fail("/events is indexable but missing from the sitemap");
}

// 6. honest CTAs + E-E-A-T.
const culture = readFileSync(join(root, "app", "culture", "[metro]", "page.js"), "utf8");
if (culture.includes("Book this experience")) fail('culture pages label related tours "Book this experience" — only exact products may say that');
for (const f of ["about", "editorial-policy", "how-wayfind-ranks"]) if (!existsSync(join(root, "app", f, "page.js"))) fail(`/${f} page missing`);
const guide = readFileSync(join(root, "app", "guides", "[slug]", "page.js"), "utf8");
if (!guide.includes("Gabriel Pereira")) fail("guides lost their named attribution");
if (guide.includes('href="/how-wayfind-ranks"')) fail("guides must not pitch or explain ranking methodology inside article copy");
if (guide.includes("By the Wayfind editorial team")) fail("anonymous 'editorial team' byline resurfaced");

// 6b. the landing search is cache-first with stale-if-error — a Google
//     quota blip must never prerender the landing pages without their lists.
const landingLib = readFileSync(join(root, "lib", "landing.js"), "utf8");
if (!landingLib.includes("wf_places_cache")) fail("landing search lost its durable cache — builds would burn Google quota and 429s would empty every landing list");
if (!landingLib.includes("serve stale")) fail("landing search lost stale-if-error");

// 7. destination hubs exist and the Sarasota culture page links to them
//    instead of carrying every full town profile inline.
const cultureHubs = readFileSync(join(root, "lib", "cultureHubs.js"), "utf8");
if (!/(?:export const)\s+TOWN_HUBS\s*=/.test(cultureHubs)) fail("TOWN_HUBS missing from lib/cultureHubs.js");
const cultureLib = readFileSync(join(root, "lib", "culture.js"), "utf8");
if (/(?:export const)\s+TOWN_HUBS\s*=/.test(cultureLib) || /from\s+["']\.\/cultureHubs["']/.test(cultureLib)) {
  fail("lib/culture.js must not declare or re-export TOWN_HUBS — that puts SEO slugs back in the homepage client bundle");
}
if (!existsSync(join(root, "app", "florida", "[town]", "page.js"))) fail("/florida/[town] destination hubs missing");
if (!culture.includes('href={"/florida/" + TOWN_HUBS[k]}')) fail("culture pages no longer link town hubs — the oversized inline profiles are banned for hub towns");
const smHubs = readFileSync(join(root, "app", "sitemap.js"), "utf8");
if (!smHubs.includes("TOWN_HUBS")) fail("sitemap missing the /florida destination hubs");

// 8. homepage decision proof (audit #2): the route is a server wrapper that
//    renders real ranked recommendations into the initial HTML, and the
//    loading state explains its inputs instead of "Reading the moment".
const homeRoute = readFileSync(join(root, "app", "page.js"), "utf8");
if (!homeRoute.includes("HomeProof") || !homeRoute.includes("rankedFor(")) fail("homepage lost its server-rendered recommendation proof");
if (!page.startsWith('"use client"')) fail("app/home.js must stay the client app shell");
if (page.includes("Reading the moment")) fail('"Reading the moment" resurfaced — loading copy must state the moment and the factors');
if (!page.includes("Finding the best options for")) fail("contextual loading copy missing");
if (!page.includes("ranked by real reviews, not ads")) fail("loading factors sub-line missing");
if (!lay.includes("Picks the right thing to do near you")) fail("decision-language value proposition missing from layout");

// 9. THE SHARE-CARD RULE (owner, 2026-07-22, global): every page that sets
//    openGraph ships images with it (Next replaces the whole block — a
//    manual openGraph without images means NO preview image at all), and
//    the flagship surfaces point at their own unique OG endpoint.
for (const p of pages) {
  const src = readFileSync(p, "utf8");
  if (/openGraph\s*:/.test(src) && !/images\s*:/.test(src) && !src.includes("socialMeta(")) fail(p.replace(root + "/", "") + " sets openGraph without images — the share preview goes blank (route through socialMeta or add images)");
}
const uniqueOg = [
  ["app/best-beaches/[metro]/page.js", "/api/og/beaches"],
  ["app/family/page.js", "/api/og/intent"],
  ["app/date-night/page.js", "/api/og/intent"],
  // v9 (owner, 2026-09-23): guides now unfurl through the photo-led hero
  // route, not the bare typographic card — see docs/share-card-standard.md rule 9
  // and scripts/check-hero-card.mjs for the fuller assertions on it.
  ["app/guides/[slug]/page.js", "/api/og/hero?kind=guide"],
  // v9.1 (audit, 2026-09-23): /p/[id] used to point at the bare typographic
  // /api/og?kind=place — the same "cheap" card the owner's complaint was
  // about, just for the share-button path rather than the durable page.
  ["app/p/[id]/page.js", "/api/og/hero?kind=place"],
  ["app/culture/[metro]/page.js", "/api/og?t="],
  ["app/florida/[town]/page.js", "/api/og?t="],
  ["app/about/page.js", "/api/og?t="],
  ["app/how-wayfind-ranks/page.js", "/api/og?t="],
];
for (const [f, marker] of uniqueOg) {
  const src = readFileSync(join(root, ...f.split("/")), "utf8");
  if (!src.includes(marker)) fail(f + " lost its page-unique share card (" + marker + ") — the global share-card rule");
}

// 9b. events indexing policy (owner, 2026-07-22): the evergreen WINDOW LISTS
//     (this-weekend/tonight/this-month per city) are indexed + sitemapped —
//     SSR'd real inventory with Event schema. Dated event DETAIL pages stay
//     noindexed FOREVER (infinite, rotting inventory), and the SSR list fetch
//     must ride the cacheable GET twin so crawlers can't trigger live
//     provider aggregations.
const evSlug = readFileSync(join(root, "app", "events", "[city]", "[slug]", "page.js"), "utf8");
if (!/WINDOW LISTS enter the index/.test(evSlug) || !evSlug.includes("robots: { index: true, follow: true }")) fail("event window lists lost their indexability");
if (!evSlug.includes("infinite, dated inventory")) fail("event DETAIL pages must stay noindexed — dated inventory rots in the index");
if (!evSlug.includes("/api/events?lat=") || evSlug.includes('method: "POST"')) fail("event list SSR must use the cacheable GET twin, never a live POST per crawl hit");
if (!sm.includes("EVENT_WINDOWS")) fail("sitemap missing the event window lists");

// 10. discoverability locks (v6.55 audit): the flagship beach pages are in
//     the sitemap, carry structured data, and the site declares SearchAction.
if (!sm.includes("BEACH_METROS") || !sm.includes("/best-beaches/")) fail("sitemap missing the /best-beaches flagship pages");
const bbPage = readFileSync(join(root, "app", "best-beaches", "[metro]", "page.js"), "utf8");
if (!bbPage.includes("application/ld+json") || !bbPage.includes('"@type": "ItemList"')) fail("/best-beaches lost its ItemList structured data");
if (!bbPage.includes('"@type": "FAQPage"')) fail("/best-beaches lost its FAQ structured data");
// Only emit ranking FAQs that a visitor can read in the same response.
for (const body of [bbPage, readFileSync(join(root, "lib", "landingPage.js"), "utf8")]) {
  if (!body.includes('rankingFaq = ld.find((item) => item["@type"] === "FAQPage")') ||
      !body.includes("rankingFaq.mainEntity.map") || !body.includes("{question.name}</summary>") ||
      !body.includes("{question.acceptedAnswer.text}</p>")) fail("Ranking answers must use the FAQ data in visible, openable sections");
}
// 2026-11-27: the site graph moved to lib/brandEntity.js (one Organization by
// @id for the layout and /about). Call it, and require the layout to emit it.
{
  const { siteGraph } = await import(pathToFileURL(join(root, "lib", "brandEntity.js")).href);
  const site = (siteGraph()["@graph"] || []).find((x) => x["@type"] === "WebSite");
  if (!site || !site.potentialAction || site.potentialAction["@type"] !== "SearchAction") fail("layout WebSite JSON-LD lost its SearchAction (sitelinks searchbox)");
  if (!/JSON\.stringify\(siteGraph\(\)\)/.test(lay)) fail("app/layout.js no longer emits siteGraph() as its JSON-LD");
}

// 11. /best-of and /p/{id} must self-canonical — they inherited "/" and
//     told Google they were the homepage (live 2026-08-18). /events /coupons
//     /map already self-canonical; do not break those.
const bestOf = readFileSync(join(root, "app", "best-of", "page.js"), "utf8");
if (!bestOf.includes("bestOfCanonical(") || !bestOf.includes("alternates:")) fail("/best-of lost its city-aware self-canonical");
if (!bestOf.includes("index: false")) fail("/best-of must stay noindex");
const placePage = readFileSync(join(root, "app", "p", "[id]", "page.js"), "utf8");
if (!placePage.includes("placeCanonical(") && !placePage.includes('canonical:')) fail("/p/[id] lost its self-canonical");
if (!placePage.includes("/p/") || placePage.includes("ShareRedirect") || placePage.includes("/?place=")) fail("/p/[id] must stay on /p/{id} — no redirect to /?place=");
for (const r of ["events", "coupons", "map"]) {
  const s = readFileSync(join(root, "app", r, "page.js"), "utf8");
  if (!s.includes('canonical: "https://www.gowayfind.com/' + r + '"')) fail("/" + r + " lost its self-canonical");
}

// 12. The 2026-11-03 category hubs (#2153) rank on merit. Their titles do not
//     say "best". Older search surfaces such as /best-beaches keep that word
//     because people search it and the page states the method.
const hubPages = ["beaches", "restaurants", "nightlife", "things-to-do"];
for (const hub of hubPages) {
  const src = readFileSync(join(root, "app", hub, "page.js"), "utf8").replace(/^\s*\/\/.*$/gm, "");
  const title = src.match(/const TITLE = "([^"]+)"/);
  const desc = src.match(/const DESC = "([^"]+)"/);
  const intro = src.match(/intro="([^"]+)"/);
  if (!title || !desc || !intro) fail("/" + hub + " lost its TITLE, DESC, or intro");
  for (const [name, value] of [["title", title[1]], ["description", desc[1]], ["intro", intro[1]]]) {
    if (/\bbest\b/i.test(value)) fail("/" + hub + " " + name + " says best; these hubs rank on merit and rankings are never for sale");
  }
  if (!src.includes("Rankings are never for sale") || !src.includes("on merit")) fail("/" + hub + " must say rankings are on merit and never for sale");
  if (!src.includes('canonical: SITE_URL + "/' + hub + '"')) fail("/" + hub + " lost its self-canonical");
}

// SEO audit 2026-11-27: the brand line stays the site default title and the
// share-card title (layout); "/" gets a search title that leads with what
// people type and ENDS with the brand line (lib/homeSeo.js). The values are
// imported and asserted, not grepped.
const BRAND_TITLE = "Wayfind | AI Local Decision Engine";
const layNow = readFileSync(join(root, "app", "layout.js"), "utf8");
const homeNow = readFileSync(join(root, "app", "home.js"), "utf8");
const homePageNow = readFileSync(join(root, "app", "page.js"), "utf8");
const { HOME_TITLE, HOME_DESCRIPTION, HOME_H1 } = await import(pathToFileURL(join(root, "lib", "homeSeo.js")).href);
if ((layNow.match(/Wayfind \| AI Local Decision Engine/g) || []).length < 3) fail("the brand title must stay the default document title and the Open Graph and Twitter card title");
const { SITE_DESCRIPTION } = await import(pathToFileURL(join(root, "lib", "brandEntity.js")).href);
if ((layNow.match(/description: SITE_DESCRIPTION,/g) || []).length !== 3) fail("document, Open Graph and Twitter must share the brand description");
if (!SITE_DESCRIPTION.includes("Rankings are never for sale.")) fail("site description lost the rankings are never for sale line");
if (!SITE_DESCRIPTION.includes("for Florida, founded in Sarasota and Tampa Bay")) fail("site description must distinguish coverage from the founding region");
if (HOME_TITLE.length > 60) fail("homepage title is " + HOME_TITLE.length + " chars; keep it under 60: " + HOME_TITLE);
if (!/\bFlorida\b/.test(HOME_TITLE) || !/^Things to Do in /.test(HOME_TITLE)) fail("homepage title must lead with the search phrase and name Florida: " + HOME_TITLE);
if (!HOME_TITLE.endsWith("AI Local Decision Engine")) fail("homepage title lost the category line");
if (!HOME_DESCRIPTION.includes("Rankings are never for sale.")) fail("homepage description lost the rankings are never for sale line");
if (!HOME_DESCRIPTION.includes("Sarasota") || !HOME_DESCRIPTION.includes("Tampa Bay") || !HOME_DESCRIPTION.includes("Siesta Key") || !HOME_DESCRIPTION.includes("Anna Maria Island")) fail("homepage description lost Gulf location keywords");
if (HOME_DESCRIPTION.length > 160) fail("homepage description is " + HOME_DESCRIPTION.length + " chars; keep it under 160");
for (const [name, v] of [["title", HOME_TITLE], ["description", HOME_DESCRIPTION], ["H1", HOME_H1]]) if (/\bbest\b/i.test(v)) fail("homepage " + name + " says best: " + v);
if (/[\u2012\u2013\u2014\u2015-]/.test(HOME_TITLE + HOME_DESCRIPTION + HOME_H1)) fail("homepage copy uses a dash as punctuation");
if (/Find the Best Things to Do/.test(layNow) || /Find the Best Things to Do/.test(homeNow)) fail("homepage still says Best");
if (!/export const metadata = \{[\s\S]{0,160}title: \{ absolute: HOME_TITLE \}[\s\S]{0,120}description: HOME_DESCRIPTION[\s\S]{0,120}alternates: \{ canonical: "\/" \}/.test(homePageNow)) fail("app/page.js must put HOME_TITLE, HOME_DESCRIPTION and canonical \"/\" on /");
if (!/\{HOME_H1\}\s*<\/h1>/.test(homePageNow)) fail("the homepage H1 must render HOME_H1");
// Owner decision 2026-12-08: the home page heading is the plain "Things to do in
// Florida" line, with no category line and no sentence under it.
if (HOME_H1 !== "Things to do in Florida") fail("the homepage heading must stay the owner's line \"Things to do in Florida\", got: " + HOME_H1);
if (/styles\.subhead|HOME_SUBHEAD/.test(homePageNow)) fail("the homepage heading must not carry a sentence under it");
if (!homeNow.includes(JSON.stringify(HOME_TITLE))) fail("the home screen fallback title (app/home.js) does not match HOME_TITLE");
if (homeNow.includes('"' + BRAND_TITLE + '"')) fail("app/home.js still restores the old brand-only title on the feed");

console.log("check-seo: OK — canonical-or-noindex on " + pages.length + " routes, single H1, honest CTAs, named attribution, share-card rule, sitemap clean, four category hubs rank on merit without saying best");
