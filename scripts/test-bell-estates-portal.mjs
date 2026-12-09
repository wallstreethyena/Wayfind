// scripts/test-bell-estates-portal.mjs: the Bell Estates resident portal
// (/bell-estates, owner ask 2026-12-09) keeps residents' information private.
//
// WHAT THIS LOCKS, by running the migration in an isolated in-memory PostgreSQL
// (PGlite; production is never contacted) and acting as real roles:
//   - a unit is claimed only with its code, once, and five wrong tries lock out;
//   - the resident form is required before the wall, requests or settings open,
//     and a form confirmed for a past year locks the member out again;
//   - one resident can never read another resident's name, phone, cars or pets;
//   - claim codes are readable by the board only; a signed-out visitor reads nothing;
//   - an anonymous post stores no account and no name; a named post's label is
//     set by the database, never by the browser;
//   - only the board moderates, frees a unit or edits settings, and the pay
//     link can only be a Stripe payment link.
// And statically: the page is noindex, carries no third-party tags, shows no
// Wayfind footer or mascot, and is not in the sitemap.
//
// auth.uid() and the storage tables are created here because Supabase already
// provides them in production; the migration must not redefine them.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { isGroupPlanPath, scrubGroupPlanTelemetry } from "../lib/groupPlanPrivacy.js";
import { bePayHref, bePhotoName, beValidateProfile, beErrorText, beInsuranceBody, BE_PATH } from "../lib/bellEstates.js";

let count = 0;
const ok = (v, label) => { assert.ok(v, label); count += 1; };
const eq = (a, b, label) => { assert.deepEqual(a, b, label); count += 1; };
const read = (p) => readFile(new URL("../" + p, import.meta.url), "utf8");
const MIGRATION = "supabase/migrations/20261209190000_be_resident_portal.sql";

const db = new PGlite();
try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated, service_role;
    grant execute on function auth.uid() to anon, authenticated, service_role;
    create schema storage;
    create table storage.buckets(id text primary key, name text, public boolean);
    create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text);
    alter table storage.objects enable row level security;
    grant usage on schema storage to authenticated;
    grant select, insert, delete on storage.objects to authenticated;
  `);
  const sql = await read(MIGRATION);
  await db.exec(sql);
  await db.exec(sql); // idempotent: a second apply must not fail or duplicate units
  const sql2 = await read("supabase/migrations/20261209200000_be_requests_board_update.sql");
  await db.exec(sql2);
  await db.exec(sql2);
  count += 1;

  const [alice, bob, mallory, gabe] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  await db.query("insert into auth.users(id) values ($1), ($2), ($3), ($4)", [alice, bob, mallory, gabe]);

  const asUser = async (userId, text, params = []) => {
    await db.exec("begin");
    try {
      await db.exec("set local role authenticated");
      await db.query("select set_config('request.jwt.claim.sub', $1, true)", [userId]);
      const result = await db.query(text, params);
      await db.exec("commit");
      return result;
    } catch (e) { await db.exec("rollback"); throw e; }
  };
  const asAnon = async (text) => {
    await db.exec("begin");
    try { await db.exec("set local role anon"); const r = await db.query(text); await db.exec("commit"); return r; }
    catch (e) { await db.exec("rollback"); throw e; }
  };
  const denied = async (fn, label) => {
    let threw = null;
    try { await fn(); } catch (e) { threw = e; }
    ok(threw, label + " must be refused");
  };
  const code = async (unit) => (await db.query("select invite_code from public.be_units where unit = $1", [unit])).rows[0].invite_code;

  // ── the unit list ─────────────────────────────────────────────────────────
  const units = await db.query("select unit, is_board from public.be_units order by unit");
  eq(units.rows.map((r) => r.unit), ["33", "35", "37", "43", "45", "47", "53", "55", "57"], "the nine units, once each");
  eq(units.rows.filter((r) => r.is_board).map((r) => r.unit), ["55"], "55 is the board seat");
  const codes = (await db.query("select invite_code from public.be_units")).rows.map((r) => r.invite_code);
  eq(new Set(codes).size, 9, "every unit has its own code");
  ok(codes.every((c) => /^[0-9A-F]{10}$/.test(c)), "codes are 10 random characters");

  const open = await asUser(alice, "select * from public.be_open_units()");
  eq(open.rows.map((r) => r.be_open_units), ["33", "35", "37", "43", "45", "47", "53", "57"], "the dropdown lists resident units and leaves 55 out");

  // ── nothing for a signed-out visitor ──────────────────────────────────────
  for (const t of ["be_units", "be_residents", "be_vehicles", "be_pets", "be_posts", "be_comments", "be_requests", "be_settings", "be_admins", "be_claim_fails"]) {
    await denied(() => asAnon(`select * from public.${t}`), "anon select on " + t);
  }
  await denied(() => asAnon("select public.be_whoami()"), "anon be_whoami");
  await denied(() => asAnon("select * from public.be_open_units()"), "anon be_open_units");

  // ── codes are board only ──────────────────────────────────────────────────
  eq((await asUser(alice, "select * from public.be_units")).rows.length, 0, "a signed-in non-board account reads no unit rows, so no codes");

  // ── claiming ──────────────────────────────────────────────────────────────
  eq((await asUser(alice, "select public.be_claim_unit('33', 'WRONGCODE1') as r")).rows[0].r, "be_wrong_code", "a wrong code does not claim");
  eq((await db.query("select claimed_by from public.be_units where unit = '33'")).rows[0].claimed_by, null, "unit 33 is still open after a wrong code");
  const code33 = await code("33");
  eq((await asUser(alice, "select public.be_claim_unit('33', $1) as r", [code33.toLowerCase().replace(/(.{5})/, "$1-")])).rows[0].r, "33", "the right code claims, typed in lower case with a dash");
  await denied(async () => asUser(alice, "select public.be_claim_unit('35', $1)", [await code("35")]), "a second unit for the same account");
  eq((await asUser(bob, "select public.be_claim_unit('33', $1) as r", [code33])).rows[0].r, "be_wrong_code", "a claimed unit cannot be claimed again, even with its code");
  eq((await asUser(bob, "select * from public.be_open_units()")).rows.map((r) => r.be_open_units).includes("33"), false, "a claimed unit leaves the dropdown");

  // Five wrong tries in an hour lock the account out, even with the right code after.
  for (let i = 0; i < 5; i += 1) await asUser(mallory, "select public.be_claim_unit('35', 'AAAAAAAAAA')");
  await denied(async () => asUser(mallory, "select public.be_claim_unit('35', $1)", [await code("35")]), "a sixth try inside the hour");
  eq((await db.query("select claimed_by from public.be_units where unit = '35'")).rows[0].claimed_by, null, "the locked out account claimed nothing");

  // ── the required form gates everything ───────────────────────────────────
  eq((await asUser(alice, "select public.be_whoami() as w")).rows[0].w.is_member, false, "claimed but no form: not a member yet");
  eq((await asUser(alice, "select * from public.be_posts")).rows.length, 0, "no wall before the form");
  await denied(() => asUser(alice, "insert into public.be_posts (body, author_id) values ('hi', $1)", [alice]), "posting before the form");
  await denied(() => asUser(alice, "insert into public.be_requests (kind, body) values ('request', 'fix the gate')"), "a request before the form");
  await denied(() => asUser(bob, "select public.be_save_profile('Bob Stone', '508-555-0100', 'bob@example.com', false, '[]', '[]')"), "the form without a claimed unit");
  await denied(() => asUser(alice, "select public.be_save_profile('Alice Reed', '508-555-0101', 'alice@example.com', true, '[]', '[]')"), "has a pet but no pet type");

  await asUser(alice, "select public.be_save_profile($1, $2, $3, true, $4, $5)", [
    "Alice Reed", "508-555-0101", "Alice@Example.com",
    JSON.stringify([{ make_model: "Honda Accord", color: "Blue", plate: "1abc23" }]), JSON.stringify([{ kind: "Dog" }]),
  ]);
  const who = (await asUser(alice, "select public.be_whoami() as w")).rows[0].w;
  eq([who.unit, who.is_member, who.is_admin, who.has_profile], ["33", true, false, true], "the form makes Alice a member of unit 33");
  const mine = (await asUser(alice, "select * from public.be_residents")).rows;
  eq(mine.length, 1, "Alice reads exactly her own row");
  eq([mine[0].email, mine[0].unit, mine[0].confirmed_year >= 2026], ["alice@example.com", "33", true], "email is stored lower case, unit comes from the claim, the year is stamped");
  eq((await asUser(alice, "select plate from public.be_vehicles")).rows.map((r) => r.plate), ["1ABC23"], "plates are stored upper case");
  // Saving again replaces cars and pets instead of piling up.
  await asUser(alice, "select public.be_save_profile('Alice Reed', '508-555-0101', 'alice@example.com', false, '[]', $1)", [JSON.stringify([{ kind: "Cat" }])]);
  eq((await db.query("select (select count(*) from public.be_vehicles)::int as v, (select count(*) from public.be_pets)::int as p")).rows[0], { v: 0, p: 0 }, "a second save replaces the lists; no pet rows when has_pets is false");
  await asUser(alice, "select public.be_save_profile('Alice Reed', '508-555-0101', 'alice@example.com', true, $1, $2)", [
    JSON.stringify([{ make_model: "Honda Accord", color: "Blue", plate: "1ABC23" }]), JSON.stringify([{ kind: "Dog" }]),
  ]);

  // ── one resident cannot read another ─────────────────────────────────────
  await asUser(bob, "select public.be_claim_unit('35', $1)", [await code("35")]);
  await asUser(bob, "select public.be_save_profile('Bob Stone', '508-555-0100', 'bob@example.com', false, $1, '[]')", [JSON.stringify([{ make_model: "Ford F-150", color: "Black", plate: "BOB 1" }])]);
  for (const t of ["be_residents", "be_vehicles", "be_pets"]) {
    const rows = (await asUser(bob, `select user_id from public.${t}`)).rows;
    ok(rows.every((r) => r.user_id === bob), "Bob reads only his own rows in " + t);
  }
  eq((await asUser(bob, "select * from public.be_residents where user_id = $1", [alice])).rows.length, 0, "Bob cannot read Alice's form by asking for it");

  // ── the wall ──────────────────────────────────────────────────────────────
  const named = (await asUser(alice, "insert into public.be_posts (body, author_id, author_name) values ('Hello neighbors', $1, 'The Governor') returning author_id, author_name", [alice])).rows[0];
  eq([named.author_id, named.author_name], [alice, "Alice Reed, Unit 33"], "the name on a post is set by the database, not the browser");
  const forged = (await asUser(alice, "insert into public.be_posts (body, author_id) values ('as bob', $1) returning author_id, author_name", [bob])).rows[0];
  eq([forged.author_id, forged.author_name], [alice, "Alice Reed, Unit 33"], "posting as someone else is rewritten to the real author");
  const anon = (await asUser(bob, "insert into public.be_posts (body, author_id, author_name) values ('The gate is broken again', null, 'Bob Stone') returning id, author_id, author_name")).rows[0];
  eq([anon.author_id, anon.author_name], [null, null], "an anonymous post stores no account and no name");
  const raw = (await db.query("select to_jsonb(p) as j from public.be_posts p where id = $1", [anon.id])).rows[0].j;
  ok(!JSON.stringify(raw).includes(bob) && !/Bob/.test(JSON.stringify(raw)), "nothing in the stored anonymous row points at its author");
  eq((await asUser(alice, "select count(*)::int as n from public.be_posts")).rows[0].n, 3, "members read the wall");
  eq((await asUser(mallory, "select count(*)::int as n from public.be_posts")).rows[0].n, 0, "a signed-in stranger reads no wall");
  const c = (await asUser(alice, "insert into public.be_comments (post_id, body, author_id) values ($1, 'Thanks for flagging', null) returning author_id, author_name", [anon.id])).rows[0];
  eq([c.author_id, c.author_name], [null, null], "comments can be anonymous too");
  eq((await asUser(alice, "delete from public.be_posts where id = $1 returning id", [anon.id])).rows.length, 0, "a resident cannot remove someone else's anonymous post");
  await denied(() => asUser(alice, "update public.be_posts set body = 'edited' where id = $1", [anon.id]), "editing a post");

  // ── requests ──────────────────────────────────────────────────────────────
  const req = (await asUser(alice, "insert into public.be_requests (kind, body, user_id, unit, status, board_note) values ('insurance', 'Needed by: Rocket', $1, '57', 'done', 'approved') returning *", [alice])).rows[0];
  eq([req.user_id, req.unit, req.status, req.board_note], [alice, "33", "open", null], "a request is stamped with the real sender and unit, and always starts open");
  eq((await asUser(bob, "select * from public.be_requests")).rows.length, 0, "Bob cannot read Alice's request");
  eq((await asUser(alice, "update public.be_requests set status = 'done' where id = $1 returning id", [req.id])).rows.length, 0, "a resident cannot change a request's status");

  // ── settings ──────────────────────────────────────────────────────────────
  await denied(() => asUser(alice, "insert into public.be_settings (key, value) values ('dues_note', 'free for me')"), "a resident editing settings");

  // ── the board ─────────────────────────────────────────────────────────────
  eq((await asUser(gabe, "select public.be_claim_unit('55', $1) as r", [await code("55")])).rows[0].r, "board", "the board code makes a board admin");
  const gw = (await asUser(gabe, "select public.be_whoami() as w")).rows[0].w;
  eq([gw.is_admin, gw.is_member, gw.unit], [true, true, null], "the board is a member with no resident unit and no form");
  eq((await asUser(gabe, "select * from public.be_units")).rows.length, 9, "the board reads the unit list and codes");
  eq((await asUser(gabe, "select * from public.be_residents")).rows.length, 2, "the board reads every resident");
  eq((await asUser(gabe, "select * from public.be_vehicles")).rows.length, 2, "the board reads every vehicle");
  eq((await asUser(gabe, "update public.be_requests set status = 'in_progress', board_note = 'On it' where id = $1 returning status", [req.id])).rows[0].status, "in_progress", "the board updates a request");
  await denied(() => asUser(gabe, "update public.be_requests set body = 'rewritten' where id = $1", [req.id]), "the board rewriting a resident's words");
  await denied(() => asUser(gabe, "update public.be_requests set unit = '57' where id = $1", [req.id]), "the board moving a request to another unit");
  eq((await db.query("select has_table_privilege('authenticated', 'public.be_requests', 'UPDATE') as u")).rows[0].u, true, "the update grant is table level, so the permission contract can see it");
  eq((await db.query("select body, status, board_note from public.be_requests where id = $1", [req.id])).rows[0], { body: "Needed by: Rocket", status: "in_progress", board_note: "On it" }, "after the refused edits the request still holds the resident's words and the board's update");
  eq((await asUser(gabe, "insert into public.be_posts (body, author_id) values ('Snow removal Friday', $1) returning author_name", [gabe])).rows[0].author_name, "Bell Estates Board", "a board post is labelled as the board");
  eq((await asUser(gabe, "delete from public.be_posts where id = $1 returning id", [anon.id])).rows.length, 1, "the board removes a post");
  await asUser(gabe, "insert into public.be_settings (key, value) values ('pay_url', 'https://buy.stripe.com/test_abc123XYZ')");
  await denied(() => asUser(gabe, "update public.be_settings set value = 'https://evil.example/pay' where key = 'pay_url'"), "a pay link that is not a Stripe payment link");
  await denied(() => asUser(gabe, "insert into public.be_settings (key, value) values ('anything', 'x')"), "an unknown setting key");
  eq((await asUser(alice, "select value from public.be_settings where key = 'pay_url'")).rows[0].value, "https://buy.stripe.com/test_abc123XYZ", "members read the pay link");
  eq((await asUser(mallory, "select * from public.be_settings")).rows.length, 0, "a stranger reads no settings");

  // ── wall photos ───────────────────────────────────────────────────────────
  await asUser(alice, "insert into storage.objects (bucket_id, name) values ('be-wall', 'a.jpg')");
  await denied(() => asUser(mallory, "insert into storage.objects (bucket_id, name) values ('be-wall', 'b.jpg')"), "a stranger uploading a wall photo");
  eq((await asUser(mallory, "select * from storage.objects where bucket_id = 'be-wall'")).rows.length, 0, "a stranger reads no wall photo");
  eq((await db.query("select public from storage.buckets where id = 'be-wall'")).rows[0].public, false, "the photo bucket is private");

  // ── freeing a unit ────────────────────────────────────────────────────────
  await denied(() => asUser(alice, "select public.be_release_unit('35')"), "a resident freeing a unit");
  const before = await code("35");
  const fresh = (await asUser(gabe, "select public.be_release_unit('35') as c")).rows[0].c;
  ok(fresh !== before && /^[0-9A-F]{10}$/.test(fresh), "freeing a unit issues a new code");
  eq((await db.query("select count(*)::int as n from public.be_residents where unit = '35'")).rows[0].n, 0, "freeing a unit removes that resident's form");
  eq((await db.query("select count(*)::int as n from public.be_vehicles where user_id = $1", [bob])).rows[0].n, 0, "and their vehicles");
  await denied(() => asUser(gabe, "select public.be_release_unit('55')"), "freeing the board seat");

  // ── the yearly renewal ────────────────────────────────────────────────────
  await db.query("alter table public.be_residents drop constraint be_residents_confirmed_year_check");
  await db.query("update public.be_residents set confirmed_year = confirmed_year - 1 where user_id = $1", [alice]);
  eq((await asUser(alice, "select public.be_whoami() as w")).rows[0].w.is_member, false, "last year's form is not enough this year");
  eq((await asUser(alice, "select count(*)::int as n from public.be_posts")).rows[0].n, 0, "the wall closes until the form is confirmed again");
  await asUser(alice, "select public.be_save_profile('Alice Reed', '508-555-0101', 'alice@example.com', false, '[]', '[]')");
  eq((await asUser(alice, "select public.be_whoami() as w")).rows[0].w.is_member, true, "confirming the form again reopens the portal");

  // ── every table has row level security ───────────────────────────────────
  const rls = await db.query("select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and relname like 'be\\_%' order by relname");
  eq(rls.rows.length, 10, "ten be_ tables");
  ok(rls.rows.every((r) => r.relrowsecurity), "every be_ table has row level security on");
} finally {
  await db.close();
}

// ── pure helpers ─────────────────────────────────────────────────────────────
eq(bePayHref("https://buy.stripe.com/abc123DEF", "43"), "https://buy.stripe.com/abc123DEF?client_reference_id=unit43", "the pay link carries the unit, nothing personal");
for (const bad of ["", null, "http://buy.stripe.com/abc123DEF", "https://buy.stripe.com.evil.io/abc123", "https://evil.io/?https://buy.stripe.com/abc123", "javascript:alert(1)", "https://buy.stripe.com/abc123?x=1"]) {
  eq(bePayHref(bad, "43"), null, "not a pay link: " + bad);
}
eq(bePhotoName({ size: 1000, type: "image/jpeg" }, () => "0b6c4c1e-1111-4222-8333-444455556666"), "0b6c4c1e-1111-4222-8333-444455556666.jpg", "photo names are a random id plus the type");
eq(bePhotoName({ size: 6 * 1024 * 1024, type: "image/jpeg" }), null, "a photo over 5 MB is refused");
eq(bePhotoName({ size: 1000, type: "image/svg+xml" }), null, "an SVG is refused");
const good = { full_name: "Alice Reed", phone: "508-555-0101", email: "alice@example.com", has_pets: false, vehicles: [{ make_model: "Honda Accord", color: "Blue", plate: "1ABC23" }], pets: [] };
eq(beValidateProfile(good), "", "a complete form passes");
ok(beValidateProfile({ ...good, full_name: "Alice" }), "a first name alone is not a full name");
ok(beValidateProfile({ ...good, phone: "555-0101" }), "a phone without area code is refused");
ok(beValidateProfile({ ...good, vehicles: [] }), "no vehicle and no 'I have no vehicle' is refused");
eq(beValidateProfile({ ...good, vehicles: [], no_car: true }), "", "no vehicle is fine when the resident says so");
ok(beValidateProfile({ ...good, has_pets: true, pets: [] }), "a pet needs a type");
ok(!/be_|sql|constraint/i.test(beErrorText({ message: 'new row violates check constraint "be_residents_phone_check"' })), "errors never show database text");
eq(beErrorText({ message: "be_too_many_tries" }).includes("wait an hour"), true, "the lockout explains itself");
eq(beInsuranceBody({ who: "Rocket Mortgage", sendTo: "docs@example.com", notes: "" }), "Needed by: Rocket Mortgage\nSend to: docs@example.com", "the insurance request reads cleanly");

// ── the page is private ──────────────────────────────────────────────────────
eq(BE_PATH, "/bell-estates", "the portal path");
for (const p of ["/bell-estates", "/bell-estates/"]) eq(isGroupPlanPath(p), true, p + " gets no third-party tags");
eq(isGroupPlanPath("/bell-estates-fan-page"), false, "a look-alike path is not swept in");
{
  const safe = scrubGroupPlanTelemetry({ request: { url: "https://www.gowayfind.com/bell-estates", data: { phone: "508-555-0101" }, headers: { cookie: "x" } }, user: { id: "u1" }, extra: { name: "Alice Reed" } });
  ok(!/508-555-0101|Alice Reed|u1/.test(JSON.stringify(safe)), "an error report from the portal carries no resident detail");
}
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const page = strip(await read("app/bell-estates/page.js"));
ok(/robots:\s*\{\s*index:\s*false,\s*follow:\s*false/.test(page), "the page is noindex, nofollow");
ok(/referrer:\s*"no-referrer"/.test(page), "the page sends no referrer");
const veil = strip(await read("app/components/FooterVeil.js"));
ok(/pathname === "\/bell-estates"\)\s*return null/.test(veil), "no Wayfind footer on the portal");
const boo = strip(await read("app/components/BooCompanion.js"));
const rp = boo.match(/const\s+RESERVED_PATHS\s*=\s*\[([^\]]*)\]/);
ok(rp && rp[1].includes('"/group-plans"') && rp[1].includes('"/bell-estates"'), "no Wayfind mascot on the portal");
ok(/<div className="be-root" data-wf-own-theme="bell-estates">/.test(page), "the portal owns its theme, so no Wayfind seasonal decoration draws on it");
{
  const gate = await read("lib/christmasBackdrop.js");
  ok(/SITE_GATE = 'html\[data-wf-xmas="on"\]:not\(:has\(\[data-wf-own-theme\]\)\)/.test(gate), "the seasonal backdrop still steps aside for data-wf-own-theme");
}
const sitemap = strip(await read("app/sitemap.js"));
ok(/SITE_URL/.test(sitemap), "the sitemap probe reads the real file");
ok(!/bell-estates/.test(sitemap), "the portal is not in the sitemap");
const client = strip(await read("app/bell-estates/BellEstatesClient.js"));
ok(/signInWithOAuth\(\{\s*provider/.test(client) && /go\("google"\)/.test(client) && /go\("apple"\)/.test(client), "sign in offers Google and Apple");
ok(!/posthog|fbq\(|gtag\(|logEvent\(/i.test(client), "the portal sends no analytics events");
ok(!/service_role|SERVICE_ROLE/.test(client), "the portal never touches a service key");

console.log(`test-bell-estates-portal: ${count} assertions passed on embedded PostgreSQL and the page source; production was not contacted`);
