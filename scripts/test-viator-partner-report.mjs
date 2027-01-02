// scripts/test-viator-partner-report.mjs — locks the Viator sales ledger
// (lib/viatorPartnerReport.js, scripts/import-viator-partner-report.mjs,
// supabase/migrations/20261207220000_wf_viator_sales_ledger.sql).
//
// Viator's booking feed has no commission field and Viator has no affiliate
// commission API, so Viator's own partner report is imported as-is. This
// proves: amounts come only from the report strings, nothing is estimated
// from a rate, the rows add up to the report's headline payout, the import
// refuses a partial or mismatched report, the migration carries exactly the
// importer's output, and wf_affiliate_sales lists Viator sales.
// Never contacts a network.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import {
  parseViatorMoney,
  viatorReportState,
  normalizeViatorReportRow,
  normalizeViatorReport,
  viatorReportUpsertSql,
} from "../lib/viatorPartnerReport.js";

let checks = 0;
const check = (cond, msg) => { assert.ok(cond, msg); checks += 1; };

// ── 1. Money strings ──────────────────────────────────────────────────────
check(JSON.stringify(parseViatorMoney("USD 13.60")) === JSON.stringify({ currency: "USD", amount: 13.6 }), "USD amount parsed");
check(parseViatorMoney("USD 1,170.00")?.amount === 1170, "thousands separator parsed");
check(parseViatorMoney("Pending") === null, "'Pending' commission stays null");
check(parseViatorMoney("") === null && parseViatorMoney(null) === null && parseViatorMoney(13.6) === null, "non-strings stay null");
check(parseViatorMoney("$13.60") === null, "a bare symbol is not a currency");

// ── 2. State mapping never upgrades ───────────────────────────────────────
check(viatorReportState("CONFIRMED", "PAID") === "approved", "confirmed + paid -> approved");
check(viatorReportState("AMENDED", "RESERVED") === "pending", "reserved -> pending");
check(viatorReportState("CANCELED", "PAID") === "reversed", "cancelled -> reversed");
check(viatorReportState("REJECTED", "") === "reversed", "rejected -> reversed");
check(viatorReportState("PENDING", "PAID") === "pending", "pending stays pending");
check(!["CONFIRMED", "AMENDED", "PENDING"].some((s) => viatorReportState(s, "PAID") === "paid"), "never claims Viator paid Wayfind");

// ── 3. Row normalization ──────────────────────────────────────────────────
const base = { itineraryItemId: 1460333831, bookingDateTime: "2026-10-28T01:26:01Z", travelDate: "2026-10-28", productName: "Myakka State Park E-bike Safari", bookingStatus: "CONFIRMED", totalBookingAmount: "USD 170.00", commission: "USD 13.60", paymentStatus: "PAID" };
const r1 = normalizeViatorReportRow(base, { readAt: "2026-12-07T21:48:00Z" });
check(r1.network === "viator" && r1.action_id === "BR-1460333831" && r1.order_ref === "1460333831", "identity matches the feed's BR-<itinerary id>");
check(r1.sale_amount_usd === 170 && r1.commission_usd === 13.6 && r1.currency === "USD", "amounts copied from the report");
check(r1.event_at === "2026-10-28T01:26:01.000Z" && r1.provider_updated_at === "2026-12-07T21:48:00.000Z", "booking time and read time kept");
const pend = normalizeViatorReportRow({ ...base, commission: "Pending" });
check(pend.commission_usd === null && pend.sale_amount_usd === 170, "unknown commission stays null, never estimated from the sale");
const eur = normalizeViatorReportRow({ ...base, totalBookingAmount: "EUR 150.00", commission: "EUR 12.00" });
check(eur.currency === "EUR" && eur.sale_amount_usd === null && eur.commission_usd === null, "non-USD money never lands in *_usd columns");
const mixed = normalizeViatorReportRow({ ...base, totalBookingAmount: "EUR 150.00" });
check(mixed.sale_amount_usd === null && mixed.commission_usd === null, "mixed currencies are not written as USD");
check(normalizeViatorReportRow({ ...base, itineraryItemId: "x1" }) === null, "row without a numeric itinerary id is refused");
check(normalizeViatorReportRow({ ...base, bookingDateTime: "soon" }) === null, "row without a booking time is refused");

// ── 4. The Dec 7 report: 3 bookings add up to Viator's USD 28.08 ──────────
const fixture = JSON.parse(readFileSync(new URL("./fixtures/viator-partner-report-2026-12-07.json", import.meta.url), "utf8"));
const rep = normalizeViatorReport(fixture, { readAt: "2026-12-07T21:48:00Z" });
check(rep.rows.length === 3 && rep.skipped.length === 0 && rep.declared_count === 3, "all 3 report rows read");
check(rep.totals_match === true && rep.ledger_commission_usd === 28.08, `ledger commission ${rep.ledger_commission_usd} equals the report's 28.08`);
check(rep.rows.map((r) => r.commission_usd).join(",") === "13.6,9.2,5.28", "per-booking commission matches the report");
const withCancel = normalizeViatorReport({ ...fixture, bookings: [...fixture.bookings, { ...base, itineraryItemId: 1, bookingStatus: "CANCELED", commission: "USD 4.00" }], totalBookings: 4 });
check(withCancel.ledger_commission_usd === 28.08, "a reversed booking does not count toward the payout");

// ── 5. The migration carries exactly the importer's output ────────────────
const mig = readFileSync(new URL("../supabase/migrations/20261207220000_wf_viator_sales_ledger.sql", import.meta.url), "utf8");
const sql = viatorReportUpsertSql(rep.rows);
check(mig.includes(sql), "migration backfill == importer output for the Dec 7 report");
check(/check \(network in \('cj', 'impact', 'viator'\)\)/.test(mig), "ledger accepts network 'viator'");
const view = mig.slice(mig.indexOf("create or replace view public.wf_affiliate_sales"));
check(/union all/.test(view) && /from public\.wf_viator_bookings b/.test(view), "sales view lists Viator feed bookings");
check(/not exists \(\s*select 1 from public\.wf_affiliate_commissions c2\s*where c2\.network = 'viator' and c2\.action_id = b\.booking_ref/.test(view), "the Dec 7 view listed a report booking once");
const truth = readFileSync(new URL("../supabase/migrations/20270101180000_wf_affiliate_sales_truth.sql", import.meta.url), "utf8");
check(/full outer join public\.wf_viator_bookings b/.test(truth), "the truth view joins each report row to its feed booking");
check(/b\.status in \('cancelled', 'rejected'\) or c\.state = 'reversed'/.test(truth), "a feed cancellation wins over a stale pending report row");
check(!/\*\s*0\.0?8|0\.08\s*\*/.test(view), "view never estimates commission from a rate");
check(/security_invoker = true/.test(view) && /revoke all on table public\.wf_affiliate_sales from public, anon, authenticated/.test(mig), "view stays service-role only");

// ── 6. The importer refuses partial or mismatched reports ─────────────────
const dir = mkdtempSync(join(tmpdir(), "viator-report-"));
const run = (body) => {
  const f = join(dir, "r.json");
  writeFileSync(f, JSON.stringify(body));
  return spawnSync(process.execPath, [new URL("./import-viator-partner-report.mjs", import.meta.url).pathname, f, "2026-12-07T21:48:00Z"], { encoding: "utf8" });
};
const ok = run(fixture);
check(ok.status === 0 && ok.stdout.trim() === sql.trim(), "importer prints the reviewed SQL for a complete report");
const wrongTotal = run({ ...fixture, estimatedCommissionPayout: "USD 30.00" });
check(wrongTotal.status === 1 && /report says/.test(wrongTotal.stderr), "rows that do not add up to the payout are refused");
const partial = run({ ...fixture, totalBookings: 5 });
check(partial.status === 1 && /read every page/.test(partial.stderr), "a partial page is refused");
const bad = run({ ...fixture, bookings: [...fixture.bookings, { itineraryItemId: "?" }] });
check(bad.status === 1 && /unreadable/.test(bad.stderr), "an unreadable row is refused");

console.log(`test-viator-partner-report: OK (${checks} checks)`);
