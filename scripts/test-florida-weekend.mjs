#!/usr/bin/env node
// scripts/test-florida-weekend.mjs — locks /florida/this-weekend, the one
// permanent "This Weekend in Florida" page (owner, 2026-12-04). Executes the
// real modules with injected reads; a positive and a negative control per rule.
//
//   1. the model: only pictured, live picks; cancelled/postponed and past days
//      dropped; a sold out pick keeps its card but loses its buy button; one
//      event never shows twice; Orlando, Tampa, Miami lead; at most 5 per city;
//      cities with nothing are left out (no filler)
//   2. the free list: free admission only, round robin across cities, no
//      repeat of a pick, capped
//   3. copy: no dashes; the title carries the dates and stays short
//   4. structured data matches the page: ItemList = the picks shown, each to
//      its own /florida-events page; FAQPage = the visible FAQ
//   5. the loader: a failed weekend read THROWS (never cached as "nothing on");
//      one city's failure drops only that city; ticket taps carry the page's
//      own surface through the shared picker
//   6. wiring: permanent year-free URL, sitemap row, the Thursday cron is
//      scheduled and fail-closed, inbound links from the event hubs, and no
//      partner URL written into the page
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (p) => readFileSync(path.join(REPO, p), "utf8");
let pass = 0;
const fails = [];
const ok = (c, m) => { if (c) pass++; else fails.push(m); };
const DASH = /[–—]|\s-\s/;

const FW = await import(path.join(REPO, "lib/floridaWeekend.js"));
const { loadComponent } = await import(path.join(REPO, "scripts/lib/jsxLoad.mjs"));
const SRV = await loadComponent(path.join(REPO, "lib/floridaWeekendServer.js"), REPO);

// ── 1. the model ────────────────────────────────────────────────────────────
const range = { start: "2026-12-04", end: "2026-12-06" };
const photo = { src: "/events/x.jpg", alt: "X", credit: "Jane, CC BY 4.0" };
const pick = (slug, extra = {}) => ({ label: "Wayfind pick", name: `Event ${slug}`, day: "2026-12-05", detailsHref: `/florida-events/${slug}`, seriesKey: slug, photo, ticket: { href: `/api/commerce/go?provider=x&offer=1&surface=florida_weekend`, label: "Get tickets", partnerLabel: "Tickets" }, noSale: null, city: "Orlando", ...extra });
const cities = [
  { key: "sarasota", name: "Sarasota & Bradenton", picks: [pick("s1")] },
  { key: "miami", name: "Miami", picks: [pick("m1"), pick("dup")] },
  { key: "orlando", name: "Orlando", picks: [pick("o1"), pick("o2", { photo: null }), pick("o3", { noSale: "cancelled" }), pick("o4", { noSale: "sold_out" }), pick("o5", { day: "2026-12-03" }), pick("dup"), pick("o6"), pick("o7"), pick("o8"), pick("o9")] },
  { key: "tampa", name: "Tampa Bay", picks: [] },
  { key: "atlantis", name: "Nowhere", picks: [pick("x1")] },
];
const model = FW.floridaWeekendModel({ range, cities, free: [], today: "2026-12-04" });
ok(model.cities.map((c) => c.key).join() === "orlando,miami,sarasota", "city order or filler wrong: " + model.cities.map((c) => c.key).join());
const orl = model.cities[0].picks.map((p) => p.slug || p.detailsHref.split("/").pop());
ok(!orl.includes("o2") && !orl.includes("o3") && !orl.includes("o5"), "a photo-less, cancelled or past pick was shown: " + orl.join());
const endedRun = FW.floridaWeekendModel({ range, cities: [{ key: "orlando", name: "Orlando", picks: [pick("ended", { day: "2026-12-05", endDate: "2026-12-02" }), pick("live")] }], free: [], today: "2026-12-04" });
ok(!endedRun.cities[0].picks.some((p) => p.detailsHref.endsWith("/ended")), "a pick whose end date is before today stayed on the weekend list");
ok(endedRun.cities[0].picks.some((p) => p.detailsHref.endsWith("/live")), "POSITIVE CONTROL: a live pick stayed after the ended run was dropped");
const endedFree = FW.floridaWeekendModel({ range, cities: [], free: [{ name: "Old free", href: "/florida-events/old-free", day: "2026-12-05", endDate: "2026-12-02", city: "Tampa" }, { name: "Live free", href: "/florida-events/live-free", day: "2026-12-05", endDate: "2026-12-31", city: "Tampa" }], today: "2026-12-04" });
ok(!endedFree.free.some((f) => f.href.endsWith("/old-free")) && endedFree.free.some((f) => f.href.endsWith("/live-free")), "the free list kept an event whose end date is before today");
ok(orl.includes("o1") && orl.includes("o4"), "a live or sold out pick was dropped: " + orl.join());
ok(orl.length === FW.MAX_PICKS_PER_CITY, "Orlando not capped at " + FW.MAX_PICKS_PER_CITY + ": " + orl.length);
const soldOut = model.cities[0].picks.find((p) => p.detailsHref.endsWith("/o4"));
ok(soldOut && soldOut.ticket === null, "a sold out pick kept its buy button");
ok(model.cities[0].picks.find((p) => p.detailsHref.endsWith("/o1")).ticket, "a live pick lost its buy button");
ok(model.cities[0].picks.at(-1).detailsHref.endsWith("/o4") && !model.cities[0].picks[0].noSale, "a sold out pick leads its city: " + orl.join());
const soldFirst = FW.floridaWeekendModel({ range, cities: [{ key: "orlando", name: "Orlando", picks: [pick("so", { noSale: "sold_out" }), pick("ok1")] }], free: [], today: "2026-12-04" });
ok(soldFirst.cities[0].picks[0].detailsHref.endsWith("/ok1"), "the picker's sold out first pick still leads");
ok(!FW.floridaWeekendFaq(soldFirst)[0].a.includes("Event so in"), "the FAQ names a sold out event as a top pick");
const allHrefs = model.cities.flatMap((c) => c.picks.map((p) => p.detailsHref));
ok(new Set(allHrefs).size === allHrefs.length && allHrefs.filter((h) => h.endsWith("/dup")).length === 1, "an event showed twice");
ok(!model.cities.some((c) => c.key === "tampa" || c.key === "atlantis"), "an empty or unknown city rendered");
ok(FW.FLORIDA_WEEKEND_REGIONS.slice(0, 3).join() === "orlando,tampa,miami", "Orlando, Tampa and Miami no longer lead");
const { weekendRegionByKey } = await import(path.join(REPO, "lib/regionalWeekend.js"));
ok(FW.FLORIDA_WEEKEND_REGIONS.every((k) => weekendRegionByKey(k)), "a page city is not a weekend region");

// ── 2. the free list ────────────────────────────────────────────────────────
const sat = { state: "FL", event_status: "scheduled", source_tier: 1, verification_confidence: "high", card_hook: "x", start_time: "10:00", end_time: "23:30" };
const now = new Date();
const { windowRange } = await import(path.join(REPO, "lib/eventsList.js"));
const live = windowRange("this-weekend", now);
const row = (slug, county, city, free, extra = {}) => ({ ...sat, slug, event_id: slug, event_name: `Event ${slug}`, county, city, start_date: live.end, end_date: live.end, is_free: free, ...extra });
const rows = [
  row("orl-free-1", "Orange County", "Orlando", true, { editorial_score: 9 }),
  row("orl-free-2", "Orange County", "Orlando", true, { editorial_score: 8 }),
  row("orl-paid", "Orange County", "Orlando", false, { price_min: 20 }),
  row("tpa-free", "Hillsborough County", "Tampa", true),
  row("orl-free-soldout", "Orange County", "Orlando", true, { ticket_status: "sold_out" }),
];
const free = SRV.freeWeekendEvents(rows, now);
const freeSlugs = free.map((f) => f.href.split("/").pop());
ok(!freeSlugs.includes("orl-paid") && !freeSlugs.includes("orl-free-soldout"), "a paid or sold out event reached the free list: " + freeSlugs.join());
ok(freeSlugs.includes("orl-free-1") && freeSlugs.includes("tpa-free"), "a free event is missing: " + freeSlugs.join());
ok(freeSlugs.indexOf("tpa-free") < freeSlugs.indexOf("orl-free-2"), "free list is not round robin across cities: " + freeSlugs.join());
const freeModel = FW.floridaWeekendModel({ range: live, cities: [{ key: "orlando", name: "Orlando", picks: [pick("orl-free-1", { day: live.end, seriesKey: "orl-free-1", detailsHref: "/florida-events/orl-free-1" })] }], free, today: live.start });
ok(!freeModel.free.some((f) => f.href.endsWith("/orl-free-1")), "the free list repeated a pick");
const many = Array.from({ length: 30 }, (_, i) => ({ name: "F" + i, href: "/florida-events/f" + i, day: live.end, city: "X" }));
ok(FW.floridaWeekendModel({ range: live, cities: [], free: many }).free.length === FW.MAX_FREE_EVENTS, "free list not capped");

// ── 3. copy ─────────────────────────────────────────────────────────────────
ok(FW.weekendRangeLabel({ start: "2026-12-04", end: "2026-12-06" }) === "Dec 4 to 6", "range label wrong");
ok(FW.weekendRangeLabel({ start: "2026-11-27", end: "2026-11-29" }) === "Nov 27 to 29" && FW.weekendRangeLabel({ start: "2027-01-29", end: "2027-01-31" }) === "Jan 29 to 31", "range label wrong");
ok(FW.weekendRangeLabel({ start: "2026-10-30", end: "2026-11-01" }) === "Oct 30 to Nov 1", "cross month label wrong");
const title = FW.floridaWeekendTitle(model);
ok(title.includes("Dec 4 to 6") && title.length <= 60, "title missing dates or too long: " + title);
const desc = FW.floridaWeekendDescription(model);
const faq = FW.floridaWeekendFaq({ ...model, free: [{ name: "Free fest", city: "Tampa", href: "/florida-events/ff" }] });
ok(![title, desc, ...faq.flatMap((f) => [f.q, f.a])].some((t) => DASH.test(t)), "a dash in public copy");
ok(faq.some((f) => /Event o1 in Orlando/.test(f.a)) && faq.some((f) => /Free fest in Tampa/.test(f.a)), "FAQ is not written from this weekend's rows");
ok(FW.floridaWeekendFaq({ cities: [], free: [] }).every((f) => !/top picks|Free events/.test(f.a)), "an empty weekend FAQ invented picks");

// ── 4. structured data ──────────────────────────────────────────────────────
const ld = FW.floridaWeekendJsonLd(model, { siteUrl: "https://www.gowayfind.com", faq, modified: "2026-12-04T10:30:00.000Z" });
const list = ld.find((b) => b["@type"] === "ItemList");
ok(list && list.itemListElement.length === allHrefs.length && list.numberOfItems === allHrefs.length, "ItemList does not match the picks shown");
ok(list.itemListElement.every((it) => /^https:\/\/www\.gowayfind\.com\/florida-events\//.test(it.url)), "an ItemList item is not a Wayfind event page");
const faqLd = ld.find((b) => b["@type"] === "FAQPage");
ok(faqLd && faqLd.mainEntity.length === faq.length && faqLd.mainEntity.every((q, i) => q.name === faq[i].q && q.acceptedAnswer.text === faq[i].a), "FAQPage does not match the visible FAQ");
ok(ld.some((b) => b["@type"] === "BreadcrumbList") && ld.some((b) => b["@type"] === "WebPage" && b.dateModified), "breadcrumb or dateModified missing");

// ── 5. the loader ───────────────────────────────────────────────────────────
let threw = false;
try { await SRV.loadFloridaWeekend(now, { readEvents: async () => { throw new Error("read down"); }, picksFor: async () => [], stays: async () => [] }); } catch { threw = true; }
ok(threw, "a failed weekend read did not throw (would cache an empty weekend)");
const loaded = await SRV.loadFloridaWeekend(now, {
  readEvents: async () => [],
  picksFor: async (key) => { if (key === "tampa") throw new Error("photo lookup down"); return key === "orlando" || key === "tampa" ? [pick(`p-${key}`, { day: live.end })] : []; },
  stays: async (key) => key === "orlando" ? [{ id: "h1" }] : [],
});
ok(loaded.cities.map((c) => c.key).join() === "orlando" && loaded.cities[0].stays.length === 1 && loaded.builtAt, "one city's failure was not contained, or stays/builtAt missing");
// The page's own surface rides through the shared picker into the ticket link.
const ES = await loadComponent(path.join(REPO, "lib/newsletterServer.js"), REPO);
const DEALS = await import(path.join(REPO, "lib/eventTicketDeals.js"));
const dealId = Object.keys(DEALS.EVENT_TICKET_DEALS).find((id) => DEALS.eventTicketCta(id, { surface: "x" }));
if (dealId) {
  const dealRow = row(dealId, "Orange County", "Orlando", false, { event_id: dealId, slug: dealId, venue: "Some Venue", place_id: "ChIJfloridaweekendtest01" });
  const vault = "https://www.gowayfind.com/_next/image?url=" + encodeURIComponent("https://abc.supabase.co/storage/v1/object/public/place-photos/ChIJfloridawknd01/y.jpg") + "&w=640&q=75";
  const picks = await ES.regionEventPicks("orlando", now, {
    readEvents: async () => [dealRow], surface: FW.FLORIDA_WEEKEND_SURFACE,
    findPhoto: async () => ({ url: vault, license: "cc-by-4.0", attributionText: "Jane Doe", attributionUrl: "https://x" }), lookupVenue: async () => null,
  });
  ok(picks.length === 1 && /surface=florida_weekend/.test(picks[0].ticket?.href || "") && /^\/api\/[a-z-]+\/go\?/.test(picks[0].ticket.href), "the page's ticket link lost its surface or left our redirect: " + JSON.stringify(picks[0]?.ticket));
  ok(picks[0].costSummary && picks[0].city === "Orlando" && picks[0].slug === dealId, "the picker dropped the page fields");
  ok(picks[0].ticket.partnerLabel && !/Wayfind pick|↗/.test(picks[0].ticket.partnerLabel), "the buy button reads like a ranking or carries an arrow: " + picks[0].ticket.partnerLabel);
  const emailPicks = await ES.regionEventPicks("orlando", now, { readEvents: async () => [dealRow], findPhoto: async () => ({ url: vault, license: "cc-by-4.0", attributionText: "Jane Doe", attributionUrl: "https://x" }), lookupVenue: async () => null });
  ok(/surface=weekly_email/.test(emailPicks[0]?.ticket?.href || ""), "the email lost its own surface: " + emailPicks[0]?.ticket?.href);
} else {
  console.log("test-florida-weekend: note, no servable registry deal today; surface pass-through not exercised");
}

// ── 6. wiring ───────────────────────────────────────────────────────────────
ok(FW.FLORIDA_WEEKEND_PATH === "/florida/this-weekend" && !/\d{4}/.test(FW.FLORIDA_WEEKEND_PATH), "the page address is not permanent and year free");
const page = read("app/florida/this-weekend/page.js");
ok(/floridaWeekendData\(/.test(page) && /data-fw-pick=/.test(page) && /SoldOutStamp/.test(page) && /EventStayCards/.test(page), "the page does not render the model, the sold out stamp or the stays box");
ok(!/https?:\/\/(?!www\.gowayfind|gowayfind)[a-z0-9.-]*(undercovertourist|ticketmaster|stay22|booking|tiqets|klook|viator|getyourguide)/i.test(page), "a partner URL is written into the page");
ok(/application\/ld\+json/.test(page) && /floridaWeekendJsonLd\(/.test(page), "the page lost its structured data");
const sitemap = read("app/sitemap.js");
ok(/FLORIDA_WEEKEND_PATH/.test(sitemap) && /\.\.\.floridaWeekend\b/.test(sitemap.slice(sitemap.lastIndexOf("return ["))), "the page is not in the sitemap");
const vercel = JSON.parse(read("vercel.json"));
ok((vercel.crons || []).some((c) => c.path === "/api/cron/florida-weekend" && /^\d+ \d+ \* \* 4$/.test(c.schedule)), "the Thursday refresh is not scheduled on Thursdays");
const route = read("app/api/cron/florida-weekend/route.js");
ok(/CRON_SECRET/.test(route) && /revalidateTag\(FLORIDA_WEEKEND_CACHE_TAG\)/.test(route) && /buildIndexNowPayload\(\[FLORIDA_WEEKEND_PATH\]\)/.test(route), "the cron does not refresh the page or ping IndexNow");
// Fail-closed (no CRON_SECRET, no run) is executed for every cron route by
// scripts/check-cron-failclosed.mjs; a pulse on every path by check-cron-pulse-coverage.mjs.
ok(/href="\/florida\/this-weekend"/.test(read("app/florida-events/page.js")) && /href="\/florida\/this-weekend"/.test(read("app/events/page.js")) && /href="\/florida\/this-weekend"/.test(read("app/events/[city]/[slug]/page.js")), "an event hub lost its link to the page");

if (fails.length) {
  console.error(`test-florida-weekend: FAIL (${fails.length} of ${pass + fails.length})`);
  for (const f of fails) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`test-florida-weekend: OK, ${pass} assertions (model, free list, copy, structured data, loader, wiring)`);
