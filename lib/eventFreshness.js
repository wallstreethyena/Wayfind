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
import { overnightNightOf } from "./overnightRun.js";
import { eventJsonLdDates } from "./eventTime.js";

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

  // Date parity (midnight 00:00 and overnight closes roll endDate to the next calendar day per eventJsonLdDates)
  if (row.start_date && (!ld.startDate || !String(ld.startDate).startsWith(String(row.start_date).slice(0, 10)))) {
    problems.push(`startDate mismatch: row=${row.start_date}, ld=${ld.startDate}`);
  }
  if (row.end_date) {
    const expectedEnd = eventJsonLdDates(row, { overnightTail: !!overnightNightOf(row) }).endDate;
    const rawEnd = String(row.end_date).slice(0, 10);
    const endMatches = ld.endDate && (
      String(ld.endDate).startsWith(rawEnd)
      || (expectedEnd && String(ld.endDate) === String(expectedEnd))
    );
    if (!endMatches) {
      problems.push(`endDate mismatch: row=${row.end_date}, ld=${ld.endDate}`);
    }
  }

  // Ticket availability parity
  const ts = String(row.ticket_status || "").toLowerCase().replace(/[\s-]+/g, "_");
  const isSoldOut = status === "sold_out" || ts === "sold_out" || ts === "soldout";
  const isOffSale = ts === "not_yet_on_sale" || ts === "off_sale" || ts === "offsale";
  const offers = Array.isArray(ld.offers) ? ld.offers : ld.offers ? [ld.offers] : [];
  for (const offer of offers) {
    if (isSoldOut && offer?.availability !== "https://schema.org/SoldOut") {
      problems.push(`sold-out event emitted availability=${offer?.availability}, want SoldOut`);
    }
    if ((isOffSale || row.admission_tiers?.length) && offer?.availability === "https://schema.org/InStock") {
      problems.push(`${ts || "tiered"} event must not emit InStock availability`);
    }
  }
  if (ts === "lottery" && ld.offers) {
    problems.push("lottery event must not emit InStock offers");
  }
  if (row.admission_tiers?.length && ts !== "lottery") {
    if (offers.length !== row.admission_tiers.length || !row.admission_tiers.every((tier) =>
      offers.some((o) => o?.name === tier.name && String(o.price) === String(tier.price)))) {
      problems.push("admission tiers disagree with named event offers");
    }
  }

  // Location address parity
  if (row.city && ld.location?.address?.addressLocality !== row.city) {
    problems.push(`location.address.addressLocality=${ld.location?.address?.addressLocality} disagrees with city=${row.city}`);
  }
  if (row.address && ld.location?.address?.streetAddress !== row.address) {
    problems.push(`location.address.streetAddress=${ld.location?.address?.streetAddress} disagrees with address=${row.address}`);
  }

  // Image hygiene: absolute https URLs only, never metered /api/photo proxy
  if (ld.image != null) {
    const imgs = Array.isArray(ld.image) ? ld.image : [ld.image];
    for (const img of imgs) {
      const u = typeof img === "string" ? img : img?.url;
      if (!/^https:\/\//i.test(String(u || "")) || /\/api\/photo(\?|$)/i.test(String(u || ""))) {
        problems.push(`event image must be absolute https and never /api/photo: ${u}`);
      }
    }
  }

  // Organizer honesty: never nameless or generic placeholder
  if (ld.organizer != null) {
    const orgName = typeof ld.organizer === "object" ? String(ld.organizer.name || "").trim() : "";
    if (!orgName || /^(?:unknown|tbd|tba|n\/a|none|null|undefined|unannounced|various|multiple|organizer|event organizer|event promoter|local|local organizers?|community organizers?|wayfind|gowayfind)$/i.test(orgName)
      || /\b(?:event promoter|local organizers?|community organizers?|eventbrite organizer)\b/i.test(orgName)) {
      problems.push(`event organizer must carry a real specific name (got ${JSON.stringify(ld.organizer)})`);
    }
  }

  // Price & free-admission parity
  const freeAdmission = row.is_free === true
    || row.price_kind === "free"
    || row.admission_offer === "free_admission"
    || row.admission_offer === "free_admission_paid_activities"
    || row.visit_cost?.free === true;
  if (freeAdmission) {
    if (ld.isAccessibleForFree !== true) {
      problems.push("free event must emit isAccessibleForFree: true");
    }
    if (ts !== "lottery") {
      if (!ld.offers) problems.push("free event must emit Offer with price \"0\"");
      else {
        if (String(ld.offers.price) !== "0") problems.push(`free event emitted offers.price=${ld.offers.price}, want "0"`);
        if (!ld.offers.priceCurrency) problems.push("free event offer missing priceCurrency");
      }
    }
  } else if (ld.isAccessibleForFree === true) {
    problems.push("non-free event must not emit isAccessibleForFree: true");
  }
  if (!freeAdmission && row.christmas_research_id && row.price_kind === "unannounced" && ld.offers && ld.offers.price != null) {
    problems.push(`unannounced-price event emitted offers.price=${ld.offers.price}`);
  }
  const priceShown = !(row.christmas_research_id && row.price_kind === "unannounced");
  if (!freeAdmission && priceShown && row.price_min != null && Number(row.price_min) > 0 && ld.offers) {
    const floor = row.admission_tiers?.length ? Math.min(...offers.map(o => Number(o?.price))) : ld.offers.price;
    if (String(floor) !== String(Number(row.price_min))) {
      problems.push(`paid event offers.price=${floor} disagrees with price_min=${row.price_min}`);
    }
  } else if (!freeAdmission && priceShown && (row.price_min == null || Number(row.price_min) <= 0)
    && row.visit_cost && row.visit_cost.free !== true
    && typeof row.visit_cost.entry === "number" && Number.isFinite(row.visit_cost.entry) && row.visit_cost.entry > 0
    && /^[A-Z]{3}$/.test(row.visit_cost.currency || "USD") && ld.offers) {
    if (String(ld.offers.price) !== String(row.visit_cost.entry)) {
      problems.push(`paid event offers.price=${ld.offers.price} disagrees with visit_cost.entry=${row.visit_cost.entry}`);
    }
  }

  return problems;
}
