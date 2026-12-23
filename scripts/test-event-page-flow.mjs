// scripts/test-event-page-flow.mjs: GIVE FIRST, ASK LAST on every event page.
//
// Owner 2026-12-23: "I think we're asking them to do things too soon ... change
// the standard for the flow of that page", and "a lot of the nearby places on
// the map were very thin ... make them more robust globally".
//   1. Every template that renders <EventDetailShell> as an event page puts
//      every ask (lib/eventPageFlow.js EVENT_PAGE_ASKS) inside its one
//      <EventNextSteps>, after the facts, nearby picks, map and FAQ.
//   2. The outing shelf fills from what is really nearby (fillOutingSlots
//      topUp), keeps every slot pick, and keeps every veto.
// Red-proved below: an ask moved above the map, and the shelf without topUp.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { EVENT_PAGE_ASKS, EVENT_PAGE_GIVES } from "../lib/eventPageFlow.js";
import { classifyEvent, fillOutingSlots, FAMILY_HARD, OUTING_MIN_SCORE, OUTING_WALK_MAX_MI, TOP_UP_RINGS } from "../lib/eventOuting.js";

let n = 0;
const ok = (c, m) => { n++; if (!c) { console.error("test-event-page-flow: FAIL - " + m); process.exit(1); } };
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

// ── 1. reading order ─────────────────────────────────────────────────────
// Asks inside the ended page's own branch (its signup is handed to
// <EndedEvent>) are not part of the live template.
const live = (src) => { const s = strip(src); return s.slice(s.lastIndexOf("export default async function")); };
function problems(src) {
  const s = live(src), out = [];
  const opens = s.match(/<EventNextSteps[\s>]/g) || [];
  if (opens.length !== 1) return ["<EventNextSteps> must render exactly once (found " + opens.length + ")"];
  const from = s.search(/<EventNextSteps[\s>]/), to = s.indexOf("</EventNextSteps>");
  for (const ask of EVENT_PAGE_ASKS) {
    const at = [...s.matchAll(new RegExp("<" + ask + "[\\s/>]", "g"))].map((m) => m.index);
    if (!at.length) out.push("<" + ask + "> is missing");
    if (at.some((i) => i < from || i > to)) out.push("<" + ask + "> asks before the page has given its value");
  }
  for (const give of EVENT_PAGE_GIVES) {
    const at = [...s.matchAll(new RegExp("<" + give + "[\\s/>]", "g"))].map((m) => m.index);
    if (!at.length) out.push("<" + give + "> is missing");
    if (at.some((i) => i > from)) out.push("<" + give + "> comes after the asks");
  }
  return out;
}
// Movies use the same shell for a film's showtimes: not an event page.
const EXEMPT = new Set(["app/movies/[slug]/page.js"]);
const pages = readdirSync("app", { recursive: true }).map((f) => path.join("app", String(f))).filter((f) => f.endsWith("page.js"));
const templates = pages.filter((f) => !EXEMPT.has(f) && /<EventDetailShell[\s/>]/.test(strip(readFileSync(f, "utf8"))));
ok(templates.includes("app/florida-events/[slug]/page.js") && templates.includes("app/events/[city]/[slug]/page.js"), "probe found the known templates: " + templates);
for (const f of templates) {
  const src = readFileSync(f, "utf8");
  const bad = problems(src);
  ok(!bad.length, f + ": " + bad.join("; "));
  const moved = src.replace(/(<EventWhere\n)/, "<NewsletterSignup source=\"x\" />$1");
  ok(moved !== src && problems(moved).some((p) => p.includes("NewsletterSignup")), f + ": red proof, a signup above the map is caught");
}
for (const f of templates) {
  const s = live(readFileSync(f, "utf8"));
  const picks = s.search(/id="event-more-nearby"/), map = s.search(/<EventWhere[\s/>]/);
  ok(picks > 0 && picks < map, f + ": more to do nearby sits in the middle of the page, before the map");
  ok(/length < EVENT_SHELF_MIN/.test(s) && /showMore = morePicks\.length > nearbyPicks\.length/.test(s), f + ": a thin partner shelf shows the wider list");
}
const ended = strip(readFileSync("app/florida-events/[slug]/EndedEvent.js", "utf8"));
ok(ended.indexOf("{signup}") > ended.indexOf("nextUp.length ?"), "the ended page offers its signup after every upcoming event");

// ── 2. a full shelf ──────────────────────────────────────────────────────
const row = (id, primaryType, distMi, governed_score = 85, types = []) => ({ id, name: id, primaryType, types, distMi, governed_score, status: "OPERATIONAL" });
// Shaped like Punta Gorda's canal cruise: a few slot matches, plenty nearby.
const town = [
  row("cafe", "cafe", 0.9), row("american", "american_restaurant", 0.95), row("diner", "restaurant", 0.9), row("sweet", "ice_cream_shop", 0.8), row("italian", "italian_restaurant", 1.4),
  row("museum", "museum", 1.1), row("museum2", "museum", 1.3), row("sushi", "sushi_restaurant", 2.2),
  row("winery", "winery", 4.5), row("steak", "steak_house", 3.4), row("wildlife", "wildlife_refuge", 5.1),
  row("far1", "thai_restaurant", 9), row("far2", "seafood_restaurant", 10), row("far3", "botanical_garden", 11), row("far4", "ramen_restaurant", 11.5),
  row("bar", "bar", 0.4, 99), row("weak", "greek_restaurant", 0.5, OUTING_MIN_SCORE - 1), row("tour", "tour_agency", 0.3, 99),
];
const fam = classifyEvent({ event_name: "Canal Light Cruises", category: "holiday", subcategory: "cruise", audience: ["families"], start_date: "2026-12-01", end_date: "2026-12-31" });
ok(fam.family, "fixture is a family event");
const before = fillOutingSlots(fam, town, { max: 12, min: 3, photoWorthy: false });
const after = fillOutingSlots(fam, town, { max: 12, min: 3, photoWorthy: false, topUp: true });
const ids = (r) => r.map((p) => p.id);
ok(before.length < 8, "red proof: without the top up this town shows only " + before.length);
ok(after.length >= 8, "the same town now shows " + after.length + " places");
ok(before.every((b) => after.some((a) => a.id === b.id && a.outing.slotKey === b.outing.slotKey)), "every before and after pick keeps its place and slot");
ok(!ids(after).some((id) => ["bar", "weak", "tour"].includes(id)), "no bar on a family page, no weak score, no tour counter");
ok(after.every((p) => !FAMILY_HARD.includes(p.primaryType)), "no family veto is lifted");
ok(new Set(ids(after)).size === after.length, "no place twice");
const last = TOP_UP_RINGS[TOP_UP_RINGS.length - 1];
ok(after.filter((p) => p.distMi > TOP_UP_RINGS[1].maxMi).length === 0 || after.length <= last.fillTo, "a far place only fills a shelf that is still short");
ok(after.some((p) => p.distMi > OUTING_WALK_MAX_MI) && !/walking/.test(after[0].outing.railNote), "a shelf with a drive never says walking distance");
ok(after.filter((p) => p.outing.slotKey === "also_nearby").every((p) => (p.distMi > OUTING_WALK_MAX_MI) === (p.outing.slotLabel === "A short drive away")), "an extra pick past walking distance says it is a drive");
const near = fillOutingSlots(fam, town.filter((r) => r.distMi <= 1), { max: 12, min: 1, photoWorthy: false, topUp: true });
ok(near.length && /walking/.test(near[0].outing.railNote), "control: a walkable shelf still says so");
const fed = classifyEvent({ event_name: "Seafood Festival", category: "food", subcategory: "seafood-festival", start_date: "2027-01-15", end_date: "2027-01-17" });
ok(!fillOutingSlots(fed, town, { max: 12, min: 3, photoWorthy: false, topUp: true }).some((p) => /restaurant|steak_house/.test(p.primaryType)), "a food festival still gets no restaurants");
ok(/fillOutingSlots\(ctx, merged, \{[^}]*topUp: true/.test(strip(readFileSync("lib/eventPairings.js", "utf8"))), "the event page's own read asks for the full shelf");
console.log("test-event-page-flow: OK (" + n + " checks, " + templates.length + " templates; movies exempt)");
