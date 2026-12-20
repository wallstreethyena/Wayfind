// scripts/check-untracked-affiliate-links.mjs — an affiliate link we cannot
// attribute must not render.
//
// THE FAILURE THIS CLOSES. vrboUrl() ended in `return dest` when
// NEXT_PUBLIC_VRBO_TEMPLATE was unset. That is not a dead link — it is a
// WORKING, fully untracked one. The user clicks, lands on VRBO, may book, and we
// earn nothing: free traffic to Expedia out of our highest-commission category.
// The variable was verified missing in Vercel production on 2026-07-30, so that
// was the live behaviour, silently, for as long as the code shipped.
//
// A dead monetized CTA is worse than no CTA: it occupies the slot a live one
// would hold, and it looks healthy from every angle except the payout report.
//
// THE DISTINCTION THIS GUARD ENCODES. Two kinds of affiliate env var:
//   - IDs / markers (TP_MARKER_ACCOUNT, IMPACT_SID, CAMPAIGN, AD): a literal
//     fallback is legitimate — the value is knowable and stable, and the
//     fallback is why Travelpayouts and Ticketmaster stayed attributed while
//     their vars were missing from production.
//   - TEMPLATES (…_TEMPLATE): account-specific wrappers. No literal is
//     guessable, so the only honest degrade is to render NOTHING.
// So: a *_TEMPLATE builder must fail closed. Anything else is a silent leak.
import { readFileSync } from "fs";

let pass = 0;
const fail = (m) => { console.error("check-untracked-affiliate-links: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); pass++; };
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/[^\n]*/g, "$1 ");

const raw = readFileSync(new URL("../lib/affiliates.js", import.meta.url), "utf8");
// Comment-stripped: the notes above and in affiliates.js DESCRIBE `return dest`
// while explaining why it is forbidden — the #430 prose-vs-code trap.
const src = stripComments(raw);

// Each *_TEMPLATE-backed builder, and what it returns when the template is absent.
// Matching the FUNCTION BODY rather than the guard line: the guard line contains
// parentheses (`indexOf("{url}") < 0`), and a naive `[^)]*` regex silently fails
// to match it — which reads as "no branch found" instead of "leak found".
const BUILDERS = [
  { fn: "vrboUrl", env: "server-side CJ creative", mustFailClosed: true },
  // KNOWN, OWNER-DECIDED EXCEPTION. uberEatsUrl has the identical leak — it
  // returns a bare, untracked ubereats URL when the template is unset, and that
  // var is MISSING in Vercel production. It is exempt only because the
  // detail-action-layer work order explicitly said to keep the row rendering
  // ("still firing eats_out") until a template exists. That is a deliberate
  // decision to send unattributed traffic, not an oversight — flagged back to
  // the owner 2026-07-30. Flip mustFailClosed to true the moment that changes.
  // EXEMPTION CLOSED 2026-08-13; BUILDER DELETED 2026-08-26. uberEatsUrl (and
  // its server sibling uberEatsGoUrl, /api/eats/*, and the /order-in page) are
  // gone with Uber Eats — owner directive: "remove the uber eats permanently
  // ... i want uber eats deleted". The 2026-08-26 audit found /api/eats/go
  // live-302ing users to a bare, untracked ubereats.com search in production —
  // the exact leak this guard exists to catch, resurrected server-side after
  // the client builder was closed. The tombstone assertions below keep it dead.
];

// ── UBER EATS STAYS DELETED (2026-08-26, owner directive) ───────────────────
// A revived Uber Eats path would be a working, untracked handoff on day one
// (no template/PID exists). If delivery affiliation ever lands, it must arrive
// as a provider behind /api/commerce/go with requireTracking — never as a
// template-wrapped client link or a bespoke go route.
ok(!/uberEats/i.test(src), "no uberEats builder may exist in lib/affiliates.js");
ok(!/ubereats\.com/i.test(src), "no ubereats.com URL may be constructible from lib/affiliates.js");
{
  const { existsSync } = await import("node:fs");
  ok(!existsSync(new URL("../app/api/eats", import.meta.url)), "app/api/eats/* stays deleted");
  ok(!existsSync(new URL("../app/order-in", import.meta.url)), "app/order-in stays deleted");
}

// ── THE EXEMPTION EXPIRES. A DATE, NOT A FLAG. ──────────────────────────────
// Owner ruling 2026-07-30: keep the Uber Eats row rendering — suppressing it
// costs no revenue (it earns nothing either way) and costs users real utility,
// food ordering being high-intent across ~800 places in the core metros. That
// holds ONLY while a template is actually coming; KIMI has "set the Uber Eats
// template" as a ship-this-week item.
//
// So the exemption carries a deadline. A named exemption without one is how a
// temporary decision becomes permanent, and this decision is literally "we have
// chosen to send unattributed traffic" — which must never survive quietly. When
// the date passes this guard FAILS, and somebody has to either wire the template
// or consciously suppress the row. Extending the date is a visible act.
for (const b of BUILDERS) {
  if (b.mustFailClosed) continue;
  ok(!!b.expires, `${b.fn} is exempt from failing closed and MUST carry an expiry date — an exemption without a deadline becomes permanent`);
  const due = Date.parse(b.expires + "T00:00:00Z");
  ok(Number.isFinite(due), `${b.fn}'s expiry "${b.expires}" is not a parseable date`);
  ok(Date.now() < due,
    `THE ${b.fn} EXEMPTION EXPIRED ON ${b.expires}. It renders a WORKING, UNTRACKED link because ${b.env} is unset — donating traffic to the partner. Either wire ${b.env}, or set mustFailClosed:true to suppress the row. Extending the date is allowed but must be deliberate and explained in the PR.`);
}
ok(BUILDERS.length >= 1, "the builder list is populated");
// The exemption list must stay SMALL and deliberate. A third untracked builder
// is a new leak, not a new exception.
ok(BUILDERS.filter((b) => !b.mustFailClosed).length <= 1,
  "at most ONE builder may be exempt from failing closed. A second means someone widened the exception instead of fixing a leak.");

for (const b of BUILDERS) {
  const i = src.indexOf("export function " + b.fn);
  ok(i >= 0, `${b.fn} still exists in lib/affiliates.js`);
  const body = src.slice(i, src.indexOf("\n}", i));
  ok(body.length > 60, `${b.fn}'s body parsed to ${body.length} chars — the slice is wrong, so the check below is vacuous`);
  const leaks = /return dest;/.test(body);
  if (b.mustFailClosed) {
    ok(!leaks, `${b.fn} returns the bare destination when ${b.env} is unset — a WORKING, UNTRACKED link. It earns nothing and occupies the slot a live CTA would hold. Return null so the caller's null-check suppresses the row.`);
    ok(/return null;/.test(body), `${b.fn} fails CLOSED (returns null) when it cannot attribute`);
  } else {
    // The exemption is asserted to STILL BE the known one, so it cannot quietly
    // become a different, unreviewed leak.
    ok(leaks, `${b.fn} is on the exemption list but no longer leaks — remove the exemption and set mustFailClosed:true`);
  }
}

// The VRBO case by name, so the failure message teaches the specific incident.
ok(/vrboUrl/.test(src), "vrboUrl still exists");
const vrbo = src.slice(src.indexOf("export function vrboUrl"), src.indexOf("export function vrboUrl") + 700);
ok(!/return dest;/.test(vrbo),
  "vrboUrl must never `return dest` — that is the bare vrbo.com URL with no affiliate wrapper (the 2026-07-30 leak)");

// ID/marker fallbacks are LEGITIMATE and must not be "fixed" into null by
// someone applying this rule too broadly — that would dark Travelpayouts and
// Ticketmaster, which are attributed today ONLY because of these literals.
// TWO REGRESSIONS UNDONE HERE (2026-07-31). This loop was correct on
// 2026-07-30, then two "fixes" in a row inverted it:
//
//   b845f8a replaced the env-name WILDCARD (`process\.env\.\w+`) with a named
//   var per row, and typed the TM row's name as "TM_IMPACT_SID" — the JS const,
//   not the env var. lib/affiliates.js reads NEXT_PUBLIC_IMPACT_SID, so the
//   regex looked for a line that has never existed and the row went red.
//
//   5c541b4 answered that red by adding `envConfigured ||` — pass if an env var
//   of that name is merely present in the CURRENT SHELL. That did not fix the
//   name; it made the mistake unobservable, and it broke the invariant: with
//   TM_IMPACT_SID exported (it is, in the pulled production env) you could
//   delete the "7475855" literal and this check stayed GREEN while Ticketmaster
//   attribution died. In a clean shell the same code was red. A guard whose
//   verdict depends on which terminal you ran it in is not a guard.
//
// The env var being set is NOT a substitute for the literal, and that is the
// whole point of the check: process.env at guard time says nothing about what
// Vercel injects at build time, whereas the literal is in the bundle either way.
// So: name fixed, escape hatch removed, original assertion and message restored.
// Both literals are present, so this passes on the literal branch in ANY shell.
for (const [name, envName, lit] of [
  ["TP_MARKER_ACCOUNT", "NEXT_PUBLIC_TP_MARKER_ACCOUNT", "750791"],
  ["TM_IMPACT_SID", "NEXT_PUBLIC_IMPACT_SID", "7475855"],
  // Fever through Impact (2026-12-18): ad and program from Impact's own link generator.
  ["FEVER_IMPACT_AD", "NEXT_PUBLIC_FEVER_IMPACT_AD", "1943759"],
  ["FEVER_IMPACT_PROGRAM", "NEXT_PUBLIC_FEVER_IMPACT_PROGRAM", "16345"],
]) {
  const f = name === "TP_MARKER_ACCOUNT"
    ? stripComments(readFileSync(new URL("../lib/travelpayouts.js", import.meta.url), "utf8"))
    : src;

  ok(
    new RegExp(`${name}\\s*=\\s*\\(process\\.env\\.${envName}\\s*\\|\\|\\s*"${lit}"`).test(f),
    `${name} keeps its literal fallback "${lit}", read from ${envName} — this literal is the only reason that program is attributed when the env var is absent at build time. Removing it darks a live program. (If this row is red, check the env NAME first: it must be the var the code reads, not the const it assigns to.)`
  );
}
// The row names must be the vars the code actually reads. This is what b845f8a
// got wrong and 5c541b4 hid, so it is asserted rather than left to review.
for (const envName of ["NEXT_PUBLIC_TP_MARKER_ACCOUNT", "NEXT_PUBLIC_IMPACT_SID", "NEXT_PUBLIC_FEVER_IMPACT_AD", "NEXT_PUBLIC_FEVER_IMPACT_PROGRAM"]) {
  const both = src + stripComments(readFileSync(new URL("../lib/travelpayouts.js", import.meta.url), "utf8"));
  ok(both.includes(`process.env.${envName}`),
    `this guard names ${envName} but no affiliate module reads it — the row is validating a variable the app ignores, which is how a deleted literal passes review`);
}

// ── self-test ───────────────────────────────────────────────────────────────
{
  // The leak detector must fire on real code...
  if (!/return dest;/.test(stripComments('export function f(){ if (!T) return dest; }'))) fail("self-test: the leak detector missed real `return dest;` — not load-bearing");
  // ...and must NOT fire on the fixed shape.
  if (/return dest;/.test(stripComments('export function f(){ if (!T) return null; }'))) fail("self-test: the leak detector fired on the FIXED shape — it cannot tell them apart");
  if (!/return dest;/.test(stripComments('return dest;'))) fail("self-test: stripComments removed real code");
  if (/return dest;/.test(stripComments('// return dest; is forbidden'))) fail("self-test: stripComments did NOT remove the phrase from a comment — prose would trip the check");
  pass += 4;
}

console.log(`check-untracked-affiliate-links: OK — ${pass} assertions (every *_TEMPLATE builder fails CLOSED so an unattributable link renders nothing; ID/marker literal fallbacks preserved because they are the only thing keeping Travelpayouts and Ticketmaster attributed)`);
