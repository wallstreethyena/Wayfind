#!/usr/bin/env node
// scripts/test-new-years-topics.mjs — locks the New Year's Eve topic pages and
// the "Book the rest of your New Year's Eve" box (owner 2026-12-16: guides that
// win free Google searches, pages built to convert, every paying partner used).
//
//   1. Topic slugs never collide with area ids (they share /new-years-in-florida/<x>).
//   2. Every topic is decided by the listing's own data, keeps only real listings,
//      and a topic page only exists (and is in the site map) with enough of them.
//   3. Topic questions are answered only from the matching listings.
//   4. Every experience and hotel button goes through Wayfind's own /go routes
//      with a surface, never a raw partner URL, and no copy claims sold out.
//   5. The theme park listings sell the park's own admission ticket through
//      the reviewed Undercover Tourist deal, marked sponsored.
//   6. The hub renders the topic pages in its own frame and links them.
import { readFileSync } from "node:fs";
import { NYE_REGIONS, nyeModel } from "../lib/newYearsEve.js";
import { nyeHolidayTicketRows } from "../lib/newYearsEveHoliday.js";
import { NYE_MIN_TOPIC_EVENTS, NYE_TOPICS, NYE_TOPIC_SLUGS, nyeLiveTopics, nyeTopic, nyeTopicCards, nyeTopicFaq, nyeTopicSummary } from "../lib/newYearsEveTopics.js";
import { NYE_EXPERIENCES, nyeExperienceCard, nyeExperiences, nyeHotelLinks } from "../lib/newYearsEveBooking.js";

let checks = 0;
function ok(cond, msg) {
  checks += 1;
  if (!cond) { console.error("test-new-years-topics: FAIL — " + msg); process.exit(1); }
}
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

// 1. No collisions.
const regionIds = new Set(NYE_REGIONS.map((r) => r.id));
for (const slug of NYE_TOPIC_SLUGS) ok(!regionIds.has(slug), `topic ${slug} collides with an area id`);
ok(new Set(NYE_TOPIC_SLUGS).size === NYE_TOPIC_SLUGS.length, "topic slugs are unique");
ok(nyeTopic("tampa-bay") === null && nyeTopic("fireworks")?.slug === "fireworks", "nyeTopic resolves only topics");

// 2. Matching and thresholds on the repo's own listings (no database read).
const model = nyeModel([], "2026-12-16");
const fireworks = nyeTopicCards(nyeTopic("fireworks"), model);
ok(fireworks.length >= NYE_MIN_TOPIC_EVENTS && fireworks.every((c) => c.fireworks === true), "the fireworks page keeps only listings that list fireworks");
const cruises = nyeTopicCards(nyeTopic("cruises"), model);
ok(cruises.every((c) => /cruise|yacht|boat|water taxi|pirate ship/i.test(c.name + " " + (c.venue || ""))), "the cruise page keeps only boat listings");
ok(!cruises.some((c) => /wench drop/i.test(c.name)), "a bar named for a schooner is not a cruise");
const live = nyeLiveTopics(model);
ok(live.length >= 5 && live.every((t) => t.count >= NYE_MIN_TOPIC_EVENTS && t.path === "/new-years-in-florida/" + t.slug), "only topics with enough listings are live");
const thin = nyeLiveTopics({ ...model, all: model.all.slice(0, 2) });
ok(thin.length === 0, "a topic with fewer than the minimum listings has no page");
for (const topic of NYE_TOPICS) {
  ok(topic.title(2026).includes("2026") && topic.h1(2026).includes("2026") && topic.description(2026).length <= 200, `${topic.slug} has a dated title and a short description`);
  ok(!/sold out|best\b|#1/i.test(topic.intro + topic.description(2026)), `${topic.slug} copy makes no sold out or ranking claim`);
}

// 3. Questions come from the listings.
const fwFaq = nyeTopicFaq(nyeTopic("fireworks"), fireworks, model);
ok(fwFaq.length >= 2 && fwFaq[0].a.includes(String(fireworks.length)), "the fireworks questions count the real listings");
ok(nyeTopicFaq(nyeTopic("fireworks"), [], model).length === 0, "no listings, no questions");
ok(nyeTopicSummary(nyeTopic("fireworks"), fireworks).startsWith("Wayfind lists " + fireworks.length + " Dec 31"), "the summary counts the listings");

// 4. Partner buttons.
const cards = NYE_EXPERIENCES.map(nyeExperienceCard).filter(Boolean);
ok(cards.length === NYE_EXPERIENCES.length, "every snapshot experience renders");
for (const c of cards) {
  ok(c.href.startsWith("/api/commerce/go?provider=viator&offer=" + c.id + "&surface=nye_hub"), `${c.id} goes through /api/commerce/go with the nye_hub surface`);
  ok(!/sold out/i.test(c.name + c.pitch), `${c.id} never says sold out`);
  ok(c.image?.src?.startsWith("https://media-cdn.tripadvisor.com/"), `${c.id} uses the partner's own photo`);
}
ok(nyeExperiences({ region: "orlando" }).every((c) => c.region === "orlando"), "an area page shows only its area's experiences");
ok(nyeExperiences({ topic: "fireworks" }).length >= 2, "the fireworks page offers fireworks experiences");
const hotels = nyeHotelLinks(["tampa-bay", "florida-keys", "nowhere"], { today: "2026-12-16" });
ok(hotels.length === 2 && hotels.every((h) => h.href.startsWith("/hotels-nearby?") && h.href.includes("from=nye_hotels") && h.href.includes("checkin=2026-12-31") && h.href.includes("checkout=2027-01-01")), "hotel buttons open our hotel cards for the night of Dec 31");
ok(nyeHotelLinks(["tampa-bay"], { today: "2027-01-02" }).length === 0, "after the night has passed there is no Dec 31 hotel button");

// 5. Theme park admission.
const rows = nyeHolidayTicketRows(model, {});
for (const [id, offer] of [["seaworld-orlando-nye-2026", "62"], ["legoland-florida-kids-nye-2026", "64"], ["busch-gardens-tampa-nye-2026", "65"]]) {
  const row = rows.find((r) => r.id === id);
  ok(row?.cta?.kind === "affiliate" && row.cta.href.includes("provider=undercover_tourist&offer=" + offer) && row.cta.href.includes("surface=nye_hub"), `${id} sells park admission through Undercover Tourist`);
}
const organizer = rows.find((r) => r.id === "selby-gardens-nye-gala-2026");
ok(organizer && !organizer.cta && organizer.price?.soldOut === true && organizer.price?.text === "Sold out",
  "Selby Gardens New Year's Eve Gala is sold out and carries no ticket button");
const westin = rows.find((r) => r.id === "westin-sarasota-nye-soiree-2026");
ok(westin?.cta?.kind === "organizer", "an organizer's own ticket link stays the organizer's");

// 6. Wiring.
const hub = read("app/new-years-in-florida/page.js");
const segment = read("app/new-years-in-florida/[region]/page.js");
ok(/export default async function Page\(\{ topic: topicSlug = null, area = null \} = \{\}\)/.test(hub) && /nyeTopicCards\(topic, model, rowsById\)/.test(hub), "the hub renders a topic narrowed to its listings");
ok(/<NewYearsBookNight regions=/.test(hub) && /data-nye-topic-nav=""/.test(hub), "the hub shows the booking box and the topic links");
ok(/import NewYearsHub from "\.\.\/page\.js"/.test(segment) && /<NewYearsHub topic=\{topic\.slug\} \/>/.test(segment), "topic pages render the hub's own page");
ok(/<NewYearsBookNight region=\{area\.view\.id\}/.test(hub) && /<NewYearsHub area=/.test(segment), "area pages show their own booking box");
ok(/nyeLiveTopics\(nye\)/.test(read("app/sitemap.js")), "live topic pages are in the site map");

console.log(`test-new-years-topics: OK — ${checks} checks; ${live.length} live topics (${live.map((t) => t.slug + " " + t.count).join(", ")}); ${cards.length} experiences`);
