#!/usr/bin/env node
// Christmas leaves the whole site on one date (owner 2027-01-01: "remove the
// christmas themed things globally on wayfind christmas is over"). On New
// Year's Day the sitewide backdrop was off, but the home page still showed a
// red "Christmas events worth the ticket" section, the hub still had lights,
// snow and elves, and the footer and guides still sent people to it, because
// each of those had its own end date or none.
//
// One clock: CHRISTMAS_BG_ENDS_AT in lib/christmasBackdrop.js. Every surface is
// rendered or called on both sides of it. Listings and ticket buttons must stay.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { christmasBackdropActive, christmasSeasonOver, CHRISTMAS_BG_ENDS_AT } from "../lib/christmasBackdrop.js";
import { AFTER_CHRISTMAS_THEME, HOLIDAY_THEMES, holidayThemeCss } from "../lib/holidayThemes.js";
import { snowmanSeasonActive } from "../lib/snowmanSeason.js";
import { christmasHubStripCard } from "../lib/christmasHubCard.js";
import { activeSeasonalHubs } from "../lib/seasonalSearch.js";
import { quickNavItems } from "../lib/siteQuickNav.js";
import { holidayLayoutOverrides } from "../lib/holidayPageStandard.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (rel) => readFileSync(path.join(root, rel), "utf8");
const load = (rel) => loadComponent(path.join(root, rel), root);
let checks = 0, failures = 0;
const ok = (cond, msg) => { checks += 1; if (!cond) { failures += 1; console.error("FAIL: " + msg); } };
const IN = "2026-12-20", OUT = CHRISTMAS_BG_ENDS_AT.slice(0, 10), NEW_YEAR = "2027-01-01";

// The clock.
ok(!christmasSeasonOver("2026-12-25") && christmasSeasonOver(OUT) && christmasSeasonOver(NEW_YEAR) && !christmasSeasonOver(""), "over from the day after Christmas, never on a missing date");
ok(christmasBackdropActive(new Date("2026-12-25T23:59:59-05:00")) && !christmasBackdropActive(new Date(CHRISTMAS_BG_ENDS_AT)), "the calendar day and the instant agree");
ok(!snowmanSeasonActive(new Date("2027-01-01T00:00:00-05:00")), "no snowman from New Year's Day");

// Doors into the Christmas hub: on in season (controls), gone after.
const footer = (d) => activeSeasonalHubs(undefined, d).some((h) => h.slug === "christmas-in-florida");
ok(footer(IN) && !footer(OUT), "footer and guide links drop the Christmas hub");
ok(christmasHubStripCard(IN) && !christmasHubStripCard(OUT) && !christmasHubStripCard(NEW_YEAR), "the home page Christmas card leaves");
ok(quickNavItems(IN).some((i) => i.key === "christmas") && !quickNavItems(OUT).some((i) => i.key === "christmas"), "the top row drops Christmas");
const { default: SeasonLinks } = await load("app/components/ChristmasSeasonLinks.js");
const links = (today) => renderToStaticMarkup(createElement(SeasonLinks, { today, place: "Sarasota" }));
ok(links(IN).includes("data-christmas-season-links") && links(OUT) === "", "guide pages drop the Christmas box");

// The home page section: same events and buttons, no red and no Christmas wording.
const { default: Tips } = await load("app/preview/insider-tips/InsiderTipsClient.js");
const row = { id: "r1", name: "Garden Nights", city: "Orlando", when: "Now through Jan 3", photo: null, price: { kind: "exact", text: "$33", amount: 33 }, cta: { kind: "organizer", label: "Official Tickets", href: "https://example.org/tickets", via: "Official organizer tickets" } };
const home = (festive) => {
  const html = renderToStaticMarkup(createElement(Tips, { initial: { cards: [], area: "Florida" }, festive, sell: { window: null, weekend: [], christmas: [row], nye: [], chrome: { eventPage: "Full event page" } } }));
  const at = html.indexOf("data-sell-christmas");
  return at < 0 ? "" : html.slice(html.lastIndexOf("<section", at), html.indexOf("</section>", at));
};
ok(/class="it-xmas"/.test(home(true)) && /Christmas events worth the ticket/.test(home(true)), "control: in season the section is the Christmas one");
ok(/class="it-stillon"/.test(home(false)) && !/>[^<]*Christmas[^<]*</.test(home(false)), "after Christmas the section has no red class and no Christmas wording");
ok(/https:\/\/example\.org\/tickets/.test(home(false)) && /Garden Nights/.test(home(false)), "the event and its ticket button stay");

// The hub and its topic pages.
const { default: Hub } = await load("app/components/ChristmasTickets.js");
const hub = (festive) => renderToStaticMarkup(createElement(Hub, { festive, model: { rows: [], chrome: { title: "Christmas in Florida 2026", lede: "x", ask: "Ask Wayfind" } }, browse: createElement("i", { id: "list" }) }));
const body = (html) => html.replace(/<style[\s\S]*?<\/style>/g, "");
const DECOR = /xm-doodles|xm-sparkles|xm-snow|xm-bulb|xm-lights/;
ok(DECOR.test(body(hub(true))) && !/data-holiday-theme/.test(body(hub(true))), "control: in season the hub is decorated");
ok(!DECOR.test(body(hub(false))) && body(hub(false)).includes(`data-holiday-theme="${AFTER_CHRISTMAS_THEME}"`) && body(hub(false)).includes('id="list"'), "after Christmas: no lights, snow or doodles, and the listings stay");
const css = holidayThemeCss(AFTER_CHRISTMAS_THEME);
ok(hub(false).includes(`.xm-page[data-holiday-theme="${AFTER_CHRISTMAS_THEME}"] .xm-card{`), "the dark card paint ships with the page");
const t = HOLIDAY_THEMES[AFTER_CHRISTMAS_THEME];
const isRed = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return r >= 50 && g < r * 0.45 && b < r * 0.6; };
ok(isRed("#5A0712") && !(css.match(/#[0-9a-f]{6}/gi) || []).some(isRed), "no red in the after Christmas paint (control: the old card red is caught)");
ok(!t.doodles && !t.garland && holidayLayoutOverrides(css).length === 0, "paint only: no art, no layout change");
ok(/data-holiday-theme=\{christmasBackdropActive\(\) \? undefined : AFTER_CHRISTMAS_THEME\}/.test(read("app/components/ChristmasFilter.js")), "the filter sheet follows the same clock");

console.log(`test-christmas-is-over: ${failures ? "FAIL" : "OK"} - ${checks - failures} of ${checks} checks`);
process.exit(failures ? 1 : 0);
