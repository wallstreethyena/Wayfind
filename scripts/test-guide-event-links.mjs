// Guide event links guard (SEO engine 2026-11-28): the Florida boat parade hub
// links to every real Wayfind boat parade page, read live from wf_events. Only
// scheduled or sold out Florida rows that are not over show; nothing is typed
// in by hand; a failed or unconfigured read shows nothing, never a guess.
import { readFileSync, existsSync } from "node:fs";
const SEASONAL_HUBS = new Set(["/new-years-in-florida"]);
import { GUIDE_EVENT_LINKS, guideEventLinkConfig, guideEventLinkRows, fetchGuideEventLinks } from "../lib/guideEventLinks.js";

let pass = 0; const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

const cfg = guideEventLinkConfig("florida-christmas-boat-parades-2026");
ok(cfg && cfg.heading && cfg.match.length >= 2, "boat parade hub has an event link config");
ok(guideEventLinkConfig("not-a-guide") === null, "other guides get no config");
ok(Object.values(GUIDE_EVENT_LINKS).every((c) => c.match.every((m) => /^(slug|event_name)\.ilike\.\*[a-z* -]+\*$/.test(m))), "match terms only touch slug or event_name with ilike");

const fl = { state: "FL" };
const rows = [
  { ...fl, slug: "b-parade-2026", event_name: "B Parade", city: "Tampa", start_date: "2026-12-19", end_date: null, event_status: "scheduled" },
  { ...fl, slug: "a-parade-2026", event_name: "A Parade", short_title: "A", city: "Naples", start_date: "2026-12-05", end_date: "2026-12-05", event_status: "sold_out" },
  { ...fl, slug: "a-parade-2026", event_name: "A Parade dup", city: "Naples", start_date: "2026-12-05", event_status: "scheduled" },
  { ...fl, slug: "over-2026", event_name: "Over", start_date: "2026-11-20", end_date: "2026-11-21", event_status: "scheduled" },
  { ...fl, slug: "gone-2026", event_name: "Canceled", start_date: "2026-12-12", event_status: "canceled" },
  { state: "CA", slug: "newport-2026", event_name: "Newport Beach", start_date: "2026-12-16", event_status: "scheduled" },
  { ...fl, slug: "Bad Slug!", event_name: "Bad", start_date: "2026-12-12", event_status: "scheduled" },
  { ...fl, slug: "noname-2026", event_name: "", start_date: "2026-12-12", event_status: "scheduled" },
  null,
];
const out = guideEventLinkRows(rows, { today: "2026-11-28" });
ok(out.length === 2, "keeps only upcoming, displayable, Florida, named, well formed, unique rows (got " + out.length + ")");
ok(out[0] && out[0].slug === "a-parade-2026" && out[1].slug === "b-parade-2026", "sorted by start date");
ok(out[0] && out[0].name === "A Parade", "anchor text is the full event name, not the short title");
ok(out[0] && out[0].soldOut === true && out[1].soldOut === false, "sold out is carried so the link can say so");
ok(out.every((l) => l.href === "/florida-events/" + l.slug), "links go to the Wayfind event page, never outside");
ok(out[0] && out[0].when === "Dec 5" && out[1].when === "Dec 19", "date label comes from the row");
ok(guideEventLinkRows("x").length === 0 && guideEventLinkRows([], {}).length === 0, "bad input is empty");
ok(guideEventLinkRows(rows, { today: "2026-11-28", max: 1 }).length === 1, "max is respected");

// Fetch: fails closed, and the query is scoped.
const env = { NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon" };
let seen = "";
const good = await fetchGuideEventLinks("florida-christmas-boat-parades-2026", { today: "2026-11-28", env, fetcher: async (u) => { seen = u; return { ok: true, json: async () => rows }; } });
ok(good.length === 2, "fetch maps rows through the same filter");
const q = decodeURIComponent(seen);
ok(q.includes("/rest/v1/wf_events?") && q.includes("event_status=in.(scheduled,sold_out)") && q.includes("end_date.gte.2026-11-28") && q.includes("slug.ilike.*boat*parade*"), "query asks for upcoming displayable boat parade rows");
ok((await fetchGuideEventLinks("florida-christmas-boat-parades-2026", { today: "2026-11-28", env, fetcher: async () => ({ ok: false }) })).length === 0, "HTTP failure shows nothing");
ok((await fetchGuideEventLinks("florida-christmas-boat-parades-2026", { today: "2026-11-28", env, fetcher: async () => { throw new Error("down"); } })).length === 0, "thrown read shows nothing");
ok((await fetchGuideEventLinks("other-guide", { today: "2026-11-28", env, fetcher: async () => ({ ok: true, json: async () => rows }) })).length === 0, "unconfigured guide never reads");
ok((await fetchGuideEventLinks("florida-christmas-boat-parades-2026", { today: "2026-11-28", env: { NEXT_PUBLIC_SUPABASE_URL: "", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon" }, fetcher: async () => ({ ok: true, json: async () => rows }) })).length === 0, "missing credentials show nothing");

// Christmas parades (SEO engine 2026-12-01): the small town Christmas guide
// links every street parade page; boat and Mardi Gras parades never leak in.
const pcfg = guideEventLinkConfig("florida-christmas-markets-and-towns-2026");
ok(pcfg && /Christmas parade/.test(pcfg.heading) && pcfg.match.length >= 4, "small town Christmas guide has a parade link config");
ok(pcfg && pcfg.exclude instanceof RegExp, "parade config carries an exclude rule");
const prow = [
  { ...fl, slug: "stuart-christmas-parade-2026", event_name: "Stuart Christmas Parade", city: "Stuart", start_date: "2026-12-04", event_status: "scheduled" },
  { ...fl, slug: "venice-holiday-boat-parade-2026", event_name: "Venice Holiday Boat Parade", city: "Venice", start_date: "2026-12-12", event_status: "scheduled" },
  { ...fl, slug: "clearwater-parade-2026", event_name: "Clearwater Holiday Lighted Boat Parade", city: "Clearwater", start_date: "2026-12-12", event_status: "scheduled" },
  { ...fl, slug: "pensacola-grand-mardi-gras-parade-2027", event_name: "Pensacola Grand Mardi Gras Parade", city: "Pensacola", start_date: "2027-02-06", event_status: "scheduled" },
  { ...fl, slug: "edison-festival-of-light-grand-parade-2027", event_name: "Edison Festival of Light Grand Parade", city: "Fort Myers", start_date: "2027-02-20", event_status: "scheduled" },
];
const pout = guideEventLinkRows(prow, { today: "2026-12-01", max: pcfg.max, exclude: pcfg.exclude });
ok(pout.length === 1 && pout[0].slug === "stuart-christmas-parade-2026", "only the street Christmas parade survives (got " + pout.map((l) => l.slug).join(",") + ")");
let pseen = "";
const pgood = await fetchGuideEventLinks("florida-christmas-markets-and-towns-2026", { today: "2026-12-01", env, fetcher: async (u) => { pseen = u; return { ok: true, json: async () => prow }; } });
ok(pgood.length === 1, "fetch applies the exclude rule");
ok(decodeURIComponent(pseen).includes("event_name.ilike.*christmas*parade*"), "parade query asks for Christmas parade rows");
ok(guideEventLinkRows(prow, { today: "2026-12-01" }).length === 5, "no exclude rule means no extra filtering");

// The guide page renders the section on Wayfind links, and skips past guides.
const page = readFileSync(new URL("../app/guides/[slug]/page.js", import.meta.url), "utf8");
ok(/eventLinkCfg = past \? null : guideEventLinkConfig\(params\.slug\)/.test(page), "past guides do not read or render event links");
ok(page.includes("data-wf-guide-event-links") && page.includes("href={ev.href}"), "page renders the event link section");
ok(page.includes('ev.soldOut ? " · Sold out" : ""'), "a sold out parade says so");

// SEO engine 2026-12-02: the Nutcracker guide lists its ballets the same way,
// hubs point to the statewide Christmas topic page, and the free lights guide
// only links to that page (a name match cannot prove a show is free).
const nut = guideEventLinkConfig("florida-nutcracker-and-holiday-shows-2026");
ok(nut && nut.match.some((m) => m.includes("nutcracker")) && nut.max > 0, "Nutcracker guide lists Nutcracker event pages");
let nutSeen = "";
await fetchGuideEventLinks("florida-nutcracker-and-holiday-shows-2026", { today: "2026-12-02", env, fetcher: async (u) => { nutSeen = u; return { ok: true, json: async () => [] }; } });
ok(decodeURIComponent(nutSeen).includes("slug.ilike.*nutcracker*") && !decodeURIComponent(nutSeen).includes("boat"), "Nutcracker query is scoped to Nutcracker rows only");
const freeLights = guideEventLinkConfig("free-christmas-lights-florida-2026");
ok(freeLights && freeLights.match.length === 0 && freeLights.seeAll, "free lights guide is topic link only, never a row list");
let freeRead = false;
ok((await fetchGuideEventLinks("free-christmas-lights-florida-2026", { today: "2026-12-02", env, fetcher: async () => { freeRead = true; return { ok: true, json: async () => rows }; } })).length === 0 && !freeRead, "topic only config never reads rows");
const topicSlugs = new Set(Object.keys((await import("../lib/christmasTopicPages.js")).CHRISTMAS_TOPIC_PAGES));
for (const [slug, c] of Object.entries(GUIDE_EVENT_LINKS)) {
  if (!c.seeAll) continue;
  // Allowed targets: a real Christmas topic page, or a listed seasonal hub
  // route that exists in the app (SEO engine 2026-12-02 added the New Year's hub).
  const mt = /^\/christmas-in-florida\/([a-z-]+)$/.exec(c.seeAll.href);
  const hubRoute = SEASONAL_HUBS.has(c.seeAll.href) && existsSync(new URL("../app" + c.seeAll.href + "/page.js", import.meta.url));
  ok((mt && topicSlugs.has(mt[1])) || hubRoute, slug + " see all link points to a real Christmas topic page or seasonal hub on Wayfind");
  ok(c.seeAll.label && c.seeAll.label.length <= 80, slug + " see all link has short, plain anchor text");
}
ok(guideEventLinkConfig("florida-christmas-boat-parades-2026").seeAll?.href === "/christmas-in-florida/parades", "boat parade hub links to every Florida Christmas parade");
ok(page.includes("eventLinks.length || eventLinkCfg?.seeAll") && page.includes("data-wf-guide-topic-link") && page.includes("eventLinks.length ? <div>"), "page renders the topic link, and an empty list never renders an empty grid");

// SEO engine 2026-12-02: the New Year's Eve guide lists every live Florida
// New Year's Eve page; Lunar New Year never leaks in; it links to the NYE hub.
const nye = guideEventLinkConfig("florida-new-years-eve-2026");
ok(nye && /New Year's Eve/.test(nye.heading) && nye.match.length >= 3 && nye.exclude instanceof RegExp, "New Year's Eve guide has an event link config with an exclude rule");
ok(nye && nye.seeAll?.href === "/new-years-in-florida", "New Year's Eve guide links to the New Year's hub");
// Owner report 2026-12-04: the list holds only events with their own page, so
// it must not call itself every event, and it must point at the full list.
ok(nye && !/^every\b/i.test(nye.heading) && /every/i.test(nye.seeAll.label), "New Year's Eve guide does not present the short list as all of Wayfind's coverage");
{
  const { GUIDES } = await import("../lib/guides.js");
  const { guideEditorialFacts, NOT_STATED } = await import("../lib/editorialStandard.js");
  const facts = guideEditorialFacts(GUIDES["florida-new-years-eve-2026"]);
  ok(facts.length === 4 && facts.every((f) => f.value && f.value !== NOT_STATED), "New Year's Eve guide states when, where, cost and who it is for");
  const { NYE_ADDITIONAL_2026 } = await import("../lib/newYearsEvePicks2026.js");
  const orlando = NYE_ADDITIONAL_2026.filter((e) => /^(orlando|kissimmee)$/i.test(e.city));
  ok(orlando.length >= 12 && orlando.every((e) => /^https:\/\//.test(e.officialUrl)), "Orlando and Kissimmee New Year's Eve listings each carry the host's own page (got " + orlando.length + ")");
}
const nrow = [
  { ...fl, slug: "nye-on-the-pier-st-petersburg-2026", event_name: "NYE on the Pier", city: "St. Petersburg", start_date: "2026-12-31", end_date: "2027-01-01", event_status: "scheduled" },
  { ...fl, slug: "key-west-red-shoe-drop-2026", event_name: "New Year's Eve Red Shoe Drop", city: "Key West", start_date: "2026-12-31", event_status: "scheduled" },
  { ...fl, slug: "celebrate-lunar-orlando-2027", event_name: "Celebrate Lunar 2027 (Orlando Lunar New Year Festival)", city: "Orlando", start_date: "2027-02-27", event_status: "scheduled" },
  { ...fl, slug: "nye-2025", event_name: "Last year's NYE", start_date: "2025-12-31", end_date: "2026-01-01", event_status: "scheduled" },
];
const nout = guideEventLinkRows(nrow, { today: "2026-12-02", max: nye.max, exclude: nye.exclude });
ok(nout.length === 2 && nout.every((l) => !/lunar/.test(l.slug)), "only this season's New Year's Eve pages survive (got " + nout.map((l) => l.slug).join(",") + ")");
let nseen = "";
await fetchGuideEventLinks("florida-new-years-eve-2026", { today: "2026-12-02", env, fetcher: async (u) => { nseen = u; return { ok: true, json: async () => nrow }; } });
const nq = decodeURIComponent(nseen.replace(/\+/g, " "));
ok(nq.includes("event_name.ilike.*new year*") && !nq.includes("parade"), "New Year's query is scoped to New Year's rows only");

// The hub description stays a real, short search snippet.
const guides = readFileSync(new URL("../lib/guidesChristmas2026.js", import.meta.url), "utf8");
const m = guides.match(/"florida-christmas-boat-parades-2026": \{[\s\S]*?description: "([^"]+)"/);
ok(m && m[1].length <= 155 && !/^Five /.test(m[1]), "boat parade hub description is under 155 characters and no longer says five");

if (fail.length) { console.error("test-guide-event-links: FAIL"); for (const f of fail) console.error("  - " + f); process.exit(1); }
console.log(`test-guide-event-links: OK - ${pass} assertions (parade, Nutcracker and New Year's Eve guides link every live Wayfind event page of their kind)`);
