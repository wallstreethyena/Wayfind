#!/usr/bin/env node
// Locks the 2026-12-21 body-copy fix: landing H1s and shared body links no
// longer use the word best. Titles, meta descriptions, and URLs stay with
// the needs_gabe row.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { LANDING_CITIES } from "../lib/landingCities.js";
import { bodyText } from "./lib/improvementLoop.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const fail = (m) => { console.error("test-copy-best-body: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); pass += 1; };

const SB = "https://sb.copy-best-body.invalid";
for (const k of [
  "WAYFIND_GATE", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY",
  "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "GOOGLE_MAPS_SERVER_KEY", "VERCEL_ENV", "NEXT_PHASE",
]) delete process.env[k];
process.env.WAYFIND_GATE = "shut";
process.env.SUPABASE_URL = SB;
process.env.SUPABASE_SERVICE_ROLE_KEY = "guard-service-key";
process.env.NEXT_PUBLIC_SUPABASE_URL = SB;
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "guard-anon-key";
process.env.VERCEL_ENV = "production";
globalThis.fetch = async () => new Response("[]", { status: 200, headers: { "content-type": "application/json" } });

const page = await loadComponent(path.join(ROOT, "lib/landingPage.js"), ROOT);
const city = LANDING_CITIES.sarasota;
const rows = Array.from({ length: 5 }, (_, i) => {
  const id = ("ChIJBestBody" + String(i).padStart(3, "0")).padEnd(27, "z");
  return {
    place_id: id, id, name: `Sarasota Spot ${i + 1}`,
    rating: 4.6, userRatingCount: 800,
    formattedAddress: `${100 + i} Bayfront Dr, Sarasota, FL`,
    businessStatus: "OPERATIONAL",
    location: { latitude: city.lat, longitude: city.lng },
    photoRef: null,
    types: ["museum", "tourist_attraction", "point_of_interest"],
    primaryType: "museum", category: "attractions",
  };
});

const html = renderToStaticMarkup(await page.LandingRoute({
  catSlug: "things-to-do",
  citySlug: "sarasota",
  rankOpts: { inventoryRows: rows },
}));
ok(html.includes("<h1"), "POSITIVE CONTROL: landing page rendered an h1");
const h1 = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || "";
ok(/Things to Do in Sarasota, FL/.test(h1), `H1 names the category and city: ${h1}`);
ok(!/\bbest\b/i.test(h1), `H1 does not say best: ${h1}`);
const body = bodyText(html);
ok(/Things to Do in nearby cities/.test(body) || /Restaurants in Sarasota/.test(body),
  "POSITIVE CONTROL: landing body still links nearby lists");
ok(!/Best Restaurants in Sarasota/.test(body) && !/Best Things to Do in nearby cities/.test(body),
  "landing body links do not say best");

const layout = readFileSync(path.join(ROOT, "app/layout.js"), "utf8");
ok(/See places on a map/.test(layout), "footer still links the map");
ok(!/See the best places on a map/.test(layout), "footer map link does not say best");

const card = readFileSync(path.join(ROOT, "app/components/IconicPlaceCard.js"), "utf8");
ok(/label: "For families"/.test(card), "family badge says For families");

console.log(`test-copy-best-body: OK (${pass} assertions)`);
