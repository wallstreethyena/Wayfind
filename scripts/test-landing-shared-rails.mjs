#!/usr/bin/env node
// Locks the 2026-12-21 improvement pick: /things-to-do/sarasota renders the
// shared rail markers Florida already uses (wf-rail, wf-rail-heading, data-rail).
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { LANDING_CITIES } from "../lib/landingCities.js";
import { usesSharedRails } from "./lib/improvementLoop.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const fail = (m) => { console.error("test-landing-shared-rails: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); pass += 1; };

const SB = "https://sb.landing-shared-rails.invalid";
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

ok(usesSharedRails(`<header class="wf-rail-heading"><h2>Tonight</h2></header><div class="wf-rail" data-rail="tonight"></div>`),
  "POSITIVE CONTROL: a real rail has the class, the heading, and data-rail");
ok(!usesSharedRails(`<ul class="wf-place-card-list"><li>Card</li></ul>`),
  "NEGATIVE CONTROL: a plain card list is not a shared rail");

const page = await loadComponent(path.join(ROOT, "lib/landingPage.js"), ROOT);
const city = LANDING_CITIES.sarasota;
const rows = Array.from({ length: 5 }, (_, i) => {
  const id = ("ChIJRails" + String(i).padStart(3, "0")).padEnd(27, "z");
  return {
    place_id: id, id, name: `Sarasota Rail Spot ${i + 1}`,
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
ok(html.includes("Sarasota Rail Spot 1"), "POSITIVE CONTROL: Sarasota things-to-do rendered a ranked card");
ok(usesSharedRails(html), "/things-to-do/sarasota renders wf-rail, wf-rail-heading, and data-rail");
ok(/data-rail="things-to-do-sarasota"/.test(html), "the Sarasota rail names this market");

console.log(`test-landing-shared-rails: OK (${pass} assertions)`);
