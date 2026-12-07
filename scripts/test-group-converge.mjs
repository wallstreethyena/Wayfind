// Group convergence: reaction weights, soft veto, ballot tie break, quorum,
// and flag off leaving the existing group vote unchanged.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { createGroupPlan, applyGroupPlanCommand, participantPlanView, organizerPlanView, groupPlanView, summarizeGroupPlan, GroupPlanError } from "../lib/groupPlan.js";
import { convergeGroupPlan, waitingOnText, legacyPlaceId, GROUP_CONVERGE_COPY, groupBookOffer, REACTION_VALUES } from "../lib/groupConverge.js";
import { readGroupConvergeEnabled, groupConvergeActive, groupConvergePageEnabled, convergeRequestMeta, GROUP_CONVERGE_FLAG } from "../lib/groupConvergeFlags.js";
import { groupSmsText } from "../lib/groupPlanSms.js";
import { createGroupPlanService } from "../lib/groupPlanService.js";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const NOW = "2026-10-04T12:00:00.000Z";
const DEADLINE = "2026-10-05T12:00:00.000Z";
const LATE = "2026-10-05T12:00:00.001Z";
const DASH = /[\u002D\u2010\u2011\u2012\u2013\u2014\u2015]/;

const input = {
  ownerId: "owner-1", organizerName: "Dana", originalPlaceId: "place-1",
  places: [
    { id: "place-1", name: "First museum", score: 1, primaryType: "museum", types: ["museum"], city: "Sarasota" },
    { id: "place-2", name: "Second museum", score: 100, primaryType: "museum", types: ["museum"], city: "Sarasota" },
  ],
  invitees: [{ name: "Alice" }, { name: "Bob" }, { name: "Cara" }],
  times: [{ startsAt: "2026-10-10T18:00:00Z", endsAt: "2026-10-10T20:00:00Z" }],
  timeZone: "America/New_York", deadline: DEADLINE,
};
const opts = { now: NOW, id: "plan-1", slotIds: ["guest-1", "guest-2", "guest-3"], timeIds: ["time-1"] };
const open = () => applyGroupPlanCommand(createGroupPlan(structuredClone(input), opts), { id: "start", type: "start" }, { now: NOW });
const loved = { "place-1": "loved", "place-2": "meh" };
const react = (plan, slot, reactions, n = slot, now = NOW) => applyGroupPlanCommand(plan, {
  id: `react-${slot}-${n}`, type: "respond", slotId: slot,
  placeId: legacyPlaceId(plan.places, reactions), availableTimeIds: ["time-1"], declined: false, reactions,
}, { now, converge: true });

assert.deepEqual(REACTION_VALUES, { loved: 2, meh: 1, not_for_me: 0 });
assert.equal(waitingOnText(2), "Waiting on 2 more");
assert.equal(waitingOnText(1), "Waiting on 1 more");
assert.equal(waitingOnText(0), "");
for (const line of Object.values(GROUP_CONVERGE_COPY)) assert.equal(DASH.test(line), false, line);
assert.equal(DASH.test(waitingOnText(12)), false);

const plain = applyGroupPlanCommand(open(), { id: "plain", type: "respond", slotId: "guest-1", placeId: "place-1", availableTimeIds: ["time-1"], declined: false }, { now: NOW });
const plainAgain = applyGroupPlanCommand(open(), { id: "plain", type: "respond", slotId: "guest-1", placeId: "place-1", availableTimeIds: ["time-1"], declined: false }, { now: NOW, converge: false });
assert.deepEqual(plain, plainAgain);
assert.deepEqual(plain.invitees[0].response, { placeId: "place-1", availableTimeIds: ["time-1"], declined: false, respondedAt: NOW });
assert.equal("reactions" in plain.invitees[0].response, false);
assert.equal("convergence" in participantPlanView(plain, "guest-1", { now: NOW }), false);
assert.equal("convergence" in organizerPlanView(plain, { now: NOW }), false);
assert.equal("convergence" in groupPlanView(plain, { now: NOW }), false);
assert.equal(summarizeGroupPlan(plain, { now: NOW }).winnerPlaceId, "place-1");
assert.throws(() => applyGroupPlanCommand(open(), { id: "extra", type: "respond", slotId: "guest-1", placeId: "place-1", availableTimeIds: ["time-1"], declined: false, reactions: loved }, { now: NOW }), (error) => error instanceof GroupPlanError && error.code === "INVALID_COMMAND_FIELD");

const vetoed = react(react(open(), "guest-1", { "place-1": "not_for_me", "place-2": "meh" }, 1), "guest-2", { "place-1": "not_for_me", "place-2": "meh" }, 2);
assert.equal(convergeGroupPlan(vetoed, { now: NOW }).settled, false, "two of three is not everyone before the deadline");
assert.equal(convergeGroupPlan(vetoed, { now: NOW }).statusText, "Waiting on 1 more");
const allVeto = react(vetoed, "guest-3", { "place-1": "not_for_me", "place-2": "loved" }, 3);
const vetoPick = convergeGroupPlan(allVeto, { now: NOW });
assert.equal(vetoPick.settled, true);
assert.equal(vetoPick.placeId, "place-2", "meh and loved beat a pile of not for me");
assert.equal(vetoPick.statusText, "");
assert.equal(vetoPick.headline, "The group picked");
assert.equal("total" in vetoPick, false);
assert.deepEqual(Object.keys(vetoPick).sort(), ["headline", "placeId", "placeName", "settled", "statusText"]);

const soft = react(react(open(), "guest-1", { "place-1": "loved", "place-2": "meh" }, 1), "guest-2", { "place-1": "not_for_me", "place-2": "not_for_me" }, 2);
const softAll = react(soft, "guest-3", { "place-1": "meh", "place-2": "not_for_me" }, 3);
assert.equal(convergeGroupPlan(softAll, { now: NOW }).placeId, "place-1", "a not for me does not remove the leading place");

const zeros = react(open(), "guest-1", { "place-1": "not_for_me", "place-2": "not_for_me" }, 1);
const zerosAll = react(react(zeros, "guest-2", { "place-1": "not_for_me", "place-2": "not_for_me" }, 2), "guest-3", { "place-1": "not_for_me", "place-2": "not_for_me" }, 3);
assert.equal(convergeGroupPlan(zerosAll, { now: NOW }).placeId, "place-1", "a full veto still leaves the first ballot place");

const tied = react(react(open(), "guest-1", { "place-1": "loved", "place-2": "meh" }, 1), "guest-2", { "place-1": "meh", "place-2": "loved" }, 2);
const tiedAll = react(tied, "guest-3", { "place-1": "meh", "place-2": "meh" }, 3);
assert.equal(convergeGroupPlan(tiedAll, { now: NOW }).placeId, "place-1", "equal totals keep ballot order, ignoring the higher stored rating");
const split = applyGroupPlanCommand(tied, { id: "skip", type: "respond", slotId: "guest-3", placeId: null, availableTimeIds: [], declined: true }, { now: NOW, converge: true });
assert.equal(summarizeGroupPlan(split, { now: NOW }).winnerPlaceId, null, "the existing vote summary still reports a tie");
assert.equal(convergeGroupPlan(split, { now: NOW }).placeId, "place-1");
assert.equal(tiedAll.status, "closed", "everyone responding still closes through the existing rule");

const twoOfThree = react(react(open(), "guest-1", loved, 1), "guest-2", { "place-1": "meh", "place-2": "loved" }, 2);
assert.equal(twoOfThree.status, "open");
assert.equal(convergeGroupPlan(twoOfThree, { now: NOW }).settled, false);
assert.equal(convergeGroupPlan(twoOfThree, { now: LATE }).settled, true, "a strict majority settles after the deadline");
assert.equal(convergeGroupPlan(twoOfThree, { now: LATE }).placeId, "place-1");

const four = applyGroupPlanCommand(createGroupPlan({ ...structuredClone(input), invitees: [{ name: "A" }, { name: "B" }, { name: "C" }, { name: "D" }] }, { ...opts, slotIds: ["guest-1", "guest-2", "guest-3", "guest-4"] }), { id: "start4", type: "start" }, { now: NOW });
const half = react(react(four, "guest-1", loved, 1), "guest-2", loved, 2);
assert.equal(convergeGroupPlan(half, { now: LATE }).settled, false, "two of four is not a majority");
assert.equal(convergeGroupPlan(half, { now: LATE }).statusText, "Waiting on 1 more");

const declined = applyGroupPlanCommand(open(), { id: "no", type: "respond", slotId: "guest-3", placeId: null, availableTimeIds: [], declined: true }, { now: NOW, converge: true });
const almost = react(react(declined, "guest-1", loved, 1), "guest-2", loved, 2);
assert.equal(convergeGroupPlan(almost, { now: NOW }).settled, true, "a decline leaves the quorum");
assert.throws(() => applyGroupPlanCommand(open(), { id: "bad", type: "respond", slotId: "guest-1", placeId: null, availableTimeIds: [], declined: true, reactions: loved }, { now: NOW, converge: true }), (error) => error.code === "INVALID_RESPONSE");

const partial = applyGroupPlanCommand(open(), { id: "part", type: "respond", slotId: "guest-1", placeId: "place-1", availableTimeIds: ["time-1"], declined: false, reactions: { "place-1": "loved" } }, { now: NOW, converge: true });
const partialGroup = react(react(partial, "guest-2", loved, 2), "guest-3", loved, 3);
assert.equal(convergeGroupPlan(partialGroup, { now: NOW }).settled, false, "an incomplete reaction set does not count as everyone");
assert.equal(convergeGroupPlan(partialGroup, { now: LATE }).placeId, "place-1", "only complete ballots are totaled once a majority is in");
assert.equal(partial.invitees[0].response.reactions["place-1"], "loved");
assert.equal(partial.invitees[0].response.reactions["place-2"], undefined, "a missing reaction is not invented");

const empty = convergeGroupPlan({ places: input.places, invitees: [], deadline: DEADLINE }, { now: NOW });
assert.equal(empty.settled, false);
assert.equal(empty.statusText, "Waiting on your group");
assert.equal(DASH.test(empty.statusText), false);

const museum = groupBookOffer({ id: "m1", name: "Ringling Museum", primaryType: "museum", types: ["museum"], city: "Sarasota" });
assert.ok(museum && museum.href.startsWith("/api/viator/go"), museum && museum.href);
assert.equal(museum.partner, "viator");
assert.equal(museum.href.includes("surface=group_converge"), true);
assert.equal(groupBookOffer({ id: "b1", name: "Siesta Beach", category: "beach", types: ["beach"], city: "Sarasota" }), null);
assert.equal(groupBookOffer({ id: "r1", name: "Local Grill", primaryType: "restaurant", types: ["restaurant"], city: "Sarasota" }), null);
assert.equal(groupBookOffer({ id: "n1", name: "Quiet Park", types: ["natural_feature"], primaryType: "park", city: "Sarasota" }), null);

assert.equal(readGroupConvergeEnabled({ search: `?${GROUP_CONVERGE_FLAG}=1`, hostname: "www.gowayfind.com" }), false);
assert.equal(readGroupConvergeEnabled({ search: `?${GROUP_CONVERGE_FLAG}=1`, hostname: "preview.vercel.app" }), true);
assert.equal(readGroupConvergeEnabled({ search: "", hostname: "localhost", posthog: { isFeatureEnabled: () => true } }), true);
assert.equal(readGroupConvergeEnabled({ search: "", hostname: "www.gowayfind.com", posthog: { isFeatureEnabled: () => true } }), false);
assert.equal(readGroupConvergeEnabled({ hostname: "preview.vercel.app", posthog: { isFeatureEnabled() { throw new Error("down"); } } }), false);
assert.equal(readGroupConvergeEnabled({ hostname: "preview.vercel.app", posthog: { isFeatureEnabled: () => "on" } }), false);
assert.equal(groupConvergeActive({ VERCEL_ENV: "production", GROUP_CONVERGE_V1: "1" }, { host: "evil.vercel.app", converge: true }), false);
assert.equal(groupConvergeActive({ VERCEL_ENV: "preview" }, { host: "wayfind-git.vercel.app", converge: false }), false);
assert.equal(groupConvergeActive({ VERCEL_ENV: "preview" }, { host: "wayfind-git.vercel.app", converge: true }), true);
assert.equal(groupConvergeActive({ VERCEL_ENV: "preview", GROUP_CONVERGE_V1: "1" }, { host: "wayfind-git.vercel.app" }), true);
assert.equal(groupConvergePageEnabled({ VERCEL_ENV: "production" }, { host: "www.gowayfind.com", flag: "1" }), false);
assert.equal(groupConvergePageEnabled({ VERCEL_ENV: "preview" }, { host: "wayfind-git.vercel.app", flag: "1" }), true);
const previewReq = new Request("https://wayfind-git.vercel.app/api/group-plans/x", { headers: { host: "wayfind-git.vercel.app", "x-wf-group-converge": "1" } });
assert.deepEqual(convergeRequestMeta(previewReq), { host: "wayfind-git.vercel.app", converge: true });

assert.equal(groupSmsText("group_converged", { placeName: "First museum", finalUrl: "https://example.test/plan" }), null);
assert.match(groupSmsText("participant_finalized", { placeName: "First museum", finalUrl: "https://example.test/plan" }), /locked in/);
assert.match(groupSmsText("organizer_closed", { placeName: "First museum", organizerUrl: "https://example.test/plan", replyCount: 2 }), /Voting finished/);

const ruleSrc = readFileSync(new URL("../lib/groupConverge.js", import.meta.url), "utf8");
assert.equal(ruleSrc.includes("toDisplayScore"), false);
assert.equal(ruleSrc.includes("function convergeGroupPlan"), true);

const UI = await loadComponent(path.join(ROOT, "app/group-plans/GroupBallot.js"), ROOT);
const ConvergeUI = await loadComponent(path.join(ROOT, "app/group-plans/GroupConverge.js"), ROOT);
const css = ConvergeUI.GROUP_CONVERGE_CSS;
assert.ok(css.indexOf("flex-direction:column") !== -1 && css.indexOf("flex-direction:column") < css.indexOf("@media(min-width:720px)"));
assert.ok(css.includes("min-height:48px"));
assert.equal(css.includes("min-width:400"), false);

function hooks(Component, initial) {
  const slots = []; let props = initial, tree, cursor = 0, dirty = false, pending = [];
  const slot = (type, init) => { const i = cursor++; if (!slots[i]) slots[i] = { type, ...init() }; return slots[i]; };
  const changed = (a, b) => !a || !b || a.length !== b.length || a.some((v, i) => !Object.is(v, b[i]));
  const dispatcher = {
    useState(init) { const s = slot("state", () => ({ value: typeof init === "function" ? init() : init })); return [s.value, (v) => { const next = typeof v === "function" ? v(s.value) : v; if (!Object.is(next, s.value)) { s.value = next; dirty = true; } }]; },
    useRef(init) { return slot("ref", () => ({ value: { current: init } })).value; },
    useEffect(fn, deps) { const s = slot("effect", () => ({ deps: null })); if (changed(s.deps, deps)) { s.deps = deps; pending.push(fn); } },
    useLayoutEffect(fn, deps) { return this.useEffect(fn, deps); },
    useCallback(fn) { return fn; }, useMemo(fn) { return fn(); },
  };
  const internals = React.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;
  const render = (next = props) => {
    props = next;
    for (let pass = 0; pass < 8; pass++) {
      cursor = 0; dirty = false; pending = [];
      const prior = internals.ReactCurrentDispatcher.current;
      internals.ReactCurrentDispatcher.current = dispatcher;
      try { tree = Component(props); } finally { internals.ReactCurrentDispatcher.current = prior; }
      for (const fn of pending) fn();
      if (!dirty) return tree;
    }
    throw new Error("state did not settle");
  };
  return { render, get tree() { return tree; } };
}
const nodes = (value) => Array.isArray(value) ? value.flatMap(nodes) : (!value || typeof value !== "object") ? [] : [value, ...nodes(value.props && value.props.children)];
const textOf = (value) => Array.isArray(value) ? value.map(textOf).join(" ") : value && typeof value === "object" ? textOf(value.props && value.props.children) : value == null ? "" : String(value);
const visible = (html) => html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ");

const view = participantPlanView(open(), "guest-1", { now: NOW });
view.role = "participant";
const offHtml = renderToStaticMarkup(React.createElement(UI.GroupBallot, { plan: view, onCommand() {}, busy: false }));
assert.match(offHtml, /Vote for one place/);
assert.equal(offHtml.includes("Loved it"), false);
assert.equal(offHtml.includes("data-converge"), false);
assert.equal(offHtml.includes("Book for the group"), false);

const waiting = participantPlanView(open(), "guest-1", { now: NOW, converge: true });
waiting.role = "participant";
waiting.places = waiting.places.map((place, index) => ({ ...input.places[index], ...place }));
const events = [];
const onHtml = renderToStaticMarkup(React.createElement(UI.GroupBallot, { plan: waiting, onCommand() {}, busy: false, converge: true, onTrack: (name, params) => events.push([name, params]) }));
assert.match(onHtml, /Loved it/);
assert.match(onHtml, /Not for me/);
assert.match(onHtml, /Waiting on 3 more/);
assert.equal(DASH.test(visible(onHtml)), false, visible(onHtml));
assert.equal(onHtml.includes(">2<"), false);
assert.equal(onHtml.includes(">1<"), false);
assert.equal(onHtml.includes(">0<"), false);

const ballot = hooks(UI.GroupBallot, { plan: waiting, onCommand() {}, busy: false, converge: true, onTrack: (name, params) => events.push([name, params]) });
ballot.render();
const lovedButton = nodes(ballot.tree).find((node) => node.type === "button" && node.props["data-reaction"] === "loved" && textOf(node) === "Loved it");
assert.equal(lovedButton.props["aria-pressed"], false);
lovedButton.props.onClick();
ballot.render();
assert.deepEqual(events[0], ["group_react", { value: "loved" }]);

const settledPlan = participantPlanView(allVeto, "guest-1", { now: NOW, converge: true });
settledPlan.role = "participant";
settledPlan.places = input.places.map((place) => ({ ...place }));
const tracked = [];
const settledHooks = hooks(UI.GroupBallot, { plan: settledPlan, onCommand() {}, busy: false, converge: true, onTrack: (name, params) => tracked.push([name, params]) });
settledHooks.render();
assert.deepEqual(tracked[0], ["group_converged", {}]);
const book = nodes(settledHooks.tree).find((node) => node.type === "a" && textOf(node) === "Book for the group");
assert.ok(book && book.props.href.startsWith("/api/viator/go"));
book.props.onClick();
assert.deepEqual(tracked[1], ["group_book_cta_click", { partner: "viator" }]);
const beachPlan = { ...settledPlan, places: [{ id: "place-2", name: "Siesta Beach", category: "beach", types: ["beach"], city: "Sarasota" }, settledPlan.places[1]], convergence: { ...settledPlan.convergence, placeId: "place-2", placeName: "Siesta Beach" } };
const beachHtml = renderToStaticMarkup(React.createElement(UI.GroupBallot, { plan: beachPlan, onCommand() {}, busy: false, converge: true, onTrack() {} }));
assert.equal(beachHtml.includes("Book for the group"), false);

const DAY = 86400000;
const OWNER = "11111111-1111-4111-8111-111111111111";
function serviceFixture(env) {
  let sequence = 0;
  const records = new Map();
  const uuid = () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, "0")}`;
  const repository = {
    get: async (id) => structuredClone(records.get(id) || null),
    findCreated: async () => null,
    create: async ({ state, secret, createKey, emailConsent }) => {
      const row = { id: state.id, owner_id: state.ownerId, revision: state.revision, status: state.status, deadline: state.deadline, created_at: state.createdAt, expires_at: new Date(Date.parse(state.createdAt) + 120 * DAY).toISOString(), invite_secret: secret, email_consent: emailConsent, state: structuredClone(state) };
      records.set(row.id, row); return structuredClone(row);
    },
    compareAndSwap: async (id, revision, state) => {
      const row = records.get(id);
      if (!row || row.revision !== revision) return { conflict: true };
      const next = { ...row, state: structuredClone(state), revision: state.revision, status: state.status };
      records.set(id, next); return structuredClone(next);
    },
    rateLimit: async () => true,
    listSmsOptIns: async () => [{ slot_key: "organizer", phone: "+15555550100", consent_text: "yes" }],
  };
  const placeData = {
    prepare: async (id) => ({ places: [{ id, name: "Provider museum", primaryType: "museum", types: ["museum"], city: "Sarasota", score: 70 }, { id: "alternative", name: "Provider alternative", primaryType: "museum", types: ["museum"], city: "Sarasota", score: 90 }], alternativesStatus: "verified" }),
    hydrate: async (ids) => ids.map((id) => ({ id, name: `Current ${id}`, primaryType: "museum", types: ["museum"], city: "Sarasota", status: "OPERATIONAL" })),
  };
  const kinds = [];
  const service = createGroupPlanService({ repository, placeData, clock: () => Date.parse(NOW), uuid, secret: () => "a".repeat(64), smsAvailable: true, smsSender: async (args) => { kinds.push(args.kind); return { sent: false }; }, env });
  return { service, kinds, uuid };
}
const preview = serviceFixture({ VERCEL_ENV: "preview" });
const created = await preview.service.create({ createKey: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", originalPlaceId: "original", organizerName: "Dana", invitees: [{ name: "Alice" }, { name: "Bob" }], times: [{ startsAt: "2026-10-10T18:00:00Z", endsAt: "2026-10-10T20:00:00Z" }], timeZone: "UTC", deadline: DEADLINE }, { id: OWNER });
await preview.service.command(created.id, { id: preview.uuid(), type: "start" }, { user: { id: OWNER } }, { host: "wayfind-git.vercel.app", converge: true });
const started = await preview.service.read(created.id, { user: { id: OWNER } }, { host: "wayfind-git.vercel.app", converge: true });
const meta = { host: "wayfind-git.vercel.app", converge: true };
const first = await preview.service.command(created.id, { id: preview.uuid(), type: "respond", slotId: started.invitees[0].id, placeId: "original", availableTimeIds: [started.times[0].id], declined: false, reactions: { original: "loved", alternative: "meh" } }, { token: started.invites[0].token }, meta);
assert.equal(first.convergence.settled, false);
assert.equal(first.convergence.statusText, "Waiting on 1 more");
assert.equal(first.invitee.response.reactions.original, "loved");
const second = await preview.service.command(created.id, { id: preview.uuid(), type: "respond", slotId: started.invitees[1].id, placeId: "alternative", availableTimeIds: [started.times[0].id], declined: false, reactions: { original: "meh", alternative: "loved" } }, { token: started.invites[1].token }, meta);
assert.equal(second.convergence.settled, true);
assert.equal(second.convergence.placeId, "original", "a tie keeps the first ballot place even when the other place was stored with a higher rating");
assert.equal(second.summary.tie, true);
assert.deepEqual(preview.kinds, ["organizer_created", "organizer_closed"]);
assert.equal(preview.kinds.includes("group_converged"), false);

const production = serviceFixture({ VERCEL_ENV: "production", GROUP_CONVERGE_V1: "1" });
const made = await production.service.create({ createKey: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", originalPlaceId: "original", organizerName: "Dana", invitees: [{ name: "Alice" }], times: [{ startsAt: "2026-10-10T18:00:00Z" }], timeZone: "UTC", deadline: DEADLINE }, { id: OWNER });
await production.service.command(made.id, { id: production.uuid(), type: "start" }, { user: { id: OWNER } }, { host: "www.gowayfind.com", converge: true });
const live = await production.service.read(made.id, { user: { id: OWNER } }, { host: "www.gowayfind.com", converge: true });
assert.equal("convergence" in live, false);
await assert.rejects(() => production.service.command(made.id, { id: production.uuid(), type: "respond", slotId: live.invitees[0].id, placeId: "original", availableTimeIds: [live.times[0].id], declined: false, reactions: { original: "loved" } }, { token: live.invites[0].token }, { host: "www.gowayfind.com", converge: true }), (error) => error.code === "INVALID_COMMAND_FIELD");
const kept = await production.service.command(made.id, { id: production.uuid(), type: "respond", slotId: live.invitees[0].id, placeId: "original", availableTimeIds: [live.times[0].id], declined: false }, { token: live.invites[0].token }, { host: "www.gowayfind.com", converge: true });
assert.equal("reactions" in kept.invitee.response, false);
assert.equal("convergence" in kept, false);

console.log("test-group-converge: OK");
