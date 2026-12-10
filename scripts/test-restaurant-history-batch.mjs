#!/usr/bin/env node
// scripts/test-restaurant-history-batch.mjs
//
// Owner request (Gabe, 2026-12-10): six Gulf Coast restaurants carry sourced
// history and insider tips on their place pages. The place page renders ONLY
// the explicit `history`, `insiderTips` and `editorialSources` card fields,
// never the older research fields (`verifiedStory`, `insiderMove`), which on
// many cards hold research notes or dated seasonal detail.
import { readFileSync } from "node:fs";
import { atlasPlaceFor } from "../lib/atlasPlaceAllowlist.js";

let n = 0; const fails = [];
const ok = (c, m) => { n++; if (!c) fails.push(m); };

const DASH = /[\u2014\u2013]/;
// Positive control: the dash check really catches a dash.
ok(DASH.test("before \u2014 after") && DASH.test("1963\u20132016"), "the dash check catches em and en dashes");

const BATCH = {
  "ChIJKQXHdmfDwogRJFCLuT7eJ6I": "Bern's Steak House",
  "ChIJx-U-VRFAw4gR7HuX82hYW8w": "Marina Jack",
  "ChIJ38CBz8Vqw4gRg0oFYUGBU_s": "Dry Dock Waterfront Grill",
  "ChIJm_sXnTj5wogRdsFOovTLNSs": "Salt Rock Grill",
  "ChIJXcmR7Qk824gRBAZE-WEmS3o": "Doc Ford's",
  "ChIJtRAj3gk824gRS2InArHtwMM": "Dixie Fish",
};
for (const [id, name] of Object.entries(BATCH)) {
  const p = atlasPlaceFor(id);
  ok(p && String(p.name).includes(name), `${name}: resolves to its card`);
  if (!p) continue;
  ok(typeof p.history === "string" && p.history.length > 60, `${name}: has a history paragraph`);
  ok(Array.isArray(p.insiderTips) && p.insiderTips.length >= 2, `${name}: has at least two insider tips`);
  ok(Array.isArray(p.editorialSources) && p.editorialSources.length >= 1 && p.editorialSources.every((s) => /^https:\/\//.test(s.url) && s.name), `${name}: every editorial source has a name and an https link`);
  ok(p.lastVerified === "2026-12-10", `${name}: carries its check date`);
  const copy = [p.history, ...p.insiderTips].join(" ");
  ok(!DASH.test(copy), `${name}: history and tips use no dashes (owner copy rule)`);
}

// A card without the explicit fields gets nothing: no borrowing of old fields.
const other = atlasPlaceFor("ChIJlXJqE9k_w4gRySJ2BPEXcR0"); // Asolo Repertory Theatre
ok(other && !other.history && other.insiderTips.length === 0 && other.editorialSources.length === 0, "a card without the explicit fields shows no history, tips or sources");

const page = readFileSync(new URL("../lib/placePage.js", import.meta.url), "utf8");
ok(/data-place-history/.test(page) && /\{p\.history\}/.test(page), "place page renders The history from p.history");
ok(/data-place-insider-tips/.test(page) && /p\.insiderTips\.map/.test(page), "place page renders the insider tips list");
ok(/data-place-editorial-sources/.test(page) && /rel="noopener nofollow"/.test(page), "place page links editorial sources with nofollow");
ok(!/verifiedStory|insiderMove/.test(page), "place page never reads the old research fields");

if (fails.length) { console.error(`test-restaurant-history-batch: FAIL — ${fails.length}/${n}`); for (const f of fails) console.error("  - " + f); process.exit(1); }
console.log(`test-restaurant-history-batch: OK — ${n} assertions`);
