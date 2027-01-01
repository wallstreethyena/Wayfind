#!/usr/bin/env node
// scripts/test-affiliate-sales-truth.mjs — hermetic proof that affiliate sales
// stay truthful and traceable. Fixtures only. Never opens a live database,
// never calls a partner API, never follows an affiliate redirect.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildAffiliateSalesLedger, resolveViatorSale } from "../lib/affiliateSalesLedger.js";
import { summarizeAffiliateStages, formatStageUsd, formatStageCount } from "../lib/affiliateSalesStages.js";
import { viatorCampaign, withViatorTracking, feverOutUrl, feverGoUrl } from "../lib/affiliates.js";
import { viatorAttributedCampaign, extractViatorClickToken } from "../lib/viatorAttribution.js";
import { withImpactSubId2, isClickToken, IMPACT_SUBID_MAX } from "../lib/affiliateClickAttribution.js";
import { normalizeImpactAction, providerFor } from "../lib/affiliateSales.js";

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

const ledger = buildAffiliateSalesLedger({
  commissions: [
    fixture.report,
    { network: "cj", action_id: "cj-ut-1", provider: "undercover_tourist", advertiser_name: "Undercover Tourist", state: "approved", event_at: "2026-12-20T00:00:00Z", sale_amount_usd: 80, commission_usd: 6.4, currency: "USD", click_token: "wf_" + "ab".repeat(16), sub_id: "coupon_wdw" },
    { network: "impact", action_id: "fever-1", provider: "fever", advertiser_name: "Fever", state: "pending", event_at: "2026-12-25T18:00:00Z", sale_amount_usd: 40, commission_usd: 3.2, currency: "USD", click_token: null, sub_id: "christmas_tickets" },
    { network: "impact", action_id: "fever-2", provider: "fever", advertiser_name: "Fever", state: "pending", event_at: "2026-12-25T19:00:00Z", sale_amount_usd: 55, commission_usd: null, currency: "USD", click_token: null, sub_id: "event_detail" },
  ],
  bookings: [
    fixture.booking,
    { booking_ref: "BR-1460333831", status: "confirmed", attribution_status: "unmatched_no_token", currency: "USD", gross_booking_value: 170, original_booking_at: "2026-10-28T01:26:01Z" },
    { booking_ref: "BR-FUTURE", status: "confirmed", attribution_status: "matched", matched_click_token: "wfv_" + "cd".repeat(16), matched_surface: "guide", matched_page_key: "g-sarasota", matched_offer_id: "136885P3", currency: "USD", gross_booking_value: 90, estimated_commission: null, original_booking_at: "2026-12-28T00:00:00Z" },
  ],
  clicks: [{ click_token: "wf_" + "ab".repeat(16), surface: "coupons_tab", page: "/coupons", offer_id: "5", content_id: null, clicked_at: "2026-12-19T00:00:00Z" }],
});
check(ledger.filter((r) => r.action_id === "BR-1460387381").length === 1, "the cancelled booking appears once");
check(ledger.find((r) => r.action_id === "BR-1460387381").state === "reversed", "ledger row for the cancelled booking is reversed");
check(ledger.find((r) => r.action_id === "cj-ut-1").matched_to_click === true, "the CJ sale with a stored click token matches");
check(ledger.find((r) => r.action_id === "fever-1").matched_to_click === false, "a Fever sale with only a surface tag does not match a click");
check(ledger.find((r) => r.action_id === "BR-FUTURE").matched_to_click === true, "a Viator booking matched to its campaign click token matches");
check(ledger.find((r) => r.action_id === "BR-FUTURE").commission_usd === null, "unknown Viator commission stays null");

// ── 2. Stages stay separate; unknown is not zero ──
const stages = summarizeAffiliateStages({ sales: ledger, qualifiedClicks: 12 });
check(stages.qualifiedClicks === 12, "qualified clicks stay their own stage");
check(stages.reversals === 1, "the cancellation is counted as a reversal");
check(stages.bookings === ledger.filter((r) => r.state !== "reversed").length, "bookings exclude reversals");
check(stages.pendingCommissionUsd === 3.2, "pending commission sums only known pending amounts");
check(stages.pendingCommissionUnknownCount === 3, "pending rows with unknown commission are counted as unknown, not added as zero");
check(stages.approvedCommissionUsd === 6.4, "approved commission is separate from pending");
check(stages.cashReceivedUsd === 0, "no paid row means cash received is a known zero");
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
check(/^-- NOT EXECUTED/m.test(mig), "migration is marked not executed");
check(/b\.status in \('cancelled', 'rejected'\) or c\.state = 'reversed'/.test(mig), "migration lets a feed cancellation win");
check(/BR-1460387381/.test(mig) && /state = 'pending'/.test(mig), "migration names the stale pending row and only rewrites it while pending");
check(!/commission_usd\s*=\s*0/.test(mig.split("update public.wf_affiliate_commissions")[0]), "the view itself never coerces unknown commission to 0");

console.log(`test-affiliate-sales-truth: OK (${checks} checks)`);
