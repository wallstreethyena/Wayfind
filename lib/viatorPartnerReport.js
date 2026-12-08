// lib/viatorPartnerReport.js — turns rows of Viator's own partner booking
// report (partners.viator.com > Performance > Bookings, the data behind its
// "Estimated Commission Payout") into wf_affiliate_commissions rows, so
// Wayfind's sales ledger (view wf_affiliate_sales) carries every Viator sale
// with the amount and commission Viator itself reports.
//
// Why this exists: Viator's booking feed (/partner/bookings/modified-since,
// lib/viatorBookings.js) carries a booking's price but no commission field,
// and Viator offers affiliates no commission API. The partner report is the
// only source of the commission figure, so it is imported as-is.
//
// HONESTY INVARIANTS
// - Amounts come only from the report's own strings ("USD 13.60"). A missing
//   or unreadable amount stays null; nothing is computed from a rate.
// - Amounts in a currency other than USD are never written into the *_usd
//   columns; the row keeps its currency and its money stays null.
// - Report status is mapped to the ledger state without upgrading it:
//   cancelled/rejected -> reversed, customer paid -> approved, else pending.
//   "paid" is never used: the report shows the traveler's payment, not
//   Viator's payout to Wayfind.

const MONEY_RX = /^([A-Z]{3})\s+(-?\d{1,9}(?:\.\d{1,2})?)$/;

export const VIATOR_REPORT_NETWORK = "viator";
export const VIATOR_REPORT_PROVIDER = "viator";

/** "USD 13.60" -> { currency: "USD", amount: 13.6 }; anything else -> null. */
export function parseViatorMoney(v) {
  if (typeof v !== "string") return null;
  const m = MONEY_RX.exec(v.trim().replace(/,/g, ""));
  if (!m) return null;
  const amount = Math.round(Number(m[2]) * 100) / 100;
  if (!Number.isFinite(amount)) return null;
  return { currency: m[1], amount };
}

/** Report status + payment status -> wf_affiliate_commissions.state. */
export function viatorReportState(bookingStatus, paymentStatus) {
  const s = String(bookingStatus || "").trim().toUpperCase();
  const p = String(paymentStatus || "").trim().toUpperCase();
  if (["CANCELED", "CANCELLED", "REJECTED"].includes(s)) return "reversed";
  if (p === "PAID" && ["CONFIRMED", "AMENDED"].includes(s)) return "approved";
  return "pending";
}

function cleanIso(v) {
  if (typeof v !== "string" || !v.trim()) return null;
  const ms = Date.parse(v.trim());
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

/**
 * One report row -> one wf_affiliate_commissions row, or null when the row
 * has no usable booking identity or booking time.
 * `readAt` is when the report was read (provider_updated_at).
 */
export function normalizeViatorReportRow(row, { readAt } = {}) {
  if (!row || typeof row !== "object") return null;
  const id = String(row.itineraryItemId ?? "").trim();
  if (!/^\d{1,18}$/.test(id)) return null;
  const eventAt = cleanIso(row.bookingDateTime);
  if (!eventAt) return null;

  const total = parseViatorMoney(row.totalBookingAmount);
  const commission = parseViatorMoney(row.commission);
  const currency = total?.currency || commission?.currency || null;
  const mixed = Boolean(total && commission && total.currency !== commission.currency);
  const usd = currency === "USD" && !mixed;

  const productName = typeof row.productName === "string" ? row.productName.trim().slice(0, 200) : null;

  return {
    network: VIATOR_REPORT_NETWORK,
    // Same identity the booking feed uses ("BR-" + itinerary item id), so a
    // feed row and its report row are one sale.
    action_id: `BR-${id}`,
    provider: VIATOR_REPORT_PROVIDER,
    advertiser_id: null,
    advertiser_name: "Viator",
    action_name: productName || null,
    order_ref: id,
    sub_id: null,
    click_token: null,
    state: viatorReportState(row.bookingStatus, row.paymentStatus),
    event_at: eventAt,
    posted_at: null,
    locked_at: null,
    sale_amount_usd: usd && total ? total.amount : null,
    commission_usd: usd && commission ? commission.amount : null,
    currency: currency || "USD",
    currency_known: Boolean(currency),
    provider_updated_at: cleanIso(readAt) || null,
    report_booking_status: String(row.bookingStatus || "").trim().toUpperCase() || null,
    report_payment_status: String(row.paymentStatus || "").trim().toUpperCase() || null,
    travel_date: /^\d{4}-\d{2}-\d{2}$/.test(String(row.travelDate || "")) ? row.travelDate : null,
  };
}

/** A whole report body ({ bookings, estimatedCommissionPayout }) -> rows + checks. */
export function normalizeViatorReport(body, { readAt } = {}) {
  const list = Array.isArray(body?.bookings) ? body.bookings : [];
  const rows = [];
  const skipped = [];
  for (const [i, r] of list.entries()) {
    const n = normalizeViatorReportRow(r, { readAt });
    if (n) rows.push(n);
    else skipped.push(i);
  }
  const reportedTotal = parseViatorMoney(body?.estimatedCommissionPayout);
  // Viator's headline payout counts every non-reversed booking in the range.
  const ledgerCommission = Math.round(
    rows.filter((r) => r.state !== "reversed").reduce((s, r) => s + (r.commission_usd || 0), 0) * 100,
  ) / 100;
  return {
    rows,
    skipped,
    reported_total: reportedTotal,
    ledger_commission_usd: ledgerCommission,
    totals_match:
      reportedTotal?.currency === "USD" ? Math.abs(reportedTotal.amount - ledgerCommission) < 0.005 : null,
    declared_count: Number.isFinite(Number(body?.totalBookings)) ? Number(body.totalBookings) : null,
  };
}

const LEDGER_COLUMNS = [
  "network", "action_id", "provider", "advertiser_id", "advertiser_name", "action_name",
  "order_ref", "sub_id", "click_token", "state", "event_at", "posted_at", "locked_at",
  "sale_amount_usd", "commission_usd", "currency", "provider_updated_at",
];

function sqlLiteral(v) {
  if (v === null || v === undefined) return "null";
  if (typeof v === "number") return Number.isFinite(v) ? v.toFixed(2) : "null";
  return "'" + String(v).replace(/'/g, "''") + "'";
}

/**
 * Reviewed-migration SQL for a set of normalized rows (production data only
 * reaches the database through a committed migration). Re-running is safe:
 * a newer report replaces the older figures for the same booking.
 */
export function viatorReportUpsertSql(rows) {
  if (!rows.length) return "";
  const values = rows
    .map((r) => "  (" + LEDGER_COLUMNS.map((c) => {
      const v = r[c];
      if (c.endsWith("_at") && v) return sqlLiteral(v) + "::timestamptz";
      return sqlLiteral(v);
    }).join(", ") + ")")
    .join(",\n");
  return [
    `insert into public.wf_affiliate_commissions (${LEDGER_COLUMNS.join(", ")})`,
    "values",
    values,
    "on conflict (network, action_id) do update set",
    "  state = excluded.state,",
    "  action_name = excluded.action_name,",
    "  order_ref = excluded.order_ref,",
    "  event_at = excluded.event_at,",
    "  sale_amount_usd = excluded.sale_amount_usd,",
    "  commission_usd = excluded.commission_usd,",
    "  currency = excluded.currency,",
    "  provider_updated_at = excluded.provider_updated_at,",
    "  last_seen_at = clock_timestamp()",
    "where wf_affiliate_commissions.provider_updated_at is null",
    "   or excluded.provider_updated_at >= wf_affiliate_commissions.provider_updated_at;",
  ].join("\n");
}
