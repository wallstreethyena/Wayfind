#!/usr/bin/env node
// Locks the home page's seasonal sky and the Valentine's LOVE poster lead
// (owner 2026-12-29, voice call): "make sure that we got that [fireworks]
// background in there with the animations and the firework", "the fireworks is
// going to last until January 1st and then goes away", then "I want the
// background to switch to the Valentine's page, and I want the Valentine's,
// the love place card to be moved closer to the left".
//
// What must stay true:
//   1. Dates, US Eastern: New Year's fireworks from the instant the Christmas
//      backdrop ends through Jan 1 (off at 2027-01-02 00:00 ET), Valentine's
//      from that same instant through Feb 14 (off at 2027-02-15 00:00 ET),
//      then nothing. Never two seasons at once, never Christmas and a home
//      season together.
//   2. Browser clock, after load: the loader is the only thing on the page's
//      first load, it decides in the browser (no server output to go stale),
//      waits for the page to load, re-arms for the next boundary and rechecks
//      when the tab comes back; the art is a lazy chunk (next/dynamic, ssr:false).
//   3. Behind the page: one fixed layer at z-index -1, pointer-events none,
//      aria-hidden, off on screens that own a theme and while Christmas is on.
//   4. Reduced motion: no fireworks canvas, no rising hearts, no twinkle; the
//      sky and the wallpaper stay.
//   5. Readable: every word the home page puts on the sky keeps 4.5:1 contrast
//      against the brightest point of each sky. On the Valentine's sky the greys
//      give way to the Valentine's page's own text colors.
//   6. The LOVE poster (Date Night) is the first card Jan 2 through Feb 14, in
//      every daypart, and only then; nothing is dropped or duplicated.
//   7. The Valentine's sky IS the Valentine's page's background (owner
//      2027-01-02: "should match ... same animations, same everything"): the
//      same sky, wallpaper, strength, string of hearts and floating hearts, all
//      read from one source (lib/holidayThemes.js, lib/valentinesHearts.js).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { HOME_NYE_STARTS_AT, HOME_NYE_ENDS_AT, HOME_VALENTINES_STARTS_AT, HOME_VALENTINES_ENDS_AT, HOME_SEASONS, homeSeasonAt, nextHomeSeasonChangeMs } from "../lib/homeSeasonBackdrop.js";
import { homeSeasonCss, HOME_SEASON_GATE, HOME_FIREWORKS_REPLAY_S } from "../lib/homeSeasonArt.js";
import { VALENTINES_HEARTS_CSS, VALENTINES_HEART_COUNT } from "../lib/valentinesHearts.js";
import { HOLIDAY_THEMES, holidayThemeCss } from "../lib/holidayThemes.js";
import { CHRISTMAS_BG_ENDS_AT_MS, christmasBackdropActive, christmasSvgUrl } from "../lib/christmasBackdrop.js";
import { SNOWMAN_ENDS_AT_MS } from "../lib/snowmanSeason.js";
import { DAYPART_IDS, orderFor, valentinesLeads, newYearLeads } from "../lib/dayparts.js";
import { RAILS } from "../lib/rails.js";
import { railOnPosterTrack } from "../lib/posterSeasons.js";

const root = fileURLToPath(new URL("..", import.meta.url));
let failures = 0;
let checks = 0;
const ok = (cond, msg) => { checks += 1; if (!cond) { failures += 1; console.error("FAIL: " + msg); } };
const code = (rel) => readFileSync(path.join(root, rel), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/(^|[^:\\])\/\/.*$/gm, "$1");
const raw = (rel) => readFileSync(path.join(root, rel), "utf8");

// 1. The windows, at the exact Eastern instants (and the same instants in UTC).
const at = (iso) => homeSeasonAt(new Date(iso));
ok(at("2026-12-25T23:59:59-05:00") === null, "nothing on Christmas Day itself: the Christmas backdrop owns it");
ok(at("2026-12-26T00:00:00-05:00") === "nye", "New Year's sky on at Dec 26 00:00 ET");
ok(at("2026-12-29T12:00:00-05:00") === "nye", "New Year's sky on Dec 29 (today)");
ok(at("2026-12-31T23:59:59-05:00") === "nye" && at("2027-01-01T00:00:00-05:00") === "nye", "fireworks through midnight on New Year's Eve");
ok(at("2027-01-01T23:59:59-05:00") === "nye", "fireworks through the end of Jan 1 ET");
ok(at("2027-01-02T04:59:59Z") === "nye" && at("2027-01-02T05:00:00Z") === "valentines", "the switch is 05:00 UTC, which is midnight EST");
ok(at("2027-01-02T00:00:00-05:00") === "valentines", "Valentine's sky on at Jan 2 00:00 ET");
ok(at("2027-02-14T23:59:59-05:00") === "valentines", "Valentine's sky through the end of Feb 14 ET");
ok(at("2027-02-15T00:00:00-05:00") === null, "nothing from Feb 15 00:00 ET");
ok(at("2027-06-15T12:00:00-04:00") === null && at("2026-12-01T12:00:00-05:00") === null, "nothing in June or early December");
ok(homeSeasonAt("not a date") === null && homeSeasonAt(NaN) === null, "an invalid date is off");
ok(Date.parse(HOME_NYE_STARTS_AT) === CHRISTMAS_BG_ENDS_AT_MS, "the New Year's sky starts at the exact instant the Christmas backdrop ends (never both, never a gap)");
ok(!christmasBackdropActive(new Date("2026-12-29T12:00:00-05:00")), "the Christmas backdrop is off on Dec 29");
ok(christmasBackdropActive(new Date("2026-12-25T23:59:59-05:00")) && homeSeasonAt(new Date("2026-12-25T23:59:59-05:00")) === null, "while Christmas is on, no home season");
ok(Date.parse(HOME_NYE_ENDS_AT) === Date.parse("2027-01-02T00:00:00-05:00") && SNOWMAN_ENDS_AT_MS < Date.parse(HOME_NYE_ENDS_AT), "the fireworks stay through New Year's Day; the snowman is already gone");
ok(HOME_VALENTINES_STARTS_AT === HOME_NYE_ENDS_AT, "Valentine's starts the instant the fireworks end");
ok(HOME_VALENTINES_ENDS_AT === "2027-02-15T00:00:00-05:00", "Valentine's ends at Feb 15 00:00 EST");
ok(HOME_SEASONS.length === 2 && HOME_SEASONS[0].endMs <= HOME_SEASONS[1].startMs, "two windows, in order, never overlapping");
ok(nextHomeSeasonChangeMs(new Date("2026-12-29T12:00:00-05:00")) === Date.parse("2027-01-02T00:00:00-05:00"), "in the New Year's window the next change is Jan 2 00:00 ET");
ok(nextHomeSeasonChangeMs(new Date("2027-01-20T12:00:00-05:00")) === Date.parse("2027-02-15T00:00:00-05:00"), "in the Valentine's window the next change is Feb 15 00:00 ET");
ok(nextHomeSeasonChangeMs(new Date("2027-02-15T00:00:00-05:00")) === null, "after Valentine's no change is left");

// 2. Browser clock, after load, lazy art.
const loader = code("app/components/HomeSeasonBackdropLoader.js");
ok(/^\s*["']use client["']/.test(raw("app/components/HomeSeasonBackdropLoader.js")), "the loader is a client component");
ok(/dynamic\(\s*\(\)\s*=>\s*import\(\s*["']\.\/HomeSeasonBackdrop\.js["']\s*\)\s*,\s*\{\s*ssr:\s*false\s*\}\s*\)/.test(loader), "the art loads lazily, never on the server (next/dynamic, ssr:false)");
ok(/from\s+["']\.\.\/\.\.\/lib\/homeSeasonBackdrop\.js["']/.test(loader) && !/homeSeasonArt|newYearsBackdrop|valentinesDoodles|holidayThemes|NewYearsFireworks/.test(loader), "the loader imports only the tiny clock, none of the art");
ok(/useState\(null\)/.test(loader) && /homeSeasonAt\(Date\.now\(\)\)/.test(loader), "the season starts unknown and is read from the browser's clock");
ok(/readyState\s*===\s*["']complete["']/.test(loader) && /addEventListener\(\s*["']load["']/.test(loader), "the loader waits for the page to load");
ok(/nextHomeSeasonChangeMs\(/.test(loader) && /setTimeout\(arm/.test(loader) && /2147483647/.test(loader), "an open tab re-arms for the next boundary under the setTimeout ceiling");
ok(/document\.addEventListener\(\s*["']visibilitychange["']\s*,\s*onVisible\s*\)/.test(loader) && /visibilityState\s*===\s*["']visible["'][^;]*arm\(\)/.test(loader), "the loader rechecks when the tab comes back into view");
for (const page of ["app/page.js", "app/start/page.js"]) {
  const src = code(page);
  ok(/import\s+HomeSeasonBackdropLoader\s+from\s+["'][./]+components\/HomeSeasonBackdropLoader["']/.test(src) && /<HomeSeasonBackdropLoader\s*\/>/.test(src), page + " mounts the loader");
  ok(!/HomeSeasonBackdrop["'.]/.test(src.replace(/HomeSeasonBackdropLoader/g, "")), page + " never imports the art directly (it would land in first load JS)");
}

// 3. Behind the page, decorative, off where a page owns its theme.
const comp = code("app/components/HomeSeasonBackdrop.js");
for (const season of ["nye", "valentines"]) {
  const css = homeSeasonCss(season);
  ok(css.length > 0, season + ": has a stylesheet");
  const layer = css.match(new RegExp(HOME_SEASON_GATE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + " \\.wf-hs-bg\\{([^}]*)\\}"))?.[1] || "";
  ok(/position:fixed/.test(layer) && /z-index:-1/.test(layer) && /pointer-events:none/.test(layer) && /inset:0/.test(layer), season + ": one fixed full screen layer behind the page that lets every tap through");
  ok(/^\.wf-hs-bg\{display:none\}/m.test(css), season + ": the layer is hidden unless the gate matches");
  ok(css.includes(`.wf-hs-bg[data-season="${season}"]`), season + ": paints only its own season");
}
ok(homeSeasonCss("christmas") === "" && homeSeasonCss(null) === "", "no stylesheet for anything that is not a home season");
ok(HOME_SEASON_GATE.includes(':not([data-wf-xmas="on"])') && HOME_SEASON_GATE.includes(":not(:has([data-wf-own-theme]))"), "off while the Christmas backdrop is on and on screens that own a theme (the home map)");
ok(/aria-hidden="true"/.test(comp) && /createPortal\(/.test(comp) && /document\.body/.test(comp), "the layer is aria-hidden and sits straight on <body>");
ok(/<NewYearsFireworks className="wf-hs-fireworks" replayAfter=\{HOME_FIREWORKS_REPLAY_S\}/.test(comp) && HOME_FIREWORKS_REPLAY_S >= 8, "the New Year's sky reuses the New Year's page fireworks, replayed with a pause between shows");
const fw = code("app/components/NewYearsFireworks.js");
ok(/replayAfter\s*=\s*0/.test(fw) && /clearTimeout\(replayTimer\)/.test(fw) && /document\.hidden/.test(fw), "fireworks replay is opt in, cleaned up on unmount, and a hidden tab still stops the show");
ok(/<NewYearsFireworks\s*\/>/.test(code("app/new-years-in-florida/page.js")), "the New Year's page keeps its one opening show (no replay)");

// 4. Reduced motion.
ok(/useState\(false\)/.test(comp) && /prefers-reduced-motion: reduce/.test(comp) && /motionOk \? <NewYearsFireworks/.test(comp.replace(/season === "nye" && /g, "")), "no fireworks canvas until the browser says motion is fine, none with reduced motion");
ok(/season === "valentines" && motionOk \?/.test(comp), "no rising hearts with reduced motion");
ok(/\(prefers-reduced-motion:\s*reduce\)/.test(fw) && /motion\.matches/.test(fw), "the fireworks component itself still stops for reduced motion");
{
  const nye = homeSeasonCss("nye");
  const val = homeSeasonCss("valentines");
  const nyeRm = nye.match(/@media\(prefers-reduced-motion:reduce\)\{([\s\S]*)\}$/m)?.[1] || "";
  ok(/\.wf-hs-fireworks\{display:none !important\}/.test(nyeRm) && /\.wf-hs-sparkles\{animation:none !important\}/.test(nyeRm), "New Year's CSS: reduced motion hides the canvas and stops the twinkle");
  ok(/@media\(prefers-reduced-motion:reduce\)\{\.wf-vh\{display:none !important\}\}/.test(val) && /@media\(prefers-reduced-motion:reduce\)\{\.wf-vh\{display:none !important\}\}/.test(holidayThemeCss("valentines")), "reduced motion hides the floating hearts on the home page and on the Valentine's page");
  ok(/\.wf-hs-tile\{background-image:url\("data:image\/svg\+xml,/.test(nye) && /\.wf-hs-tile\{background-image:url\("data:image\/svg\+xml,/.test(val), "the still wallpaper stays for everyone");
  ok(VALENTINES_HEART_COUNT >= 6 && VALENTINES_HEART_COUNT <= 12, "a handful of hearts, not a blizzard");
}

// 5. Contrast of the home page's grey words against the brightest point of each sky.
const hex = (h) => { const m = /^#([0-9a-f]{6})$/i.exec(h); return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : null; };
const lin = (c) => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const blend = (top, alpha, under) => top.map((c, i) => Math.round(c * alpha + under[i] * (1 - alpha)));
const kit = raw("app/components/kit.js");
const kitColor = (k) => kit.match(new RegExp(`\\b${k}:\\s*"(#[0-9A-Fa-f]{6})"`))?.[1];
const itCss = raw("app/preview/insider-tips/insiderTips.css");
const itVar = (k) => itCss.match(new RegExp(`--it-${k}:(#[0-9A-Fa-f]{6})`))?.[1];
const homeGreys = { "C.muted": kitColor("muted"), "C.text": kitColor("text"), "C.light": kitColor("light"), "nav tab grey": "#8A96AE", "destination grey": "#94A1BC" };
const startGreys = { "--it-text": itVar("text"), "--it-soft": itVar("soft") };
ok(Object.values(homeGreys).every(Boolean) && Object.values(startGreys).every(Boolean), "read the home page's own text colors from app/components/kit.js and insiderTips.css");
ok(new RegExp(`\\.wf-navtab\\{[^}]*color:#8A96AE`).test(raw("app/components/css.js")) && /\.wf-dest\{[^}]*color:#94A1BC/.test(raw("app/components/css.js")), "the nav tab and destination greys checked here are the ones the home page uses");
const VAL = HOLIDAY_THEMES.valentines;
const valCss = homeSeasonCss("valentines");
// The brightest point of the Valentine's page's own sky: the first stop of its glow.
const valBrightest = hex(VAL.bg.match(/#[0-9A-Fa-f]{6}/)[0]);
const valSky = [valBrightest, hex(VAL.base)];
const nyeBrightest = blend([233, 194, 122], 0.08, [0, 0, 0]);
for (const [name, color] of Object.entries({ ...homeGreys, ...startGreys })) {
  ok(contrast(hex(color), nyeBrightest) >= 4.5, `${name} ${color} reads on the New Year's sky`);
}
// On the Valentine's sky: the whites stay, every grey is lifted to the theme's text colors.
for (const [name, color] of Object.entries({ "C.text": homeGreys["C.text"], "C.light": homeGreys["C.light"], "--it-text": startGreys["--it-text"], "theme muted": VAL.muted, "theme soft": VAL.soft, "theme accent": VAL.accent })) {
  const worst = Math.min(...valSky.map((k) => contrast(hex(color), k)));
  ok(worst >= 4.5, `${name} ${color} reads on the Valentine's sky (worst ${worst.toFixed(2)}:1, needs 4.5)`);
}
ok(valCss.includes(`.it-page{--it-soft:${VAL.muted};--it-faint:${VAL.soft}}`), "the visitor homepage's greys wear the Valentine's page's text colors");
ok(valCss.includes(`.it-kicker{color:${VAL.accent}}`), "the visitor homepage's orange label wears the theme's accent on the sky");
const lifted = valCss.match(new RegExp(`([^{}]+)\\{color:${VAL.muted} !important;opacity:1 !important\\}`))?.[1] || "";
for (const sel of [".wf-navtab:not(.is-on)", ".wf-dest", ".wf-weather-button span", ".wf8-mhd", ".wf-rail-deck", 'aria-label="This week in Florida"', 'aria-label="Read the local edit"', ".wf-home-foot :is(a,button)"]) ok(lifted.includes(sel), `the app home's words on the sky wear the Valentine's page's text color: ${sel}`);
ok(lifted.split(",\n").every((l) => l.trim().startsWith(HOME_SEASON_GATE)), "every lifted word is inside the season gate");
for (const [file, hook] of [["app/home.js", 'className="wf-home-foot"'], ["app/home.js", 'className="wf-weather-button"'], ["app/components/RailHeading.js", "wf-rail-deck"], ["app/components/ThisWeekEvents.js", 'aria-label="This week in Florida"'], ["app/components/LocalEdit.js", 'aria-label="Read the local edit"']]) ok(raw(file).includes(hook), `${file} still has the hook ${hook} the lifted colors hang on`);
// The sky must not be painted over. Every page wrapper that holds a home
// surface and paints its own background has to be cleared while a season is on.
// Found by reading the roots the two home pages actually render, not a list.
{
  const homeSrc = readFileSync(path.join(root, "app/home.js"), "utf8");
  const shellRoots = [...homeSrc.matchAll(/className="([^"]+)"\s+style=\{(?:shell|\{\s*\.\.\.wrap)/g)].map((m) => m[1].split(/\s+/)[0]);
  ok(shellRoots.includes("wf-xmas-canvas") && shellRoots.includes("wf-shell"), "the probe finds the app shell's two painted roots in app/home.js");
  for (const season of ["nye", "valentines"]) {
    const css = homeSeasonCss(season);
    const cleared = [...css.matchAll(/([^{}]+)\{background-color:transparent !important;background-image:none !important\}/g)].map((m) => m[1]).join(",");
    for (const cls of [...new Set(shellRoots), "it-page"]) {
      ok(cleared.includes(`${HOME_SEASON_GATE} .${cls}`), `${season}: .${cls} (a painted home root) is cleared so the sky shows through`);
    }
    ok(cleared.includes(`${HOME_SEASON_GATE} body`), `${season}: body is cleared`);
  }
}
// Control: the home page's own greys would fail on this sky, so the check can fail.
ok(contrast(hex("#8A96AE"), valBrightest) < 4.5 && contrast(hex(homeGreys["C.muted"]), valBrightest) < 4.5, "control: the home page's untouched greys are too dim for the Valentine's sky (the check can fail)");

// 7. The same background as the Valentine's page, from the same source.
{
  const pageCss = holidayThemeCss("valentines");
  const tile = `background-image:${christmasSvgUrl(VAL.doodles)};background-size:${VAL.doodleTile};opacity:${VAL.doodleOpacity}`;
  ok(valCss.includes(`{background:${VAL.bg}}`) && pageCss.includes(`background:${VAL.bg}}`), "same sky: both paint the theme's own gradient, at full strength");
  ok(valCss.includes(tile) && pageCss.includes(tile), "same wallpaper: same drawing, same size, same strength");
  ok(valCss.includes(VALENTINES_HEARTS_CSS) && pageCss.includes(VALENTINES_HEARTS_CSS), "same animation: both carry the one floating hearts stylesheet");
  const page = code("app/components/HolidayPage.js");
  ok(VAL.hearts === true && /art\.hearts \? <ValentinesHearts \/> : null/.test(page) && /season === "valentines" && motionOk \? <ValentinesHearts \/> : null/.test(comp), "both draw the one ValentinesHearts layer");
  ok(valCss.includes(christmasSvgUrl(VAL.headerGarland)) && pageCss.includes(christmasSvgUrl(VAL.garland)), "both hang the string of hearts");
  const art = (svg) => ({ fills: [...svg.matchAll(/<g fill="(#[0-9A-F]{6})"/g)].map((m) => m[1]).join(), hearts: [...svg.matchAll(/translate\(([\d.]+) \d+\) rotate\((-?\d+)\) scale\(([\d.]+)\)/g)].map((m) => m.slice(1).join()).join(";") });
  ok(art(VAL.garland).hearts.split(";").length === 9 && JSON.stringify(art(VAL.garland)) === JSON.stringify(art(VAL.headerGarland)), "the home page's string has the same hearts, colors, sizes and spacing; it only hangs higher");
  const src = code("lib/homeSeasonArt.js");
  const valSrc = src.slice(src.indexOf("const VALENTINES_CSS"));
  ok(valSrc.length > 200 && !/#[0-9A-Fa-f]{6}\b|rgba\(/.test(valSrc.slice(0, valSrc.indexOf("export function"))), "the home page keeps no Valentine's colors of its own to drift");
}

// 6. The LOVE poster leads Jan 2 through Feb 14.
const ids = RAILS.map((r) => r.id);
const byId = new Map(RAILS.map((r) => [r.id, r]));
ok(ids.includes("datenight"), "the Date Night (LOVE) poster exists");
for (const band of DAYPART_IDS) {
  for (const d of ["2027-01-02", "2027-01-20", "2027-02-14", "2028-01-02", "2028-02-14"]) {
    const o = orderFor(band, ids, d);
    const track = o.filter((id) => railOnPosterTrack(byId.get(id), d));
    ok(o[0] === "datenight" && track[0] === "datenight", `${band} ${d}: the LOVE poster is the first card (got ${track.slice(0, 3).join(", ")})`);
    ok(new Set(o).size === ids.length && o.length === ids.length, `${band} ${d}: nothing dropped or duplicated`);
  }
  for (const d of ["2027-01-01", "2027-02-15", "2027-07-04", "2026-12-29"]) {
    ok(orderFor(band, ids, d)[0] !== "datenight", `${band} ${d}: the LOVE poster does not lead outside Jan 2 to Feb 14`);
  }
  ok(orderFor(band, ids, "2026-12-29")[0] === "newyear", `${band} Dec 29: New Year's still leads`);
  ok(orderFor(band, ids)[0] !== "datenight", `${band}: with no date the static order is unchanged`);
}
ok(valentinesLeads("2027-01-02") && valentinesLeads("2027-02-14") && !valentinesLeads("2027-01-01") && !valentinesLeads("2027-02-15") && !newYearLeads("2027-01-02"), "valentinesLeads is Jan 2 through Feb 14 and never overlaps New Year's");
for (const bad of [undefined, null, "", "garbage", "2027-1-02"]) ok(!valentinesLeads(bad), `invalid date ${String(bad)} never promotes the LOVE poster`);
const rail = code("app/components/DaypartRail.js");
ok(/const base = orderFor\(daypart, rails\.map\(\(r\) => r\.id\), siteDay\)/.test(rail) && /sponsor \? \[sponsor\.id, \.\.\.base\] : base/.test(rail), "DaypartRail draws the dated order (LOVE poster first), with a paid sponsor tile, when there is one, keeping its slot in front");

if (failures) {
  console.error(`test-home-season-backdrop: ${failures} of ${checks} checks failed`);
  process.exit(1);
}
console.log(`test-home-season-backdrop: OK (${checks} checks: New Year's Dec 26 to Jan 1 ET, Valentine's Jan 2 to Feb 14 ET, browser clock after load, behind the page, reduced motion, contrast with a failing control, LOVE poster first in every daypart)`);
