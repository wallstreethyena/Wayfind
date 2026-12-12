#!/usr/bin/env node
/**
 * check-fareharbor-commerce — the FareHarbor (FHDN) provider ships DARK and its
 * booking webhook keeps ZERO PII, proven by CALLING the code, not reading it.
 *
 * Properties under lock (each asserted on a returned value or a real Response):
 *   1. fareharborTrackedUrl returns null with no FAREHARBOR_ASN, and for any host
 *      that is not fareharbor.com. With an ASN it sets asn, asn-ref (only when a
 *      click id is present), ref (only when a surface is present), fallback=simple
 *      and full-items=yes, once each, and a crafted click id cannot add a param.
 *   2. The 19-row registry builds the documented URL shapes; the only Viator
 *      pairings are the four unverified candidates and nothing else.
 *   3. PROVIDERS.fareharbor fails closed through resolveOffer and through the real
 *      /api/commerce/go handler without an ASN, and attributes with one.
 *   4. The webhook route: 503 with no secret, 401 on a missing or wrong key, 200
 *      on the right key, never a GET.
 *   5. The sanitised booking contains none of a planted name, email, phone or note,
 *      and the commission estimate is round(0.15 * max(0, pretax - refunded)).
 *
 * NO NETWORK. FareHarbor's public JSON (GET /api/v1/companies/<short>/items/<pk>/)
 * is how each registry row was checked by hand on 2026-12-11; the HTML embed URL
 * answers 200 for an invented id, so a status check on it would prove nothing. That
 * check is a manual step, never a guard: a guard must not depend on a partner site.
 */
process.env.WF_SUPPRESS_ANALYTICS = "1";

let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };
// Hermetic: the verdict never reads the shell's value of either variable. Both are
// cleared here and then set explicitly by each case below.
delete process.env.FAREHARBOR_ASN;
delete process.env.FAREHARBOR_WEBHOOK_SECRET;

const offers = await import("../lib/fareharborOffers.js");
const { FAREHARBOR_OFFERS, fareharborOfferById, fareharborOfferForViatorCode, fareharborDestinationById, fareharborTrackedUrl } = offers;
const { PROVIDERS, resolveOffer, FALLBACK } = await import("../lib/commerceProviders.js");
const booking = await import("../lib/fareharborBooking.js");

// ── 1. tracking ───────────────────────────────────────────────────────────
const ITEM = "https://fareharbor.com/embeds/book/getupandgokayaking-tampa/items/242660/?full-items=yes&flow=725359";
ok(fareharborTrackedUrl(ITEM, { clickId: "abc12345", subId: "place_page" }, {}) === null, "no FAREHARBOR_ASN: null (the provider is dark)");
ok(fareharborTrackedUrl(ITEM, { clickId: "abc12345" }, { FAREHARBOR_ASN: "   " }) === null, "a blank FAREHARBOR_ASN is unset, not a value");
ok(fareharborTrackedUrl(ITEM, {}, { FAREHARBOR_ASN: "has space&asn=evil" }) === null, "an ASN that is not a plain token is refused rather than encoded into a link");
const t = fareharborTrackedUrl(ITEM, { clickId: "abc12345", subId: "place_page" }, { FAREHARBOR_ASN: "wayfind" });
ok(!!t, "positive control: with an ASN a fareharbor.com URL is tracked");
const tu = new URL(t || "https://invalid.test/");
ok(tu.hostname === "fareharbor.com" && tu.pathname === "/embeds/book/getupandgokayaking-tampa/items/242660/", "the path survives tracking");
ok(tu.searchParams.get("asn") === "wayfind", "asn is set");
ok(tu.searchParams.get("asn-ref") === "abc12345", "asn-ref carries the click id");
ok(tu.searchParams.get("ref") === "place_page", "ref carries the surface");
ok(tu.searchParams.get("fallback") === "simple", "fallback=simple");
ok(tu.searchParams.get("full-items") === "yes", "full-items=yes");
ok(tu.searchParams.get("flow") === "725359", "an existing flow param is kept");
for (const k of ["asn", "asn-ref", "ref", "fallback", "full-items", "flow"]) ok(tu.searchParams.getAll(k).length === 1, `${k} appears exactly once`);
const bare = new URL(fareharborTrackedUrl(ITEM, {}, { FAREHARBOR_ASN: "wayfind" }));
ok(!bare.searchParams.has("asn-ref") && !bare.searchParams.has("ref"), "no click id and no surface: asn-ref and ref are absent, not empty");
const crafted = new URL(fareharborTrackedUrl(ITEM, { clickId: "x&asn=evil", subId: "a&ref=b#c" }, { FAREHARBOR_ASN: "wayfind" }));
ok(crafted.searchParams.getAll("asn").length === 1 && crafted.searchParams.get("asn") === "wayfind", "a crafted click id cannot add or override asn");
ok(crafted.hash === "", "a crafted surface cannot add a fragment");
for (const bad of ["https://evil.com/embeds/book/x/", "https://fareharbor.com.evil.com/embeds/book/x/", "https://notfareharbor.com/x", "http://fareharbor.com/embeds/book/x/", "javascript:alert(1)//fareharbor.com", "not a url", "", null]) {
  ok(fareharborTrackedUrl(bad, { clickId: "abc12345" }, { FAREHARBOR_ASN: "wayfind" }) === null, `refused: ${String(bad)}`);
}
ok(!!fareharborTrackedUrl("https://www.fareharbor.com/embeds/book/x/", {}, { FAREHARBOR_ASN: "wayfind" }), "www.fareharbor.com is accepted (anchored host regex, not a blanket deny)");
for (const bad of ["https://user@fareharbor.com/embeds/book/x/", "https://user:pw@fareharbor.com/embeds/book/x/", "https://fareharbor.com:8443/embeds/book/x/", "https://fareharbor.com@evil.com/embeds/book/x/", "https://:pw@fareharbor.com/embeds/book/x/"]) {
  ok(fareharborTrackedUrl(bad, { clickId: "abc12345" }, { FAREHARBOR_ASN: "wayfind" }) === null, `credentials or a port are refused: ${bad}`);
}

// ── 2. registry ───────────────────────────────────────────────────────────
ok(FAREHARBOR_OFFERS.length === 19, `19 registry rows (got ${FAREHARBOR_OFFERS.length})`);
ok(new Set(FAREHARBOR_OFFERS.map((o) => o.offerId)).size === 19, "offer ids are unique");
ok(fareharborDestinationById("fh-getupandgokayaking-tampa-242660") === "https://fareharbor.com/embeds/book/getupandgokayaking-tampa/items/242660/?full-items=yes&flow=725359", "item + flow URL shape");
ok(fareharborDestinationById("fh-discoverfloridatours-254975") === "https://fareharbor.com/embeds/book/discoverfloridatours/items/254975/?full-items=yes", "item without flow URL shape");
ok(fareharborDestinationById("fh-islandferry") === "https://fareharbor.com/embeds/book/islandferry/?full-items=yes", "company level URL shape");
ok(fareharborDestinationById("fh-nope") === null && fareharborDestinationById("") === null && fareharborDestinationById(undefined) === null, "unknown ids resolve to null");
ok(fareharborDestinationById("https://evil.com/") === null, "a URL passed as an offer id is not an id");
for (const o of FAREHARBOR_OFFERS) {
  const d = fareharborDestinationById(o.offerId);
  ok(!!d && new URL(d).hostname === "fareharbor.com" && new URL(d).searchParams.get("full-items") === "yes", `${o.offerId}: destination is fareharbor.com with full-items=yes`);
  ok(typeof o.label === "string" && o.label.length > 3, `${o.offerId}: has FareHarbor's own item or company name as label`);
  ok(fareharborOfferById(o.offerId) === o, `${o.offerId}: round-trips through fareharborOfferById`);
}
for (const gift of ["boattoursjohnspass-new", "wildwillysairboattours", "kayakingsrq", "floridakayaktours"]) {
  const o = FAREHARBOR_OFFERS.find((x) => x.shortname === gift);
  ok(o && o.item === null && o.flow === null && o.viator === null, `${gift}: company level row (its known item id was a Gift Card)`);
}
const viatorCodes = FAREHARBOR_OFFERS.filter((o) => o.viator).map((o) => o.viator).sort();
ok(JSON.stringify(viatorCodes) === JSON.stringify(["120329P1", "169791P1", "192986P1", "5624P1"]), `only the four candidate Viator pairings remain (got ${viatorCodes})`);
ok(fareharborOfferForViatorCode("192986p1")?.shortname === "coastalkayakcharters", "a Viator code finds its candidate row");
ok(fareharborOfferForViatorCode("123164P1") === null && fareharborOfferForViatorCode("108117P1") === null && fareharborOfferForViatorCode("68831P1") === null, "dropped Viator pairings stay dropped");

// ── 3. provider, fail closed ──────────────────────────────────────────────
ok(PROVIDERS.fareharbor && PROVIDERS.fareharbor.requireTracking === true, "PROVIDERS.fareharbor is requireTracking");
ok(PROVIDERS.fareharbor.hosts.some((rx) => rx.test("fareharbor.com")) && !PROVIDERS.fareharbor.hosts.some((rx) => rx.test("fareharbor.com.evil.com")), "hosts allow fareharbor.com and not a suffix attack");
const dark = await resolveOffer("fareharbor", "fh-getupandgokayaking-tampa-242660", { clickId: "abc12345", subId: "place_page" });
ok(dark.error === "tracking-failed" && !dark.dest, `without an ASN resolveOffer fails closed (got ${dark.error || dark.dest})`);
ok((await resolveOffer("fareharbor", "fh-unknown", {})).error === "offer-not-found", "an unknown offer id is offer-not-found");
process.env.FAREHARBOR_ASN = "wayfind";
const live = await resolveOffer("fareharbor", "fh-getupandgokayaking-tampa-242660", { clickId: "abc12345", subId: "place_page" });
const lu = new URL(live.dest || "https://invalid.test/");
ok(!live.error && lu.hostname === "fareharbor.com" && lu.searchParams.get("asn") === "wayfind" && lu.searchParams.get("asn-ref") === "abc12345" && lu.searchParams.get("ref") === "place_page", `with an ASN resolveOffer attributes (got ${live.error || live.dest})`);
ok(live.sourceUrl === ITEM, "sourceUrl is the untracked registry URL");

// The REAL redirect handler, both ways.
const go = await import("../app/api/commerce/go/route.js");
const hit = (qs) => go.GET(new Request("https://wayfind.test/api/commerce/go?" + qs, { headers: { "user-agent": "Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile Safari" } }));
const goLive = await hit("provider=fareharbor&offer=fh-getupandgokayaking-tampa-242660&surface=place_page&click_id=abc12345-6789");
const goLoc = new URL(goLive.headers.get("location") || "https://invalid.test/", "https://wayfind.test");
ok(goLive.status === 302 && goLoc.hostname === "fareharbor.com" && goLoc.searchParams.get("asn-ref") === "abc12345-6789", `route: attributed 302 carrying the click id (got ${goLive.status} ${goLoc.href})`);
delete process.env.FAREHARBOR_ASN;
const goDark = await hit("provider=fareharbor&offer=fh-getupandgokayaking-tampa-242660&surface=place_page&click_id=abc12345-6789");
const darkLoc = new URL(goDark.headers.get("location") || "https://invalid.test/", "https://wayfind.test");
ok(goDark.status === 302 && darkLoc.hostname === "wayfind.test" && darkLoc.pathname === FALLBACK, `route: without an ASN the click lands on our own site (got ${darkLoc.href})`);

// ── 4. webhook route ──────────────────────────────────────────────────────
const hook = await import("../app/api/commerce/postback/fareharbor/route.js");
ok(typeof hook.POST === "function" && hook.GET === undefined && hook.PUT === undefined, "the webhook exports POST and nothing else");
ok(JSON.stringify(Object.keys(hook).sort()) === JSON.stringify(["POST", "dynamic", "runtime"]), `the route module exports exactly POST, dynamic, runtime (got ${Object.keys(hook).sort()})`);
ok(hook.runtime === "nodejs" && hook.dynamic === "force-dynamic", "nodejs runtime, dynamic");
const PLANT = { name: "Zebediah Quillfeather", email: "zebediah.quill@example.org", phone: "+1 727 555 0143", note: "Allergic to kelp, gate code 99417" };
const body = {
  booking: {
    uuid: "0f8fad5b-d9cb-469f-a165-70867728950e", pk: 987654, status: "booked", customer_count: 2,
    availability: { pk: 55, start_at: "2026-12-20T15:00:00-0500", item: { pk: 242660, name: PLANT.note } },
    contact: { name: PLANT.name, email: PLANT.email, phone: PLANT.phone },
    customers: [{ name: PLANT.name, email: PLANT.email, phone: PLANT.phone, note: PLANT.note }],
    note: PLANT.note, waivers: [{ signed_by: PLANT.name, text: PLANT.note }],
    pretax_subtotal: 20000, amount_refunded: 5000, receipt_taxes: 1400, receipt_total: 21400, amount_paid: 21400, currency: "USD",
  },
};
const post = (qs, b, method = "POST") => hook.POST(new Request("https://wayfind.test/api/commerce/postback/fareharbor" + qs, { method, headers: { "content-type": "application/json" }, body: typeof b === "string" ? b : JSON.stringify(b) }));
let r = await post("?key=s3cret", body);
ok(r.status === 503, `no FAREHARBOR_WEBHOOK_SECRET: 503, nothing accepted (got ${r.status})`);
process.env.FAREHARBOR_WEBHOOK_SECRET = "s3cret-value";
r = await post("", body); ok(r.status === 401, `missing key: 401 (got ${r.status})`);
r = await post("?key=", body); ok(r.status === 401, `empty key: 401 (got ${r.status})`);
r = await post("?key=wrong", body); ok(r.status === 401, `wrong key: 401 (got ${r.status})`);
r = await post("?key=s3cret-valu", body); ok(r.status === 401, `a prefix of the key: 401 (got ${r.status})`);
r = await post("?key=s3cret-value-and-more", body); ok(r.status === 401, `the key plus more: 401 (got ${r.status})`);
r = await post("?key=s3cret-value", body);
const rj = await r.json();
ok(r.status === 200 && rj.ok === true, `right key: 200 {ok:true} (got ${r.status} ${JSON.stringify(rj)})`);
ok(/no-store/.test(r.headers.get("cache-control") || ""), "the response is no-store");
r = await post("?key=s3cret-value", "{not json"); ok(r.status === 400, `bad JSON with the right key: 400 (got ${r.status})`);
r = await post("?key=s3cret-value", { booking: { status: "booked" } }); ok(r.status === 400, `a booking with no id: 400 (got ${r.status})`);
r = await post("?key=s3cret-value", { booking: { uuid: "0f8fad5b-d9cb-469f-a165-70867728950e", status: "exploded" } }); ok(r.status === 400, `an unknown status: 400 (got ${r.status})`);
r = await post("?key=s3cret-value", " ".repeat(200001)); ok(r.status === 413, `an oversize body: 413 (got ${r.status})`);

// ── 5. sanitised output, commission ───────────────────────────────────────
const s = booking.sanitizeFareharborBooking(body);
ok(!!s, "positive control: the planted booking sanitises to an object");
const flat = JSON.stringify(s);
const events = JSON.stringify(booking.fareharborPostbackEvents(s));
for (const [k, v] of Object.entries(PLANT)) {
  ok(!flat.includes(v) && !events.includes(v), `the planted ${k} appears nowhere in the sanitised booking or its events`);
  ok(!flat.includes(v.split(" ")[0]) && !events.includes(v.split(" ")[0]), `the first word of the planted ${k} does not either`);
}
ok(s.hasSavedName === true && s.hasSavedPhone === true && s.hasSavedEmail === true, "presence flags are true when the contact had a name, phone and email");
const none = booking.sanitizeFareharborBooking({ booking: { uuid: "0f8fad5b-d9cb-469f-a165-70867728950e", status: "booked", contact: { name: "", email: null } } });
ok(none.hasSavedName === false && none.hasSavedPhone === false && none.hasSavedEmail === false, "presence flags are false when absent");
const allowed = ["booking_uuid", "booking_pk", "status", "item_pk", "availability_pk", "activity_start_at", "currency", "pretax_subtotal_cents", "receipt_taxes_cents", "receipt_total_cents", "amount_paid_cents", "amount_refunded_cents", "customer_count", "hasSavedName", "hasSavedPhone", "hasSavedEmail", "commission_estimate_cents"];
ok(JSON.stringify(Object.keys(s).sort()) === JSON.stringify(allowed.slice().sort()), `the sanitised object has exactly the allowlisted keys (got ${Object.keys(s)})`);
ok(s.booking_uuid === "0f8fad5b-d9cb-469f-a165-70867728950e" && s.booking_pk === 987654 && s.item_pk === 242660 && s.customer_count === 2, "ids and counts are kept");
ok(s.commission_estimate_cents === 2250, `15% of (20000 - 5000) = 2250 (got ${s.commission_estimate_cents})`);
ok(booking.estimateCommissionCents(20000, 0) === 3000, "15% of 20000 = 3000");
ok(booking.estimateCommissionCents(20000, 20000) === 0 && booking.estimateCommissionCents(20000, 99999) === 0, "a full or over-refund floors at 0, never negative");
ok(booking.estimateCommissionCents(333, 0) === 50, "rounds (15% of 333 = 49.95 -> 50)");
ok(booking.estimateCommissionCents(undefined, undefined) === 0, "missing amounts are 0");
const evs = booking.fareharborPostbackEvents(s);
ok(evs.length === 2 && evs[0].event === "provider_postback_received" && evs[1].event === "booking_confirmed", "a booked booking emits provider_postback_received then booking_confirmed");
ok(booking.fareharborPostbackEvents({ ...s, status: "cancelled" })[1].event === "booking_cancelled", "a cancelled booking emits booking_cancelled");
ok(evs[1].props.commission_estimate === 22.5 && evs[1].props.gross_booking_value === 214 && evs[1].props.provider === "fareharbor", "event values are dollars, whitelisted by commercePayload");
ok(evs[0].props.offer_id === "fh-getupandgokayaking-tampa-242660", "the event carries our offer id for a known item pk");
ok(booking.keyMatches("a", "a") === true && booking.keyMatches("a", "") === false && booking.keyMatches("", "") === false && booking.keyMatches(null, "a") === false, "keyMatches: equal true; unset secret and empty key never match");

// ── 6. status, amounts, ids ───────────────────────────────────────────────
const UUID = "0f8fad5b-d9cb-469f-a165-70867728950e";
const mk = (over) => ({ booking: { ...body.booking, ...over } });
const cancelledB = booking.sanitizeFareharborBooking(mk({ status: "cancelled" }));
const rebookedB = booking.sanitizeFareharborBooking(mk({ status: "rebooked" }));
ok(cancelledB.commission_estimate_cents === 0 && rebookedB.commission_estimate_cents === 0, "commission estimate is 0 unless the booking is booked");
const rebookedEvs = booking.fareharborPostbackEvents(rebookedB);
ok(rebookedEvs[1].event === "booking_cancelled" && !rebookedEvs.some((e) => e.event === "booking_confirmed"), "a rebooked (replaced) booking never emits booking_confirmed");
ok(rebookedEvs[1].props.commission_estimate === undefined || rebookedEvs[1].props.commission_estimate === 0, "a rebooked booking carries no commission value");
ok(booking.fareharborPostbackEvents(cancelledB)[1].props.commission_estimate === 0 || booking.fareharborPostbackEvents(cancelledB)[1].props.commission_estimate === undefined, "a cancelled booking carries no commission value");
ok(booking.fareharborPostbackEvents({ ...cancelledB, commission_estimate_cents: 999 })[1].props.commission_estimate === 0 && booking.fareharborPostbackEvents({ ...rebookedB, commission_estimate_cents: 999 })[1].props.commission_estimate === 0, "even a hand-built non-booked booking with a commission figure emits 0 (the event layer enforces it too)");
const amt = (v) => booking.sanitizeFareharborBooking(mk({ pretax_subtotal: v, amount_refunded: 0 })).pretax_subtotal_cents;
ok(amt(1250) === 1250 && amt("1250") === 1250 && amt(0) === 0 && amt(10000000) === 10000000, "integer cents (number or digit string) in range are kept");
for (const bad of ["12.50", 12.5, -5, 10000001, "1e3", "-5", NaN, Infinity, "", " 12 ", {}, [], null, true]) ok(amt(bad) === 0, `an invalid amount is 0, never rounded or repaired: ${JSON.stringify(bad)}`);
ok(booking.sanitizeFareharborBooking(mk({ uuid: "not-a-canonical-uuid", pk: null })) === null, "a non-canonical uuid with no pk is unrecognised");
ok(booking.sanitizeFareharborBooking(mk({ uuid: "0f8fad5b-d9cb-469f-a165-7086772895", pk: null })) === null, "a truncated uuid is refused");
ok(booking.sanitizeFareharborBooking(mk({ uuid: "not-a-canonical-uuid", pk: 77 })).booking_uuid === null, "a non-canonical uuid is dropped, the pk still identifies the booking");
ok(booking.sanitizeFareharborBooking(mk({ uuid: UUID.toUpperCase() })).booking_uuid === UUID.toUpperCase(), "a canonical uuid is kept");
const u1 = booking.deterministicEventUuid(["a", 1, "booking_confirmed", "booked", 100]);
ok(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(u1), `the event uuid is a canonical v5 style uuid (got ${u1})`);
ok(u1 === booking.deterministicEventUuid(["a", 1, "booking_confirmed", "booked", 100]), "same parts, same uuid");
ok(u1 !== booking.deterministicEventUuid(["a", 1, "booking_confirmed", "booked", 101]) && u1 !== booking.deterministicEventUuid(["a", 1, "booking_cancelled", "booked", 100]), "different amounts or event, different uuid");

// ── 7. end to end: what actually leaves the route ─────────────────────────
// The route is POSTed to for real with planted personal data in the body AND in the request
// headers, and global fetch is stubbed so the exact PostHog request bodies can be read.
// Suppression is switched off for this block only and set back to "1" afterwards.
const PL = { ...PLANT, ip: "203.0.113.77", ua: "PlantedAgent/9.9 (Secret Device)", voucher: "VOUCHER-777-PRIVATE", cookie: "cookie-secret-4242" };
const e2eBody = (over) => ({
  booking: { ...body.booking, voucher_number: PL.voucher, affiliate_company: { name: PL.name }, ...over },
});
const captured = [];
const realFetch = globalThis.fetch;
process.env.WF_SUPPRESS_ANALYTICS = "0";
process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_guardkey1234";
process.env.FAREHARBOR_WEBHOOK_SECRET = "s3cret";
globalThis.fetch = async (url, init) => { captured.push({ url: String(url), body: init && init.body ? String(init.body) : "" }); return { ok: true, status: 200, json: async () => ({}) }; };
const settle = async (n) => { for (let i = 0; i < 150 && captured.length < n; i++) await new Promise((res) => setTimeout(res, 20)); await new Promise((res) => setTimeout(res, 30)); };
const send = (b) => hook.POST(new Request("https://wayfind.test/api/commerce/postback/fareharbor?key=s3cret", {
  method: "POST",
  headers: { "content-type": "application/json", "user-agent": PL.ua, "x-forwarded-for": PL.ip, "x-real-ip": PL.ip, cookie: "wf=" + PL.cookie },
  body: JSON.stringify(b),
}));
try {
  const r1 = await send(e2eBody({}));
  await settle(2);
  ok(r1.status === 200 && captured.length === 2, `positive control: a booked booking produced exactly 2 PostHog requests (status ${r1.status}, got ${captured.length}), so every absence below is meaningful`);
  const parsed = captured.map((c) => JSON.parse(c.body));
  const BASE = ["$insert_id", "$lib", "$process_person_profile", "merchant", "offer_id", "provider"];
  const VALUE = ["booking_status", "commission_estimate", "currency", "gross_booking_value"];
  for (const p of parsed) {
    ok(JSON.stringify(Object.keys(p).sort()) === JSON.stringify(["api_key", "distinct_id", "event", "properties", "uuid"]), `${p.event}: the request body has exactly the expected top level keys (got ${Object.keys(p).sort()})`);
    const want = (p.event === "booking_confirmed" ? BASE.concat(VALUE) : BASE).slice().sort();
    ok(JSON.stringify(Object.keys(p.properties).sort()) === JSON.stringify(want), `${p.event}: properties are exactly the allow-listed keys (got ${Object.keys(p.properties).sort()})`);
    ok(p.properties.$insert_id === p.uuid && /^[0-9a-f-]{36}$/.test(p.uuid), `${p.event}: carries a deterministic uuid, also sent as $insert_id`);
  }
  ok(parsed.map((p) => p.event).join() === "provider_postback_received,booking_confirmed", `events are provider_postback_received then booking_confirmed (got ${parsed.map((p) => p.event)})`);
  const wire = captured.map((c) => c.url + " " + c.body).join("\n");
  for (const [k, v] of Object.entries(PL)) ok(!wire.includes(v), `the planted ${k} is in no request that leaves the route`);
  ok(!wire.includes("s3cret") && !/key=/.test(wire), "neither the webhook key nor a 'key=' query string leaves the route");
  ok(!wire.includes("wayfind.test") && !wire.includes("/api/commerce/postback"), "the request URL does not leave the route");
  // FareHarbor re-sends a booking on every update: the same booking collapses, a changed one does not.
  const first = parsed.map((p) => p.uuid);
  await send(e2eBody({})); await settle(4);
  ok(captured.length === 4 && JSON.parse(captured[2].body).uuid === first[0] && JSON.parse(captured[3].body).uuid === first[1], "a re-sent identical booking carries the SAME event uuids, so PostHog collapses it");
  await send(e2eBody({ receipt_total: 99999 })); await settle(6);
  ok(captured.length === 6 && JSON.parse(captured[5].body).uuid !== first[1], "a booking whose amounts changed carries a NEW uuid");
  const before = captured.length;
  await send(e2eBody({ status: "rebooked" })); await settle(before + 2);
  const rb = captured.slice(before).map((c) => JSON.parse(c.body));
  ok(rb.length === 2 && rb[1].event === "booking_cancelled" && rb[1].properties.commission_estimate === 0, "end to end: rebooked emits booking_cancelled with a 0 commission estimate, never booking_confirmed");
} finally {
  globalThis.fetch = realFetch;
  process.env.WF_SUPPRESS_ANALYTICS = "1";
  delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
}

delete process.env.FAREHARBOR_ASN;
delete process.env.FAREHARBOR_WEBHOOK_SECRET;
if (fail.length) {
  console.error("check-fareharbor-commerce: FAIL");
  for (const f of fail) console.error("  - " + f);
  process.exit(1);
}
console.log(`check-fareharbor-commerce: OK — ${pass} assertions (dark without FAREHARBOR_ASN, attributed with it, only fareharbor.com, 19 registry rows, webhook 503/401/200, planted PII absent, 15% estimate math)`);
