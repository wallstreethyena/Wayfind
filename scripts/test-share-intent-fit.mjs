// Real sheet geometry without a page-wide box-sizing reset. visualViewport
// events model keyboard movement; this is not native Safari keyboard emulation.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { launchChromium, resolvePlaywright } from "./lib/synthetic/chromium.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const modules = new Map();
function compile(file) {
  const id = path.relative(root, file);
  if (modules.has(id)) return id;
  modules.set(id, "");
  const code = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText.replace(/require\("([^\"]+)"\)/g, (call, specifier) => {
    // Native-only dynamic imports fail if invoked, rather than being stubbed.
    if (!specifier.startsWith(".")) return call;
    let dep = path.resolve(path.dirname(file), specifier);
    if (!existsSync(dep)) dep += ".js";
    return `require(${JSON.stringify(compile(dep))})`;
  });
  modules.set(id, code);
  return id;
}
const entry = compile(path.join(root, "app/components/shareIntentSheet.js"));
const bundle = `window.process={env:{NODE_ENV:"test",NEXT_PUBLIC_SITE_URL:"https://www.gowayfind.com"}};
const modules={${[...modules].map(([id, code]) => `${JSON.stringify(id)}:(module,exports,require)=>{${code}\n}`).join(",")}};
const cache={};function require(id){if(!cache[id]){const m=cache[id]={exports:{}};modules[id](m,m.exports,require)}return cache[id].exports}
window.askShareIntent=require(${JSON.stringify(entry)}).askShareIntent;`;
const executablePath = process.argv.find(arg => arg.startsWith("--browser="))?.slice(10);
const browser = executablePath
  ? await (await resolvePlaywright()).launch({ executablePath, args: ["--no-sandbox"] })
  : await launchChromium({ args: ["--no-sandbox"] });
if (!browser) {
  // The existing GitHub guards workflow installs Chromium before this suite.
  if (process.argv.includes("--require-browser") || process.env.GITHUB_ACTIONS === "true") {
    throw new Error("Share-sheet geometry requires Chromium");
  }
  console.log("test-share-intent-fit: NOT VERIFIED — Chromium unavailable; required rendered CI check must run");
  process.exit(0);
}
let assertions = 0;
const ok = (condition, message) => { assertions++; assert.ok(condition, message); };
try {
  for (const width of [320, 390, 430, 768, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.route("**/*", route => route.fulfill({ contentType: "text/html", body:
      '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font-family:Arial,sans-serif;background:#080c12}button,input{font-family:inherit}</style><button id="opener">Share place</button>' }));
    await page.goto("https://fixture.wayfind.test/");
    await page.addScriptTag({ content: bundle });
    await page.evaluate(() => {
      const vv = new EventTarget();
      Object.assign(vv, { width: innerWidth, height: innerHeight, offsetTop: 0, offsetLeft: 0 });
      const listeners = { resize: new Set(), scroll: new Set() };
      const add = vv.addEventListener.bind(vv), remove = vv.removeEventListener.bind(vv);
      vv.addEventListener = (type, fn) => { listeners[type]?.add(fn); add(type, fn); };
      vv.removeEventListener = (type, fn) => { listeners[type]?.delete(fn); remove(type, fn); };
      window.viewportListeners = listeners;
      Object.defineProperty(window, "visualViewport", { configurable: true, value: vv });
      window.plainShares = 0;
      window.openInvite = () => {
        document.getElementById("opener").focus();
        window.askShareIntent({ name: "St. Petersburg Halloween Bar Crawl", city: "St. Petersburg",
          onPlain: () => { window.plainShares++; }, onInvite: () => true });
      };
      window.openInvite();
    });
    ok(await page.evaluate(() => innerWidth) === width, `${width}: achieved viewport width`);
    await page.getByRole("button", { name: "Just share it", exact: true }).click();
    ok(await page.evaluate(() => window.plainShares === 1 && !document.getElementById("wf-share-intent")), `${width}: plain sharing closes sheet`);
    await page.evaluate(() => window.openInvite());
    await page.getByRole("button", { name: /I’m asking someone out/ }).click();
    await page.getByRole("textbox").fill("Alexandria");
    for (const [stage, height, offsetTop, event] of [
      ["keyboard closed", 844, 0, "resize"], ["keyboard open", 380, 40, "resize"],
      ["Safari viewport panned", 380, 200, "scroll"], ["short visible window", 200, 20, "resize"],
      ["keyboard dismissed", 844, 0, "resize"],
    ]) {
      await page.evaluate(({ height, offsetTop, event }) => {
        Object.assign(window.visualViewport, { height, offsetTop });
        window.visualViewport.dispatchEvent(new Event(event));
      }, { height, offsetTop, event });
      const m = await page.evaluate(() => {
        const card = document.getElementById("wf-share-intent").lastElementChild;
        const input = card.querySelector("input"), cr = card.getBoundingClientRect(), ir = input.getBoundingClientRect();
        const vv = window.visualViewport;
        return { top: cr.top, bottom: cr.bottom, left: cr.left, right: cr.right,
          inputLeft: ir.left, inputRight: ir.right, inputWidth: ir.width,
          overflow: card.scrollWidth - card.clientWidth, buttons: card.querySelectorAll("button").length,
          font: parseFloat(getComputedStyle(input).fontSize),
          vvTop: vv.offsetTop, vvBottom: vv.offsetTop + vv.height, vvWidth: vv.width };
      });
      ok(m.buttons === 2 && m.inputWidth > 100, `${width}/${stage}: real invite controls rendered`);
      ok(m.left >= -1 && m.right <= m.vvWidth + 1, `${width}/${stage}: panel fits horizontally`);
      ok(m.inputLeft >= m.left + 17 && m.inputRight <= m.right - 17 && m.overflow <= 1,
        `${width}/${stage}: name field stays within both panel gutters (${JSON.stringify(m)})`);
      ok(m.top >= m.vvTop - 1 && m.bottom <= m.vvBottom + 1, `${width}/${stage}: panel fits visible height (${m.top}..${m.bottom})`);
      ok(m.font >= 16, `${width}/${stage}: input avoids iOS focus zoom`);
      await page.getByRole("button", { name: /Skip —/ }).scrollIntoViewIfNeeded();
      ok(await page.getByRole("button", { name: /Skip —/ }).evaluate(el => {
        const r = el.getBoundingClientRect(), vv = window.visualViewport;
        return r.top >= vv.offsetTop - 1 && r.bottom <= vv.offsetTop + vv.height + 1;
      }), `${width}/${stage}: final action is reachable`);
    }
    await page.keyboard.press("Escape");
    ok(await page.evaluate(() => !document.getElementById("wf-share-intent") && document.activeElement.id === "opener"), `${width}: closing restores focus`);
    ok(await page.evaluate(() => Object.values(window.viewportListeners).every(set => set.size === 0)), `${width}: viewport listeners cleaned up`);
    // ── Group Vote layout (owner artwork 2026-12-08, "Less chat. More plans."):
    // the poster with the real wordmark file, one big button and the share row.
    await page.route("**/brand/wayfind/**", route => route.fulfill({ contentType: "image/png",
      body: readFileSync(new URL("../public" + new URL(route.request().url()).pathname, import.meta.url)) }));
    await page.route("**/api/og/hero?**", route => route.fulfill({ contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#264653"/></svg>' }));
    const openGroup = (id) => page.evaluate((placeId) => {
      window.process.env.NEXT_PUBLIC_GROUP_PLANS_ENABLED = "1";
      document.getElementById("opener").focus();
      window.askShareIntent({ name: "Owen’s Fish Camp and Oyster Bar of Sarasota", city: "Sarasota", id: placeId, kind: placeId ? ["restaurant"] : "",
        onPlain: () => { window.plainShares++; }, onInvite: () => true });
    }, id);
    const PLACE = "ChIJfixturePlace0000001";
    await openGroup(PLACE);
    await page.waitForFunction(() => { const i = [...document.querySelectorAll("#wf-share-intent img")]; return i.length === 2 && i.every((n) => n.complete && n.naturalWidth > 0); });
    const g = await page.evaluate(() => {
      const card = document.getElementById("wf-share-intent").lastElementChild, cr = card.getBoundingClientRect();
      const box = (n) => { const r = n.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height }; };
      const buttons = [...card.querySelectorAll("button")], stage = card.querySelector("[data-share-poster]");
      const logo = card.querySelector('img[src^="/brand/wayfind/"]');
      const clipped = (n) => n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 1;
      return { card: box(card), overflow: card.scrollWidth - card.clientWidth, scrolls: card.scrollHeight - card.clientHeight,
        start: box(card.querySelector("[data-share-group-start]")), stage: box(stage),
        logo: logo ? { ...box(logo), src: logo.getAttribute("src"), alt: logo.alt, ratio: logo.naturalWidth / logo.naturalHeight } : null,
        inside: [...stage.children].every((n) => { const r = n.getBoundingClientRect(); return r.left >= cr.left - 1 && r.right <= cr.right + 1; }),
        icons: stage.querySelectorAll("svg").length,
        pickClipped: clipped(stage.lastElementChild), pickText: stage.lastElementChild.textContent,
        sideTitles: [...stage.children].slice(0, 2).map((c) => ({ text: c.children[1].textContent, lines: Math.round(c.children[1].offsetHeight / parseFloat(getComputedStyle(c.children[1]).lineHeight)) })),
        // every word on a side card sits in the part the orange card does not cover
        sideClear: (() => { const pr = stage.lastElementChild.getBoundingClientRect(); return [...stage.children].slice(0, 2).every((c, i) => [c.children[1], c.children[2].firstElementChild].every((n) => { const r = document.createRange(); r.selectNodeContents(n); const t = r.getBoundingClientRect(); return i === 0 ? t.right <= pr.left + 1 : t.left >= pr.right - 1; })); })(),
        tiles: buttons.slice(1).map((b) => ({ ...box(b), text: b.textContent })), count: buttons.length,
        thumb: (() => { const t = [...card.querySelectorAll("img")].find((i) => i !== logo); return t && t.naturalWidth > 0 ? box(t) : null; })(),
        focus: document.activeElement && document.activeElement.textContent, text: card.textContent, vw: innerWidth, vh: innerHeight };
    });
    ok(g.count === 4 && /Less chat\.More plans\./.test(g.text) && /Pick your spots\. Let the group decide\./.test(g.text) && /One link\. Everyone gets a say\./.test(g.text), `${width}: the Group Vote poster rendered (${g.count} buttons)`);
    ok(g.logo && g.logo.src === "/brand/wayfind/derived/wayfind-logo-white-og.png" && g.logo.alt === "Wayfind" && g.logo.height >= 20 && Math.abs(g.logo.width / g.logo.height - g.logo.ratio) < 0.05,
      `${width}: the real Wayfind wordmark file is shown, loaded and not stretched (${JSON.stringify(g.logo)})`);
    ok(g.card.left >= -1 && g.card.right <= g.vw + 1 && g.overflow <= 1, `${width}: Group Vote sheet fits horizontally (${JSON.stringify(g.card)})`);
    ok(g.card.top >= -1 && g.card.bottom <= g.vh + 1 && g.scrolls <= 1, `${width}: Group Vote sheet fits an 844px tall phone without scrolling (${JSON.stringify(g.card)}, scroll ${g.scrolls})`);
    ok(g.start.width >= 200 && g.start.height >= 48 && g.start.left >= g.card.left && g.start.right <= g.card.right, `${width}: Start a group vote is a big, fully visible button (${JSON.stringify(g.start)})`);
    ok(g.inside && g.icons === 4 && !g.pickClipped && /Dinner\.Good food\. Better company\.THE GROUP PICK/.test(g.pickText), `${width}: the three sample cards stay inside the sheet, with icons, and the orange card's words are not cut off (${g.pickText})`);
    ok(g.sideTitles.length === 2 && g.sideTitles[0].text === "Live music" && g.sideTitles[1].text === "Rooftop drinks" && g.sideTitles.every((t) => t.lines <= 2), `${width}: side card titles read in full (${JSON.stringify(g.sideTitles)})`);
    ok(g.sideClear, `${width}: no side card word is hidden behind the orange card`);
    ok(g.start.top >= g.stage.bottom - 1, `${width}: the cards never cover the button`);
    ok(g.tiles.length === 3 && g.tiles.every((t) => t.height >= 54 && t.width >= 54 && t.left >= g.card.left && t.right <= g.card.right && t.top >= g.start.bottom),
      `${width}: three share tiles, each a full tap target under the button (${JSON.stringify(g.tiles)})`);
    ok(g.thumb && g.thumb.left >= g.card.left && g.thumb.width >= 48, `${width}: the share preview thumbnail sits in the row (${JSON.stringify(g.thumb)})`);
    ok(g.focus === "Just share it↗︎", `${width}: the plain share keeps first focus (${g.focus})`);
    if (process.env.WF_SHARE_SHEET_SHOT) await page.screenshot({ path: `${process.env.WF_SHARE_SHEET_SHOT}-${width}.png` });
    const before = await page.evaluate(() => window.plainShares);
    await page.getByRole("button", { name: "Just share it", exact: true }).click();
    ok(await page.evaluate((n) => window.plainShares === n + 1 && !document.getElementById("wf-share-intent"), before), `${width}: Group Vote layout still shares in one tap`);
    await openGroup(PLACE);
    await page.getByRole("button", { name: "I’m asking someone out", exact: true }).click();
    ok(await page.evaluate(() => /Who are you asking\?/.test(document.getElementById("wf-share-intent").textContent)), `${width}: the date invite opens from its tile`);
    await page.keyboard.press("Escape");
    await openGroup(PLACE);
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    ok(await page.evaluate(() => !document.getElementById("wf-share-intent")), `${width}: Cancel closes the Group Vote layout`);
    await openGroup(PLACE);
    await page.getByRole("button", { name: "Start a group vote", exact: true }).click();
    await page.waitForURL(/\/group-plans\/new\?/);
    ok(new URL(page.url()).searchParams.get("place") === PLACE, `${width}: Start a group vote opens the vote on the shared place (${page.url()})`);
    ok(errors.length === 0, `${width}: no browser errors: ${errors.join(", ")}`);
    await page.close();
  }
} finally { await browser.close(); }
console.log(`test-share-intent-fit: OK — ${assertions} assertions at 320/390/430/768/1440px; keyboard resize, pan, short height, dismissal and cleanup; Group Vote poster with the real wordmark, sample cards, big button and share tiles`);
