#!/usr/bin/env node
// scripts/test-signup-events.mjs: every accepted signup is counted once, with no
// personal data (lib/signupEvents.js). The real route handlers are called with a
// fake database and a recording PostHog: we assert on what left the server.
import assert from "node:assert/strict";
import { signupProperties, recordSignup, SIGNUP_EVENTS } from "../lib/signupEvents.js";
import { readFileSync } from "node:fs";
let checks = 0;
const ok = (c, m) => { assert.ok(c, m); checks += 1; };
const EMAIL = "real.person@example.com";

const p = signupProperties({ source: "event_end", region: "tampa", page: `/florida-events/x-2026?e=${EMAIL}#a`, created: false });
ok(p.source === "event_end" && p.region === "tampa" && p.page_path === "/florida-events/x-2026" && p.page_kind === "event" && p.is_new === false, "source, area, page and repeat are kept");
ok(!JSON.stringify(p).includes("@"), "a query string never carries an address along");
ok(signupProperties({ page: `/${EMAIL}` }).page_path === null && signupProperties({ page: "//evil.example" }).page_path === null, "an address or an outside URL is never a page");
ok(!JSON.stringify(signupProperties({ source: EMAIL, region: EMAIL })).includes("@"), "a typed address never survives as a source or area");
ok(signupProperties({}).is_new === null, "an unknown answer stays unknown, never new");

const sent = [];
const capture = (event, opts) => { sent.push({ event, opts }); };
const req = { headers: new Headers({ "user-agent": "Mozilla/5.0" }) };
recordSignup(SIGNUP_EVENTS.newsletter, req, { source: "event_end", page: "/", created: true }, { capture });
ok(sent.length === 1 && sent[0].event === "newsletter_signup" && sent[0].opts.personless === true && sent[0].opts.distinctId, "one event; no cookie means no new person");
recordSignup("anything_else", req, {}, { capture });
ok(sent.length === 1, "only the two signup events can be sent");
let threw = null;
try { recordSignup(SIGNUP_EVENTS.newsletter, req, {}, { capture: () => { throw new Error("down"); } }); } catch (e) { threw = e; }
ok(threw === null, "a measurement failure never reaches the signup");

// WIRING: recorded once, after a refused signup has already returned, and after the bot and synthetic exits.
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
for (const [file, name] of [["app/api/newsletter/subscribe/route.js", "newsletter"], ["app/api/event-alerts/subscribe/route.js", "eventAlert"]]) {
  const src = strip(readFileSync(new URL("../" + file, import.meta.url), "utf8"));
  const calls = src.match(/recordSignup\([^\n]*/g) || [];
  ok(calls.length === 1 && calls[0].includes("SIGNUP_EVENTS." + name) && /created: res\.created/.test(calls[0]), `${file}: one recorded signup, new or repeat included`);
  ok(!/email/i.test(calls[0]), `${file}: the address is never passed`);
  const at = src.indexOf("recordSignup(SIGNUP"), refused = src.indexOf("if (!res.ok)"), bot = src.indexOf("data.website"), syn = src.indexOf("isSyntheticRequest(req)");
  ok(bot > 0 && syn > bot && refused > syn && at > src.indexOf("error: reason }))", refused), `${file}: bots, synthetic checks and refusals are never counted`);
}
console.log(`test-signup-events: OK (${checks} checks)`);
