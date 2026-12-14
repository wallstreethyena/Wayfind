// Date-specific planning must preserve the free-event notice, order and paid paths.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";

globalThis.fetch = async () => { throw new Error("No network in this guard"); };
const root = fileURLToPath(new URL("..", import.meta.url));
const { sharedOutingDate, nearbyWindow, eventNearbyPicks, eventNearbyIntro } = await import("../lib/eventNearbyPicks.js");
const { christmasBrowseListings } = await import("../lib/christmasBrowse.js");
const { CHRISTMAS_TICKET_DEAL_IDS } = await import("../lib/christmasPool.js");
const { default: Section } = await loadComponent(root + "app/components/EventNearbyPicks.js", root);
const day = "2026-12-12";
const event = { id: "fixture", start_date: day, end_date: day };
const sparse = { start_date: "2026-12-06", end_date: "2026-12-20", occurrence_dates: ["2026-12-20", "2026-12-06", day] };
assert.equal(nearbyWindow(sparse, "2026-12-08").from, day);
assert.equal(nearbyWindow(sparse, "2026-12-13").from, "2026-12-20");
assert.equal(nearbyWindow(sparse, "2026-12-21"), null);
assert.equal(nearbyWindow(sparse, "2026-13-01"), null);
assert.equal(sharedOutingDate(event, sparse, day), "Dec 12");
assert.equal(sharedOutingDate(sparse, event, day), "Dec 12");
for (const change of [
  { occurrence_dates: ["2026-12-20"] }, { end_date: "2026-12-13" },
  { season_undated: true }, { closing_unannounced: true }, { select_nights: true },
  { start_date: "2026-11-31" }, { end_date: "bad" },
]) {
  assert.equal(sharedOutingDate(event, { ...event, ...change }, day), null);
  assert.equal(sharedOutingDate({ ...event, ...change }, event, day), null);
}
assert.equal(sharedOutingDate(null, event, day), null);
const invalid = { start_date: "2026-02-29" };
assert.equal(sharedOutingDate(invalid, invalid, invalid.start_date), null);

const dealsById = new Map(CHRISTMAS_TICKET_DEAL_IDS.map(id => [id, { id, active: true, link_ok: true }]));
const picks = eventNearbyPicks(christmasBrowseListings([], day), {
  event, at: { lat: 27.9476, lng: -82.4616 }, today: day, dealsById,
});
const first = picks.find(p => p.sharedDate && p.distMi <= 15);
assert.ok(first, "real Tampa fixture has a same-date partner");
const render = rows => renderToStaticMarkup(createElement(Section, { picks: rows, eventName: "Parade", isFree: true }));
const html = render(picks);
assert.ok(html.includes(renderToStaticMarkup(eventNearbyIntro({ name: "Parade", isFree: true }))));
assert.ok(html.includes('href="#np-' + first.id + '"'));
assert.ok(html.includes('id="np-' + first.id + '"'));
assert.equal(html.match(/href="#np-/g)?.length, 1);
assert.match(html, /Also on Dec 12/);
assert.doesNotMatch(render([{ ...first, distMi: 15.1 }]), /Also on/);
const noDates = render(picks.map(p => ({ ...p, sharedDate: null })));
assert.doesNotMatch(noDates, /Also on/);
const outbound = s => s.match(/href="\/api\/[^"]+\/go\?[^"]+"/g);
assert.ok(outbound(html)?.length);
assert.deepEqual(outbound(html), outbound(noDates));
assert.equal(render([]), "");
console.log("PASS • date evidence, rendered card targets, free disclosure and tracked paths");

const { nextLocalOuting } = await import("../lib/eventNextOuting.js");
const { christmasEndedResearchPageRow } = await import("../lib/christmasEventPage.js");
const after = "2026-12-14";
const bonita = christmasEndedResearchPageRow("bonita-kris-kringle-village-2026", after);
const brooksville = christmasEndedResearchPageRow("brooksville-kiwanis-christmas-parade-2026", after);
const slug = "bonita-christmas-eve-candlelight-2026";
assert.equal(nextLocalOuting(bonita, [], after)?.href, "/florida-events/" + slug);
assert.equal(nextLocalOuting(bonita, [], after)?.day, "Dec 24");
assert.equal(nextLocalOuting(brooksville, [], after)?.href, "/florida-events/brooksville-family-sensory-christmas-2026");
assert.equal(nextLocalOuting(bonita, [{ slug }], after), null);
assert.equal(nextLocalOuting(bonita, [], "2026-12-25"), null);
assert.equal(nextLocalOuting({ ...bonita, city: "" }, [], after), null);
assert.equal(nextLocalOuting({ ...bonita, christmas_research_id: null }, [], after), null);
for (const event_status of ["scheduled", "cancelled", "postponed", "rescheduled"]) {
  assert.equal(nextLocalOuting({ ...bonita, event_status }, [], after), null);
}
console.log("PASS • same-city dated alternatives, duplicate avoidance, closed and non-holiday cases");
