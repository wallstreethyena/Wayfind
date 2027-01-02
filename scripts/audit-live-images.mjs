import { chromium } from "@playwright/test";
import fs from "node:fs";
const BASE = process.env.AUDIT_BASE_URL; const OUT = process.env.AUDIT_DIR; fs.mkdirSync(OUT, { recursive: true });
const { css, hearts, heartsCss } = JSON.parse(fs.readFileSync(process.env.AUDIT_CSS, "utf8"));
const MODE = process.env.AUDIT_MODE || "inject"; // inject | live
const SIZES = { phone: { width: 390, height: 844, dpr: 1.5, mobile: true }, computer: { width: 1440, height: 900, dpr: 1, mobile: false } };
const PAGES = { valentines: "/valentines-day-in-florida", start: "/", app: "/?app=1" };
const report = {};
const shot = async (page, name) => { const t = (await page.screenshot({ type: "jpeg", quality: 72 })).toString("base64"); for (let i = 0, n = 0; i < t.length; i += 30000, n++) console.log(`@@IMG ${name} ${String(n).padStart(3, "0")} ${t.slice(i, i + 30000)}`); };
const b = await chromium.launch();
const jobs = [];
for (const [size, s] of Object.entries(SIZES)) for (const [name, path] of Object.entries(PAGES)) for (const phase of MODE === "live" ? ["live"] : ["before", "after"]) jobs.push([size, s, name, path, phase]);
const run = async ([size, s, name, path, phase]) => {
  const ctx = await b.newContext({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: s.dpr, isMobile: s.mobile, hasTouch: s.mobile, timezoneId: "America/New_York", userAgent: undefined });
  const page = await ctx.newPage(); const key = `${name}-${size}-${phase}`; const r = report[key] = {};
  await page.addInitScript(() => { window.__cls = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls.push([+e.value.toFixed(4), Math.round(e.startTime), (e.sources || []).slice(0, 3).map((x) => x.node && (x.node.className || x.node.nodeName)).join("|").slice(0, 120)]); }).observe({ type: "layout-shift", buffered: true }); });
  const errs = []; page.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
  try {
    await page.goto(BASE + path, { waitUntil: "load", timeout: 60000 });
    if (name !== "valentines") await page.waitForSelector(".wf-hs-bg", { state: "attached", timeout: 20000 }).catch(() => { r.noSky = true; });
    await page.waitForTimeout(5000);
    if (phase === "after") await page.evaluate(({ css, hearts, heartsCss, name }) => {
      const st = document.createElement("style"); document.querySelectorAll(".wf-shell div").forEach((d) => { if (d.style.marginTop === "18px" && d.style.paddingTop === "14px" && d.style.textAlign === "center") d.classList.add("wf-home-foot"); });
      if (name === "valentines") { st.textContent = heartsCss; document.head.append(st); document.querySelector(".wf-hp-doodles").insertAdjacentHTML("afterend", hearts); return; }
      const bg = document.querySelector(".wf-hs-bg"); const old = bg.previousElementSibling; if (old && old.tagName === "STYLE") old.textContent = css; else throw new Error("no style");
      bg.querySelector(".wf-hs-hearts")?.insertAdjacentHTML("afterend", hearts); bg.querySelector(".wf-hs-hearts")?.remove();
    }, { css, hearts, heartsCss, name });
    await page.waitForTimeout(6000);
    await shot(page, `${key}-top`);
    Object.assign(r, await page.evaluate(() => {
      const P = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const a = m[1].split(/[ ,/]+/).map(Number); return [a[0], a[1], a[2], a[3] ?? 1]; };
      const lin = (c) => { const s = c / 255; return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4; };
      const L = (c) => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]);
      const mix = (t, u) => [0, 1, 2].map((i) => t[i] * t[3] + u[i] * (1 - t[3]));
      const low = {}; const seen = new Set(); let onSky = 0;
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { const t = w.currentNode; if (!t.data.trim()) continue; const el = t.parentElement; if (!el || seen.has(el) || ["SCRIPT", "STYLE", "NOSCRIPT", "OPTION"].includes(el.tagName)) continue; seen.add(el);
        const cs = getComputedStyle(el); if (cs.visibility === "hidden" || !el.getClientRects().length) continue;
        const layers = []; let opaque = false; let op = 1;
        for (let n = el; n && n !== document.documentElement; n = n.parentElement) { const c = getComputedStyle(n); op *= +c.opacity; if (c.backgroundImage !== "none") { opaque = true; break; } const bg = P(c.backgroundColor); if (bg && bg[3] > .95) { opaque = true; break; } if (bg && bg[3] > 0) layers.push(bg); }
        if (opaque) continue; onSky++;
        let under = [142, 18, 56]; for (const l of layers.reverse()) under = mix(l, under);
        const col = P(cs.color); if (!col) continue; col[3] *= op; const fg = mix(col, under); const [a, b2] = [L(fg), L(under)].sort((x, y) => y - x); const ratio = (a + .05) / (b2 + .05);
        if (ratio < 4.5) { const k = `${cs.color} op${op.toFixed(2)} ${ratio.toFixed(2)}`; (low[k] ||= []).push(`<${el.tagName.toLowerCase()} class="${String(el.className.baseVal ?? el.className).slice(0, 50)}" style="${(el.getAttribute("style") || "").slice(0, 0)}"> ${t.data.trim().slice(0, 40)} @${Math.round(el.getBoundingClientRect().top)}`); } }
      for (const k in low) if (low[k].length > 14) low[k] = [...low[k].slice(0, 14), "+" + (low[k].length - 14)];
      const anim = {}; for (const a of document.getAnimations()) { const k = (a.animationName || a.transitionProperty || "?") + " " + (a.effect?.target?.className || "").toString().slice(0, 40); anim[k] = (anim[k] || 0) + 1; }
      const box = (q) => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); };
      return { onSky, low, anim, cls: window.__cls, boxes: { topbar: box(".wf-topbar"), logo: box(".wf-wordmark,.it-logo"), itbar: box(".it-bar"), qnav: box(".wf-qnav"), scroller: box("#wf-scroll") }, scrollW: document.documentElement.scrollWidth };
    }));
    await page.mouse.move(s.width / 2, s.height * .7); await page.mouse.wheel(0, 1500); await page.waitForTimeout(2500);
    await shot(page, `${key}-mid`);
    await page.mouse.wheel(0, 30000); await page.waitForTimeout(2500);
    await shot(page, `${key}-end`);
  } catch (e) { r.error = String(e).slice(0, 300); }
  r.errs = errs; await ctx.close();
};
await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) await run(jobs.shift()); }));
await b.close();
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));

for (const [k, v] of Object.entries(report)) console.log(`@@REP ${k} ${JSON.stringify(v)}`);
