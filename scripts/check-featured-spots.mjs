#!/usr/bin/env node
// scripts/check-featured-spots.mjs — guard for lib/featuredSpots.js and the
// "Featured" block on city pages (owner, 2026-12-16: "label it featured clearly,
// and never let money touch the score").
//
// Pins: (1) every spot is off until a written yes and dated run; (2) the label
// is printed on every block with a not-part-of-the-ranking note; (3) no score
// or rank renders in the block; (4) nothing that scores or orders places
// imports the featured registry; (5) the block sits above and outside the
// ranked list on the city page.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import {
  FEATURED_SPOTS, FEATURED_LABEL, FEATURED_NOTE, FEATURED_MAX_PER_PAGE,
  featuredIsLive, featuredSpotsFor, featuredHref,
} from "../lib/featuredSpots.js";
import { placePath } from "../lib/placePaths.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) { passes++; } else { fails++; console.error("FAIL: " + msg); } };
const read = (p) => readFileSync(join(ROOT, p), "utf8");

/* 1. The registry. */
ok(FEATURED_LABEL === "Featured", "the label is exactly \"Featured\"");
ok(/not part of the ranking/i.test(FEATURED_NOTE), "the note says the spot is not part of the ranking");
ok(FEATURED_MAX_PER_PAGE >= 1 && FEATURED_MAX_PER_PAGE <= 2, "at most two featured blocks on one page");
const ids = new Set();
for (const e of FEATURED_SPOTS) {
  ok(typeof e.id === "string" && e.id && !ids.has(e.id), `${e.id}: unique id`);
  ids.add(e.id);
  ok(/^ChIJ[A-Za-z0-9_-]+$/.test(e.placeId || ""), `${e.id}: a Google place id`);
  ok(typeof e.name === "string" && e.name && typeof e.town === "string" && e.town, `${e.id}: name and its own town`);
  ok(Array.isArray(e.pages) && e.pages.length > 0 && e.pages.every((p) => /^(things-to-do|restaurants)\/[a-z0-9-]+$/.test(p)), `${e.id}: pages are city pages`);
  ok(!("score" in e) && !("rank" in e) && !("wfScore" in e) && !("boost" in e), `${e.id}: carries no score, rank or boost`);
  if (e.acceptedOn == null) ok(e.startsOn == null && e.endsOn == null, `${e.id}: no run dates without a written yes`);
  else ok(featuredIsLive(e, e.startsOn), `${e.id}: an accepted spot has a valid dated run`);
}

/* 2. Off until accepted, and gone the day after the run. */
const offer = { id: "t", placeId: "ChIJtest", name: "T", town: "Sarasota", pages: ["restaurants/sarasota"], acceptedOn: null, startsOn: null, endsOn: null };
ok(!featuredIsLive(offer, "2026-12-20"), "an offered but not accepted spot is off");
ok(!featuredIsLive({ ...offer, startsOn: "2026-12-20", endsOn: "2027-01-18" }, "2026-12-25"), "dates without a yes stay off");
const live = { ...offer, acceptedOn: "2026-12-18", startsOn: "2026-12-20", endsOn: "2027-01-18" };
ok(!featuredIsLive(live, "2026-12-19"), "off the day before the run");
ok(featuredIsLive(live, "2026-12-20") && featuredIsLive(live, "2027-01-18"), "on for every day of the run");
ok(!featuredIsLive(live, "2027-01-19"), "off the day after the run");
ok(featuredSpotsFor("restaurants", "sarasota", "2026-12-25", [live]).length === 1, "a live spot shows on its page");
ok(featuredSpotsFor("restaurants", "tampa", "2026-12-25", [live]).length === 0, "and nowhere else");
ok(featuredSpotsFor("restaurants", "sarasota", "2026-12-25", [live, { ...live, id: "u" }, { ...live, id: "v" }]).length === FEATURED_MAX_PER_PAGE, "capped per page");
ok(featuredHref(placePath, live).startsWith("/places/") && featuredHref(placePath, live).includes("src=featured"), "the block links to the place's own Wayfind page, tagged");

/* 3. The rendered block. */
const mod = await loadComponent(join(ROOT, "app/components/FeaturedSpot.js"), ROOT);
const Block = mod.default || mod;
ok(renderToStaticMarkup(React.createElement(Block, { spots: [] })) === "", "nothing live renders literally nothing");
const html = renderToStaticMarkup(React.createElement(Block, { spots: [{ ...FEATURED_SPOTS[0], acceptedOn: "2026-12-18", startsOn: "2026-12-20", endsOn: "2027-01-18" }] }));
ok(html.includes(">" + FEATURED_LABEL + "<"), "the Featured label renders on the block");
ok(/not part of the ranking/i.test(html) && /never for sale/i.test(html), "the note renders under the block");
const textOnly = html.replace(/<[^>]*>/g, " ").replace(/ranking/gi, "");
ok(!/wf-score|data-score|data-rank/i.test(html) && !/\bscore\b|#\d|\b\d+(\.\d)?\s*\/\s*10\b|\brank\b/i.test(textOnly), "no score or rank number renders in the block");
ok(html.includes(FEATURED_SPOTS[0].town), "the business's own town renders");

/* 4. The firewall: nothing that scores or orders places imports the registry. */
for (const f of ["lib/wayfindScore.js", "lib/rankPlaces.js", "lib/landing.js", "lib/rails.js", "lib/wayfindAwards.js"]) {
  let src = "";
  try { src = read(f); } catch { continue; }
  ok(!/featuredSpots|FeaturedSpot/.test(src), `${f} does not import the featured registry`);
}

/* 5. Placement: above the ranked list and outside it. */
const page = read("lib/landingPage.js");
const at = page.indexOf("<FeaturedSpot ");
const listAt = page.indexOf('id="wayfind-shortlist"');
ok(at > 0 && listAt > 0 && at < listAt, "the block renders above the ranked list");
// 2026-12-24: the ranked list's cards render through one renderSlot helper
// (own town first, then "Nearby, outside <city>"; scripts/test-landing-own-town-first.mjs).
const mapAt = page.indexOf("firstGroups.map(", listAt);
const slotAt = page.indexOf("const renderSlot = ");
const slotEnd = slotAt > 0 ? page.indexOf("\n  };\n", slotAt) : -1;
ok(mapAt > at && !page.slice(mapAt, mapAt + 1500).includes("FeaturedSpot"), "the block is not inside the ranked list");
ok(slotAt > 0 && slotEnd > slotAt && !page.slice(slotAt, slotEnd).includes("FeaturedSpot"), "the block is not inside a ranked-list card slot");

console.log(`check-featured-spots: ${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
