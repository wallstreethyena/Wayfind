// lib/fareharborBooking.js — what Wayfind keeps from a FareHarbor booking webhook.
//
// This lives in lib/ rather than in app/api/commerce/postback/fareharbor/route.js
// because a Next.js route module may only export its handler and config keys, so
// anything a guard needs to CALL has to live here (the same reason
// lib/commerceProviders.js exists).
//
// ZERO RAW PII, BY CONSTRUCTION. sanitizeFareharborBooking() builds a NEW object
// from a short list of typed fields. It never copies the incoming object and
// never forwards a string it did not validate against a strict shape. A
// FareHarbor booking carries a contact (name, phone, email), customers, a note,
// waivers and other free text; none of it is read except to ask "is there one"
// (hasSavedName / hasSavedPhone / hasSavedEmail, booleans). Free text is the
// usual way personal data escapes, so the allowlist below contains no field that
// can hold it: ids, a status enum, an ISO timestamp, a currency code, integers.
//
// THE COMMISSION FIGURE IS AN ESTIMATE, NOT A RECEIVABLE. commission_estimate_cents
// is 15% of (pretax subtotal minus refunds). 15% is a planning number pending the
// FareHarbor affiliate agreement; it has not been confirmed by FareHarbor. It is
// for internal analytics only and is never rendered to a visitor.
//
// FIELD NAMES ARE TOLERANT, NOT CONFIRMED. The booking object is read from
// body.booking or from the body itself, and a few money fields have two plausible
// names. This has not been checked against a real webhook delivery (none exists
// yet); the first live delivery must be compared against this list.
import { createHash, timingSafeEqual } from "node:crypto";
import { commercePayload } from "./commerce.js";
import { FAREHARBOR_OFFERS } from "./fareharborOffers.js";

export const FAREHARBOR_COMMISSION_RATE_ESTIMATE = 0.15;

const STATUSES = new Set(["booked", "cancelled", "rebooked"]);
const UUID_LIKE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_AMOUNT_CENTS = 10000000;

// An amount is a finite integer number of cents in 0..10,000,000, or a string of
// plain digits. Anything else ("12.50", "1e3", -5, NaN, an object) is 0: it is
// never rounded or repaired, because a repaired money value is a wrong one.
const intCents = (v) => {
  const n = typeof v === "string" && /^[0-9]{1,8}$/.test(v) ? Number(v) : v;
  return typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= MAX_AMOUNT_CENTS ? n : 0;
};
const posInt = (v) => {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return Number.isInteger(n) && n > 0 ? n : null;
};
const present = (v) => typeof v === "string" ? v.trim().length > 0 : v != null && v !== false;

/**
 * round(0.15 * max(0, pretax_subtotal - refunded)), in cents. An ESTIMATE.
 */
export function estimateCommissionCents(pretaxSubtotalCents, refundedCents) {
  const net = Math.max(0, intCents(pretaxSubtotalCents) - intCents(refundedCents));
  return Math.round(FAREHARBOR_COMMISSION_RATE_ESTIMATE * net);
}

/**
 * Constant-time key check. Both sides are hashed first so the buffers are always
 * the same length (timingSafeEqual throws on unequal lengths, and a length
 * pre-check would leak it). An unset or empty secret never matches anything.
 */
export function keyMatches(provided, secret) {
  const s = String(secret || "");
  if (!s) return false;
  const a = createHash("sha256").update(String(provided || "")).digest();
  const b = createHash("sha256").update(s).digest();
  return timingSafeEqual(a, b);
}

/**
 * @returns {object|null} the sanitized booking, or null when the payload is not a
 *   booking we can attribute (no id, or a status outside the known enum).
 */
export function sanitizeFareharborBooking(body) {
  const b = body && typeof body === "object" ? (body.booking && typeof body.booking === "object" ? body.booking : body) : null;
  if (!b) return null;
  const uuid = typeof b.uuid === "string" && UUID_LIKE.test(b.uuid) ? b.uuid : null;
  const pk = posInt(b.pk);
  const status = typeof b.status === "string" ? b.status.trim().toLowerCase() : "";
  if ((!uuid && !pk) || !STATUSES.has(status)) return null;

  const av = b.availability && typeof b.availability === "object" ? b.availability : {};
  const item = av.item && typeof av.item === "object" ? av.item : {};
  const start = typeof av.start_at === "string" ? new Date(av.start_at) : null;
  const contact = b.contact && typeof b.contact === "object" ? b.contact : {};
  const customerCount = posInt(b.customer_count) || (Array.isArray(b.customers) ? b.customers.length : 0);

  const pretax = intCents(b.pretax_subtotal != null ? b.pretax_subtotal : b.receipt_subtotal);
  const refunded = intCents(b.amount_refunded != null ? b.amount_refunded : b.refunded);
  const currency = typeof b.currency === "string" && /^[A-Za-z]{3}$/.test(b.currency) ? b.currency.toUpperCase() : "USD";

  return {
    booking_uuid: uuid,
    booking_pk: pk,
    status,
    item_pk: posInt(item.pk),
    availability_pk: posInt(av.pk),
    activity_start_at: start && !Number.isNaN(start.getTime()) ? start.toISOString() : null,
    currency,
    pretax_subtotal_cents: pretax,
    receipt_taxes_cents: intCents(b.receipt_taxes),
    receipt_total_cents: intCents(b.receipt_total),
    amount_paid_cents: intCents(b.amount_paid),
    amount_refunded_cents: refunded,
    customer_count: customerCount,
    hasSavedName: present(contact.name),
    hasSavedPhone: present(contact.phone),
    hasSavedEmail: present(contact.email),
    // Only a "booked" booking has commission to estimate; a cancelled or rebooked
    // (replaced) one carries none.
    commission_estimate_cents: status === "booked" ? estimateCommissionCents(pretax, refunded) : 0,
  };
}

// A deterministic UUID (sha256 of the parts, laid out as a version 5 style UUID).
// FareHarbor re-sends a booking on every update, so the same booking, event,
// status and amounts always produce the same id and collapse in PostHog.
export function deterministicEventUuid(parts) {
  const h = createHash("sha256").update(parts.map((x) => String(x == null ? "" : x)).join("|")).digest("hex");
  const variant = ((parseInt(h[16], 16) & 0x3) | 0x8).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/**
 * The events one booking webhook produces, already run through commercePayload's
 * whitelist, each with a deterministic `uuid`: provider_postback_received, then
 * booking_confirmed for a "booked" booking or booking_cancelled for "cancelled"
 * AND for "rebooked". FareHarbor marks the REPLACED old booking rebooked and the
 * new one arrives as its own booked booking, so counting a rebooked one as
 * confirmed would count the same sale twice. Dollars, not cents, because
 * VALUE_FIELDS names gross_booking_value / commission_estimate. commission_estimate
 * is the 15% planning estimate above, internal analytics only, and 0 unless booked.
 */
export function fareharborPostbackEvents(booking) {
  if (!booking) return [];
  const offer = booking.item_pk ? FAREHARBOR_OFFERS.find((o) => o.item === booking.item_pk) : null;
  const base = { provider: "fareharbor", merchant: "fareharbor", offer_id: offer ? offer.offerId : null };
  const dollars = (c) => Number((c / 100).toFixed(2));
  const closing = booking.status === "booked" ? "booking_confirmed" : "booking_cancelled";
  const commission = booking.status === "booked" ? booking.commission_estimate_cents : 0;
  const idParts = (event) => [booking.booking_uuid, booking.booking_pk, event, booking.status, booking.pretax_subtotal_cents, booking.receipt_total_cents, booking.amount_paid_cents, booking.amount_refunded_cents];
  return [
    { event: "provider_postback_received", uuid: deterministicEventUuid(idParts("provider_postback_received")), props: commercePayload("provider_postback_received", base) },
    {
      event: closing,
      uuid: deterministicEventUuid(idParts(closing)),
      props: commercePayload(closing, {
        ...base,
        gross_booking_value: dollars(booking.receipt_total_cents),
        currency: booking.currency,
        commission_estimate: dollars(commission),
        booking_status: booking.status,
      }),
    },
  ];
}
