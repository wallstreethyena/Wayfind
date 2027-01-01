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
    provider_modified_at timestamptz
  );
`);

const mig = readFileSync(new URL("../supabase/migrations/20270101180000_wf_affiliate_sales_truth.sql", import.meta.url), "utf8");
assert.match(mig, /^-- NOT EXECUTED/m);
await db.exec(`
  insert into public.wf_affiliate_commissions
    (network, action_id, provider, advertiser_name, state, event_at, sale_amount_usd, commission_usd, currency)
  values
    ('viator', 'BR-1460387381', 'viator', 'Viator', 'pending', '2026-10-28T08:29:12Z', 115.00, 9.20, 'USD'),
    ('cj', 'cj-ut-1', 'undercover_tourist', 'Undercover Tourist', 'approved', '2026-12-20T00:00:00Z', 80.00, 6.40, 'USD');
  insert into public.wf_viator_bookings
    (booking_ref, status, attribution_status, confirmed_commission, estimated_commission, gross_booking_value, currency, original_booking_at)
  values
    ('BR-1460387381', 'cancelled', 'unmatched_no_token', 0, 0, 115.00, 'USD', '2026-10-28T08:29:12Z'),
    ('BR-FUTURE', 'confirmed', 'matched', null, null, 90.00, 'USD', '2026-12-28T00:00:00Z');
  update public.wf_viator_bookings
     set matched_click_token = 'wfv_cdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd',
         matched_surface = 'guide'
   where booking_ref = 'BR-FUTURE';
`);

// Apply only inside this throwaway PGlite database, after the stale pending
// row exists, so the migration's guarded update can be observed. Not production.
await db.exec(mig);

const rows = (await db.query(`select action_id, state, commission_usd::text as commission_usd, matched_to_click from public.wf_affiliate_sales order by action_id`)).rows;
const byId = Object.fromEntries(rows.map((r) => [r.action_id, r]));
assert.equal(rows.filter((r) => r.action_id === "BR-1460387381").length, 1, "cancelled booking appears once");
assert.equal(byId["BR-1460387381"].state, "reversed", "feed cancellation wins over the stale pending report");
assert.equal(Number(byId["BR-1460387381"].commission_usd), 0, "cancelled commission is the feed USD 0");
assert.equal(byId["BR-FUTURE"].matched_to_click, true, "matched Viator click token marks the sale matched");
assert.equal(byId["BR-FUTURE"].commission_usd, null, "unknown commission stays null");
assert.equal(byId["cj-ut-1"].state, "approved", "CJ sale stays on the ledger");
const jsSale = resolveViatorSale(
  { network: "viator", action_id: "BR-1460387381", state: "pending", commission_usd: 9.2, sale_amount_usd: 115, currency: "USD", event_at: "2026-10-28T08:29:12Z" },
  { booking_ref: "BR-1460387381", status: "cancelled", attribution_status: "unmatched_no_token", confirmed_commission: 0, estimated_commission: 0, gross_booking_value: 115, currency: "USD" },
);
assert.equal(jsSale.state, byId["BR-1460387381"].state, "the SQL view and the JS ledger agree that the cancellation is reversed");
assert.equal(Number(jsSale.commission_usd), Number(byId["BR-1460387381"].commission_usd), "the SQL view and the JS ledger agree on the cancelled commission");

const stale = (await db.query(`select state, commission_usd::text as commission_usd from public.wf_affiliate_commissions where action_id = 'BR-1460387381'`)).rows[0];
assert.equal(stale.state, "reversed", "the migration also corrects the stale pending commission row inside this fixture database");
assert.equal(Number(stale.commission_usd), 0, "fixture commission row records USD 0 after the cancellation rewrite");

console.log("test-affiliate-sales-view-pglite: OK (view cancellation wins, unknown stays null, matched click counted)");
