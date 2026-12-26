// Booking visibility: flag off is the current product, the wider table reader
// only runs when asked, the agent offer still needs the allowlist, and the
// nav entry is gated. Counts reservation places from committed repo files.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { readBookingVisibilityEnabled, BOOKING_VISIBILITY_FLAG, bookingVisibilityOn } from "../lib/bookingVisibilityFlags.js";
import { matchVisibleReserveIntent, parseReserveIntent } from "../lib/guestReserveIntent.js";
import { santaReserveIntent } from "../lib/santaChat.js";
import { placeAllowed } from "../lib/bookingAgent/flags.js";
import { DEFAULT_PLACE_ALLOWLIST } from "../lib/bookingAgent/placeAllowlist.js";
import { countAgentEligibleIfWidened } from "../lib/bookingVisibilityCensus.js";
import { runConcierge } from "../lib/reserveConcierge.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const fail = (m) => { console.error("test-booking-visibility: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); pass++; };

const read = (rel) => readFileSync(join(ROOT, rel), "utf8");

// Flag off unless PostHog says exactly true, or a preview host asks with ?booking_visibility_v1=1.
// Owner decision 2026-12-09: on for every visitor, with two off switches.
ok(readBookingVisibilityEnabled({}) === true, "on with no PostHog at all (the SDK boots after the entries mount)");
ok(readBookingVisibilityEnabled({ posthog: null, hostname: "www.gowayfind.com" }) === true, "on in production before PostHog has loaded");
ok(readBookingVisibilityEnabled({ posthog: { isFeatureEnabled: () => undefined }, hostname: "www.gowayfind.com" }) === true, "on while the flags have not loaded yet");
ok(readBookingVisibilityEnabled({ posthog: { isFeatureEnabled: () => { throw new Error("x"); } } }) === true, "a thrown read does not hide booking");
ok(readBookingVisibilityEnabled({ posthog: { isFeatureEnabled: (k) => k === BOOKING_VISIBILITY_FLAG } }) === true, "on when PostHog answers true");
{
  let asked = "";
  const off = readBookingVisibilityEnabled({ posthog: { isFeatureEnabled: (k) => { asked = k; return false; } }, hostname: "www.gowayfind.com" });
  ok(off === false && asked === BOOKING_VISIBILITY_FLAG, "off switch 1: PostHog answering exactly false on booking_visibility_v1 turns it off");
}
ok(readBookingVisibilityEnabled({ env: { NEXT_PUBLIC_BOOKING_VISIBILITY_OFF: "1" }, posthog: { isFeatureEnabled: () => true }, hostname: "www.gowayfind.com" }) === false, "off switch 2: the build time env turns it off even when PostHog says true");
ok(readBookingVisibilityEnabled({ env: { NEXT_PUBLIC_BOOKING_VISIBILITY_OFF: "0" } }) === true, "only the exact value 1 is the off switch");
ok(readBookingVisibilityEnabled({ env: { NEXT_PUBLIC_BOOKING_VISIBILITY_OFF: "1" }, search: "?booking_visibility_v1=1", hostname: "wayfind-git-preview.vercel.app" }) === true, "a vercel preview can still force it on");
ok(readBookingVisibilityEnabled({ env: { NEXT_PUBLIC_BOOKING_VISIBILITY_OFF: "1" }, search: "?booking_visibility_v1=1", hostname: "www.gowayfind.com" }) === false, "production ignores the query");
ok(bookingVisibilityOn() === false, "node has no window, so the live reader stays off");

const TODAY = "2026-11-12";
const POSITIVE = [
  ["can you book us a table at Berns", "named_restaurant", "Berns"],
  ["reservation for 4 tonight", "reservation", null],
  ["get us in somewhere", "get_us_in", null],
  ["book dinner", "meal", null],
  ["Reserve a table", "table", null],
  ["book Ulele Friday at 7 for 4", "named_restaurant", "Ulele"],
];
for (const [text, by, query] of POSITIVE) {
  ok(parseReserveIntent(text, TODAY) === null || by === "named_restaurant" || by === "cuisine", "legacy reader is not required to catch every new phrase: " + text);
  const wide = matchVisibleReserveIntent(text, TODAY);
  ok(!!wide && wide.matchedBy === by, text + " matches " + by + " (got " + (wide && wide.matchedBy) + ")");
  if (query) ok(wide.intent && wide.intent.query === query, text + " names " + query + " (got " + (wide.intent && wide.intent.query) + ")");
  ok(santaReserveIntent(text, TODAY, { bookingVisibility: true }), "santaReserveIntent opens when the flag is on: " + text);
}
ok(matchVisibleReserveIntent("reservation for 4 tonight", TODAY).intent.partySize === 4, "reservation for 4 keeps the party");
ok(matchVisibleReserveIntent("reservation for 4 tonight", TODAY).intent.date === TODAY, "tonight stays on the given site day");
ok(santaReserveIntent("reservation for 4 tonight", TODAY) === null, "without the flag, santaReserveIntent stays the old reader");
ok(santaReserveIntent("book dinner", TODAY) === null, "book dinner stays closed when the flag is off");
ok(santaReserveIntent("Can u book me a redtaurant?", TODAY) === null, "the generic restaurant typo still does not become a venue search");
ok(matchVisibleReserveIntent("Can u book me a redtaurant?", TODAY) === null, "the wider reader also refuses a generic restaurant word");

const NEGATIVE = ["bookstore", "booked solid", "Facebook", "book tickets for the lights", "best christmas lights in tampa", "I read a book about Tampa", "coffee table book", "Can u book me a restaurant"];
for (const text of NEGATIVE) {
  ok(matchVisibleReserveIntent(text, TODAY) === null, "not a table request: " + text);
  ok(santaReserveIntent(text, TODAY, { bookingVisibility: true }) === null, "flag on still refuses: " + text);
}

// The allowlist is untouched, and a visibility flag in the env does not widen it.
// Owner decision 2026-12-08: the committed list is every verified OpenTable restaurant (four), never "all".
const VERIFIED_OPENTABLE = ["ChIJ3Vyq7WTEwogRA-WDC7Mze2E", "ChIJz8e7TVLEwogRBeybvscHnD4", "ChIJiydUsfPEwogRpCvlFFYLch8", "ChIJb6B8uZx_3YgRjEUVK2NK1wE"];
const SUMMER_HOUSE = "ChIJb6B8uZx_3YgRjEUVK2NK1wE";
ok(DEFAULT_PLACE_ALLOWLIST.length === 4 && VERIFIED_OPENTABLE.every((id) => DEFAULT_PLACE_ALLOWLIST.includes(id)), "the committed allowlist is exactly the four verified OpenTable restaurants");
ok(placeAllowed({}, "ChIJnotOnTheVerifiedList01") === false, "a restaurant off the verified list is still refused");
ok(placeAllowed({ booking_visibility_v1: "1" }, "ChIJother") === false, "the visibility flag does not allow another restaurant");
ok(placeAllowed({}, SUMMER_HOUSE) === true, "Summer House stays allowed by the committed list");
const concierge = read("lib/reserveConcierge.js");
ok(/agentEnabled\(env, siteRow, nowMs\) && placeAllowed\(env, placeId\)/.test(concierge), "the agent offer still requires the allowlist");

const ALLOWED = "ChIJallowlistplace01";
const OTHER = "ChIJnotonthelist0001";
const envOn = {
  VERCEL_ENV: "production",
  BOOKING_AGENT_ENABLED: "1",
  BOOKING_AGENT_SITE_OPENTABLE: "1",
  BOOKING_AGENT_PLACE_ALLOWLIST: ALLOWED,
  booking_visibility_v1: "1",
};
const siteOn = { site: "opentable", status: "on", paused_until: null };
const profile = { first_name: "Ada", last_name: "Lovelace", mobile_phone: "+19415550100", preferred_email: "ada@example.com", consent_at: "2026-11-01T00:00:00Z" };
const repository = {
  readBookingProfile: async () => profile,
  readBookingAgentSite: async () => siteOn,
  getPartner: async () => null,
  getInventoryPlace: async (id) => ({ name: id === ALLOWED ? "Allowed Grill" : "Other Grill" }),
};
const registry = { forPlace: async () => ({ kind: "handoff", link: { rid: "1280968" }, partner: null }) };
async function turn(placeId) {
  return runConcierge({
    repository, registry, env: envOn,
    nowMs: Date.parse("2026-11-11T15:00:00Z"),
    user: { id: "11111111-1111-4111-8111-111111111111" },
    messages: [{ role: "user", content: "November 20 at 7 for four" }],
    context: { placeId, hasGuestName: true },
  });
}
const allowed = await turn(ALLOWED);
const blocked = await turn(OTHER);
ok(allowed.card && allowed.card.type === "agent_offer", "an allowlisted OpenTable place still gets the agent offer (got " + (allowed.card && allowed.card.type) + ")");
ok(blocked.card && blocked.card.type === "handoff" && !blocked.card.handoff, "a place off the allowlist keeps the plain handoff even with the visibility flag set (got " + (blocked.card && blocked.card.type) + ")");

// Nav entry is in the real destination row and the menu sheet, and the component renders nothing until the flag is on.
const home = read("app/home.js");
const menu = read("app/components/sheets/Menu.js");
// Owner 2026-12-10: no "Book a table" button at the top of Wayfind, in the home feed or in the menu ("I did not
// approve that... it should be inside of the Santa function"). Booking is reached from Santa's chat and from the
// Reserve button on a place that has a real booking route.
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
ok(/<nav className="wf-dests"/.test(home) && /setMenuSheet/.test(menu), "positive control: the destination nav and the menu sheet are still where this test looks");
for (const [label, src] of [["home", home], ["menu sheet", menu]]) {
  ok(!/BookTableNavEntry|BookTableEntry|data-book-table|openBookTable|showBookTableSheet/.test(stripComments(src)), "no standalone Book a table entry in the " + label);
}
ok(!existsSync(join(ROOT, "app/components/BookTableEntry.js")), "the standalone Book a table button component is gone");
ok(!/export function openBookTable/.test(read("lib/reserveOpen.js")) && !/showBookTableSheet/.test(read("app/components/ReserveSheet.js")), "no standalone Book a table sheet to open");
ok(/\["Reserve a table"\]/.test(read("app/components/BooCompanion.js")) && /<ReserveConcierge[\s\S]{0,80}embedded/.test(read("app/components/BooCompanion.js")), "booking lives inside Santa's chat: the Reserve a table reply and the embedded concierge");
ok(!/[-–—]/.test("Book a table How our booking helper works Search restaurants"), "the new visitor copy has no dashes");

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".git" || name === ".next") continue;
    const p = join(dir, name);
    let st;
    try { st = statSync(p); } catch { continue; }
    if (st.isDirectory()) walk(p, acc);
    else if (/\.(sql|json)$/.test(name)) acc.push(p);
  }
  return acc;
}
const platformLinkIds = [];
const reservationPlaceIds = [];
for (const file of walk(ROOT)) {
  if (!file.endsWith(".sql")) continue;
  const text = readFileSync(file, "utf8");
  if (/wf_reserve_platform_links/.test(text)) {
    const re = /insert into public\.wf_reserve_platform_links[\s\S]*?values\s*\(([\s\S]*?)\)\s*on conflict/gi;
    let m;
    while ((m = re.exec(text))) {
      const id = /'((?:ChIJ|wf)[^']+)'/.exec(m[1]);
      if (id) platformLinkIds.push(id[1]);
    }
  }
  const tuple = /\('((?:ChIJ|wfadd_)[^']+)'[^)]*https:\/\/www\.opentable\.com[^']*'/g;
  let row;
  while ((row = tuple.exec(text))) reservationPlaceIds.push(row[1]);
}
const actions = JSON.parse(read("data/first-party-actions.json"));
for (const [id, entry] of Object.entries(actions.places || {})) {
  const url = entry && entry.actions && entry.actions.reservation_url && entry.actions.reservation_url.url;
  const booking = entry && entry.actions && entry.actions.booking_url && entry.actions.booking_url.url;
  if (url || booking) reservationPlaceIds.push(id);
}
const census = countAgentEligibleIfWidened({ allowlist: DEFAULT_PLACE_ALLOWLIST, platformLinkIds, reservationPlaceIds });
// 2026-12-11: 92 verified OpenTable links added (supabase/migrations/20261211210000_...batch1.sql), so the census is 9 + 92. The allowlist itself is unchanged: still one restaurant.
// Batch 2 the same evening: 69 more (20261212040000). 9 + 92 + 69.
// 2026-12-12: 23 verified Resy/SevenRooms Florida restaurants added to data/first-party-actions.json (+23 => 240 eligible, 241 total).
ok(census.wouldBecomeEligible === 290 && census.alreadyAllowlisted === 1 && census.total === 291, "repo reservation data would add 290 places if the allowlist were widened (got " + JSON.stringify(census) + ")");
ok(platformLinkIds.length === 1 && DEFAULT_PLACE_ALLOWLIST.includes(platformLinkIds[0]), "the only committed OpenTable platform link is already allowlisted, so the agent offer gains no new handoff row from that table");

console.log("test-booking-visibility: " + pass + " checks passed");
console.log("eligible if allowlist widened: " + census.wouldBecomeEligible + " (verified platform links already allowlisted: " + census.alreadyAllowlisted + ")");
