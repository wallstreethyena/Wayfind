#!/usr/bin/env node
/**
 * test-plan-with-friends — the "Plan this with friends" button on Wayfind's top
 * pages (owner 2026-12-11: "a big 'Plan this with friends' button on your top
 * pages so Group Vote turns every visitor into a few more").
 *
 * Locks, by CALLING the code:
 *   1. planWithFriendsHref: off unless BOTH Group Vote switches are "1" (the
 *      same pair every /group-plans route checks), so the button can never lead
 *      to a disabled page; a venue id starts the vote on that place; a venue
 *      name opens the picker already searching it; nothing opens the plain picker.
 *   2. The rendered component: one link into /group-plans/new, the exact label,
 *      no affiliate or outside link, and nothing at all when Group Vote is off.
 *   3. Every top page still mounts it (home slot, /christmas-in-florida,
 *      /florida/this-weekend, both event page templates), and the home slot is
 *      still drawn in the feed.
 * Red-proved: a mutant that ignores the off switch fails check 1 and 2.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
let checks = 0;
const errors = [];
const ok = (cond, msg) => { checks += 1; if (!cond) errors.push(msg); };

const ON = { NEXT_PUBLIC_GROUP_PLANS_ENABLED: "1", WF_GROUP_PLANS_ENABLED: "1" };
const OFF_ONE = { NEXT_PUBLIC_GROUP_PLANS_ENABLED: "1", WF_GROUP_PLANS_ENABLED: "0" };
const OFF_OTHER = { NEXT_PUBLIC_GROUP_PLANS_ENABLED: "0", WF_GROUP_PLANS_ENABLED: "1" };

const entry = path.join(ROOT, "app/components/PlanWithFriends.js");
const mutant = process.argv.includes("--mutant-ignore-switch");
const sourceOverrides = mutant
  ? new Map([[entry, read("app/components/PlanWithFriends.js").replace('if (!planWithFriendsEnabled(env)) return null;', "")]])
  : undefined;
const mod = await loadComponent(entry, ROOT, { sourceOverrides });
const { planWithFriendsHref, PLAN_WITH_FRIENDS_LABEL } = mod;
const PlanWithFriends = mod.default;

// 1. The link.
ok(planWithFriendsHref({ placeId: "ChIJabc12345xyz" }, OFF_ONE) === null, "off switch (WF_GROUP_PLANS_ENABLED=0) must give no link");
ok(planWithFriendsHref({}, OFF_OTHER) === null, "off switch (NEXT_PUBLIC_GROUP_PLANS_ENABLED=0) must give no link");
ok(planWithFriendsHref({}, {}) === null, "unset switches must give no link");
const placed = planWithFriendsHref({ placeId: "ChIJabc12345xyz", name: "Downtown Dunedin" }, ON);
ok(placed === "/group-plans/new?place=ChIJabc12345xyz&name=Downtown+Dunedin", `venue id must start the vote on that place, got ${placed}`);
const searched = planWithFriendsHref({ searchName: "Tropical Park" }, ON);
ok(searched === "/group-plans/new?pick=1&q=Tropical+Park", `venue name must open the picker searching it, got ${searched}`);
ok(planWithFriendsHref({}, ON) === "/group-plans/new?pick=1", "no subject must open the plain picker");
ok(planWithFriendsHref({ placeId: "not a/real id" }, ON) === "/group-plans/new?pick=1", "a malformed id must never be passed as a place");

// 2. The rendered block (process.env drives the component itself).
// Every render SETS both switches explicitly (hermetic: the shell's own values never decide).
const render = (env, props) => {
  process.env.NEXT_PUBLIC_GROUP_PLANS_ENABLED = env.NEXT_PUBLIC_GROUP_PLANS_ENABLED || "";
  process.env.WF_GROUP_PLANS_ENABLED = env.WF_GROUP_PLANS_ENABLED || "";
  return renderToStaticMarkup(React.createElement(PlanWithFriends, props));
};
{
  const html = render(ON, { surface: "florida_weekend", alt: { href: "/florida/this-weekend", label: "See this weekend in Florida" } });
  ok(html.includes(`>${PLAN_WITH_FRIENDS_LABEL}<`) && PLAN_WITH_FRIENDS_LABEL === "Plan this with friends", "the button must read exactly \"Plan this with friends\"");
  const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));
  ok(hrefs[0] === "/group-plans/new?pick=1", `the button must open Group Vote, got ${hrefs[0]}`);
  ok(hrefs.every((h) => h.startsWith("/")), `only Wayfind links in the block, got ${hrefs.join(", ")}`);
  ok(!/sponsored|\/go\?|affiliate/i.test(html), "the block must carry no affiliate link");
  ok(/data-wf-plan-friends="florida_weekend"/.test(html), "the surface tag must reach the markup for click analytics");
  ok(!/[–—]/.test(html), "no dashes in the visible copy (owner rule)");
  ok(render(OFF_ONE, { surface: "home" }) === "", "with Group Vote off the block must render nothing");
}

// 3. Every top page still mounts it.
const MOUNTS = [
  ["app/page.js", /planFriendsSlot=\{<PlanWithFriends surface="home"/],
  ["app/home.js", /\{!browseCat && planFriendsSlot\}/],
  ["app/christmas-in-florida/page.js", /<PlanWithFriends surface="christmas_in_florida"/],
  ["app/florida/this-weekend/page.js", /<PlanWithFriends surface=\{FLORIDA_WEEKEND_SURFACE\}/],
  ["app/florida-events/[slug]/page.js", /<PlanWithFriends surface="florida_event_page"/],
  ["app/events/[city]/[slug]/page.js", /<PlanWithFriends surface="provider_event_page"/],
];
for (const [file, re] of MOUNTS) ok(re.test(read(file)), `${file} must mount the Plan this with friends button`);

if (errors.length) {
  console.error(`test-plan-with-friends: FAIL (${errors.length} of ${checks} checks)\n  - ${errors.join("\n  - ")}`);
  process.exit(1);
}
console.log(`test-plan-with-friends: OK (${checks} checks)`);
