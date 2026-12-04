// One Move: deterministic pick order, resolver-only booking links, flag default off.
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { eventTicketCta } from "../lib/eventTicketDeals.js";
import { commerceHref } from "../lib/commerce.js";
import { placeProductHref } from "../lib/placeProductHref.js";
import { readOneMoveEnabled, readOneMoveSample, previewHostAllowsOverride } from "../lib/oneMoveFlags.js";
import {
  ONE_MOVE_COPY,
  intentFromVibe,
  buildPool,
  choosePick,
  nextAfterReject,
  ctaForPick,
  whyLine,
  cleanWhy,
  milesLabel,
  previewOrdered,
  addDays,
} from "../lib/oneMove.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const fail = (m) => { console.error("test-one-move: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); pass++; };

const TODAY = "2026-12-04";
ok(addDays("2026-12-31", 1) === "2027-01-01" && addDays("2026-12-04", 1) === "2026-12-05", "calendar day math stays on the date string");
const dateNight = intentFromVibe({
  energy: "lively",
  distance: "middle",
  company: "date",
  when: "tonight",
  budget: "2",
  hour: 19,
});
ok(dateNight.intent === "datenight", "Date and tonight resolves to datenight, got " + dateNight.intent);
ok(dateNight.radiusMi === 30, "datenight keeps the existing 30 mile radius, got " + dateNight.radiusMi);

const close = intentFromVibe({ company: "date", when: "tonight", distance: "close", energy: "lively", budget: "2" });
const drive = intentFromVibe({ company: "solo", when: "weekend", distance: "drive", energy: "chill", budget: "2", clear: false });
ok(close.radiusMi === 15, "close by scales the intent radius to half, got " + close.radiusMi);
ok(drive.intent === "cozyindoor" && drive.radiusMi === 60, "chill without clear weather stays indoors and the drive scale clamps at 60, got " + drive.intent + " " + drive.radiusMi);
ok(intentFromVibe({ energy: "chill", company: "solo", when: "now", clear: true, budget: "2" }).intent === "outdoors", "chill and clear weather maps to outdoors");
ok(intentFromVibe({ energy: "lively", company: "solo", when: "tonight", budget: "2" }).intent === "nightout", "lively and tonight, with nobody named, is a night out");
ok(intentFromVibe({ energy: "lively", company: "friends", when: "tonight", budget: "2" }).intent === "friends", "company wins over energy");
ok(intentFromVibe({ company: "family", when: "tonight", text: "pizza", budget: "2" }).intent === "familyfun", "a family plan stays family friendly when the note mentions food");
ok(intentFromVibe({ company: "date", when: "tonight", text: "quiet dinner", budget: "2" }).intent === "eatnow", "a food note selects eat now");
ok(intentFromVibe({ company: "solo", when: "weekend", text: "brunch", budget: "2" }).intent === "brunch", "a brunch note selects brunch");

const productUrl = "https://www.viator.com/tours/Sarasota/Mangrove-Kayak/d25738-108117P1";
const pool = buildPool({
  events: [
    { slug: "sarasota-tonight", name: "Bayfront concert", city: "Sarasota", day: TODAY },
    { slug: "miami-tonight", name: "Miami show", city: "Miami", day: TODAY },
    { slug: "sarasota-yesterday", name: "Yesterday", city: "Sarasota", day: "2026-12-03" },
  ],
  experiences: [
    { code: "108117P1", title: "Mangrove kayak", fromPrice: 89 },
    { code: "292464P2", title: "Night paddle", fromPrice: 70 },
  ],
  places: [
    { id: "cafe", name: "Cafe", distMi: 2, openNow: true, priceNum: 2, wfScore: 91, types: ["cafe"] },
    { id: "far", name: "Far cafe", distMi: 50, openNow: true, priceNum: 2, types: ["cafe"] },
    { id: "shut", name: "Closed cafe", distMi: 1, openNow: false, priceNum: 2, types: ["cafe"] },
    { id: "bar", name: "Night club", distMi: 1, openNow: true, priceNum: 2, types: ["night_club"] },
  ],
}, dateNight, { today: TODAY, city: "Sarasota" });

ok(pool.map((item) => item.id).join(",") === "event:sarasota-tonight,exp:108117P1,place:cafe,exp:292464P2,place:bar", "tonight interleaves event, experience, place in source order, dropping the other city, the far place, and the closed place: " + pool.map((item) => item.id).join(","));
const place = pool.find((item) => item.id === "place:cafe");
ok(place && !("wfScore" in place), "the pick object does not carry a Wayfind Score");
ok(choosePick(pool, [])?.id === "event:sarasota-tonight", "the first pick is the first remaining row");
const again = choosePick(pool, []);
ok(again?.id === "event:sarasota-tonight", "the same pool returns the same pick");
const step1 = nextAfterReject(pool, [], again.id);
ok(step1.pick?.id === "exp:108117P1", "not this, next moves to the experience, not a random row");
const step2 = nextAfterReject(pool, step1.rejectedIds, step1.pick.id);
ok(step2.pick?.id === "place:cafe", "the second next moves to the place");
const step3 = nextAfterReject(pool, step2.rejectedIds, step2.pick.id);
ok(step3.pick?.id === "exp:292464P2" && step3.rejectedIds.length === 3, "the third next is still the next source row");

const family = intentFromVibe({ company: "family", when: "tonight", energy: "lively", budget: "3", distance: "middle" });
const familyPool = buildPool({
  places: [
    { id: "park", name: "City park", distMi: 1, openNow: true, priceNum: 0, types: ["park"] },
    { id: "club", name: "Main night club", distMi: 1, openNow: true, priceNum: 2, types: ["night_club"] },
  ],
  events: [],
  experiences: [],
}, family, { today: TODAY, city: "Sarasota" });
ok(familyPool.length === 1 && familyPool[0].id === "place:park", "family drops an adults only place");

ok(ctaForPick({ kind: "event", sourceId: "not-a-real-event" }) == null, "an event with no resolver match has no booking link");
ok(ctaForPick({ kind: "experience", offerId: "", sourceId: "" }) == null, "an experience with no product code has no booking link");
ok(ctaForPick({ kind: "place", name: "Cafe", types: ["cafe"], sourceId: "cafe", product: null }) == null, "a place with no verified product has no booking link");
ok(ctaForPick({
  kind: "place",
  name: "Siesta Beach",
  types: ["beach"],
  sourceId: "beach",
  product: { provider: "viator", url: productUrl },
}) == null, "a beach stays unbookable even when a product row exists");

const known = eventTicketCta("mvmcp-2026", { surface: "one_move" });
const viaEvent = ctaForPick({ kind: "event", sourceId: "mvmcp-2026" });
ok(!!known && known.href && viaEvent && viaEvent.href === known.href, "an event booking link is exactly eventTicketCta");
const viaExp = ctaForPick({ kind: "experience", offerId: "108117P1", sourceId: "108117P1" });
const directExp = commerceHref({ provider: "viator", offerId: "108117P1", surface: "one_move", contentId: "108117P1" });
ok(viaExp && viaExp.href === directExp && viaExp.href.startsWith("/api/commerce/go"), "an experience booking link is exactly commerceHref");
const viaPlace = ctaForPick({
  kind: "place",
  name: "Cafe",
  types: ["cafe"],
  sourceId: "cafe",
  product: { provider: "viator", url: productUrl },
});
const directPlace = placeProductHref({ provider: "viator", url: productUrl }, { city: "", kind: "", surface: "one_move", contentId: "cafe" });
ok(viaPlace && directPlace && viaPlace.href === directPlace && viaPlace.href.startsWith("/api/"), "a place booking link is exactly placeProductHref");

const preview = previewOrdered(TODAY);
ok(preview[0]?.kind === "experience" && ctaForPick(preview[0])?.href.startsWith("/api/commerce/go"), "the preview sample leads with a resolver booking link");
ok(preview[1]?.kind === "place" && ctaForPick(preview[1]) == null, "the preview sample's next pick has no booking partner");

for (const vibe of [dateNight, close, drive, family]) {
  const line = whyLine({ kind: "place", openNow: true }, vibe);
  ok(line && !line.includes("-") && !/\/\s*10/.test(line), "why line has no dash and no score: " + line);
}
ok(cleanWhy("A sharp pick — score 9/10") === "", "a model line that states a score is dropped");
ok(cleanWhy("Open tonight, close by, worth a date.") === "Open tonight, close by, worth a date.", "a clean model line is kept");
ok(!milesLabel(1.2).includes("-"), "distance copy has no dash");

for (const [key, value] of Object.entries(ONE_MOVE_COPY)) {
  ok(typeof value === "string" && !value.includes("-") && !/[\u2012\u2013\u2014\u2015\u2212]/.test(value), "copy " + key + " has a dash: " + value);
}

ok(readOneMoveEnabled({}) === false, "no client means the flag is off");
ok(readOneMoveEnabled({ posthog: { isFeatureEnabled() { return undefined; } } }) === false, "an unloaded flag is off");
ok(readOneMoveEnabled({ posthog: { isFeatureEnabled() { return "control"; } } }) === false, "a non true flag is off");
ok(readOneMoveEnabled({ posthog: { isFeatureEnabled() { throw new Error("nope"); } } }) === false, "a thrown flag read is off");
ok(readOneMoveEnabled({ posthog: { isFeatureEnabled(key) { return key === "one_move"; } } }) === true, "exactly true turns One Move on");
ok(previewHostAllowsOverride("www.gowayfind.com") === false, "production ignores the preview override host");
ok(readOneMoveEnabled({ search: "?one_move=1", hostname: "www.gowayfind.com" }) === false, "the query param does not enable production");
ok(readOneMoveEnabled({ search: "?one_move=1", hostname: "wayfind-abc.vercel.app" }) === true, "a Vercel preview honors ?one_move=1");
ok(readOneMoveEnabled({ search: "?one_move=1", hostname: "localhost" }) === true, "localhost honors ?one_move=1");
ok(readOneMoveSample({ search: "?one_move_sample=1", hostname: "localhost" }) === true, "localhost can show the preview sample");
ok(readOneMoveSample({ search: "?one_move_sample=1", hostname: "www.gowayfind.com" }) === false, "production cannot force the preview sample");

const HOSTS = ["viator.com", "ticketmaster.com", "stubhub.com", "expedia.com", "booking.com", "tiqets.com", "klook.com", "undercovertourist.com", "getyourguide.com", "hotels.com"];
for (const rel of ["lib/oneMove.js", "lib/oneMoveFlags.js", "app/components/OneMoveSheet.js", "app/one-move/page.js", "app/one-move/client.js"]) {
  const src = readFileSync(join(ROOT, rel), "utf8");
  for (const host of HOSTS) ok(!src.includes(host), rel + " must not name " + host);
}
const sheet = readFileSync(join(ROOT, "app/components/OneMoveSheet.js"), "utf8");
ok(!sheet.includes("wfScore") && !sheet.includes("scoreLabel") && !sheet.includes("PlaceScoreChip"), "the sheet never renders a Wayfind Score");
const home = readFileSync(join(ROOT, "app/home.js"), "utf8");
const openStart = home.indexOf("function openSurprise()");
const openEnd = home.indexOf("function pickSurprise(", openStart);
const openFn = home.slice(openStart, openEnd);
ok(openStart > 0 && openFn.includes("readOneMoveEnabled"), "Surprise me consults the One Move flag");
ok(openFn.includes('setScreen("surprise")') || openFn.includes("openClassicSurprise"), "the classic Surprise me path is still in openSurprise");
ok(home.includes('screen === "surprise" && <SurpriseScreen'), "the existing Surprise me screen is still what the flag off path renders");

console.log("test-one-move: OK — " + pass + " assertions");
