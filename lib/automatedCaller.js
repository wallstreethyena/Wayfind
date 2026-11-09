// lib/automatedCaller.js — should THIS request be allowed to spend a metered
// provider call (Viator Partner API, Google Places Details)?
//
// THE EVIDENCE (Vercel observability + wf_spend_ledger, 2026-11-09):
//   - provider_viator hit its 1,000/1,000 monthly cap at 2026-11-05 02:31 UTC
//     (Nov 4, 9:31 PM ET); in October it hit 1,000 on Oct 2 at 07:51 UTC.
//   - Nov 1 to Nov 5 03:00 UTC: 1,560 requests reached the Viator-calling routes
//     (/api/viator/tours, /api/viator/curated, /api/viator/go, /culture/[metro],
//     /api/city/unlock). 452 carried a self-declared bot name (Googlebot 116,
//     Chrome-Lighthouse 112, Bingbot 56, OAI-SearchBot 40, Meta 39, AdsBot 33,
//     PerplexityBot 20, ...). HeadlessChrome from Microsoft (our own Playwright
//     canary on GitHub Actions) sent 100 more.
//   - details_enterprise (Google Places) hit 988/988 at 2026-11-03 11:53 UTC.
//     In the 60 hours before that, /api/places/details took 2,065 requests;
//     964 of them came from Tencent cloud networks and 202 from Googlebot.
//
// A crawler, a page-speed robot, a headless browser or our own monitor never
// needs a FRESH paid answer: the page still renders from owned inventory, and
// the paid rail simply stays empty for that reader. So these readers get the
// cached/owned answer and never a new spend grant.
//
// FAIL OPEN for people: only self-identified automation and a missing UA are
// refused a NEW spend. A real browser always sends a User-Agent. In-app
// browsers whose UA carries a crawler-looking word stay human (lib/crawler.js
// IN_APP_HUMAN_UA via isAutomatedPhotoReader's carve-out).
import { isCrawler, isSyntheticMonitor, isInternalVerifier, isAutomatedPhotoReader } from "./crawler.js";

const hget = (h, k) => {
  try { return h && typeof h.get === "function" ? String(h.get(k) || "") : String((h && h[k]) || ""); } catch { return ""; }
};

// Our own tooling that self-identifies with a Wayfind* product token (photo
// monitor, guide visual monitor, affiliate audit, coverage crawl, QA). None of
// them should ever buy a provider call on the site's behalf.
const OWN_TOOLING_UA = /\bWayfind[A-Za-z]*(?:Monitor|Audit|Crawl|Verify|QA)\b/;

// Automation frameworks and HTTP libraries that never front a person.
const AUTOMATION_UA = /HeadlessChrome|PhantomJS|Puppeteer|Playwright|Selenium|python-requests|python-urllib|aiohttp|httpx|Go-http-client|okhttp|Java\/|libwww-perl|Scrapy|axios\/|node-fetch|undici|got \(|Wget|curl\//i;

/**
 * Reason this request must NOT receive a new metered spend, or null.
 * @param {Headers|object} headers
 * @returns {null|"no-user-agent"|"crawler"|"automation"|"own-tooling"}
 */
export function automatedSpendReason(headers) {
  const ua = hget(headers, "user-agent").trim();
  if (!ua) return "no-user-agent";
  if (isSyntheticMonitor(ua) || isInternalVerifier(ua) || OWN_TOOLING_UA.test(ua)) return "own-tooling";
  // isAutomatedPhotoReader = isCrawler minus the in-app-browser carve-out.
  if (isCrawler(ua) && isAutomatedPhotoReader(ua)) return "crawler";
  if (AUTOMATION_UA.test(ua)) return "automation";
  return null;
}

export function isAutomatedSpendCaller(headers) {
  return automatedSpendReason(headers) !== null;
}
