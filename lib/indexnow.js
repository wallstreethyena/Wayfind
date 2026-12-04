// IndexNow (SEO engine 2026-11-23): tells Bing, Yandex, Seznam, Naver and the
// other IndexNow engines the moment a Wayfind page changes, so new and updated
// event pages get crawled in hours instead of weeks. Bing also feeds ChatGPT
// search. Free, no account. The key is public by design: the engines fetch
// https://www.gowayfind.com/<key>.txt and check it matches before trusting a
// submission. Only our own URLs are ever submitted.

export const INDEXNOW_KEY = "ebdb4032ac1a9545fbd4633a4fc618a9";
export const INDEXNOW_HOST = "www.gowayfind.com";
export const INDEXNOW_KEY_LOCATION = `https://${INDEXNOW_HOST}/${INDEXNOW_KEY}.txt`;
export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
export const INDEXNOW_MAX_URLS = 10000;

// Normalise a path or URL to an absolute https://www.gowayfind.com URL, or
// null when it points anywhere else (never submit another site's page).
export function indexNowUrl(input) {
  if (typeof input !== "string" || !input.trim()) return null;
  const raw = input.trim();
  let u;
  try {
    u = raw.startsWith("/") ? new URL(raw, `https://${INDEXNOW_HOST}`) : new URL(raw);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase();
  if (host !== INDEXNOW_HOST && host !== "gowayfind.com") return null;
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  // Partner redirect and API paths are never pages to index.
  if (u.pathname.startsWith("/api/")) return null;
  u.protocol = "https:";
  u.hostname = INDEXNOW_HOST;
  u.hash = "";
  return u.toString();
}

export function buildIndexNowPayload(inputs) {
  const seen = new Set();
  const urlList = [];
  for (const i of Array.isArray(inputs) ? inputs : []) {
    const u = indexNowUrl(i);
    if (!u || seen.has(u)) continue;
    seen.add(u);
    urlList.push(u);
    if (urlList.length >= INDEXNOW_MAX_URLS) break;
  }
  return { host: INDEXNOW_HOST, key: INDEXNOW_KEY, keyLocation: INDEXNOW_KEY_LOCATION, urlList };
}

// DAILY PING (2026-12-04, owner ask: "show up in Google big time, and all the
// other search engines"). Until today IndexNow only ran when someone ran
// scripts/indexnow-submit.mjs by hand, so Bing (which also powers DuckDuckGo,
// Yahoo and ChatGPT search) heard about new and re-verified event pages only
// when it next crawled on its own. app/api/cron/indexnow calls this once a day
// with the live sitemap rows.
//
// What goes in, and nothing else (IndexNow asks for changed pages only, not
// the whole site every day):
//   - every sitemap row whose lastModified falls inside the window. That date
//     is factual (an event's last_verified_at, a guide's `updated`), never the
//     request time, so this is "pages that really changed".
//   - the hub pages in `alwaysPaths`, whose listings change every day without
//     a lastModified of their own (home, the events hub, live seasonal hubs).
// Capped at `max` so a mass re-verification can never send a flood.
export const INDEXNOW_DAILY_WINDOW_HOURS = 36;
export const INDEXNOW_DAILY_MAX = 2000;

export function selectIndexNowDailyUrls(rows, { now = new Date(), windowHours = INDEXNOW_DAILY_WINDOW_HOURS, alwaysPaths = [], max = INDEXNOW_DAILY_MAX } = {}) {
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const cutoff = nowMs - windowHours * 3600 * 1000;
  const changed = [];
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r || typeof r.url !== "string") continue;
    const lm = r.lastModified instanceof Date ? r.lastModified.getTime() : (r.lastModified ? new Date(r.lastModified).getTime() : NaN);
    // A future date is a bad row, not a change: never let it ride along forever.
    if (Number.isFinite(lm) && lm >= cutoff && lm <= nowMs + 3600 * 1000) changed.push({ url: r.url, lm });
  }
  // Newest first, so the cap keeps the freshest changes.
  changed.sort((a, b) => b.lm - a.lm);
  const always = Array.isArray(alwaysPaths) ? alwaysPaths : [];
  return buildIndexNowPayload([...always, ...changed.map((c) => c.url)]).urlList.slice(0, Math.max(0, max));
}
