#!/usr/bin/env node
// scripts/test-planner-imessage.mjs — locks the owner's 2026-11-13 planner look:
//   1. The chat with the AI planner looks like an iPhone text message thread:
//      blue sent bubbles, gray received bubbles with tails, a contact header
//      with Santa's face in Santa season, a "Message Santa" pill with a round
//      send arrow, and three typing dots (never a text loading line) while the
//      AI is thinking. No suggestion pills; the plan is one text bubble.
//   2. The proactive offer is ONE message: in Santa season Santa rises out of
//      the bottom dock bar, the offer pops out of him, and his wand points at
//      the button; the dock's own row steps aside meanwhile (visibility only).
// Renders PlannerSantaOffer for real and reads the planner sheet's code
// (comments and strings stripped where position matters).
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const fails = [];
const ok = (cond, msg) => { n += 1; if (!cond) fails.push(msg); };
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

// ── 1. The offer, rendered ─────────────────────────────────────────────────
const offerMod = await loadComponent(path.join(REPO, "app/components/PlannerSantaOffer.js"), REPO);
const Offer = offerMod.default;
const html = renderToStaticMarkup(createElement(Offer, {
  message: "I can organize these into days and reduce the driving.",
  ctaLabel: "Organize these into days",
  onOpen() {},
  onDismiss() {},
}));
ok(/data-wf-planner-santa-offer="1"/.test(html), "offer renders its root");
ok(/<svg[^>]*data-arm="wand"/.test(html), "Santa is drawn with his wand (the thing that points at the button)");
ok((html.match(/I can organize these into days/g) || []).length === 1, "the offer message appears exactly once (one message, not two)");
ok(/data-wf-planner-santa-cta="1"[^>]*>[\s\S]*Organize these into days/.test(html), "the CTA carries the offer's button label");
ok(/data-wf-proactive-dismiss="1"/.test(html), "the offer can be dismissed");
ok(offerMod.OFFER_UP_CLASS === "wf-planner-offer-up", "OFFER_UP_CLASS is the html class the dock CSS keys off");
ok(/html\.wf-planner-offer-up \.wf-sd\{visibility:hidden!important\}/.test(html),
  "while the offer is up the dock row hides by visibility (no layout jump), so only one Santa message is on screen");
ok(/\.wfp-so-santa svg \.s-rarm\{[^}]*animation:wfp-so-point/.test(html), "Santa's wand arm animates toward the button");
ok(/@keyframes wfp-so-rise/.test(html) && /\.wfp-so-santa\{[^}]*animation:wfp-so-rise/.test(html), "Santa rises out of the bar");
ok(/prefers-reduced-motion:reduce/.test(html), "reduced motion is respected");
const offerSrc = stripComments(readFileSync(path.join(REPO, "app/components/PlannerSantaOffer.js"), "utf8"));
// 2026-12-04 live 390x844: the floating bubble sat over an open place card's Directions row.
// It never takes taps, and it tucks away after Santa has said his line.
ok(/\.wfp-so-bub\{[^}]*pointer-events:none/.test(html), "Santa's floating bubble never takes taps (a tap lands on the card button under it)");
ok(new RegExp(`\\.wfp-so-bub\\.${offerMod.BUBBLE_TUCK_CLASS}\\{[^}]*opacity:0;visibility:hidden`).test(html), "the tucked bubble is invisible and out of the way");
ok(/<div class="wfp-so-bub" role="status">/.test(html), "the bubble is up on first render (Santa still says his line)");
ok(Number.isFinite(offerMod.BUBBLE_MS) && offerMod.BUBBLE_MS >= 3000 && offerMod.BUBBLE_MS <= 10000, "the bubble tucks away a few seconds after it pops");
ok(/setTimeout\(\(\) => setBubbleUp\(false\), BUBBLE_MS\)/.test(offerSrc) && /clearTimeout\(t\)/.test(offerSrc), "a timer tucks the bubble and is cleared on unmount");
ok(!/\.wfp-so-bub\{[^}]*pointer-events:none/.test(".wfp-so-bub{position:absolute;left:70px}") && /\.wfp-so-bub\{[^}]*pointer-events:none/.test(".wfp-so-bub{left:0;pointer-events:none}"), "positive and negative control: the tap probe tells the two apart");
ok(/classList\.add\(OFFER_UP_CLASS\)/.test(offerSrc) && /classList\.remove\(OFFER_UP_CLASS\)/.test(offerSrc),
  "the offer adds the class on mount and removes it on unmount (the dock always comes back)");

// ── 2. The loader routes Santa season offers to Santa ──────────────────────
const loaderSrc = stripComments(readFileSync(path.join(REPO, "app/components/WayfindPlannerLoader.js"), "utf8"));
ok(/const PlannerSantaOffer = dynamic\(\(\) => import\("\.\/PlannerSantaOffer"\)/.test(loaderSrc), "the Santa offer is lazy (no Santa art in first paint)");
ok(/<PlannerSantaOffer[\s/>]/.test(loaderSrc), "the loader renders PlannerSantaOffer");
ok(/!santaOffer && \(/.test(loaderSrc), "the plain offer card never renders alongside Santa's");
ok(/pickCharacter\(pathname, siteTodayStr\(\)\) === "santa"/.test(loaderSrc) && /if \(!santaDockOnPath\(pathname\)\) return false/.test(loaderSrc),
  "the full-width Santa offer follows the same routes and Eastern date as Santa's dock");
ok(/routeOffer\?\.path === pathname \? routeOffer\.offer : null/.test(loaderSrc), "a city offer cannot carry into the next route");

// ── 3. The chat sheet is an iMessage thread ────────────────────────────────
const sheetRaw = readFileSync(path.join(REPO, "app/components/WayfindPlannerSheet.js"), "utf8");
const sheet = stripComments(sheetRaw);
ok(/\.wfp-msg\.user\{background:linear-gradient\(180deg,#2B8CFF,#0A6CFF\);color:#fff\}/.test(sheet), "sent bubbles are iMessage blue");
ok(/\.wfp-msg\.assistant\{background:#26252A;color:#fff\}/.test(sheet), "received bubbles are iMessage gray");
ok(/function BubbleTail\(/.test(sheet) && (sheet.match(/<BubbleTail[\s/>]/g) || []).length >= 2, "bubbles carry tails");
ok(/<PlannerAvatar voice=\{host\} \/>/.test(sheet) && /<HostFigure voice=\{host\} \/>/.test(sheet) && /<SantaFace[\s/>]/.test(sheet),
  "the season's host is the contact photo in the header and beside his own bubbles");
ok(/className="wfp-typing"|className="wfp-msg assistant wfp-typing"/.test(sheet) && /<i \/><i \/><i \/>/.test(sheet),
  "the AI thinking state is three typing dots in a gray bubble");
// Positive control: the two absence probes below do match the old loading line they hunt for.
ok(/Checking Wayfind's verified places/.test("Checking Wayfind's verified places, dates, and neighborhood clusters...") &&
  /Searching Wayfind inventory and grouping/.test("Searching Wayfind inventory and grouping stops by area..."),
  "positive control: the old-loading-line probes find a known positive");
ok(!/Checking Wayfind's verified places/.test(sheetRaw) && !/Searching Wayfind inventory and grouping/.test(sheetRaw),
  "the old text loading line is gone (dots only)");
ok(/@keyframes wfp-dot/.test(sheet), "the typing dots animate");
ok(!/className="wfp-chip"/.test(sheet), "no suggestion pills (owner: don't give too many options; the reference thread has none)");
ok(/className="wfp-chip"/.test('<button className="wfp-chip">x</button>'), "positive control: the chip probe finds a chip button");
ok(/<b>iMessage<\/b>/.test(sheet) && /!fullHost && <><b>iMessage/.test(sheet), "the thread stamp reads iMessage / Today for Boo; Wayfind's own chat never calls itself iMessage");
ok(/className="wfp-plan" data-wf-proposed-plan="1"/.test(sheet) && /stopEmoji\(stop, host\)/.test(sheet),
  "the plan is one gray text bubble with an emoji bullet per real stop");
ok(/className="wfp-field">\s*<input[\s\S]*?placeholder=\{fullHost \? `Message \$\{persona\.name\}` : "iMessage"\}/.test(sheet),
  "the pill names whoever hosts the chat");
ok(/className="wfp-send" aria-label="Send"/.test(sheet) && /M12 19V5M5 12l7-7 7 7/.test(sheet), "send is a round up arrow");
ok(/\.wfp-send\{[^}]*border-radius:50%/.test(sheet), "send button is round");

// 2026-12-29 (owner: on a phone "as if the user ... just opened up their text", on a computer "make it look like an
// iphone pro max"): full screen thread on phones, a drawn phone around the same thread from 720px.
{
  const css = sheet;
  ok(/\.wfp-modal\{[^}]*height:100dvh;max-height:100dvh;[^}]*border-radius:0;/.test(css), "phones: the thread fills the whole screen");
  // 2026-12-29 review: the old check only proved the notch rule was written; a later base rule of equal specificity
  // beat it. Resolve the winner the way a browser does (a media query adds no specificity, the last rule wins).
  const sheetCss = /const PLANNER_CSS = `([\s\S]*?)`;/.exec(css)[1];
  const winner = (text, selector, props, vw, vh = 850) => {
    let won = null;
    const walk = (t, live) => {
      for (let i = 0; i < t.length;) {
        const open = t.indexOf("{", i);
        if (open < 0) return;
        let depth = 1, j = open + 1;
        for (; j < t.length && depth; j++) depth += t[j] === "{" ? 1 : t[j] === "}" ? -1 : 0;
        const head = t.slice(i, open).trim(), body = t.slice(open + 1, j - 1);
        if (head.startsWith("@media")) {
          const fits = (q) => [...q.matchAll(/\((min|max)-(width|height):(\d+)px\)/g)].every(([, end, axis, n]) => (end === "min" ? (axis === "width" ? vw : vh) >= +n : (axis === "width" ? vw : vh) <= +n));
          if (!/prefers/.test(head)) walk(body, live && head.replace("@media", "").split(",").some(fits));
        } else if (!head.startsWith("@") && live && head.split(",").some((x) => x.trim() === selector)) {
          for (const d of body.split(";")) { const k = d.slice(0, d.indexOf(":")).trim(); if (props.includes(k)) won = d.slice(d.indexOf(":") + 1).trim(); }
        }
        i = j;
      }
    };
    walk(text.replace(/\/\*[\s\S]*?\*\//g, ""), true);
    return won;
  };
  const headPad = (t, vw) => winner(t, ".wfp-head", ["padding", "padding-top"], vw), closeTop = (t, vw) => winner(t, ".wfp-close", ["top"], vw);
  ok([320, 390, 719].every((w) => headPad(sheetCss, w) === "calc(10px + env(safe-area-inset-top))" && closeTop(sheetCss, w) === "calc(14px + env(safe-area-inset-top))"), "phones: the rule that WINS clears the notch for the header and the back button");
  ok([720, 1440].every((w) => headPad(sheetCss, w) === "2px" && closeTop(sheetCss, w) === "8px"), "drawn phone: the rule that wins sits the header right under the status bar");
  ok(headPad(sheetCss + ".wfp-head{padding:8px 56px 8px}", 390) === "8px 56px 8px" && closeTop(sheetCss + ".wfp-close{top:22px}", 1440) === "22px", "control: a later base rule is caught as the winner");
  // A phone on its side is wide enough for the drawn phone and far too short for it (review 2026-12-31).
  ok(winner(sheetCss, ".wfp-device", ["display"], 844, 390) === "contents" && winner(sheetCss, ".wfp-modal", ["border-radius"], 844, 390) === "0" && winner(sheetCss, ".wfp-device", ["display"], 1024, 700) === "block", "a phone on its side keeps the full screen thread; a computer window still gets the drawn phone");
  const compact = [...sheetCss.matchAll(/\.wfp-modal\.[^{},]*\.wfp-head\{([^}]*)\}/g)].map((m) => m[1]);
  ok(compact.length === 2 && compact.every((d) => /^padding-top:calc\(4px \+ env\(safe-area-inset-top\)\);/.test(d)) && !/\.wfp-(?:head|close)\{[^}]*!important/.test(sheetCss), "Santa's compact headers (keyboard open, short screen) keep the notch room too");
  ok(/\.wfp-device\{display:contents\}\s*\.wfp-bar,\.wfp-homebar,\.wfp-key\{display:none\}/.test(css), "phones: no phone is drawn inside a phone");
  ok(/@media \(min-width:720px\) and \(min-height:561px\)\{\s*\.wfp-device\{--ph:min\(calc\(100dvh - 24px\),932px\);display:block/.test(css) && /<div className="wfp-device" /.test(css) && /<PhoneStatusBar \/>/.test(css) && /className="wfp-homebar"/.test(css), "computers: the thread sits in a drawn phone that always fits the window");
  // Review 2026-12-29: on a tablet the keyboard pushed the drawn phone's back button off the top of the screen.
  ok(/<div className="wfp-device" style=\{vv \? \{ height: `min\(\$\{Math\.max\(0, Math\.round\(vv\.h\) - 24\)\}px, var\(--ph, 100dvh\)\)` \} : undefined\}>/.test(css) && /@media \(min-width:720px\) and \(min-height:561px\)\{[\s\S]*?\.wfp-modal\.kb\{height:100%!important;max-height:none!important/.test(sheetCss), "keyboard open on a tablet: the drawn phone shrinks to the visible height");
  ok(/@keyframes wfp-turn\{[^@]*to\{opacity:1;transform:none\}/.test(css) && /\.wfp-back,\.wfp-device,\.wfp-modal/.test(css), "the phone rests flat (sharp text) and reduced motion skips the turn");
}

// 2026-12-07 (owner: "it should look like an iphone screen... the santa face looks like a kid made it"; he approved
// the preview the same day): Santa's chat is the plain iPhone Messages thread, not a themed sheet, and his contact
// photo is the redrawn portrait.
{
  const santaArt = await loadComponent(path.join(REPO, "app/components/santaArt.js"), REPO);
  const face = renderToStaticMarkup(createElement(santaArt.SantaFace));
  ok(/<svg[^>]*viewBox="0 0 200 200"[^>]*data-santa-face="1"/.test(face) && /<feDropShadow/.test(face) && (face.match(/Gradient id=/g) || []).length >= 6,
    "the Santa portrait renders with its shading (gradients and soft shadows)");
  ok(!/stroke="#2a1b52"/.test(face) && /stroke="#2a1b52"/.test(renderToStaticMarkup(createElement(santaArt.SantaSvg))),
    "the portrait has no thick purple cartoon outline (control: the full body Santa still does)");
  const two = renderToStaticMarkup(createElement("div", null, createElement(santaArt.SantaFace), createElement(santaArt.SantaFace)));
  const ids = [...two.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  ok(ids.length >= 16 && new Set(ids).size === ids.length, `two portraits on one screen never share a gradient id (${ids.length} ids)`);
  ok((sheet.match(/<SantaFace \/>/g) || []).length === 2 && !/<SantaSvg[\s/>]/.test(sheet), "the header photo and the bubble photo are both the portrait");
  ok(/<SantaSvg[\s/>]/.test("<SantaSvg face=\"happy\" />"), "positive control: the old drawing probe finds the old drawing");
  const themed = ["#120E15", "#4A1726", "#2A1721", "#FFD9AE", "#33232B"];
  ok(themed.every((hex) => !sheet.includes(hex)), "the burgundy and cream Santa theme is gone from the chat");
  ok(themed.every((hex) => (".wfp-modal.is-santa{background:#120E15} #4A1726 #2A1721 #FFD9AE #33232B").includes(hex)), "positive control: the theme probe finds the old colors");
  ok(!/Wayfind&apos;s holiday host/.test(sheet) && /\{persona\.name\}<small aria-hidden="true">›<\/small>/.test(sheet), "the header is the photo and the name, like a Messages contact");
  ok(/\.wfp-host\.face\{[^}]*width:28px;height:28px;border-radius:50%/.test(sheet) && /\.wfp-modal\.is-santa \.wfp-head \.wfp-av\{width:54px;height:54px/.test(sheet), "contact photos are round: 54px in the header, 28px beside the bubbles");
  ok(/Hear Santa/.test("<span>Hear Santa</span>") && !/Hear Santa|wfp-santa-hear|speechSynthesis/.test(sheet), "no Hear Santa button in the chat (owner 2026-12-09), probe proven on a literal");
  ok(/\.wfp-santa-action\{[^}]*min-height:44px[^}]*color:#0A84FF/.test(sheet), "the quick actions are blue Messages style pills with a full size tap target");
  ok(sheet.indexOf('className="wfp-santa-actions"') > sheet.indexOf('className="wfp-body"') && sheet.indexOf('className="wfp-santa-actions"') < sheet.indexOf('className="wfp-foot"'),
    "the quick actions sit just above the typing bar, under the conversation");
}

// ── 4. Personality: witty, in character, matched to the season's host ──────
const P = await import("../lib/plannerPersona.js");
ok(P.plannerVoiceForCharacter("santa") === "santa" && P.plannerVoiceForCharacter("boo") === "boo" && P.plannerVoiceForCharacter("x") === "wayfind",
  "the chat voice follows the character on the page (Santa, Boo, else Wayfind)");
const KEYS = ["name", "rule", "greet", "clarifyCity", "clarifyDates", "planIntro", "planBody", "planAsk", "empty", "noFit", "noChange", "moved", "removed", "snag", "offline", "typing"];
for (const v of P.PLANNER_VOICES) {
  const p = P.plannerPersona(v);
  ok(KEYS.every((k) => p[k] != null), `${v}: persona has every line the planner speaks`);
  ok(/witty/i.test(p.rule) && /Never invent places/.test(p.rule), `${v}: Claude rule asks for wit and forbids invented facts`);
  const lines = [...p.greet, ...p.clarifyCity, ...p.clarifyDates("Tampa"), ...p.planIntro, p.planAsk, ...p.empty("Ocala"), p.noFit, p.noChange, p.moved("Ulele", "Saturday"), p.removed("Ulele"), p.snag, p.offline];
  ok(lines.every((l) => typeof l === "string" && l.length > 5 && !/[\u2013\u2014]| - /.test(l)), `${v}: every line is real text with no dashes (owner style)`);
}
const santaPlan = P.personaPlanReply("santa", { days: 3, city: "Orlando", stops: 7, seed: "x" });
ok(/3 days in Orlando, 7 real Wayfind stops/.test(santaPlan) && /🎄|🛷|🎁/.test(santaPlan) && /itinerary/.test(santaPlan),
  "Santa's plan reply keeps the real counts, adds festive personality and asks to add it");
ok(P.plannerPersona("santa").greet.every((g) => /🎅|🎄|✨|🦌/.test(g)) && P.plannerPersona("boo").greet.every((g) => /👻|🎃/.test(g)),
  "each host greets in his own season's character");
ok(P.cleanPersonaChat("Ho ho — hi there friend") === "Ho ho, hi there friend" && P.cleanPersonaChat("{json}") === null && P.cleanPersonaChat("") === null,
  "model chat replies are cleaned (no dashes) and junk falls back to the hand written line");
ok(P.pickLine(["a", "b", "c"], "seed") === P.pickLine(["a", "b", "c"], "seed"), "line picks are stable for the same seed");
const routeSrc = stripComments(readFileSync(path.join(REPO, "app/api/planner/route.js"), "utf8"));
ok(/const voice = normalizePlannerVoice\(body && body\.voice\)/.test(routeSrc) && /personaChatSystem\(voice\)/.test(routeSrc),
  "/api/planner accepts the host's voice and talks back in character when no city is named yet");
const plannerSrc = stripComments(readFileSync(path.join(REPO, "lib/wayfindPlanner.js"), "utf8"));
ok(/const voiceRule = personaVoiceRule\(voice\)/.test(plannerSrc), "every Claude planner prompt carries the host's witty voice rule");

ok(/recent: recentRef\.current/.test(sheet), "the sheet sends the visitor's earlier turns so the host remembers them");
ok(/window\.visualViewport/.test(sheet) && /style=\{vv \? \{ top: vv\.top/.test(sheet), "the sheet follows the visual viewport so the composer stays above the phone keyboard");
ok(/finally \{[\s\S]{0,160}setLoading\(false\)/.test(sheet), "typing dots stop on success, failure and abort (loading cleared in finally)");
ok(/if \(!text \|\| loading\) return;/.test(sheet), "no duplicate submissions while a reply is pending");

// Live 2026-11-13 findings, locked: no hyphenated words in the host's text,
// stops in clock order, and the plan reply may only mention planned stops.
ok(P.stripDashes("on the naughty-free list \u2014 yay") === "on the naughty free list, yay", "hyphens and em dashes are stripped from the host's words");
ok(/stripDashes\(String\(obj\.reply/.test(plannerSrc), "the model's plan reply goes through stripDashes");
ok(/only mention stops that are in your plan/.test(P.personaVoiceRule("santa")), "the plan prompt forbids mentioning stops the plan does not contain");
const ordered = P.sortStopsByTime([{ slotLabel: "8:00 PM", n: 1 }, { slotLabel: "5:30 PM", n: 2 }, { slotLabel: "12:00 PM", n: 3 }, { n: 4 }]).map((x) => x.n);
ok(JSON.stringify(ordered) === "[3,2,1,4]", `stops render in clock order, untimed keep their place (got ${JSON.stringify(ordered)})`);
ok(/sortStopsByTime\(day\.stops\)\.map/.test(sheet), "the plan bubble renders each day through sortStopsByTime");

if (fails.length) {
  for (const f of fails) console.error("test-planner-imessage: FAIL: " + f);
  process.exit(1);
}
console.log(`test-planner-imessage: OK, ${n} assertions (offer rendered for real: one message, wand points, dock steps aside; sheet: blue/gray tailed bubbles, Santa avatar, typing dots, no option pills, plan as one text bubble)`);
