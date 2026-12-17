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
import { dropStaleRestoredCenter } from "../lib/restorePosition.js";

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

// The app must let the handed-off pin win over an older feed snapshot.
// Live repro 2026-12-16: reader browsing Tampa, types Greenville on the
// visitor homepage, lands on "/" and the generic wf_pos snapshot put Tampa back.
{
  const tampa = { ts: now - 60000, top: 400, cat: "food", center: { lat: 27.9506, lng: -82.4572 }, locName: "Tampa, FL" };
  const pin = startAreaHandoff("Greenville", now).center;
  const r = dropStaleRestoredCenter(tampa, true, pin);
  ok(!r.center && !r.locName, "a newer Greenville pin drops the older Tampa snapshot's place");
  ok(r.top === 400 && r.cat === "food", "the rest of the snapshot survives");
  // Controls: each of these keeps the snapshot's place.
  ok(dropStaleRestoredCenter(tampa, false, pin).center, "a Back/Forward (entry) restore keeps its place");
  ok(dropStaleRestoredCenter(tampa, true, { ...pin, ts: now - 120000 }).center, "an older pin does not beat a newer snapshot");
  ok(dropStaleRestoredCenter(tampa, true, { ...pin, manual: false }).center, "a non-manual pin (GPS or IP) does not beat the snapshot");
  ok(dropStaleRestoredCenter(tampa, true, null).center, "no pin, nothing dropped");
  const same = { ...tampa, center: { lat: pin.lat, lng: pin.lng } };
  ok(dropStaleRestoredCenter(same, true, pin).center, "same point, nothing dropped");
  ok(dropStaleRestoredCenter(null, true, pin) === null, "no snapshot stays null");
}
// And app/home.js reads positions through it, for the generic snapshot only.
const home = readFileSync(new URL("../app/home.js", import.meta.url), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
ok(/import\s*\{[^}]*\bdropStaleRestoredCenter\b[^}]*\}\s*from\s*"\.\.\/lib\/restorePosition\.js"/.test(home), "home.js imports dropStaleRestoredCenter");
ok(/const p = dropStaleRestoredCenter\(JSON\.parse\(entryRaw \|\| genericRaw \|\| "null"\), !!genericRaw, storedPin\);/.test(home), "readPosition passes the snapshot through dropStaleRestoredCenter");
ok(/storedPin = JSON\.parse\(window\.localStorage\.getItem\("wf_center"\)/.test(home), "readPosition reads the stored pin");

console.log(`test-start-area-handoff: ${checks} checks; Greenville opens the app's Greenville home (and beats an older feed snapshot), Florida towns keep the tips`);
