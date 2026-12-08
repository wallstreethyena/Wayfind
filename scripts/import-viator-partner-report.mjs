#!/usr/bin/env node
// scripts/import-viator-partner-report.mjs — prints the reviewed-migration SQL
// that loads a saved Viator partner booking report into the sales ledger.
//
//   node scripts/import-viator-partner-report.mjs <report.json> <read-at-iso>
//
// The report JSON is the body behind partners.viator.com > Performance >
// Bookings ({ bookings: [...], estimatedCommissionPayout }). Viator has no
// affiliate commission API, so this is how commission figures reach Wayfind.
// Exits non-zero when a row cannot be read or the rows do not add up to the
// report's own headline payout, so a partial import never ships.
import { readFileSync } from "node:fs";
import { normalizeViatorReport, viatorReportUpsertSql } from "../lib/viatorPartnerReport.js";

const [file, readAt] = process.argv.slice(2);
if (!file || !readAt || !Number.isFinite(Date.parse(readAt))) {
  console.error("usage: import-viator-partner-report.mjs <report.json> <read-at-iso>");
  process.exit(2);
}
const body = JSON.parse(readFileSync(file, "utf8"));
const r = normalizeViatorReport(body, { readAt });
if (r.skipped.length) {
  console.error(`unreadable report rows at index ${r.skipped.join(", ")}`);
  process.exit(1);
}
if (r.declared_count !== null && r.declared_count !== r.rows.length) {
  console.error(`report says ${r.declared_count} bookings but holds ${r.rows.length} rows (read every page)`);
  process.exit(1);
}
if (r.totals_match === false) {
  console.error(`rows add up to USD ${r.ledger_commission_usd.toFixed(2)}, report says ${r.reported_total.currency} ${r.reported_total.amount.toFixed(2)}`);
  process.exit(1);
}
process.stdout.write(viatorReportUpsertSql(r.rows) + "\n");
