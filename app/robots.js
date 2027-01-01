// v4.17 — robots directives; everything public, sitemap declared.
//
// /command-center and /api/command-center ARE DISALLOWED (2026-11-25). Owner-only
// tooling (the Command Center and its AI team board). The page is already
// noindex and every API requires the owner server-side; this keeps polite
// crawlers from even knocking. It is not the lock: lib/commandCenter/auth.js is.
//
// /api/photo IS DISALLOWED (2026-09-09). It is a metered Google Places photo
// proxy (see app/api/photo/route.js) — every crawler hit on an uncached ref
// is a real billable Google request, and a compliant crawler (Googlebot,
// Bingbot, GPTBot, PerplexityBot, ClaudeBot) walking every card's photo URL
// on a full site crawl costs real money for a byte stream no search result
// ever surfaces on its own.
//
// /api/photo/stored/ IS EXPLICITLY ALLOWED (2026-12-07). Stored place photos
// (app/api/photo/stored/[id]/route.js) serve already-cached Supabase/Vercel CDN
// bytes at $0 Google Places API cost. Because robots.txt uses prefix matching,
// Disallow: /api/photo accidentally blocked /api/photo/stored/* until this
// longer Allow rule was added (RFC 9309: longest matching directive wins).
//
// THE PARTNER "GO" ROUTES ARE DISALLOWED (2026-11-10). /api/{commerce,hotels,
// stubhub,ticketmaster,viator}/go are affiliate redirects, not pages: nothing there is
// ever a search result. Each route already refuses a named crawler
// (lib/crawler.js isCrawler), so this only saves the wasted request and keeps
// crawler noise out of the redirect counts. It does nothing against a scraper
// that ignores robots.txt; that is lib/redirectTrafficClass.js's job.
// scripts/check-redirect-suspect-gate.mjs fails when a go route exists that is
// not listed here.
import { SITE_URL } from "../lib/site";
export default function robots() {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/api/photo/stored/"],
      disallow: ["/command-center", "/api/command-center", "/api/photo", "/api/commerce/go", "/api/fever/go", "/api/hotels/go", "/api/reserve/go", "/api/stubhub/go", "/api/ticketmaster/go", "/api/viator/go", "/hotels-nearby", "/api/partner/outbound"],
    },
    sitemap: SITE_URL + "/sitemap.xml",
  };
}
