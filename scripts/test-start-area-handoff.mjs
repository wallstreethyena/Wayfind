#!/usr/bin/env node
// Locks the visitor homepage handoff (lib/startAreaHandoff.js, owner 2026-12-16):
// typing Greenville, SC in "Where are you headed?" opens the full app switched
// to Greenville instead of answering with statewide Florida tips. Florida towns
// and other Greenvilles keep the tips answer.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { startAreaHandoff, START_AREA_HANDOFF_HREF } from "../lib/startAreaHandoff.js";
import { isGreenvilleCenter } from "../lib/greenvilleEntry.js";
import { centerAgreesWithLabel, storedPinFresh } from "../lib/locationHonesty.js";
import { homeFor, HOME_APP_COOKIE } from "../lib/homeRouting.js";
import { metroForQuery } from "../lib/insiderTipsPreview.js";

const now = Date.parse("2026-12-16T22:00:00Z");
let checks = 0;
const ok = (value, message) => { assert.ok(value, message); checks++; };

for (const q of ["Greenville", "greenville", " Greenville, SC ", "Greenville South Carolina", "greenvile", "Greenville, SC, USA"]) {
  const hand = startAreaHandoff(q, now);
  ok(hand, "should hand off: " + q);
  ok(hand.href === START_AREA_HANDOFF_HREF && hand.href === "/", "lands on the app homepage");
  ok(hand.center.manual === true && hand.center.ts === now, "pin is a fresh manual pick");
  // The app keeps the pin only if it passes the same checks as its own city switch.
  ok(storedPinFresh(hand.center, now), "stored pin must be fresh");
  ok(centerAgreesWithLabel(hand.center, hand.center.loc), "pin and label must agree");
  ok(isGreenvilleCenter(hand.center), "pin must open the Greenville home");
  ok(hand.cookie.startsWith(HOME_APP_COOKIE + "=1;"), "cookie chooses the app");
  ok(homeFor({ pathname: "/", search: "", appCookie: "1" }) === "app", "the cookie makes / serve the app");
}

// Florida towns stay on the tips answer; other states' Greenvilles and venues never divert.
for (const q of ["", "Sarasota", "Key West", "Tampa", "Greenville, NC", "Greenville Texas", "Greenville Zoo", "Greenwood"]) {
  ok(startAreaHandoff(q, now) === null, "should not hand off: " + JSON.stringify(q));
}
// Positive control: the tips box itself never resolves Greenville to a Florida metro,
// which is why the handoff exists.
ok(metroForQuery("Greenville") === null, "tips box has no Greenville metro");
ok(metroForQuery("Sarasota") !== null, "tips box still resolves Florida towns");

// The homepage box asks for the handoff before the tips answer, on submit.
const src = readFileSync(new URL("../app/preview/insider-tips/InsiderTipsClient.js", import.meta.url), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
ok(/import\s*\{\s*startAreaHandoff\s*\}\s*from\s*"\.\.\/\.\.\/\.\.\/lib\/startAreaHandoff\.js"/.test(src), "client imports the handoff");
const submit = /const submit = \(e\) => \{([^\n]*)\};/.exec(src);
ok(submit, "submit handler found");
const body = submit[1];
ok(body.indexOf("goToArea(") >= 0 && body.indexOf("goToArea(") < body.indexOf("ask("), "submit tries the area handoff before the tips answer");
const goTo = /const goToArea = \(text\) => \{([\s\S]*?)\n  \};/.exec(src);
ok(goTo, "goToArea found");
ok(/startAreaHandoff\(text\)/.test(goTo[1]), "goToArea uses startAreaHandoff");
ok(/setItem\("wf_center", JSON\.stringify\(hand\.center\)\)/.test(goTo[1]), "goToArea writes the pin the app reads");
ok(/document\.cookie = hand\.cookie/.test(goTo[1]), "goToArea sets the app cookie");
ok(/window\.location\.assign\(hand\.href\)/.test(goTo[1]), "goToArea opens the app");
ok(!/fetch\(|\/api\//.test(goTo[1]), "goToArea calls no API");

console.log(`test-start-area-handoff: ${checks} checks; Greenville opens the app's Greenville home, Florida towns keep the tips`);
