#!/usr/bin/env node
// Fever's Florida catalog (owner, 2026-12-16: "add all of their Florida library to Go
// Wayfind. And that the buttons work and make sure that you place these events in the
// appropriate areas.").
//
// The catalog is split across supabase/migrations/202612161900NN_wf_events_fever_florida_
// catalog_partNN_of_14.sql (the reviewed single file was too large to apply exactly through
// the Supabase connector), each carrying its wf_events rows as a JSON document with its own
// md5, plus 20261216190015_wf_events_fever_florida_ticket_links.sql. This lock reads every
// part and asserts, on the CALL of the real helpers where one exists:
//   1. every row's ticket and event links are exactly https://feverup.com/m/<fever id>,
//      and its event_id and slug end in that same id (the button opens the plan the row
//      describes, never a city page);
//   2. the button the event page and the card draw opens that Fever page through
//      Fever's Impact tracking link (owner 2026-12-18: "Yes, switch them";
//      lib/affiliates.feverOutUrl, locked in scripts/test-fever-impact-link.mjs), and a
//      tap is still counted as an organizer click on feverup.com (planOrganizerClick);
//   3. coordinates sit inside Florida, no date is before December 16, 2026 (the day the
//      plans were read), and every select nights row has its exact days in
//      lib/eventOccurrences.js through lib/eventOccurrencesFever202612.js;
//   4. placement: a row lands on the Christmas page (christmasEventRail) exactly when it
//      is tagged christmas, and on the New Year's Eve page (isNyeCuratedRow) exactly when
//      it is tagged new-years; no Christmas row is an unreviewed twin of a research row;
//   5. copy carries no dashes, adult plans and already listed plans stay out, and the
//      venue photo reference passes the image publication gate.
// The date floor is the collection day, not today: the rows stay valid as they age.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { occurrenceDatesFor } from "../lib/eventOccurrences.js";
import { FEVER_OCCURRENCES_2026_12 } from "../lib/eventOccurrencesFever202612.js";
import { eventDetailTicketAction, curatedToFeedEvent } from "../lib/curatedEvents.js";
import { feverImpactLink } from "../lib/affiliates.js";
import { planOrganizerClick } from "../lib/partnerClick.js";
import { christmasEventRail } from "../lib/christmasIntentRails.js";
import { CHRISTMAS_EVENT_RAIL } from "../lib/christmasDiscoveries2026.js";
import { isNyeCuratedRow } from "../lib/newYearsEve.js";
import { CHRISTMAS_PUBLISHED_RESEARCH } from "../lib/christmasResearch.js";
import { findChristmasTwinCandidates } from "../lib/christmasTwins.js";
import { checkImageRecord } from "../lib/imagePublicationGate.js";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const MIGRATIONS = process.argv[2] || "supabase/migrations";
const FLOOR = "2026-12-16";
const DASH = /[‐-―−-]/;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
// Adult plans and plans Wayfind already lists (static Christmas data or an existing
// wf_events row). None of these may come back as a new Fever row.
const NEVER = ["856566", "570316", "873123", "868152", "325535", "830856", "657470", "657462", "404284", "144087", "788189", "803732", "776890", "625475"];
// The only Fever plan id a row here may share with static data: 301118 is a PAST
// September 19 listing in the owner's August atlas batch; the row here is its 2027 dates.
const STATIC_PAST_OK = new Set(["301118"]);

let checks = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); checks += 1; };

const PART = /^(\d{14})_wf_events_fever_florida_catalog_part(\d{2})_of_(\d{2})\.sql$/;
const LINKS = "20261216190015_wf_events_fever_florida_ticket_links.sql";
const migNames = readdirSync(path.resolve(ROOT, MIGRATIONS));
ok(!migNames.some((n) => /_wf_events_fever_florida_catalog\.sql$/.test(n)), "the never-applied single catalog file is gone (its rows live only in the parts)");
const partNames = migNames.filter((n) => PART.test(n)).sort();
ok(partNames.length >= 2, `catalog parts found (${partNames.length}): probe works`);
const rows = [];
partNames.forEach((name, i) => {
  const [, , num, of] = PART.exec(name);
  ok(Number(num) === i + 1 && Number(of) === partNames.length, `${name}: part ${i + 1} of ${partNames.length}`);
  const sql = readFileSync(path.resolve(ROOT, MIGRATIONS, name), "utf8");
  ok(Buffer.byteLength(sql) <= 45000, `${name}: ${Buffer.byteLength(sql)} bytes, small enough to apply exactly through the connector`);
  const open = sql.indexOf("$fever_rows$");
  const close = sql.indexOf("$fever_rows$", open + 1);
  ok(open > 0 && close > open && sql.indexOf("$fever_rows$", close + 1) === -1, `${name}: one $fever_rows$ document`);
  const raw = sql.slice(open + "$fever_rows$".length, close);
  const md5 = (/IF md5\(raw\) <> '([a-f0-9]{32})' THEN\s+RAISE EXCEPTION/.exec(sql) || [])[1];
  ok(md5 === crypto.createHash("md5").update(raw, "utf8").digest("hex"), `${name}: the md5 the part checks before inserting is its own document's`);
  const part = JSON.parse(raw);
  const declared = Number((/expected constant integer := (\d+);/.exec(sql) || [])[1]);
  ok(Array.isArray(part) && part.length > 0 && declared === part.length, `${name}: declared count ${declared} matches the document (${part.length})`);
  ok(/LOCK TABLE public\.wf_events IN SHARE ROW EXCLUSIVE MODE NOWAIT/.test(sql), `${name}: locks wf_events NOWAIT`);
  ok(/ON CONFLICT \(event_id\) DO NOTHING/.test(sql), `${name}: insert is ON CONFLICT (event_id) DO NOTHING`);
  ok(/RAISE EXCEPTION 'Conflicting catalog events/.test(sql) && /RAISE EXCEPTION 'Fever catalog identity mismatch/.test(sql), `${name}: conflict and identity checks raise`);
  ok(/coalesce\(existing\.end_date, existing\.start_date\) >= DATE '2026-12-16'/.test(sql), `${name}: the link conflict check ignores rows that ended before the collection day`);
  ok(!/^\s*UPDATE\b/im.test(sql), `${name}: a catalog part only inserts`);
  rows.push(...part);
});
ok(rows.length === 297, `the parts carry the reviewed catalog of 297 plans (got ${rows.length})`);
const links = readFileSync(path.resolve(ROOT, MIGRATIONS, LINKS), "utf8");
ok(/WHERE event_id = 'nightgarden-fairchild-2026'\s+AND official_ticket_url = 'https:\/\/thenightgarden\.co\/miami\/'/.test(links), "NightGarden update is guarded on its old link");
ok(/WHERE event_id = 'luminosa-jungle-island-miami-2026'\s+AND official_ticket_url IS NULL/.test(links), "Luminosa update is guarded on an empty link");

const registry = new Map(FEVER_OCCURRENCES_2026_12.map((r) => [r.event_id, r.occurrence_dates]));
ok(registry.size === FEVER_OCCURRENCES_2026_12.length, "registry has one entry per event_id");
const byId = new Map();
const fids = new Set();
for (const row of rows) {
  const fid = String(row.fever_id || "");
  const url = "https://feverup.com/m/" + fid;
  ok(/^\d{5,7}$/.test(fid), `${row.event_id}: fever id is numeric`);
  ok(!fids.has(fid) && !byId.has(row.event_id), `${fid}: appears once`);
  fids.add(fid); byId.set(row.event_id, row);
  ok(!NEVER.includes(fid), `${fid}: adult or already listed plan stays out`);
  // 1. links
  ok(row.official_ticket_url === url && row.official_event_url === url && row.source_url === url, `${row.event_id}: links are ${url}`);
  ok(row.event_id === row.slug && row.event_id.startsWith("fever-") && row.event_id.endsWith("-" + fid), `${row.event_id}: id and slug end in the fever id`);
  ok(row.event_series_id === row.event_id, `${row.event_id}: one series per plan`);
  // 3. place and dates
  ok(Number.isFinite(row.lat) && Number.isFinite(row.lng) && row.lat >= 24.3 && row.lat <= 31.1 && row.lng >= -87.7 && row.lng <= -79.8, `${row.event_id}: coordinates in Florida (${row.lat}, ${row.lng})`);
  ok(ISO.test(row.start_date) && ISO.test(row.end_date) && row.start_date >= FLOOR && row.end_date >= row.start_date, `${row.event_id}: dates ${row.start_date}..${row.end_date} on or after ${FLOOR}`);
  ok(row.year === Number(row.start_date.slice(0, 4)), `${row.event_id}: year matches the first date`);
  ok(row.timezone === (row.city === "Pensacola" ? "America/Chicago" : "America/New_York"), `${row.event_id}: timezone`);
  const days = registry.get(row.event_id);
  if (row.select_nights) {
    ok(Array.isArray(days) && days.length >= 2, `${row.event_id}: select nights row has a registry entry`);
    ok(days.every((d, i) => ISO.test(d) && d >= FLOOR && (i === 0 || d > days[i - 1])), `${row.event_id}: registry days sorted, unique, on or after ${FLOOR}`);
    ok(days[0] === row.start_date && days[days.length - 1] === row.end_date, `${row.event_id}: registry spans start_date..end_date`);
    const served = occurrenceDatesFor({ event_id: row.event_id, start_date: row.start_date, end_date: row.end_date });
    ok(JSON.stringify(served) === JSON.stringify(days), `${row.event_id}: occurrenceDatesFor serves the registry days`);
  } else {
    ok(!days, `${row.event_id}: a single run row has no day list`);
  }
  // 2. the button
  const dbRow = { ...row, event_status: "scheduled", state: "FL", verification_confidence: "high", source_tier: 1 };
  const action = eventDetailTicketAction(dbRow, { today: FLOOR });
  const pageHref = feverImpactLink(url, "florida_event_page");
  ok(action && action.kind === "organizer" && action.href === pageHref, `${row.event_id}: event page button opens ${url} through Fever's Impact link ${pageHref} (got ${action && action.href})`);
  const feed = curatedToFeedEvent(dbRow);
  ok(feed && feed.url === feverImpactLink(url), `${row.event_id}: card button opens ${url} through Fever's Impact link (got ${feed && feed.url})`);
  const click = planOrganizerClick({ href: action.href, locationHost: "gowayfind.com", surface: "florida_event_page", contentId: row.slug, mint: () => "click-test" });
  ok(click && click.ctx.merchant === "feverup.com" && click.ctx.provider === "organizer", `${row.event_id}: tap is counted as a feverup.com organizer click`);
  // 4. placement
  const isXmas = row.tags.includes("christmas");
  const rail = christmasEventRail(dbRow);
  ok(isXmas ? (rail && rail === CHRISTMAS_EVENT_RAIL[row.event_id]) : rail === null, `${row.event_id}: Christmas rail ${rail} matches its tags`);
  const isNye = row.tags.includes("new-years");
  ok(isNyeCuratedRow(dbRow) === isNye, `${row.event_id}: New Year's Eve page placement matches its tags`);
  if (isNye) ok(row.subcategory === "nye" && row.category === "nightlife" && row.start_date <= "2026-12-31" && row.end_date >= "2026-12-31", `${row.event_id}: NYE party is nightlife/nye on Dec 31`);
  // 5. copy and photo
  ok(row.card_hook && row.editorial_summary && !DASH.test(row.card_hook + row.editorial_summary + (row.schedule_note || "")), `${row.event_id}: hook, summary and note are written and carry no dashes`);
  ok(!DASH.test(row.venue), `${row.event_id}: venue name carries no dash`);
  ok(row.price_min === undefined && row.price_max === undefined, `${row.event_id}: no price written`);
  if (row.place_id) {
    ok(row.hero_image === `/api/photo?ref=places%2F${row.place_id}%2Fphotos%2Fwfplacediscovery&w=800` && row.hero_image_kind === "venue", `${row.event_id}: venue photo from its own place id`);
    const gate = checkImageRecord({ event_id: row.event_id, hero_image: row.hero_image, hero_image_kind: "venue", place_id: row.place_id }, { type: "event" });
    ok(gate.ok, `${row.event_id}: image gate ${JSON.stringify(gate.problems)}`);
  } else {
    ok(row.hero_image === null && row.hero_image_kind === null, `${row.event_id}: no place id, no photo (placeholder applies)`);
  }
}
for (const id of registry.keys()) ok(byId.has(id) && byId.get(id).select_nights === true, `${id}: registry entry belongs to a select nights row`);
for (const id of Object.keys(CHRISTMAS_EVENT_RAIL).filter((k) => k.startsWith("fever-"))) ok(byId.has(id), `${id}: Christmas rail entry belongs to a row`);

// Christmas twins: no Fever Christmas row may read as a second card of a research listing
// or of another Fever row, unless reviewed in lib/christmasTwins.js.
const xmas = rows.filter((r) => r.tags.includes("christmas"));
ok(xmas.length >= 30, `Christmas rows present (${xmas.length})`);
const twins = findChristmasTwinCandidates([...CHRISTMAS_PUBLISHED_RESEARCH, ...xmas]).filter((t) => t.a.startsWith("fever-") || t.b.startsWith("fever-"));
ok(twins.length === 0, `no unreviewed Christmas twins: ${twins.map((t) => t.key).join("; ")}`);
// Positive control: the detector still sees the reviewed Fort Myers pair when the review is absent.
const ftm = xmas.filter((r) => /-61414[7]$|-746241$/.test(r.event_id));
ok(ftm.length === 2 && findChristmasTwinCandidates(ftm, { reviewedDistinct: new Set() }).length === 1, "twin detector finds the Fort Myers pair without its review (probe works)");
ok(rows.filter((r) => r.tags.includes("new-years")).length >= 5, "New Year's Eve rows present");

// Static data: no row's plan is already listed in lib/ or data/ (except the past 301118 row).
const staticIds = new Map();
function scan(dir) {
  for (const name of readdirSync(path.join(ROOT, dir))) {
    const rel = path.join(dir, name);
    const st = statSync(path.join(ROOT, rel));
    if (st.isDirectory()) { if (!/place-photos|node_modules/.test(rel)) scan(rel); continue; }
    if (!/\.(js|json)$/.test(name) || rel === "lib/eventOccurrencesFever202612.js") continue;
    const text = readFileSync(path.join(ROOT, rel), "utf8");
    for (const m of text.matchAll(/feverup\.com\/m\/(\d+)/g)) staticIds.set(m[1], rel);
  }
}
scan("lib"); scan("data");
ok(staticIds.has("788189"), "static scan finds a known Fever plan (Luminosa in lib/christmasResearch.js): probe works");
const already = [...fids].filter((fid) => staticIds.has(fid) && !STATIC_PAST_OK.has(fid));
ok(already.length === 0, `no new row repeats a plan in static data: ${already.map((f) => f + " in " + staticIds.get(f)).join(", ")}`);

console.log(`test-fever-florida-catalog: OK, ${checks} checks over ${rows.length} rows (${registry.size} with day lists, ${xmas.length} Christmas)`);
