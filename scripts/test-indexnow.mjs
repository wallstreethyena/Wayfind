// IndexNow guard (SEO engine 2026-11-23): the public key file must exist and
// match the key we submit with, or every submission is silently ignored; and a
// submission may only ever carry our own page URLs.
import { readFileSync, existsSync } from "node:fs";
import { INDEXNOW_KEY, INDEXNOW_HOST, INDEXNOW_KEY_LOCATION, buildIndexNowPayload, indexNowUrl, selectIndexNowDailyUrls } from "../lib/indexnow.js";

let pass = 0; const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

ok(/^[a-f0-9]{32}$/.test(INDEXNOW_KEY), "key is 32 lowercase hex characters");
const keyFile = new URL(`../public/${INDEXNOW_KEY}.txt`, import.meta.url);
ok(existsSync(keyFile), `public/${INDEXNOW_KEY}.txt exists`);
ok(existsSync(keyFile) && readFileSync(keyFile, "utf8").trim() === INDEXNOW_KEY, "key file holds exactly the key");
ok(INDEXNOW_HOST === "www.gowayfind.com" && INDEXNOW_KEY_LOCATION === `https://www.gowayfind.com/${INDEXNOW_KEY}.txt`, "host and key location are the canonical www host");

const p = buildIndexNowPayload(["/christmas-in-florida", "https://gowayfind.com/christmas-in-florida", "https://www.gowayfind.com/guides/things-to-do-sarasota#top", "https://evil.example.com/x", "/api/viator/go?x=1", "", null]);
ok(p.urlList.length === 2, "dedupes and drops foreign, API and empty inputs (got " + p.urlList.length + ")");
ok(p.urlList.every((u) => u.startsWith("https://www.gowayfind.com/")), "every URL is on www.gowayfind.com over https");
ok(p.urlList[1] === "https://www.gowayfind.com/guides/things-to-do-sarasota", "fragment stripped");
ok(indexNowUrl("https://www.gowayfind.com.evil.com/") === null && indexNowUrl("javascript:alert(1)") === null, "look alike hosts and odd schemes refused");
ok(p.key === INDEXNOW_KEY && p.host === INDEXNOW_HOST, "payload carries the key and host");

const mw = readFileSync(new URL("../middleware.js", import.meta.url), "utf8");
ok(!mw.includes(`${INDEXNOW_KEY}`) && !/matcher:[^\]]*"\/:path\*"/.test(mw), "middleware does not intercept the key file (static)");

// OpenSEO's own IndexNow key (2026-12-10): OpenSEO submits with a second key, so
// its file must stay at the site root too. IndexNow allows several key files per host.
const OPENSEO_KEY = "99879de0c12b4d899254ec2483fe321d";
const openSeoFile = new URL(`../public/${OPENSEO_KEY}.txt`, import.meta.url);
ok(existsSync(openSeoFile) && readFileSync(openSeoFile, "utf8").trim() === OPENSEO_KEY, "OpenSEO key file exists and holds exactly its key");
ok(!mw.includes(OPENSEO_KEY), "middleware does not intercept the OpenSEO key file");

// DAILY PING (2026-12-04): only pages that really changed, plus the daily hubs.
const NOW = new Date("2026-12-04T13:20:00Z");
const h = (n) => new Date(NOW.getTime() - n * 3600 * 1000);
const rows = [
  { url: "https://www.gowayfind.com/florida-events/fresh", lastModified: h(2) },
  { url: "https://www.gowayfind.com/florida-events/older", lastModified: h(30) },
  { url: "https://www.gowayfind.com/florida-events/stale", lastModified: h(80) },
  { url: "https://www.gowayfind.com/guides/no-date" },
  { url: "https://www.gowayfind.com/florida-events/future-typo", lastModified: new Date("2027-06-01") },
  { url: "https://evil.example.com/x", lastModified: h(1) },
  { url: "https://www.gowayfind.com/api/viator/go?x=1", lastModified: h(1) },
];
const daily = selectIndexNowDailyUrls(rows, { now: NOW, alwaysPaths: ["/", "/christmas-in-florida"] });
ok(daily.includes("https://www.gowayfind.com/") && daily.includes("https://www.gowayfind.com/christmas-in-florida"), "daily hubs always ride along");
ok(daily.includes("https://www.gowayfind.com/florida-events/fresh") && daily.includes("https://www.gowayfind.com/florida-events/older"), "pages changed inside the window are sent");
ok(!daily.includes("https://www.gowayfind.com/florida-events/stale"), "a page unchanged for days is not re-sent every day");
ok(!daily.includes("https://www.gowayfind.com/guides/no-date"), "a row with no factual lastModified is not treated as changed");
ok(!daily.some((u) => u.includes("future-typo")), "a future lastModified is a bad row, not a change");
ok(daily.every((u) => u.startsWith("https://www.gowayfind.com/") && !u.includes("/api/")), "daily list is our own pages only");
ok(daily.indexOf("https://www.gowayfind.com/florida-events/fresh") < daily.indexOf("https://www.gowayfind.com/florida-events/older"), "newest change first, so the cap keeps the freshest");
const many = Array.from({ length: 50 }, (_, i) => ({ url: `https://www.gowayfind.com/florida-events/e${i}`, lastModified: h(1) }));
ok(selectIndexNowDailyUrls(many, { now: NOW, max: 10 }).length === 10, "the daily cap holds");
ok(selectIndexNowDailyUrls(null, { now: NOW }).length === 0, "no rows sends nothing");

// The cron is scheduled and wired to the daily selector.
const vercel = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
ok((vercel.crons || []).some((c) => c.path === "/api/cron/indexnow"), "vercel.json schedules /api/cron/indexnow");
const cron = readFileSync(new URL("../app/api/cron/indexnow/route.js", import.meta.url), "utf8");
ok(cron.includes("selectIndexNowDailyUrls") && cron.includes("INDEXNOW_ENDPOINT") && cron.includes("WayfindBot/1.0 (https://gowayfind.com)"), "cron submits the daily selection with the Wayfind crawler identity");

ok(cron.includes("CHRISTMAS_TOPIC_SLUGS") && cron.includes('seasonal.includes("/christmas-in-florida")'), "Christmas topic and region pages ride with the live Christmas hub in the daily ping");

if (fail.length) { console.error("test-indexnow: FAIL"); for (const f of fail) console.error("  - " + f); process.exit(1); }
console.log(`test-indexnow: OK - ${pass} assertions (key file matches, own URLs only)`);
