#!/usr/bin/env node
// Locks the improvement loop files and the pure scan rules.
// No network. No environment reads. --unit skips the on-disk scan file
// so a developer can check the parsers before the first production read.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  LIMITS,
  RETIRED_VIATOR_PID,
  VIATOR_PID,
  analyzePage,
  collectImageUrls,
  bestUrlFinding,
  copyHits,
  isPickable,
  toCandidate,
  daysBetween,
  finalizeFindings,
  isMarketPage,
  isRequestAllowed,
  keepSlowFindings,
  mergeFindings,
  nextWeight,
  parseDateLabel,
  pastListedEvents,
  placeholderSignals,
  planFetches,
  rankCandidates,
  scoreCandidate,
  usesSharedRails,
  validateBacklog,
  validateScan,
  validateWeights,
  viatorProblems,
} from "./lib/improvementLoop.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LOOP = path.join(ROOT, "docs", "improvement-loop");
const unit = process.argv.includes("--unit");
const TODAY = "2026-12-15";

let pass = 0;
const fails = [];
const ok = (cond, message) => { if (cond) pass += 1; else fails.push(message); };

ok(daysBetween("2026-12-01", "2026-12-15") === 14, "day distance is 14");
ok(parseDateLabel("December 2026", TODAY) === null, "a month header is not a day");
ok(parseDateLabel("Nov 1, 2026 - Jan 17, 2027", TODAY).end === "2027-01-17", "a dated range keeps its end year");
ok(parseDateLabel("Nov 21, 2026 – Jan 18, 2027", TODAY).end > TODAY, "an en dash range still running is not past");
ok(parseDateLabel("Dec 1", TODAY).end === "2026-12-01", "a bare December day in this month uses this year");
ok(parseDateLabel("Dec 1", TODAY).end < TODAY, "Dec 1 is over on Dec 15");
ok(!(parseDateLabel("Dec 15", TODAY).end < TODAY), "an event ending today is still current");
ok(!(parseDateLabel("Dec 12 to 20", TODAY).end < TODAY), "a range that ends Dec 20 is still current");
ok(parseDateLabel("Dec 22–27", TODAY).end === "2026-12-27", "a same month numeric range stays in December");
ok(parseDateLabel("Jan 23", TODAY).end === "2027-01-23", "January named in December means the coming year");
ok(!(parseDateLabel("Jan 23", TODAY).end < TODAY), "next January is not past");
ok(parseDateLabel("Oct 3", TODAY).end === "2027-10-03", "October named in December, with no year, is the coming October");
ok(!(parseDateLabel("Oct 3", TODAY).end < TODAY), "a yearless October date is not treated as last October");
ok(parseDateLabel("Nov 25", "2026-12-14").end === "2026-11-25", "a date inside the last 45 days stays this year");
ok(parseDateLabel("May 31", TODAY).end === "2027-05-31", "May named in December is the coming May");
ok(parseDateLabel("Mar 5–14", TODAY).end === "2027-03-14", "March named in December means the coming year");

const listed = `
  <a href="/florida-events/old-show">Old Show</a> in Tampa, Dec 1, 2026</li>
  <a href="/florida-events/still-on">Still On</a> in Tampa, Dec 1, 2026 to Jan 2, 2027</li>
  <a href="/florida-events/badge-old"><span>Dec 2</span>Badge Old</a>
  <a href="/florida-events/epcot-international-flower-and-garden-festival-2027">Flower Festival</a> in Orlando, May 31, 2026
  <a href="/florida-events/luminosa-jungle-island-miami-2026">Luminosa</a> returns Nov 25 and runs nightly through Jan 10.
  <a href="/florida-events/now-snowing-celebration-2026">Now Snowing Nightly in Celebration</a> starts Nov 28 and the weekend card says Fri, Dec 25.
`;
const past = pastListedEvents(listed, TODAY);
ok(past.some((row) => row.href.endsWith("/old-show")), "POSITIVE CONTROL: a finished directory row is found");
ok(past.some((row) => row.href.endsWith("/badge-old")), "a finished date inside the card is found");
ok(!past.some((row) => row.href.endsWith("/still-on")), "a run that continues into January stays listed");
ok(!past.some((row) => row.href.includes("flower-and-garden-festival-2027")), "a 2027 edition is not marked over because May already passed this year");
ok(!past.some((row) => row.href.includes("luminosa")), "a show that runs through January is still current");
ok(!past.some((row) => row.href.includes("now-snowing-celebration-2026")), "a run whose later day is still ahead is not marked over from its start day");

const detail = analyzePage({
  url: "https://www.gowayfind.com/florida-events/old-show",
  status: 200,
  html: `<script type="application/ld+json">{"@type":"Event","name":"Old Show","endDate":"2026-12-01","url":"https://www.gowayfind.com/florida-events/old-show"}</script>`,
  durationMs: 100,
  today: TODAY,
});
ok(!detail.some((row) => row.ruleKey === "past-listed"), "an event URL that still exists is not the same as a current list");
const hub = analyzePage({
  url: "https://www.gowayfind.com/florida-events",
  status: 200,
  html: listed,
  durationMs: 100,
  today: TODAY,
});
ok(hub.some((row) => row.ruleKey === "past-listed" && /old-show/.test(row.problem)), "the events hub reports finished listings");

const styled = `<style>.wf-rail{}.wf-rail-heading{}.wf-place-card-monogram{}</style><section class="grid"><p>Local picks</p></section>`;
ok(usesSharedRails(styled) === false, "inlined rail CSS is not a rendered rail");
ok(placeholderSignals(styled).count === 0, "a monogram rule in CSS is not a placeholder card");
ok(usesSharedRails(`<header class="wf-rail-heading"><h2>Tonight</h2></header><div class="wf-rail" data-rail="tonight"></div>`), "POSITIVE CONTROL: a real rail has the class, the heading, and data-rail");
const market = analyzePage({
  url: "https://www.gowayfind.com/florida/parrish",
  status: 200,
  html: styled,
  durationMs: 100,
  today: TODAY,
});
ok(market.some((row) => row.ruleKey === "rails" && !row.blockedBy), "a Florida town page without rails is a layout finding");
const greenville = analyzePage({
  url: "https://www.gowayfind.com/greenville-sc",
  status: 200,
  html: styled,
  durationMs: 100,
  today: TODAY,
});
ok(greenville.some((row) => row.ruleKey === "rails" && /3639/.test(row.blockedBy)), "Greenville's missing rails stay blocked on pull request 3639");
const withRail = analyzePage({
  url: "https://www.gowayfind.com/florida/this-weekend",
  status: 200,
  html: `<header class="wf-rail-heading"></header><div class="wf-rail" data-rail="weekend"></div>`,
  durationMs: 100,
  today: TODAY,
});
ok(!withRail.some((row) => row.ruleKey === "rails"), "Florida's weekend page already uses the shared rail");

const photos = `<div class="wf-place-card-monogram">AB</div><div class="wf-place-card-monogram wf-event-placeholder" data-artwork="illustration" aria-label="Holiday lights illustration"></div><div data-photo-fallback="unavailable"></div><div data-photo-fallback="pending"></div>`;
ok(placeholderSignals(photos).count === 2, "initials and an unavailable tile count; a designed illustration and a loading tile do not");

const copyHtml = `<script>var x = "best right now real time";</script><style>.best{}</style><p>The best list right now</p><p>Rankings are never for sale. Chosen on merit.</p>`;
const hits = copyHits(copyHtml);
ok(hits.some((hit) => hit.ruleKey === "copy-best"), "POSITIVE CONTROL: visible best is found");
ok(hits.some((hit) => hit.ruleKey === "copy-right-now"), "visible right now is found");
ok(!hits.some((hit) => hit.ruleKey === "copy-real-time"), "real time hidden in a script is not visible copy");
ok(copyHits(`<p>No ads. No paid placements.</p>`).some((hit) => hit.ruleKey === "copy-no-ads"), "the ads sentence is found");
ok(copyHits(`<p>Rankings are never for sale. Chosen on merit.</p>`).length === 0, "the merit wording is not a violation");
const titleOnly = `<head><title>Best Things to Do in Orlando, FL (2026)</title><meta name="description" content="Best things to do in Orlando."></head><p>A calm afternoon on the water.</p>`;
const titleHits = copyHits(titleOnly, "https://www.gowayfind.com/things-to-do/orlando");
ok(titleHits.some((hit) => hit.ruleKey === "copy-best-search" && hit.needsGabe), "a page title is a search finding for Gabe");
ok(!titleHits.some((hit) => hit.ruleKey === "copy-best"), "a page title is not body copy");
const bodyHits = copyHits(`<title>About Wayfind</title><p>The best table is by the window.</p>`, "https://www.gowayfind.com/about");
ok(bodyHits.some((hit) => hit.ruleKey === "copy-best" && !hit.needsGabe), "body copy stays a normal fix");
ok(!bodyHits.some((hit) => hit.ruleKey === "copy-best-search"), "body copy does not become a search finding");
const urlHit = bestUrlFinding("https://www.gowayfind.com/guides/best-restaurants-disney-springs");
ok(urlHit && urlHit.needsGabe && urlHit.ownPath.includes("best-restaurants"), "a URL that contains the word is a search finding");
const searchRow = finalizeFindings([urlHit, {
  ruleKey: "copy-best-search", page: "https://www.gowayfind.com/things-to-do/orlando", excerpt: "Best Things to Do in Orlando, FL (2026)", hasTitle: true, ownPath: "", copyCount: 2, needsGabe: true,
}])[0];
ok(searchRow.needsGabe && /title or meta description/.test(searchRow.problem), "the search row names titles and URLs");
ok(toCandidate(searchRow, TODAY).status === "needs_gabe", "the search row is status needs_gabe");
ok(!isPickable({ status: "needs_gabe", blockedBy: "" }) && isPickable({ status: "open" }), "the picker skips needs_gabe and keeps an open row");

const retiredPid = ["P003", "08545"].join("");
ok(RETIRED_VIATOR_PID === retiredPid, "the scan still names the retired partner id");
const badViator = viatorProblems(`
  <a href="https://www.viator.com/tours/Orlando/X/d663-1?pid=${retiredPid}">Retired</a>
  <a href="https://www.viator.com/tours/Orlando/Y/d663-2?pid=${VIATOR_PID}&amp;mcid=42383">Current</a>
  <a href="https://www.viator.com/tours/Orlando/Z/d663-3">Missing</a>
`);
ok(badViator.length === 2, "retired and missing partner ids are flagged, the current id is not");
ok(badViator.some((row) => row.pid === retiredPid), "the retired partner id is named");

ok(isRequestAllowed("https://www.gowayfind.com/florida-events", "page"), "POSITIVE CONTROL: a production page is allowed");
ok(!isRequestAllowed("https://www.gowayfind.com/api/photo?place=abc", "page"), "the metered photo route is refused");
ok(!isRequestAllowed("https://www.gowayfind.com/api/viator/go?pid=1", "page"), "a click route is refused");
ok(!isRequestAllowed("https://maps.googleapis.com/maps/api/place/photo?key=nope", "image"), "a paid maps photo URL is refused");
ok(!isRequestAllowed("https://places.googleapis.com/v1/places", "outbound"), "the Places host is refused without calling it");
ok(!isRequestAllowed("http://www.gowayfind.com/events", "page"), "plain http is refused");
ok(!isRequestAllowed("https://abc.supabase.co/", "outbound"), "a database host is not an outbound page");
ok(isMarketPage("/florida/parrish") && isMarketPage("/things-to-do/tampa") && isMarketPage("/greenville-sc"), "city and market homes are in the rail check");
ok(!isMarketPage("/florida/weekend") && !isMarketPage("/things-to-do"), "itinerary and city indexes are not market homes");
ok(collectImageUrls(`<img src="/api/photo?place=abc"><img src="/place-photos/a.jpg">`, "https://www.gowayfind.com/events").every((url) => !url.includes("/api/")), "image collection drops /api/photo");

const urls = [
  "https://www.gowayfind.com/florida-events",
  "https://www.gowayfind.com/greenville-sc",
  ...Array.from({ length: 40 }, (_, i) => `https://www.gowayfind.com/places/p${i}`),
  ...Array.from({ length: 30 }, (_, i) => `https://www.gowayfind.com/florida-events/e${i}`),
];
const plan = planFetches(urls);
ok(plan.get.includes("https://www.gowayfind.com/florida-events"), "hubs are read in full");
ok(plan.get.filter((url) => url.includes("/places/")).length === LIMITS.placeSample, "place pages are a sample, the rest are status checks");
ok(plan.head.some((url) => url.includes("/places/")), "the rest of the places still get a status check");
ok(LIMITS.concurrency <= 3 && LIMITS.minIntervalMs >= 250, "the scan stays at or under 3 at a time and at least 250 ms apart");

const weights = {
  version: 1,
  adjust: { step: 0.1, floor: 0.5, cap: 2 },
  categories: Object.fromEntries(["broken_or_placeholder_image", "dead_or_wrong_affiliate_link", "expired_or_past_event", "page_404_or_slow", "copy_rule_violation", "layout_ux_inconsistency", "missing_content", "conversion_friction"].map((key) => [key, { weight: 2, label: key }])),
};
const sample = hub.find((row) => row.ruleKey === "past-listed");
ok(Math.abs(scoreCandidate(sample, weights) - (5 * 0.85 / 2) * 2) < 1e-9, "score is impact times confidence divided by effort, times the weight");
ok(nextWeight(1, true) === 1.1, "a met result raises the weight by 0.1");
ok(nextWeight(1, false) === 0.9, "a short result lowers the weight by 0.1");
ok(nextWeight(0.5, false) === 0.5, "the weight does not fall below 0.5");
ok(nextWeight(2, true) === 2, "the weight does not rise above 2");

const slowed = keepSlowFindings([
  { ruleKey: "slow", id: "a" },
  { ruleKey: "slow", id: "b" },
  { ruleKey: "past-listed", id: "c" },
], 4);
ok(slowed.suppressed === 2 && slowed.findings.length === 1, "a slow majority is the scanner, not the site");
ok(keepSlowFindings([{ ruleKey: "slow", id: "a" }, { ruleKey: "past-listed", id: "c" }], 20).suppressed === 0, "one slow page among many is kept");

const finalized = finalizeFindings([
  { ...sample, ruleKey: "copy-best", page: "https://www.gowayfind.com/a", excerpt: "the best list", copyCount: 2, evidence: "the best list", problem: "" },
  { ...sample, ruleKey: "copy-best", page: "https://www.gowayfind.com/b", excerpt: "best beaches", copyCount: 1, evidence: "best beaches", problem: "" },
]);
ok(finalized.filter((row) => row.ruleKey === "copy-best").length === 1, "copy hits on many pages become one fix");
ok(/2 pages/.test(finalized.find((row) => row.ruleKey === "copy-best").problem), "the combined copy problem names the page count");

const open = { ...sample, id: "past-1", status: "open", source: "scan", pr: null, foundAt: TODAY, lastSeen: TODAY, category: "expired_or_past_event" };
delete open.evidence;
const shipped = { ...open, id: "past-2", status: "shipped", shippedOn: TODAY };
const merged = mergeFindings({ version: 1, updatedAt: null, candidates: [shipped] }, [open, { ...open, id: "past-2", problem: "changed" }], TODAY);
ok(merged.added === 1 && merged.backlog.candidates.length === 2, "a new id is added once");
const shippedRow = merged.backlog.candidates.find((row) => row.id === "past-2");
ok(shippedRow.status === "shipped" && shippedRow.problem !== "changed", "a shipped row is not rewritten by a rescan");
ok(merged.backlog.candidates.filter((row) => row.id === "past-1").length === 1, "the same open id is not duplicated");
const again = mergeFindings(merged.backlog, [open], TODAY);
ok(again.added === 0 && again.updated === 1, "a second scan updates the open row");

const ranked = rankCandidates([
  open,
  { ...open, id: "blocked", blockedBy: "https://github.com/wallstreethyena/Wayfind/pull/3639", scoreInputs: { impact: 10, confidence: 1, effort: 0.1 } },
  { ...open, id: "dropped", status: "dropped" },
  { ...open, id: "gabe", status: "needs_gabe", scoreInputs: { impact: 10, confidence: 1, effort: 0.1 } },
], weights);
ok(ranked.length === 1 && ranked[0].row.id === "past-1", "blocked, dropped, and needs_gabe rows are not picks");

const badStatus = validateBacklog({ version: 1, updatedAt: null, candidates: [{ ...open, status: "pending" }] });
ok(badStatus.some((error) => /status/.test(error)), "POSITIVE CONTROL: status pending is rejected");
ok(validateBacklog({ version: 1, updatedAt: null, candidates: [{ ...open, status: "skipped" }] }).length > 0, "skipped is not a status");
ok(validateBacklog({ version: 1, updatedAt: null, candidates: [{ ...open, scoreInputs: { impact: 1, confidence: 1, effort: 0 } }] }).some((error) => /effort/.test(error)), "effort of 0 is rejected");
ok(validateBacklog({ version: 1, updatedAt: null, candidates: [open] }).length === 0, "a complete open row passes");

const notFound = analyzePage({ url: "https://www.gowayfind.com/missing", status: 404, html: "", durationMs: 50, today: TODAY });
ok(notFound.length === 1 && notFound[0].ruleKey === "status-404", "HTTP 404 becomes one finding");
ok(analyzePage({ url: "https://www.gowayfind.com/missing", status: 500, html: "", durationMs: 50, today: TODAY })[0].ruleKey === "status-5xx", "HTTP 500 becomes one finding");

const diskWeights = JSON.parse(readFileSync(path.join(LOOP, "weights.json"), "utf8"));
const diskBacklog = JSON.parse(readFileSync(path.join(LOOP, "backlog.json"), "utf8"));
ok(validateWeights(diskWeights).length === 0, `weights.json: ${validateWeights(diskWeights).join("; ") || "ok"}`);
ok(validateBacklog(diskBacklog).length === 0, `backlog.json: ${validateBacklog(diskBacklog).join("; ") || "ok"}`);
const ledger = readFileSync(path.join(LOOP, "ledger.md"), "utf8");
ok(ledger.startsWith("# Improvement ledger") && /Append only/.test(ledger), "the ledger keeps its append-only header");

const scanSrc = readFileSync(path.join(ROOT, "scripts", "improvement-scan.mjs"), "utf8");
ok((scanSrc.match(/\bfetch\s*\(/g) || []).length === 1, "the scan has one fetch, inside the polite helper");
ok(!scanSrc.includes("process.env"), "the scan does not read the environment");
ok(!/maps\.googleapis\.com|api\.viator\.com|api\.anthropic\.com/.test(scanSrc), "the scan source does not name a paid API host");

if (!unit) {
  const diskScan = JSON.parse(readFileSync(path.join(LOOP, "scan-latest.json"), "utf8"));
  const scanErrors = validateScan(diskScan);
  ok(scanErrors.length === 0, `scan-latest.json: ${scanErrors.join("; ") || "ok"}`);
  ok(diskScan.findings.length > 0, "the committed scan found at least one problem");
}

if (fails.length) {
  console.error("test-improvement-loop: FAIL");
  for (const fail of fails) console.error(`  ${fail}`);
  process.exit(1);
}
console.log(`test-improvement-loop: OK (${pass} assertions${unit ? ", unit only" : ""})`);
