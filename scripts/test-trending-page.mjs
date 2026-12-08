// scripts/test-trending-page.mjs — locks the Trending page (owner: the hero
// must open a RANKED page, not one detail).
import { readFileSync } from "fs";
let n = 0, failn = 0;
const ok = (c, m) => { n++; if (!c) { failn++; console.error("FAIL:", m); } };
const home = readFileSync(new URL("../app/home.js", import.meta.url), "utf8");
// v8 (2026-08-15): the Trending HERO SLIDE became the Trending RAIL, and the
// rule it enforced — open a RANKED page, never one place's detail — is now
// structural rather than conventional. The rail cannot open a detail sheet: its
// destination is a static `href` in lib/rails.js, and picking it drops a row of
// ranked place cards in place. The upgrade is that the destination is a real
// <a href> to the INDEXABLE /trending rather than a window.location.assign() to
// the noindex, personal /trending-now — so a crawler reading the homepage
// follows it, which it never could before.
{
  const rails = readFileSync(new URL("../lib/rails.js", import.meta.url), "utf8");
  const trending = (rails.match(/\{ id: "trending"[\s\S]*?\},/) || [""])[0];
  ok(/href: "\/trending"/.test(trending), "the trending rail must open the ranked page");
  ok(!/openDetail/.test(trending), "…never a single place's detail sheet");
  ok(!/window\.location\.assign\("\/trending/.test(home), "the old assign()-based hero open is back — a crawler cannot follow it");
}
const cli = readFileSync(new URL("../app/components/TrendingNowClient.js", import.meta.url), "utf8");
ok(cli.includes('supabase.rpc("wf_buzz_picks"'), "the page reads the real popularity RPC");
ok(cli.includes('fetch("/api/buzz/why"'), "each row's editorial is written by the LLM in the Wayfind voice");
ok(cli.includes('(r.sources_count || 0) >= 1'), "only places with a real signal appear — honest gating");
ok(cli.includes("IconicPlaceCard") && cli.includes("CollectionFilter") && cli.includes("RankedExperiencePage"), "trending uses the editorial shell, shared filter and canonical place cards");
ok(cli.includes("never door counts or paid placement"), "the footnote states the honest measure");
const pg = readFileSync(new URL("../app/trending-now/page.js", import.meta.url), "utf8");
ok(/robots: \{ index: false/.test(pg), "the personal/dynamic page is noindex");

// Real hours: stored inventory only, anon key, no Google, town left alone.
ok(cli.includes('"/api/trending-now/hours"'), "hours come from the read only server route");
ok(/attachBuzzHours\(/.test(cli) && /filterBuzzOpenNow\(/.test(cli), "the page attaches stored hours and filters with servableNow");
ok(/filterBuzzOpenNow\([\s\S]{0,240}rankByHour\(picks, hour\)/.test(cli), "closed places are removed before the hour rank takes the top 8");
ok(/trendingDefaultSort\(/.test(cli) && /orderTrendingRows\(/.test(cli) && /includeHour/.test(cli),
  "night keeps the hour order as the default, and the manual sorts stay");
ok(!cli.includes("SUPABASE_SERVICE_ROLE_KEY"), "the page never names the service role key");
ok(!/places\.googleapis\.com|GOOGLE_MAPS_SERVER_KEY/.test(cli), "the page makes no new Google Places call");

const mw = readFileSync(new URL("../middleware.js", import.meta.url), "utf8");
ok(mw.includes('"/api/trending-now/hours"'), "the hours route sits behind the same origin guard");

const { hoursPatchFromInventoryRow, readTrendingHours } = await import("../lib/trendingHoursServe.js");
const { invRowToPlace } = await import("../lib/inventoryServe.js");
const latePeriods = [{ open: { day: 0, hour: 18, minute: 0 }, close: { day: 0, hour: 23, minute: 0 } }];
const dayPeriods = [{ open: { day: 0, hour: 10, minute: 0 }, close: { day: 0, hour: 17, minute: 0 } }];
const freshRow = {
  place_id: "ChIJfreshHours01", name: "The Bar", locality: "Sarasota", metro: "sarasota", primary_type: "bar",
  signals: {
    owned_hours: {
      periods: latePeriods, utcOffsetMinutes: -300,
      expiresAt: new Date(Date.now() + 86400000).toISOString(),
      weekdayDescriptions: ["Sunday: 6:00 PM – 11:00 PM"],
    },
    regularOpeningHours: { periods: dayPeriods },
    utcOffsetMinutes: -240,
  },
};
const fresh = hoursPatchFromInventoryRow(freshRow);
const servedFresh = invRowToPlace(freshRow);
ok(fresh && JSON.stringify(fresh.oh) === JSON.stringify(servedFresh.regularOpeningHours),
  "fresh owned hours are the same object inventory serve would send");
ok(fresh.utcOffset === -300 && fresh.primaryType === "bar", "owned offset and primary type come through");
ok(!("locality" in fresh) && !("metro" in fresh) && !("city" in fresh) && !("name" in fresh),
  "the hours patch has no town fields to overwrite the buzz pick");
ok(!JSON.stringify(fresh).includes("Sarasota") && !JSON.stringify(fresh).includes("tampa"),
  "a coverage metro and a town name never ride along with the hours");

const expiredRow = {
  place_id: "ChIJexpiredHours", primary_type: "museum", locality: "Tampa", metro: "tampa",
  signals: {
    owned_hours: { periods: dayPeriods, utcOffsetMinutes: -300, expiresAt: "2020-01-01T00:00:00.000Z" },
    regularOpeningHours: { periods: latePeriods },
    utcOffsetMinutes: -240,
  },
};
const expired = hoursPatchFromInventoryRow(expiredRow);
ok(expired.oh.periods[0].open.hour === 18 && expired.utcOffset === -240,
  "expired owned hours fall through to the stored regular hours, same as inventory serve");
ok(hoursPatchFromInventoryRow({ place_id: "ChIJnoHours", signals: {} }) === null, "a row with no hours and no type contributes nothing");

const serveSrc = readFileSync(new URL("../lib/trendingHoursServe.js", import.meta.url), "utf8");
const routeSrc = readFileSync(new URL("../app/api/trending-now/hours/route.js", import.meta.url), "utf8");
ok(!serveSrc.includes("SUPABASE_SERVICE_ROLE_KEY") && !routeSrc.includes("SUPABASE_SERVICE_ROLE_KEY"),
  "the hours read never names the service role key");
ok(!/places\.googleapis\.com|GOOGLE_MAPS_SERVER_KEY|maps\.googleapis/.test(serveSrc + routeSrc),
  "the hours read makes no Google call");
ok(/NEXT_PUBLIC_SUPABASE_ANON_KEY/.test(serveSrc), "the read uses the public anon key");
ok(/select=place_id,primary_type,signals/.test(serveSrc), "the query asks for hours columns only");
ok(!/locality|postal_city|metro/.test(serveSrc), "the query does not ask for a town or a coverage metro");

let seen = null;
const readResult = await readTrendingHours(["ChIJfreshHours01", "bad id", "ChIJfreshHours01"], {
  env: () => ({ url: "https://example.supabase.co", key: "anon-key-not-a-secret" }),
  read: async (e, path) => {
    seen = { key: e.key, path };
    return [freshRow];
  },
});
ok(readResult.status === 200 && seen.key === "anon-key-not-a-secret", "the injected read is authorized with the anon key");
ok(seen.path.startsWith("wf_inventory?select=place_id,primary_type,signals&place_id=in.("), "one inventory read, hours columns only");
ok(!seen.path.includes("locality") && !seen.path.includes("metro") && !seen.path.includes("bad"), "invalid ids are dropped before the query");
ok(readResult.body.hours.length === 1 && readResult.body.hours[0].place_id === "ChIJfreshHours01", "the response is the hours patch");
const missing = await readTrendingHours(["ChIJfreshHours01"], { env: () => null, read: async () => { throw new Error("should not read"); } });
ok(missing.status === 503 && Array.isArray(missing.body.hours) && missing.body.hours.length === 0, "missing anon config fails loud and returns no hours");
const bad = await readTrendingHours("ChIJfreshHours01", { env: () => ({ url: "https://example.supabase.co", key: "anon-key-not-a-secret" }), read: async () => [] });
ok(bad.status === 400, "a body that is not a list of ids is rejected");

console.log(`test-trending-page: ${n - failn}/${n} passed`);
if (failn) process.exit(1);
