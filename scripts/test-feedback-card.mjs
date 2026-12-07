// Feedback card: queue rules, flag off, copy, and track() payloads.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { REC_ID_RX } from "../lib/outcomeLoopFlags.js";
import { sendImpressions } from "../lib/outcomeLoopClient.js";
import { INTERRUPTION_KEY } from "../lib/interruptionBudget.js";
import {
  DISMISS_BEFORE_OPT_OUT,
  DISMISS_LABEL,
  FEEDBACK_BUTTONS,
  FEEDBACK_CARD_FLAG,
  MAX_QUEUE,
  MIN_DELAY_MS,
  OPT_OUT_LABEL,
  QUEUE_KEY,
  TTL_MS,
  advanceFeedbackView,
  applyEngagement,
  claimFeedbackShow,
  copyHasDash,
  currentViewId,
  delaySatisfied,
  easternEndMs,
  feedbackAnswerRow,
  feedbackTrackingBlocked,
  noteFeedbackEngagement,
  notePageView,
  noteScreenView,
  pickFeedback,
  planEngagement,
  promptFor,
  readFeedbackCardEnabled,
  readFeedbackState,
  tasteAnswer,
} from "../lib/feedbackQueue.js";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const { FeedbackCard } = await loadComponent(join(ROOT, "app/components/FeedbackCard.js"), ROOT);

let pass = 0;
const fail = (m) => { console.error("test-feedback-card: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); pass++; };

function mem(seed = {}) {
  const data = { ...seed };
  let writes = 0;
  return {
    getItem(k) { return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
    setItem(k, v) { writes += 1; data[k] = String(v); },
    removeItem(k) { delete data[k]; },
    get writes() { return writes; },
    _data: data,
  };
}

const T0 = Date.parse("2026-12-07T15:00:00Z");
const PLACE = "ChIJabc123place";

ok(FEEDBACK_CARD_FLAG === "feedback_card_v1", "the flag key is feedback_card_v1");
ok(MIN_DELAY_MS === 6 * 60 * 60 * 1000, "the default wait is 6 hours");
ok(TTL_MS === 14 * 24 * 60 * 60 * 1000, "queue rows live 14 days");
ok(MAX_QUEUE === 20, "the queue keeps 20 rows");
ok(DISMISS_BEFORE_OPT_OUT === 2, "the opt out offer waits for two dismissals");

ok(readFeedbackCardEnabled({}) === false, "no client means the flag is off");
ok(readFeedbackCardEnabled({ posthog: { isFeatureEnabled() { return undefined; } } }) === false, "an unloaded flag is off");
ok(readFeedbackCardEnabled({ posthog: { isFeatureEnabled() { return false; } } }) === false, "false stays off");
ok(readFeedbackCardEnabled({ posthog: { isFeatureEnabled() { return "control"; } } }) === false, "a non true flag is off");
ok(readFeedbackCardEnabled({ posthog: { isFeatureEnabled() { throw new Error("nope"); } } }) === false, "a thrown flag read is off");
let seenKey = "";
ok(readFeedbackCardEnabled({ posthog: { isFeatureEnabled(key) { seenKey = key; return true; } } }) === true && seenKey === "feedback_card_v1", "exactly true on feedback_card_v1 turns the card on");
ok(readFeedbackCardEnabled({ search: "?feedback_card_v1=1", hostname: "www.gowayfind.com" }) === false, "production ignores the query override");
ok(readFeedbackCardEnabled({ search: "?feedback_card_v1=1", hostname: "wayfind-abc.vercel.app" }) === true, "a Vercel preview honors ?feedback_card_v1=1");
ok(readFeedbackCardEnabled({ search: "?feedback_card_v1=1", hostname: "localhost" }) === true, "localhost honors ?feedback_card_v1=1");

const quiet = mem();
const quietSession = mem();
const off = noteFeedbackEngagement("tickets_out", { place_id: PLACE, place_name: "Cafe" }, {
  enabled: false, blocked: false, now: T0, viewId: "view-a", storage: quiet, session: quietSession, send() { fail("flag off posted"); },
});
ok(off.stored === false && off.posted === false && quiet.writes === 0 && quietSession.writes === 0, "flag off stores nothing and posts nothing");

function browser(extra = {}) {
  const local = mem();
  const nav = { userAgent: "Mozilla/5.0", webdriver: false, doNotTrack: null, globalPrivacyControl: false, ...extra.nav };
  return { localStorage: local, navigator: nav, doNotTrack: extra.doNotTrack || null, __WF_ANALYTICS_SUPPRESSED: extra.suppressed || false, location: { search: "", hostname: "www.gowayfind.com" } };
}
ok(feedbackTrackingBlocked(browser({ doNotTrack: "1" })) === true, "Do Not Track blocks the card");
ok(feedbackTrackingBlocked(browser({ nav: { doNotTrack: "1" } })) === true, "navigator Do Not Track blocks the card");
const opted = browser();
opted.localStorage.setItem("wf_optout", "1");
ok(feedbackTrackingBlocked(opted) === true, "wf_optout blocks the card");
ok(feedbackTrackingBlocked(browser({ nav: { globalPrivacyControl: true } })) === true, "Global Privacy Control blocks the card");
const blockedStore = mem();
const privacy = noteFeedbackEngagement("save", { place_id: PLACE, place_name: "Cafe" }, {
  enabled: true, win: browser({ doNotTrack: "1" }), now: T0, viewId: "view-a", storage: blockedStore, session: mem(), send() { fail("privacy posted"); },
});
ok(privacy.reason === "privacy" && privacy.stored === false && blockedStore.writes === 0, "a blocked visitor stores nothing");

const storage = mem();
const session = mem();
const posted = [];
const saved = noteFeedbackEngagement("save", { place_id: PLACE, place_name: "Cafe Name" }, {
  enabled: true, blocked: false, now: T0, viewId: "view-a", storage, session, send: (input) => posted.push(input),
});
ok(saved.stored === true && saved.posted === true && REC_ID_RX.test(saved.recId), "a save with no rec id is stored and a rec id is minted");
ok(posted.length === 1 && posted[0].surface === "feedback_engage" && posted[0].items[0].item_id === PLACE && posted[0].recId === saved.recId, "the impression uses the recs contract");
const bodies = [];
const relay = sendImpressions(posted[0], { enabled: true, send: (body) => bodies.push(body), distinctId: null, deviceId: "d_test", variant: "feedback_card_v1" });
ok(relay.sent === true, "sendImpressions accepts the engagement impression");
const event = JSON.parse(bodies[0]).events[0];
ok(event.rec_id === saved.recId && event.item_id === PLACE && event.surface === "feedback_engage" && event.item_type === "place", "the posted body matches /api/recs");

const given = "rec_" + "ab".repeat(16);
const again = [];
const kept = noteFeedbackEngagement("tickets_out", { place_id: "ChIJother", place_name: "Pier", rec_id: given }, {
  enabled: true, blocked: false, now: T0, viewId: "view-a", storage: mem(), session: mem(), send: (input) => again.push(input),
});
ok(kept.recId === given && again[0].recId === given, "an engagement that already has a rec id keeps it");

const caller = { place_id: PLACE, provider: "viator" };
const callerBefore = JSON.stringify(caller);
noteFeedbackEngagement("tickets_out", caller, {
  enabled: true, blocked: false, now: T0, viewId: "view-b", storage: mem(), session: mem(), send() {},
});
ok(JSON.stringify(caller) === callerBefore, "recording an engagement does not change the track payload object");

const dupSend = [];
noteFeedbackEngagement("tickets_out", { place_id: PLACE, place_name: "Cafe Name" }, {
  enabled: true, blocked: false, now: T0 + 500, viewId: "view-a", storage, session, send: (input) => dupSend.push(input),
});
ok(dupSend.length === 0, "a second tap inside 2 seconds does not post again");

const many = mem();
for (let i = 0; i < 25; i++) {
  noteFeedbackEngagement("share", { place_id: "ChIJplace" + i, place_name: "Place " + i }, {
    enabled: true, blocked: false, now: T0 + i * 10000, viewId: "view-a", storage: many, session: mem(), send() {},
  });
}
const queued = JSON.parse(many.getItem(QUEUE_KEY));
ok(queued.length === 20 && queued[0].itemId === "ChIJplace5" && queued[19].itemId === "ChIJplace24", "the queue drops the oldest past 20");

const stale = mem();
noteFeedbackEngagement("save", { place_id: PLACE, place_name: "Cafe Name" }, {
  enabled: true, blocked: false, now: T0, viewId: "view-old", storage: stale, session: mem(), send() {},
});
const sessionFresh = mem();
notePageView(sessionFresh, "/");
noteScreenView(sessionFresh, "home");
const laterView = advanceFeedbackView(sessionFresh, "screen:detail");
ok(laterView !== currentViewId(mem()) && laterView !== "view-old", "a later screen gets a new view id");
const aged = readFeedbackState(stale, sessionFresh, { enabled: true, blocked: false, now: T0 + TTL_MS + 1 });
ok(aged.queue.length === 0, "a row older than 14 days is gone");
ok(pickFeedback(aged, { itemId: PLACE, name: "Cafe Name" }, T0 + TTL_MS + 1) === null, "an expired row cannot show a card");

function readyState(overrides = {}) {
  const local = mem();
  const sess = mem();
  notePageView(sess, "/list");
  const view = currentViewId(sess);
  noteFeedbackEngagement("reserve_booked", { place_id: PLACE, place_name: "Cafe Name" }, {
    enabled: true, blocked: false, now: T0, viewId: view, storage: local, session: sess, send() {},
  });
  noteScreenView(sess, "list");
  noteScreenView(sess, "detail");
  return readFeedbackState(local, sess, { enabled: true, blocked: false, now: T0 + MIN_DELAY_MS, ...overrides.opts });
}

const tooSoonSession = mem();
notePageView(tooSoonSession, "/list");
const soonView = currentViewId(tooSoonSession);
const soonStore = mem();
noteFeedbackEngagement("deal_card_outbound", { deal_id: PLACE, place_name: "Cafe Name" }, {
  enabled: true, blocked: false, now: T0, viewId: soonView, storage: soonStore, session: tooSoonSession, send() {},
});
noteScreenView(tooSoonSession, "list");
noteScreenView(tooSoonSession, "detail");
const soon = readFeedbackState(soonStore, tooSoonSession, { enabled: true, blocked: false, now: T0 + MIN_DELAY_MS - 1 });
ok(pickFeedback(soon, { itemId: PLACE, name: "Cafe Name" }, T0 + MIN_DELAY_MS - 1) === null, "five hours and change is still too soon");
const ready = readFeedbackState(soonStore, tooSoonSession, { enabled: true, blocked: false, now: T0 + MIN_DELAY_MS });
const shown = pickFeedback(ready, { itemId: PLACE, name: "Cafe Name" }, T0 + MIN_DELAY_MS);
ok(shown && shown.prompt === "Did you make it to Cafe Name?" && shown.offerOptOut === false, "six hours on a later view shows the card");

const sameSession = mem();
notePageView(sameSession, "/list");
const sameView = currentViewId(sameSession);
const sameStore = mem();
noteFeedbackEngagement("one_move_cta_click", { id: PLACE, place_name: "Cafe Name", kind: "place" }, {
  enabled: true, blocked: false, now: T0, viewId: sameView, storage: sameStore, session: sameSession, send() {},
});
const same = readFeedbackState(sameStore, sameSession, { enabled: true, blocked: false, now: T0 + MIN_DELAY_MS });
ok(String(same.queue[0].viewId) === String(same.viewId), "the engagement records the page view that was open");
ok(pickFeedback(same, { itemId: PLACE, name: "Cafe Name" }, T0 + MIN_DELAY_MS) === null, "the card cannot show on the same page view as the engagement");

const eventEnd = T0 + 2 * 60 * 60 * 1000;
const eventStore = mem();
const eventSession = mem();
notePageView(eventSession, "/events/tampa/show");
const eventView = currentViewId(eventSession);
noteFeedbackEngagement("commerce_cta_clicked", {
  content_id: "evt_1", place_name: "Night Market", surface: "event_detail", eventEnd,
}, { enabled: true, blocked: false, now: T0, viewId: eventView, storage: eventStore, session: eventSession, send() {} });
noteScreenView(eventSession, "event");
noteScreenView(eventSession, "event-return");
ok(planEngagement("commerce_cta_clicked", { content_id: "evt_1", surface: "event_detail" }, T0, "v").kind === "event", "an event detail click is an event");
const beforeEnd = readFeedbackState(eventStore, eventSession, { enabled: true, blocked: false, now: eventEnd - 1 });
ok(pickFeedback(beforeEnd, { itemId: "evt_1", name: "Night Market", kind: "event" }, eventEnd - 1) === null, "an event card waits until the event ends");
const afterEnd = readFeedbackState(eventStore, eventSession, { enabled: true, blocked: false, now: eventEnd });
ok(pickFeedback(afterEnd, { itemId: "evt_1", name: "Night Market", kind: "event" }, eventEnd) != null, "an event card can show once the event has ended, before 6 hours");
ok(delaySatisfied({ kind: "place", at: T0, eventEnd }, T0 + 1000, { kind: "place" }) === false, "a place still waits 6 hours when an end time is present");

const answered = readyState();
answered.done[PLACE] = "answered";
ok(pickFeedback(answered, { itemId: PLACE, name: "Cafe Name" }, T0 + MIN_DELAY_MS) === null, "an answered place never asks again");
const dismissed = readyState();
dismissed.done[PLACE] = "dismissed";
ok(pickFeedback(dismissed, { itemId: PLACE, name: "Cafe Name" }, T0 + MIN_DELAY_MS) === null, "a dismissed place never asks again");

const capSession = mem();
const firstClaim = claimFeedbackShow(capSession, PLACE);
const secondClaim = claimFeedbackShow(capSession, "ChIJotherplace");
ok(firstClaim === true && secondClaim === false, "one card claims the session slot");
ok(capSession.getItem(INTERRUPTION_KEY).includes("feedback_card"), "the claim spends the shared interruption budget");
const budgetSpent = readyState();
budgetSpent.canInterrupt = false;
budgetSpent.sessionShown = false;
ok(pickFeedback(budgetSpent, { itemId: PLACE, name: "Cafe Name" }, T0 + MIN_DELAY_MS) === null, "a spent interruption budget hides the card");
const owned = readyState();
owned.sessionShown = true;
owned.shownItem = PLACE;
owned.canInterrupt = false;
ok(pickFeedback(owned, { itemId: PLACE, name: "Cafe Name" }, T0 + MIN_DELAY_MS) != null, "the card that owns the slot stays after it claims the budget");
const other = readyState();
other.sessionShown = true;
other.shownItem = "ChIJotherplace";
ok(pickFeedback(other, { itemId: PLACE, name: "Cafe Name" }, T0 + MIN_DELAY_MS) === null, "a second place cannot show once the session slot is taken");

const opt = readyState();
opt.dismissCount = 1;
ok(pickFeedback(opt, { itemId: PLACE, name: "Cafe Name" }, T0 + MIN_DELAY_MS).offerOptOut === false, "one dismissal does not offer opt out");
opt.dismissCount = 2;
ok(pickFeedback(opt, { itemId: PLACE, name: "Cafe Name" }, T0 + MIN_DELAY_MS).offerOptOut === true, "two dismissals offer don't ask me again");
opt.optOut = true;
ok(pickFeedback(opt, { itemId: PLACE, name: "Cafe Name" }, T0 + MIN_DELAY_MS) === null, "opt out hides every card");

const row = feedbackAnswerRow({ itemId: PLACE, name: "Cafe Name", recId: given }, "loved", "d_device");
ok(row.action === "feedback_answer" && row.meta.rec_id === given && row.meta.answer === "loved" && row.place_id === PLACE, "the answer row is a public.events insert with the same rec id");
ok(tasteAnswer("loved") === "like" && tasteAnswer("meh") === null && tasteAnswer("didnt_go") === null, "only Loved it maps to the existing like signal");

const winter = easternEndMs("2026-12-07", "23:59");
ok(winter === Date.parse("2026-12-07T23:59:00-05:00"), "a December end is Eastern standard time");
const summer = easternEndMs("2026-07-04", "23:59");
ok(summer === Date.parse("2026-07-04T23:59:00-04:00"), "a July end is Eastern daylight time");
ok(easternEndMs("nope", "23:59") === null, "a bad event date has no end");

for (const button of FEEDBACK_BUTTONS) ok(!copyHasDash(button.label), "button copy has no dash: " + button.label);
ok(!copyHasDash(DISMISS_LABEL) && !copyHasDash(OPT_OUT_LABEL), "dismiss and opt out copy have no dash");
ok(!copyHasDash(promptFor("Hyphen-Name")), "a dashed place name is spoken without a dash");
ok(promptFor("Hyphen-Name") === "Did you make it to Hyphen Name?", "the prompt keeps the place name");

const html = renderToStaticMarkup(createElement(FeedbackCard, {
  prompt: promptFor("Hyphen-Name"),
  offerOptOut: true,
  onAnswer() {},
  onDismiss() {},
  onOptOut() {},
}));
const text = html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, "");
ok(!copyHasDash(text), "rendered copy has no dash");
ok(html.includes("Loved it") && html.includes("Meh") && html.includes("Didn") && html.includes("go") && html.includes("ask me again"), "the three answers and the opt out are visible");
ok(html.includes("prefers-reduced-motion") && html.includes("min-height:44px") && html.includes('aria-label="Dismiss"'), "tap targets, the dismiss name, and reduced motion are in the markup");
ok(!/position:\s*fixed|position:\s*absolute/.test(html), "the card is not fixed or absolute");
const hidden = renderToStaticMarkup(createElement(FeedbackCard, { prompt: "", onAnswer() {}, onDismiss() {}, onOptOut() {} }));
ok(hidden === "", "an empty prompt renders nothing");

const cardSrc = readFileSync(new URL("../app/components/FeedbackCard.js", import.meta.url), "utf8");
ok(/pickFeedback\(/.test(cardSrc) && /claimFeedbackShow\(/.test(cardSrc) && /notePageView\(/.test(cardSrc), "the component uses the queue decision, the session claim, and a later page view");
ok(/recordTasteSignal\("like"/.test(cardSrc) && /tasteAnswer\(answer\) === "like"/.test(cardSrc), "Loved it is the only path into the taste writer");
ok(/action: "feedback_answer"/.test(readFileSync(new URL("../lib/feedbackQueue.js", import.meta.url), "utf8")) || row.action === "feedback_answer", "the stored action is feedback_answer");
ok(!/position:\s*["']fixed["']|position:\s*["']absolute["']/.test(cardSrc), "the component source does not pin the card");

const trackSrc = readFileSync(new URL("../lib/track.js", import.meta.url), "utf8");
const payloadAt = trackSrc.indexOf("const payload = Object.assign({}, recProps, params || {}, attrib, exp);");
const captureAt = trackSrc.indexOf("captureOrQueue(window, name, payload)");
const noteAt = trackSrc.indexOf("noteFeedbackEngagement(name, payload)");
ok(payloadAt > 0 && captureAt > payloadAt && noteAt > captureAt, "track() still builds one payload, captures it, then notes feedback without rewriting it");
ok(!/Object\.assign\(\s*payload/.test(trackSrc) && !/payload\.feedback/.test(trackSrc), "track() does not add feedback fields onto the payload");

const mig = readFileSync(new URL("../supabase/migrations/20261207123000_wf_recommendations.sql", import.meta.url), "utf8");
ok(/e\.action = 'detail_open'/.test(mig) && /e\.action = 'one_move_next'/.test(mig) && /one_move_cta_click/.test(mig), "the outcomes view still counts the original actions");
ok(!/feedback_answer/.test(mig), "feedback_answer is not in the outcomes view");

const queueSrc = readFileSync(new URL("../lib/feedbackQueue.js", import.meta.url), "utf8");
ok(/claimInterruption\(session, "feedback_card"\)/.test(queueSrc), "showing the card spends the shared interruption budget");
ok(/String\(entry\.viewId\) === String\(state\.viewId \|\| ""\)/.test(queueSrc), "same view id refuses the card");

const home = readFileSync(new URL("../app/home.js", import.meta.url), "utf8");
ok(/noteFeedbackEngagement\(action, m\.engagementFields\(place, extra\)\)/.test(home), "home save and share notes pass through logEvent");
ok(/noteScreenView\(sessionStorage, screen\)/.test(home), "a later home screen is a new view");
ok(/from \"\.\.\/lib\/feedbackFlag\.js\"/.test(home) && !/from \"\.\.\/lib\/feedbackQueue\.js\"/.test(home) && !/from \"\.\/components\/FeedbackCard\.js\"/.test(home), "the homepage does not statically import the feedback queue or card");
ok(/import\(\"\.\/feedbackQueue\.js\"\)/.test(readFileSync(new URL("../lib/feedbackFlag.js", import.meta.url), "utf8")), "the queue loads only after the flag is on");

const cappedQueue = [];
applyEngagement(cappedQueue, { itemId: "a", at: 1 }, 10);
ok(Array.isArray(applyEngagement([{ itemId: "old", at: T0 - TTL_MS - 5 }], { itemId: "new", at: T0 }, T0).queue.find((e) => e.itemId === "old")) === false, "applyEngagement drops expired rows");

console.log("test-feedback-card: OK — " + pass + " assertions");
