// Execute the production DDL against a fresh in-memory PostgreSQL, never a
// configured database or the network. CJ corrections are delta fixture rows.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { normalizeCjRecord, normalizeImpactAction } from "../lib/affiliateSales.js";

const db = new PGlite();
const load = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const sql = load("supabase/held-migrations/20261208003700_wf_recommendation_commission_net.sql");
const ids = (kind, n) => kind + "_" + n.toString(16).padStart(32, "0");
const when = "2026-12-05T13:00:00Z";
const early = "2026-12-05T12:00:00Z";
const late = "2026-12-07T16:00:00Z";
let checks = 0;
const eq = (actual, expected, label) => {
  assert.deepEqual(actual, expected, label);
  checks += 1;
};
const rec = (n) => db.query(
  "insert into public.wf_recommendations (rec_id, surface, item_type, item_id) values ($1, 'planner', 'place', $2)",
  [ids("rec", n), "venue-" + n],
);
const clicks = (n, recN = n, network = "cj", provider = network === "cj" ? "undercover_tourist" : "ticketmaster") => db.query(
  `insert into public.wf_affiliate_clicks
     (click_token, client_click_id, network, provider, offer_id, clicked_at, expires_at)
   values ($1, $2, $3, $4, '1', $5, '2026-12-06T12:00:00Z')`,
  [ids("wf", n), ids("rec", recN), network, provider, early],
);
const ledger = (action, n, amount, o = {}) => {
  const {
    network = "cj", order = "order-" + n, advertiser = "merchant-1", currency = "USD",
    tracker = "Sales tracker", state = "approved", token = n, event = when,
    provider = network === "cj" ? "undercover_tourist" : "ticketmaster",
  } = o;
  return db.query(
    `insert into public.wf_affiliate_commissions
       (network, action_id, provider, advertiser_id, action_name, order_ref,
        click_token, state, event_at, commission_usd, currency)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [network, action, provider, advertiser, tracker, order, token == null ? null : ids("wf", token), state, event, amount, currency],
  );
};
const read = async (n) => {
  const data = await db.query(
    `select commission_usd::text as amount, sale_state as state,
            commission_by_state as buckets, partner_clicked, bounce
     from public.wf_recommendation_outcomes where rec_id = $1`,
    [ids("rec", n)],
  );
  return data.rows.map((row) => [row.amount, row.state, row.buckets, row.partner_clicked, row.bounce]);
};

try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create table public.events (device_id text, action text, created_at timestamptz, meta jsonb);
    grant select on public.events to service_role;
  `);
  await db.exec(load("supabase/migrations/20261204223000_wf_affiliate_sales.sql"));
  await db.exec(load("supabase/migrations/20261207123000_wf_recommendations.sql"));
  const columns = () => db.query(
    `select column_name, data_type, numeric_precision, numeric_scale
     from information_schema.columns
     where table_schema = 'public' and table_name = 'wf_recommendation_outcomes'
     order by ordinal_position`,
  );
  const before = await columns();
  await db.exec(sql);
  await db.exec(sql); // deployment retries preserve schema and grants
  const after = await columns();
  eq(after.rows.slice(0, -1), before.rows, "legacy column order, names and types remain stable");
  eq(after.rows.at(-1)?.column_name, "commission_by_state", "append a private state breakdown only");

  for (let n = 1; n <= 22; n++) {
    await rec(n);
    if (n !== 22) await clicks(n, n, [11, 12, 13, 14, 20, 21].includes(n) ? "impact" : "cj");
  }
  const cjFixture = {
    orderId: "order-1", advertiserId: "merchant-1", advertiserName: "Undercover Tourist",
    actionTrackerName: "Sales tracker", eventDate: when, actionStatus: "closed",
  };
  const first = normalizeCjRecord({ ...cjFixture, commissionId: "one-o", original: true,
    pubCommissionAmountUsd: "1.852", shopperId: ids("wf", 1) });
  const refund = normalizeCjRecord({ ...cjFixture, commissionId: "one-c", original: false,
    pubCommissionAmountUsd: "-1.852", shopperId: ids("wf", 1) });
  eq([first.state, refund.state, first.advertiser_id, refund.order_ref, refund.click_token],
    ["approved", "corrected", "merchant-1", "order-1", ids("wf", 1)], "actual CJ delta wire contract");
  for (const row of [first, refund]) {
    await ledger(row.action_id, 1, row.commission_usd, { state: row.state,
      network: row.network, order: row.order_ref, advertiser: row.advertiser_id,
      currency: row.currency, tracker: row.action_name, event: row.event_at, provider: row.provider });
  }
  const current = normalizeImpactAction({ Id: "impact-snapshot", State: "APPROVED",
    ClearedDate: late, EventDate: when, Currency: "CAD", Amount: "19", Payout: "2" });
  eq([current.state, current.currency, current.commission_usd], ["approved", "CAD", null],
    "Impact clearing stays approved commission, not cash received");
  await ledger("two-o", 2, 1.85, { state: "pending" });
  await ledger("two-c", 2, -1.85, { state: "corrected", token: null, event: late });
  await ledger("three-o", 3, 5);
  await ledger("three-c", 3, -2.25, { state: "corrected", token: null, event: late });
  await ledger("four-o", 4, 3.5);
  await ledger("four-o2", 4, 2.5, { order: "another-4" });
  await ledger("four-advertiser-collision", 4, -9, { state: "corrected", advertiser: "merchant-2", token: null });
  await ledger("four-currency-collision", 4, -7, { state: "corrected", currency: "CAD", token: null });
  await ledger("four-tracker-collision", 4, -4, { state: "corrected", tracker: "Non-sale tracker", token: null });
  await ledger("five-late", 5, 8, { event: late });
  await ledger("five-late-adjustment", 5, -8, { state: "corrected", token: null });
  await ledger("six-correction-only", 6, 15, { state: "corrected" });
  await ledger("seven-o", 7, 9, { order: null });
  await ledger("eight-o", 8, 10, { order: "colliding" });
  await ledger("eight-other", 8, 7, { order: "colliding", token: 9 });
  await ledger("eight-c", 8, -3, { order: "colliding", state: "corrected", token: null });
  await ledger("ten-o", 10, 7, { state: "paid" });
  // A repeated click ID may produce multiple tokens, not multiple copies of one action.
  await clicks(100, 10);
  await ledger("eleven-o", 11, 8, { network: "impact" });
  await ledger("eleven-o2", 11, 13, { network: "impact", state: "pending" });
  await ledger("eleven-o3", 11, 5, { network: "impact", state: "paid" });
  await ledger("eleven-o4", 11, 14, { network: "impact", state: "reversed" });
  await ledger("twelve-snapshot", 12, 14, { network: "impact" });
  await db.exec(`update public.wf_affiliate_commissions set state = 'reversed' where network = 'impact' and action_id = 'twelve-snapshot'`);
  await ledger("thirteen-cad", 13, null, { network: "impact", currency: "CAD" });
  await ledger("fourteen-other-provider", 14, 18, { network: "impact", provider: "unrelated" });
  await ledger("fifteen-o", 15, 6, { state: "paid" });
  await ledger("fifteen-uncertain", 15, null, { state: "corrected", token: null });
  await ledger("sixteen-tracker", 16, 3, { tracker: null });
  await ledger("seventeen-o", 17, 11);
  await ledger("seventeen-trackerless", 17, -10, { state: "corrected", tracker: null, token: null });
  await ledger("eighteen-lead", 18, 2, { tracker: "Newsletter lead" });
  await ledger("nineteen-cross-network", 19, 4, { network: "impact" });
  await ledger("twenty-missing-money", 20, null, { network: "impact" });
  await ledger("twenty-known-money", 20, 3, { network: "impact", state: "paid" });
  await ledger("twentyone-other-click", 21, 3, { network: "impact", event: late });
  const money = (n, amount, state, buckets) => read(n).then((rows) => eq(
    rows, [[amount, state, buckets, true, false]], "fixture " + n,
  ));
  await money(1, "0.00", "corrected", { approved: 0 });
  await money(2, "0.00", "corrected", { pending: 0 });
  await money(3, "2.75", "corrected", { approved: 2.75 });
  await money(4, "6.00", "approved", { approved: 6 });
  await money(5, null, null, null);
  await money(6, null, null, null);
  await money(7, null, null, { unresolved: null });
  await money(8, null, null, { unresolved: null });
  await money(9, null, null, { unresolved: null });
  await money(10, "7.00", "paid", { paid: 7 });
  await money(11, "26.00", null, { approved: 8, pending: 13, paid: 5, reversed: 0 });
  await money(12, "0.00", "reversed", { reversed: 0 });
  await money(13, null, "approved", { approved: null });
  await money(14, null, null, null);
  await money(15, null, null, { unresolved: null });
  await money(16, null, null, { unresolved: null });
  await money(17, null, null, { unresolved: null });
  await money(18, "2.00", "approved", { approved: 2 }); // commission, not proof of a booking
  await money(19, null, null, null);
  await money(20, null, null, { approved: null, paid: 3 });
  await money(21, null, null, null);
  eq(await read(22), [[null, null, null, false, true]], "no outcome is still a bounce");
  eq(after.rows.some((r) => /book|purchase/i.test(r.column_name)), false, "no unproven booking claim");

  const { rows: grants } = await db.query(`
    select has_table_privilege('anon', 'public.wf_recommendation_outcomes', 'select') as anon,
           has_table_privilege('authenticated', 'public.wf_recommendation_outcomes', 'select') as authenticated,
           has_table_privilege('service_role', 'public.wf_recommendation_outcomes', 'select') as service,
           'security_invoker=true' = any (reloptions) as invoker
    from pg_class where oid = 'public.wf_recommendation_outcomes'::regclass
  `);
  eq(grants, [{ anon: false, authenticated: false, service: true, invoker: true }], "retain server-only invoker rights");
  await db.exec("set role service_role");
  await money(1, "0.00", "corrected", { approved: 0 });
  await db.exec("reset role");
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    await assert.rejects(read(1), /permission denied/);
    checks += 1;
    await db.exec("reset role");
  }
} finally {
  await db.close();
}
console.log(`test-recommendation-commission-net: OK (${checks} assertions, isolated PGlite only)`);
