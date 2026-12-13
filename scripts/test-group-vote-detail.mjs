// Group Vote "Look closer": a voter reads about any choice lower on the same page,
// without leaving the vote, and "Back to voting" takes them up again (owner, 2026-12-12).
//
// Real JSX through scripts/lib/jsxLoad.mjs with callbacks invoked directly, then the
// real markup and styles laid out in Chromium at phone and desktop widths.
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { launchChromium } from "./lib/synthetic/chromium.mjs";
import { createGroupPlan, applyGroupPlanCommand, participantPlanView } from "../lib/groupPlan.js";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const requireBrowser = process.argv.includes("--require-browser");
let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };
const eq = (a, b, m) => { n++; assert.deepEqual(a, b, m); };
const nodes = (v) => Array.isArray(v) ? v.flatMap(nodes) : (!v || typeof v !== "object") ? [] : [v, ...nodes(v.props?.children)];
const text = (v) => Array.isArray(v) ? v.map(text).join(" ") : v && typeof v === "object" ? text(v.props?.children) : v == null ? "" : String(v);

// Minimal hooks dispatcher (same approach as test-group-vote-ballot.mjs).
function hooks(Component, initialProps) {
  const slots = []; let props = initialProps, tree, cursor = 0, dirty = false;
  const slot = (init) => { const i = cursor++; if (!slots[i]) slots[i] = init(); return slots[i]; };
  const dispatcher = {
    useState(init) { const s = slot(() => ({ value: typeof init === "function" ? init() : init })); return [s.value, (v) => { const next = typeof v === "function" ? v(s.value) : v; if (!Object.is(next, s.value)) { s.value = next; dirty = true; } }]; },
    useRef(init) { return slot(() => ({ current: init })); },
    useEffect() { slot(() => ({})); }, useLayoutEffect() { slot(() => ({})); },
    useCallback(fn) { return fn; }, useMemo(fn) { return fn(); },
  };
  const internals = React.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;
  const render = () => { for (let pass = 0; pass < 10; pass++) { cursor = 0; dirty = false; const prior = internals.ReactCurrentDispatcher.current; internals.ReactCurrentDispatcher.current = dispatcher; try { tree = Component(props); } finally { internals.ReactCurrentDispatcher.current = prior; } if (!dirty) break; } return tree; };
  return { render };
}

const NOW = "2026-10-04T12:00:00.000Z", DEADLINE = "2026-10-05T12:00:00.000Z";
const place = (i, extra = {}) => ({ id: `place-${i}`, name: `Fixture place ${i}`, lat: 27.95 + i / 100, lng: -82.45, score: 80 + i, primaryType: "art_museum", category: "activity", city: "Tampa", placeUrl: `/p/place-${i}`, scoreContext: "Compared near the organizer’s original place", ...extra });
const three = [place(1, { priceLevel: 2, matchReasons: ["Same part of town", "Similar score"] }), place(2, { editorial: { status: "verified", text: "Known for its glass collection.", sources: [] } }), place(3, { score: null })];
const plan0 = applyGroupPlanCommand(createGroupPlan(structuredClone({ ownerId: "fixture-owner", organizerName: "Dana", originalPlaceId: "place-1", places: three, invitees: [{ name: "Alice" }, { name: "Bob" }], times: [{ startsAt: "2026-10-10T18:00:00Z", endsAt: "2026-10-10T20:00:00Z" }], timeZone: "America/New_York", deadline: DEADLINE }), { now: NOW, id: "detail-plan", slotIds: ["guest-1", "guest-2"], timeIds: ["time-1"] }), { id: "start", type: "start" }, { now: NOW });
const plan = participantPlanView(plan0, "guest-1", { now: NOW });
// The view keeps only public fields; put the display facts the live API adds back on, as production does.
plan.places = plan.places.map((p) => ({ ...three.find((t) => t.id === p.id), ...p }));

const D = await loadComponent(path.join(ROOT, "app/group-plans/GroupPlaceDetail.js"), ROOT);
const B = await loadComponent(path.join(ROOT, "app/group-plans/GroupBallot.js"), ROOT);
const { GROUP_PLAN_CSS } = await loadComponent(path.join(ROOT, "app/group-plans/GroupFrame.js"), ROOT);
const { WF_PLACE_CARD_CSS } = await loadComponent(path.join(ROOT, "app/components/css.js"), ROOT);

// ── facts: only what is known, never a guess ─────────────────────────────────
const tour = { id: "vx_1", kind: "experience", name: "Kayak tour", city: "St. Petersburg", score: 97, reviews: 1234, durationMin: 180, hoursStatus: "unverified", hoursNote: "Tour times vary. Check the date before booking.", scoreContext: "Compared with tours in the same area" };
eq(D.groupDetailFacts(tour), [["Wayfind score", "9.7 out of 10. Compared with tours in the same area."], ["What it is", "Tour"], ["Where", "St. Petersburg"], ["Reviews", "1,234 reviews"], ["How long", "About 3 hours"], ["Hours", "Tour times vary. Check the date before booking."]], "a tour shows its score, city, reviews, length and hours note");
eq(D.groupDetailFacts(three[0]).map((r) => r[0]), ["Wayfind score", "What it is", "Where", "Price"], "a place shows score, type, city and price, and no row for facts it lacks");
eq(D.groupDetailFacts(three[0]).find((r) => r[0] === "What it is")[1], "Art museum", "the type reads as plain words");
eq(D.groupDetailFacts(three[0]).find((r) => r[0] === "Price")[1], "$$", "price level 2 is $$");
eq(D.groupDetailFacts(three[2])[0], ["Wayfind score", "Score pending"], "a missing score says Score pending, never 0");
ok(!D.groupDetailFacts(three[0]).some((r) => r[0] === "Reviews"), "a place shows no review count");
eq(D.groupDetailFacts({ ...three[0], unavailable: true }), [], "an unavailable place shows no facts");
eq(D.groupDetailWhy(three[1]), "Known for its glass collection.", "verified editorial is the reason shown");
eq(D.groupDetailWhy(three[0]), "Same part of town · Similar score", "otherwise the match reasons");
eq(D.groupDetailWhy(three[2]), "", "and nothing when there is no reason on file");

// ── the panel itself ─────────────────────────────────────────────────────────
const noop = () => {};
const html = (props) => renderToStaticMarkup(React.createElement(D.GroupPlaceDetail, { plan, selected: "", onPick: noop, onVote: noop, onBack: noop, ...props }));
const closed = html({ detailId: "" });
ok(/id="gb-detail"/.test(closed) && /data-detail-open="false"/.test(closed) && /You stay on this page/.test(closed), "before a tap the area invites a closer look");
eq((closed.match(/class="gb-detail-tab"/g) || []).length, 3, "with one button per choice");
ok(!/Back to voting/.test(closed) && !/gb-detail-body/.test(closed), "and no detail or back button yet");
const open = html({ detailId: "place-2" });
ok(/data-detail-open="true"/.test(open) && /<h2 id="gb-detail-h" tabindex="-1">Fixture place 2<\/h2>/.test(open), "an open panel is headed by the place name");
ok(/Why it made the list<\/h3><p>Known for its glass collection\./.test(open), "shows why it made the list");
ok(/class="gb-detail-tab is-on" aria-pressed="true"[^>]*><small>Option 2<\/small><span>Fixture place 2/.test(open), "marks which choice is showing");
ok(/<a class="gb-detail-full" href="\/p\/place-2" target="_blank" rel="noopener">/.test(open), "links the full Wayfind page in a new tab so the vote is kept");
ok(/Vote for this place<\/button>/.test(open) && /Back to voting<\/button>/.test(open), "and offers Vote for this place and Back to voting");
ok(/This is your vote\. Back to voting/.test(html({ detailId: "place-2", selected: "place-2" })), "the vote button knows when this is already their vote");
ok(!/gb-detail-full/.test(html({ plan: { ...plan, places: plan.places.map((p) => ({ ...p, placeUrl: null })) }, detailId: "place-2" })), "no full page link when the place has none");

// ── the ballot wiring: tap a card or See details, land on the panel, come back ─
const scrolled = [], focused = [];
globalThis.document = { getElementById: (id) => ({ scrollIntoView: (o) => scrolled.push([id, o.block]), focus: () => focused.push(id) }) };
globalThis.window = { matchMedia: () => ({ matches: false }) };
const tracked = [], commands = [];
const h = hooks(B.GroupBallot, { plan, onCommand: (c) => commands.push(c), busy: false, onTrack: (name, data) => tracked.push([name, data]) });
let tree = h.render();
const detailEl = () => nodes(tree).find((x) => x.type === D.GroupPlaceDetail || x.props?.onBack);
ok(detailEl() && detailEl().props.detailId === "", "the ballot carries the Look closer area, closed at first");
const more = nodes(tree).filter((x) => x.type === "button" && x.props.className === "gb-more");
// GroupPlaceOptions is a mounted component, so its buttons are reached through its own render.
const Options = nodes(tree).find((x) => x.props?.onDetail && x.props?.plan);
ok(Options && typeof Options.props.onDetail === "function" && more.length === 0, "the vote cards are handed the open-detail action");
// ...and each vote card is mounted inside it, so render those too.
const optTree = nodes(Options.type(Options.props)).filter((x) => typeof x.type === "function" && x.props?.place && x.props?.onSelect).map((x) => x.type(x.props));
const seeButtons = nodes(optTree).filter((x) => x.type === "button" && x.props.className === "gb-more");
eq(seeButtons.length, 3, "every choice has a See details button");
eq(seeButtons.map((b) => b.props["aria-label"]), ["See details for Fixture place 1", "See details for Fixture place 2", "See details for Fixture place 3"], "named for its place");
seeButtons[1].props.onClick({ stopPropagation() {} });
tree = h.render();
eq(detailEl().props.detailId, "place-2", "See details opens that choice in the area");
eq(scrolled.at(-1), ["gb-detail", "start"], "and the page glides down to it");
eq(focused.at(-1), "gb-detail-h", "with focus on its heading");
eq(tracked.at(-1), ["group_detail_open", { kind: "place" }], "and the open is counted, without the place name");
// A tap on the card itself (its link) opens the area instead of leaving the vote.
const tap = nodes(optTree).filter((x) => x.props?.className === "gb-card-tap");
eq(tap.length, 3, "each card is wrapped so a tap opens the area");
let prevented = 0;
tap[2].props.onClickCapture({ target: { closest: (s) => (s === "a" ? {} : null) }, preventDefault() { prevented++; }, stopPropagation() {} });
tree = h.render();
ok(prevented === 1 && detailEl().props.detailId === "place-3", "a tap on the card link stays on the page and opens that choice");
tap[0].props.onClickCapture({ target: { closest: () => null }, preventDefault() { prevented++; }, stopPropagation() {} });
tree = h.render();
ok(prevented === 1 && detailEl().props.detailId === "place-3", "a tap that is not on the link changes nothing");
detailEl().props.onBack();
eq(scrolled.at(-1), ["gb-step-1", "start"], "Back to voting glides up to step 1");
detailEl().props.onPick("place-1");
tree = h.render();
eq(detailEl().props.detailId, "place-1", "another choice can be opened from the area's own buttons");
detailEl().props.onVote("place-3");
tree = h.render();
ok(nodes(tree).find((x) => x.props?.onDetail && x.props?.plan).props.selected === "place-3" && detailEl().props.selected === "place-3" && scrolled.at(-1)[0] === "gb-step-1", "voting from the area marks the vote and returns to voting");
eq(commands, [], "nothing is sent until they press Send my vote");
ok(/id="gb-step-1"/.test(renderToStaticMarkup(React.createElement(B.GroupBallot, { plan, onCommand: noop, busy: false }))), "step 1 carries the id Back to voting glides to");
delete globalThis.document; delete globalThis.window;

// ── layout in a real browser ─────────────────────────────────────────────────
const browser = await launchChromium({ requireBrowser, label: "test-group-vote-detail" });
if (!browser) { console.log(`test-group-vote-detail: OK — ${n} assertions; SKIP browser layout (no browser here; layout NOT verified)`); process.exit(0); }
const SHOT = (process.argv.find((x) => x.startsWith("--shot=")) || "").slice(7);
const ballotHtml = renderToStaticMarkup(React.createElement(B.GroupBallot, { plan, onCommand: noop, busy: false }));
const page0 = (inner) => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;background:#05080d}${WF_PLACE_CARD_CSS}${GROUP_PLAN_CSS}</style></head><body><div class="gp-shell"><div class="gp-main">${inner}</div></div></body></html>`;
const withDetail = ballotHtml.replace(/<section id="gb-detail"[\s\S]*?<\/section>/, open);
ok(withDetail !== ballotHtml && /data-detail-open="true"/.test(withDetail), "the browser page shows the ballot with its area open");
try {
  for (const width of [320, 390, 768, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.setContent(page0(withDetail));
    const g = await page.evaluate(() => { const b = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, width: r.width, height: r.height }; }; const q = (s) => document.querySelector(s);
      return { vw: innerWidth, docW: document.documentElement.scrollWidth, detail: b(q(".gb-detail")), gb: b(q(".gb")), card: b(q(".gb-detail-card")), info: b(q(".gb-detail-info")), back: b(q(".gb-detail-back")), vote: b(q(".gb-detail-actions .gb-vote")), more: b(q(".gb-more")), tab: b(q(".gb-detail-tab")) }; });
    ok(g.docW <= g.vw + 1 && g.detail.left >= 0 && g.detail.right <= g.vw + 1, `${width}: the area fits the screen (${Math.round(g.detail.width)} of ${g.vw})`);
    ok(g.back.height >= 44 && g.vote.height >= 44 && g.more.height >= 44 && g.tab.height >= 44, `${width}: every button is a comfortable tap size`);
    if (width >= 900) {
      ok(g.detail.width >= 880 && g.detail.width > g.gb.width + 300, `${width}: on a desktop browser the area uses the room (${Math.round(g.detail.width)}px beside a ${Math.round(g.gb.width)}px ballot)`);
      ok(Math.abs((g.detail.left + g.detail.right) / 2 - g.vw / 2) <= 1, `${width}: and stays centred`);
      ok(g.info.left >= g.card.right && Math.abs(g.info.top - g.card.top) <= 2, `${width}: with the card and its facts side by side`);
      ok(Math.abs(g.back.top - g.vote.top) <= 2, `${width}: and the two buttons side by side`);
    } else {
      ok(Math.abs(g.detail.width - g.gb.width) <= 1 && g.info.top >= g.card.top + g.card.height - 1, `${width}: on a phone the card sits above its facts at the ballot's width`);
      ok(g.back.top > g.vote.top, `${width}: with Back to voting under the vote button`);
    }
    if (SHOT) await page.screenshot({ path: `${SHOT}-${width}.png`, fullPage: true });
    await page.close();
  }
} finally { await browser.close(); }
console.log(`test-group-vote-detail: OK — ${n} assertions (facts only from verified data, tap or See details opens Look closer on the same page, Back to voting returns, phone and desktop layout at 320/390/768/1440px)`);
