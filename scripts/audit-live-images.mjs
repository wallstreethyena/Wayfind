// Lab only. Returning app visitor (Parrish) on gowayfind.com: how fast is the
// shell, the location restore, the first Trending card, and does typing in the
// search box stay responsive while the Trending panel fills.
import { chromium, webkit, devices } from "@playwright/test";
import fs from "node:fs";
const BASE = (process.env.AUDIT_BASE_URL || "https://www.gowayfind.com").replace(/\/$/, "");
const RUNS = Number(process.env.LAB_RUNS || 2);
const UA_BOT = " WayfindBot/1.0 (https://gowayfind.com)";
const PARRISH = { lat: 27.5878, lng: -82.4253, loc: "Parrish, FL", manual: true };
const host = new URL(BASE).hostname;

const PROBE = `(() => {
  const L = window.__lab = { samples: [], lag: [], marks: {}, inputs: [], lt: [], lcp: [] };
  const now = () => performance.now();
  let expect = now() + 50;
  const cardSel = '[data-trending-rail] .wf-exploding-primary, [data-trending-proven] .wf-exploding-primary';
  const tick = () => {
    const t = now();
    L.lag.push([Math.round(t), Math.round(t - expect)]);
    expect = t + 50;
    if (L.lag.length % 2 === 0) {
      const cards = document.querySelectorAll(cardSel);
      let ok = 0;
      for (const c of cards) { const im = c.querySelector('img'); if (im && im.complete && im.naturalWidth > 0) ok++; }
      const locBtn = document.querySelector('button[aria-label^="Location"]');
      const s = { t: Math.round(t), nodes: document.getElementsByTagName('*').length, imgs: document.images.length,
        imgsDone: [...document.images].filter((i) => i.complete && i.naturalWidth > 0).length,
        cards: cards.length, cardsWithPhoto: ok, loc: locBtn ? (locBtn.getAttribute('aria-label') || '').slice(0, 40) : '' };
      L.samples.push(s);
      if (!L.marks.shell && document.querySelector('[aria-label="Browse categories"], main')) L.marks.shell = s.t;
      if (!L.marks.loc && /Parrish/.test(s.loc + (locBtn ? locBtn.textContent : ''))) L.marks.loc = s.t;
      if (!L.marks.firstCard && cards.length) L.marks.firstCard = s.t;
      if (!L.marks.firstPhotoCard && ok) L.marks.firstPhotoCard = s.t;
    }
    setTimeout(tick, 50);
  };
  setTimeout(tick, 50);
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) L.lt.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch (e) {}
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) L.lcp.push([Math.round(e.startTime), (e.element && e.element.className || '').toString().slice(0, 60)]); }).observe({ type: 'largest-contentful-paint', buffered: true }); } catch (e) {}
  document.addEventListener('input', (e) => {
    const start = now();
    const delay = Math.round(start - e.timeStamp);
    requestAnimationFrame(() => setTimeout(() => L.inputs.push({ delay, paint: Math.round(now() - e.timeStamp) }), 0));
  }, true);
})();`;

const seed = (poster) => `(() => { try {
  localStorage.setItem('wf_center', JSON.stringify(Object.assign(${JSON.stringify(PARRISH)}, { ts: Date.now() })));
  ${poster ? `sessionStorage.setItem('wf_poster_position', JSON.stringify({ id: 'trending', returnPosition: null, ts: Date.now() }));` : ``}
} catch (e) {} })();`;

const pct = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))]; };
const med = (a) => pct(a.filter((x) => x != null), 0.5);

async function one(engineName, profile, scenario) {
  const engine = engineName === "webkit" ? webkit : chromium;
  const browser = await engine.launch();
  const ctx = await browser.newContext({ ...profile.device, userAgent: (profile.device.userAgent || "") + UA_BOT });
  await ctx.addCookies([{ name: "wf_app", value: "1", domain: host, path: "/" }]);
  await ctx.addInitScript(PROBE);
  await ctx.addInitScript(seed(scenario === "reload-trending"));
  if (scenario !== "first-visit") await ctx.addInitScript(`try{localStorage.setItem('wf_home_visited', String(Date.now() - 86400000))}catch(e){}`);
  const page = await ctx.newPage();
  if (engineName === "chromium" && profile.throttle) {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1638.4 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  }
  const rails = [];
  const t0 = Date.now();
  page.on("response", async (r) => {
    const u = r.url();
    if (!/\/api\/(rails|trending-now|intelligence|buzzing)/.test(u)) return;
    let size = 0; try { size = (await r.body()).length; } catch (e) {}
    const q = new URL(u).searchParams;
    rails.push({ at: Date.now() - t0, path: new URL(u).pathname, rail: q.get("rail") || "", offset: q.get("offset") || "", kb: Math.round(size / 1024), status: r.status() });
  });
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e.message || e).slice(0, 120)));
  await page.goto(BASE + "/", { waitUntil: "commit", timeout: 60000 });
  let clickAt = null;
  if (scenario === "shelf-then-trending") {
    const chip = page.locator('.wf8-tile').filter({ hasText: /Trending Now/ }).first();
    try { await chip.waitFor({ state: "visible", timeout: 30000 }); clickAt = await page.evaluate(() => Math.round(performance.now())); await chip.click({ timeout: 10000 }); } catch (e) { errs.push("no trending chip: " + String(e.message).slice(0, 80)); }
  }
  // Type in search while the panel is filling.
  let typing = null;
  if (scenario !== "first-visit") try {
    await page.waitForFunction(() => window.__lab && window.__lab.marks.firstCard, null, { timeout: 30000 });
    await page.waitForTimeout(400);
    const box = page.getByRole("combobox").first();
    const typedAt = await page.evaluate(() => Math.round(performance.now()));
    const w0 = Date.now();
    await box.click({ timeout: 10000 });
    await box.pressSequentially("tacos", { delay: 60 });
    typing = { at: typedAt, wallMs: Date.now() - w0 };
    await page.keyboard.press("Escape");
  } catch (e) { errs.push("typing: " + String(e.message).slice(0, 80)); }
  await page.waitForTimeout(12000);
  const L = await page.evaluate(() => window.__lab);
  const breakdown = await page.evaluate(() => {
    const sel = document.querySelector('.wf8-tile.is-sel');
    const out = { selected: sel ? (sel.getAttribute('aria-label') || sel.textContent || '').slice(0, 60) : null, sections: [] };
    const els = [...document.querySelectorAll('section[aria-label], [role=region][aria-label], ul[aria-label], [data-rail]')];
    for (const el of els) out.sections.push([ (el.getAttribute('aria-label') || el.getAttribute('data-rail') || el.tagName).slice(0, 50), el.getElementsByTagName('*').length, el.getElementsByTagName('img').length ]);
    out.sections.sort((a, b) => b[1] - a[1]);
    out.sections = out.sections.slice(0, 12);
    return out;
  });
  await browser.close();
  const last = L.samples[L.samples.length - 1] || {};
  const maxLag = Math.max(0, ...L.lag.map((x) => x[1]));
  const busy = L.lag.filter((x) => x[1] > 50).reduce((n, x) => n + x[1], 0);
  const inputDelay = Math.max(0, ...L.inputs.map((x) => x.delay));
  const inputPaint = Math.max(0, ...L.inputs.map((x) => x.paint));
  const ltTotal = L.lt.reduce((n, x) => n + x[1], 0);
  const base = clickAt || 0;
  return { engineName, profile: profile.name, scenario, marks: L.marks, clickAt, firstCardFromClick: L.marks.firstCard && clickAt ? L.marks.firstCard - clickAt : null,
    nodes: last.nodes, imgs: last.imgs, imgsDone: last.imgsDone, cards: last.cards, maxLag, busy, inputDelay, inputPaint, typing, ltTotal, lt: L.lt.slice(0, 40), lcp: L.lcp.slice(-3), rails, errs, breakdown,
    curve: L.samples.filter((s, i) => i % 10 === 0).map((s) => `${s.t}:${s.nodes}/${s.imgs}/${s.cards}`).join(" ") };
}

const PROFILES = [
  { name: "iphone13-webkit", engine: "webkit", device: devices["iPhone 13"] },
  { name: "moto-chromium-4x", engine: "chromium", throttle: true, device: { ...devices["Moto G4"], viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 } },
  { name: "desktop-chromium", engine: "chromium", device: { viewport: { width: 1363, height: 936 } } },
];
const SCEN = (process.env.LAB_SCENARIOS || "first-visit,shelf-then-trending,reload-trending").split(",");
const all = [];
for (const p of PROFILES) for (const s of SCEN) for (let i = 0; i < RUNS; i++) {
  try { const r = await one(p.engine, p, s); all.push(r);
    console.log(JSON.stringify({ run: i + 1, ...r, rails: r.rails.map((x) => `${x.at}ms ${x.path} ${x.rail}@${x.offset} ${x.kb}KB ${x.status}`) }));
  } catch (e) { console.log("RUN FAIL", p.name, s, String(e.message).slice(0, 200)); }
}
const rows = ["| profile | scenario | shell | loc | 1st card | 1st card w/ photo | 1st card from click | nodes | imgs | cards | max lag | busy | input delay | input→paint | typing wall (5 keys) | longtask total |", "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|"];
for (const p of PROFILES) for (const s of SCEN) {
  const rs = all.filter((r) => r.profile === p.name && r.scenario === s);
  if (!rs.length) continue;
  const m = (f) => med(rs.map(f));
  rows.push(`| ${p.name} | ${s} | ${m((r) => r.marks.shell)} | ${m((r) => r.marks.loc)} | ${m((r) => r.marks.firstCard)} | ${m((r) => r.marks.firstPhotoCard)} | ${m((r) => r.firstCardFromClick)} | ${m((r) => r.nodes)} | ${m((r) => r.imgs)} | ${m((r) => r.cards)} | ${m((r) => r.maxLag)} | ${m((r) => r.busy)} | ${m((r) => r.inputDelay)} | ${m((r) => r.inputPaint)} | ${m((r) => r.typing && r.typing.wallMs)} | ${m((r) => r.ltTotal)} |`);
}
const table = `Base: ${BASE}\n\n` + rows.join("\n");
console.log(table);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, table + "\n");
if (process.env.AUDIT_OUT) fs.writeFileSync(process.env.AUDIT_OUT, JSON.stringify(all, null, 1));
