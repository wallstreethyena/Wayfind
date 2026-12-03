import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const MINUTE_MS = 60_000;
const MINUTES_PER_DAY = 1440;
const PEAK_WINDOW_MINUTES = 5;
const ROUTE_FAMILIES = ["landing", "rails", "search", "detail", "map", "write", "redirect", "other"];

function validCount(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

export function productionPeakProfile({ environment, minutes, campaignForecastRps = null }) {
  if (environment !== "production") throw new Error("A production CDN request export is required.");
  if (!Array.isArray(minutes) || minutes.length < 28 * MINUTES_PER_DAY || minutes.length > 90 * MINUTES_PER_DAY) {
    throw new Error("Supply 28 to 90 complete days of one-minute buckets.");
  }
  if (campaignForecastRps !== null && (!Number.isFinite(campaignForecastRps) || campaignForecastRps <= 0 || !Number.isSafeInteger(Math.ceil(campaignForecastRps * 240)))) {
    throw new Error("Campaign forecast RPS must produce a positive, safe burst request rate.");
  }

  const first = Date.parse(minutes[0].at);
  if (!Number.isFinite(first) || first % MINUTE_MS !== 0) throw new Error("Expected a UTC minute boundary.");
  const counts = minutes.map(({ at, routes }, index) => {
    const expected = new Date(first + index * MINUTE_MS).toISOString();
    if (Date.parse(at) !== Date.parse(expected) || !String(at).endsWith("Z")) {
      throw new Error(`Missing, duplicate or out-of-order minute. Expected ${expected}.`);
    }
    if (!routes || Object.keys(routes).length !== ROUTE_FAMILIES.length) {
      throw new Error(`Expected every route family, with explicit zero counts, at ${expected}.`);
    }
    let requests = 0;
    for (const family of ROUTE_FAMILIES) {
      const row = routes[family];
      if (!row || !validCount(row.requests) || !validCount(row.origin) || row.origin > row.requests) {
        throw new Error(`Invalid request or origin counts for ${family} at ${expected}.`);
      }
      requests += row.requests;
    }
    if (!validCount(requests)) throw new Error(`Minute request total is too large at ${expected}.`);
    return requests;
  });

  let peakRequests = 0;
  let peakIndex = 0;
  let largestMinuteRequests = 0;
  let rollingRequests = 0;
  for (const [index, requests] of counts.entries()) {
    largestMinuteRequests = Math.max(largestMinuteRequests, requests);
    rollingRequests += requests;
    if (index >= PEAK_WINDOW_MINUTES) rollingRequests -= counts[index - PEAK_WINDOW_MINUTES];
    if (index >= PEAK_WINDOW_MINUTES - 1 && rollingRequests > peakRequests) {
      peakRequests = rollingRequests;
      peakIndex = index - PEAK_WINDOW_MINUTES + 1;
    }
  }
  if (!validCount(peakRequests) || peakRequests === 0) throw new Error("No valid nonzero measured peak exists.");

  const peakMinutes = minutes.slice(peakIndex, peakIndex + PEAK_WINDOW_MINUTES);
  const byRoute = Object.fromEntries(ROUTE_FAMILIES.map(family => [family, { requests: 0, origin: 0 }]));
  for (const { routes } of peakMinutes) {
    for (const family of ROUTE_FAMILIES) {
      byRoute[family].requests += routes[family].requests;
      byRoute[family].origin += routes[family].origin;
    }
  }
  const measuredRps = peakRequests / (PEAK_WINDOW_MINUTES * 60);
  const plannedRequestsPerMinute = Math.max(peakRequests / PEAK_WINDOW_MINUTES, (campaignForecastRps ?? 0) * 60);
  const plannedRps = plannedRequestsPerMinute / 60;
  const originRps = Object.values(byRoute).reduce((total, route) => total + route.origin, 0) / (PEAK_WINDOW_MINUTES * 60);
  return {
    coverage: {
      start: minutes[0].at,
      endExclusive: new Date(first + minutes.length * MINUTE_MS).toISOString(),
      minutes: minutes.length,
    },
    peakWindow: {
      start: peakMinutes[0].at,
      endExclusive: new Date(first + (peakIndex + PEAK_WINDOW_MINUTES) * MINUTE_MS).toISOString(),
      requests: peakRequests,
      measuredRps,
      originRps,
      byRoute,
    },
    largestMinuteRequests,
    plannedRps,
    campaignForecastRps,
    scenarios: [
      { name: "control", duration: "20m", requestsPerMinute: Math.ceil(plannedRequestsPerMinute) },
      { name: "sustained", duration: "30m", requestsPerMinute: Math.ceil(plannedRequestsPerMinute * 2) },
      { name: "burst", duration: "5m", requestsPerMinute: Math.ceil(plannedRequestsPerMinute * 4) },
      { name: "soak", duration: "2h", requestsPerMinute: Math.ceil(plannedRequestsPerMinute) },
    ],
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    const input = process.argv[2];
    if (!input) throw new Error("Usage: node ops/performance/peak-traffic.mjs traffic.json");
    const profile = productionPeakProfile(JSON.parse(readFileSync(input, "utf8")));
    console.log(JSON.stringify(profile, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
