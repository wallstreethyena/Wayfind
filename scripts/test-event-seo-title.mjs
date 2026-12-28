// Event page search titles lead with the date and "Free" when entry is free
// (SEO engine 2026-11-20). Facts from the row only: no date, no date; unknown
// price, no price word; sold out says so; the page uses the shared function.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { EVENT_SEARCH_LEADS, eventSeoTitle, eventSeoDates, eventIsFree, eventSeoTime, eventSearchLead, eventSearchName, eventDocumentTitle, eventOneDayWhen, eventOneDaySentence, eventSeoDescription, fitSnippet } from "../lib/eventSeoTitle.js";

import { EVENT_VISIT_ANSWERS } from "../lib/eventVisitAnswers.js";
import { eventOverviewCopy, withVerifiedEventFacts } from "../lib/eventOverviewCopy.js";

let pass = 0; const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

const free = { event_name: "Coral Gables Christmas Tree Lighting and Holiday Park", year: "2026", start_date: "2026-12-04", end_date: "2026-12-04", city: "Coral Gables", is_free: true };
ok(eventSeoTitle(free) === "Coral Gables Christmas Tree Lighting and Holiday Park 2026: Dec 4, Free", "free one day event: date and Free, city not repeated (got " + eventSeoTitle(free) + ")");
ok(eventSeoTitle({ event_name: "Kris Kringle Village", year: "2026", start_date: "2026-11-28", end_date: "2026-12-20", city: "Bonita Springs", is_free: true }) === "Kris Kringle Village 2026: Nov 28 to Dec 20 in Bonita Springs, Free", "free run: range and city");
ok(/: Sold Out, Dates & Nearby Options$/.test(eventSeoTitle({ event_name: "Mickey's Very Merry Christmas Party", year: "2026", start_date: "2026-11-08", ticket_status: "sold_out" })), "sold out says so, never Tickets");
ok(/, Tickets & Times$/.test(eventSeoTitle({ event_name: "Grilled Cheese Festival", start_date: "2026-11-21", city: "North Port", price_min: 15, is_free: false })), "a paid event says Tickets");
const unknown = eventSeoTitle({ event_name: "DeLand Christmas Boat Parade", year: "2026", start_date: "2026-12-06", city: "DeLand" });
ok(unknown === "DeLand Christmas Boat Parade 2026: Dec 6, Times & Details", "unknown price: no price word, exact title (got " + unknown + ")");
ok(!/\d/.test(eventSeoTitle({ event_name: "No Date Fair", city: "Ocala", is_free: true }).replace("No Date Fair", "")), "no date on the row: no date in the title");
ok(eventSeoTitle({ event_name: "W", christmas_watchlist: true }) === "W: Dates & What to Know", "a watchlist twin never claims dates");
ok(/Free Entry$/.test(eventSeoTitle({ event_name: "Park Fest", start_date: "2026-12-01", admission_offer: "free_admission_paid_activities" })), "free entry with paid extras says Free Entry");
// 2026-11-25: a one night event adds its start time; a multi night run never does; no time on the row, no time.
const parade = eventSeoTitle({ event_name: "Ocala Christmas Parade", year: "2026", start_date: "2026-12-12", end_date: "2026-12-12", start_time: "17:30:00", city: "Ocala", is_free: true });
ok(parade === "Ocala Christmas Parade 2026: Dec 12, 5:30 PM, Free", "one night: date, start time, Free (got " + parade + ")");
ok(!/PM|AM/.test(eventSeoTitle({ event_name: "Zoo Lights", year: "2026", start_date: "2026-11-20", end_date: "2027-01-03", start_time: "18:00:00", price_min: 30 })), "a run of dates gets no single time");
ok(eventSeoTime("18:00:00") === "6 PM" && eventSeoTime("00:15") === "12:15 AM" && eventSeoTime("12:00:00") === "12 PM", "clock labels");
ok(eventSeoTime("25:00") === null && eventSeoTime("") === null && eventSeoTime("7pm") === null, "a malformed time is dropped, never guessed");
ok(eventSeoDates({ start_date: "2026-13-01" }) === null && eventSeoDates({}) === null, "a malformed date is dropped, never guessed");
ok(eventIsFree({ price_kind: "free" }) && !eventIsFree({ is_free: false }) && !eventIsFree(null), "free detection");
ok(!/—|–| - /.test([free, { event_name: "A", start_date: "2026-01-02", end_date: "2026-01-05", price_min: 3 }].map(eventSeoTitle).join(" ")), "no dashes in titles");

// 2026-11-26 search leads: the searched town words lead, dates and Free still come from the row.
const snow = { slug: "celebration-now-snowing-2026", event_name: "Now Snowing Nightly in Celebration", year: "2026", start_date: "2026-11-28", end_date: "2026-12-31", city: "Celebration", is_free: true };
ok(eventSeoTitle(snow) === "Celebration FL Christmas 2026: Now Snowing, Nov 28 to Dec 31, Free", "search lead title (got " + eventSeoTitle(snow) + ")");
ok(eventSeoTitle({ ...snow, is_free: undefined }) === "Celebration FL Christmas 2026: Now Snowing, Nov 28 to Dec 31", "unknown price: no Free word under a lead");
ok(!/Nov|Dec/.test(eventSeoTitle({ ...snow, start_date: null, end_date: null })), "no dates on the row: no dates under a lead");
ok(eventSearchLead({ ...snow, city: "Kissimmee" }) === null && !/^Celebration FL/.test(eventSeoTitle({ ...snow, city: "Kissimmee" })), "a lead never lands on a row in another city");
ok(eventSeoTitle({ ...snow, christmas_watchlist: true }) === "Now Snowing Nightly in Celebration 2026: Dates & What to Know", "a watchlist row keeps its honest title under a lead");
ok(/Sold Out/.test(eventSeoTitle({ ...snow, ticket_status: "sold_out" })), "sold out wins over a lead");
ok(eventSearchLead({ ...snow, slug: "other-2026" }) === null, "only listed slugs get a lead");

const motown = {
  slug: "merry-motown-christmas-symphony-of-the-americas-fort-lauderdale-2026",
  event_name: "A Merry Motown Christmas: Dionne Warwick, Deborah Cox, Jordin Sparks & Myles Frost (Symphony of the Americas)",
  year: "2026", start_date: "2026-12-05", start_time: "19:30:00", city: "Fort Lauderdale",
};
const sardines = {
  slug: "hot-sardines-holiday-stomp-fort-lauderdale-2026",
  event_name: "Gold Coast Jazz: The Hot Sardines Holiday Stomp",
  year: "2026", start_date: "2026-12-02", start_time: "19:45:00", city: "Fort Lauderdale",
};
const delray = {
  slug: "delray-beach-100-foot-christmas-tree-lighting-holiday-village-2026",
  event_name: "Delray Beach 100-Foot Christmas Tree Lighting & Holiday Village",
  year: "2026", start_date: "2026-12-01", end_date: "2027-01-01", city: "Delray Beach", is_free: false,
};
const festival = {
  slug: "palm-beach-food-and-wine-festival-2026",
  event_name: "Palm Beach Food & Wine Festival",
  year: "2026", start_date: "2026-12-10", end_date: "2026-12-13", city: "West Palm Beach", is_free: false,
};
ok(eventSeoTitle(motown) === "A Merry Motown Christmas 2026: Dec 5, 7:30 PM, Fort Lauderdale", "compact Motown title keeps the show, date, time and city");
ok(eventSeoTitle(sardines) === "The Hot Sardines Holiday Stomp 2026: Dec 2, 7:45 PM, Fort Lauderdale", "compact Hot Sardines title identifies the band and show");
ok(eventSeoTitle(delray) === "Delray Beach 100-Foot Christmas Tree 2026: Dec 1 to Jan 1", "compact Delray title keeps the season dates without implying tickets are required");
ok(eventSeoTitle(festival) === "Palm Beach Food & Wine Festival 2026: Dec 10 to Dec 13, West Palm Beach", "compact festival title keeps the official name, range and city");
ok(eventSeoTitle({ ...motown, city: "Miami" }).startsWith(motown.event_name), "a compact label only applies to its verified city");
ok(eventSeoTitle({ ...motown, ticket_status: "sold_out" }).includes("Sold Out"), "a compact label never hides the sold-out status");
ok(eventSeoTitle({ ...motown, start_date: null, is_free: true }) === "A Merry Motown Christmas 2026: Fort Lauderdale, Free", "compact label keeps verified free admission and skips the time without a date");
ok(eventSeoTitle({ ...delray, admission_offer: "free_admission_paid_activities" }).endsWith(", Free Entry"), "compact labels distinguish free entry from separately paid activities");

// 2026-12-07 (Search Console, parades a week out): ordinals leave the search
// title, the searched town words lead three parades, and a one day event's
// snippet opens with weekday, date and time. All from the row.
ok(eventSearchName("52nd Annual Brooksville Christmas Parade") === "Brooksville Christmas Parade", "a leading ordinal leaves the search name");
ok(eventSearchName("Greater Pompano Beach Chamber Holiday Boat Parade (64th)") === "Greater Pompano Beach Chamber Holiday Boat Parade", "a bracketed ordinal leaves the search name");
ok(eventSearchName("Boat Parade of Lights (40th Annual)") === "Boat Parade of Lights" && eventSearchName("Palm Coast Holiday Boat Parade (43rd annual)") === "Palm Coast Holiday Boat Parade", "a bracketed 'Nth Annual' leaves too, any case");
ok(eventSearchName("Fifth Avenue Parade (Main St)") === "Fifth Avenue Parade (Main St)" && eventSearchName("Route 66 Parade") === "Route 66 Parade" && eventSearchName("1st Friday Art Walk") === "1st Friday Art Walk", "words that are not an annual ordinal stay");
ok(eventSearchName("50th Annual") === "50th Annual", "a name that is only an ordinal is kept, never emptied");
const brooksville = { slug: "brooksville-kiwanis-christmas-parade-2026", event_name: "52nd Annual Brooksville Christmas Parade", year: "2026", start_date: "2026-12-12", start_time: "10:00:00", city: "Brooksville" };
ok(eventDocumentTitle(brooksville) === "Brooksville Christmas Parade 2026: Dec 12, 10 AM | Wayfind", "Brooksville search title starts with the searched words (got " + eventDocumentTitle(brooksville) + ")");
const puntaGorda = { slug: "charlotte-county-chamber-christmas-parade-2026", event_name: "48th Annual Charlotte County Chamber Christmas Parade", year: 2026, start_date: "2026-12-12", start_time: "12:00:00", city: "Punta Gorda", is_free: true };
ok(eventDocumentTitle(puntaGorda) === "Punta Gorda Christmas Parade 2026: Dec 12, 12 PM, Free | Wayfind", "Punta Gorda lead keeps the row's date, time and Free (got " + eventDocumentTitle(puntaGorda) + ")");
ok(eventSeoTitle({ ...puntaGorda, start_time: null, is_free: null, admission_offer: null }) === "Punta Gorda Christmas Parade 2026: Dec 12", "a nameless lead with no time and unknown price says only the date");
ok(eventSeoTitle({ ...puntaGorda, end_date: "2026-12-13" }) === "Punta Gorda Christmas Parade 2026: Dec 12 to Dec 13, Free", "a nameless lead over two days gets no single time");
ok(eventSearchLead({ ...puntaGorda, city: "Port Charlotte" }) === null, "the Punta Gorda lead never lands on a row in another town");
const pompano = { slug: "pompano-holiday-boat-parade-2026", event_name: "Greater Pompano Beach Chamber Holiday Boat Parade (64th)", year: "2026", start_date: "2026-12-11", city: "Pompano Beach", is_free: true };
ok(eventDocumentTitle(pompano) === "Pompano Beach Boat Parade 2026: Dec 11, Free | Wayfind", "Pompano lead puts the date back in the phone title");
const dunedin = { slug: "dunedin-holiday-parade-old-fashioned-christmas-2026", event_name: "Holiday Parade and Old Fashioned Christmas", year: "2026", start_date: "2026-12-12", start_time: "15:30:00", city: "Dunedin", is_free: true };
ok(eventDocumentTitle(dunedin) === "Dunedin Christmas Parade 2026: Dec 12, 3:30 PM, Free | Wayfind", "Dunedin lead names the town");
// 2026-12-09: the Punta Gorda Isles boat parade and WEC Winter Wonderland lead with the searched words.
const pgBoat = { slug: "the-saturday-night-before-christmas-eve-boat-parade-punta-gorda-isles-2026", event_name: "The Saturday Night Before Christmas Eve Boat Parade (Punta Gorda Isles)", year: "2026", start_date: "2026-12-19", start_time: "18:00:00", city: "Punta Gorda" };
ok(eventDocumentTitle(pgBoat) === "Punta Gorda Boat Parade 2026: Dec 19, 6 PM | Wayfind", "Punta Gorda boat parade lead puts the date and time back in the phone title (got " + eventDocumentTitle(pgBoat) + ")");
ok(eventSearchLead({ ...pgBoat, city: "Port Charlotte" }) === null, "the Punta Gorda boat parade lead never lands on another town");
ok(!/Free/.test(eventSeoTitle(pgBoat)), "no Free word when the row does not say free");
const wec = { slug: "wec-winter-wonderland-2026", event_name: "WEC Winter Wonderland", year: "2026", start_date: "2026-11-27", end_date: "2026-12-23", city: "Ocala", is_free: false, price_min: 8 };
ok(/^Ocala WEC Christmas Lights 2026: Winter Wonderland/.test(eventDocumentTitle(wec)) && eventDocumentTitle(wec).endsWith(" | Wayfind"), "WEC lead names the searched words and keeps Winter Wonderland (got " + eventDocumentTitle(wec) + ")");
ok(eventSeoTitle(wec) === "Ocala WEC Christmas Lights 2026: Winter Wonderland, Nov 27 to Dec 23", "WEC share title keeps the row's dates");
ok(eventSeoTitle({ ...wec, ticket_status: "sold_out" }).includes("Sold Out"), "a lead never hides sold out");
ok(/runsLabel\(eventDatesLabel\(/.test(readFileSync(new URL("../app/florida-events/[slug]/page.js", import.meta.url), "utf8")), "the runs sentence lower cases Select nights (static)");
for (const slug of Object.keys((await import("../lib/eventSeoTitle.js")).EVENT_SEARCH_LEADS)) {
  const hit = (await import("../lib/eventSeoTitle.js")).EVENT_SEARCH_LEADS[slug];
  ok(typeof hit.keyword === "string" && hit.keyword.length > 3 && /\d{4}$/.test(slug), "every lead records the search it answers (" + slug + ")");
}
ok(eventOneDayWhen({ start_date: "2026-12-12", start_time: "18:00:00" }) === "Saturday, Dec 12 at 6 PM", "one day: weekday from the row's own date, and its time");
ok(eventOneDayWhen({ start_date: "2026-12-13", end_date: "2026-12-13" }) === "Sunday, Dec 13", "no time on the row, no time in the sentence");
ok(eventOneDayWhen({ start_date: "2026-11-20", end_date: "2027-01-03" }) === null && eventOneDayWhen({ start_date: "2026-12-12", select_nights: true }) === null && eventOneDayWhen({ start_date: "2026-12-12", occurrence_dates: ["2026-12-12", "2026-12-19"] }) === null, "a run, select nights or several dates keep the old sentence");
ok(eventOneDayWhen({ start_date: "2026-12-12", christmas_watchlist: true }) === null && eventOneDayWhen({ start_date: "2026-12-12", event_status: "cancelled" }) === null && eventOneDayWhen({ start_date: "2026-12-12", event_status: "postponed" }) === null, "unconfirmed, cancelled or postponed rows never say 'is Saturday'");
ok(eventOneDayWhen({ start_date: "2026-02-30" }) === null && eventOneDayWhen({}) === null, "an impossible or missing date gives no sentence");
ok(eventOneDaySentence({ event_name: "Pinellas Park Holiday Christmas Parade", year: "2026", start_date: "2026-12-12", start_time: "18:00:00", city: "Pinellas Park" }) === "Pinellas Park Holiday Christmas Parade 2026 is Saturday, Dec 12 at 6 PM.", "the city is not repeated when the name carries it");
ok(eventOneDaySentence(puntaGorda) === "Charlotte County Chamber Christmas Parade 2026 is Saturday, Dec 12 at 12 PM in Punta Gorda.", "the city is added when the name lacks it");
const long = "Ocala Christmas Parade 2026 is Saturday, Dec 12 at 5:30 PM. 1.6-mile downtown Ocala parade; 2026 theme A Red, White, and Blue Christmas. Wayfind's verdict, timing, parking and what to pair it with.";
ok(fitSnippet(long) === "Ocala Christmas Parade 2026 is Saturday, Dec 12 at 5:30 PM. 1.6-mile downtown Ocala parade; 2026 theme A Red, White, and Blue Christmas.", "a long snippet ends at a sentence (got " + fitSnippet(long) + ")");
const words = "A ".repeat(10) + "word ".repeat(40);
ok(fitSnippet(words).length <= 155 && !/wor$|wo$|w$/.test(fitSnippet(words)) && fitSnippet("short.") === "short.", "otherwise it ends at a whole word, and a short one is untouched");

// 2026-12-13: Gasparilla leads and "p.m." inside a sentence.
const pirateFest = { slug: "gasparilla-pirate-fest-2027", event_name: "Gasparilla Pirate Fest", year: "2027", start_date: "2027-01-30", end_date: "2027-01-30", city: "Tampa", is_free: true };
ok(eventDocumentTitle(pirateFest).startsWith("Tampa Gasparilla Parade 2027: Pirate Fest, Jan 30, Free"), "Pirate Fest leads with the parade search and keeps the row's date and Free (got " + eventDocumentTitle(pirateFest) + ")");
ok(eventSearchLead({ ...pirateFest, city: "St. Petersburg" }) === null, "the Gasparilla lead never lands outside Tampa");
ok(eventSeoTitle({ ...pirateFest, ticket_status: "sold_out" }).includes("Sold Out"), "the Gasparilla lead never hides sold out");
const bowl = { slug: "gasparilla-bowl-tampa-2026", event_name: "Union Home Mortgage Gasparilla Bowl", year: "2026", start_date: "2026-12-18", start_time: "14:30:00", city: "Tampa", venue: "Raymond James Stadium" };
ok(eventDocumentTitle(bowl) === "Tampa Gasparilla Bowl 2026: Dec 18, 2:30 PM | Wayfind" && !/Free/.test(eventSeoTitle(bowl)), "Gasparilla Bowl leads with the searched words, no Free on a paid game (got " + eventDocumentTitle(bowl) + ")");
const bowlLead = "Union Home Mortgage Gasparilla Bowl 2026 is Friday, Dec 18 at 2:30 PM in Tampa.";
const bowlDesc = eventSeoDescription(bowl, { datedFacts: bowlLead, hook: "College football's bowl season comes to Raymond James Stadium for a 2:30 p.m. kickoff in Tampa." });
ok(!/\. kickoff/.test(bowlDesc) && !/\. [a-z]/.test(bowlDesc) && bowlDesc.startsWith(bowlLead), "a p.m. inside a hook never leaves a lower case fragment sentence (got " + bowlDesc + ")");
ok(eventSeoDescription({ city: "Ocala" }, { datedFacts: "Ocala Parade 2026 is Saturday, Dec 12.", hook: "Starts at 5 p.m. downtown. Bring chairs." }) === "Ocala Parade 2026 is Saturday, Dec 12. Starts at 5 p.m. downtown. Bring chairs.", "a hook with p.m. mid sentence stays whole and its real sentence ends still split");
ok(fitSnippet("x ".repeat(40) + "Gates open at 5 p.m. and close late tonight for everyone. " + "word ".repeat(20)).includes("close late tonight for everyone."), "the snippet cut never stops at p.m. in the middle of a sentence");

// Searchers should see the same edition in the Google result and the page.
const entries = Object.entries(EVENT_VISIT_ANSWERS);
ok(entries.length === 27, "all reviewed event editions have visitor answers");
const visitRows = new Map();
for (const [slug, answer] of entries) {
  const row = { slug, event_name: slug, city: answer.city, start_date: answer.start,
    end_date: answer.end, event_status: "scheduled", year: answer.start.slice(0, 4) };
  const e = withVerifiedEventFacts(row);
  visitRows.set(slug, e);
  const title = eventDocumentTitle(e);
  ok(title.includes(answer.title) && title.length <= 60, "full mobile title for " + slug + ": " + title);
  ok(eventSeoDescription(e) === answer.description && fitSnippet(answer.description) === answer.description, "complete description for " + slug);
  const overview = eventOverviewCopy(e, "A stale summary");
  ok(overview.hook === answer.hook && overview.reason === answer.reason && !overview.aiReason, "verified copy replaces generic answer for " + slug);
  for (const change of [{ city: "Other" }, { start_date: "2031-12-25" }, { end_date: "2031-12-26" },
    { event_status: "cancelled" }, { ticket_status: "sold_out" }, { christmas_watchlist: true }, { season_undated: true }]) {
    const other = { ...row, ...change };
    ok(withVerifiedEventFacts(other) === other, "no stale answer for " + slug + JSON.stringify(change));
  }
}
ok(new Set([...visitRows.values()].map(eventDocumentTitle)).size === entries.length, "each reviewed page has a distinct title");
const mlk = visitRows.get("lakeland-mlk-parade-2027");
ok(mlk.address === "Providence Road & 10th Street, Lakeland, FL" && mlk.why_go.includes("judges") && mlk.why_go.includes("Silver Street"), "parade route separates the start, judging area and end");
const naplesFestival = visitRows.get("naples-winter-wine-festival-2027");
ok(naplesFestival.christmas_price_line.includes("$17,500 for two") && naplesFestival.christmas_price_line.includes("$40,000 for four"), "wine auction packages are never individual admission");

ok(visitRows.get("suwannee-lights-2026").address === "3076 95th Drive, Live Oak, FL 32060", "use the park's published address");
ok(visitRows.get("san-marco-luminaria-2026").start_time === "18:00:00", "San Marco has a confirmed start");
ok(eventIsFree(visitRows.get("clewiston-sugar-festival-2027")), "free Sugar Festival gate");
ok(visitRows.get("weirsdale-cottom-farm-christmas-village-2026").city === "Lady Lake", "use the farm's mailing city");
ok(/3 to 9.+11 a.m. to 9/.test(visitRows.get("pensacola-christmas-market-2026").visitAnswer.when), "Pensacola's two schedules stay distinct");
// 2026-12-16: the two Gasparilla Saturdays. Times and route from
// gasparillapiratefest.com, read 2026-12-15. The two editions never share a time.
const pirate = visitRows.get("gasparilla-pirate-fest-2027").visitAnswer, kids = visitRows.get("childrens-gasparilla-2027").visitAnswer;
ok(/11:30 a\.m\./.test(pirate.when) && /2 to 6 p\.m\./.test(pirate.when) && !/3:30|January 23|Jan\.? 23/.test(JSON.stringify(pirate)), "Pirate Fest keeps its own day and times");
ok(/3:30 to 6:15 p\.m\./.test(kids.when) && !/11:30|January 30|Jan\.? 30/.test(JSON.stringify(kids)), "Children's Gasparilla keeps its own day and times");
// SEO-RSI-2026-12-14-ITER1 (docs/seo/rsi-experiment-ledger.md): five treated editions.
// Every fact below was read from the organizer's own page on 2026-12-14 (or sits in
// data/christmas-2026-research.json for WEC). A claim the organizer does not publish
// stays out: Plantation Baptist never says free, paid or ticketed.
const rsi = (slug) => visitRows.get(slug);
const rsiDoc = (slug) => eventDocumentTitle(rsi(slug));
const fell = rsi("fellsmere-frog-leg-festival-2027");
ok(rsiDoc("fellsmere-frog-leg-festival-2027") === "Fellsmere Frog Leg Festival 2027 | Free Jan 21–24 | Wayfind", "Fellsmere title leads with the searched words and Free Jan 21–24");
ok(/^Fellsmere Frog Leg Festival is free with free parking, Jan\. 21–24\./.test(fell.visitAnswer.description) && /\$18/.test(fell.visitAnswer.description) && /\$20/.test(fell.visitAnswer.description) && /8 p\.m\./.test(fell.visitAnswer.description), "Fellsmere snippet: dates, free entry and parking, $18 dinners, $20 combo, 8 p.m. close");
ok(fell.address === "22 South Orange St, Fellsmere, FL 32948" && fell.price_kind === "free" && fell.is_free === true && fell.price_label === "Free", "Fellsmere address and free admission facts");
ok(/Frog leg dinner \$18/.test(fell.price_note) && /gator tail dinner \$18/.test(fell.price_note) && /combo \$20/.test(fell.price_note) && /cash only/.test(fell.price_note) && /21 S Cypress/.test(fell.price_note) && /\$25 Thursday and Sunday/.test(fell.price_note) && /\$30 Friday and Saturday/.test(fell.price_note), "Fellsmere price note carries the published menu, cash drive-through and armband prices");
ok(!/shuttle|Mesa Park|booths/i.test(JSON.stringify(fell.visitAnswer)), "Fellsmere never repeats the unverified shuttle, lot or booth count");
const plant = rsi("plantation-baptist-christmas-lights-acres-2026");
ok(plant.visitAnswer.title.startsWith("Christmas Lights in the Acres 2026") && rsiDoc("plantation-baptist-christmas-lights-acres-2026") === plant.visitAnswer.title, "Plantation title leads with the searched words, no brand needed at 57 characters");
ok(/Dec\. 16–23 and 26–27/.test(plant.visitAnswer.description) && /11700 NW 28th Ct/.test(plant.visitAnswer.description) && /6–10 p\.m\./.test(plant.visitAnswer.description), "Plantation snippet answers the schedule and the address");
ok(plant.address === "11700 NW 28th Court, Plantation, FL 33323" && plant.venue === "Plantation Baptist Church", "Plantation address and venue");
ok(/new church parking lot/.test(plant.visitAnswer.reason) && /Facebook/.test(plant.visitAnswer.reason) && /Christmas Eve or Christmas Day/.test(plant.visitAnswer.reason), "Plantation reason: parking, Facebook updates, Dec 24 and 25");
ok(!/\bfree\b|no tickets|\$10|final season|tickets? required|drive.?through|walk.?through/i.test(JSON.stringify(plant.visitAnswer)) && plant.price_kind === undefined && plant.is_free === undefined, "Plantation makes no admission, ticket, price or final season claim the church does not publish");
const oven = rsi("holiday-light-display-dorothy-b-oven-park-2026");
ok(oven.visitAnswer.title === "Oven Park Holiday Lights Tallahassee 2026 | Free to Jan 1" && rsiDoc("holiday-light-display-dorothy-b-oven-park-2026") === oven.visitAnswer.title, "Oven Park title: searched words, Free to Jan 1");
ok(/Nov\. 26 to Jan\. 1/.test(oven.visitAnswer.description) && /6–10 p\.m\./.test(oven.visitAnswer.description) && /5:30–11 p\.m\./.test(oven.visitAnswer.description) && /3205 Thomasville Rd/.test(oven.visitAnswer.description) && /weather permitting/.test(oven.visitAnswer.description), "Oven Park snippet: dates, weekday and weekend hours, address, weather");
ok(oven.address === "3205 Thomasville Road, Tallahassee, FL 32308" && oven.is_free === true && oven.price_kind === "free" && eventIsFree(oven), "Oven Park address and free admission");
ok(/Thursday, December 17/.test(oven.visitAnswer.reason) && /5:30 to 8 p\.m\./.test(oven.visitAnswer.reason) && /Thomasville Road Baptist Church/.test(oven.visitAnswer.reason), "Oven Park Elf Night move and free church parking");
ok(!Object.hasOwn(EVENT_VISIT_ANSWERS, "tallahassee-oven-park-lights-2026"), "the answer sits on the live Dorothy slug, not on the slug that 308s to it");
ok(!/drive.?through|walk.?through/i.test(JSON.stringify(oven.visitAnswer)), "Oven Park never says drive-through or walk-through, which the city page does not");
const wecRow = rsi("wec-winter-wonderland-2026");
ok(rsiDoc("wec-winter-wonderland-2026") === "Ocala WEC Christmas Lights 2026 | Tickets from $14 | Wayfind", "WEC title keeps the searched words and updates to Dec 26-27 Tickets from $14");
ok(/Dec\. 26–27/.test(wecRow.visitAnswer.description) && /closed Dec\. 25/.test(wecRow.visitAnswer.description) && /3–9 p\.m\./.test(wecRow.visitAnswer.description) && /\$14 advance \/ \$16 day-of/.test(wecRow.visitAnswer.description) && !/\$8\b/.test(wecRow.visitAnswer.description), "WEC snippet: Dec 26-27 bonus dates, closed Dec 25, hours, $14/$16 pricing, no $8 floor");
ok(/\$14 in advance/.test(wecRow.visitAnswer.reason) && /\$16 day-of/.test(wecRow.visitAnswer.reason) && /ages 4 and under are free/.test(wecRow.visitAnswer.reason) && /Santa visits ended Dec\. 23/.test(wecRow.visitAnswer.reason) && /Dec\. 28 to 30 virtual reality/.test(wecRow.visitAnswer.reason) && !wecRow.price_kind && wecRow.is_free !== true && !eventIsFree(wecRow), "WEC prices and schedule match the Dec 26-27 bonus weekend and never mark it free");
ok(!/VIP|\$28|1750 NW|Breakfast with Santa|final sale|Wed(?:nesday)? to Sun|\$8\b|\$11\b/i.test(JSON.stringify(wecRow.visitAnswer)), "WEC copy leaves out expired $8/$11 rates, Breakfast with Santa and unverified facts");
const clew = rsi("clewiston-sugar-festival-2027");
ok(rsiDoc("clewiston-sugar-festival-2027") === "Clewiston Sugar Festival 2027: Free Mar 12–13, Diamond Rio", "Clewiston title: searched words, Free, dates, headliner");
ok(/Mar\. 12–13/.test(clew.visitAnswer.description) && /Diamond Rio and Ashley Cooke/.test(clew.visitAnswer.description) && /No tickets are required/.test(clew.visitAnswer.description) && /162 Royal Palm Ave/.test(clew.visitAnswer.description), "Clewiston snippet: dates, headliners, no tickets, address");
ok(clew.address === "162 Royal Palm Avenue, Clewiston, FL 33440" && clew.venue === "Civic Park" && clew.price_kind === "free" && clew.is_free === true && clew.price_min === 0, "Clewiston address, venue and free admission");
ok(/5:30 to 9:30 p\.m\./.test(clew.visitAnswer.reason) && /10 a\.m\. to 5:30 p\.m\./.test(clew.visitAnswer.reason) && /Sugar Express/.test(clew.visitAnswer.reason) && /waiver/.test(clew.visitAnswer.reason), "Clewiston Kids Carnival hours, waiver and Sugar Express");
ok(!/parking/i.test(JSON.stringify(clew.visitAnswer)) && !/parking/i.test(clew.price_note) && !/8 a\.m\.|sundown/i.test(JSON.stringify(clew.visitAnswer)), "Clewiston claims no parking or 2026 carried over FAQ hours");
// SEO engine 2026-12-26: Florida State Fair 2027. Hours, admission and parking from
// floridastatefairgrounds.com/visit/fair/ (read 2026-12-26). Kids under 6, an advance price and
// the 2027 ride lineup are not published, so none of them may appear.
const fair = rsi("florida-state-fair-tampa-2027");
ok(rsiDoc("florida-state-fair-tampa-2027") === "Florida State Fair 2027: Feb 4–15, Hours & Tickets | Wayfind", "State Fair title leads with the searched words, dates, hours and tickets (got " + rsiDoc("florida-state-fair-tampa-2027") + ")");
ok(/Feb\. 4–15/.test(fair.visitAnswer.description) && /\$12 Mon to Thu, \$16 Fri to Sun and Presidents’ Day/.test(fair.visitAnswer.description) && /9 p\.m\./.test(fair.visitAnswer.description) && /Parking \$10 online/.test(fair.visitAnswer.description), "State Fair snippet: dates, close time, weekday and weekend adult prices, parking");
ok(/11 a\.m\. Monday to Thursday/.test(fair.visitAnswer.hook) && /10 a\.m\. Friday to Sunday and on Presidents’ Day, February 15/.test(fair.visitAnswer.hook), "State Fair hook keeps the two gate schedules distinct");
ok(fair.address === "4800 U.S. Highway 301 North, Tampa, FL 33610" && fair.price_kind === "paid" && fair.is_free === false && fair.price_min === 7 && fair.price_max === 16 && !eventIsFree(fair), "State Fair address and paid admission, never free");
ok(/\$35/.test(fair.price_note) && /\$45/.test(fair.price_note) && /\$10 online, \$15 at the gate/.test(fair.price_note), "State Fair price note carries armbands and parking");
ok(fair.visitAnswer.faq.length === 3 && fair.visitAnswer.faq.every((f) => f.source_url === "https://floridastatefairgrounds.com/visit/fair/"), "State Fair FAQ answers cite the organizer page");
ok(!/under 6|advance price|wade shows|concert|weekend|weekday/i.test(JSON.stringify(fair.visitAnswer)), "State Fair claims nothing the organizer does not publish for 2027, and never calls Friday a weekend day");
// Untouched controls: the experiment is only readable if these stay byte for byte as they were at cfd938905.
const digest = (slug) => createHash("sha256").update(JSON.stringify(EVENT_VISIT_ANSWERS[slug])).digest("hex");
ok(digest("suwannee-lights-2026") === "49c42b2c9f70ef70ce8f7d995c45efc9454c533c9f2d099bd2a3526f10b67125", "control suwannee-lights-2026 is unchanged");
ok(digest("nye-on-the-pier-st-petersburg-2026") === "34d64e90dbeda826644d6df7e5c5864bd0e51138a8e19f1cc401b019bb0228a2", "control nye-on-the-pier-st-petersburg-2026 is unchanged");
ok(digest("seminole-tribal-fair-and-pow-wow-2027") === "55955fe1a0c92d36d57bb0ee12277dc3bec41a7b2aea1c450481086f50b80127", "control seminole-tribal-fair-and-pow-wow-2027 is unchanged");
for (const control of ["zoolights-jacksonville-zoo-2026", "jacksonville-zoolights-2026", "king-fisher-christmas-light-canal-cruise-2026", "sanford-porchfest-2027"]) {
  ok(!Object.hasOwn(EVENT_VISIT_ANSWERS, control) && !Object.hasOwn(EVENT_SEARCH_LEADS, control), "control " + control + " has no visitor answer or search lead");
}
const oldTrain = { slug: "seminolegulf-northpolenoir-fortmyers-2026", city: "Fort Myers", start_date: "2026-11-18", end_date: "2026-12-23",
  event_status: "scheduled", price_note: "$129 Wed", minimum_age: 18, audience: "adults-only" };
const train = withVerifiedEventFacts(oldTrain);
ok(train.minimum_age === 8 && !train.audience && train.price_note.includes("$140 Saturday") && !train.price_note.includes("$129"), "train age and fare");
ok(withVerifiedEventFacts({ ...oldTrain, price_note: "New fare" }).price_note === "New fare", "updated railway prices take precedence");

const page = readFileSync(new URL("../app/florida-events/[slug]/page.js", import.meta.url), "utf8");
ok(/eventOneDaySentence\(e\) \|\|/.test(page) && /description: fitSnippet\(desc\)/.test(page) && !/desc\.slice\(0, 155\)/.test(page), "the event page opens one day snippets with the answer and cuts at a word (static)");
ok(/const title = eventSeoTitle\(e\);/.test(page) && !/Dates, Tickets & What to Know/.test(page), "the event page uses the shared title (static)");
ok(/eventIsFree\(e\) \? " Free entry\." : ""/.test(page), "the description says Free entry only when the row is free (static)");

if (fail.length) { console.error("test-event-seo-title: FAIL"); for (const f of fail) console.error("  - " + f); process.exit(1); }
console.log(`test-event-seo-title: OK - ${pass} assertions (date first, Free only when free, sold out honest, no invented facts)`);
