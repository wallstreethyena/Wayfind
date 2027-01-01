// v5.34 security headers (July 2026 audit, Phase 2). The CSP ships as
// Report-Only: the allowlist below was built by inventorying every origin
// the browser actually contacts (Maps/Places JS + tiles + fonts, Places
// photos, PostHog + its asset host, Supabase incl. websockets, open-meteo
// weather, Stay22 LinkSwap affiliate script). Next.js requires inline
// scripts/styles, hence 'unsafe-inline'.
// TODO(csp-enforce): violations report to /api/csp-report (one structured
// "csp-violation" line each in the Vercel function logs). After SEVEN DAYS
// of production traffic with zero same-origin violations, rename the header
// to Content-Security-Policy and remove this note.
const { withSentryConfig } = require("@sentry/nextjs/config");

const CSP_REPORT_ONLY = [
  "default-src 'self'",
  // tp-em.com = Travelpayouts "Drive" verification + tracking script. It was
  // loaded from app/layout.js (v6.19) until the 2026-09-22 click-hijack fix
  // REMOVED that script outright (site verification already passed; live
  // Travelpayouts revenue runs through lib/travelpayouts.js's server-buildable
  // tpDeepLink(), unaffected) — so tp-em.com is deliberately gone from both
  // script-src and connect-src below. scripts.stay22.com stays: Stay22
  // LinkSwap is still loaded, now scoped to the one route with a raw OTA link
  // for it to rewrite (app/components/Stay22LinkSwap.js) instead of site-wide.
  // Meta pixel (fbevents.js from connect.facebook.net; beacons and the
  // noscript 1x1 go to www.facebook.com/tr) — app/components/MetaPixel.js.
  // Google tag (gtag.js) for Ads AW-18342267447 + GA4. googletagmanager.com
  // was MISSING while the Ads tag was already live in app/layout.js — harmless
  // only because this header is Report-Only. On the enforce-flip the tag would
  // have died silently and taken every conversion with it. googleadservices.com
  // is the Ads conversion-tracking script gtag pulls in when a conversion fires.
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://scripts.stay22.com https://maps.googleapis.com https://maps.gstatic.com https://cdn.apple-mapkit.com https://us-assets.i.posthog.com https://www.googletagmanager.com https://www.googleadservices.com https://connect.facebook.net",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  // v5.56 (premium redesign, Phase 3 — image pipeline): the event + booking
  // card images are served from provider CDNs that were absent from this
  // allowlist, so they load today only because the CSP is Report-Only —
  // the moment it flips to enforcing they would break. Added: Ticketmaster
  // event images (s1.ticketm.net, proven live), and the Viator partner
  // image CDNs used by the booking-CTA tour cards.
  // Google conversion/analytics pixels: gtag still falls back to 1x1 image
  // beacons when sendBeacon/fetch is unavailable, so the image endpoints are
  // required for conversions to land reliably — not optional.
  // dynamic-media-cdn.tripadvisor.com + aws-tiqets-cdn.imgix.net (2026-10-28,
  // /halloween-in-florida audit): every tour photo on media-cdn 301s to the
  // dynamic-media-cdn host, and the ZooTampa card photo is on the Tiqets imgix
  // host. Both showed in local csp-report as img-src violations; the policy is
  // report only today, so they only render because nothing enforces it yet.
  // media-cdn.tripadvisor.com: the TA content API returns BOTH hostnames for
  // place photos. Only media.tacdn.com was allowlisted, so every card whose
  // photo came back on the media-cdn host rendered an empty frame — confirmed
  // live on 2026-07-28 via csp-report (directive img-src, page "/").
  //
  // *.googleapis.com REMOVED (2026-09-16, spend efficiency audit). Searched
  // app/ and lib/ for any code path that renders a googleapis.com URL as an
  // image src: none exists. Every Google photo is served through
  // lib/placePhotoServe.js's isOwnedPhotoUrl(), which explicitly REFUSES a
  // places.googleapis.com/.../media URL as a final url ("the original
  // referrer-drop leak" — see its own comment) — the only URLs that
  // isOwnedPhotoUrl accepts are lh3.googleusercontent.com/*.ggpht.com
  // (already allowlisted below) or an inventory-owned https url that is
  // itself never googleapis.com. There is no interactive Google Maps JS SDK
  // embed in this app (no maps.googleapis.com/maps/api/js script, no map
  // tile requests) that would need googleapis.com for tile images either —
  // the only other googleapis.com use in the codebase is the server-side
  // Geocoding JSON call (app/api/geocode/route.js), which never touches
  // img-src. Removing the directive shrinks the CSP surface with zero
  // behavior change; lh3.googleusercontent.com and *.ggpht.com (the actual
  // photo-serving hosts) are untouched.
  "img-src 'self' data: blob: https://vercel.live https://vercel.com https://*.gstatic.com https://upload.wikimedia.org https://images.unsplash.com https://*.supabase.co https://lh3.googleusercontent.com https://*.ggpht.com https://s1.ticketm.net https://*.ticketm.net https://cache-graphicslib.viator.com https://media.tacdn.com https://media-cdn.tripadvisor.com https://dynamic-media-cdn.tripadvisor.com https://aws-tiqets-cdn.imgix.net https://tiles.openfreemap.org https://www.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://analytics.google.com https://www.google.com https://googleads.g.doubleclick.net https://stats.g.doubleclick.net https://www.facebook.com https://cdn.apple-mapkit.com https://*.apple-mapkit.com https://img.evbuc.com https://www.scf.edu https://parrishumc.com https://www.cmaquarium.org https://static.wixstatic.com https://www.centralfloridazoo.org https://cdn.monkplatform.com https://www.northportfl.gov https://secure.meetupstatic.com https://mds-assets.marriott.com https://www.playlargo.com",
  // Sentry error beacons go to the project's ingest host (errors-only, no tunnel).
  // GA4 beacons to google-analytics.com and a region1.* shard; Ads conversions
  // beacon to google.com/pagead + googleads.g.doubleclick.net.
  // ad.doubleclick.net: gtag posts the Google Ads conversion to
  // ad.doubleclick.net/ccm/s/collect, which was NOT allowlisted — so every
  // conversion on the AW-18342267447 tag was silently dropped by CSP,
  // including on the live ?utm_medium=cpc Orlando landings (confirmed via
  // csp-report 2026-07-28). Paid spend was being measured blind. Deliberately
  // NOT adding securepubads / pagead2 / static.doubleclick: those are ad-SERVING
  // and viewability endpoints, and Wayfind serves no ads — blocking them is
  // correct and keeps the policy tight.
  "connect-src 'self' https://*.googleapis.com https://*.supabase.co wss://*.supabase.co https://api.open-meteo.com https://marine-api.open-meteo.com https://us.i.posthog.com https://us.posthog.com https://us-assets.i.posthog.com https://*.stay22.com https://o4511751348486144.ingest.us.sentry.io https://tiles.openfreemap.org https://www.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://analytics.google.com https://*.analytics.google.com https://www.google.com https://googleads.g.doubleclick.net https://ad.doubleclick.net https://stats.g.doubleclick.net https://www.facebook.com https://cdn.apple-mapkit.com https://*.apple-mapkit.com",
  "worker-src 'self' blob: https://*.apple-mapkit.com",
  // v5.94: the /trending/[city] pages load click-to-load creator-video embeds by
  // id (TikTok player, YouTube-nocookie, Instagram). CSP is Report-Only today, so a
  // missing origin here fails SILENTLY — the future enforce-flip DEPENDS on this list.
  "frame-src 'self' https://www.google.com https://www.tiktok.com https://www.youtube-nocookie.com https://www.instagram.com https://*.apple-mapkit.com https://www.browserbase.com https://www.opentable.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  "report-uri /api/csp-report",
].join("; ");

// Command Center build stamp (v6.42): computed ONCE at build time, exposed to
// server code via env. WF_CC_BUILD_INFO walks app/, lib/, scripts/ for an
// operational files/lines snapshot (context, not a vanity metric); ~1500 small
// files (<200ms) and never throws — a failure only means the Ops panel shows
// "after next deploy". No effect on client bundles (read server-side only).
const ccBuildInfo = (() => {
  try {
    const fs = require("fs");
    const path = require("path");
    const exts = { ".js": "JavaScript", ".mjs": "JavaScript", ".jsx": "JavaScript", ".ts": "TypeScript", ".css": "CSS", ".sql": "SQL", ".md": "Markdown", ".json": "JSON" };
    let files = 0, lines = 0;
    const byExt = {};
    const walk = (dir) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (e.name === "node_modules" || e.name.startsWith(".")) continue;
        const p = path.join(dir, e.name);
        if (e.isDirectory()) { walk(p); continue; }
        const label = exts[path.extname(e.name)];
        if (!label) continue;
        files += 1;
        const n = fs.readFileSync(p, "utf8").split("\n").length;
        lines += n;
        byExt[label] = (byExt[label] || 0) + n;
      }
    };
    for (const d of ["app", "lib", "scripts"]) { try { walk(path.join(__dirname, d)); } catch {} }
    return JSON.stringify({ files, lines, byExt, scannedDirs: ["app", "lib", "scripts"] });
  } catch { return ""; }
})();

/** @type {import('next').NextConfig} */
const nextConfig = {
  // 2026-09-22 — lib/ownedHotels.json must be ON DISK inside the photo-warm
  // lambda. lib/ownedHotelIdentity.js reads the owned-hotel list with fs (not a
  // static JSON import) so a plain-node guard can import the module without the
  // `with { type: "json" }` attribute Next adds for us, and a path built at
  // runtime from process.cwd() is precisely what Next's file tracer cannot see.
  // Without this line the backfill would quietly find zero rows in production
  // and pulse a healthy-looking "ident: tried=0" forever.
  outputFileTracingIncludes: {
    "/api/cron/photo-warm": ["./lib/ownedHotels.json"],
    // Christmas v4 (2026-10-13): lib/christmasResearch.js reads
    // data/christmas-2026-research.json with fs at runtime, which the tracer
    // cannot see; every route that reaches that module lists it here
    // (scripts/check-christmas-research.mjs locks the list).
    "/api/events": ["./data/christmas-2026-research.json"],
    "/api/events/christmas": ["./data/christmas-2026-research.json"],
    "/api/search": ["./data/christmas-2026-research.json"],
    "/api/christmas/browse": ["./data/christmas-2026-research.json"],
    "/api/christmas/plan-votes": ["./data/christmas-2026-research.json"],
    "/api/cron/affiliate-coverage": ["./data/christmas-2026-research.json"],
    "/christmas-in-florida": ["./data/christmas-2026-research.json"],
    "/florida-events/[slug]": ["./data/christmas-2026-research.json"],
    "/florida-events/yacht-starship-nye-cruise-2026": ["./data/christmas-2026-research.json"],
    "/florida-events/yacht-starship-nye-dinner-cruise-2026": ["./data/christmas-2026-research.json"],
    "/sitemap.xml": ["./data/christmas-2026-research.json"],
    // 2026-11-27: the why-go cron reads event pages through lib/christmasEventPage.js;
    // the itinerary builder reaches the research through /api/christmas/browse (same as /api/planner).
    "/api/cron/ai-why-go": ["./data/christmas-2026-research.json"],
    "/api/plan-my-day": ["./data/christmas-2026-research.json"],
    // 2026-12-31: a trending holiday event brings its photo credit from the same research (lib/trendEvidenceRun.js).
    "/api/trending-now/proof": ["./data/christmas-2026-research.json"],
    "/api/cron/trend-evidence": ["./data/christmas-2026-research.json"],
    // 2026-09-23 (v9) — app/api/og/card.jsx loads its Archivo fonts via
    // fs.readFileSync(path.join(process.cwd(), …)) when running on Node.js
    // (app/api/og/hero/route.js is the one Node caller; every other OG route
    // is edge, where `fetch(new URL(path, import.meta.url))` bundles the
    // asset instead). A runtime process.cwd() path is exactly what Next's
    // file tracer cannot see on its own — the same lesson ownedHotels.json
    // already paid for above — so without this line the deployed lambda is
    // missing the three .ttf files and every request 500s despite a green
    // local build (scripts/test-og-bodies.mjs's hero cases are the guard
    // that actually fetches this route and would have caught it).
    "/api/og/hero": ["./app/api/og/fonts/*.ttf", "./public/brand/wayfind/derived/wayfind-logo-white-og.png"],
    // /api/og/movie reads the Archivo fonts and the self-hosted movie posters with fs (Node runtime).
    "/api/og/movie": ["./app/api/og/fonts/*.ttf", "./public/movies/*.webp", "./public/brand/wayfind/derived/wayfind-logo-white-og.png"],
    // Atlas paid lane priority list is read with fs at runtime (lib/atlasPaidLane.js).
    "/api/cron/atlas-build": ["./data/atlas/priority-place-ids.json"],
    // Wayfind Planner reads seasonal research & first-party Atlas cards on the server via fs.
    "/api/planner": ["./data/christmas-2026-research.json", "./data/atlas/editorial-cards.json"],
    // The table finder skips a place whose menu notes name the guest's allergen (lib/placeMenuNotes.js, read with fs).
    "/api/reserve/find": ["./data/atlas/editorial-cards.json"],
    "/api/reserve/concierge": ["./data/atlas/editorial-cards.json"],
    // Which places get the few free hours lookups each month (lib/hoursFreshnessQueue.js).
    "/api/cron/inventory-refresh": ["./data/atlas/priority-place-ids.json", "./data/first-party-actions.json", "./data/anchors.json", "./data/christmas-2026-research.json"],
  },
  // 2026-11-11: /api/og/movie once traced ALL of public/ (1.1 GB) and Vercel refused every
  // production deploy. It needs only public/movies, listed above. These excludes keep the big
  // photo folders out of that function even if a future edit makes its read path dynamic again
  // (scripts/test-og-movie-function-size.mjs).
  outputFileTracingExcludes: {
    "/api/og/movie": [
      "./public/place-photos/**", "./public/places/**", "./public/guides/**", "./public/florida-photos/**", "./public/brand/**", "./public/greenville/**",
      "./public/cards/**", "./public/cards-v8/**", "./public/events/**", "./public/partners/**", "./public/og/**", "./public/videos/**",
      "./public/how-it-works/**",
    ],
  },
  reactStrictMode: false,
  poweredByHeader: false,
  env: {
    WF_CC_BUILD_TIME: new Date().toISOString(),
    WF_CC_BUILD_INFO: ccBuildInfo,
    // Baked into the CLIENT bundle at build time; /api/version answers with
    // the SERVER'S value at request time. A mismatch means this tab is
    // running an older deploy — see app/components/VersionWatch.js (the
    // stale-tab fix, 2026-08-07). "dev" on either side disables the check.
    NEXT_PUBLIC_WF_BUILD: process.env.VERCEL_GIT_COMMIT_SHA || "",
  },
  // Serve AVIF first (30-45% smaller than WebP) with automatic WebP fallback
  // and 30-day edge image cache TTL (reduces cold re-encode latency spikes).
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 2592000,
    // Holiday shelf cards fall back to the venue's vault original. The
    // optimizer resizes that file and keeps the rendition for minimumCacheTTL.
    // Live Google photo URLs are not listed here. Partner hosts stay too.
    remotePatterns: [
      { protocol: "https", hostname: "dynamic-media-cdn.tripadvisor.com" },
      { protocol: "https", hostname: "media-cdn.tripadvisor.com" },
      { protocol: "https", hostname: "media.tacdn.com" },
      { protocol: "https", hostname: "*.supabase.co" },
      {
        protocol: "https",
        hostname: "gbhtoehdxkzjsmmkisgu.supabase.co",
        pathname: "/storage/v1/object/public/place-photos/**",
      },
    ],
  },
  // v6.08 (PR-C): opt into Next's scroll-position restoration across real route
  // changes. NOTE: the home app opens places in client-side sheets, not route
  // changes, so this flag alone does little there — the actual back-restores-
  // scroll fix is the sessionStorage capture/restore on the inner scroll
  // container in app/home.js. This covers genuine navigations (e.g. /places).
  // instrumentation.js is loaded by default on Next 15 (no experimental flag needed).
  // Keep experimental.inlineCss OFF: measured live on 2026-12-12 (#3501),
  // inlining the 3-4 tiny stylesheets exited Chrome's tight-mode scheduler
  // early so 42 async JS chunks (500+ KiB) flooded HTTP/2 before body LCP
  // image discovery, regressing live mobile LCP 1.9s->2.5s (/) and 1.7s->4.3s (/?app=1).
  experimental: { scrollRestoration: true },
  async headers() {
    return [
      // Live Trips service worker (2026-11-27): always revalidate so a fix to
      // the worker reaches phones on their next visit. Scope is /trips/ only.
      {
        source: "/trips-sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, max-age=0, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // v5.42: subdomain HTTPS audit completed 2026-07-11 — wildcard DNS
          // routes every *.gowayfind.com name to Vercel with valid TLS, and
          // mail is external (iCloud MX), so includeSubDomains is safe. Same
          // max-age Vercel was already sending, now with subdomain coverage.
          // (No `preload` yet — that's a browser-list commitment the owner
          // should make deliberately.)
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "Permissions-Policy", value: "geolocation=(self), camera=(), microphone=(), payment=()" },
          { key: "Content-Security-Policy-Report-Only", value: CSP_REPORT_ONLY },
        ],
      },
      // v5.39 (July 2026 audit, Phase 7): public/ images are versioned by
      // query string (e.g. wordmark.png?v=2), so a month of caching is safe
      // and repeat visits stop refetching icons, weather art, and wordmarks.
      // Hashed /_next/static assets already ship immutable from Next itself.
      {
        source: "/:all*(svg|jpg|jpeg|png|webp|avif|ico)",
        headers: [
          { key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" },
        ],
      },
    ];
  },
  // v4.54 PROTECTED (check-canon.mjs): any request arriving on a *.vercel.app
  // deployment URL is permanently redirected to the canonical domain, same
  // path and query. Old links to stale deployments bounce to production
  // instead of showing users a frozen old build.
  //
  // v6.61 fix: EXCLUDE /api/cron/* and /api/hooks from that bounce. Vercel's
  // own cron scheduler (and third-party webhook callers) invoke the
  // deployment's *.vercel.app URL directly and do not follow redirects, so
  // this rule was silently swallowing every cron invocation -- all 7 jobs,
  // zero runs, ever (wf_place_popularity and cwv_runs both empty). Deployment
  // Protection was blocking them first; once that was bypassed via
  // VERCEL_AUTOMATION_BYPASS_SECRET, THIS redirect became the new dead end
  // (308 to the bare canonical origin instead of reaching the handler).
  // These paths already carry their own auth (CRON_SECRET, checked fail-closed
  // in every app/api/cron/*/route.js) so excluding them here does not reopen
  // the stale-URL problem this redirect exists to close -- they are
  // machine-only endpoints that are never linked, shared, or indexed.
  // APPLE APP SITE ASSOCIATION — an internal REWRITE, never a redirect.
  //
  // Apple requires the document at exactly
  // /.well-known/apple-app-site-association: no file extension, Content-Type
  // application/json, and NO redirect (Apple does not follow one). A rewrite
  // is internal, so the 200 comes back on the requested URL and all three
  // hold. app/api/aasa/route.js sets the Content-Type explicitly, which an
  // extensionless file in public/ could not do -- it would be served as
  // application/octet-stream and rejected.
  //
  // This sits ABOVE redirects() in the file only for readability; Next runs
  // rewrites and redirects in separate phases, and the vercel.app canonical
  // redirect below is host-conditional so it never touches a request Apple
  // makes to www.gowayfind.com.
  async rewrites() {
    return [
      {
        source: "/.well-known/apple-app-site-association",
        destination: "/api/aasa",
      },
      // The Wayfind connector's public card (lib/connectorCard.js): where to
      // find /api/mcp and what it offers. Two paths, one document: the plain
      // name and the server card path MCP tooling looks for.
      { source: "/.well-known/mcp.json", destination: "/api/mcp/server-card" },
      { source: "/.well-known/mcp/server-card.json", destination: "/api/mcp/server-card" },
      // Affiliate product linkers reject a page whose path does not look
      // like a product. These are internal rewrites: 200 on the requested
      // URL, no redirect, onto the haunt page that carries Product JSON LD.
      {
        source: "/products/halloween-in-florida",
        destination: "/halloween-in-florida",
      },
      {
        source: "/product/halloween-in-florida",
        destination: "/halloween-in-florida",
      },
    ];
  },
  async redirects() {
    // Pull-request previews must remain reachable so product changes can be
    // reviewed before merge. They still publish canonical metadata pointing at
    // gowayfind.com; only the navigation bounce is skipped. Production builds
    // keep the stale *.vercel.app protection below.
    // The blog lives on its own host. /blog on www used to 404; send it (and any
    // sub path) to the real host. Kept in previews too: it is host-agnostic.
    const blogRedirects = [
      { source: "/blog", destination: "https://blog.gowayfind.com", permanent: true },
      { source: "/blog/:path*", destination: "https://blog.gowayfind.com/:path*", permanent: true },
    ];
    // Bare category URLs that used to 404 fold into the hub that serves them.
    // Kept in preview too: they are plain path redirects with no host condition.
    const categoryRedirects = [
      { source: "/eat", destination: "/restaurants", permanent: true },
      { source: "/go-out", destination: "/nightlife", permanent: true },
      { source: "/shows", destination: "/florida-events", permanent: true },
      // Existing shares can still request the retired card with the reversed logo.
      {
        source: "/og/florida-events-2026-worth-leaving-home-v2.jpg",
        destination: "/api/og?t=Florida%20events%20worth%20leaving%20home%20for&sub=Dates%20actually%20checked&cta=See%20the%20list",
        permanent: false,
      },
      { source: "/concerts", destination: "/florida-events", permanent: true },
      // 2026-11-04 audit: /christmas 404s; the hub is /christmas-in-florida.
      // Temporary (307): a seasonal hub URL may become its own page later.
      { source: "/christmas", destination: "/christmas-in-florida", permanent: false },
      { source: "/tours", destination: "/things-to-do", permanent: true },
      { source: "/stay", destination: "/things-to-do", permanent: true },
      { source: "/shop", destination: "/things-to-do", permanent: true },
      // 2026-11-30: /deals 404s. The coupons and deals page lives at /coupons.
      { source: "/deals", destination: "/coupons", permanent: true },
      // The 2026 parade is not taking place; keep old links useful with the update.
      { source: "/florida-events/pensacola-beach-lighted-boat-parade-2026", destination: "/christmas-in-florida/parades", permanent: false },
    ];
    // December 1, 2026. One Santa Fest page. The research slug 301s to the
    // wf_events listing. Fort Pierce /fairgrounds-festival-of-lights-2026 is not here.
    const eventRedirects = [
      { source: "/florida-events/tampa-santa-fest-parade-tree-lighting-2026", destination: "/florida-events/tampa-santa-fest-and-tree-lighting-2026", permanent: true },
      // December 4, 2026 site crawl: Kaya's editorial card carried a mistyped
      // Google place id, so the restaurant had two place pages with one title.
      { source: "/places/ChIJ3biEdVp754gRoWwBx528kNc", destination: "/places/ChIJ3YuEdVp754gRoWwBx528kNc", permanent: true },
    ];
    const { placeRedirects } = await import("./lib/placePaths.js");
    const { seoConsolidationRedirects } = await import("./lib/seoRedirects.js");
    const { LANDING_CITIES } = await import("./lib/landingCities.js");
    // Edge 308 permanent redirect for /events/:city -> /events/:city/this-weekend
    // (replaces the slow dynamic 307 in app/events/[city]/page.js). Constrained
    // to valid single-segment city slugs so /events/:city/:window is untouched
    // and unknown slugs still 404.
    const cityEventRedirect = {
      source: `/events/:city(${Object.keys(LANDING_CITIES).join("|")})`,
      destination: "/events/:city/this-weekend",
      permanent: true,
    };
    // Direct external requests to /start permanently redirect to "/" BEFORE
    // middleware runs; middleware's internal "/" -> "/start?_wf_home=1" rewrite
    // carries _wf_home so Next 15's post-rewrite redirect pass lets it resolve
    // app/start/page.js with 200 OK instead of looping.
    const startRedirect = {
      source: "/start",
      missing: [{ type: "query", key: "_wf_home" }],
      destination: "/",
      permanent: true,
    };
    const publicRedirects = [...blogRedirects, ...categoryRedirects, ...eventRedirects, cityEventRedirect, startRedirect, ...seoConsolidationRedirects(), ...placeRedirects()];
    if (process.env.VERCEL_ENV === "preview") return publicRedirects;
    return [
      ...publicRedirects,
      // 2026-12-22: static image files are excluded too. Vercel's image
      // optimizer fetches its source photo from the deployment's own
      // *.vercel.app host, so this bounce answered every /_next/image request
      // with a 308 to the full-size file: no photo on the site was ever
      // resized (checked live: production 308, preview 200 resized JPEG).
      // An image is not a page, so serving it on a stale host is harmless.
      {
        source: "/:path((?!api/cron|api/hooks)(?!.*\\.(?:jpe?g|png|webp|avif|gif|svg|ico)$).*)",
        has: [{ type: "host", value: "(?<sub>.*)\\.vercel\\.app" }],
        destination: "https://www.gowayfind.com/:path",
        permanent: true,
      },
    ];
  },
  // 2026-11-12 — no Buffer polyfill in BROWSER bundles. Next's client
  // ProvidePlugin injects its ~7KB gz `buffer` polyfill into any client module
  // that names the `Buffer` global. Every browser path in this app already
  // guards that name (typeof Buffer / typeof atob / TextEncoder), so the
  // polyfill only ever shipped dead weight to every page, through the root
  // layout (@supabase/storage-js, lib/adClickCookie.js) and the homepage.
  // Server and edge keep Next's default. Locked by scripts/check-bundle.mjs:
  // no client chunk may carry the polyfill, and no client chunk may use
  // `Buffer` without a guard.
  webpack(config, { isServer, nextRuntime }) {
    if (!isServer && nextRuntime !== "edge") {
      for (const plugin of config.plugins || []) {
        if (plugin && plugin.constructor && plugin.constructor.name === "ProvidePlugin" && plugin.definitions && plugin.definitions.Buffer) {
          delete plugin.definitions.Buffer;
        }
      }
      // Errors-only Sentry client (replaysSessionSampleRate: 0, no feedback widget):
      // dynamic import("@sentry/nextjs") preserves barrel re-exports in webpack,
      // pulling unused Replay (rrweb) and Feedback bundles into the async Sentry
      // chunk. Stub them out on browser builds only; error capture is untouched.
      try {
        const fs = require("fs");
        const path = require("path");
        const sentryBrowserDir = path.dirname(require.resolve("@sentry/browser/package.json"));
        const sentryAliases = {
          "@sentry/replay": false,
          "@sentry/replay-canvas": false,
        };
        const fbProdAsync = path.join(sentryBrowserDir, "build/npm/esm/prod/feedbackAsync.js");
        const fbProdSync = path.join(sentryBrowserDir, "build/npm/esm/prod/feedbackSync.js");
        const fbDevAsync = path.join(sentryBrowserDir, "build/npm/esm/dev/feedbackAsync.js");
        const fbDevSync = path.join(sentryBrowserDir, "build/npm/esm/dev/feedbackSync.js");
        if (fs.existsSync(fbProdAsync) && fs.existsSync(fbProdSync)) {
          sentryAliases["@sentry/feedback"] = false;
          sentryAliases[fbProdAsync] = false;
          sentryAliases[fbProdSync] = false;
          if (fs.existsSync(fbDevAsync)) sentryAliases[fbDevAsync] = false;
          if (fs.existsSync(fbDevSync)) sentryAliases[fbDevSync] = false;
        }
        config.resolve = config.resolve || {};
        config.resolve.alias = {
          ...config.resolve.alias,
          ...sentryAliases,
        };
      } catch {}
    }
    return config;
  },
};
// withSentryConfig auto-instruments the SERVER + EDGE runtimes for error
// capture. There is deliberately NO sentry.client.config.js, so the browser SDK
// is NOT injected into first-load — it loads lazily from app/components/
// SentryClient.js instead, keeping the 325KB bundle ceiling enforced.
module.exports = withSentryConfig(nextConfig, {
  silent: true,
  telemetry: false,               // no build metadata leaves the verification environment
  webpack: {
    treeshake: {
      removeDebugLogging: true,             // remove Sentry debug logging from the bundle
      removeTracing: true,                  // errors-only (tracesSampleRate: 0) — drop browserTracingIntegration & tracing code
      excludeReplayIframe: true,            // replaysSessionSampleRate: 0 — strip replay iframe recording
      excludeReplayShadowDOM: true,         // replaysSessionSampleRate: 0 — strip replay Shadow DOM recording
      excludeReplayCompressionWorker: true, // replaysSessionSampleRate: 0 — strip replay compression worker
    },
  },
  widenClientFileUpload: false,
  sourcemaps: { disable: true },  // source-map upload deferred (needs SENTRY_AUTH_TOKEN) — follow-up
  // no tunnelRoute — beacons go direct to the CSP-allowlisted ingest host
});
