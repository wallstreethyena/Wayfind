// lib/eventFreshness.js — pure event freshness, verification-date honesty, and
// visible-vs-JSON-LD parity helpers (Req 5, 2026-12-07).
//
// Rules enforced:
//   1. "Last verified" dates MUST come from a real, parseable, non-future
//      verification timestamp on the row — never auto-fabricated ("recently" or
//      request time).
//   2. Visible status, dates, price, and ticket availability MUST match the
//      emitted Event JSON-LD (`eventJsonLd` / `calledOffEventJsonLd`).
//   3. Canceled, postponed, and rescheduled events map 1:1 to schema.org
//      EventCancelled, EventPostponed, and EventRescheduled.
import { utcCalendarDateKey } from "./siteTime.js";

const ISO_DAY_RX = /^(\d{4}-\d{2}-\d{2})/;
const MIN_VERIFIED_DAY = "2024-01-01";

/**
 * Returns the real YYYY-MM-DD verification day when `raw` is a genuine,
 * parseable, non-future check date; otherwise null (never fabricates "recently"
 * or today's date).
 */
export function verifiedCheckDate(raw, todayIso) {
  if (raw == null || raw === "") return null;
  let day = null;
  if (raw instanceof Date) {
    if (!Number.isFinite(raw.getTime())) return null;
    day = utcCalendarDateKey(raw);
  } else if (typeof raw === "string") {
    const trimmed = raw.trim();
    const m = ISO_DAY_RX.exec(trimmed);
    if (!m) return null;
    const parsed = new Date(trimmed.length === 10 ? `${trimmed}T12:00:00Z` : trimmed);
    if (!Number.isFinite(parsed.getTime())) return null;
    // Reject impossible calendar dates like 2026-02-31 that JS Date silently rolls over.
    const iso = utcCalendarDateKey(parsed);
    if (trimmed.length === 10 && iso !== m[1]) return null;
    day = m[1];
  } else {
    return null;
  }
  if (!day || day < MIN_VERIFIED_DAY) return null;
  if (typeof todayIso === "string" && /^\d{4}-\d{2}-\d{2}$/.test(todayIso) && day > todayIso) {
    return null;
  }
  return day;
}

/**
 * Validate parity between an event row's visible status/dates/price/availability
 * and its emitted Event JSON-LD block. Returns [] when consistent, else an array
 * of mismatch descriptions.
 */
export function eventSchemaParityProblems(row, ld) {
  const problems = [];
  if (!row || typeof row !== "object") return ["missing event row"];
  const status = String(row.event_status || "").toLowerCase();

  if (status === "completed") {
    if (ld != null) problems.push("completed event must not emit upcoming Event JSON-LD");
    return problems;
  }

  const expectedCalledOff = {
    cancelled: "https://schema.org/EventCancelled",
    canceled: "https://schema.org/EventCancelled",
    postponed: "https://schema.org/EventPostponed",
    rescheduled: "https://schema.org/EventRescheduled",
  }[status];

  if (expectedCalledOff) {
    if (!ld) {
      if (row.start_date) problems.push(`${status} event with start_date must emit ${expectedCalledOff}`);
      return problems;
    }
    if (ld.eventStatus !== expectedCalledOff) {
      problems.push(`${status} event emitted eventStatus=${ld.eventStatus}, want ${expectedCalledOff}`);
    }
    if (ld.offers) problems.push(`${status} event must not emit active ticket offers`);
    return problems;
  }

  if (!ld) return problems;

  // Date parity
  if (row.start_date && (!ld.startDate || !String(ld.startDate).startsWith(String(row.start_date).slice(0, 10)))) {
    problems.push(`startDate mismatch: row=${row.start_date}, ld=${ld.startDate}`);
  }
  if (row.end_date && (!ld.endDate || !String(ld.endDate).startsWith(String(row.end_date).slice(0, 10)))) {
    problems.push(`endDate mismatch: row=${row.end_date}, ld=${ld.endDate}`);
  }

  // Ticket availability parity
  const ts = String(row.ticket_status || "").toLowerCase().replace(/[\s-]+/g, "_");
  const isSoldOut = status === "sold_out" || ts === "sold_out" || ts === "soldout";
  if (isSoldOut && ld.offers && ld.offers.availability !== "https://schema.org/SoldOut") {
    problems.push(`sold-out event emitted availability=${ld.offers.availability}, want SoldOut`);
  }
  if (ts === "lottery" && ld.offers) {
    problems.push("lottery event must not emit InStock offers");
  }
  if (ts === "not_yet_on_sale" && ld.offers && ld.offers.availability === "https://schema.org/InStock") {
    problems.push("not_yet_on_sale event must not emit InStock availability");
  }

  // Price parity
  const freeAdmission = row.is_free === true || row.admission_offer === "free_admission" || row.admission_offer === "free_admission_paid_activities";
  if (freeAdmission && ld.offers && String(ld.offers.price) !== "0") {
    problems.push(`free event emitted offers.price=${ld.offers.price}, want "0"`);
  }
  if (!freeAdmission && row.christmas_research_id && row.price_kind === "unannounced" && ld.offers && ld.offers.price != null) {
    problems.push(`unannounced-price event emitted offers.price=${ld.offers.price}`);
  }
  if (!freeAdmission && !(row.christmas_research_id && row.price_kind === "unannounced") && row.price_min != null && Number(row.price_min) > 0 && ld.offers) {
    if (String(ld.offers.price) !== String(row.price_min)) {
      problems.push(`paid event offers.price=${ld.offers.price} disagrees with price_min=${row.price_min}`);
    }
  }

  return problems;
}
