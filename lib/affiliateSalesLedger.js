// lib/affiliateSalesLedger.js — one truthful sales row from the partner
// report, the live booking feed, and the click ledger.
//
// The SQL view public.wf_affiliate_sales (migration
// 20270101180000_wf_affiliate_sales_truth.sql, NOT EXECUTED until the founder
// applies it) implements the same rules. This module is the hermetic copy the
// unit tests call.
//
// RULES
// - A cancellation or reversal wins over a stale pending report row.
// - Reversals stay their own stage. They are never added to pending or
//   approved commission, and never added to cash received.
// - Unknown money stays null. It is never written as 0.
// - A Viator sale matches a Wayfind click when the booking feed matched the
//   campaign token (wf-<page>-<rail>-<offer>-wfv-<32 hex>) to a stored click.
// - A CJ or Impact sale matches only when one stored click joins on the token
//   and the existing time window, both sides name the same offer, and that
//   token is not reused. A token-and-time join alone stays unresolved.

const REVERSED_FEED = new Set(["cancelled", "rejected"]);
const REVERSED_STATE = new Set(["reversed", "cancelled", "canceled", "rejected"]);

export function isReversedState(state) {
  return REVERSED_STATE.has(String(state || "").toLowerCase());
}

export function isReversedFeedStatus(status) {
  return REVERSED_FEED.has(String(status || "").toLowerCase());
}

function money(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

function feedCommissionUsd(booking) {
  if (!booking || booking.currency !== "USD") return null;
  const confirmed = money(booking.confirmed_commission);
  if (confirmed !== null) return confirmed;
  return money(booking.estimated_commission);
}

function cancelledCommissionUsd(booking) {
  // A cancellation reports only a confirmed amount. An estimate is not a
  // confirmed commission, and a missing amount stays unknown rather than 0.
  if (!booking || booking.currency !== "USD") return null;
  return money(booking.confirmed_commission);
}

function clickWindowContains(eventAt, click) {
  const eventMs = Date.parse(eventAt || "");
  const clickedMs = Date.parse(click?.clicked_at || "");
  const expiresMs = Date.parse(click?.expires_at || "");
  if (![eventMs, clickedMs, expiresMs].every(Number.isFinite)) return false;
  return eventMs >= clickedMs - 3600000 && eventMs <= expiresMs;
}

function namedOffer(value) {
  const s = String(value || "").trim();
  return s || null;
}

/**
 * Resolve one Viator sale. `report` is the wf_affiliate_commissions row
 * (or null). `booking` is the wf_viator_bookings row (or null).
 * Returns null when neither source has a usable sale.
 */
export function resolveViatorSale(report, booking, click = null) {
  const feedOk = booking && !["unrecognized", "unknown"].includes(String(booking.status || ""));
  if (!report && !feedOk) return null;

  const reversed = isReversedState(report?.state) || (feedOk && isReversedFeedStatus(booking.status));
  const state = reversed ? "reversed" : (report?.state || "pending");

  let commission = report ? money(report.commission_usd) : feedCommissionUsd(booking);
  let saleAmount = report ? money(report.sale_amount_usd) : (booking?.currency === "USD" ? money(booking.gross_booking_value) : null);

  if (reversed) {
    // The live feed is the cancellation source. A stored 0 is a real zero.
    // A missing feed commission is unknown, never the stale pending amount.
    if (feedOk && isReversedFeedStatus(booking.status)) {
      const live = cancelledCommissionUsd(booking);
      commission = live;
      if (booking.currency === "USD" && money(booking.gross_booking_value) !== null) {
        saleAmount = money(booking.gross_booking_value);
      }
    } else if (report && money(report.commission_usd) === 0) {
      commission = 0;
    }
  } else if (commission === null && feedOk) {
    commission = feedCommissionUsd(booking);
  }

  const bookedSku = feedOk ? (booking.product_code || null) : null;
  const clickJoined = Boolean(
    feedOk
    && booking.attribution_status === "matched"
    && booking.matched_click_token
    && click
    && click.click_token === booking.matched_click_token,
  );
  const bookedSkuMatch = Boolean(clickJoined && bookedSku && click.offer_id && String(click.offer_id) === String(bookedSku));
  const crossSell = Boolean(clickJoined && bookedSku && click.offer_id && String(click.offer_id) !== String(bookedSku));
  const matched = bookedSkuMatch;

  return {
    network: "viator",
    provider: "viator",
    advertiser_name: "Viator",
    action_id: report?.action_id || booking.booking_ref,
    booking_ref: (feedOk && booking.booking_ref) || report?.action_id || null,
    order_ref: report?.order_ref || (feedOk && booking.booking_ref) || null,
    action_name: report?.action_name || null,
    state,
    event_at: report?.event_at || booking?.original_booking_at || booking?.transaction_at || booking?.provider_modified_at || null,
    posted_at: report?.posted_at || null,
    sale_amount_usd: saleAmount,
    commission_usd: commission,
    currency: report?.currency || booking?.currency || "USD",
    matched_to_click: matched,
    click_attributed: clickJoined,
    booked_sku_match: bookedSkuMatch,
    cross_sell: crossSell,
    surface: (feedOk && booking.matched_surface) || report?.sub_id || null,
    content_id: (feedOk && booking.matched_content_id) || null,
    page: (feedOk && booking.matched_page_key) || null,
    offer_id: bookedSku,
    clicked_at: null,
    click_token: (feedOk && booking.matched_click_token) || report?.click_token || null,
  };
}

/**
 * CJ / Impact sale. A confirmed match needs one stored click, the existing
 * time window, the same named offer on both sides, and a token used once.
 * Token-and-time alone stays unresolved and keeps the candidate click.
 */
export function resolveNetworkSale(commission, clickOrClicks, { tokenUseCount = 1 } = {}) {
  if (!commission) return null;
  const clicks = Array.isArray(clickOrClicks) ? clickOrClicks.filter(Boolean) : (clickOrClicks ? [clickOrClicks] : []);
  const token = commission.click_token || null;
  const candidates = token ? clicks.filter((k) => k.click_token === token && clickWindowContains(commission.event_at, k)) : [];
  const saleOffer = namedOffer(commission.offer_id || commission.sku);
  const uniqueClick = candidates.length === 1 ? candidates[0] : null;
  const clickOffer = namedOffer(uniqueClick?.offer_id);
  let matchStatus = "unmatched";
  let unresolvedReason = null;
  if (token && candidates.length === 0) {
    matchStatus = "unmatched";
  } else if (candidates.length > 1) {
    matchStatus = "unresolved";
    unresolvedReason = "ambiguous_clicks";
  } else if (uniqueClick && tokenUseCount > 1) {
    matchStatus = "unresolved";
    unresolvedReason = "duplicate_token";
  } else if (uniqueClick && (!saleOffer || !clickOffer)) {
    matchStatus = "unresolved";
    unresolvedReason = "missing_offer";
  } else if (uniqueClick && saleOffer !== clickOffer) {
    matchStatus = "unresolved";
    unresolvedReason = "offer_conflict";
  } else if (uniqueClick && saleOffer === clickOffer) {
    matchStatus = "confirmed";
  }
  const matched = matchStatus === "confirmed";
  const candidate = uniqueClick || (candidates.length === 1 ? candidates[0] : null);
  return {
    network: commission.network,
    provider: commission.provider,
    advertiser_name: commission.advertiser_name || null,
    action_id: commission.action_id,
    order_ref: commission.order_ref || null,
    action_name: commission.action_name || null,
    state: commission.state,
    event_at: commission.event_at,
    posted_at: commission.posted_at || null,
    sale_amount_usd: money(commission.sale_amount_usd),
    commission_usd: money(commission.commission_usd),
    currency: commission.currency || "USD",
    matched_to_click: matched,
    match_status: matchStatus,
    unresolved_reason: unresolvedReason,
    candidate_click_token: matched || matchStatus === "unresolved" ? token : null,
    candidate_offer_id: matchStatus === "unresolved" ? (clickOffer || saleOffer) : null,
    surface: (matched && candidate?.surface) || commission.sub_id || null,
    content_id: matched ? candidate?.content_id || null : null,
    page: matched ? candidate?.page || null : null,
    offer_id: matched ? clickOffer : saleOffer,
    clicked_at: matched ? candidate?.clicked_at || null : null,
    click_token: token,
  };
}

/**
 * Build the sales ledger from fixture rows. One row per sale.
 * `clicks` are wf_affiliate_clicks. Viator clicks live on the booking row.
 */
export function buildAffiliateSalesLedger({ commissions = [], bookings = [], clicks = [], viatorClicks = [] } = {}) {
  const clicksByToken = new Map();
  for (const k of clicks) {
    if (!k?.click_token) continue;
    const list = clicksByToken.get(k.click_token) || [];
    list.push(k);
    clicksByToken.set(k.click_token, list);
  }
  const tokenUse = new Map();
  for (const c of commissions) {
    if (!c || (c.network !== "cj" && c.network !== "impact") || !c.click_token) continue;
    tokenUse.set(c.click_token, (tokenUse.get(c.click_token) || 0) + 1);
  }
  const viatorClickByToken = new Map();
  for (const k of viatorClicks) if (k?.click_token) viatorClickByToken.set(k.click_token, k);
  const bookingByRef = new Map();
  for (const b of bookings) if (b?.booking_ref) bookingByRef.set(b.booking_ref, b);
  const viatorClickFor = (booking) => (booking?.matched_click_token ? viatorClickByToken.get(booking.matched_click_token) || null : null);

  const rows = [];
  const seenViator = new Set();
  for (const c of commissions) {
    if (!c) continue;
    if (c.network === "viator") {
      const booking = bookingByRef.get(c.action_id) || null;
      const sale = resolveViatorSale(c, booking, viatorClickFor(booking));
      if (sale) {
        rows.push(sale);
        seenViator.add(sale.action_id);
      }
      continue;
    }
    const sale = resolveNetworkSale(
      c,
      c.click_token ? clicksByToken.get(c.click_token) || [] : [],
      { tokenUseCount: c.click_token ? tokenUse.get(c.click_token) || 0 : 0 },
    );
    if (sale) rows.push(sale);
  }
  for (const b of bookings) {
    if (!b || seenViator.has(b.booking_ref)) continue;
    const sale = resolveViatorSale(null, b, viatorClickFor(b));
    if (sale) rows.push(sale);
  }
  return rows;
}
