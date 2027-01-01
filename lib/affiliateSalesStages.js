// lib/affiliateSalesStages.js — sales reporting stages that stay separate.
//
// Never add these together:
//   qualified clicks, bookings, pending commission, approved commission,
//   reversals/cancellations, cash received.
// A missing source is unknown (null), not zero. A known empty stage is zero.
// Unknown money inside a stage stays unknown: the stage amount is null when
// every row in that stage has unknown money, and unknownCount says how many
// rows were left out of a partial sum.
//
// A booking is an order, not a commission state. An approved lead is not an
// order. Cash received is bank-reconciled money only. A partner "paid" or
// cleared commission is not cash.

function money(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function stageMoney(rows, field) {
  if (!rows.length) return { amountUsd: 0, unknownCount: 0, count: 0 };
  let known = 0;
  let unknown = 0;
  for (const r of rows) {
    const n = money(r?.[field]);
    if (n === null) unknown += 1;
    else known += n;
  }
  if (unknown === rows.length) return { amountUsd: null, unknownCount: unknown, count: rows.length };
  return { amountUsd: round2(known), unknownCount: unknown, count: rows.length };
}

const BOOKING_STATES = new Set(["pending", "approved", "paid", "corrected"]);
const REVERSAL_STATES = new Set(["reversed", "cancelled", "canceled", "rejected"]);
const LEAD_ACTION = /\b(lead|leads|signup|sign-up|inquiry|enquiry)\b/i;
const ORDER_ACTION = /\b(sale|sales|order|booking|ticket|purchase)\b/i;
const NON_SALE_ACTION = /\b(download|lead|leads|signup|sign-up|inquiry|enquiry|install|click)\b/i;

function networkOf(row) {
  return String(row?.network || row?.provider || "").trim().toLowerCase();
}

export function verifiedOrderKey(row) {
  if (!row || typeof row !== "object") return null;
  const network = networkOf(row);
  if (!network) return null;
  // Viator's booking ref is the order. CJ and Impact need the partner order
  // id. An action id alone is not an order.
  const ref = network === "viator" || String(row.provider || "").toLowerCase() === "viator"
    ? String(row.booking_ref || row.order_ref || row.action_id || "").trim()
    : String(row.order_ref || "").trim();
  if (!ref) return null;
  return network + ":" + ref;
}

export function isLeadAction(row) {
  const name = String(row?.action_name || row?.action_tracker || "");
  return LEAD_ACTION.test(name) && !ORDER_ACTION.test(name);
}

export function hasPositiveSaleEvidence(row) {
  const network = networkOf(row);
  if (network === "viator" || String(row?.provider || "").toLowerCase() === "viator") {
    return Boolean(verifiedOrderKey(row));
  }
  const name = String(row?.action_name || row?.action_tracker || "").trim();
  if (!name) return false;
  if (NON_SALE_ACTION.test(name) && !ORDER_ACTION.test(name)) return false;
  return ORDER_ACTION.test(name);
}

export function isOrderBooking(row) {
  if (!row || isLeadAction(row) || !hasPositiveSaleEvidence(row)) return false;
  if (!verifiedOrderKey(row)) return false;
  return BOOKING_STATES.has(String(row.state || ""));
}

function statusTime(row) {
  // Original event time and posted_at are not status-update times.
  for (const key of ["provider_updated_at", "provider_modified_at", "cancellation_at", "status_updated_at"]) {
    const ms = Date.parse(row?.[key] || "");
    if (Number.isFinite(ms)) return ms;
  }
  return null;
}

function sameMoney(a, b) {
  const left = a === null || a === undefined || a === "" ? null : Number(a);
  const right = b === null || b === undefined || b === "" ? null : Number(b);
  if (left === null && right === null) return true;
  return Number.isFinite(left) && Number.isFinite(right) && left === right;
}

function preferSaleRow(current, next) {
  const currentMs = statusTime(current);
  const nextMs = statusTime(next);
  if (currentMs !== null && nextMs !== null && currentMs !== nextMs) {
    return nextMs > currentMs ? next : current;
  }
  const sameState = String(current?.state || "") === String(next?.state || "");
  const sameCommission = sameMoney(current?.commission_usd, next?.commission_usd);
  const sameSale = sameMoney(current?.sale_amount_usd, next?.sale_amount_usd);
  if (sameState && sameCommission && sameSale) return current;
  // No newer status time: a conflict stays unknown and does not follow input order.
  return { ...current, state: "unknown", commission_usd: null, sale_amount_usd: null };
}

/** One row per verified order key. A newer row wins. A same-time conflict stays unknown. */
export function dedupeSalesByOrder(sales) {
  if (!Array.isArray(sales)) return null;
  const seen = new Map();
  for (const row of sales) {
    const key = verifiedOrderKey(row);
    if (!key) continue;
    seen.set(key, seen.has(key) ? preferSaleRow(seen.get(key), row) : row);
  }
  return [...seen.values()];
}

/**
 * @param {object} input
 * @param {Array|null} input.sales  ledger rows, or null when the ledger was not read
 * @param {number|null} input.qualifiedClicks  counted qualified clicks, or null when unread
 * @param {number|null} input.cashReceivedUsd  bank-reconciled cash, or null when unread
 */
export function summarizeAffiliateStages({ sales = null, qualifiedClicks = null, cashReceivedUsd = null } = {}) {
  const clicksUnknown = qualifiedClicks === null || qualifiedClicks === undefined || !Number.isFinite(Number(qualifiedClicks));
  const cashKnown = cashReceivedUsd !== null && cashReceivedUsd !== undefined && Number.isFinite(Number(cashReceivedUsd));
  const cash = cashKnown ? round2(Number(cashReceivedUsd)) : null;
  if (!Array.isArray(sales)) {
    return {
      qualifiedClicks: clicksUnknown ? null : Number(qualifiedClicks),
      bookings: null,
      pendingCommissionUsd: null,
      pendingCommissionUnknownCount: null,
      approvedCommissionUsd: null,
      approvedCommissionUnknownCount: null,
      reversals: null,
      reversalCommissionUsd: null,
      cashReceivedUsd: cash,
      cashReceivedUnknownCount: cashKnown ? 0 : null,
      stagesAddedTogether: false,
    };
  }

  const orders = dedupeSalesByOrder(sales);
  const stageRows = [...orders, ...sales.filter((r) => !verifiedOrderKey(r))];
  const bookings = stageRows.filter((r) => isOrderBooking(r));
  const pending = stageRows.filter((r) => r?.state === "pending");
  const approved = stageRows.filter((r) => r?.state === "approved" || r?.state === "paid");
  const reversals = stageRows.filter((r) => REVERSAL_STATES.has(String(r?.state || "")));

  const pendingMoney = stageMoney(pending, "commission_usd");
  const approvedMoney = stageMoney(approved, "commission_usd");
  const reversalMoney = stageMoney(reversals, "commission_usd");

  return {
    qualifiedClicks: clicksUnknown ? null : Number(qualifiedClicks),
    bookings: bookings.length,
    pendingCommissionUsd: pendingMoney.amountUsd,
    pendingCommissionUnknownCount: pendingMoney.unknownCount,
    approvedCommissionUsd: approvedMoney.amountUsd,
    approvedCommissionUnknownCount: approvedMoney.unknownCount,
    reversals: reversals.length,
    reversalCommissionUsd: reversalMoney.amountUsd,
    cashReceivedUsd: cash,
    cashReceivedUnknownCount: cashKnown ? 0 : null,
    stagesAddedTogether: false,
  };
}

export function formatStageUsd(amountUsd, unknownCount) {
  if (amountUsd === null || amountUsd === undefined) return "unknown";
  const formatted = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(amountUsd));
  if (unknownCount) return `${formatted} (${unknownCount} unknown)`;
  return formatted;
}

export function formatStageCount(n) {
  if (n === null || n === undefined || !Number.isFinite(Number(n))) return "unknown";
  return String(n);
}
