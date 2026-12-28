#!/usr/bin/env node
// scripts/test-event-page-standards.mjs: the two event page standards the owner
// set on 2026-12-04 ("make that the standard"), EXECUTED, not grepped:
//
//   1. FAQ on every event page (lib/eventFaq.js, app/components/EventFaq.js):
//      the questions people search, answered only from verified data; nothing
//      unknown is guessed; FAQPage markup is built from exactly the visible list.
//   2. Save to calendar on every event page (lib/eventCalendar.js,
//      app/components/SaveToCalendar.js, GET /api/events/calendar): Apple .ics,
//      Google and Outlook, from the event's verified date, time and place, a link
//      back to the Wayfind page, nothing when the date is unknown.
//
// And the TEMPLATE LOCK: both event page templates (/florida-events/[slug] and
// /events/[city]/[slug]) render <EventFaq> and <SaveToCalendar> exactly once,
// so a new event, or a rewrite of either page, cannot drop them. Each lock has a
// positive and a negative control so the probe is proven to see the thing it
// guards.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { buildEventFaq, cleanStoredFaq, eventFaqKind, faqJsonLd, noDash, EVENT_FAQ_MAX } from "../lib/eventFaq.js";
import { buildCalendarIcs, calendarPageUrl, googleCalendarLink, outlookCalendarLink, calendarDownloadPath } from "../lib/eventCalendar.js";
import { handleCalendarRequest, calendarUid, calendarFileName } from "../lib/eventCalendarRoute.js";
import { reminderFactsFor } from "../lib/eventReminderFacts.js";
import { loadComponent } from "./lib/jsxLoad.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.error("FAIL:", msg); } };

// ── 1. FAQ content rules ─────────────────────────────────────────────────────
{
  const facts = {
    name: "Venice Christmas Boat Parade", kind: "boat_parade", when: "Dec 5, 2026 · 6:00 PM–9:00 PM",
    where: "Intracoastal Waterway, Venice, FL", isFree: true, cost: "Free admission",
    parking: "Park in the Venice High School lot behind the school",
    audience: "all-ages", audienceLabel: "All ages",
    verdict: "A small town parade worth a Saturday night", skipIf: "you want a big city show",
    crowds: "Busy along the Venice Avenue bridge",
  };
  const faq = buildEventFaq(facts, []);
  const topics = faq.map((f) => f.topic);
  ok(topics[0] === "when" && /starts?|time/i.test(faq[0].q), "boat parade asks what time it starts first");
  ok(faq.every((f) => f.q.endsWith("?") && f.a.length > 5), "every item is a question with an answer");
  ok(faq.every((f) => !/[–—]/.test(f.a)), "no dashes in generated answers (owner rule)");
  ok(faq.find((f) => f.topic === "when").a.includes("6:00 PM to 9:00 PM"), "time range reads 'to'");
  ok(faq.find((f) => f.topic === "cost").q === "Is Venice Christmas Boat Parade free?", "free event gets 'is it free'");
  ok(!topics.includes("kids"), "the research default 'All ages' never answers 'good for kids'");
  ok(faq.find((f) => f.topic === "worth_it").a.includes("Skip it if you want a big city show"), "worth it gives facts and options, not an order");

  const unknown = buildEventFaq({ name: "Mystery Fest", cost: "See the organiser for admission details", parking: "", verdict: "" }, []);
  ok(unknown.length === 0, "unknown cost, empty parking and no verdict produce no questions (never guessed)");
  ok(buildEventFaq({ name: "" }, []).length === 0, "no name, no FAQ");
  // No "best" in a generated question (owner, 2026-12-24: ZooTampa and Busch
  // Gardens asked "What's the best night to go to ..."). The timing topic stays.
  for (const kind of ["lights", "market", "event", "show"]) {
    const timing = buildEventFaq({ name: "Christmas in the Wild", kind, insiderTip: "Go on a weeknight early in the run; the last ten days before Christmas are the busiest nights." }, []);
    const q = timing.find((x) => x.topic === "best_time");
    ok(q && !/\bbest\b/i.test(q.q || q.question || "") && /Christmas in the Wild/.test(q.q || q.question || ""), `${kind}: the timing question exists and says no "best" (got ${JSON.stringify(q)})`);
    ok(timing.every((x) => !/\bbest\b/i.test(x.q || x.question || "")), `${kind}: no generated FAQ question says "best"`);
  }

  const sold = buildEventFaq({ name: "Gala", verdict: "Worth it", soldOut: true }, []);
  ok(!sold.some((f) => f.topic === "worth_it"), "a sold out page never answers 'is it worth it'");
  const adults = buildEventFaq({ name: "Wine Walk", audience: "adults-only", audienceLabel: "Adults only (21+)" }, []);
  ok(adults[0] && adults[0].topic === "kids" && /^No\. It is adults only \(21\+\)\.$/.test(adults[0].a), "adults only answers 'good for kids' with No");

  const stored = cleanStoredFaq([
    { q: "Where's the best place to watch the parade?", a: "The city lists Centennial Park and the Venice Avenue bridge.", topic: "watch_spot", source_url: "https://www.venicegov.com/parade" },
    { q: "What time does the Venice Christmas Boat Parade start?", a: "It starts at 6 PM on Saturday, December 5, 2026.", topic: "when", source_url: "https://www.venicechristmasboatparade.net/" },
    { q: "no question mark", a: "dropped because the question is malformed", topic: "other" },
    { q: "Bad source ok?", a: "Kept, but its non https source is dropped.", topic: "nope", source_url: "http://example.com" },
    null,
  ]);
  ok(stored.length === 3 && stored[2].topic === "other" && stored[2].source === null, "malformed stored items are dropped or cleaned, never repaired into claims");
  const merged = buildEventFaq(facts, stored);
  ok(merged[0].stored && merged[0].topic === "watch_spot", "researched items come first");
  ok(merged.filter((f) => f.topic === "when").length === 1 && merged.find((f) => f.topic === "when").stored, "a researched item wins its topic over the generated one");
  ok(merged.length <= EVENT_FAQ_MAX, "never more than EVENT_FAQ_MAX items");

  const ld = faqJsonLd(merged, "https://www.gowayfind.com/florida-events/venice-christmas-boat-parade-2026");
  ok(ld && ld["@type"] === "FAQPage" && ld.mainEntity.length === merged.length
    && ld.mainEntity.every((m, i) => m.name === merged[i].q && m.acceptedAnswer.text === merged[i].a), "FAQPage markup is exactly the visible list");
  ok(faqJsonLd(merged.slice(0, 1)) === null, "one question gets no FAQPage markup");
  ok(noDash("$10–$20 · Great — go early") === "$10 to $20 · Great, go early", "noDash turns ranges into 'to' and other dashes into commas");
  ok(eventFaqKind({ event_name: "Venice Christmas Boat Parade" }) === "boat_parade" && eventFaqKind({ event_name: "Light Up Ocala" }) === "lights"
    && eventFaqKind({ event_name: "Kris Kringle Village" }) === "market" && eventFaqKind({ name: "Taylor Swift", category: "Music" }) === "event", "event kind wording");
  // 2026-12-16: the "when" question never promises a time the answer lacks.
  const when = (f) => buildEventFaq({ name: "Town Parade", kind: "parade", ...f }, [])[0];
  ok(when({ when: "Jan 30, 2027" }).q === "When is Town Parade?", "a date alone is never the answer to 'what time does it start'");
  ok(when({ when: "Jan 30, 2027 \u00b7 2:00 PM" }).q === "What time does Town Parade start?", "a known start time asks the start time");
  const noted = when({ when: "Jan 30, 2027", scheduleNote: "Parade steps off at 10 AM" });
  ok(noted.q === "What time does Town Parade start?" && noted.a === "Town Parade is scheduled for Jan 30, 2027. Parade steps off at 10 AM.", "the page's schedule note answers the hours when the row has no start time");
  ok(!when({ when: "Jan 30, 2027 \u00b7 2:00 PM", scheduleNote: "Gates 10 AM" }).a.includes("10 AM"), "a start time on the row is never mixed with the note");
  ok(when({ when: "Jan 30, 2027", scheduleNote: "Start time not printed." }).q === "When is Town Parade?" && !when({ when: "Jan 30, 2027", scheduleNote: "Start time not printed." }).a.includes("printed"), "a note with no clock time adds nothing");
  ok(when({ multiDay: true, when: "Feb 1 to Feb 3, 2027" }).q === "When is Town Parade?" && when({ multiDay: true, when: "Feb 1 to Feb 3, 2027 \u00b7 6:00 PM" }).q.startsWith("What dates and hours"), "several dates promise hours only when hours are known");
  const own = buildEventFaq({ name: "Town Parade", kind: "parade", when: "Jan 30, 2027", reviewed: [
    { q: "What time does the parade start?", a: "The parade starts at 2 p.m.", topic: "when", source_url: "https://example.org/parade" },
    { q: "No source or topic?", a: "x", topic: "route" }] }, cleanStoredFaq([
    { q: "When does it start, roughly?", a: "Some time in the afternoon.", topic: "when", source_url: "https://example.org/old" },
    { q: "Where should you park for it?", a: "Use the city garage downtown.", topic: "parking", source_url: "https://example.org/park" }]));
  ok(own.length === 2 && own[0].a === "The parade starts at 2 p.m." && own[0].source === "https://example.org/parade" && own[1].topic === "parking", "an answer reviewed for this edition leads, wins its topic and is held to the same cleaning rules");
  const words = buildEventFaq({ name: "Big Fest", crowds: "extreme", duration: "Full day" }, []);
  ok(words.find((f) => f.topic === "crowds").a === "Expect very large crowds." && words.find((f) => f.topic === "duration").a === "Plan for a full day.", "one word facts read as sentences");
}

// ── 2. FAQ component renders the list and the matching markup ─────────────
{
  const React = createRequire(import.meta.url)("react");
  const { renderToStaticMarkup } = createRequire(import.meta.url)("react-dom/server");
  const mod = await loadComponent(path.join(ROOT, "app/components/EventFaq.js"), ROOT);
  const EventFaq = mod.default;
  const items = buildEventFaq({ name: "Snowfest", when: "Dec 5, 2026 · 9:00 AM", isFree: true, cost: "Free admission", parking: "Street parking downtown" }, []);
  const html = renderToStaticMarkup(React.createElement(EventFaq, { items, name: "Snowfest", pageUrl: "https://www.gowayfind.com/florida-events/st-pete-snowfest-2026" }));
  ok(/id="event-faq"/.test(html) && /data-event-section="FAQ"/.test(html), "FAQ section has its anchor for the section nav");
  ok((html.match(/<details/g) || []).length === items.length && (html.match(/<summary>/g) || []).length === items.length, "one collapsible item per question");
  ok(/<details open=""/.test(html), "first item starts open");
  const ldText = (html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) || [])[1];
  const ld = ldText ? JSON.parse(ldText) : null;
  ok(ld && ld.mainEntity.length === items.length && items.every((it) => html.includes(it.q.replace(/'/g, "&#x27;"))), "markup and visible questions match");
  ok(renderToStaticMarkup(React.createElement(EventFaq, { items: [], name: "x" })) === "", "no items, no section");
}

// ── 3. Calendar links and file ───────────────────────────────────────────────
{
  const row = { slug: "venice-christmas-boat-parade-2026", event_name: "Venice Christmas Boat Parade", start_date: "2026-12-05", start_time: "18:00:00", end_time: "21:00:00", venue: "Intracoastal Waterway", city: "Venice", state: "FL" };
  const facts = reminderFactsFor(row, { today: "2026-12-01" });
  const pageUrl = calendarPageUrl("/florida-events/venice-christmas-boat-parade-2026", "https://www.gowayfind.com");
  ok(pageUrl === "https://www.gowayfind.com/florida-events/venice-christmas-boat-parade-2026?utm_source=calendar&utm_medium=save_to_calendar", "page link is the Wayfind event page");
  ok(calendarPageUrl("https://evil.example/x", "https://www.gowayfind.com") === null && calendarPageUrl("/guides/x", "https://www.gowayfind.com") === null, "only an event page path can be linked");
  const g = new URL(googleCalendarLink({ facts, night: "2026-12-05", pageUrl }));
  ok(g.hostname === "calendar.google.com" && g.searchParams.get("dates") === "20261205T230000Z/20261206T020000Z" && g.searchParams.get("ctz") === "America/New_York", "Google: 6 PM Eastern is 23:00 UTC, ends 9 PM");
  ok(g.searchParams.get("details").includes(pageUrl), "Google details link back to the page");
  const o = new URL(outlookCalendarLink({ facts, night: "2026-12-05", pageUrl }));
  ok(o.hostname === "outlook.live.com" && o.searchParams.get("startdt") === "2026-12-05T23:00:00Z" && o.searchParams.get("enddt") === "2026-12-06T02:00:00Z" && o.searchParams.get("allday") === "false", "Outlook: same instants");
  const uid = calendarUid("florida-events/venice-christmas-boat-parade-2026", "2026-12-05");
  const ics = buildCalendarIcs({ facts, night: "2026-12-05", uid, pageUrl, nowMs: Date.UTC(2026, 11, 1) });
  ok(/DTSTART;TZID=America\/New_York:20261205T180000\r\n/.test(ics) && /DTEND;TZID=America\/New_York:20261205T210000\r\n/.test(ics), "ics carries the venue wall clock");
  ok(/SUMMARY:Venice Christmas Boat Parade\r\n/.test(ics) && /URL:https:\/\/www\.gowayfind\.com\/florida-events\//.test(ics) && !/VALARM/.test(ics), "ics names the event, links the page, adds no alert of its own");
  let threw = false; try { buildCalendarIcs({ facts: { ...facts, start_date: null }, night: "2026-12-05", uid, nowMs: 0 }); } catch { threw = true; }
  ok(threw, "an undated event cannot become a calendar file");
  const allDay = reminderFactsFor({ ...row, start_time: null, end_time: null }, { today: "2026-12-01" });
  ok(new URL(googleCalendarLink({ facts: allDay, night: "2026-12-05" })).searchParams.get("dates") === "20261205/20261206", "no clock: an all day entry, never a guessed time");
  ok(calendarDownloadPath({ slug: "a-b", night: "2026-12-05" }) === "/api/events/calendar?slug=a-b&night=2026-12-05" && calendarDownloadPath({ night: "2026-12-05" }) === null, "download path");
  ok(calendarFileName("Kris Kringle Village!") === "Kris-Kringle-Village.ics", "safe file name");
}

// ── 4. The route, executed ───────────────────────────────────────────────────
{
  const SITE = "https://www.gowayfind.com";
  const NOW = Date.UTC(2026, 11, 1, 15);
  const row = { slug: "venice-christmas-boat-parade-2026", event_name: "Venice Christmas Boat Parade", start_date: "2026-12-05", start_time: "18:00:00", venue: "Intracoastal Waterway", city: "Venice", state: "FL" };
  const call = (qs, deps = {}) => handleCalendarRequest(new Request(SITE + "/api/events/calendar?" + qs), { nowMs: NOW, siteUrl: SITE, lookup: async (s) => (s === row.slug ? row : null), ...deps });
  let res = await call("slug=" + row.slug);
  let body = await res.text();
  ok(res.status === 200 && /text\/calendar/.test(res.headers.get("content-type")) && /attachment; filename="Venice-Christmas-Boat-Parade\.ics"/.test(res.headers.get("content-disposition")) && /BEGIN:VEVENT/.test(body), "curated event: 200 .ics");
  ok((await call("slug=nope")).status === 404, "unknown slug: 404");
  ok((await call("slug=Bad Slug")).status === 400, "bad slug: 400");
  ok((await call("")).status === 400, "nothing named: 400");
  ok((await call("slug=" + row.slug + "&night=2026-12-09")).status === 400, "a night the event does not run: 400");
  ok((await call("slug=" + row.slug, { lookup: async () => ({ ...row, event_status: "cancelled" }) })).status === 410, "cancelled: 410, no file");
  ok((await call("slug=" + row.slug, { lookup: async () => ({ ...row, start_date: "2026-11-01" }) })).status === 400, "past: 400");
  ok((await call("slug=" + row.slug, { lookup: async () => { throw new Error("down"); } })).status === 503, "outage: 503, never a 404");
  const provider = { id: "tm_abc123", name: "Jazz Night", date: "2026-12-10", time: "20:00:00", venue: "Straz Center", city: "Tampa", status: "" };
  res = await call("page=" + encodeURIComponent("/events/tampa/jazz-night--tm_abc123"), { providerLookup: async (id) => (id === "tm_abc123" ? provider : null) });
  body = await res.text();
  ok(res.status === 200 && /SUMMARY:Jazz Night/.test(body) && /URL:https:\/\/www\.gowayfind\.com\/events\/tampa\/jazz-night--tm_abc123\?/.test(body), "provider event: 200 .ics linking its own page");
  ok((await call("page=" + encodeURIComponent("/guides/x--tm_1"))).status === 400, "only an /events page path is accepted");
}

// ── 5. Template lock: both event page templates carry both standards ───────
const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1").replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, "");
function templateProblems(src) {
  const code = strip(src);
  const out = [];
  if ((code.match(/<EventFaq[\s/>]/g) || []).length !== 1) out.push("<EventFaq> must render exactly once");
  if ((code.match(/<SaveToCalendar[\s/>]/g) || []).length !== 1) out.push("<SaveToCalendar> must render exactly once");
  if (!/import\s+EventFaq\s+from\s+["'][./]+components\/EventFaq\.js["']/.test(code)) out.push("EventFaq must come from app/components/EventFaq.js");
  if (!/import\s+SaveToCalendar\s+from\s+["'][./]+components\/SaveToCalendar\.js["']/.test(code)) out.push("SaveToCalendar must come from app/components/SaveToCalendar.js");
  if (!/buildEventFaq\(/.test(code)) out.push("the FAQ must be built by lib/eventFaq.js buildEventFaq()");
  if (/"@type"\s*:\s*"FAQPage"/.test(code)) out.push("FAQPage markup must come only from EventFaq (faqJsonLd), never a second builder");
  return out;
}
const TEMPLATES = ["app/florida-events/[slug]/page.js", "app/events/[city]/[slug]/page.js"];
for (const rel of TEMPLATES) {
  const src = readFileSync(path.join(ROOT, rel), "utf8");
  const problems = templateProblems(src);
  ok(problems.length === 0, `${rel}: ${problems.join("; ")}`);
  // Negative controls: the probe must see a removal.
  const noFaq = src.replace(/<EventFaq[\s\S]*?\/>/, "");
  ok(noFaq !== src && templateProblems(noFaq).some((p) => p.includes("EventFaq")), `${rel}: the lock sees a removed <EventFaq>`);
  const noCal = src.replace(/<SaveToCalendar[\s\S]*?\/>/, "");
  ok(noCal !== src && templateProblems(noCal).some((p) => p.includes("SaveToCalendar")), `${rel}: the lock sees a removed <SaveToCalendar>`);
  const commented = src.replace(/<EventFaq[\s\S]*?\/>/, (m) => "{/* " + m + " */}");
  ok(templateProblems(commented).some((p) => p.includes("EventFaq")), `${rel}: a commented-out <EventFaq> does not count`);
}
{
  const mw = readFileSync(path.join(ROOT, "middleware.js"), "utf8");
  ok(/NAV_302_ROUTES\s*=\s*new Set\(\[[^\]]*"\/api\/events\/calendar"/.test(mw), "the .ics route is a rate-limited navigation (NAV_302_ROUTES)");
  const claude = readFileSync(path.join(ROOT, "CLAUDE.md"), "utf8");
  ok(/Event page standards/.test(claude) && /test-event-page-standards\.mjs/.test(claude), "CLAUDE.md states the standard and names this lock");
}

if (fails) { console.error(`test-event-page-standards: ${fails} failed, ${passes} passed`); process.exit(1); }
console.log(`test-event-page-standards: OK (${passes} checks: FAQ rules, FAQ render, calendar links and file, route, ${TEMPLATES.length} templates locked with negative controls)`);
