// Locks batch 4 of the OpenTable links (December 26, 2026: 49 restaurants, owner: "finish the reserve-button work").
// Parses the rows straight out of the SQL file and checks what makes the file safe:
// every id is a numeric OpenTable id, no place and no id appears twice, every evidence link is that id's own
// OpenTable profile, the write is additive, idempotent and limited to places still OPERATIONAL, and none of the
// rows touches a place that already had a verified link or widens the booking robot.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEFAULT_PLACE_ALLOWLIST } from "../lib/bookingAgent/placeAllowlist.js";

const FILE = "supabase/migrations/20261226140000_wf_reserve_platform_links_opentable_batch4.sql";
const sql = readFileSync(new URL("../" + FILE, import.meta.url), "utf8");
const code = sql.split("\n").filter((line) => !line.trim().startsWith("--")).join("\n");
let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };

const ROW = /^\s*\('([A-Za-z0-9_-]{5,200})', '(\d{1,9})', (null|'[a-z0-9-]{1,120}'), '(https:\/\/www\.opentable\.com\/restaurant\/profile\/(\d{1,9}))'\),?$/;
const lines = code.split("\n").filter((line) => /^\s*\('/.test(line));
const rows = lines.map((line) => { const m = ROW.exec(line); return m ? { placeId: m[1], rid: m[2], slug: m[3], evidence: m[4], evidenceRid: m[5] } : null; });

ok(lines.length === 49, "49 value rows (got " + lines.length + ")");
ok(rows.every(Boolean), "every value row has the exact shape: place id, numeric id, slug or null, OpenTable profile link");
ok(new Set(rows.map((r) => r.placeId)).size === 49, "no place appears twice");
ok(new Set(rows.map((r) => r.rid)).size === 49, "no OpenTable id appears twice");
ok(rows.every((r) => r.rid === r.evidenceRid), "each evidence link is that row's own OpenTable profile");
ok(rows.every((r) => r.slug === "null" || !/^'\d+'$/.test(r.slug)), "a slug is a name, never a bare number");
ok((code.match(/\binsert into\b/gi) || []).length === 1 && /insert into public\.wf_reserve_platform_links \(place_id, platform, external_id, external_slug, evidence_url, verified_by, active\)/.test(code), "one insert, into wf_reserve_platform_links only");
ok(/on conflict \(place_id, platform\) do nothing;/.test(code), "idempotent: an existing link is never overwritten");
ok(/join public\.wf_inventory i on i\.place_id = v\.place_id and i\.status = 'OPERATIONAL'/.test(code), "a row is written only for a place still OPERATIONAL in wf_inventory");
ok(!/\b(update|delete|drop|alter|truncate|create)\b/i.test(code), "additive only: no update, delete or schema statement");
ok((code.match(/'claude\.exe OpenTable page check 2026-12-26 batch 4'/g) || []).length === 1, "one verified_by label, so the batch can be reversed as one");
// The four links that were already live, and the one restaurant the booking robot may book, are not in this file.
const EARLIER = ["20261211210000_wf_reserve_platform_links_opentable_batch1.sql", "20261212040000_wf_reserve_platform_links_opentable_batch2.sql", "20261212070000_wf_reserve_platform_links_opentable_batch3.sql"].map((f) => readFileSync(new URL("../supabase/migrations/" + f, import.meta.url), "utf8")).join("\n");
const ALREADY = ["ChIJ3Vyq7WTEwogRA-WDC7Mze2E", "ChIJz8e7TVLEwogRBeybvscHnD4", "ChIJiydUsfPEwogRpCvlFFYLch8", "ChIJb6B8uZx_3YgRjEUVK2NK1wE", ...[...EARLIER.matchAll(/^\s*\('([A-Za-z0-9_-]{5,200})',/gm)].map((m) => m[1])];
ok(ALREADY.length === 213, "positive control: the 4 first links and the 92, 69 and 48 of batches 1 to 3 were read (got " + ALREADY.length + ")");
ok(ALREADY.every((id) => !rows.some((r) => r.placeId === id)), "no row for a place that already had a verified link");
ok(Array.isArray(DEFAULT_PLACE_ALLOWLIST) && DEFAULT_PLACE_ALLOWLIST.length >= 1 && DEFAULT_PLACE_ALLOWLIST.every((id) => !rows.some((r) => r.placeId === id)), "the booking robot's allowlist is untouched by this batch (positive control: the allowlist is not empty)");
// Positive control for the row reader: a known good row parses, a row with a letter in the id does not.
ok(ROW.test("  ('ChIJKQXHdmfDwogRJFCLuT7eJ6I', '280522', null, 'https://www.opentable.com/restaurant/profile/280522'),") && !ROW.test("  ('ChIJKQXHdmfDwogRJFCLuT7eJ6I', '28o522', null, 'https://www.opentable.com/restaurant/profile/280522'),"), "row reader: accepts a good row, rejects a bad id");
ok(!rows.some((r) => r.placeId === "ChIJuUUy4H5Bw4gRGpHX8zKJD9Q"), "Dolce Italia Sarasota is held out: its own site books through SevenRooms");
ok(rows.some((r) => r.placeId === "ChIJB_dnlzgB2YgRexykSbOb_8A" && r.rid === "1421779"), "Ocean Prime Fort Lauderdale carries the id shown on its own website and its OpenTable page (1421779)");

console.log("test-opentable-links-batch4: OK - " + n + " assertions (rows parsed from the SQL file; no network, no database)");
