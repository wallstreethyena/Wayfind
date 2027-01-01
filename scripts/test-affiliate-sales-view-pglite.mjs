#!/usr/bin/env node
// Hermetic PGlite proof of wf_affiliate_sales after the truth migration.
// Local in-memory Postgres only. Never connects to live or production Supabase.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { resolveViatorSale } from "../lib/affiliateSalesLedger.js";

const db = new PGlite();
await db.exec(`
  create role anon;
  create role authenticated;
  create role service_role;
`);
await db.exec(`
  create table public.wf_affiliate_clicks (
    click_token text primary key,
    surface text,
    content_id text,
    page text,
    offer_id text,
    clicked_at timestamptz,
    expires_at timestamptz
  );
  create table public.wf_viator_clicks (
    click_token text primary key,
    offer_id text,
    clicked_at timestamptz
  );
  create table public.wf_affiliate_commissions (
    network text not null,
    action_id text not null,
    provider text,
    advertiser_name text,
    sub_id text,
    click_token text,
    state text not null,
    event_at timestamptz not null,
    posted_at timestamptz,
    sale_amount_usd numeric(12,2),
    commission_usd numeric(12,2),
    currency text,
    last_seen_at timestamptz,
    provider_updated_at timestamptz,
    primary key (network, action_id)
  );
  create table public.wf_viator_bookings (
    booking_ref text primary key,
    status text not null,
    product_code text,
    attribution_status text,
    matched_click_token text,
    matched_surface text,
    matched_content_id text,
    matched_page_key text,
    matched_offer_id text,
    gross_booking_value numeric(12,2),
    estimated_commission numeric(12,2),
    confirmed_commission numeric(12,2),
    currency text,
    original_booking_at timestamptz,
    transaction_at timestamptz,
    provider_modified_at timestamptz,
    cancellation_at timestamptz
  );
`);

const mig = readFileSync(new URL("../supabase/migrations/20270101180000_wf_affiliate_sales_truth.sql", import.meta.url), "utf8");
assert.match(mig, /^-- NOT EXECUTED/m);
await db.exec(`
  insert into public.wf_affiliate_commissions
    (network, action_id, provider, advertiser_name, state, event_at, sale_amount_usd, commission_usd, currency, click_token, provider_updated_at)
  values
    ('viator', 'BR-1460387381', 'viator', 'Viator', 'pending', '2026-10-28T08:29:12Z', 115.00, 9.20, 'USD', null, '2026-12-07T21:48:00Z'),
    ('viator', 'BR-KNOWN', 'viator', 'Viator', 'approved', '2026-10-28T00:00:00Z', 66.00, 5.28, 'USD', null, '2026-12-07T21:48:00Z'),
    ('viator', 'BR-TOKEN', 'viator', 'Viator', 'approved', '2026-10-28T00:00:00Z', 50.00, 5.00, 'USD', 'wfv_cdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd', '2026-12-07T21:48:00Z'),
    ('viator', 'BR-STILL', 'viator', 'Viator', 'pending', '2026-10-28T08:29:12Z', 115.00, 9.20, 'USD', null, '2026-12-07T21:48:00Z'),
    ('cj', 'cj-ut-1', 'undercover_tourist', 'Undercover Tourist', 'approved', '2026-12-20T00:00:00Z', 80.00, 6.40, 'USD', 'wf_abababababababababababababababab', null);
  insert into public.wf_viator_clicks (click_token, offer_id, clicked_at)
  values
    ('wfv_cdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd', '136885P3', '2026-12-27T00:00:00Z'),
    ('wfv_eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee', 'OTHER', '2026-12-27T00:00:00Z'),
    ('wfv_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'OFFER-A', '2026-12-27T00:00:00Z');
  insert into public.wf_viator_bookings
    (booking_ref, status, product_code, attribution_status, matched_click_token, matched_offer_id, confirmed_commission, estimated_commission, gross_booking_value, currency, original_booking_at, cancellation_at)
  values
    ('BR-1460387381', 'cancelled', '108117P1', 'unmatched_no_token', null, null, 0, 0, 115.00, 'USD', '2026-10-28T08:29:12Z', '2026-12-17T14:37:09Z'),
    ('BR-KNOWN', 'unknown', 'SKU-A', 'unmatched_no_token', null, null, null, null, 66.00, 'USD', '2026-10-28T00:00:00Z', null),
    ('BR-TOKEN', 'confirmed', '136885P3', 'matched', 'wfv_eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee', '136885P3', 5, 5, 50.00, 'USD', '2026-10-28T00:00:00Z', null),
    ('BR-FUTURE', 'confirmed', '136885P3', 'matched', 'wfv_cdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd', '136885P3', null, null, 90.00, 'USD', '2026-12-28T00:00:00Z', null),
    ('BR-STILL', 'confirmed', '108117P1', 'unmatched_no_token', null, null, 9.20, 9.20, 115.00, 'USD', '2026-10-28T08:29:12Z', null),
    ('BR-CROSS', 'confirmed', 'PRODUCT-B', 'matched', 'wfv_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'OFFER-A', 4, 4, 40.00, 'USD', '2026-12-28T00:00:00Z', null);
  update public.wf_viator_bookings
     set matched_surface = 'guide'
   where booking_ref in ('BR-FUTURE', 'BR-TOKEN');
`);

// Apply only inside this throwaway PGlite database. Not production.
await db.exec(mig);

const rows = (await db.query(`select action_id, state, commission_usd::text as commission_usd, matched_to_click from public.wf_affiliate_sales order by action_id`)).rows;
const byId = Object.fromEntries(rows.map((r) => [r.action_id, r]));
assert.equal(rows.filter((r) => r.action_id === "BR-1460387381").length, 1, "cancelled booking appears once");
assert.equal(byId["BR-1460387381"].state, "reversed", "feed cancellation wins over the stale pending report");
assert.equal(Number(byId["BR-1460387381"].commission_usd), 0, "cancelled commission is the feed USD 0");
assert.equal(byId["BR-KNOWN"].state, "approved", "unknown feed status keeps the known report row");
assert.equal(Number(byId["BR-KNOWN"].commission_usd), 5.28, "unknown feed status keeps the known report commission");
assert.equal(byId["BR-FUTURE"].matched_to_click, true, "joined click with the same offer marks the sale matched");
assert.equal(byId["BR-FUTURE"].commission_usd, null, "unknown commission stays null");
assert.equal(byId["BR-TOKEN"].matched_to_click, false, "a token whose joined click is a different offer is not matched");
assert.equal(byId["BR-CROSS"].matched_to_click, false, "a click on offer A does not match a booking of product B");
assert.equal(byId["cj-ut-1"].matched_to_click, false, "a CJ token with no stored click join is not matched");
assert.equal(byId["cj-ut-1"].state, "approved", "CJ sale stays on the ledger");

const jsSale = resolveViatorSale(
  { network: "viator", action_id: "BR-1460387381", state: "pending", commission_usd: 9.2, sale_amount_usd: 115, currency: "USD", event_at: "2026-10-28T08:29:12Z" },
  { booking_ref: "BR-1460387381", status: "cancelled", attribution_status: "unmatched_no_token", confirmed_commission: 0, estimated_commission: 0, gross_booking_value: 115, currency: "USD" },
);
assert.equal(jsSale.state, byId["BR-1460387381"].state, "the SQL view and the JS ledger agree that the cancellation is reversed");
assert.equal(Number(jsSale.commission_usd), Number(byId["BR-1460387381"].commission_usd), "the SQL view and the JS ledger agree on the cancelled commission");

const jsKnown = resolveViatorSale(
  { network: "viator", action_id: "BR-KNOWN", state: "approved", commission_usd: 5.28, sale_amount_usd: 66, currency: "USD", event_at: "2026-10-28T00:00:00Z" },
  { booking_ref: "BR-KNOWN", status: "unknown", currency: "USD" },
);
assert.equal(jsKnown.state, byId["BR-KNOWN"].state, "JS and SQL both keep the report when the feed status is unknown");

const jsMismatch = resolveViatorSale(
  null,
  { booking_ref: "BR-TOKEN", status: "confirmed", attribution_status: "matched", matched_click_token: "wfv_eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee", matched_offer_id: "136885P3", product_code: "136885P3", currency: "USD" },
  { click_token: "wfv_eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee", offer_id: "OTHER" },
);
assert.equal(jsMismatch.matched_to_click, false, "JS does not match a joined click for a different offer");
assert.equal(byId["BR-TOKEN"].matched_to_click, Boolean(jsMismatch.matched_to_click), "SQL and JS agree that a different offer is not a match");
const jsCross = resolveViatorSale(
  null,
  { booking_ref: "BR-CROSS", status: "confirmed", attribution_status: "matched", matched_click_token: "wfv_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", matched_offer_id: "OFFER-A", product_code: "PRODUCT-B", currency: "USD" },
  { click_token: "wfv_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", offer_id: "OFFER-A" },
);
assert.equal(jsCross.matched_to_click, false, "JS does not treat a cross-sell click as the booked product");
assert.equal(byId["BR-CROSS"].matched_to_click, jsCross.matched_to_click, "SQL and JS agree that offer A is not booked product B");

const stale = (await db.query(`select state, commission_usd::text as commission_usd from public.wf_affiliate_commissions where action_id = 'BR-1460387381'`)).rows[0];
assert.equal(stale.state, "reversed", "the migration corrects the stale pending commission row when the feed cancellation is present");
assert.equal(Number(stale.commission_usd), 0, "fixture commission row records USD 0 after the cancellation rewrite");
const still = (await db.query(`select state, commission_usd::text as commission_usd from public.wf_affiliate_commissions where action_id = 'BR-STILL'`)).rows[0];
assert.equal(still.state, "pending", "a pending report stays pending when the feed booking is still confirmed");
assert.equal(Number(still.commission_usd), 9.2, "a confirmed feed booking does not zero the report commission");

const held = new PGlite();
await held.exec(`
  create role anon; create role authenticated; create role service_role;
  create table public.wf_affiliate_clicks (click_token text primary key, surface text, content_id text, page text, offer_id text, clicked_at timestamptz, expires_at timestamptz);
  create table public.wf_viator_clicks (click_token text primary key, offer_id text, clicked_at timestamptz);
  create table public.wf_affiliate_commissions (
    network text not null, action_id text not null, provider text, advertiser_name text, sub_id text, click_token text,
    state text not null, event_at timestamptz not null, posted_at timestamptz, sale_amount_usd numeric(12,2),
    commission_usd numeric(12,2), currency text, last_seen_at timestamptz, provider_updated_at timestamptz,
    primary key (network, action_id)
  );
  create table public.wf_viator_bookings (
    booking_ref text primary key, status text not null, product_code text, attribution_status text, matched_click_token text,
    matched_surface text, matched_content_id text, matched_page_key text, matched_offer_id text,
    gross_booking_value numeric(12,2), estimated_commission numeric(12,2), confirmed_commission numeric(12,2),
    currency text, original_booking_at timestamptz, transaction_at timestamptz, provider_modified_at timestamptz, cancellation_at timestamptz
  );
  insert into public.wf_affiliate_commissions
    (network, action_id, provider, state, event_at, sale_amount_usd, commission_usd, currency, provider_updated_at)
  values ('viator', 'BR-1460387381', 'viator', 'pending', '2026-10-28T08:29:12Z', 115, 9.20, 'USD', '2026-12-07T21:48:00Z');
  insert into public.wf_viator_bookings
    (booking_ref, status, confirmed_commission, estimated_commission, gross_booking_value, currency, original_booking_at)
  values ('BR-1460387381', 'confirmed', 9.20, 9.20, 115, 'USD', '2026-10-28T08:29:12Z');
`);
await held.exec(mig);
const heldRow = (await held.query(`select state, commission_usd::text as commission_usd from public.wf_affiliate_commissions where action_id = 'BR-1460387381'`)).rows[0];
assert.equal(heldRow.state, "pending", "the stale-row rewrite does not run when the feed booking is still confirmed");
assert.equal(Number(heldRow.commission_usd), 9.2, "a confirmed booking keeps the report commission");

console.log("test-affiliate-sales-view-pglite: OK (cancellation predicates, unknown feed keeps report, click join and same offer)");
