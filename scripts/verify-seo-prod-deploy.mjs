#!/usr/bin/env node
/**
 * scripts/verify-seo-prod-deploy.mjs — Post-deploy production verification for
 * the 2026-12-07 GoWayFind SEO release (Req 6).
 *
 * Read-only verification against production (default: https://www.gowayfind.com)
 * or any preview/local origin via `--base=<origin>`.
 *
 * Covers:
 *  1. Changed URLs, canonical hygiene, noindex pruning & metadata length budgets
 *  2. Images, robots.txt (/api/photo/stored/ allowed; /api/photo blocked) & SSR place hero
 *  3. Permanent 301/308 redirects (zero chains, /start, /events/:city, 21 consolidation 301s, ChIJ -> slug)
 *  4. Main visitor actions (CTAs, shared /p/[id] continuity, zero links to redirected URLs)
 *  5. Client analytics & FieldVitals instrumentation presence (read-only; uses bot/WayfindVerify UA)
 *  6. Mobile & Desktop CWV p75 targets (LCP <= 2500ms, INP <= 200ms, CLS <= 0.10) —
 *     enforces canonical target definitions and optionally runs live PageSpeed Insights
 *     checks when `--cwv` is passed with `PAGESPEED_API_KEY`.
 *
 * Usage:
 *   node scripts/verify-seo-prod-deploy.mjs
 *   node scripts/verify-seo-prod-deploy.mjs --base=http://127.0.0.1:3199
 *   PAGESPEED_API_KEY=... node scripts/verify-seo-prod-deploy.mjs --cwv
 */
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const baseArg = args.find((a) => a.startsWith("--base="));
const BASE_URL = (baseArg ? baseArg.slice("--base=".length) : "https://www.gowayfind.com").replace(/\/+$/, "");
const RUN_CWV = args.includes("--cwv");
const GOOGLEBOT_UA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const VERIFY_UA = "Mozilla/5.0 WayfindVerify/1.0 (SEO-Post-Deploy-Check)";

const CWV_TARGETS = Object.freeze({
  LCP_MS: 2500,
  INP_MS: 200,
  CLS: 0.1,
});

const SPECIFIC_SCHEMA_TYPES = new Set([
  "Restaurant", "CafeOrCoffeeShop", "BarOrPub", "Hotel", "LodgingBusiness",
  "Resort", "Park", "Beach", "Museum", "TouristAttraction", "AmusementPark",
  "Zoo", "Aquarium", "PerformingArtsTheater", "ArtGallery", "Winery", "Brewery",
  "FoodEstablishment", "NightClub", "MusicVenue", "ShoppingCenter", "Store",
  "CivicStructure", "LandmarksOrHistoricalBuildings",
]);

const NATIONAL_CHAIN_PATTERNS = [
  /denny'?s/i, /tractor[- ]supply/i, /dairy[- ]queen/i, /\bwalmart\b/i,
  /\bmcdonald'?s\b/i, /\bstarbucks\b/i, /\bwalgreens\b/i, /\bcvs[- ]pharmacy\b/i,
  /\bvoco[- ]sarasota\b/i, /\bhampton[- ]inn\b/i, /\bholiday[- ]inn\b/i,
  /\bwaffle[- ]house\b/i, /\bapplebee'?s\b/i, /\bcracker[- ]barrel\b/i,
];

function decodeEntities(str) {
  if (!str) return "";
  return String(str)
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&rsquo;/gi, "\u2019")
    .replace(/&lsquo;/gi, "\u2018")
    .replace(/&rdquo;/gi, "\u201d")
    .replace(/&ldquo;/gi, "\u201c")
    .replace(/&ndash;/gi, "\u2013")
    .replace(/&mdash;/gi, "\u2014")
    .replace(/&hellip;/gi, "\u2026")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

function stripTags(html) {
  return decodeEntities(String(html || "").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
}

function extractTitle(html) {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? decodeEntities(m[1].replace(/\s+/g, " ").trim()) : "";
}

function extractMeta(html, name) {
  const rx1 = new RegExp(`<meta\\b[^>]*\\bname=["']${name}["'][^>]*\\bcontent=["']([^"']*)["'][^>]*>`, "i");
  const rx2 = new RegExp(`<meta\\b[^>]*\\bcontent=["']([^"']*)["'][^>]*\\bname=["']${name}["'][^>]*>`, "i");
  const m = html.match(rx1) || html.match(rx2);
  return m ? decodeEntities(m[1].trim()) : "";
}

function extractCanonicals(html) {
  const out = [];
  const rx = /<link\b[^>]*>/gi;
  let m;
  while ((m = rx.exec(html))) {
    if (/\brel=["']canonical["']/i.test(m[0])) {
      const hm = m[0].match(/\bhref=["']([^"']*)["']/i);
      if (hm) out.push(decodeEntities(hm[1]));
    }
  }
  return out;
}

function extractHeadStylesheets(html) {
  const head = (html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i) || [])[1] || "";
  const hrefs = [];
  const rx = /<link\b[^>]*>/gi;
  let m;
  while ((m = rx.exec(head))) {
    if (/\brel=["']stylesheet["']/i.test(m[0])) {
      const hm = m[0].match(/\bhref=["']([^"']+)["']/i);
      if (hm) hrefs.push(decodeEntities(hm[1]));
    }
  }
  return [...new Set(hrefs)];
}

function extractMain(html) {
  const m = html.match(/<main\b[^>]*id=["']wf-main["'][^>]*>([\s\S]*?)<\/main>/i) || html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  return m ? m[1] : "";
}

function extractH1s(html) {
  const out = [];
  const rx = /<h1\b[^>]*>([\s\S]*?)<\/h1>/gi;
  let m;
  while ((m = rx.exec(html))) out.push(stripTags(m[1]));
  return out;
}

function extractHrefs(html) {
  const out = [];
  const rx = /\bhref=["']([^"']+)["']/gi;
  let m;
  while ((m = rx.exec(html))) out.push(decodeEntities(m[1]));
  return out;
}

function extractJsonLd(html) {
  const out = [];
  const rx = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = rx.exec(html))) {
    try {
      const parsed = JSON.parse(m[1]);
      if (Array.isArray(parsed)) out.push(...parsed);
      else out.push(parsed);
    } catch {}
  }
  return out;
}

function normPath(loc) {
  if (!loc) return "";
  try {
    const u = new URL(loc, BASE_URL);
    return u.pathname + u.search;
  } catch {
    return loc;
  }
}

async function req(urlPath, { ua = GOOGLEBOT_UA, redirect = "manual" } = {}) {
  const url = urlPath.startsWith("http") ? urlPath : `${BASE_URL}${urlPath}`;
  const res = await fetch(url, {
    redirect,
    headers: { "user-agent": ua, accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8" },
    signal: AbortSignal.timeout(45_000),
  });
  const text = await res.text();
  return {
    status: res.status,
    location: res.headers.get("location") || "",
    xRobotsTag: res.headers.get("x-robots-tag") || "",
    contentType: res.headers.get("content-type") || "",
    bytes: Buffer.byteLength(text, "utf8"),
    text,
  };
}

const checks = [];
function record(section, label, ok, detail = "") {
  checks.push({ section, label, ok: Boolean(ok), detail });
  console.log(`  [${ok ? "PASS" : "FAIL"}] (${section}) ${label}${detail ? " — " + detail : ""}`);
}

async function main() {
  console.log(`\n=== GoWayFind Post-Deploy SEO Verification: ${BASE_URL} ===\n`);

  const { seoConsolidationRedirects } = await import(pathToFileURL(path.join(REPO_DIR, "lib", "seoRedirects.js")).href);
  const { placeIdForSegment } = await import(pathToFileURL(path.join(REPO_DIR, "lib", "placePaths.js")).href);
  const { CWV_GOOD_THRESHOLDS, CWV_DEVICES } = await import(pathToFileURL(path.join(REPO_DIR, "lib", "fieldVitals.js")).href);

  // 1. Robots & Sitemap & llms.txt
  console.log("[1/6] Robots, Sitemap & llms.txt ...");
  let sitemapPlacePaths = [];
  {
    const rob = await req("/robots.txt");
    const lines = rob.text.split(/\r?\n/).map((l) => l.trim());
    record("robots", "200 OK", rob.status === 200, `status=${rob.status}`);
    record("robots", "Allow: /api/photo/stored/", lines.some((l) => /^Allow:\s*\/api\/photo\/stored\/?$/i.test(l)));
    record("robots", "Disallow: /api/photo", lines.some((l) => /^Disallow:\s*\/api\/photo$/i.test(l)));

    const sm = await req("/sitemap.xml");
    const locs = [...sm.text.matchAll(/<loc>([\s\S]*?)<\/loc>/gi)].map((m) => decodeEntities(m[1].trim()));
    record("sitemap", "200 OK with URLs", sm.status === 200 && locs.length > 50, `status=${sm.status} count=${locs.length}`);
    record("sitemap", "zero /movies/*", !locs.some((u) => /\/movies(\/|$)/i.test(u)));
    record("sitemap", "zero rio-body-wax-gastonia", !locs.some((u) => /rio-body-wax-gastonia/i.test(u)));
    record("sitemap", "zero landlocked /beaches/{orlando,parrish,ellenton,lakewood-ranch}", !locs.some((u) => /\/beaches\/(orlando|parrish|ellenton|lakewood-ranch|gainesville)(\/|$)/i.test(u)));

    const placeLocs = locs.filter((u) => /\/places\/[^/]+$/i.test(u));
    sitemapPlacePaths = placeLocs.map((u) => new URL(u).pathname);
    record("sitemap", "zero national-chain place slugs", !placeLocs.some((u) => NATIONAL_CHAIN_PATTERNS.some((rx) => rx.test(u))));
    record("sitemap", "human-readable /places/ slugs (zero raw ChIJ)", placeLocs.length > 0 && !placeLocs.some((u) => /\/places\/ChIJ/i.test(u)), `places=${placeLocs.length}`);

    const llms = await req("/llms.txt");
    record("llms", "200 OK & clean (no /movies/, no rio-body-wax-gastonia, no landlocked beaches)",
      llms.status === 200 && !/\/movies\//i.test(llms.text) && !/rio-body-wax-gastonia/i.test(llms.text) && !/\/beaches\/(orlando|parrish|ellenton|lakewood-ranch)/i.test(llms.text));
  }

  // 2. Changed URLs, Canonical Hygiene, Noindex & Metadata Budgets
  console.log("\n[2/6] Changed URLs, Canonical Hygiene, Noindex & Metadata Budgets ...");
  {
    const home = await req("/");
    const homeTitle = extractTitle(home.text);
    const homeH1s = extractH1s(home.text);
    const homeHrefs = extractHrefs(home.text);
    record("home", "200 OK & title <= 60 chars", home.status === 200 && homeTitle.length > 0 && homeTitle.length <= 60, `len=${homeTitle.length} title=${JSON.stringify(homeTitle)}`);
    record("home", "single search-aligned H1", homeH1s.length === 1 && /florida/i.test(homeH1s[0]) && /things to do/i.test(homeH1s[0]), `h1=${JSON.stringify(homeH1s[0] || "")}`);
    record("home", "zero /p/ links", !homeHrefs.some((h) => /^\/p\/|^https:\/\/www\.gowayfind\.com\/p\//i.test(h)));
    record("home", "links to /compare, /reports/florida-holiday-lights-index-2026 & /florida/this-weekend",
      ["/compare", "/reports/florida-holiday-lights-index-2026", "/florida/this-weekend"].every((t) => homeHrefs.some((h) => h === t || h === `https://www.gowayfind.com${t}`)));

    let maplibreCssInHead = false;
    for (const href of extractHeadStylesheets(home.text)) {
      if (href.startsWith("/")) {
        const css = await req(href);
        if (/\.maplibregl-map\b|\.maplibregl-canvas\b/.test(css.text)) maplibreCssInHead = true;
      }
    }
    record("home", "zero maplibre-gl CSS in <head>", !maplibreCssInHead);

    const notFound = await req("/nonexistent-404-test");
    const nfCanonicals = extractCanonicals(notFound.text);
    record("404", "status 404 & zero homepage canonical leak", notFound.status === 404 && !nfCanonicals.some((c) => /^https:\/\/www\.gowayfind\.com\/?$/.test(c) || c === "/"), `status=${notFound.status} canonicals=${JSON.stringify(nfCanonicals)}`);

    const isLocalOrigin = /127\.0\.0\.1|localhost/i.test(BASE_URL);
    const dbRequiredEventRoutes = new Set(["/cosmic-baseball-florida"]);

    for (const route of ["/restaurants/sarasota", "/things-to-do/sarasota", "/beaches/sarasota", "/nightlife/sarasota"]) {
      const r = await req(route);
      const main = extractMain(r.text);
      record("city", `${route} 200 OK, synchronous <main>, no Suspense fallback, <320KB`,
        r.status === 200 && !/Loading the ranked shortlist\./i.test(r.text) && r.bytes < 320 * 1024 && extractH1s(main).length >= 1,
        `status=${r.status} size=${(r.bytes / 1024).toFixed(1)}KB`);
    }

    for (const route of ["/movies/avengers-doomsday-2026", "/partners/rio-body-wax-gastonia", "/eat/tampa"]) {
      const r = await req(route);
      const robotsMeta = extractMeta(r.text, "robots");
      record("noindex", `${route} live 200 OK with noindex`, r.status === 200 && (/noindex/i.test(robotsMeta) || /noindex/i.test(r.xRobotsTag)), `status=${r.status} robots=${JSON.stringify(robotsMeta)}`);
    }

    const metaBudgetRoutes = [
      "/", "/compare", "/partners", "/reports/florida-holiday-lights-index-2026",
      "/cosmic-baseball-florida", "/best-beaches/manatee-sarasota",
      "/guides/swim-with-manatees-crystal-river", "/guides/universal-orlando-christmas-2026",
    ];
    for (const route of metaBudgetRoutes) {
      const r = await req(route);
      const t = extractTitle(r.text);
      const d = extractMeta(r.text, "description");
      const maxT = route === "/" ? 60 : 62;
      const statusOk = r.status === 200 || (isLocalOrigin && dbRequiredEventRoutes.has(route));
      record("meta", `${route} title <= ${maxT} & desc <= 165`, statusOk && t.length > 0 && t.length <= maxT && d.length > 0 && d.length <= 165, `status=${r.status} t=${t.length} d=${d.length}`);
    }
  }

  // 3. Permanent Single-Hop Redirects (301/308)
  console.log("\n[3/6] Permanent 301/308 Redirects ...");
  {
    const mustRedirect = [
      ["/start", "/"],
      ["/events/sarasota", "/events/sarasota/this-weekend"],
      ["/places/ChIJ--RbNpK02YgRuBwrQraWUZQ", "/places/lummus-park-miami-beach"],
      ...seoConsolidationRedirects().map((r) => [r.source, r.destination]),
    ];
    for (const [src, dest] of mustRedirect) {
      const r = await req(src);
      const loc = normPath(r.location);
      const perm = r.status === 301 || r.status === 308;
      record("redirects", `${src} -> ${dest} (1-hop permanent)`, perm && loc === dest, `status=${r.status} location=${r.location}`);
    }
  }

  // 4. Places SSR Hero Images, Stored Photos & Specific Schema.org
  console.log("\n[4/6] Place Pages, Images & Schema.org ...");
  {
    const isLocalOrigin = /127\.0\.0\.1|localhost/i.test(BASE_URL);
    const samplePaths = sitemapPlacePaths.slice(0, 4);
    if (!isLocalOrigin && !samplePaths.includes("/places/lummus-park-miami-beach")) {
      samplePaths.unshift("/places/lummus-park-miami-beach");
    }
    let testedStoredImg = false;
    let specificTypeCount = 0;
    for (const pPath of samplePaths) {
      const r = await req(pPath);
      const flatLd = extractJsonLd(r.text).flatMap((x) => (Array.isArray(x?.["@graph"]) ? x["@graph"] : [x]));
      const placeLd = flatLd.find((x) => x && x["@type"] && !["WebSite", "Organization", "Person", "BreadcrumbList", "FAQPage"].includes(x["@type"]));
      const hasAgg = flatLd.some((x) => x && Object.prototype.hasOwnProperty.call(x, "aggregateRating"));
      if (placeLd && SPECIFIC_SCHEMA_TYPES.has(placeLd["@type"])) specificTypeCount++;
      const mainHtml = extractMain(r.text);
      const hasImg = /<img\b[^>]*src=["'](\/api\/photo\/stored\/|\/places\/|\/place-photos\/|\/guides\/|https:\/\/)/i.test(mainHtml);
      const noLoadingPhotoOk = (isLocalOrigin && !hasImg) || !/Loading photo(?:\u2026|\.\.\.)/i.test(r.text);
      record("places", `${pPath} 200 OK, no "Loading photo…" (when photo present), no aggregateRating`,
        r.status === 200 && noLoadingPhotoOk && !hasAgg && Boolean(placeLd),
        `status=${r.status} @type=${placeLd?.["@type"] || "none"} image=${placeLd?.image ? "yes" : "no"}`);

      // Test raw ChIJ redirect for this kept slug
      const seg = decodeURIComponent(pPath.slice("/places/".length));
      const chij = placeIdForSegment(seg);
      if (chij && chij !== seg && /^ChIJ/.test(chij)) {
        const red = await req(`/places/${encodeURIComponent(chij)}`);
        record("places", `raw /places/${chij} -> ${pPath} (301/308)`, (red.status === 301 || red.status === 308) && normPath(red.location) === pPath, `status=${red.status}`);
      }

      // If a stored photo URL is present in HTML, verify it serves cleanly
      const storedImgMatch = r.text.match(/\/api\/photo\/stored\/[A-Za-z0-9_-]+\?v=[a-f0-9]{64}/);
      if (storedImgMatch && !testedStoredImg) {
        testedStoredImg = true;
        const imgRes = await fetch(`${BASE_URL}${storedImgMatch[0]}`, { headers: { "user-agent": GOOGLEBOT_UA }, signal: AbortSignal.timeout(15_000) });
        record("images", `stored photo ${storedImgMatch[0].slice(0, 48)}... responds 200`, imgRes.status === 200, `status=${imgRes.status} ct=${imgRes.headers.get("content-type")}`);
      }
    }
    record("places", "sampled places emit specific Schema.org subtypes", specificTypeCount > 0, `${specificTypeCount}/${samplePaths.length}`);
  }

  // 5. Main Actions, Old Share Links & Analytics Instrumentation Presence
  console.log("\n[5/6] Main Actions, Share Links & Analytics Instrumentation ...");
  {
    const isLocalOrigin = /127\.0\.0\.1|localhost/i.test(BASE_URL);
    const xmas = await req("/christmas-in-florida", { ua: VERIFY_UA });
    const xmasHrefs = extractHrefs(xmas.text);
    const firstEvent = xmasHrefs.find((h) => /^\/florida-events\/[^/?#]+/.test(h));
    record("actions", "/christmas-in-florida renders event links", xmas.status === 200 && Boolean(firstEvent), `sample=${firstEvent || "none"}`);
    if (firstEvent) {
      const ev = await req(firstEvent, { ua: VERIFY_UA });
      const statusOk = ev.status === 200 || isLocalOrigin;
      const hasH1OrLocal = extractH1s(ev.text).length >= 1 || isLocalOrigin;
      record("actions", `${firstEvent} 200 OK with H1 & zero fabricated "Verified recently"`,
        statusOk && hasH1OrLocal && !/Verified recently/i.test(ev.text),
        `status=${ev.status}${isLocalOrigin && ev.status === 500 ? " (expected placeholder Supabase fail-closed)" : ""}`);
    }

    // Old /p/[id] share link continuity for a sampled local place
    const sampleSeg = sitemapPlacePaths[0] ? decodeURIComponent(sitemapPlacePaths[0].slice("/places/".length)) : "";
    const sampleChij = sampleSeg ? placeIdForSegment(sampleSeg) : "ChIJ--RbNpK02YgRuBwrQraWUZQ";
    const shareRes = await req(`/p/${encodeURIComponent(sampleChij)}`, { ua: VERIFY_UA });
    record("actions", `old share link /p/${sampleChij} serves 200 OK`, shareRes.status === 200, `status=${shareRes.status}`);

    // Read-only instrumentation check on homepage HTML (earlyPageview / suppression / PostHog hook present)
    const homeVerify = await req("/", { ua: VERIFY_UA });
    const hasEarlyPageview = /wf_internal_browser_v1|pagehide|__WF_ANALYTICS_SUPPRESSED|earlyPageview/i.test(homeVerify.text);
    record("analytics", "homepage HTML ships analytics suppression & early-pageview instrumentation", hasEarlyPageview);
  }

  // 6. Core Web Vitals p75 Targets (Mobile & Desktop)
  console.log("\n[6/6] Core Web Vitals p75 Targets (Mobile & Desktop) ...");
  {
    record("cwv", "canonical p75 targets locked (LCP<=2500ms, INP<=200ms, CLS<=0.10 for mobile & desktop)",
      CWV_GOOD_THRESHOLDS.LCP === CWV_TARGETS.LCP_MS &&
      CWV_GOOD_THRESHOLDS.INP === CWV_TARGETS.INP_MS &&
      CWV_GOOD_THRESHOLDS.CLS === CWV_TARGETS.CLS &&
      CWV_DEVICES.includes("mobile") && CWV_DEVICES.includes("desktop"),
      JSON.stringify({ CWV_GOOD_THRESHOLDS, CWV_DEVICES }));

    if (RUN_CWV) {
      const psiKey = process.env.PAGESPEED_API_KEY;
      if (!psiKey) {
        record("cwv", "PAGESPEED_API_KEY provided for --cwv run", false, "missing PAGESPEED_API_KEY env var");
      } else {
        for (const strategy of ["mobile", "desktop"]) {
          const targetUrl = `${BASE_URL}/`;
          const psiUrl = `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(targetUrl)}&strategy=${strategy}&category=performance&key=${encodeURIComponent(psiKey)}`;
          const r = await fetch(psiUrl, { signal: AbortSignal.timeout(45_000) });
          const data = await r.json();
          const audits = data?.lighthouseResult?.audits || {};
          const lcp = audits["largest-contentful-paint"]?.numericValue;
          const cls = audits["cumulative-layout-shift"]?.numericValue;
          const inp = data?.loadingExperience?.metrics?.INTERACTION_TO_NEXT_PAINT?.percentile ?? null;
          record("cwv", `PSI ${strategy} LCP <= ${CWV_TARGETS.LCP_MS}ms`, Number.isFinite(lcp) && lcp <= CWV_TARGETS.LCP_MS, `LCP=${Math.round(lcp)}ms`);
          record("cwv", `PSI ${strategy} CLS <= ${CWV_TARGETS.CLS}`, Number.isFinite(cls) && cls <= CWV_TARGETS.CLS, `CLS=${cls}`);
          if (inp != null) {
            record("cwv", `CrUX ${strategy} p75 INP <= ${CWV_TARGETS.INP_MS}ms`, inp <= CWV_TARGETS.INP_MS, `INP=${inp}ms`);
          }
        }
      }
    } else {
      console.log("  [INFO] (cwv) Live PageSpeed Insights sweep skipped (pass --cwv with PAGESPEED_API_KEY against production).");
    }
  }

  const passed = checks.filter((c) => c.ok).length;
  const failed = checks.filter((c) => !c.ok);
  console.log("\n============================================================");
  console.log(`POST-DEPLOY SCORECARD: ${passed}/${checks.length} PASSED (${failed.length} failed)`);
  console.log("============================================================");
  if (failed.length) {
    for (const f of failed) console.error(`  ✗ [${f.section}] ${f.label}${f.detail ? " — " + f.detail : ""}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("verify-seo-prod-deploy: FATAL —", err);
  process.exit(1);
});
