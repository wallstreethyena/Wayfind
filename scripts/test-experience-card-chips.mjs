import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement as h } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { christmasEventCard } from "../lib/christmasCards.js";
import { mergeChristmasResearch } from "../lib/christmasResearch.js";
import { eventDiscoveryChips, experienceDiscoveryHref, experienceDiscoveryNear } from "../lib/experienceDiscoveryHref.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const load = (name) => loadComponent(path.join(root, "app/components", name), root);
const [christmas, rail, iconic, shell] = await Promise.all([
  load("ChristmasIntentRails.js"), load("RailCard.js"), load("IconicPlaceCard.js"), load("EventDetailShell.js"),
]);
const doc = (element) => new JSDOM(renderToStaticMarkup(element), { url: "https://www.gowayfind.com/" }).window.document;

const today = "2026-11-30";
const event = mergeChristmasResearch([]).find((row) => row.event_id === "largo-central-park-holiday-lights-2026");
assert.ok(event, "the reported Largo card exists in Wayfind's catalog");
const card = christmasEventCard(event, { today, pageSlugs: new Set([event.slug]) });
const christmasElement = (row) => h(christmas.ChristmasRailCard, {
  card: row, today, index: 0, eyebrow: "Lights", handlers: { current: {} },
});
const links = [...doc(christmasElement(card)).querySelectorAll(".wf-place-card-highlights > a")];
assert.equal(links.length, 3);
assert.match(links[0].textContent, /See schedule · 5pm to 10pm/);
assert.equal(links[0].getAttribute("href"), `${card.detailHref}#event-schedule`);
assert.equal(new URL(links[1].href).searchParams.get("facet"), "free");
assert.equal(new URL(links[2].href).searchParams.get("facet"), "family");
assert.equal(new URL(links[2].href).searchParams.get("near"), "Clearwater, FL");

const fallbackSchedule = doc(christmasElement({ ...card, detailHref: null }));
const scheduleLink = fallbackSchedule.querySelector(".wf-place-card-highlights > a");
assert.match(scheduleLink.getAttribute("href"), /^https:\/\/www\.playlargo\.com\//);
assert.equal(scheduleLink.target, "_blank");
const limitations = eventDiscoveryChips([
  { key: "price", label: "Free" }, { key: "age", label: "Family" },
], { ...card, admission_offer: "free_tier_conditions", minimum_age: 18 });
assert.ok(limitations.every((chip) => !chip.href), "price terms and age restrictions defeat conflicting presentation labels");

const place = { id: "fixture-thai", name: "Thai Room", types: ["thai_restaurant", "restaurant"], locality: "Tampa" };
const cuisine = doc(h(iconic.default, { place })).querySelector(".wf-place-card-highlights > a");
assert.equal(new URL(cuisine.href).searchParams.get("facet"), "cuisine:thai");
assert.equal(new URL(cuisine.href).searchParams.get("near"), "Tampa, FL");
assert.equal(experienceDiscoveryNear({ city: "Nowhere Covered" }), "");
const municipalPark = {
  id: "fixture-park", name: "Bayfront Park", locality: "Sarasota",
  primaryType: "city_park", types: ["water_park", "amusement_park", "playground"],
};
const parkFacets = [...doc(h(iconic.default, { place: municipalPark })).querySelectorAll("a[data-experience-chip]")]
  .map((link) => new URL(link.href).searchParams.get("facet"));
assert.ok(parkFacets.includes("nature") && parkFacets.includes("outdoor"));
assert.ok(!parkFacets.includes("entertainment"));


const schedule = h("p", null, "Nightly from 5pm to 10pm");
const similarHref = experienceDiscoveryHref({ title: event.event_name, similar: `event:${event.event_id}` });
const detail = doc(h(shell.default, { title: event.event_name, facts: [{ label: "When", value: "Nov 26 to Jan 3" }], scheduleNote: schedule, similarHref }));
assert.equal(detail.querySelectorAll("#event-schedule").length, 1);
assert.equal(detail.querySelector("#event-schedule").textContent, "Nightly from 5pm to 10pm");
assert.equal(new URL(detail.querySelector(".wf-event-similar").href).searchParams.get("similar"), `event:${event.event_id}`);

const browser = new JSDOM("<div id='app'></div>", { url: "https://www.gowayfind.com/", pretendToBeVisual: true });
globalThis.window = browser.window;
globalThis.document = browser.window.document;
const app = createRoot(document.getElementById("app"));
let cardOpened = 0;
let venueOpened = 0;
try {
  flushSync(() => app.render(h(rail.default, {
    title: "Card action fixture",
    onOpen: () => { cardOpened++; },
    chips: [
      { key: "schedule", label: "See schedule", href: "/florida-events/largo#event-schedule" },
      { key: "venue", label: "Venue", onClick: () => { venueOpened++; } },
      { key: "unknown", label: "A disclosure", href: "javascript:void(0)" },
    ],
  })));
  const article = document.querySelector("article");
  const link = article.querySelector("a[data-experience-chip]");
  const venue = article.querySelector(".wf-place-card-highlights > button");
  const disclosure = article.querySelector(".wf-place-card-highlights > span");
  assert.equal(disclosure.textContent.trim(), "A disclosure");
  const key = () => new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
  assert.equal(link.dispatchEvent(key()), true, "native Enter on a chip retains its default action");
  assert.equal(venue.dispatchEvent(key()), true, "native Enter on Venue retains its default action");
  assert.equal(cardOpened, 0, "focusing children never opens the card itself");
  link.addEventListener("click", (e) => e.preventDefault());
  link.click();
  venue.click();
  assert.equal(venueOpened, 1, "Venue keeps its original action");
  assert.equal(cardOpened, 0, "link and button clicks never bubble into opening the card");
  article.dispatchEvent(key());
  assert.equal(cardOpened, 1, "keyboard access to the card itself still works");
} finally {
  flushSync(() => app.unmount());
  browser.window.close();
  delete globalThis.window;
  delete globalThis.document;
}

console.log("test-experience-card-chips: OK (Largo chips, exact facets, native activation, cuisine and event details)");
