#!/usr/bin/env node
// scripts/test-event-ticket-first-screen.mjs — on both event routes the ONE
// ticket button sits before the fact rows and story (SEO and
// conversion audit, 2026-11-27). It used to be the first thing in the actions
// block, after the notes, hook, summary and "why it's worth going": on a phone,
// three or four paragraphs below the date.
//
//   1. EventDetailShell's real server render puts quickAction before the facts
//      and before the story and the actions block (DOM order, not a grep).
//   2. Both pages hand the ticket control to quickAction, not to actions, so it
//      is moved and never duplicated (one button, one decision line).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { TAMPA_RNB_TOUR, tampaRnbTicketNights, tampaRnbPageRow, TAMPA_RNB_TIMING } from "../lib/tampaRnbTourTickets.js";
import { tmUrlEventDate } from "../lib/ticketHandoffVerdict.js";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFileSync(path.join(REPO, f), "utf8");
const strip = (s) => s.replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
let n = 0;
const ok = (label, f) => { try { f(); n++; } catch (e) { console.error("test-event-ticket-first-screen: FAIL - " + label + "\n  " + e.message); process.exit(1); } };

const Shell = (await loadComponent(path.join(REPO, "app/components/EventDetailShell.js"), REPO)).default;
const html = renderToStaticMarkup(createElement(Shell, {
  title: "Fixture", facts: [{ label: "When", value: "Dec 12" }],
  quickAction: createElement("a", { href: "/api/commerce/go?x=1", "data-fixture-ticket": "" }, "Get tickets"),
  story: createElement("p", null, "A long reason to go."),
  actions: createElement("button", null, "Save"),
  media: createElement("div", { className: "wf-event-photo" }),
}));
ok("shell order: title -> quick ticket -> facts -> story -> actions", () => {
  const title = html.indexOf('<h1>Fixture</h1>');
  const facts = html.indexOf('class="wf-event-summary"');
  const quick = html.indexOf('class="wf-event-quick"');
  const reason = html.indexOf('class="wf-event-reason"');
  const actions = html.indexOf('class="wf-event-actions"');
  assert.ok(title >= 0 && quick > title && facts > quick && reason > facts && actions > reason, `order facts=${facts} quick=${quick} reason=${reason} actions=${actions}`);
  assert.ok(html.indexOf("data-fixture-ticket") > quick && html.indexOf("data-fixture-ticket") < facts, "the ticket renders inside the quick slot");
  assert.equal((html.match(/id="event-tickets"/g) || []).length, 1, "the jump has one destination");
  assert.ok(html.indexOf('id="event-tickets"') > quick && html.indexOf('id="event-tickets"') < facts, "the ticket jump goes to the primary action");
});
ok("no quickAction, no empty slot", () => {
  const bare = renderToStaticMarkup(createElement(Shell, { title: "F", facts: [], actions: null, media: null }));
  assert.ok(!bare.includes("wf-event-quick"));
  assert.match(bare, /class="wf-event-actions" id="event-tickets"/);
});

const slot = (src, name) => {
  const i = src.indexOf(name + "={");
  assert.ok(i > 0, "probe: " + name + " prop not found");
  let depth = 0;
  for (let j = i + name.length + 1; j < src.length; j++) {
    if (src[j] === "{") depth++;
    else if (src[j] === "}") { depth--; if (depth === 0) return src.slice(i, j + 1); }
  }
  throw new Error("unbalanced " + name);
};
ok("/florida-events/<slug>: the ticket block is in quickAction, not actions", () => {
  const src = strip(read("app/florida-events/[slug]/page.js"));
  const q = slot(src, "quickAction"); const a = slot(src, "actions");
  assert.match(q, /<div style=\{S\.ticketWrap\}>/);
  assert.match(q, /data-ticket-decision=""/);
  assert.doesNotMatch(a, /S\.ticketWrap|data-ticket-decision/);
  assert.equal((src.match(/style=\{S\.tix\}/g) || []).length, 1, "exactly one ticket button");
  // The exact two-night show is the alternative to (not a duplicate of) the
  // ordinary CTA. Match both seller IDs, date-bearing URLs and parking IDs.
  assert.match(q, /tampaNights\.length/);
  assert.match(q, /data-tampa-rnb-nights="[\s\S]*data-tampa-rnb-ticket="[\s\S]*data-tampa-rnb-parking="/);
  assert.doesNotMatch(a, /data-tampa-rnb-/);
  assert.match(src, /\.then\(tampaRnbPageRow\)\.then\(withServableHero\)/);
  const tour = {
    event_id: TAMPA_RNB_TOUR, slug: TAMPA_RNB_TOUR, city: "Tampa", venue: "Raymond James Stadium",
    start_date: "2026-12-11", end_date: "2026-12-12", event_status: "scheduled", link_ok: true,
  };
  const nights = tampaRnbTicketNights(tour, "2026-12-07");
  assert.deepEqual(nights.map((n) => {
    const go = new URL(n.ticketHref, "https://www.gowayfind.com");
    const dest = go.searchParams.get("url");
    return [n.date, go.pathname, go.searchParams.get("content"), go.searchParams.get("surface"), go.searchParams.get("offer"), tmUrlEventDate(dest), new URL(dest).pathname.split("/").at(-1), /-(\d+)\//.exec(n.parkingUrl)[1]];
  }), [
    ["2026-12-11", "/api/ticketmaster/go", TAMPA_RNB_TOUR, "florida_event_page", "0D00648DEDC5E1B7", "2026-12-11", "0D00648DEDC5E1B7", "1763181"],
    ["2026-12-12", "/api/ticketmaster/go", TAMPA_RNB_TOUR, "florida_event_page", "0D00648EC729B4A8", "2026-12-12", "0D00648EC729B4A8", "1766065"],
  ]);
  assert.deepEqual(tampaRnbTicketNights(tour, "2026-12-12").map((n) => n.date), ["2026-12-12"]);
  assert.deepEqual(tampaRnbTicketNights(tour, "2026-12-13"), []);
  for (const override of [{ link_ok: false }, { ticket_status: "off_sale" }, { event_status: "cancelled" }, { event_status: "sold_out" }, { venue: "Wrong venue" }, { slug: "another-event" }]) {
    assert.deepEqual(tampaRnbTicketNights({ ...tour, ...override }, "2026-12-07"), []);
  }
  const schema = tampaRnbPageRow({ ...tour, start_time: "19:30:00", end_time: "22:00:00", price_min: 1, schedule_note: "Friday TBD", official_ticket_url: "https://www.ticketmaster.com/artist/4314089" });
  assert.equal(schema.start_time, null);
  assert.equal(schema.end_time, null);
  assert.equal(schema.price_min, null);
  assert.equal(schema.official_ticket_url, null);
  assert.equal(schema.schedule_note, null);
  const other = { ...tour, event_id: "another-event", schedule_note: "Do not change this" };
  assert.equal(tampaRnbPageRow(other), other);
  assert.match(TAMPA_RNB_TIMING, /Ticketmaster lists 7 p\.m\. ET; the stadium calendar says 7:30 p\.m\./);
});
ok("/events/<city>/<slug>: TicketButton is in quickAction, not actions", () => {
  const src = strip(read("app/events/[city]/[slug]/page.js"));
  const q = slot(src, "quickAction"); const a = slot(src, "actions");
  assert.match(q, /<TicketButton[\s/>]/);
  assert.doesNotMatch(a, /<TicketButton[\s/>]/);
  assert.equal((src.match(/<TicketButton[\s/>]/g) || []).length, 1, "exactly one TicketButton");
});
console.log("test-event-ticket-first-screen: OK - " + n + " checks; one ticket button before the facts on both event routes");
