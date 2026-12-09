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
    // ── The deck (owner, 2026-12-09): the poster's three cards are the three
    // real choices. They open stacked, fan out, and slide; the big button
    // follows the front card. Rendered here with the real wordmark file.
    await page.route("**/brand/wayfind/**", route => route.fulfill({ contentType: "image/png",
      body: readFileSync(new URL("../public" + new URL(route.request().url()).pathname, import.meta.url)) }));
    const openGroup = (id) => page.evaluate((placeId) => {
      window.process.env.NEXT_PUBLIC_GROUP_PLANS_ENABLED = "1";
      document.getElementById("opener").focus();
      window.askShareIntent({ name: "Owen’s Fish Camp and Oyster Bar of Sarasota", city: "Sarasota", id: placeId, kind: placeId ? ["restaurant"] : "",
        onPlain: () => { window.plainShares++; }, onInvite: () => true });
      // read in the same task as the open: the deck must START stacked
      return [...document.querySelectorAll("#wf-share-intent [data-deck-card]")].map((c) => c.getAttribute("data-slot"));
    }, id);
    const slots = () => page.evaluate(() => [...document.querySelectorAll("#wf-share-intent [data-deck-card]")].map((c) => c.getAttribute("data-slot")));
    const fanned = () => page.waitForFunction(() => { const c = [...document.querySelectorAll("#wf-share-intent [data-deck-card]")]; return c.length === 3 && c.every((n) => n.getAttribute("data-slot") !== "stack"); });
    // the cards animate; measure only once they have come to rest
    const atRest = async () => { await page.evaluate(() => { window.__deckLast = null; }); await page.waitForTimeout(600); return settled(); };
    const settled = () => page.waitForFunction(() => {
      const c = [...document.querySelectorAll("#wf-share-intent [data-deck-card]")];
      const now = JSON.stringify(c.map((n) => { const r = n.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.width)]; }));
      const same = window.__deckLast === now; window.__deckLast = now; return same;
    }, null, { polling: 120 });
    const PLACE = "ChIJfixturePlace0000001";
    // This page asks for reduced motion: the deck must then sit still.
    await openGroup(PLACE); await fanned();
    ok(await page.evaluate(() => getComputedStyle(document.querySelector("#wf-share-intent [data-deck-card]")).transitionDuration.split(",").every((d) => parseFloat(d) === 0)), `${width}: reduced motion turns the card glide off`);
    await page.keyboard.press("Escape");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const opened = await openGroup(PLACE);
    ok(opened.length === 3 && opened.every((x) => x === "stack"), `${width}: the three cards open as one stack (${opened})`);
    await fanned();
    ok(JSON.stringify(await slots()) === JSON.stringify(["front", "right", "left"]), `${width}: then fan out with Group Vote in front (${await slots()})`);
    await page.waitForFunction(() => { const i = document.querySelector('#wf-share-intent img[src^="/brand/wayfind/"]'); return i && i.complete && i.naturalWidth > 0; });
    await atRest();
    const measure = () => page.evaluate(() => {
      const card = document.getElementById("wf-share-intent").lastElementChild, cr = card.getBoundingClientRect();
      const box = (n) => { const r = n.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height }; };
      const stage = card.querySelector("[data-deck]"), cards = [...stage.querySelectorAll("[data-deck-card]")];
      const front = cards.find((c) => c.getAttribute("data-slot") === "front"), fr = front.getBoundingClientRect();
      const logo = card.querySelector('img[src^="/brand/wayfind/"]'), go = card.querySelector("[data-share-deck-go]");
      const textBox = (n) => { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect(); };
      return { card: box(card), overflow: card.scrollWidth - card.clientWidth, scrolls: card.scrollHeight - card.clientHeight, vw: innerWidth, vh: innerHeight,
        stage: box(stage), go: { ...box(go), text: go.textContent, key: go.getAttribute("data-share-deck-go") },
        logo: logo ? { ...box(logo), src: logo.getAttribute("src"), alt: logo.alt, ratio: logo.naturalWidth / logo.naturalHeight } : null,
        front: { key: front.getAttribute("data-deck-card"), ...box(front), clipped: front.scrollHeight > front.clientHeight + 1 || front.scrollWidth > front.clientWidth + 1,
          lineShown: getComputedStyle(front.querySelector("[data-deck-line]")).display !== "none", footShown: getComputedStyle(front.querySelector("[data-deck-foot]")).display !== "none",
          bg: getComputedStyle(front).backgroundColor, onTop: (() => { const h = document.elementFromPoint(fr.left + fr.width / 2, fr.top + fr.height / 2); return !!h && front.contains(h); })() },
        inside: cards.every((n) => { const r = n.getBoundingClientRect(); return r.left >= cr.left - 1 && r.right <= cr.right + 1; }),
        sides: cards.filter((c) => c !== front).map((c) => { const slot = c.getAttribute("data-slot"), r = c.getBoundingClientRect(), ic = c.querySelector("[data-deck-icon]").getBoundingClientRect();
          const peek = slot === "left" ? fr.left - r.left : r.right - fr.right;
          return { key: c.getAttribute("data-deck-card"), slot, peek: Math.round(peek), behind: Math.round((1 - peek / r.width) * 100),
            iconClear: slot === "left" ? ic.right <= fr.left + 1 : ic.left >= fr.right - 1, iconHit: (() => { const h = document.elementFromPoint(ic.left + ic.width / 2, ic.top + ic.height / 2); return !!h && c.contains(h); })(),
            titleHidden: getComputedStyle(c.querySelector("[data-deck-title]")).display === "none", lineHidden: getComputedStyle(c.querySelector("[data-deck-line]")).display === "none" }; }),
        icons: stage.querySelectorAll("svg").length, pill: card.firstElementChild.lastElementChild.textContent, dotsOn: [...card.querySelectorAll("[data-deck-dot]")].map((d) => d.getAttribute("data-on")).join(""),
        buttons: [...card.querySelectorAll("button")].map((b) => b.getAttribute("aria-label") || b.textContent), focus: document.activeElement && (document.activeElement.getAttribute("aria-label") || document.activeElement.textContent),
        moves: getComputedStyle(front).transitionDuration, text: card.textContent };
    });
    const checkDeck = (g, want) => {
      ok(g.front.key === want.key && g.go.key === want.key && g.go.text.startsWith(want.cta) && g.pill === want.pill && g.dotsOn === want.dots, `${width}: ${want.key} in front; the big button says "${want.cta}", the tag says "${want.pill}" (${JSON.stringify([g.front.key, g.go.text, g.pill, g.dotsOn])})`);
      ok(g.front.onTop && !g.front.clipped && g.front.lineShown && g.front.footShown && g.front.bg === "rgb(255, 122, 26)", `${width}: the ${want.key} card is the orange one on top with all its words showing (${JSON.stringify(g.front)})`);
      // "More stacked together" (owner 2026-12-09): each side card sits mostly BEHIND the
      // front one, showing just a corner with its icon. Red if they drift apart again.
      ok(g.inside && g.sides.length === 2 && g.sides.every((s) => s.behind >= 60 && s.peek >= 24), `${width}: with ${want.key} in front, both side cards are tucked behind it as one deck, each at least 60% covered with a corner showing (${JSON.stringify(g.sides)})`);
      ok(g.sides.every((s) => s.iconClear && s.iconHit && s.titleHidden && s.lineHidden), `${width}: each tucked card shows its icon in the corner and nothing half-hidden (${JSON.stringify(g.sides)})`);
      ok(g.card.left >= -1 && g.card.right <= g.vw + 1 && g.overflow <= 1 && g.card.top >= -1 && g.card.bottom <= g.vh + 1 && g.scrolls <= 1, `${width}: sheet fits an 844px tall phone without scrolling (${JSON.stringify(g.card)}, scroll ${g.scrolls})`);
      ok(g.go.width >= 200 && g.go.height >= 48 && g.go.top >= g.stage.bottom - 1, `${width}: the big button is full size and the cards never cover it (${JSON.stringify(g.go)})`);
    };
    let g = await measure();
    ok(/Less chat\.More plans\./.test(g.text) && g.icons === 3 && JSON.stringify(g.buttons) === JSON.stringify(["Group Vote", "Just share it", "I’m asking someone out", "Start a group vote→︎", "Cancel"]), `${width}: the deck rendered with its three named cards, one big button and Cancel (${JSON.stringify(g.buttons)})`);
    ok(g.logo && g.logo.src === "/brand/wayfind/derived/wayfind-logo-white-og.png" && g.logo.alt === "Wayfind" && g.logo.height >= 20 && Math.abs(g.logo.width / g.logo.height - g.logo.ratio) < 0.05,
      `${width}: the real Wayfind wordmark file is shown, loaded and not stretched (${JSON.stringify(g.logo)})`);
    ok(/^Start a group vote/.test(g.focus), `${width}: the big button has first focus (${g.focus})`);
    ok(/0\.45s/.test(g.moves), `${width}: the cards glide between places (${g.moves})`);
    checkDeck(g, { key: "group", cta: "Start a group vote", pill: "Group Vote", dots: "100" });
    if (process.env.WF_SHARE_SHEET_SHOT) await page.screenshot({ path: `${process.env.WF_SHARE_SHEET_SHOT}-${width}.png` });
    // A real drag across the deck. The mouse sends the same pointer events a finger does.
    const drag = async (dx) => {
      const s = await page.evaluate(() => { const r = document.querySelector("#wf-share-intent [data-deck]").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      await page.mouse.move(s.x - dx / 2, s.y); await page.mouse.down(); await page.mouse.move(s.x, s.y, { steps: 4 }); await page.mouse.move(s.x + dx / 2, s.y, { steps: 4 }); await page.mouse.up();
      await atRest();
    };
    await drag(-140);
    ok(await page.evaluate(() => !!document.getElementById("wf-share-intent")) && (await page.evaluate(() => window.plainShares)) === (await page.evaluate(() => window.plainShares)), `${width}: sliding the deck does not press the card under the finger`);
    g = await measure();
    checkDeck(g, { key: "share", cta: "Share it now", pill: "Quick share", dots: "010" });
    if (process.env.WF_SHARE_SHEET_SHOT) await page.screenshot({ path: `${process.env.WF_SHARE_SHEET_SHOT}-${width}-share.png` });
    await drag(-140);
    g = await measure();
    checkDeck(g, { key: "date", cta: "Write the invite", pill: "Date invite", dots: "001" });
    if (process.env.WF_SHARE_SHEET_SHOT) await page.screenshot({ path: `${process.env.WF_SHARE_SHEET_SHOT}-${width}-date.png` });
    await drag(140);
    g = await measure();
    checkDeck(g, { key: "share", cta: "Share it now", pill: "Quick share", dots: "010" });
    // The big button does what the front card says.
    let before = await page.evaluate(() => window.plainShares);
    await page.getByRole("button", { name: "Share it now", exact: false }).click();
    ok(await page.evaluate((n) => window.plainShares === n + 1 && !document.getElementById("wf-share-intent"), before), `${width}: with the share card in front, the big button shares`);
    // A tucked card: tap its corner and it comes to the front; tap it again and it acts.
    const tapCorner = async (key) => { const pt = await page.evaluate((k) => { const r = document.querySelector(`#wf-share-intent [data-deck-card="${k}"] [data-deck-icon]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, key); await page.mouse.click(pt.x, pt.y); await atRest(); };
    await openGroup(PLACE); await fanned(); await atRest();
    before = await page.evaluate(() => window.plainShares);
    await tapCorner("share");
    ok(JSON.stringify(await slots()) === JSON.stringify(["left", "front", "right"]) && await page.evaluate((n) => window.plainShares === n && !!document.getElementById("wf-share-intent"), before), `${width}: tapping the share card's corner brings it to the front and shares nothing yet (${await slots()})`);
    await page.getByRole("button", { name: "Just share it", exact: true }).click();
    ok(await page.evaluate((n) => window.plainShares === n + 1 && !document.getElementById("wf-share-intent"), before), `${width}: tapping the front share card shares`);
    await openGroup(PLACE); await fanned(); await atRest();
    await tapCorner("date");
    ok(JSON.stringify(await slots()) === JSON.stringify(["right", "left", "front"]), `${width}: tapping the date card's corner brings it to the front (${await slots()})`);
    await page.getByRole("button", { name: "I’m asking someone out", exact: true }).click();
    ok(await page.evaluate(() => /Who are you asking\?/.test(document.getElementById("wf-share-intent").textContent)), `${width}: the date invite opens from its card`);
    await page.keyboard.press("Escape");
    await openGroup(PLACE); await fanned();
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    ok(await page.evaluate(() => !document.getElementById("wf-share-intent")), `${width}: Cancel closes the deck`);
    await openGroup(PLACE); await fanned(); await atRest();
    await page.getByRole("button", { name: "Start a group vote", exact: false }).click();
    await page.waitForURL(/\/group-plans\/new\?/);
    ok(new URL(page.url()).searchParams.get("place") === PLACE, `${width}: Start a group vote opens the vote on the shared place (${page.url()})`);
    ok(errors.length === 0, `${width}: no browser errors: ${errors.join(", ")}`);
    await page.close();
  }
} finally { await browser.close(); }
console.log(`test-share-intent-fit: OK — ${assertions} assertions at 320/390/430/768/1440px; keyboard resize, pan, short height, dismissal and cleanup; the share deck (stacked open, fan out, real drags both ways, each card in front, real wordmark, one tap share)`);
