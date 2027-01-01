// Group Vote quick create (owner redesign 2026-11-28: "really weird and
// difficult to use"): one screen, a swipe rail of spots, a sticky "Send to
// group", optional name, no friend-name form; friends' numbers never leave the
// phone. Plus the voter's own opt-in to Wayfind texts, kept with proof of
// consent, and STOP handling. No network.
import assert from "node:assert/strict";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { createGroupPlanRepository } from "../lib/groupPlanRepository.js";
import { twilioSignature } from "../lib/reserveSms.js";
import { POST as receiveSms } from "../app/api/sms/inbound/route.js";
import { groupShareMessage, SMS_SUBSCRIBE_CONSENT_TEXT, SMS_SUBSCRIBE_CONSENT_VERSION } from "../lib/groupPlanShareText.js";
import { smsKeyword } from "../lib/smsKeywords.js";

// Run the real route with a complete synthetic environment. No developer or
// CI credentials, rollout flags, or sender configuration enter the fixture.
const settings = {
  SUPABASE_URL: "https://storage.invalid", SUPABASE_SERVICE_ROLE_KEY: "fixture-key",
  TWILIO_AUTH_TOKEN: "fixture-signature-secret", TWILIO_ACCOUNT_SID: "AC" + "a".repeat(32),
  RESERVE_SMS_CALLBACK_BASE: "https://example.invalid", WF_GROUP_PLAN_SMS_ENABLED: "0",
  NEXT_PUBLIC_GROUP_PLANS_ENABLED: "0", WF_GROUP_PLANS_ENABLED: "0",
};
if (!process.argv.includes("--fixture-child")) {
  const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), "--fixture-child"], {
    env: settings, stdio: "inherit",
  });
  if (child.error) throw child.error;
  process.exit(child.status ?? 1);
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFileSync(path.join(ROOT, f), "utf8");
let n = 0;
const ok = (v, m) => { assert.ok(v, m); n++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

// One short screen.
const UI = await loadComponent(path.join(ROOT, "app/group-plans/GroupPlanClient.js"), ROOT);
ok(typeof UI.GroupQuickCreate === "function", "quick create component exists");
const html = renderToStaticMarkup(React.createElement(UI.GroupQuickCreate, { placeId: "p1", placeName: "Ulele", session: {} }));
ok(/class="gq-rail"/.test(html), "spots sit in one horizontal swipe rail");
ok(/Add a place/.test(html), "search hides behind a small + Add a place tile");
ok(/Send to group/.test(html) && /class="gq-bar"/.test(html), "a sticky Send to group bar is always visible");
ok(!/Friend 1|Who’s voting\?|Your people &amp; your text|Let (?:Santa|Wayfind) pick|Santa/.test(html), "no friend-name form, people step or extra buttons");
ok(!/required=""/.test(html), "nothing is required except a spot and a time, so the button never silently fails");
ok(/optional/.test(html), "the organizer's name is optional");
// Every option shows a real photo: its own credited one, else the shared card photo for that same place.
const railHtml = renderToStaticMarkup(React.createElement(UI.GroupQuickCreate, { placeId: "ChIJplaceAAAAAAAAAAAAAAAA", placeName: "Mall", session: null, demo: true, initialPool: [
  { id: "ChIJplaceAAAAAAAAAAAAAAAA", kind: "place", name: "Mall", city: "manatee-sarasota", category: "shopping", score: 93 },
  { id: "ChIJotherBBBBBBBBBBBBBBBB", kind: "place", name: "Circle", city: "Sarasota", category: "shopping", score: 96, photo: "https://upload.wikimedia.org/x.jpg", photoAttr: "Credit Line" },
  { id: "vx_1", kind: "experience", name: "Boat tour", score: 95 },
] }));
ok(/data-card-photo-request="\/api\/photo\?place=ChIJplaceAAAAAAAAAAAAAAAA(?:&|&amp;)s=card/.test(railHtml), "a place without its own credited photo asks the shared card photo lane");
ok(!/<img[^>]+src="\/api\/photo\?place=/.test(railHtml), "the rail does not put a bare /api/photo URL on an img, which answers 404");
ok(railHtml.includes('src="https://upload.wikimedia.org/x.jpg"') && railHtml.includes("Credit Line"), "a credited photo shows with its credit line");
ok(!/manatee-sarasota/i.test(railHtml) && /Sarasota/.test(railHtml), "a region slug never shows as the city");
const client = read("app/group-plans/GroupPlanClient.js");
ok(/mode==="new"\?<GroupQuickCreate /.test(client), "the new-vote page uses the quick form");
ok(/openGroup:true,autoStart:true,invitees:\[\]/.test(client), "one open group link, started at once, no stored friends");
ok(/canShareNatively\(\)\)\{\s*\/\/[\s\S]{0,300}shareNatively\(\{title:"Group Vote on Wayfind"/.test(client) && !/navigator\.share\(/.test(client), "creating goes straight to the phone's share sheet through the one shared share path");
ok(/<GroupTextInvite key=\{created\.id\} body=\{body\} single=\{false\} onNotice=\{setNotice\} remember\/>/.test(client), "ready screen offers Messages and the contact picker");
const css = read("app/group-plans/GroupFrame.js");
ok(/\.gq-rail\{[^}]*scroll-snap-type:x mandatory/.test(css) && /\.gq-slot\{flex:0 0 72%/.test(css), "snap scrolling with a peek of the next card");
ok(/\.gq-bar\{position:fixed;[^}]*env\(safe-area-inset-bottom\)/.test(css), "the send bar clears the iPhone home bar");

// Contacts stay on the phone.
const invite = read("app/group-plans/GroupTextInvite.js");
ok(/navigator\.contacts\.select\(remember \? \["name", "tel"\] : \["tel"\]/.test(invite), "contact picker asks only for picked names and numbers");
ok(/window\.localStorage\.setItem\(RECENT_KEY/.test(invite) && !/fetch\(/.test(invite), "recent picks are kept on the device only, never sent to Wayfind");

// The text says who it's from, never "Organizer".
ok(groupShareMessage({ organizerName: "Organizer", places: [{ name: "Ulele" }], url: "https://x.test/v" }).startsWith("I started"), "no name reads as 'I started', never 'Organizer started'");
ok(groupShareMessage({ organizerName: "gabe", places: [{ name: "Ulele" }], url: "https://x.test/v" }).startsWith("Gabe started"), "a given name leads the text");

// Voter opt-in: their own unticked box, full disclosure, proof of consent.
for (const part of ["recurring automated marketing texts", "up to 4 a month", "Consent isn’t required", "Msg & data rates may apply", "Reply STOP to cancel", "HELP for help"]) ok(SMS_SUBSCRIBE_CONSENT_TEXT.includes(part), `consent says: ${part}`);
eq(SMS_SUBSCRIBE_CONSENT_VERSION, "2026-12-02", "consent wording is versioned");
const ballot = read("app/group-plans/GroupBallot.js");
ok(/useState\(false\)/.test(ballot) && /subscribeConsent:true,subscribePhone:voterPhone\.trim\(\),subscribeName:subscriberName/.test(ballot), "only a ticked box sends the voter's name and number");
const service = read("lib/groupPlanService.js");
ok(/command\.subscribeConsent === true \? toE164\(command\.subscribePhone\) : null/.test(service), "the server saves a number only with the consent flag and a valid US number");
ok(/consentText: SMS_SUBSCRIBE_CONSENT_TEXT, consentVersion: SMS_SUBSCRIBE_CONSENT_VERSION/.test(service), "the stored consent wording comes from the server, never the browser");
ok(/!execCmd\.declined/.test(service), "a voter who can't make it isn't signed up");
const route = read("app/api/group-plans/[id]/route.js");
ok(/x-forwarded-for/.test(route) && /user-agent/.test(route), "IP and device are kept as proof of consent");
const sql = read("supabase/migrations/20261128175909_sms_subscribers.sql");
ok(/enable row level security/.test(sql) && /revoke all on public\.wf_sms_subscribers from anon, authenticated/.test(sql), "subscriber list is owner-only (service role)");
ok(/wf_sms_consent_log/.test(sql), "every opt-in and opt-out is logged");

// STOP and HELP.
eq(["STOP", "stop ", "Unsubscribe", "cancel", "END", "quit", "STOPALL", "help", "hello"].map(smsKeyword), ["stop", "stop", "stop", "stop", "stop", "stop", "stop", "help", null], "carrier stop and help words");
const inbound = read("app/api/sms/inbound/route.js");
ok(/validTwilioSignature\(/.test(inbound) && /markSmsUnsubscribed/.test(inbound), "STOP from Twilio (signature checked) unsubscribes the number");

// Privacy and Terms say what the feature does.
const privacy = read("app/privacy/page.js"), terms = read("app/terms/page.js");
ok(privacy.includes("If you pick friends from your contacts, we use them only to help you send your vote invite. We don’t upload or store your contact list."), "privacy: contacts line");
ok(/To make voting easier and more convenient/.test(privacy), "privacy: why contacts are used");
ok(/Reply STOP/.test(privacy) && /Text messages from Wayfind/.test(privacy), "privacy: text messages section");
ok(/<h2 style=\{h2\}>Text messages<\/h2>/.test(terms) && /recurring automated marketing text messages/.test(terms), "terms: text messages section");

// Execute the signed webhook and the real subscriber writer against in-memory
// PostgREST semantics, including the empty body on a successful minimal insert.
{
  const previousFetch = globalThis.fetch;
  const phone = "+12025550101", at = "2026-12-02T12:00:00Z";
  const subscribers = new Map(), log = [];
  let failAudit = false, requests = 0;
  const storage = async (input, init) => {
    const url = new URL(input);
    if (url.origin !== settings.SUPABASE_URL) throw Error("Unexpected external request");
    requests++;
    const body = init.body && JSON.parse(init.body);
    if (url.pathname === "/rest/v1/wf_sms_consent_log") {
      if (!body) {
        const target = url.searchParams.get("phone")?.slice(3);
        return Response.json(log.filter(x => x.phone === target && x.action === "opt_out").map(x => ({ action: x.action })).slice(0, 1));
      }
      if (failAudit) return new Response(null, { status: 503 });
      log.push(body);
    } else if (url.pathname === "/rest/v1/wf_sms_subscribers") {
      if (init.method === "PATCH") {
        const target = url.searchParams.get("phone")?.slice(3);
        if (subscribers.has(target)) subscribers.set(target, { ...subscribers.get(target), ...body });
      } else if (!init.headers.Prefer.includes("ignore-duplicates") || !subscribers.has(body.phone)) {
        subscribers.set(body.phone, body);
      }
    } else throw Error("Unexpected table");
    return new Response(null, { status: 201 });
  };
  const callback = async (body, { account = settings.TWILIO_ACCOUNT_SID, optOutType, signed = true } = {}) => {
    const params = { From: phone, AccountSid: account, Body: body, ...(optOutType ? { OptOutType: optOutType } : {}) };
    const url = settings.RESERVE_SMS_CALLBACK_BASE + "/api/sms/inbound";
    return receiveSms(new Request(url, { method: "POST", headers: { "x-twilio-signature": signed ? twilioSignature(settings.TWILIO_AUTH_TOKEN, url, params) : "invalid" }, body: new URLSearchParams(params) }));
  };
  try {
    globalThis.fetch = storage;
    const repo = createGroupPlanRepository({ url: settings.SUPABASE_URL, key: settings.SUPABASE_SERVICE_ROLE_KEY }, storage);
    const proof = { phone, firstName: "Fixture", consentText: SMS_SUBSCRIBE_CONSENT_TEXT, consentVersion: SMS_SUBSCRIBE_CONSENT_VERSION, consentAt: at, source: "group_vote" };
    eq((await callback("STOP", { signed: false })).status, 403, "unsigned callback cannot change consent");
    eq((await callback("STOP", { account: "AC" + "b".repeat(32) })).status, 403, "another signed account cannot change consent");
    eq(requests, 0, "rejected callbacks never reach storage");
    const stopped = await callback("localized carrier text", { optOutType: "STOP" });
    eq(stopped.status, 200, "authenticated carrier opt-out works with sending and Group Vote switched off");
    ok((await stopped.text()).includes("<Response></Response>"), "STOP returns empty TwiML");
    eq(subscribers.get(phone)?.status, "unsubscribed", "a STOP before any vote persists suppression");
    await repo.saveSmsSubscriber(proof);
    eq(subscribers.get(phone)?.status, "unsubscribed", "a later ballot cannot reactivate an opted-out number");
    subscribers.clear();
    await repo.saveSmsSubscriber(proof);
    eq(subscribers.size, 0, "a historical log-only STOP also prevents activation");
    log.length = 0;
    failAudit = true;
    let refused = false;
    try { await repo.saveSmsSubscriber(proof); } catch { refused = true; }
    ok(refused && !subscribers.size, "failed proof storage leaves no active subscriber");
    failAudit = false;
    await repo.saveSmsSubscriber(proof);
    ok(subscribers.get(phone)?.status === "subscribed" && log[0]?.consent_text === SMS_SUBSCRIBE_CONSENT_TEXT, "saved consent precedes a first activation");
    await callback("help");
    eq(subscribers.get(phone)?.status, "subscribed", "HELP records the request without changing consent");
    failAudit = true;
    eq((await callback(" stop ")).status, 503, "a failed STOP audit requests a callback retry");
    eq(subscribers.get(phone)?.status, "unsubscribed", "STOP suppresses an existing subscriber before the audit is written");
    const retained = subscribers.get(phone);
    eq([retained.consent_text, retained.consent_version, retained.consent_at, retained.source],
      [proof.consentText, proof.consentVersion, proof.consentAt, proof.source], "STOP retains the subscriber's original consent evidence during partial failure and retry");
    failAudit = false;
    await repo.saveSmsSubscriber(proof);
    eq(subscribers.get(phone)?.status, "unsubscribed", "the phone record independently prevents reactivation when opt-out audit is incomplete");
    eq((await callback("STOP")).status, 200, "replaying STOP repairs its opt-out audit");
    eq(log.at(-1)?.action, "opt_out", "the requested retry recorded the outstanding opt-out");
  } finally {
    globalThis.fetch = previousFetch;
  }
}

console.log(`test-group-vote-quick: OK — ${n} assertions (one screen, swipe rail, sticky Send to group, contacts stay on the phone, opt-in with proof of consent, STOP)`);
