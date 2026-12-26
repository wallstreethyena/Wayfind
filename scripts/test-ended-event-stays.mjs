#!/usr/bin/env node
/**
 * test-ended-event-stays — hotels and Vrbo homes on finished event pages
 * (2026-12-25). The live event page's stay box is the best partner earner, and
 * most free Google visitors after a holiday land on pages whose event ended,
 * which had no stay box. Locks, by CALLING lib/endedEventStay.js on a real
 * repo listing and RENDERING the real EndedEvent component:
 *   1. Kris Kringle Village's ended row gets a hotel link and a Vrbo link, both
 *      through our own routes, with the ended surfaces and no (past) dates;
 *   2. an event with no pin uses its town and still gets the box;
 *   3. negative controls: no town and no pin gives null; a town far from any
 *      verified Vrbo market gives hotels but never a guessed Vrbo button;
 *   4. EndedEvent renders the box with the "Still in the area?" line when
 *      handed one and renders nothing for it when handed null;
 *   5. page.js builds it for every ended page and hands it in.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const REPO = fileURLToPath(new URL("..", import.meta.url));
let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };
globalThis.fetch = async () => { throw new Error("network disabled in test"); };

const { endedEventStay, ENDED_STAY_SURFACE } = await import(REPO + "lib/endedEventStay.js");
const { christmasEndedResearchPageRow } = await import(REPO + "lib/christmasEventPage.js");

// 1. A real ended listing.
const kk = christmasEndedResearchPageRow("bonita-kris-kringle-village-2026");
ok(kk && kk.city, "fixture: Kris Kringle Village's ended row exists (" + (kk && kk.city) + ")");
const st = endedEventStay(kk);
ok(st && st.hotels && typeof st.hotels.href === "string", "Kris Kringle Village gets a hotel link");
const hotelsUrl = st && st.hotels ? new URL(st.hotels.href, "https://www.gowayfind.com") : null;
const hotelPartner = st && st.hotels ? new URL(st.hotels.partnerHref || st.hotels.href, "https://www.gowayfind.com") : null;
ok(hotelsUrl && /^\/(?:hotels-nearby|api\/hotels\/go)/.test(hotelsUrl.pathname), "the hotel link stays on our own route: " + (hotelsUrl && hotelsUrl.pathname));
ok(hotelPartner && hotelPartner.searchParams.get("surface") === ENDED_STAY_SURFACE, "the hotel partner link carries the ended surface");
ok(hotelPartner && !hotelPartner.searchParams.get("checkin") && !(st.hotels.dates), "no past night is passed to the hotel partner");
ok(st && st.homes && /^\/api\/commerce\/go\?/.test(st.homes.href), "Kris Kringle Village gets a Vrbo link through /api/commerce/go");
const homes = st && st.homes ? new URL(st.homes.href, "https://www.gowayfind.com") : null;
ok(homes && homes.searchParams.get("provider") === "vrbo" && homes.searchParams.get("surface") === "florida_event_ended_homes", "the Vrbo link carries provider vrbo and the ended homes surface");
ok(homes && /^vrbo-/.test(homes.searchParams.get("offer") || "") && !homes.searchParams.get("checkin"), "the Vrbo link names a verified market and no past night: " + (homes && homes.searchParams.get("offer")));

// 2. No pin: the town still gives a box.
const noPin = endedEventStay({ event_id: "x1", slug: "x1", event_name: "Lights", city: "Sarasota", state: "FL" });
ok(noPin && noPin.hotels && noPin.homes && /vrbo-sarasota/.test(noPin.homes.href), "a pinless Sarasota event gets hotels and the Sarasota Vrbo market by its town");

// 3. Negative controls.
ok(endedEventStay({ event_id: "x2", event_name: "Nowhere" }) === null, "no town and no pin: no box");
ok(endedEventStay(null) === null, "no row: no box");
const far = endedEventStay({ event_id: "x3", slug: "x3", event_name: "Parade", city: "Greenville", state: "SC" });
ok(!far || !far.homes, "a town far from every verified Vrbo market never gets a guessed Vrbo button");

// 4. Render the real EndedEvent.
const { loadComponent } = await import(REPO + "scripts/lib/jsxLoad.mjs");
const { default: EndedEvent } = await loadComponent(REPO + "app/florida-events/[slug]/EndedEvent.js", REPO);
const html = renderToStaticMarkup(createElement(EndedEvent, { e: kk, upcoming: [], stillOn: [], stay: st }));
ok(html.includes("data-ended-stay") && html.includes("Still in the area?"), "the ended page shows the stay box with its line");
ok(html.includes("Vrbo homes") && html.includes("florida_event_ended_homes"), "the ended page shows the Vrbo button with the ended homes surface");
ok(html.includes("This event has ended"), "the ended page still says plainly the event ended");
const none = renderToStaticMarkup(createElement(EndedEvent, { e: kk, upcoming: [], stillOn: [], stay: null }));
ok(!none.includes("data-ended-stay") && none.includes("This event has ended"), "no stay options: no box, the page still renders");

// 5. Wiring.
const page = readFileSync(REPO + "app/florida-events/[slug]/page.js", "utf8").replace(/\/\/.*$/gm, "");
ok(/stay = endedEventStay\(ended\)/.test(page) && /<EndedEvent [^>]*stay=\{stay\}/.test(page), "page.js builds the box for every ended page and hands it in");

if (fail.length) {
  console.error("test-ended-event-stays: FAIL\n  - " + fail.join("\n  - "));
  process.exit(1);
}
console.log("test-ended-event-stays: OK (" + pass + " checks; Kris Kringle Village Vrbo market " + (homes && homes.searchParams.get("offer")) + ")");
