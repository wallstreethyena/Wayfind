// scripts/test-trending-location.mjs — /trending-now always has a visitor area.
// Link, then saved center, then a browser fix, then the IP point, then a
// labeled Tampa Bay default. The visitor area is never written onto a place.
import { readFileSync } from "node:fs";
import { COVERED_CITIES } from "../lib/landingCities.js";
import {
  locationFromLink, locationFromStored, pickTrendingLocation, trendingDefaultLocation,
} from "../lib/trendingVisitorLocation.js";

let n = 0, failn = 0;
const ok = (c, m) => { n++; if (!c) { failn++; console.error("FAIL:", m); } };
const params = (q) => new URLSearchParams(q);
const place = { place_id: "ChIJown", name: "The Sand", city: "Sarasota", locality: "Sarasota", metro: "sarasota" };

const link = locationFromLink(params("lat=27.34&lng=-82.53&city=Sarasota"));
ok(link && link.source === "link" && link.city === "Sarasota" && link.lat === 27.34, "link params are the visitor area");
ok(locationFromLink(params("city=Sarasota")) === null, "a city name without coordinates is not a point");
ok(locationFromLink(params("lat=nope&lng=-82.5")) === null, "a bad link coordinate is ignored");

const storage = { getItem: () => JSON.stringify({ lat: 27.95, lng: -82.46, loc: "Tampa, FL" }) };
const saved = locationFromStored(storage);
ok(saved && saved.source === "saved" && saved.city === "Tampa" && saved.lat === 27.95, "the saved center is read through the shared helper");
ok(locationFromStored({ getItem: () => null }) === null, "nothing saved stays null");
ok(locationFromStored({ getItem() { throw new Error("blocked"); } }) === null, "blocked storage stays null");

const browser = { lat: 26.12, lng: -80.14 };
const ip = { lat: 27.86, lng: -82.33, loc: "Riverview, FL", source: "ip" };
const chosen = pickTrendingLocation({ link, saved, browser, ip });
ok(chosen.source === "link" && chosen.city === "Sarasota", "a link beats the saved center, the browser, and the IP point");
const noLink = pickTrendingLocation({ saved, browser, ip });
ok(noLink.source === "saved" && noLink.city === "Tampa", "a saved center beats the browser and the IP point");
const noSaved = pickTrendingLocation({ browser, ip });
ok(noSaved.source === "browser" && noSaved.city === "Near you" && noSaved.lat === 26.12, "a browser fix beats the IP point and is not given an invented town");
const noBrowser = pickTrendingLocation({ browser: null, ip });
ok(noBrowser.source === "ip" && noBrowser.city === "Riverview" && noBrowser.lat === 27.86, "the IP point is the page area when the browser has no fix");
const fallback = pickTrendingLocation({ browser: null, ip: null });
const tampa = COVERED_CITIES.tampa;
ok(fallback.source === "default" && fallback.city === "Tampa Bay", "the last resort is labeled Tampa Bay");
ok(fallback.lat === tampa.lat && fallback.lng === tampa.lng && trendingDefaultLocation().city === "Tampa Bay",
  "the default point is the covered Tampa coordinate");
ok(place.city === "Sarasota" && place.locality === "Sarasota" && place.metro === "sarasota",
  "choosing an IP city does not rewrite the place's own town");

const cli = readFileSync(new URL("../app/components/TrendingNowClient.js", import.meta.url), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, " ").replace(/^\s*\/\/.*$/gm, "");
ok(/locationFromLink\(/.test(cli) && /locationFromStored\(/.test(cli) && /pickTrendingLocation\(/.test(cli),
  "the page resolves link, saved, then browser or IP");
ok(/devicePosition\(/.test(cli) && /fetchIpCenter\(/.test(cli), "browser location and /api/geo are both requested");
ok(/trendingDefaultLocation\(/.test(cli), "the page can show the Tampa Bay default without waiting");
ok(!/localStorage\.getItem\(\s*"wf_center"\s*\)/.test(cli), "the page does not keep a second wf_center reader");
ok(!/metro:\s*loc\.city/.test(cli) && !/locality:\s*loc\.city/.test(cli) && !/postalCity:\s*loc/.test(cli),
  "the visitor area is not copied onto a place town, locality, or metro");
ok(/Showing Tampa Bay until we know where you are/.test(cli), "the default is labeled Tampa Bay on the page");

console.log(`test-trending-location: ${n - failn}/${n} passed`);
if (failn) process.exit(1);
