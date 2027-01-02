#!/usr/bin/env node
// scripts/test-affiliate-sales-truth.mjs — hermetic proof that affiliate sales
// stay truthful and traceable. Fixtures only. Never opens a live database,
// never calls a partner API, never follows an affiliate redirect.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildAffiliateSalesLedger, resolveNetworkSale, resolveViatorSale } from "../lib/affiliateSalesLedger.js";
import { summarizeAffiliateStages, formatStageUsd, formatStageCount } from "../lib/affiliateSalesStages.js";
import { viatorCampaign, withViatorTracking, feverOutUrl, feverGoUrl } from "../lib/affiliates.js";
import { viatorAttributedCampaign, extractViatorClickToken } from "../lib/viatorAttribution.js";
import { withImpactSubId2, isClickToken, IMPACT_SUBID_MAX } from "../lib/affiliateClickAttribution.js";
import { normalizeImpactAction, providerFor } from "../lib/affiliateSales.js";
import { summarizeConfirmedBookings, formatWeeklySeoReportMarkdown, buildWeeklySeoReport } from "../lib/seoWeeklyReport.js";

let checks = 0;
const check = (cond, msg) => { assert.ok(cond, msg); checks += 1; };

const fixture = JSON.parse(readFileSync(new URL("./fixtures/affiliate-sales-cancel-br-1460387381.json", import.meta.url), "utf8"));

// ── 1. The Dec 27 hypothesis, checked against the view SQL and the fixture ──
const oldView = readFileSync(new URL("../supabase/migrations/20261207220000_wf_viator_sales_ledger.sql", import.meta.url), "utf8");
check(/not exists \(\s*select 1 from public\.wf_affiliate_commissions c2\s*where c2\.network = 'viator' and c2\.action_id = b\.booking_ref/.test(oldView),
  "the previous sales view hid a feed booking whenever a report row existed");
check(fixture.report.state === "pending" && fixture.report.commission_usd === 9.2, "fixture report row is the stale pending AMI sale");
check(fixture.booking.status === "cancelled" && fixture.booking.confirmed_commission === 0, "fixture feed row is the later cancellation with USD 0");

const staleWins = resolveViatorSale(fixture.report, null);
check(staleWins.state === "pending" && staleWins.commission_usd === 9.2, "report alone still reads pending, which is the stale picture");

const sale = resolveViatorSale(fixture.report, fixture.booking);
check(sale.state === "reversed", "feed cancellation wins over the stale pending report row");
check(sale.commission_usd === 0, "cancelled feed commission stays the recorded USD 0, not the stale 9.20");
check(sale.action_id === "BR-1460387381", "the cancelled booking keeps its booking ref");

const unknownCancel = resolveViatorSale(fixture.report, { ...fixture.booking, confirmed_commission: null, estimated_commission: null });
check(unknownCancel.state === "reversed" && unknownCancel.commission_usd === null, "a cancellation with unknown commission stays unknown, not zero and not the stale pending amount");
const estimatedCancel = resolveViatorSale(fixture.report, { ...fixture.booking, confirmed_commission: null, estimated_commission: 9.2 });
check(estimatedCancel.state === "reversed" && estimatedCancel.commission_usd === null, "a cancellation with only an estimated commission stays unknown");
const zeroCancel = resolveViatorSale(fixture.report, { ...fixture.booking, confirmed_commission: 0, estimated_commission: 9.2 });
check(zeroCancel.commission_usd === 0, "an explicit confirmed zero stays zero even when an estimate is present");

const ledger = buildAffiliateSalesLedger({
  commissions: [
    fixture.report,
    { network: "cj", action_id: "cj-ut-1", order_ref: "UT-1", action_name: "Sale", provider: "undercover_tourist", advertiser_name: "Undercover Tourist", state: "approved", event_at: "2026-12-20T00:00:00Z", sale_amount_usd: 80, commission_usd: 6.4, currency: "USD", click_token: "wf_" + "ab".repeat(16), offer_id: "5", sub_id: "coupon_wdw" },
    { network: "impact", action_id: "fever-1", provider: "fever", advertiser_name: "Fever", state: "pending", event_at: "2026-12-25T18:00:00Z", sale_amount_usd: 40, commission_usd: 3.2, currency: "USD", click_token: null, sub_id: "christmas_tickets" },
    { network: "impact", action_id: "fever-2", provider: "fever", advertiser_name: "Fever", state: "pending", event_at: "2026-12-25T19:00:00Z", sale_amount_usd: 55, commission_usd: null, currency: "USD", click_token: null, sub_id: "event_detail" },
  ],
  bookings: [
    fixture.booking,
    { booking_ref: "BR-1460333831", status: "confirmed", attribution_status: "unmatched_no_token", currency: "USD", gross_booking_value: 170, original_booking_at: "2026-10-28T01:26:01Z" },
    { booking_ref: "BR-FUTURE", status: "confirmed", attribution_status: "matched", matched_click_token: "wfv_" + "cd".repeat(16), matched_surface: "guide", matched_page_key: "g-sarasota", matched_offer_id: "136885P3", product_code: "136885P3", currency: "USD", gross_booking_value: 90, estimated_commission: null, original_booking_at: "2026-12-28T00:00:00Z" },
  ],
  clicks: [{ click_token: "wf_" + "ab".repeat(16), surface: "coupons_tab", page: "/coupons", offer_id: "5", content_id: null, clicked_at: "2026-12-19T00:00:00Z", expires_at: "2027-02-02T00:00:00Z" }],
  viatorClicks: [{ click_token: "wfv_" + "cd".repeat(16), offer_id: "136885P3", clicked_at: "2026-12-27T00:00:00Z" }],
});
check(ledger.filter((r) => r.action_id === "BR-1460387381").length === 1, "the cancelled booking appears once");
check(ledger.find((r) => r.action_id === "BR-1460387381").state === "reversed", "ledger row for the cancelled booking is reversed");
check(ledger.find((r) => r.action_id === "cj-ut-1").matched_to_click === true && ledger.find((r) => r.action_id === "cj-ut-1").match_status === "confirmed", "the CJ sale matches only when the stored click, time window, and offer agree");
const clickTok = "wf_" + "ab".repeat(16);
const clickRow = { click_token: clickTok, surface: "coupons_tab", page: "/coupons", offer_id: "5", content_id: null, clicked_at: "2026-12-19T00:00:00Z", expires_at: "2027-02-02T00:00:00Z" };
const missingOffer = resolveNetworkSale(
  { network: "cj", action_id: "cj-missing", click_token: clickTok, state: "approved", event_at: "2026-12-20T00:00:00Z", commission_usd: 6.4 },
  clickRow,
);
check(missingOffer.matched_to_click === false && missingOffer.match_status === "unresolved" && missingOffer.unresolved_reason === "missing_offer" && missingOffer.candidate_click_token === clickTok && missingOffer.offer_id == null, "a token-and-time join with no sale offer stays unresolved and keeps the candidate");
const conflictOffer = resolveNetworkSale(
  { network: "impact", action_id: "im-conflict", click_token: clickTok, offer_id: "9", state: "approved", event_at: "2026-12-20T00:00:00Z", commission_usd: 4 },
  clickRow,
);
check(conflictOffer.matched_to_click === false && conflictOffer.match_status === "unresolved" && conflictOffer.unresolved_reason === "offer_conflict" && conflictOffer.candidate_click_token === clickTok, "a conflicting offer stays unresolved and is not confirmed");
const expired = resolveNetworkSale(
  { network: "cj", action_id: "cj-late", click_token: clickTok, offer_id: "5", state: "approved", event_at: "2027-03-01T00:00:00Z", commission_usd: 4 },
  clickRow,
);
check(expired.matched_to_click === false && expired.match_status === "unmatched", "a sale outside the existing click window is not matched");
const reused = buildAffiliateSalesLedger({
  commissions: [
    { network: "cj", action_id: "cj-reuse-1", order_ref: "RU-1", action_name: "Sale", click_token: clickTok, offer_id: "5", state: "approved", event_at: "2026-12-20T00:00:00Z", commission_usd: 1 },
    { network: "cj", action_id: "cj-reuse-2", order_ref: "RU-2", action_name: "Sale", click_token: clickTok, offer_id: "5", state: "approved", event_at: "2026-12-21T00:00:00Z", commission_usd: 2 },
  ],
  clicks: [clickRow],
});
check(reused.every((r) => r.matched_to_click === false && r.match_status === "unresolved" && r.unresolved_reason === "duplicate_token" && r.candidate_click_token === clickTok), "a reused token does not confirm either sale and keeps the candidate");
const ambiguous = buildAffiliateSalesLedger({
  commissions: [{ network: "cj", action_id: "cj-amb", order_ref: "AMB-1", action_name: "Sale", click_token: clickTok, offer_id: "5", state: "approved", event_at: "2026-12-20T00:00:00Z", commission_usd: 1 }],
  clicks: [clickRow, { ...clickRow, offer_id: "9", surface: "other" }],
});
check(ambiguous[0].matched_to_click === false && ambiguous[0].match_status === "unresolved" && ambiguous[0].unresolved_reason === "ambiguous_clicks" && ambiguous[0].candidate_click_token === clickTok, "ambiguous click candidates stay unresolved");
const unaffected = resolveNetworkSale(
  { network: "cj", action_id: "cj-plain", click_token: null, offer_id: "5", state: "approved", event_at: "2026-12-20T00:00:00Z", commission_usd: 3.5 },
  clickRow,
);
check(unaffected.matched_to_click === false && unaffected.match_status === "unmatched" && unaffected.commission_usd === 3.5, "a sale with no click token stays unmatched and keeps its commission");
check(ledger.find((r) => r.action_id === "fever-1").matched_to_click === false, "a Fever sale with only a surface tag does not match a click");
check(ledger.find((r) => r.action_id === "BR-FUTURE").matched_to_click === true, "a Viator booking matches only when the stored click joins and the offer is the same");
const tokenOnly = resolveViatorSale(
  null,
  { booking_ref: "BR-TOKEN", status: "confirmed", attribution_status: "matched", matched_click_token: "wfv_" + "cd".repeat(16), matched_offer_id: "136885P3", product_code: "136885P3", currency: "USD" },
  null,
);
check(tokenOnly.matched_to_click === false, "a Viator token with no stored click join is not a match");
const skuMismatch = resolveViatorSale(
  null,
  { booking_ref: "BR-SKU", status: "confirmed", attribution_status: "matched", matched_click_token: "wfv_" + "cd".repeat(16), matched_offer_id: "OTHER", product_code: "OTHER", currency: "USD" },
  { click_token: "wfv_" + "cd".repeat(16), offer_id: "136885P3" },
);
check(skuMismatch.matched_to_click === false, "a joined click for a different offer is not a match");
const crossSell = resolveViatorSale(
  null,
  { booking_ref: "BR-X", status: "confirmed", attribution_status: "matched", matched_click_token: "wfv_" + "aa".repeat(16), matched_offer_id: "OFFER-A", product_code: "PRODUCT-B", currency: "USD" },
  { click_token: "wfv_" + "aa".repeat(16), offer_id: "OFFER-A" },
);
check(crossSell.click_attributed === true && crossSell.cross_sell === true && crossSell.booked_sku_match === false && crossSell.matched_to_click === false, "a click on offer A is not a match when the booked product is B");
check(crossSell.offer_id === "PRODUCT-B", "the sales row keeps the booked product, not the clicked offer");
const unknownFeed = resolveViatorSale(
  { network: "viator", action_id: "BR-KNOWN", state: "approved", commission_usd: 5.28, sale_amount_usd: 66, currency: "USD", event_at: "2026-10-28T00:00:00Z" },
  { booking_ref: "BR-KNOWN", status: "unknown", currency: "USD" },
);
check(unknownFeed.state === "approved" && unknownFeed.commission_usd === 5.28, "an unknown feed status does not erase the known report row");
check(ledger.find((r) => r.action_id === "BR-FUTURE").commission_usd === null, "unknown Viator commission stays null");

// ── 2. Stages stay separate; unknown is not zero ──
const stages = summarizeAffiliateStages({ sales: ledger, qualifiedClicks: 12 });
check(stages.qualifiedClicks === 12, "qualified clicks stay their own stage");
check(stages.reversals === 1, "the cancellation is counted as a reversal");
check(stages.bookings === 3, "only the CJ sale with an order and the Viator booking refs count as bookings");
check(ledger.find((r) => r.action_id === "fever-1").order_ref == null, "a Fever commission with no order stays on the ledger");
const orderControls = summarizeAffiliateStages({
  sales: [
    { network: "impact", action_id: "dl-1", action_name: "App download", state: "approved", commission_usd: 2 },
    { network: "impact", action_id: "blank-1", action_name: "", state: "approved", commission_usd: 3 },
    { network: "impact", action_id: "sale-1", action_name: "Online Sale", state: "approved", commission_usd: 4 },
    { network: "impact", action_id: "sale-2", order_ref: "OID-2", action_name: "Online Sale", state: "approved", commission_usd: 5 },
    { network: "viator", provider: "viator", action_id: "BR-9", state: "approved", commission_usd: 6 },
  ],
  qualifiedClicks: 0,
});
check(orderControls.bookings === 2, "an approved download, a blank tracker, and a sale with no order are not bookings");
check(orderControls.approvedCommissionUsd === 20, "non-sale commissions stay in approved commission");
check(stages.pendingCommissionUsd === 3.2, "pending commission sums only known pending amounts");
check(stages.pendingCommissionUnknownCount === 3, "pending rows with unknown commission are counted as unknown, not added as zero");
check(stages.approvedCommissionUsd === 6.4, "approved commission is separate from pending");
check(stages.cashReceivedUsd === null, "cash received stays unknown until a bank remittance is read");
const leadStages = summarizeAffiliateStages({
  sales: [{ network: "cj", action_id: "lead-1", order_ref: "LEAD-1", action_name: "Newsletter lead", state: "approved", commission_usd: 1.5 }],
  qualifiedClicks: 1,
});
check(leadStages.bookings === 0 && leadStages.approvedCommissionUsd === 1.5, "an approved lead is commission, not a booking");
const cleared = normalizeImpactAction({
  Id: "clr-1", CampaignName: "Fever", ActionTrackerName: "Online Sale", State: "APPROVED",
  Payout: "9.52", Amount: "158.74", Currency: "USD", EventDate: "2026-12-25T18:00:00Z",
  ClearedDate: "2026-12-30T00:00:00Z", Oid: "FV-1",
});
check(cleared.state === "approved", "Impact clearing does not mark the sale paid");
check(summarizeAffiliateStages({ sales: [cleared], qualifiedClicks: 0 }).cashReceivedUsd === null, "a cleared Impact commission is not cash received");
check(stages.stagesAddedTogether === false, "stages are never added together");
const unread = summarizeAffiliateStages({ sales: null, qualifiedClicks: null });
check(unread.qualifiedClicks === null && unread.bookings === null && unread.pendingCommissionUsd === null && unread.cashReceivedUsd === null, "an unread source is unknown, not zero");
check(formatStageUsd(null) === "unknown" && formatStageCount(null) === "unknown", "unknown formats as unknown");
check(formatStageUsd(0) !== "unknown", "a known zero stays a zero");

const reversedOnly = summarizeAffiliateStages({
  sales: [{ state: "reversed", commission_usd: 0 }],
  qualifiedClicks: 0,
});
check(reversedOnly.pendingCommissionUsd === 0 && reversedOnly.reversals === 1 && reversedOnly.bookings === 0, "a reversal does not become pending commission");

// ── 3. Click identifiers follow partner limits and stay non-PII ──
const placement = viatorCampaign({ page: "/guides/things-to-do-sarasota", surface: "intent_partner_rail", offerId: "136885P3" });
check(placement === "wf-g-things-to-do-sarasota-rail-136885p3", "Viator placement keeps wf-<page>-<rail>-<offer>");
const token = "wfv_" + "ef".repeat(16);
const campaign = viatorAttributedCampaign({ placementCampaign: placement, clickToken: token });
check(campaign.startsWith(placement + "-wfv-") && campaign.length <= 100, "Viator campaign keeps the placement and adds the click token within the 100 character bound");
check(/^[a-z0-9-]+$/.test(campaign) && !campaign.includes("@"), "Viator campaign stays alphanumeric with dashes and carries no personal data");
check(extractViatorClickToken(campaign) === token, "the campaign token round-trips to the stored Viator click token");
const tracked = new URL(withViatorTracking("https://www.viator.com/tours/Sarasota/x/d25738-108117P1", undefined, { campaign }));
check(tracked.searchParams.get("pid") === "P00320881" && tracked.searchParams.get("mcid") === "42383", "Viator links keep partner ID P00320881 and mcid 42383");
check(tracked.searchParams.get("campaign") === campaign, "the campaign param carries the placement and click token");

const impactTok = "wf_" + "11".repeat(16);
check(isClickToken(impactTok) && impactTok.length <= IMPACT_SUBID_MAX, "Impact click token fits the documented 255 character subId limit");
const feverLink = feverOutUrl("https://feverup.com/m/766582", "event_detail");
const feverTagged = new URL(withImpactSubId2(feverLink, impactTok));
check(feverTagged.hostname === "fever.pxf.io" && feverTagged.searchParams.get("subId1") === "event_detail" && feverTagged.searchParams.get("subId2") === impactTok, "Fever Impact link keeps subId1 surface and adds subId2 click token");
check(feverGoUrl("https://feverup.com/m/766582", { surface: "event_detail" }).startsWith("/api/fever/go?"), "visitor Fever links go through /api/fever/go");
check(withImpactSubId2(feverLink, "person@example.com") === null, "a personal value is refused as an Impact subId");

const feverSale = normalizeImpactAction({
  Id: "fever-action-1", CampaignName: "Fever", State: "PENDING", Payout: "3.20", Amount: "40.00", Currency: "USD",
  EventDate: "2026-12-25T18:00:00Z", SubId1: "event_detail", SubId2: impactTok,
});
check(providerFor("impact", "Fever") === "fever" && feverSale.provider === "fever" && feverSale.click_token === impactTok, "an Impact Fever action joins on subId2");

// ── 4. The new migration is marked not executed and encodes the same rules ──
const mig = readFileSync(new URL("../supabase/migrations/20270101180000_wf_affiliate_sales_truth.sql", import.meta.url), "utf8");
const unreadReport = summarizeConfirmedBookings({ affiliateSales: null, viatorBookings: [], tpConversions: [], now: new Date("2027-01-01T00:00:00Z") });
check(unreadReport.affiliateSales.windowCount === null && unreadReport.affiliateSales.stages.bookings === null && unreadReport.affiliateSales.stages.cashReceivedUsd === null, "unread sales stay unknown, not zero");
const now = new Date("2027-01-01T00:00:00Z");
const mixedWindow = summarizeConfirmedBookings({
  now,
  windowDays: 7,
  affiliateSales: [
    { network: "cj", action_id: "a1", order_ref: "ORD-1", action_name: "Sale", state: "approved", event_at: "2026-12-30T00:00:00Z", commission_usd: 4, sale_amount_usd: 40 },
    { network: "cj", action_id: "a1b", order_ref: "ORD-1", action_name: "Sale", state: "approved", event_at: "2026-12-30T01:00:00Z", commission_usd: 4, sale_amount_usd: 40 },
    { network: "cj", action_id: "old", order_ref: "ORD-OLD", action_name: "Sale", state: "pending", event_at: "2026-11-01T00:00:00Z", commission_usd: 9, sale_amount_usd: 90 },
  ],
  viatorBookings: [],
  tpConversions: [],
});
check(mixedWindow.affiliateSales.windowCount === 1 && mixedWindow.affiliateSales.allTime === 2, "duplicate order rows count once, and the window count uses that same order key");
check(mixedWindow.affiliateSales.stages.bookings === 1 && mixedWindow.affiliateSales.stages.approvedCommissionUsd === 4, "stage bookings and approved commission use the same 7 day window");
check(mixedWindow.affiliateSales.stages.pendingCommissionUsd === 0, "an out-of-week pending sale is outside the stage window");
const md = formatWeeklySeoReportMarkdown(buildWeeklySeoReport({ now, windowDays: 7, affiliateSales: null, viatorBookings: null, tpConversions: null }));
check(md.includes("bookings unknown") && md.includes("cash received unknown") && md.includes("sales ledger unread"), "the weekly report labels unread sales as unknown");
check(formatWeeklySeoReportMarkdown(buildWeeklySeoReport({ now, windowDays: 7, affiliateSales: [], viatorBookings: [], tpConversions: [] })).includes("unresolved"), "the weekly report keeps unresolved click matches separate from confirmed matches");

const leadReport = buildWeeklySeoReport({
  now, windowDays: 7, viatorBookings: [], tpConversions: [],
  affiliateSales: [{ network: "impact", provider: "fever", action_id: "lead-1", order_ref: "LEAD-1", action_name: "Lead", state: "approved", event_at: "2026-12-30T00:00:00Z", commission_usd: 2 }],
});
const leadMd = formatWeeklySeoReportMarkdown(leadReport);
check(leadReport.funnel.confirmedBookings.orders.window === 0 && leadReport.funnel.confirmedBookings.affiliateSales.stages.bookings === 0, "a keyed approved lead is not a provider-confirmed booking in the headline or the stages");
check(leadMd.includes("bookings 0") && leadMd.includes("approved commission $2.00"), "the formatted report keeps the lead commission and shows zero bookings");

const noOrderReport = summarizeConfirmedBookings({
  now, windowDays: 7, viatorBookings: [], tpConversions: [],
  affiliateSales: [{ network: "impact", provider: "fever", action_id: "sale-x", action_name: "Online Sale", state: "approved", event_at: "2026-12-30T00:00:00Z", commission_usd: 5, sale_amount_usd: 50 }],
});
check(noOrderReport.affiliateSales.stages.bookings === 0 && noOrderReport.affiliateSales.stages.approvedCommissionUsd === 5, "a dated approved action with no order stays out of bookings and stays in weekly commission");

const approvedDup = { network: "cj", order_ref: "ORD-1", action_id: "a1", action_name: "Sale", state: "approved", event_at: "2026-12-30T00:00:00Z", provider_updated_at: "2026-12-30T01:00:00Z", commission_usd: 4 };
const reversedDup = { network: "cj", order_ref: "ORD-1", action_id: "a2", action_name: "Sale", state: "reversed", event_at: "2026-12-30T00:00:00Z", provider_updated_at: "2026-12-31T00:00:00Z", commission_usd: 0 };
const dupForward = summarizeConfirmedBookings({ now, windowDays: 7, viatorBookings: [], tpConversions: [], affiliateSales: [approvedDup, reversedDup] });
const dupReverse = summarizeConfirmedBookings({ now, windowDays: 7, viatorBookings: [], tpConversions: [], affiliateSales: [reversedDup, approvedDup] });
check(dupForward.affiliateSales.stages.reversals === 1 && dupReverse.affiliateSales.stages.reversals === 1 && dupForward.affiliateSales.stages.bookings === 0 && dupReverse.affiliateSales.stages.bookings === 0, "a newer status update wins for the same order whichever row arrives first");

const postedOnlyA = { network: "cj", order_ref: "ORD-P", action_name: "Sale", state: "approved", event_at: "2026-12-30T00:00:00Z", posted_at: "2026-12-30T01:00:00Z", commission_usd: 4 };
const postedOnlyB = { network: "cj", order_ref: "ORD-P", action_name: "Sale", state: "reversed", event_at: "2026-12-30T00:00:00Z", posted_at: "2026-12-31T00:00:00Z", commission_usd: 0 };
const postedForward = summarizeConfirmedBookings({ now, windowDays: 7, viatorBookings: [], tpConversions: [], affiliateSales: [postedOnlyA, postedOnlyB] });
const postedReverse = summarizeConfirmedBookings({ now, windowDays: 7, viatorBookings: [], tpConversions: [], affiliateSales: [postedOnlyB, postedOnlyA] });
check(postedForward.affiliateSales.stages.bookings === 0 && postedReverse.affiliateSales.stages.bookings === 0 && postedForward.affiliateSales.stages.reversals === 0 && postedReverse.affiliateSales.stages.reversals === 0, "a later posted_at does not decide a status conflict");

const amountA = { network: "cj", order_ref: "ORD-M", action_name: "Sale", state: "approved", event_at: "2026-12-30T00:00:00Z", commission_usd: 4 };
const amountB = { network: "cj", order_ref: "ORD-M", action_name: "Sale", state: "approved", event_at: "2026-12-30T00:00:00Z", commission_usd: 9 };
const amountForward = summarizeConfirmedBookings({ now, windowDays: 7, viatorBookings: [], tpConversions: [], affiliateSales: [amountA, amountB] });
const amountReverse = summarizeConfirmedBookings({ now, windowDays: 7, viatorBookings: [], tpConversions: [], affiliateSales: [amountB, amountA] });
check(amountForward.affiliateSales.stages.approvedCommissionUsd === amountReverse.affiliateSales.stages.approvedCommissionUsd && amountForward.affiliateSales.stages.bookings === 0 && amountReverse.affiliateSales.stages.bookings === 0, "equal-time conflicting amounts do not depend on row order");

const clashReport = buildWeeklySeoReport({
  now, windowDays: 7, tpConversions: [],
  affiliateSales: [{ network: "viator", provider: "viator", action_id: "BR-SAME", booking_ref: "BR-SAME", state: "reversed", event_at: "2026-12-30T00:00:00Z", commission_usd: 0 }],
  viatorBookings: [{ booking_ref: "BR-SAME", status: "confirmed", original_booking_at: "2026-12-30T00:00:00Z" }],
});
const clashMd = formatWeeklySeoReportMarkdown(clashReport);
check(clashReport.funnel.confirmedBookings.orders.window === 0 && clashReport.funnel.confirmedBookings.affiliateSales.stages.bookings === 0, "a reversed sales row and a confirmed raw feed row for the same booking are not a headline booking");
check(clashMd.includes("Provider-Confirmed Bookings") && clashMd.includes("bookings 0"), "the formatted report does not count the conflicting Viator booking");

const feedOnlyReport = summarizeConfirmedBookings({
  now, windowDays: 7, tpConversions: [], affiliateSales: [],
  viatorBookings: [{ booking_ref: "BR-ONLY", status: "confirmed", original_booking_at: "2026-12-30T00:00:00Z" }],
});
check(feedOnlyReport.orders.window === 1 && feedOnlyReport.affiliateSales.stages.bookings === 1, "a feed-only confirmed Viator booking counts in the headline and the stages");

const futureReport = summarizeConfirmedBookings({
  now, windowDays: 7, viatorBookings: [], tpConversions: [],
  affiliateSales: [{ network: "cj", order_ref: "FUT", action_id: "f1", action_name: "Sale", state: "approved", event_at: "2027-01-02T00:00:00Z", commission_usd: 8 }],
});
check(futureReport.affiliateSales.windowCount === 0 && futureReport.orders.window === 0 && futureReport.affiliateSales.stages.bookings === 0, "a future-dated sale stays out of the current window count, the headline, and the stages");

check(/^-- NOT EXECUTED/m.test(mig), "migration is marked not executed");
check(/b\.status in \('cancelled', 'rejected'\) or c\.state = 'reversed'/.test(mig), "migration lets a feed cancellation win");
check(/BR-1460387381/.test(mig) && /state = 'pending'/.test(mig) && /cancellation_at is not null/.test(mig), "migration changes the stale row state only while pending and only with a feed cancellation");
check(!/commission_usd\s*=\s*0/.test(mig.split("update public.wf_affiliate_commissions")[1] || ""), "the stale-row update does not rewrite the stored commission amount");
check(/when b\.status in \('cancelled', 'rejected'\) then\s+case\s+when b\.currency = 'USD' then b\.confirmed_commission/.test(mig), "a cancellation reports confirmed commission only");
check(/match_status/.test(mig) && /candidate_click_token/.test(mig) && /c\.offer_id = k\.offer_id/.test(mig), "CJ and Impact matches require the same named offer and keep unresolved candidates");
check(/vk\.offer_id = b\.product_code/.test(mig) && !/coalesce\(b\.matched_offer_id, b\.product_code\)/.test(mig), "migration matches a Viator sale only when the joined click offer is the booked product");
check(/c\.action_id is not null/.test(mig), "migration keeps a known report row when the feed status is unknown");
check(!/commission_usd\s*=\s*0/.test(mig.split("update public.wf_affiliate_commissions")[0]), "the view itself never coerces unknown commission to 0");

console.log(`test-affiliate-sales-truth: OK (${checks} checks)`);
