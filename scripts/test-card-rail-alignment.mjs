#!/usr/bin/env node
/**
 * test-card-rail-alignment — one card layout for every card rail (owner
 * 2026-12-24: "make sure the buttons are aligned always" and "it all needs to
 * fit in one horizontal rail").
 *
 * Locks, by CALLING the code and rendering real components:
 *   1. lib/ticketCardSlots.js: a rail reserves the union of its rows' footer
 *      slots (button, price line, partner line, Save / Remind me / Ask row);
 *   2. TicketCard with shared `slots`: every card's footer holds the SAME slots
 *      in the SAME order, whatever is missing on that card (an empty slot of the
 *      same height stands in), and with no slots nothing extra is drawn;
 *   3. the card CSS gives every slot a fixed height, clamps titles to two
 *      lines, and lays Save / Remind me / Ask someone out as ONE row (column
 *      flow, never wrapping), compact under 340px of card width;
 *   4. every app component that draws <TicketCard> passes `slots`, and every
 *      <ChristmasBrowseCard> use passes `slots` (or uses the group);
 *   5. "More near here tonight" cards: one footer of two fixed slots (button,
 *      then score or partner line) on every card, in one swipe rail;
 *   6. "Coming up near <city>" draws its events through the shared rail, never
 *      a raw date, never a name the page passed as already shown.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";

const REPO = fileURLToPath(new URL("..", import.meta.url));
let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

globalThis.fetch = async () => { throw new Error("network disabled in test"); };

const { ticketCardParts, ticketCardSlots } = await import("../lib/ticketCardSlots.js");
const { loadComponent } = await import(REPO + "scripts/lib/jsxLoad.mjs");

// 1. Slots.
const ticketed = {
  id: "t1", name: "A Very Long Event Name That Runs Well Past Two Lines On A Narrow Phone Card", chip: "Theme park",
  when: "Now through Jan 4, 2027", city: "Tampa · 15 mi away", price: { kind: "note", text: "Price not announced" },
  photos: [{ src: "https://images.example.org/a.jpg", alt: "a" }],
  cta: { kind: "affiliate", href: "/api/fever/go?e=1", label: "Get Park Tickets", via: "Admission tickets at Tiqets" },
  options: [], eventHref: "/florida-events/a", remind: null,
};
const tour = {
  id: "t2", name: "Short", chip: "Tour", when: "1 hr 30 min tour", city: "Tampa",
  price: { kind: "from", text: "$155" }, photos: [], placeholder: { label: "Tour" },
  cta: { kind: "affiliate", href: "/api/viator/go?p=1", label: "Book Tour ↗", via: "Tour tickets at Viator" },
  options: [], eventHref: null,
};
const noTicket = { id: "t3", name: "No ticket", chip: "Market", when: "Dec 27", city: "Tampa", price: null, photos: [], cta: null, options: [], eventHref: "/florida-events/c" };
const place = { id: "t4", name: "A place", chip: "Restaurant", city: "Tampa", price: null, photos: [], cta: null, options: [], eventHref: null, isPlace: true };
const withOptions = { ...ticketed, id: "t5", options: [{ provider: "tm", href: "/api/ticketmaster/go?e=2", label: "Ticketmaster" }] };

ok(JSON.stringify(ticketCardParts(place)) === JSON.stringify({ buy: false, price: false, via: false, actions: false }), "a bare place fills no footer slot");
ok(JSON.stringify(ticketCardParts(noTicket)) === JSON.stringify({ buy: true, price: true, via: false, actions: true }), "an event with only its page fills button, price and actions, no partner line");
const rowsAll = [ticketed, tour, noTicket, place, withOptions];
const slots = ticketCardSlots(rowsAll);
ok(slots.buy && slots.price && slots.via && slots.actions, "the rail reserves the union of its rows' slots");
ok(JSON.stringify(ticketCardSlots([])) === JSON.stringify({ buy: false, price: false, via: false, actions: false }), "an empty rail reserves nothing");

// 2. Rendered footers.
const { TicketCard, XM_CARD_CSS } = await loadComponent(REPO + "app/components/ChristmasTicketCard.js", REPO);
const draw = (row, s) => renderToStaticMarkup(createElement(TicketCard, { row, chrome: { eventPage: "Event page" }, headingLevel: 3, idPrefix: "x-", surface: "event_nearby_picks", slots: s }));
const KIND = [["xm-buybox", "buy"], ["xm-buy", "buy"], ["xm-slot-buy", "buy"], ["xm-price", "price"], ["xm-slot-price", "price"], ["xm-viaslot", "via"], ["xm-slot-via", "via"], ["xm-actions", "actions"], ["xm-slot-actions", "actions"]];
const footer = (html) => {
  const doc = new JSDOM("<!doctype html><body>" + html + "</body>").window.document;
  const bottom = doc.querySelector(".xm-bottom");
  if (!bottom) return [];
  return [...bottom.children].map((el) => (KIND.find(([cls]) => el.classList.contains(cls)) || [null, "other:" + el.className])[1]);
};
const footers = rowsAll.map((r) => footer(draw(r, slots)));
const want = JSON.stringify(["buy", "price", "via", "actions"]);
footers.forEach((f, i) => ok(JSON.stringify(f) === want, `card ${rowsAll[i].id} footer is button, price, partner line, actions (got ${JSON.stringify(f)})`));
const bare = footer(draw(place, null));
ok(bare.length === 0, "with no rail slots a bare place draws no footer at all (no empty boxes outside a rail)");
const placeInRail = draw(place, slots);
ok((placeInRail.match(/aria-hidden="true" class="xm-slot|class="xm-slot[^"]*" aria-hidden="true"/g) || []).length === 4, "a place in a ticket rail keeps four empty, hidden slots");
const ticketHtml = draw(ticketed, slots);
ok(/class="xm-viaslot"><p class="xm-via">/.test(ticketHtml), "the partner line sits in its fixed slot");
ok(/<span>Ask<span class="xm-ask-more"> someone<\/span><\/span>/.test(ticketHtml), "Ask someone can shorten to Ask on a narrow card");
ok(/@container \(max-width:340px\)\{[^@]*\.xm-actions \.xm-ask-more\{display:none\}/.test(String((await loadComponent(REPO + "app/components/ChristmasTicketCard.js", REPO)).XM_CARD_CSS)), "on a narrow card Ask someone reads Ask with two or three buttons, never cut off");

// 3. CSS.
const css = String(XM_CARD_CSS);
ok(/\.xm-card :is\(h2,h3\)\{[^}]*-webkit-line-clamp:2/.test(css), "titles are clamped to two lines");
ok(/\.xm-bottom>\.xm-buy,\.xm-bottom>\.xm-buybox,\.xm-slot-buy\{[^}]*flex:0 0 56px;height:56px/.test(css), "the button slot is a fixed 56px, with or without 'Also on'");
ok(/\.xm-bottom>\.xm-price,\.xm-slot-price\{[^}]*flex:0 0 22px;height:22px/.test(css), "the price slot is a fixed 22px, one line");
ok(/\.xm-viaslot,\.xm-slot-via\{[^}]*flex:0 0 36px;height:36px/.test(css), "the partner slot is a fixed two lines");
ok(/\.xm-bottom>\.xm-actions,\.xm-slot-actions\{[^}]*flex:0 0 44px;height:44px/.test(css), "the action row is a fixed 44px");
ok(/\.xm-actions\{[^}]*grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:minmax\(0,1fr\)/.test(css), "Save, Remind me and Ask someone are ONE row, never wrapping");
ok(/\.xm-actions>button\{[^}]*min-height:44px/.test(css), "action buttons keep a 44px tap target");
ok(/@container \(max-width:340px\)\{\.xm-actions:has\(>:nth-child\(3\)\)>button\{[^}]*flex-direction:column/.test(css), "three actions turn compact (icon over label) on a narrow card");
ok(/\.xm-bottom\{container-type:inline-size\}/.test(css), "the footer is the size container for that rule");
ok(/\.xm-bottom\{[^}]*margin-top:auto/.test(css), "the footer is pinned to the bottom of the card");
ok(/\.xm-credit\{text-align:right\}/.test(css), "photo credits sit bottom right");

// 4. Every rail passes slots.
const walk = (dir, out = []) => {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) { if (name !== "node_modules" && name !== "preview") walk(p, out); }
    else if (/\.(js|jsx|tsx)$/.test(name)) out.push(p);
  }
  return out;
};
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
let ticketUses = 0;
let browseUses = 0;
for (const file of walk(path.join(REPO, "app"))) {
  const src = strip(readFileSync(file, "utf8"));
  for (const m of src.matchAll(/<TicketCard\b[\s\S]*?\/>/g)) {
    ticketUses++;
    ok(/\bslots=\{/.test(m[0]), `${path.relative(REPO, file)} draws <TicketCard> without slots: ${m[0].slice(0, 90)}`);
  }
  for (const m of src.matchAll(/<ChristmasBrowseCard\b[\s\S]*?\/>/g)) {
    browseUses++;
    ok(/\bslots=\{/.test(m[0]), `${path.relative(REPO, file)} draws <ChristmasBrowseCard> without slots`);
  }
}
ok(ticketUses >= 4 && browseUses >= 2, `the scan found the rails (TicketCard ${ticketUses}, ChristmasBrowseCard ${browseUses})`);

// 5. Tonight cards.
const { default: EventTonightNearby } = await loadComponent(REPO + "app/components/EventTonightNearby.js", REPO);
const tonight = {
  heading: "More near here tonight", more: null,
  picks: [
    { kind: "event", id: "e1", name: "Near Concert With A Very Long Name That Wraps", href: "/florida-events/near", chip: "Concert", when: "7:30pm to 9:30pm", line: "Concert", area: "Tampa · 2 mi away", photo: { src: "https://images.example.org/x.jpg", alt: "x", credit: "Jane" }, ticket: { href: "/api/ticketmaster/go?e=1", label: "Tickets" } },
    { kind: "place", id: "p1", name: "Local Grill", href: "/p/ChIJplaceAAAAAAA1", chip: "Restaurant", line: "Restaurant", area: "Brandon · 4 mi away", score: "Wayfind 9.2/10", photo: { src: "/api/photo?ref=places/abcdefghijk/photos/x&g=2&w=1200", alt: "Local Grill" }, ticket: null },
    { kind: "event", id: "e2", name: "Market", href: "/florida-events/m", chip: "Market", when: "", line: "Market", area: "Tampa", photo: { src: "https://images.example.org/y.jpg", alt: "y" }, ticket: null },
  ],
};
const tHtml = renderToStaticMarkup(createElement(EventTonightNearby, { row: tonight, slug: "x" }));
const tDoc = new JSDOM("<!doctype html><body>" + tHtml + "</body>").window.document;
const tFooters = [...tDoc.querySelectorAll(".wf-tn-card")].map((card) => [...(card.querySelector(".wf-tn-bottom")?.children || [])]
  .map((el) => el.classList.contains("wf-tn-ticket") || el.classList.contains("wf-tn-go") ? "button" : el.classList.contains("wf-tn-meta") ? "meta" : "other"));
ok(tFooters.length === 3 && tFooters.every((f) => JSON.stringify(f) === JSON.stringify(["button", "meta"])), "every tonight card's footer is button then one line: " + JSON.stringify(tFooters));
ok(/\.wf-tn-ticket,\.wf-tn-go\{[^}]*flex:0 0 56px;height:56px/.test(tHtml) && /\.wf-tn-meta\{[^}]*flex:0 0 22px;height:22px/.test(tHtml) && /\.wf-tn-bottom\{margin-top:auto/.test(tHtml), "tonight footer slots are fixed height and pinned to the bottom");
ok(/\.wf-tn-list\{[^}]*grid-auto-flow:column/.test(tHtml) && /\.wf-tn-card h3\{[^}]*-webkit-line-clamp:2/.test(tHtml), "tonight cards are one swipe rail with two-line titles");
ok(!/A short drive away/.test(tHtml), "no card repeats 'A short drive away'");

// 6. Coming up near <city>.
const { eventRelatedPicks, friendlyWhen } = await import("../lib/eventRelatedPicks.js");
const today = "2026-12-24";
const ev = { event_id: "self", slug: "self", city: "Dover", lat: 27.99, lng: -82.22 };
const rrow = (o) => ({ event_status: "scheduled", city: "Dover", lat: 27.99, lng: -82.23, category: "holiday", hero_image: "https://images.example.org/" + o.slug + ".jpg", ...o });
const rel = eventRelatedPicks({
  event: ev, today, exclude: ["Already Booked Show"],
  rows: [
    rrow({ slug: "long-run", event_id: "long-run", event_name: "Long Run Lights", start_date: "2026-11-13", end_date: "2027-01-04" }),
    rrow({ slug: "booked", event_id: "booked", event_name: "Already Booked Show", start_date: "2026-12-27" }),
    rrow({ slug: "later", event_id: "later", event_name: "Later Parade", start_date: "2026-12-27" }),
  ],
});
ok(rel && rel.cards.length === 2 && !rel.cards.some((c) => c.name === "Already Booked Show"), "a name the page already shows is left out");
ok(rel.cards[0].when === "Now through Jan 4, 2027" && rel.cards.every((c) => !/\d{4}-\d{2}-\d{2}/.test(c.when)), "dates read like people say them, never a raw date");
ok(/\d{4}-\d{2}-\d{2}/.test("Tampa · 2026-11-13"), "control: the raw date probe finds the old list's raw date");
ok(friendlyWhen({ start_date: "2026-12-20", end_date: "2026-12-24" }, today) === "Last day today", "a run ending today says so");
const { default: EventRelatedPicks } = await loadComponent(REPO + "app/components/EventRelatedPicks.js", REPO);
const rHtml = renderToStaticMarkup(createElement(EventRelatedPicks, { picks: rel, city: "Dover" }));
ok(/Coming up near Dover/.test(rHtml) && /class="wf-card-rail"/.test(rHtml) && (rHtml.match(/class="xm-card"/g) || []).length === 2, "events draw as cards in the shared rail");
const rFooters = [...new JSDOM("<!doctype html><body>" + rHtml + "</body>").window.document.querySelectorAll(".xm-card")].map((c) => footer(c.outerHTML));
ok(rFooters.length === 2 && new Set(rFooters.map((f) => JSON.stringify(f))).size === 1, "every card in the rail has the same footer: " + JSON.stringify(rFooters));

if (fail.length) {
  console.error("test-card-rail-alignment: FAIL");
  for (const f of fail) console.error("  - " + f);
  process.exit(1);
}
console.log(`test-card-rail-alignment: OK (${pass} checks; ${ticketUses} TicketCard and ${browseUses} ChristmasBrowseCard uses scanned, all pass slots)`);
