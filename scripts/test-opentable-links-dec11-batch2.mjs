// Locks batch 2 of the December 11, 2026 OpenTable links (69 restaurants, owner: "once that is done get more").
// Parses the rows straight out of the SQL file and checks what makes the file safe:
// every id is a numeric OpenTable id, no place and no id appears twice, every evidence link is that id's own
// OpenTable profile, the write is additive, idempotent and limited to places still OPERATIONAL, and none of the
// rows touches a place that already had a verified link or widens the booking robot.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEFAULT_PLACE_ALLOWLIST } from "../lib/bookingAgent/placeAllowlist.js";

const FILE = "supabase/migrations/20261212040000_wf_reserve_platform_links_opentable_batch2.sql";
const sql = readFileSync(new URL("../" + FILE, import.meta.url), "utf8");
const code = sql.split("\n").filter((line) => !line.trim().startsWith("--")).join("\n");
let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };

const ROW = /^\s*\('([A-Za-z0-9_-]{5,200})', '(\d{1,9})', (null|'[a-z0-9-]{1,120}'), '(https:\/\/www\.opentable\.com\/restaurant\/profile\/(\d{1,9}))'\),?$/;
const lines = code.split("\n").filter((line) => /^\s*\('/.test(line));
const rows = lines.map((line) => { const m = ROW.exec(line); return m ? { placeId: m[1], rid: m[2], slug: m[3], evidence: m[4], evidenceRid: m[5] } : null; });

ok(lines.length === 69, "69 value rows (got " + lines.length + ")");
ok(rows.every(Boolean), "every value row has the exact shape: place id, numeric id, slug or null, OpenTable profile link");
ok(new Set(rows.map((r) => r.placeId)).size === 69, "no place appears twice");
ok(new Set(rows.map((r) => r.rid)).size === 69, "no OpenTable id appears twice");
ok(rows.every((r) => r.rid === r.evidenceRid), "each evidence link is that row's own OpenTable profile");
ok(rows.every((r) => r.slug === "null" || !/^'\d+'$/.test(r.slug)), "a slug is a name, never a bare number");
ok((code.match(/\binsert into\b/gi) || []).length === 1 && /insert into public\.wf_reserve_platform_links \(place_id, platform, external_id, external_slug, evidence_url, verified_by, active\)/.test(code), "one insert, into wf_reserve_platform_links only");
ok(/on conflict \(place_id, platform\) do nothing;/.test(code), "idempotent: an existing link is never overwritten");
ok(/join public\.wf_inventory i on i\.place_id = v\.place_id and i\.status = 'OPERATIONAL'/.test(code), "a row is written only for a place still OPERATIONAL in wf_inventory");
ok(!/\b(update|delete|drop|alter|truncate|create)\b/i.test(code), "additive only: no update, delete or schema statement");
ok((code.match(/'claude\.exe OpenTable page check 2026-12-11 batch 2'/g) || []).length === 1, "one verified_by label, so the batch can be reversed as one");
// The four links that were already live, and the one restaurant the booking robot may book, are not in this file.
const BATCH1 = readFileSync(new URL("../supabase/migrations/20261211210000_wf_reserve_platform_links_opentable_batch1.sql", import.meta.url), "utf8");
const ALREADY = ["ChIJ3Vyq7WTEwogRA-WDC7Mze2E", "ChIJz8e7TVLEwogRBeybvscHnD4", "ChIJiydUsfPEwogRpCvlFFYLch8", "ChIJb6B8uZx_3YgRjEUVK2NK1wE", ...[...BATCH1.matchAll(/^\s*\('([A-Za-z0-9_-]{5,200})',/gm)].map((m) => m[1])];
ok(ALREADY.length === 96, "positive control: the 4 first links and the 92 of batch 1 were read (got " + ALREADY.length + ")");
ok(ALREADY.every((id) => !rows.some((r) => r.placeId === id)), "no row for a place that already had a verified link");
ok(Array.isArray(DEFAULT_PLACE_ALLOWLIST) && DEFAULT_PLACE_ALLOWLIST.length >= 1 && DEFAULT_PLACE_ALLOWLIST.every((id) => !rows.some((r) => r.placeId === id)), "the booking robot's allowlist is untouched by this batch (positive control: the allowlist is not empty)");
// Positive control for the row reader: a known good row parses, a row with a letter in the id does not.
ok(ROW.test("  ('ChIJKQXHdmfDwogRJFCLuT7eJ6I', '280522', null, 'https://www.opentable.com/restaurant/profile/280522'),") && !ROW.test("  ('ChIJKQXHdmfDwogRJFCLuT7eJ6I', '28o522', null, 'https://www.opentable.com/restaurant/profile/280522'),"), "row reader: accepts a good row, rejects a bad id");
ok(rows.some((r) => r.placeId === "ChIJaTQEjpFqw4gRnHJU2Klfw0o" && r.rid === "16720"), "Columbia Restaurant Sarasota carries the id read from its own page (16720)");

console.log("test-opentable-links-dec11-batch2: OK - " + n + " assertions (rows parsed from the SQL file; no network, no database)");
