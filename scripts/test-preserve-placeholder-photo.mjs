// The leftover venue migration clears five discovery placeholders.
// wf_inventory_preserve_signals used to write every non-null photo_ref back,
// so that update stuck and the replay rolled the whole file back.
// A placeholder may be cleared. A real ref may not.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { isPlaceDiscoveryRef, placeDiscoveryRef } from "../lib/placePhotoServe.js";

const root = new URL("..", import.meta.url);
const read = (rel) => readFileSync(new URL(rel, root), "utf8");
const sql = read("supabase/migrations/20261130183000_leftover_venue_copy.sql");

const start = sql.indexOf("create or replace function public.wf_inventory_preserve_signals()");
const end = sql.indexOf("$$;", start);
assert.ok(start > 0 && end > start, "the pending migration replaces the preserve function");
const fn = sql.slice(start, end + 3);
assert.match(fn, /OLD\.photo_ref !~ '\/photos\/wfplacediscovery\$'/);
assert.match(fn, /NEW\.photo_ref := OLD\.photo_ref/);
assert.match(fn, /array\['price','priceNum','rating','reviews'\]/);
assert.equal(fn.includes("photo_ref := null"), false, "the function does not blank a ref on its own");

const queue = read("supabase/migrations/20260927120325_queue_missing_photo_source_on_inventory_transition.sql");
assert.match(queue, /new\.photo_ref is null/);
assert.match(queue, /old\.photo_ref is null/);
assert.ok(queue.includes("'no-source'"), "a missing photo is queued as no-source");

for (const id of [
  "ChIJ1dJMdEc43YgRmII076Tbhmg",
  "ChIJg2xTwHU53YgRHzUGTNiY3C0",
  "ChIJTcQGrbZA3YgR58vz0mcB0bg",
  "ChIJD9_pa-E-3YgRp7cR-2dXkgw",
  "ChIJ4cz61Mk43YgRV4-NWp80aI4",
]) {
  assert.ok(sql.includes(id), "placeholder clear still names " + id);
}
assert.match(sql, /photo_ref = null/);
assert.match(sql, /photo_ref is null or photo_ref not like '%wfplacediscovery%'/);
assert.match(sql, /if n <> 5 then raise exception 'Lakeland placeholder photos were not hidden/);

const db = new PGlite();
await db.exec(`
  create table public.wf_inventory (
    place_id text primary key,
    photo_ref text,
    signals jsonb
  );
`);
await db.exec(fn);
await db.exec(`
  create trigger wf_inventory_preserve_signals_trg
  before update on public.wf_inventory
  for each row execute function public.wf_inventory_preserve_signals();
`);

const placeholder = placeDiscoveryRef("ChIJ1dJMdEc43YgRmII076Tbhmg");
const realRef = "places/ChIJreal/photos/AbCdEf123";
assert.equal(isPlaceDiscoveryRef(placeholder), true, "the product helper recognises the discovery placeholder");
assert.equal(isPlaceDiscoveryRef(realRef), false, "a real photo ref is not the discovery placeholder");
await db.exec(`
  insert into public.wf_inventory (place_id, photo_ref, signals) values
    ('placeholder', '${placeholder}', '{"rating":4.7,"reviews":12,"priceNum":2}'),
    ('real', '${realRef}', '{"rating":4.2}'),
    ('swap', '${realRef}', '{}');
`);

await db.exec("update public.wf_inventory set photo_ref = null where place_id = 'placeholder'");
await db.exec("update public.wf_inventory set photo_ref = null, signals = '{\"types\":[\"park\"]}' where place_id = 'real'");
await db.exec(`update public.wf_inventory set photo_ref = 'places/ChIJreal/photos/NextRef' where place_id = 'swap'`);

const rows = await db.query("select place_id, photo_ref, signals from public.wf_inventory order by place_id");
const byId = Object.fromEntries(rows.rows.map((r) => [r.place_id, r]));

assert.equal(byId.placeholder.photo_ref, null, "the discovery placeholder can be cleared");
assert.equal(byId.real.photo_ref, realRef, "a real photo ref is restored when a write nulls it");
assert.equal(byId.real.signals.rating, 4.2, "a nulled rating is still carried forward");
assert.equal(byId.real.signals.types[0], "park", "a new signals key still lands");
assert.equal(byId.swap.photo_ref, "places/ChIJreal/photos/NextRef", "a real ref may change to another real ref");
assert.equal(byId.placeholder.signals.priceNum, 2, "clearing a placeholder does not drop an owned price");

await db.close();
console.log("preserve placeholder photo: placeholder clears, real ref and owned signals stay");
