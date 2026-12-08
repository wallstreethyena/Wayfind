#!/usr/bin/env node
// Matching, the $20 cap, cache-only reads, and the default-off flag.
import { readFileSync } from "node:fs";
import { settleBuzz, recheckBuzz, grokBuzzEnabled, grokBuzzOpenAiEnabled, openaiTrendsCap, citationUrl, combineBuzzAgreement, buzzPrompt, buzzCandidates, BUZZ_MIN_ITEMS } from "../lib/grokBuzz.js";
import { readBuzzForPage, readBuzzComparison } from "../lib/grokBuzzRead.js";
import { GET as runScheduledBuzz } from "../app/api/cron/grok-buzz/route.js";
import { eventRowToBuzz, placeRowToBuzz, runBuzzRound, BUZZ_KEEP_CAP } from "../lib/grokBuzzServer.js";
import { catalogRowsForCity } from "../lib/grokResearch.js";
import { siteTodayStr } from "../lib/siteTime.js";
import { scoreBuzzWithOpenAi, trendPrompt } from "../lib/grokBuzzOpenAi.js";
import { grokSpendCapCents, grokSearchBody, paidGrokXSearch, GROK_SEARCH_MAX_TOOL_CALLS, GROK_SEARCH_MAX_POSTS, GROK_SEARCH_RETRY_MS, keepWithinPostCap } from "../lib/paidGrok.js";
import { OPENAI_SKU } from "../lib/paidOpenAi.js";

let failed = 0, passed = 0;
const ok = (cond, msg) => { if (cond) passed++; else { failed++; console.error("test-grok-buzz: FAIL — " + msg); } };

// Synthetic status IDs with known creation dates, in the same format as X.
function statusAt(instant) {
  const id = (BigInt(Date.parse(instant)) - 1288834974657n) << 22n;
  return "https://x.com/i/status/" + id;
}
const post = statusAt("2026-11-28T12:00:00Z");
function searchReply(report, sourceMetadata = { citations: [post] }) {
  return { ok: true, data: { ...sourceMetadata, output_text: JSON.stringify(report) } };
}
function dbTextMatch(text, filter) {
  if (!filter) return true;
  if (filter.startsWith("ilike.*")) return String(text).toLowerCase().includes(filter.slice(7, -1).toLowerCase());
  if (!filter.startsWith("imatch.")) throw Error("Unexpected text filter");
  return new RegExp(filter.slice(7), "i").test(String(text || ""));
}
const addr = "100 Beach St, Clearwater, FL 33755";
const maps = "https://www.google.com/maps/search/?api=1&query=Clearwater%20Beach";
const place = (id, town, extra = {}) => ({
  placeId: id, name: extra.name || "Clearwater Beach", locality: town, postal_city: town,
  photo: "/brand/beach.jpg", address: addr, mapsUrl: maps, href: "/p/" + id, ...extra,
});
const ids = ["ChIJbeach000000000000001", "ChIJbeach000000000000002", "ChIJbeach000000000000003"];
const places = ids.map((id, i) => place(id, "Clearwater", { name: "Beach " + (i + 1) }));

const theatre = {
  place_id: "ChIJ98cKiInEwogRfyDonUPi2bc", name: "Tampa Theatre", locality: "Tampa",
  signals: { photos: ["/place-photos/theatre.jpg"] }, status: "OPERATIONAL", excluded: false,
};
const theatreCard = placeRowToBuzz(theatre);
ok(theatreCard?.address === "711 N Franklin St, Tampa, FL 33602" && theatreCard.mapsUrl.endsWith(theatre.place_id),
  "an inventory venue with a verified official street address gets its own address and map");
ok(!placeRowToBuzz({ ...theatre, place_id: ids[0] }) && !placeRowToBuzz({ ...theatre, locality: "Orlando" }),
  "a duplicate name in another place or town cannot borrow the catalog address");
ok(!placeRowToBuzz({ ...theatre, place_id: "ChIJy66Xe53FwogRcpjZQHX4cCI", signals: { ...theatre.signals, official_address: "Tampa, FL" } }),
  "a map-only or incomplete street address cannot make a card");
ok(!placeRowToBuzz({ ...theatre, place_id: "ChIJ5UOOwKux5YgRAmO1YNbhTc0", name: "Jacksonville Zoo and Botanical Gardens", locality: "Jacksonville" }),
  "an old Google Places cache entry cannot supply a new public address");
ok(!placeRowToBuzz({ ...theatre, signals: {} }), "a verified address still requires the venue's own stored photo");
let seededCalls = 0, seededRequest = "";
const observedReasons = [];
placeRowToBuzz({ ...theatre, signals: {} }, (reason) => observedReasons.push(reason));
placeRowToBuzz({ ...theatre, excluded: true }, (reason) => observedReasons.push(reason));
const seededRound = await runBuzzRound({
  env: { WAYFIND_GROK_BUZZ_ENABLED: "1", WAYFIND_GROK_ENABLED: "1" },
  today: () => "2026-11-30", now: () => Date.parse("1970-01-01T15:10:00Z"),
  loadSeedRows: async (town) => town === "Tampa" ? [
    theatre, theatre, { ...theatre, name: "Hidden fixture", excluded: true },
    { ...theatre, name: "Unready fixture", signals: {} },
  ] : [],
  search: async (request) => {
    seededCalls++; seededRequest = JSON.stringify(request);
    return searchReply({ matches: [], alerts: [], unseen: [] });
  },
  loadPlaces: async () => [], loadEvents: async () => [],
  loadPending: async () => ({ titles: [], room: 0 }),
});
ok(seededCalls === 1 && seededRequest.includes("Tampa Theatre") && seededRequest.includes("Public Wayfind search hints")
  && !/Hidden fixture|Unready fixture|711 N Franklin|ChIJ98cKiInEwogRfyDonUPi2bc|theatre\.jpg/.test(seededRequest)
  && seededRound.pulseNote.endsWith("seed_status=ready public_seeds=1") && !seededRound.visible,
  "one existing X search receives only public seed labels; true citations still determine eligibility");
{
  const cronConfig = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  const buzzSchedule = cronConfig.crons.find(({ path }) => path === "/api/cron/grok-buzz")?.schedule || "";
  const [runMinute, scheduledHours] = buzzSchedule.split(" ");
  const scheduledTowns = [];
  const seedOffsets = [];
  let rotationSearches = 0;
  const clockRound = (now) => runBuzzRound({
    env: { WAYFIND_GROK_BUZZ_ENABLED: "1", WAYFIND_GROK_ENABLED: "1" },
    today: () => "2026-12-07", now: () => now,
    loadSeedRows: async (town, offset) => { scheduledTowns.push(town); seedOffsets.push(offset); return []; },
    search: async () => { rotationSearches++; return searchReply({ matches: [], alerts: [], unseen: [] }); },
    loadPlaces: async () => [], loadEvents: async () => [],
    loadPending: async () => ({ titles: [], room: 0 }),
  });
  const rotationStartUtc = Date.parse("2026-12-07T00:00:00Z");
  for (let day = 0; day < 8; day++) {
    for (const hour of (scheduledHours || "").split(",")) {
      await clockRound(rotationStartUtc + day * 86_400_000 + (Number(hour) * 60 + Number(runMinute)) * 60_000);
    }
  }
  ok(scheduledTowns.length === 24 && new Set(scheduledTowns.slice(0, 12)).size === 12
    && scheduledTowns.slice(0, 12).sort().join("|") ===
      "Fort Lauderdale|Fort Myers|Jacksonville|Key West|Miami|Orlando|Palm Beach|Pensacola|Sarasota|St. Augustine|St. Petersburg|Tampa"
    && scheduledTowns.slice(0, 12).join("|") === scheduledTowns.slice(12).join("|")
    && seedOffsets.every((offset, i) => i >= 12 || seedOffsets[i + 12] === (offset + 28) % 84)
    && rotationSearches === 24,
    "two actual four-day cron rotations cover all 12 towns and shift the bounded inventory window without extra searches");
  await clockRound(rotationStartUtc + (23 * 60 + 10) * 60_000);
  await clockRound(rotationStartUtc + 86_400_000 + 5 * 60_000);
  ok(scheduledTowns.at(-1) === scheduledTowns.at(-2) && seedOffsets.at(-1) === seedOffsets.at(-2),
    "a delayed 23:10 invocation after midnight uses the same town and inventory window");
}
ok(observedReasons.join(",") === "missing_photo,hidden_place",
  "private reject labels distinguish unready and excluded place rows");
const theatreReport = (name, town) => ({ matches: [{ placeId: theatre.place_id, name, town, kind: "place", posts: [post] }] });
ok(settleBuzz(theatreReport("Tampa Theatre", "Tampa"), { places: [theatreCard] }).items.length === 1 &&
  !settleBuzz(theatreReport("Another Theatre", "Tampa"), { places: [theatreCard] }).items.length &&
  !settleBuzz(theatreReport("Tampa Theatre", "Orlando"), { places: [theatreCard] }).items.length,
  "a conflicting cited venue name or town cannot pass on the strength of a known ID");
const datedEvent = {
  place_id: ids[0], slug: "pier-lights", event_name: "Pier Lights", city: "Clearwater", state: "FL", address: addr,
  hero_image: "/events/pier-lights.jpg", event_status: "scheduled", start_date: "2026-11-24", end_date: "2026-11-30",
  source_tier: 1, verification_confidence: "high", card_hook: "Lights on the pier.",
};
const finalEvening = siteTodayStr(new Date("2026-12-01T04:59:59Z"));
const nextDay = siteTodayStr(new Date("2026-12-01T05:00:00Z"));
const lights = eventRowToBuzz(datedEvent, finalEvening);
ok(lights?.eventLastDay === finalEvening && !eventRowToBuzz(datedEvent, nextDay),
  "a multi-day event lasts through its final Florida evening, including after UTC midnight");
ok(eventRowToBuzz({ ...datedEvent, end_date: null }, datedEvent.start_date) &&
  !eventRowToBuzz({ ...datedEvent, end_date: null }, finalEvening) && !eventRowToBuzz({ ...datedEvent, start_date: null, end_date: null }, finalEvening),
  "a missing end date uses the start day and an entirely undated event stays out");
ok(!eventRowToBuzz({ ...datedEvent, event_status: "completed" }, datedEvent.start_date) &&
  !eventRowToBuzz({ ...datedEvent, source_tier: 5 }, datedEvent.start_date),
  "an ineligible status or unverified date cannot surface an event");
const eventReport = { matches: [{ placeId: ids[0], name: "Pier Lights", town: "Clearwater", kind: "event", posts: [post] }] };
const eventWorld = { places, events: [lights] };
const eventItems = settleBuzz(eventReport, eventWorld).items;
ok(eventItems.length === 1 && eventItems[0].href === "/florida-events/pier-lights" && eventItems[0].eventLastDay === finalEvening,
  "the exact event carries its closing date into the public cache");
ok(!settleBuzz(eventReport, { ...eventWorld, events: [{ ...lights, name: "Another Show" }] }).items.length,
  "an ended event cannot be replaced by the venue or a different show at the same venue");
ok(recheckBuzz(eventItems, finalEvening).items.length === 1 && !recheckBuzz(eventItems, nextDay).items.length &&
  !recheckBuzz(eventItems.map((i) => ({ ...i, eventLastDay: undefined })), finalEvening).items.length,
  "the public cache drops expired and legacy undated events");
ok(catalogRowsForCity(eventItems, "Clearwater", finalEvening).length === 1 && !catalogRowsForCity(eventItems, "Clearwater", nextDay).length,
  "the trip catalog also drops the event the next Florida day");
for (const placeId of [ids[0], ""]) {
  let requestedEvents = false;
  const round = await runBuzzRound({
    env: { WAYFIND_GROK_BUZZ_ENABLED: "1", WAYFIND_GROK_ENABLED: "1" }, today: () => finalEvening,
    sb: { url: "https://cache.test", key: "fixture" }, loadPlaces: async () => [], loadPending: async () => ({ titles: [], room: 0 }),
    search: async () => searchReply({ matches: [{ ...eventReport.matches[0], placeId }] }),
    fetch: async (url) => {
      const { pathname, searchParams } = new URL(url);
      if (!pathname.endsWith("/wf_events")) throw Error("Unexpected cache path");
      const fields = searchParams.get("select").split(",");
      requestedEvents = fields.includes("start_date") && fields.includes("end_date") &&
        searchParams.get("or").includes("end_date.gte." + finalEvening);
      const rows = [{ ...datedEvent, end_date: "2026-11-29", slug: "old-pier-lights" }, { ...datedEvent, event_name: "Other Show", slug: "other" }, datedEvent];
      const filtered = rows.filter((event) => event.end_date >= finalEvening && dbTextMatch(event.event_name, searchParams.get("event_name")) && dbTextMatch(event.city, searchParams.get("city")));
      return Response.json(filtered.map((event) => Object.fromEntries(fields.map((field) => [field, event[field]]))));
    },
  });
  ok(requestedEvents && round.comparison?.agreed === 1 && !round.visible,
    "event lookup with " + (placeId ? "a venue ID" : "a cited name") + " uses its schedule and selects one exact active event without crossing the rail minimum");
}

ok(!grokBuzzEnabled({}) && !grokBuzzEnabled({ WAYFIND_GROK_BUZZ_ENABLED: "true" }) && grokBuzzEnabled({ WAYFIND_GROK_BUZZ_ENABLED: "1" }), "the buzz flag is exact 1");
ok(!grokBuzzOpenAiEnabled({}) && !grokBuzzOpenAiEnabled({ WAYFIND_GROK_BUZZ_OPENAI: "true" }) && grokBuzzOpenAiEnabled({ WAYFIND_GROK_BUZZ_OPENAI: "1" }), "the OpenAI buzz flag is exact 1 and off by default");
ok(openaiTrendsCap({}) === 300 && openaiTrendsCap({ OPENAI_TRENDS_MONTHLY_CAP: "20" }) === 20 && openaiTrendsCap({ OPENAI_TRENDS_MONTHLY_CAP: "0" }) === 300 && openaiTrendsCap({ OPENAI_TRENDS_MONTHLY_CAP: "nope" }) === 300, "the OpenAI trend cap defaults to 300 and ignores a bad override");
ok(grokSpendCapCents({}) === 2000 && grokSpendCapCents({ XAI_MONTHLY_SPEND_CAP_USD: "10" }) === 1000 && grokSpendCapCents({ XAI_MONTHLY_SPEND_CAP_USD: "25" }) === null, "the dollar cap defaults to $20 and refuses more than $20");
ok(citationUrl(post) === post && citationUrl("https://evil.example/x") === "", "only real X status links count");

const report = {
  matches: [
    { placeId: ids[0], town: "Clearwater", kind: "place", note: "Busy weekend", posts: [post] },
    { placeId: ids[1], town: "Tampa", kind: "place", note: "Wrong city", posts: [post] },
    { placeId: ids[2], town: "Clearwater", kind: "place", note: "Crowded", posts: [post] },
    { placeId: "ChIJnot-a-wayfind-place", town: "Miami", kind: "place", note: "Invented", posts: [post] },
    { placeId: ids[0], town: "Clearwater", kind: "place", note: "again", posts: [post] },
  ],
  unseen: [{ name: "New Pier Cafe", town: "St Petersburg", note: "Lines down the block", posts: [post, "https://evil.example/a"] }],
  alerts: [{ placeId: ids[0], town: "Clearwater", issue: "closed", note: "Posts say the gate is shut", posts: [post] }],
};
const thin = settleBuzz(report, { places, events: [], recommendedIds: [ids[0]], pendingTitles: [], pendingRoom: 3 });
ok(thin.items.length === 2 && thin.items.every((item) => item.town === "Clearwater") && !thin.visible, "a wrong town and an unknown id never become cards, and two matches stay hidden");
ok(!thin.items.some((item) => item.placeId === "ChIJnot-a-wayfind-place"), "an unknown place id is not a card");
const fullPlaces = [...places, place("ChIJbeach000000000000004", "Clearwater", { name: "Beach 4" })];
const full = settleBuzz({
  ...report,
  matches: [...report.matches, { placeId: "ChIJbeach000000000000004", town: "Clearwater", kind: "place", note: "Sunset", posts: [post] }],
}, { places: fullPlaces, events: [], recommendedIds: [ids[0]], pendingTitles: [], pendingRoom: 3 });
ok(full.visible && full.items.length === 3 && full.items[0].placeId === ids[0], "three exact Clearwater matches can show, in source order");
ok(full.proposals.length === 2 && full.proposals.every((p) => p.status === "pending" && p.to === "owner"), "a new place and a closure are pending proposals");
ok(full.proposals.some((p) => p.body.includes(post)) && full.proposals.some((p) => p.title.startsWith("New on X")), "proposals keep the real post link and do not add the place");
ok(!full.proposals.some((p) => /paid|sponsor/i.test(p.body)), "proposals do not sell rank");
const noPhoto = settleBuzz({
  matches: fullPlaces.map((row) => ({ placeId: row.placeId, town: "Clearwater", kind: "place", note: "x", posts: [post] })),
}, { places: fullPlaces.map((row, i) => i < 2 ? { ...row, photo: "" } : row), events: [], recommendedIds: [], pendingRoom: 0 });
ok(!noPhoto.items.some((item) => !item.photo) && noPhoto.items.length === 2 && !noPhoto.visible, "a match without a photo is left off, and the rail hides under the minimum");
ok(BUZZ_MIN_ITEMS === 3, "the minimum is 3");
const cached = recheckBuzz([{ ...full.items[0], photo: "/api/photo?ref=spend" }, full.items[1], full.items[2]], finalEvening);
ok(!cached.visible && cached.items.length === 2, "a cached item with a live photo fetch is not shown");

// Three recent posts can age out while xAI is unavailable. Revalidate the
// source dates on every cached read, including for trip-planner candidates.
const firstCachedDay = statusAt("2026-11-24T00:00:00Z");
const beforeCachedWeek = statusAt("2026-11-23T23:59:59.999Z");
const lastCachedDay = statusAt("2026-11-30T23:59:59.999Z");
const afterCachedWeek = statusAt("2026-12-01T00:00:00Z");
const mixedSources = full.items.slice(0, 3).map((item) => ({
  ...item, citations: [beforeCachedWeek, firstCachedDay, afterCachedWeek, lastCachedDay],
}));
const freshCache = recheckBuzz(mixedSources, finalEvening);
ok(freshCache.visible && freshCache.items.every((item) => item.citations.join() === [firstCachedDay, lastCachedDay].join()),
  "the cache preserves only citations inside the same seven dates as the search");
const agedOut = mixedSources.map((item, i) => ({ ...item, citations: [i === 0 ? beforeCachedWeek : firstCachedDay] }));
ok(!recheckBuzz(agedOut, finalEvening).visible && recheckBuzz(agedOut, finalEvening).items.length === 2,
  "an expired third card puts the public rail below its publication threshold");
ok(!recheckBuzz(mixedSources, "2026-12-08").items.length && !catalogRowsForCity(mixedSources, "Clearwater", "2026-12-08").length,
  "an old cache cannot stay public or appear in a trip through an extended search outage");
const tripRows = catalogRowsForCity(mixedSources, "Clearwater", finalEvening);
ok(tripRows.length === 3 && tripRows.every((row) => row.postUrl === firstCachedDay),
  "the trip catalog links the surviving recent source when earlier citations have expired");

const currentPost = statusAt(siteTodayStr() + "T12:00:00Z");
const currentItems = full.items.map((item) => ({ ...item, citations: [currentPost] }));
let cacheReads = 0;
const off = await readBuzzForPage({ env: {}, loadCache: async () => { cacheReads++; return { items: full.items }; } });
ok(!off.visible && off.reason === "disabled" && cacheReads === 0, "flag off does not read the cache");
const on = await readBuzzForPage({ env: { WAYFIND_GROK_BUZZ_ENABLED: "1" }, loadCache: async () => ({ items: currentItems }) });
ok(on.visible && on.items.length === 3, "flag on serves the cached items and does not call xAI");

let searched = 0;
const skipped = await runBuzzRound({
  env: { WAYFIND_GROK_BUZZ_ENABLED: "0", WAYFIND_GROK_ENABLED: "1" },
  search: async () => { searched++; return searchReply({}); },
});
ok(skipped.skipped === "disabled" && searched === 0, "the cron does not call Grok while the flag is off");

const saved = [];
const proposals = [];
const ran = await runBuzzRound({
  env: { WAYFIND_GROK_BUZZ_ENABLED: "1", WAYFIND_GROK_ENABLED: "1" },
  today: () => "2026-11-29",
  search: async (body) => {
    searched++;
    ok(body.model === "grok-4.3" && body.max_tool_calls === GROK_SEARCH_MAX_TOOL_CALLS && body.tools.length === 1 && body.tools[0].type === "x_search" && body.tools[0].enable_image_understanding === false, "the cron asks for one small X search and no image understanding");
    ok(!JSON.stringify(body).includes("web_search"), "the cron does not enable web search");
    return searchReply({
      matches: fullPlaces.slice(0, 3).map((row) => ({ placeId: row.placeId, town: "Clearwater", kind: "place", note: "Busy", posts: [post] })),
      unseen: [{ name: "New Pier Cafe", town: "St Petersburg", note: "Lines", posts: [post] }],
      alerts: [],
    });
  },
  loadPlaces: async () => fullPlaces.slice(0, 3),
  loadEvents: async () => [],
  loadRecommendedIds: async () => [],
  loadPending: async () => ({ titles: [], room: 3 }),
  saveCache: async (items) => { saved.push(items); },
  saveProposal: async (p) => { proposals.push(p); return { ok: true }; },
});
ok(ran.ok && ran.visible && saved.length === 1 && saved[0].items.length === 3 && saved[0].comparison.mode === "grok_only" && proposals.length === 1 && proposals[0].status === "pending", "a good round caches three matches and files one pending proposal");
const overCapRound = await runBuzzRound({
  env: { WAYFIND_GROK_BUZZ_ENABLED: "1", WAYFIND_GROK_ENABLED: "1" },
  today: () => "2026-11-29",
  search: async () => searchReply({
    matches: fullPlaces.slice(0, 3).map((row) => ({ placeId: row.placeId, town: "Clearwater", kind: "place", note: "Busy", posts: [post] })),
    unseen: [],
    alerts: [],
  }, { citations: [post], usage: { server_side_tool_usage_details: { x_posts_fetched: 35 } } }),
  loadPlaces: async () => fullPlaces.slice(0, 3),
  loadEvents: async () => [],
  loadRecommendedIds: async () => [],
  loadPending: async () => ({ titles: [], room: 0 }),
  saveCache: async (payload) => { saved.push(payload); },
  saveProposal: async () => ({ ok: true }),
});
ok(overCapRound.ok && overCapRound.visible && overCapRound.selected === 3 && /over_cap=35 kept=3/.test(overCapRound.pulseNote) && !/too_many_posts/.test(overCapRound.pulseNote), "35 fetched posts are kept and the round still publishes");
ok(saved[0].items.every((item) => !("scores" in item) && !("openai" in item)) && saved[0].scores[ids[0]].grok.relevant === true && saved[0].scores[ids[0]].openai === null, "Grok-only cache stores Grok's relevance and does not put scores on the public items");

// The model's selected links must come from this search and its date window.
const expired = statusAt("2024-11-30T12:00:00Z");
const future = statusAt("2026-12-02T12:00:00Z");
const unlisted = statusAt("2026-11-28T13:00:00Z");
const firstDay = statusAt("2026-11-24T00:00:00Z");
const lastDay = statusAt("2026-11-30T23:59:59.999Z");
async function groundedRound(sourceMetadata, selected) {
  const modelReport = {
    matches: places.map(({ placeId }) => ({ placeId, town: "Clearwater", posts: selected })),
    unseen: [{ name: "New Pier Cafe", town: "Clearwater", posts: selected }],
    alerts: [],
  };
  const cache = [], proposals = [];
  let tool;
  const result = await runBuzzRound({
    env: { WAYFIND_GROK_BUZZ_ENABLED: "1", WAYFIND_GROK_ENABLED: "1" },
    today: () => "2026-11-30",
    search: async (body) => {
      [tool] = body.tools;
      return searchReply(modelReport, sourceMetadata);
    },
    loadPlaces: async () => places,
    loadEvents: async () => [],
    loadPending: async () => ({ titles: [], room: 3 }),
    saveCache: async (payload) => cache.push(payload),
    saveProposal: async (proposal) => { proposals.push(proposal); return { ok: true }; },
  });
  return { result, items: cache[0]?.items || [], proposals, tool };
}
const unsupported = await groundedRound({ citations: [expired, future] }, [expired, future, unlisted]);
ok(!unsupported.result.visible && !unsupported.items.length && !unsupported.proposals.length,
  "old, future and model-only links cannot support a public card or proposal");
ok(unsupported.result.pulseNote === "fetched=unknown candidates=3 current_sources=0 cited_matches=0 eligible=0 selected=0 visible=false",
  "an unsupported result distinguishes missing provider usage from three unsupported candidates");
const justOutside = [statusAt("2026-11-23T23:59:59.999Z"), statusAt("2026-12-01T00:00:00Z")];
const outside = await groundedRound({ citations: justOutside }, justOutside);
ok(outside.tool.from_date === "2026-11-24" && outside.tool.to_date === "2026-12-01", "the public search includes the run day at the UTC month boundary");
ok(!outside.result.visible && !outside.items.length, "the UTC start boundary and exclusive end apply to fetched evidence");
const withoutSources = await groundedRound({}, [post]);
ok(!withoutSources.result.visible && !withoutSources.items.length, "a current model link without source metadata stays off the rail");
const zeroFetched = await groundedRound({ citations: [post], usage: { server_side_tool_usage_details: { x_posts_fetched: 0 } } }, [post]);
ok(!zeroFetched.result.visible && !zeroFetched.items.length, "a round reporting zero fetched posts cannot publish");
ok(zeroFetched.result.pulseNote === "fetched=0 candidates=3 current_sources=0 cited_matches=0 eligible=0 selected=0 visible=false",
  "a provider-confirmed zero stays distinct from unreported usage");
const annotatedUrl = firstDay.replace("/i/status/", "/i/web/status/") + "?s=20";
const supported = await groundedRound({
  citations: [lastDay],
  usage: { server_side_tool_usage_details: { x_posts_fetched: 31 } },
  output: [{ type: "message", role: "assistant", content: [
    { type: "output_text", annotations: [{ type: "url_citation", url: annotatedUrl }] },
  ] }],
}, [firstDay.replace("x.com/i/", "twitter.com/florida/"), unlisted, lastDay, lastDay]);
ok(supported.result.visible && supported.items.length === 3
  && supported.items.every((row) => JSON.stringify(row.citations) === JSON.stringify([firstDay, lastDay])),
  "both inclusive calendar boundaries survive and canonical provider post IDs deduplicate across X URL forms");
const agree = combineBuzzAgreement(full.items, { mode: "scored", scores: [
  { placeId: full.items[0].placeId, relevant: true, score: 20 },
  { placeId: full.items[1].placeId, relevant: true, score: 99 },
  { placeId: full.items[2].placeId, relevant: true, score: 40 },
  { placeId: "ChIJnot-a-wayfind-place", relevant: true, score: 100 },
]});
ok(agree.visible && agree.items.map((item) => item.placeId).join() === full.items.map((item) => item.placeId).join(), "when both agree, the rail shows Grok's order");
ok(!agree.items.some((item) => item.placeId === "ChIJnot-a-wayfind-place") && !agree.scores["ChIJnot-a-wayfind-place"], "OpenAI cannot add a place that is not already a Grok match");
const disagree = combineBuzzAgreement(full.items, { mode: "scored", scores: [
  { placeId: full.items[0].placeId, relevant: true, score: 80 },
  { placeId: full.items[1].placeId, relevant: false, score: 95 },
  { placeId: full.items[2].placeId, relevant: true, score: 70 },
]});
ok(!disagree.items.some((item) => item.placeId === full.items[1].placeId) && disagree.comparison.agreed === 2 && disagree.comparison.disagreed === 1, "a place the models disagree on is hidden");
ok(disagree.scores[full.items[1].placeId].grok.relevant === true && disagree.scores[full.items[1].placeId].openai.relevant === false, "the cache keeps both models' scores for a disagreement");
const bare = { ...full.items[0], placeId: "ChIJno-citations", citations: [] };
ok(combineBuzzAgreement([bare], { mode: "scored", scores: [{ placeId: bare.placeId, relevant: true, score: 100 }] }).items.length === 0, "OpenAI cannot add a place that has no X citation");
ok(combineBuzzAgreement([bare], { mode: "off" }).items.length === 0, "a citation-less row is not a card when OpenAI is off");
const cappedRail = combineBuzzAgreement(full.items, { mode: "capped" });
const offRail = combineBuzzAgreement(full.items, { mode: "off" });
ok(cappedRail.visible && cappedRail.items.length === 3 && cappedRail.comparison.mode === "grok_only" && cappedRail.comparison.reason === "capped", "a capped OpenAI leaves the Grok rail alone");
ok(offRail.visible && offRail.items.length === 3 && offRail.comparison.mode === "grok_only" && offRail.comparison.reason === "off", "OpenAI off keeps today's Grok rail");

ok(supported.result.pulseNote === "fetched=31 candidates=3 current_sources=2 cited_matches=3 eligible=3 selected=3 visible=true over_cap=31 kept=16",
  "31 fetched posts still publish grounded results, with fetched and cited counts kept distinct");
const judged = [];
const mixedSaved = [];
const mixed = await runBuzzRound({
  env: { WAYFIND_GROK_BUZZ_ENABLED: "1", WAYFIND_GROK_ENABLED: "1", WAYFIND_GROK_BUZZ_OPENAI: "1" },
  today: () => "2026-11-29",
  search: async () => searchReply({
    matches: fullPlaces.slice(0, 3).map((row) => ({ placeId: row.placeId, town: "Clearwater", kind: "place", note: "Busy", text: "The line is down the block", posts: [post] })),
    unseen: [],
    alerts: [],
  }),
  loadPlaces: async () => fullPlaces.slice(0, 3),
  loadEvents: async () => [],
  loadRecommendedIds: async () => [],
  loadPending: async () => ({ titles: [], room: 0 }),
  scoreOpenAi: async ({ items, candidates }) => {
    judged.push({ items, candidates });
    return { mode: "scored", scores: [
      { placeId: items[0].placeId, relevant: true, score: 80 },
      { placeId: items[1].placeId, relevant: false, score: 90 },
      { placeId: items[2].placeId, relevant: true, score: 70 },
      { placeId: "ChIJnot-a-wayfind-place", relevant: true, score: 99 },
    ] };
  },
  saveCache: async (payload) => { mixedSaved.push(payload); },
  saveProposal: async () => ({ ok: true }),
});
ok(judged.length === 1 && judged[0].candidates.length === 3 && judged[0].candidates.every((row) => row.posts[0] === post && row.text === "The line is down the block") && !judged[0].candidates.some((row) => row.placeId === "ChIJnot-a-wayfind-place"), "OpenAI is shown the cached post text and only Wayfind matches");
ok(!mixed.visible && mixedSaved.length === 1 && mixedSaved[0].items.length === 2 && !mixedSaved[0].items.some((item) => item.placeId === ids[1] || item.placeId === "ChIJnot-a-wayfind-place"), "a scored round publishes only the places both models accept");
ok(mixedSaved[0].comparison.mode === "both" && mixedSaved[0].comparison.agreed === 2 && mixedSaved[0].comparison.disagreed === 1, "the saved comparison counts agreements and disagreements");

ok(mixed.pulseNote === "fetched=unknown candidates=3 current_sources=1 cited_matches=3 eligible=3 selected=2 visible=false" &&
  !Object.hasOwn(mixedSaved[0], "pulseNote"), "a below-threshold scoring round records each stage outside the public cache");
const cappedSaved = [];
const cappedRound = await runBuzzRound({
  env: { WAYFIND_GROK_BUZZ_ENABLED: "1", WAYFIND_GROK_ENABLED: "1", WAYFIND_GROK_BUZZ_OPENAI: "1" },
  today: () => "2026-11-29",
  search: async () => searchReply({
    matches: fullPlaces.slice(0, 3).map((row) => ({ placeId: row.placeId, town: "Clearwater", kind: "place", note: "Busy", posts: [post] })),
    unseen: [], alerts: [],
  }),
  loadPlaces: async () => fullPlaces.slice(0, 3),
  loadEvents: async () => [],
  loadRecommendedIds: async () => [],
  loadPending: async () => ({ titles: [], room: 0 }),
  scoreOpenAi: async () => ({ mode: "capped", reason: "capped", scores: [] }),
  saveCache: async (payload) => { cappedSaved.push(payload); },
  saveProposal: async () => ({ ok: true }),
});
ok(cappedRound.visible && cappedSaved.length === 1 && cappedSaved[0].items.length === 3 && cappedSaved[0].comparison.mode === "grok_only", "when OpenAI is capped the cron keeps the Grok rail");

const failedSaved = [];
const failedRound = await runBuzzRound({
  env: { WAYFIND_GROK_BUZZ_ENABLED: "1", WAYFIND_GROK_ENABLED: "1", WAYFIND_GROK_BUZZ_OPENAI: "1" },
  today: () => "2026-11-29",
  search: async () => searchReply({
    matches: fullPlaces.slice(0, 3).map((row) => ({ placeId: row.placeId, town: "Clearwater", kind: "place", note: "Busy", posts: [post] })),
    unseen: [], alerts: [],
  }),
  loadPlaces: async () => fullPlaces.slice(0, 3),
  loadEvents: async () => [],
  loadPending: async () => ({ titles: [], room: 0 }),
  scoreOpenAi: async () => { throw new Error("down"); },
  saveCache: async (payload) => { failedSaved.push(payload); },
  saveProposal: async () => ({ ok: true }),
});
ok(failedRound.ok && !failedRound.visible && failedSaved.length === 0, "a failed OpenAI call does not publish while scoring is switched on");

let openaiCalls = 0;
const openaiOff = await scoreBuzzWithOpenAi({
  candidates: [{ placeId: ids[0], posts: [post] }],
  env: {},
  request: async () => { openaiCalls++; return new Response("{}", { status: 200 }); },
});
ok(openaiOff.mode === "off" && openaiCalls === 0, "OpenAI off does not call the model");
const accountBlocked = await scoreBuzzWithOpenAi({
  candidates: [{ placeId: ids[0], name: "Beach 1", town: "Clearwater", posts: [post] }],
  env: { WAYFIND_GROK_BUZZ_OPENAI: "1", OPENAI_MONTHLY_REQUEST_CAP: "10" },
  key: "sk-test-buzz-openai",
  readUsed: async (sku) => { ok(sku === OPENAI_SKU, "the account cap reads the shared OpenAI ledger"); return 10; },
  breaker: async () => null,
  request: async () => { openaiCalls++; return new Response("{}", { status: 200 }); },
});
ok(accountBlocked.mode === "capped" && accountBlocked.reason === "account_cap" && openaiCalls === 0, "a used-up OpenAI account cap does not call the model");
const missingAccount = await scoreBuzzWithOpenAi({
  candidates: [{ placeId: ids[0], posts: [post] }],
  env: { WAYFIND_GROK_BUZZ_OPENAI: "1", OPENAI_MONTHLY_REQUEST_CAP: "nope" },
  key: "sk-test-buzz-openai",
  readUsed: async () => 0,
  breaker: async () => null,
  request: async () => { openaiCalls++; return new Response("{}", { status: 200 }); },
});
ok(missingAccount.mode === "capped" && openaiCalls === 0, "a missing OpenAI account cap does not call the model");
const laneBlocked = await scoreBuzzWithOpenAi({
  candidates: [{ placeId: ids[0], name: "Beach 1", town: "Clearwater", posts: [post] }],
  env: { WAYFIND_GROK_BUZZ_OPENAI: "1", OPENAI_MONTHLY_REQUEST_CAP: "400", OPENAI_TRENDS_MONTHLY_CAP: "12" },
  key: "sk-test-buzz-openai",
  readUsed: async () => 0,
  breaker: async () => null,
  request: async (req, lane) => {
    ok(lane.sku === "openai_trends" && lane.cap === 12, "the buzz lane is openai_trends with its own cap");
    ok(!/x_search|api\.x\.ai/.test(JSON.stringify(req.body)), "the OpenAI request is not an X search");
    ok(/Ranking is not for sale/.test(req.body.messages[0].content), "the scorer is told ranking is not for sale");
    return new Response(JSON.stringify({ error: "openai_request_blocked", reason: "monthly_request_cap_reached_or_ledger_unavailable" }), { status: 503, headers: { "content-type": "application/json" } });
  },
});
ok(laneBlocked.mode === "capped" && laneBlocked.reason === "capped", "a full openai_trends ledger stops the call and stays Grok-only");
const parsed = await scoreBuzzWithOpenAi({
  candidates: [{ placeId: ids[0], name: "Beach 1", town: "Clearwater", posts: [post] }],
  env: { WAYFIND_GROK_BUZZ_OPENAI: "1", OPENAI_MONTHLY_REQUEST_CAP: "400" },
  key: "sk-test-buzz-openai",
  readUsed: async () => 0,
  breaker: async () => null,
  request: async () => new Response(JSON.stringify({
    choices: [{ message: { content: JSON.stringify({ scores: [
      { placeId: ids[0], relevant: true, score: 80 },
      { placeId: "ChIJnot-a-wayfind-place", relevant: true, score: 99 },
    ] }) } }],
  }), { status: 200, headers: { "content-type": "application/json" } }),
});
ok(parsed.mode === "scored" && parsed.scores[0].relevant === true && parsed.scores[0].score === 80 && parsed.scores.some((row) => row.placeId === "ChIJnot-a-wayfind-place"), "an OpenAI chat body becomes scores, including an extra id the combiner drops");
ok(/Ranking is not for sale/.test(trendPrompt([]).system) && !/x_search/.test(trendPrompt([]).system), "the trend prompt refuses a paid rank and does not search X");

const dirty = currentItems.map((item) => ({ ...item, openai: { relevant: true }, scores: { secret: 1 } }));
const shown = await readBuzzForPage({
  env: { WAYFIND_GROK_BUZZ_ENABLED: "1" },
  loadCache: async () => ({ items: dirty, scores: { secret: 1 }, comparison: { agreed: 3, disagreed: 0, mode: "both", reason: "scored" } }),
});
ok(shown.visible && !("comparison" in shown) && shown.items.every((item) => !("openai" in item) && !("scores" in item)), "the public reader returns cards only, not model scores");
const cmp = await readBuzzComparison({ loadCache: async () => ({ comparison: { agreed: 2, disagreed: 1, mode: "both", reason: "scored" } }) });
ok(cmp && cmp.agreed === 2 && cmp.disagreed === 1 && cmp.mode === "both", "the owner comparison is the cached counts");
ok(await readBuzzComparison({ loadCache: async () => { throw new Error("down"); } }) === null, "a cache miss does not invent a comparison");

const page = readFileSync(new URL("../app/buzzing/page.js", import.meta.url), "utf8");
const api = readFileSync(new URL("../app/api/buzzing/route.js", import.meta.url), "utf8");
const reader = readFileSync(new URL("../lib/grokBuzzRead.js", import.meta.url), "utf8");
ok(!/paidGrok|api\.x\.ai|paidOpenAi|api\.openai\.com/.test(page + api + reader), "the page and its reader never call xAI or OpenAI");
ok(/wf_grok_buzz/.test(reader), "the reader loads the buzz cache");
const scorer = readFileSync(new URL("../lib/grokBuzzOpenAi.js", import.meta.url), "utf8");
const server = readFileSync(new URL("../lib/grokBuzzServer.js", import.meta.url), "utf8");
const boardRoute = readFileSync(new URL("../app/api/command-center/ai-board/route.js", import.meta.url), "utf8");
const boardUi = readFileSync(new URL("../app/command-center/AiBoard.js", import.meta.url), "utf8");
ok(!/api\.openai\.com|api\.x\.ai|x_search/.test(scorer) && /paidOpenAiRequest/.test(scorer) && /openai_trends/.test(scorer), "OpenAI scoring spends only through the paid client");
ok(/scoreBuzzWithOpenAi/.test(server) && !/api\.openai\.com/.test(server), "the cron scores through the OpenAI helper and not the raw API");
const getBody = boardRoute.split("export async function GET(")[1] || "";
ok(getBody.indexOf("requireOwner(") >= 0 && getBody.indexOf("requireOwner(") < getBody.indexOf("readBuzzComparison("), "the owner gate runs before the buzz comparison is read");
ok(/buzzCompare/.test(boardUi) && /agreed/.test(boardUi) && /disagreed/.test(boardUi) && !/buzzCompare|openai_trends/.test(page), "agreement counts stay on the owner board");

const searchKey = "xai-" + "c".repeat(24);
for (const k of ["WAYFIND_GROK_ENABLED", "WAYFIND_GATE", "XAI_API_KEY", "XAI_MONTHLY_REQUEST_CAP", "XAI_MONTHLY_SPEND_CAP_USD", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]) delete process.env[k];
process.env.WAYFIND_GROK_ENABLED = "1";
process.env.WAYFIND_GATE = "open";
process.env.XAI_API_KEY = searchKey;
process.env.XAI_MONTHLY_REQUEST_CAP = "200";
process.env.SUPABASE_URL = "https://ledger.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "svc";
const calls = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url) => {
  calls.push(String(url));
  if (String(url).includes("wf_spend_take_n")) return new Response("false", { status: 200, headers: { "content-type": "application/json" } });
  if (String(url).includes("wf_spend_refund")) return new Response("true", { status: 200, headers: { "content-type": "application/json" } });
  if (String(url).includes("wf_spend_take")) return new Response("true", { status: 200, headers: { "content-type": "application/json" } });
  throw new Error("xAI must not be called when the dollar cap is spent");
};
const blocked = await paidGrokXSearch({ apiKey: searchKey, body: grokSearchBody({ system: "s", user: "u", fromDate: "2026-11-22" }, "2026-11-29") });
const blockedBody = await blocked.json();
ok(blocked.status === 503 && blockedBody.reason === "monthly_spend_cap_reached_or_ledger_unavailable" && !calls.some((u) => u.includes("api.x.ai")), "X search stops when the $20 ledger is full");
ok(calls.filter((u) => u.includes("wf_spend_take_n")).length === 1, "a ledger block is not retried");

// Name + town resolution when placeId is omitted (real X posts do not carry Google place ids).
const p = buzzPrompt("2026-11-30", "2026-11-23");
ok(p.user.includes('"name":""') && /exact venue or event name/i.test(p.system), "buzzPrompt asks Grok for the venue name alongside town");
ok(GROK_SEARCH_MAX_POSTS === 30 && p.system.includes("retrieval limit to " + GROK_SEARCH_MAX_POSTS + " posts"), "the request asks for the same 30 posts the run will keep");
ok(GROK_SEARCH_RETRY_MS >= 2_000 && GROK_SEARCH_RETRY_MS <= 5_000, "a provider 5xx or timeout waits a few seconds before its one retry");
const capUrls = Array.from({ length: 35 }, (_, i) => "https://x.com/florida/status/" + (1000 + i));
const cappedPosts = keepWithinPostCap({
  matches: [{ placeId: "a", posts: capUrls.slice(0, 20) }, { placeId: "b", posts: capUrls.slice(20) }],
  unseen: [{ name: "Later", posts: ["https://x.com/florida/status/9999"] }],
  alerts: [],
});
ok(cappedPosts.kept === 30 && cappedPosts.report.matches[0].posts.length === 20 && cappedPosts.report.matches[1].posts.length === 10 && cappedPosts.report.unseen[0].posts.length === 0 && cappedPosts.report.matches[0].posts[0] === capUrls[0], "an over cap report keeps the first 30 posts in Grok order and does not drop the batch");
const byName = settleBuzz({
  matches: [
    { placeId: "", name: "Beach 1", town: "Clearwater", kind: "place", note: "Packed sunset", text: "Lines at Beach 1", posts: [post] },
    { placeId: "", name: "Beach 2", town: "Clearwater", kind: "place", note: "Busy pier", posts: [post] },
    { placeId: "", name: "Beach 3", town: "Clearwater", kind: "place", note: "Live band", posts: [post] },
    { placeId: "ChIJnot-a-wayfind-place", name: "Beach 4", town: "Clearwater", kind: "place", note: "Bogus id", posts: [post] },
  ],
  unseen: [{ name: "Beach 1", town: "Clearwater", note: "Duplicate", posts: [post] }],
  alerts: [{ placeId: "", name: "Beach 1", town: "Clearwater", issue: "packed", note: "Full lot", posts: [post] }],
}, { places: fullPlaces, events: [], recommendedIds: [ids[0]], pendingTitles: [], pendingRoom: 3 });
ok(byName.visible && byName.items.length === 3 && byName.items.map((x) => x.placeId).join() === ids.join(), "empty placeId matches unambiguous exact name + town rows in Wayfind");
ok(!byName.items.some((x) => x.placeId === "ChIJbeach000000000000004"), "a wrong non-empty placeId never falls back to name matching");
ok(byName.proposals.length === 1 && byName.proposals[0].title === "Check Beach 1: packed", "name-matched alerts file pending proposals and already-matched places are not duplicated as unseen");
const namedCands = buzzCandidates(byName.items, { matches: [{ placeId: "", name: "Beach 1", town: "Clearwater", text: "Lines at Beach 1" }] });
ok(namedCands[0].text === "Lines at Beach 1", "buzzCandidates carries quoted text for name-matched rows");
const ambiguous = settleBuzz({
  matches: [{ placeId: "", name: "Twin Cafe", town: "Clearwater", kind: "place", note: "Busy", posts: [post] }],
}, { places: [place("ChIJtwin1", "Clearwater", { name: "Twin Cafe" }), place("ChIJtwin2", "Clearwater", { name: "Twin Cafe" })], events: [], recommendedIds: [], pendingRoom: 0 });
ok(ambiguous.items.length === 0, "ambiguous duplicate name + town rows are never guessed");

// Default runBuzzRound resolves name+town from Supabase and preserves existing payload.intel in wf_grok_buzz.
const writtenPayloads = [];
const prevIntel = { day: "2026-11-30", status: "searched", matches: [{ id: "pl:x", kind: "place", name: "Sparkman Wharf", town: "Tampa", posts: [post], note: "Busy" }] };
const dbPlaces = [
  { place_id: ids[0], name: "Beach 1", locality: "Clearwater", postal_city: "Clearwater", signals: { official_address: addr, photo_url: "/brand/beach.jpg" }, photo_ref: null, status: "OPERATIONAL", excluded: false },
  { place_id: ids[1], name: "Beach 2", locality: "Clearwater", postal_city: "Clearwater", signals: { official_address: addr, photo_url: "/brand/beach.jpg" }, photo_ref: null, status: "OPERATIONAL", excluded: false },
  { place_id: ids[2], name: "Beach 3", locality: "Clearwater", postal_city: "Clearwater", signals: { official_address: addr, photo_url: "/brand/beach.jpg" }, photo_ref: null, status: "OPERATIONAL", excluded: false },
];
const preservedRound = await runBuzzRound({
  env: { WAYFIND_GROK_BUZZ_ENABLED: "1", WAYFIND_GROK_ENABLED: "1" },
  today: () => "2026-11-30",
  sb: { url: "https://sb.test", key: "svc" },
  fetch: async (url, init = {}) => {
    const u = String(url);
    const method = (init.method || "GET").toUpperCase();
    if (u.includes("/rest/v1/wf_inventory")) return Response.json(dbPlaces.filter((row) => dbTextMatch(row.name, new URL(u).searchParams.get("name"))));
    if (u.includes("/rest/v1/wf_events")) return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
    if (u.includes("/rest/v1/wf_grok_buzz") && method === "GET") return new Response(JSON.stringify([{ payload: { intel: prevIntel } }]), { status: 200, headers: { "content-type": "application/json" } });
    if (u.includes("/rest/v1/wf_grok_buzz") && method === "POST") {
      writtenPayloads.push(JSON.parse(init.body));
      return new Response("[]", { status: 201, headers: { "content-type": "application/json" } });
    }
    return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
  },
  search: async () => searchReply({
    matches: [
      { placeId: "", name: "Beach 1", town: "Clearwater", kind: "place", note: "Busy", posts: [post] },
      { placeId: "", name: "Beach 2", town: "Clearwater", kind: "place", note: "Busy", posts: [post] },
      { placeId: "", name: "Beach 3", town: "Clearwater", kind: "place", note: "Busy", posts: [post] },
    ],
    unseen: [],
    alerts: [],
  }),
  loadPending: async () => ({ titles: [], room: 0 }),
});
ok(preservedRound.ok && preservedRound.visible && writtenPayloads.length === 1 && writtenPayloads[0].payload.items.length === 3 && writtenPayloads[0].payload.intel && writtenPayloads[0].payload.intel.day === "2026-11-30", "default runBuzzRound loads name-matched places from wf_inventory and preserves existing payload.intel");

const park = { ...theatre, place_id: "ChIJLZ2vzRxBw4gRMOtW0ArhBhw", name: "The Bay Park", locality: null, postal_city: "Sarasota" };
const crowdedInventory = [
  ...Array.from({ length: 60 }, (_, i) => ({ ...park, name: "Neighborhood Park " + i, place_id: "other-" + i })),
  ...Array.from({ length: 4 }, (_, i) => ({ ...park, locality: "Tampa", postal_city: "Tampa", place_id: "elsewhere-" + i })),
  park,
];
async function parkMatches(rows) {
  const result = await runBuzzRound({
    env: { WAYFIND_GROK_BUZZ_ENABLED: "1", WAYFIND_GROK_ENABLED: "1" }, today: () => finalEvening,
    sb: { url: "https://cache.test", key: "fixture" }, loadEvents: async () => [], loadPending: async () => ({ titles: [], room: 0 }),
    search: async () => searchReply({ matches: [{ name: "The Bay-Park", town: "Sarasota", kind: "place", posts: [post] }] }),
    fetch: async (url) => {
      const params = new URL(url).searchParams;
      const towns = (params.get("or") || "").slice(1, -1).split(",").filter(Boolean);
      const filtered = rows.filter((row) => dbTextMatch(row.name, params.get("name")) && (!towns.length || towns.some((condition) => {
        const dot = condition.indexOf(".");
        return dbTextMatch(row[condition.slice(0, dot)], condition.slice(dot + 1));
      })));
      return Response.json(filtered.slice(0, Number(params.get("limit"))));
    },
  });
  return result.comparison.agreed;
}
ok(await parkMatches(crowdedInventory) === 1, "the exact Sarasota venue past 50 other parks is found by its punctuated name and postal town");
ok(await parkMatches([...crowdedInventory, { ...park, place_id: "duplicate", name: "The Bay-Park", signals: {} }]) === 0,
  "two same-town matches stay ambiguous even when only one can supply a photo");

// A fetch larger than the keep cap must finish. Eligibility still drops a
// wrong town and a card with no photo. Only the first BUZZ_KEEP_CAP
// survivors are cached, in the model's order. A billed count past 30 is noted.
const keepIds = Array.from({ length: BUZZ_KEEP_CAP + 2 }, (_, i) => "ChIJbuzzkeep" + String(i).padStart(4, "0"));
const keepPlaces = keepIds.map((id, i) => place(id, "Clearwater", { name: "Keep Place " + i }));
const noPhotoKeep = { ...place("ChIJbuzzkeepnophoto", "Clearwater", { name: "No Photo Place" }), photo: "" };
const wrongTownKeep = place("ChIJbuzzkeepwrong", "Clearwater", { name: "Wrong Town Place" });
const fetchedOverCap = BUZZ_KEEP_CAP + 8;
const overCapSaved = [];
const overCap = await runBuzzRound({
  env: { WAYFIND_GROK_BUZZ_ENABLED: "1", WAYFIND_GROK_ENABLED: "1" },
  today: () => "2026-11-30",
  search: async () => searchReply({
    matches: [
      { placeId: keepIds[0], town: "Clearwater", kind: "place", note: "Busy", posts: [post] },
      { placeId: wrongTownKeep.placeId, town: "Tampa", kind: "place", note: "Nope", posts: [post] },
      { placeId: noPhotoKeep.placeId, town: "Clearwater", kind: "place", note: "Nope", posts: [post] },
      ...keepIds.slice(1).map((id) => ({ placeId: id, town: "Clearwater", kind: "place", note: "Busy", posts: [post] })),
    ],
  }, { citations: [post], usage: { server_side_tool_usage_details: { x_posts_fetched: fetchedOverCap } } }),
  loadPlaces: async () => [...keepPlaces, noPhotoKeep, wrongTownKeep],
  loadEvents: async () => [],
  loadPending: async () => ({ titles: [], room: 0 }),
  saveCache: async (payload) => { overCapSaved.push(payload); },
});
ok(overCap.ok && overCap.visible && overCapSaved.length === 1 && overCapSaved[0].items.length === BUZZ_KEEP_CAP
  && overCapSaved[0].items[0].placeId === keepIds[0]
  && overCapSaved[0].items[BUZZ_KEEP_CAP - 1].placeId === keepIds[BUZZ_KEEP_CAP - 1]
  && !overCapSaved[0].items.some((item) => item.placeId === keepIds[BUZZ_KEEP_CAP] || item.placeId === keepIds[BUZZ_KEEP_CAP + 1]),
  "more fetched posts than the cap still caches the first filtered items and drops the rest");
ok(!overCapSaved[0].items.some((item) => item.placeId === wrongTownKeep.placeId || item.placeId === noPhotoKeep.placeId),
  "an over-cap round still drops a wrong town and a place with no photo");
ok(overCap.pulseNote === `fetched=${fetchedOverCap} candidates=${BUZZ_KEEP_CAP + 4} current_sources=1 cited_matches=${BUZZ_KEEP_CAP + 4} eligible=${BUZZ_KEEP_CAP + 2} selected=${BUZZ_KEEP_CAP} visible=true over_cap=${fetchedOverCap} kept=${BUZZ_KEEP_CAP + 4} unresolved_or_duplicate=2`
  && !overCap.pulseNote.includes("too_many_posts"),
  "an over-cap round records the real fetch count and the filtered totals");

// A provider 5xx or a timeout is tried once more inside the same call.
// A 429 is not. Both failed attempts still refund the request and the reserve.
const searchRefunds = [];
let xaiPlan = [];
let xaiCalls = 0;
globalThis.fetch = async (url, init = {}) => {
  const u = String(url);
  if (u.includes("wf_spend_take_n")) return new Response("true", { status: 200, headers: { "content-type": "application/json" } });
  if (u.includes("wf_spend_refund")) { searchRefunds.push(JSON.parse(init.body)); return new Response("true", { status: 200, headers: { "content-type": "application/json" } }); }
  if (u.includes("wf_spend_take")) return new Response("true", { status: 200, headers: { "content-type": "application/json" } });
  if (u.includes("api.x.ai/v1/responses")) {
    xaiCalls += 1;
    const step = xaiPlan.shift();
    if (step === "throw") throw new Error("timeout");
    if (typeof step === "number") return new Response("upstream error", { status: step });
    return Response.json({ output_text: "{}", usage: { server_side_tool_usage_details: { x_posts_fetched: 1 } } });
  }
  throw new Error("unexpected url: " + u);
};
function refundTotals() {
  return {
    req: searchRefunds.filter((r) => r.p_sku === "xai_requests").reduce((a, r) => a + r.p_n, 0),
    cents: searchRefunds.filter((r) => r.p_sku === "xai_usd_cents").reduce((a, r) => a + r.p_n, 0),
  };
}
const searchReq = { apiKey: searchKey, retryDelayMs: 0, body: grokSearchBody({ system: "s", user: "u", fromDate: "2026-11-22" }, "2026-11-29") };
xaiPlan = [500, 500];
const failedSearch = await paidGrokXSearch(searchReq);
const failedRefunds = refundTotals();
ok(failedSearch.status === 500 && xaiCalls === 2 && failedRefunds.req === 2 && failedRefunds.cents === 50, "two HTTP 500s stop after one retry and refund both attempts");
xaiPlan = [503, "ok"];
const beforeRecovered = xaiCalls;
const recovered = await paidGrokXSearch(searchReq);
const recoveredRefunds = refundTotals();
ok(recovered.status === 200 && xaiCalls === beforeRecovered + 2 && recoveredRefunds.req === failedRefunds.req + 1 && recoveredRefunds.cents === failedRefunds.cents + 25, "one HTTP 503 is retried once and the successful second response is kept");
xaiPlan = ["throw", "ok"];
const beforeTimeout = xaiCalls;
const timedOut = await paidGrokXSearch(searchReq);
ok(timedOut.status === 200 && xaiCalls === beforeTimeout + 2, "a timeout is retried once inside the same call");
xaiPlan = [429];
const before429 = xaiCalls;
const rateLimited = await paidGrokXSearch(searchReq);
ok(rateLimited.status === 429 && xaiCalls === before429 + 1 && xaiPlan.length === 0, "an HTTP 429 is not retried");
const waited = [];
const slowPlan = [503, 503];
const originalFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  if (String(url).includes("api.x.ai/v1/responses") && slowPlan.length) waited.push(Date.now());
  return originalFetch(url, init);
};
xaiPlan = slowPlan;
const callsBeforeWait = xaiCalls;
const waitStarted = Date.now();
await paidGrokXSearch({ ...searchReq, retryDelayMs: 40 });
ok(xaiCalls === callsBeforeWait + 2 && waited.length === 2 && waited[1] - waited[0] >= 30 && Date.now() - waitStarted < 2_000, "the one retry waits for the requested backoff and does not loop");
globalThis.fetch = originalFetch;

// Exercise the real authenticated cron, paid wrapper and pulse writer against
// the Responses API usage shape. Every fetch below is an offline fixture.
const pulses = [], searches = [], spendOperations = [];
let fetchedPosts = 31, providerStatus = 200, seedReadFails = false;
let seedReadFixture = null;
const seedReads = [];
process.env.WAYFIND_GROK_BUZZ_ENABLED = "1";
process.env.CRON_SECRET = "offline-cron-fixture";
globalThis.fetch = async (url, init = {}) => {
  const u = String(url);
  if (u.startsWith("https://ledger.test/rest/v1/rpc/wf_spend_")) {
    spendOperations.push(u);
    return Response.json(true);
  }
  if (u === "https://ledger.test/rest/v1/wf_job_pulse") {
    pulses.push(JSON.parse(init.body));
    return new Response(null, { status: 201 });
  }
  if (u === "https://api.x.ai/v1/responses") {
    searches.push(JSON.parse(init.body));
    if (providerStatus !== 200) return new Response("private fixture text", { status: providerStatus });
    return Response.json({
      output_text: JSON.stringify({ matches: [], unseen: [], alerts: [] }),
      usage: { cost_in_usd_ticks: 1300000000, server_side_tool_usage_details: { x_search_calls: 1, x_posts_fetched: fetchedPosts } },
    });
  }
  if (u.startsWith("https://ledger.test/rest/v1/wf_inventory?")) {
    seedReads.push({ query: new URL(u).searchParams, signal: init.signal });
    if (seedReadFails) return new Response("private failed inventory fixture", { status: 503 });
    if (seedReadFixture) return Response.json(seedReadFixture);
  }
  if (u.startsWith("https://ledger.test/rest/v1/") && (!init.method || init.method === "GET")) return Response.json([]);
  throw new Error("unexpected offline request");
};
const cronRequest = () => new Request("https://wayfind.test/api/cron/grok-buzz", {
  headers: { authorization: "Bearer offline-cron-fixture" },
});
const deniedRun = await runScheduledBuzz(new Request("https://wayfind.test/api/cron/grok-buzz"));
ok(deniedRun.status === 401 && !pulses.length && !searches.length, "unauthorized refresh cannot search or write a pulse");
process.env.WAYFIND_GROK_BUZZ_ENABLED = "0";
await runScheduledBuzz(cronRequest());
ok(pulses.at(-1)?.attempted === 0 && pulses.at(-1)?.failed === 0 && !searches.length, "disabled refresh remains an idle skip");
process.env.WAYFIND_GROK_BUZZ_ENABLED = "1";
process.env.WAYFIND_GATE = "shut";
const gateClosed = await runScheduledBuzz(cronRequest());
ok(!gateClosed.ok && !searches.length && !spendOperations.length, "the shut gate prevents a reservation or provider call");
process.env.WAYFIND_GATE = "open";
delete process.env.XAI_API_KEY;
const noCredentials = await runScheduledBuzz(cronRequest());
ok(!noCredentials.ok && !searches.length && !spendOperations.length, "missing credentials prevent a reservation or provider call");
process.env.XAI_API_KEY = searchKey;
fetchedPosts = BUZZ_KEEP_CAP + 6;
const over = await runScheduledBuzz(cronRequest());
const overBody = await over.json();
ok(over.status === 200 && over.ok && overBody.ok && overBody.status === "ok_empty" && pulses.at(-1)?.attempted === 1 && pulses.at(-1)?.succeeded === 1 && pulses.at(-1)?.failed === 0
  && pulses.at(-1)?.note === `warn: ok_empty fetched=${fetchedPosts} candidates=0 current_sources=0 cited_matches=0 eligible=0 selected=0 visible=false seed_status=empty public_seeds=0`
  && !overBody.pulseNote,
  "a scheduled fetch at the post cap completes as an empty warning and keeps the seed counts");
fetchedPosts = 31;
seedReadFails = true;
const largeBatch = await runScheduledBuzz(cronRequest());
ok(largeBatch.ok && (await largeBatch.json()).ok && pulses.at(-1)?.attempted === 1 && pulses.at(-1)?.failed === 0
  && pulses.at(-1)?.note === "warn: ok_empty fetched=31 candidates=0 current_sources=0 cited_matches=0 eligible=0 selected=0 visible=false over_cap=31 kept=0 seed_status=read_failed public_seeds=0",
  "a seed read HTTP failure is distinct from zero eligible seeds; 31 fetched posts are kept and the empty selection is a warning");
ok(!JSON.stringify(searches.at(-1)).includes("Public Wayfind search hints") &&
  !JSON.stringify(pulses).includes("private failed inventory fixture") && searches.length === 2,
  "a failed seed read uses the original prompt once and does not expose the inventory error body");
seedReadFails = false;
fetchedPosts = GROK_SEARCH_MAX_POSTS;
const atLimit = await runScheduledBuzz(cronRequest());
const atLimitBody = await atLimit.json();
ok(atLimitBody.ok && atLimitBody.status === "ok_empty" && pulses.at(-1)?.attempted === 1 && pulses.at(-1)?.succeeded === 1, "30 fetched posts are allowed to complete");
ok(pulses.at(-1).note === "warn: ok_empty fetched=30 candidates=0 current_sources=0 cited_matches=0 eligible=0 selected=0 visible=false seed_status=empty public_seeds=0" &&
  !Object.hasOwn(atLimitBody, "pulseNote"), "zero selected items are logged as ok_empty with the seed counts, and the refresh response stays free of the pulse note");
const searchesBefore429 = searches.length;
ok(searchesBefore429 === 3 && searches[0].input[0].content.includes("retrieval limit to " + GROK_SEARCH_MAX_POSTS + " posts") && searches[0].max_tool_calls === 1 && !searches[0].search_parameters, "one targeted tool call asks for the keep cap and does not send the older web search parameters");
providerStatus = 429;
const providerFailure = await runScheduledBuzz(cronRequest());
ok(providerFailure.status === 500 && !(await providerFailure.json()).ok && pulses.at(-1)?.failed === 1 && /429/.test(pulses.at(-1)?.note)
  && searches.length === searchesBefore429 + 1
  && !JSON.stringify(pulses).includes("private fixture text"), "provider failure records only its HTTP status and never raw text");

{
  // The actual authenticated cron, inventory reader, paid adapter, and pulse
  // writer are exercised here; every network call is handled by the fixture.
  const verifiedCatalog = JSON.parse(readFileSync(new URL("../data/guides/verified-place-addresses.json", import.meta.url), "utf8"));
  const researchedRows = JSON.parse(readFileSync(new URL("../data/guides/address-source-rows.json", import.meta.url), "utf8"));
  const ftLauderdaleProof = [
    [
      "ChIJOzaIz9AB2YgRJozqXFy4BIw",
      "https://www.bonnethouse.org/directions/"
    ],
    [
      "ChIJz8lhOdwB2YgRwZvR1zsI-w8",
      "https://www.floridastateparks.org/HughTaylorBirch"
    ],
    [
      "ChIJ2f1pZPkA2YgRw01q-hlXoTQ",
      "https://mods.org/contact-us/"
    ],
    [
      "ChIJx2VGL04A2YgR6vFvBouF0v4",
      "https://casasensei.com/"
    ]
  ];
  ok(ftLauderdaleProof.every(([id, url]) => {
    const entry = verifiedCatalog.byPlaceId[id];
    const record = researchedRows.find((row) => row.id === id);
    return entry?.placeId === id && entry.source === "official-site" && entry.sourceUrl === url
      && /, Fort Lauderdale, FL \d{5}$/.test(entry.address)
      && record?.official === entry.address && record.officialSourceUrl === url;
  }), "each exact Fort Lauderdale venue has an independently sourced public street in the catalog and its regeneration input");

  const actualNow = Date.now;
  const runAt = async (iso) => {
    Date.now = () => Date.parse(iso);
    const reads = seedReads.length;
    const beginning = searches.length;
    try {
      const response = await runScheduledBuzz(cronRequest());
      return { response: await response.json(), reads: seedReads.slice(reads), searches: searches.slice(beginning), note: pulses.at(-1)?.note };
    } finally { Date.now = actualNow; }
  };
  providerStatus = 200;
  const oneCard = ([id]) => ({
    place_id: id, name: verifiedCatalog.byPlaceId[id].name, locality: "Fort Lauderdale", status: "OPERATIONAL", excluded: false,
    signals: { photos: ["/place-photos/" + id + "/verified-venue.jpg"] },
  });
  seedReadFixture = [
    oneCard(ftLauderdaleProof[0]),
    { ...oneCard(ftLauderdaleProof[1]), locality: "Tampa" },
    { ...oneCard(ftLauderdaleProof[2]), signals: {}, photo_ref: "places/" + ftLauderdaleProof[2][0] + "/photos/ref-only-fixture" },
    { ...oneCard(ftLauderdaleProof[3]), signals: { photos: ["https://images.pexels.com/photos/123/stale-stock.jpg"] } },
    { ...oneCard(ftLauderdaleProof[0]), place_id: "ChIJincorrectReturnedID" },
  ];
  const curatedFtl = await runAt("2026-12-10T23:10:00Z");
  const ftlQuery = curatedFtl.reads[0]?.query;
  const ftlPrompt = JSON.stringify(curatedFtl.searches[0]);
  ok(curatedFtl.response.ok && !curatedFtl.response.visible && !Object.hasOwn(curatedFtl.response, "pulseNote")
    && curatedFtl.reads.length === 1 && curatedFtl.reads[0].signal instanceof AbortSignal
    && ftlQuery.get("limit") === String(ftLauderdaleProof.length)
    && !ftlQuery.has("offset") && !ftlQuery.has("photo_ref")
    && ftlQuery.get("status") === "eq.OPERATIONAL" && ftlQuery.get("excluded") === "eq.false"
    && ftLauderdaleProof.every(([id]) => ftlQuery.get("place_id")?.includes(id))
    && curatedFtl.searches.length === 1 && curatedFtl.searches[0].max_tool_calls === 1
    && ftlPrompt.includes("Bonnet House Museum & Gardens")
    && !/900 N Birch|ChIJ|stale-stock|verified-venue|Museum of Discovery|Casa Sensei|Hugh Taylor Birch/.test(ftlPrompt)
    && curatedFtl.note.endsWith("seed_status=ready public_seeds=1"),
  "one curated read admits only ready exact hometown IDs with a direct own photo and sends public labels in the original search");

  seedReadFixture = [];
  const legacyEmpty = await runAt("2026-12-15T15:10:00Z");
  ok(legacyEmpty.reads.length === 1 && !legacyEmpty.reads[0].query.has("place_id")
    && legacyEmpty.reads[0].query.get("limit") === "120" && legacyEmpty.reads[0].query.get("offset") === "28"
    && legacyEmpty.reads[0].query.get("photo_ref") === "not.is.null"
    && legacyEmpty.searches.length === 1 && !JSON.stringify(legacyEmpty.searches[0]).includes("Public Wayfind search hints")
    && legacyEmpty.note.endsWith("seed_status=empty public_seeds=0"),
  "a town with no trusted exact IDs still gets its one legacy bounded inventory read and one seedless search");

  const sarasotaFirst = await runAt("2026-12-09T19:10:00Z");
  const sarasotaNext = await runAt("2026-12-13T19:10:00Z");
  const f1 = sarasotaFirst.reads[0]?.query.get("place_id");
  const f2 = sarasotaNext.reads[0]?.query.get("place_id");
  ok(sarasotaFirst.reads.length === 1 && sarasotaNext.reads.length === 1
    && sarasotaFirst.searches.length === 1 && sarasotaNext.searches.length === 1
    && f1 && f2 && f1 !== f2 && f1.slice(4, -1).split(",").sort().join(",") === f2.slice(4, -1).split(",").sort().join(",")
    && Number(sarasotaFirst.reads[0].query.get("limit")) <= 24
    && sarasotaFirst.note.endsWith("seed_status=empty public_seeds=0") && sarasotaNext.note.endsWith("seed_status=empty public_seeds=0"),
  "subsequent scheduled visits rotate exact catalog IDs without extra reads, even when the curated query returns nothing");

  seedReadFails = true;
  const failedCatalog = await runAt("2026-12-10T23:10:00Z");
  ok(failedCatalog.reads.length === 1 && failedCatalog.searches.length === 1
    && failedCatalog.note.endsWith("seed_status=read_failed public_seeds=0")
    && !JSON.stringify(failedCatalog.searches[0]).includes("Public Wayfind search hints")
    && !JSON.stringify(failedCatalog.response).includes("seed_status"),
  "a failed exact catalog read falls back to the original keyword search, not a second inventory read");
  seedReadFails = false;
  seedReadFixture = null;
}
delete process.env.CRON_SECRET;
delete process.env.WAYFIND_GROK_BUZZ_ENABLED;
globalThis.fetch = realFetch;
for (const k of ["WAYFIND_GROK_ENABLED", "WAYFIND_GATE", "XAI_API_KEY", "XAI_MONTHLY_REQUEST_CAP", "XAI_MONTHLY_SPEND_CAP_USD", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]) delete process.env[k];

if (failed) { console.error(`test-grok-buzz: ${failed} failed, ${passed} passed`); process.exit(1); }
console.log(`test-grok-buzz: OK (${passed} checks: match, cap, cache-only, flag off)`);
