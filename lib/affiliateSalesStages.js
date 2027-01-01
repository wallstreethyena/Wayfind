// lib/affiliateSalesStages.js — sales reporting stages that stay separate.
//
// Never add these together:
//   qualified clicks, bookings, pending commission, approved commission,
//   reversals/cancellations, cash received.
// A missing source is unknown (null), not zero. A known empty stage is zero.
// Unknown money inside a stage stays unknown: the stage amount is null when
// every row in that stage has unknown money, and unknownCount says how many
// rows were left out of a partial sum.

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

/**
 * @param {object} input
 * @param {Array|null} input.sales  ledger rows, or null when the ledger was not read
 * @param {number|null} input.qualifiedClicks  counted qualified clicks, or null when unread
 */
export function summarizeAffiliateStages({ sales = null, qualifiedClicks = null } = {}) {
  const clicksUnknown = qualifiedClicks === null || qualifiedClicks === undefined || !Number.isFinite(Number(qualifiedClicks));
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
      cashReceivedUsd: null,
      cashReceivedUnknownCount: null,
      stagesAddedTogether: false,
    };
  }

  const bookings = sales.filter((r) => BOOKING_STATES.has(String(r?.state || "")));
  const pending = sales.filter((r) => r?.state === "pending");
  const approved = sales.filter((r) => r?.state === "approved" || r?.state === "paid");
  const reversals = sales.filter((r) => REVERSAL_STATES.has(String(r?.state || "")));
  const cash = sales.filter((r) => r?.state === "paid");

  const pendingMoney = stageMoney(pending, "commission_usd");
  const approvedMoney = stageMoney(approved, "commission_usd");
  const reversalMoney = stageMoney(reversals, "commission_usd");
  const cashMoney = stageMoney(cash, "commission_usd");

  return {
    qualifiedClicks: clicksUnknown ? null : Number(qualifiedClicks),
    bookings: bookings.length,
    pendingCommissionUsd: pendingMoney.amountUsd,
    pendingCommissionUnknownCount: pendingMoney.unknownCount,
    approvedCommissionUsd: approvedMoney.amountUsd,
    approvedCommissionUnknownCount: approvedMoney.unknownCount,
    reversals: reversals.length,
    reversalCommissionUsd: reversalMoney.amountUsd,
    cashReceivedUsd: cashMoney.amountUsd,
    cashReceivedUnknownCount: cashMoney.unknownCount,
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
