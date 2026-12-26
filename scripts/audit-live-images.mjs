// LCP lab: cold loads of live pages at phone settings, N runs each, median + spread.
// Runs in GitHub Actions (live-image-audit workflow on an audit/live-images* branch).
import { chromium } from "@playwright/test";
import fs from "node:fs";

const BASE = (process.env.AUDIT_BASE_URL || "https://www.gowayfind.com").replace(/\/$/, "");
const OUT = process.env.AUDIT_OUT || "lcp-lab.json";
const RUNS = Number(process.env.LAB_RUNS || 3);
const PATHS = (process.env.LAB_PATHS || ["/florida-events/space-coast-holiday-village-melbourne-2026", "/florida-events/light-up-the-bayou-tarpon-springs-2026"].join(",")).split(",").map((s) => s.trim()).filter(Boolean);

const PROFILES = {
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
    userAgent: "Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Mobile Safari/537.36",
    net: { latency: 150, downloadThroughput: (1638.4 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 }, cpu: 4 },
  desktop: { viewport: { width: 1350, height: 940 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false,
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36",
    net: { latency: 40, downloadThroughput: (10240 * 1024) / 8, uploadThroughput: (10240 * 1024) / 8 }, cpu: 1 },
};
const DEVICES = (process.env.LAB_DEVICES || "mobile").split(",");

const INIT = `(() => {
  window.__lab = { lcp: null, cls: 0, fcp: null, lcps: [], removed: [], probe: [] };
  try { document.fonts.addEventListener("loadingdone", (e) => window.__lab.probe.push(Math.round(performance.now()) + " fontsdone " + e.fontfaces.map((f) => f.family + ":" + f.weight).join(","))); } catch (e) {}
  const snap = (tag) => { const h = document.querySelector("#event-overview h1, main h1"); if (!h) return; const r = h.getBoundingClientRect(); const cs = getComputedStyle(h); const a = h.closest("aside") || h.parentElement; window.__lab.probe.push(Math.round(performance.now()) + " " + tag + " h1 " + Math.round(r.width) + "x" + Math.round(r.height) + " fs=" + cs.fontSize + " ff=" + cs.fontFamily.slice(0, 40) + " ls=" + cs.letterSpacing + " lh=" + cs.lineHeight + " parentW=" + Math.round(a.getBoundingClientRect().width) + " sheets=" + document.styleSheets.length + " styles=" + document.querySelectorAll("style").length + " vw=" + document.documentElement.clientWidth); };
  new MutationObserver((ms) => { for (const m of ms) {
    if (m.type === "childList") for (const n of m.addedNodes) { if (n.nodeType === 1 && performance.now() > 1500 && (n.tagName === "STYLE" || n.tagName === "LINK" || n.tagName === "DIV" || n.tagName === "ASIDE" || n.tagName === "SECTION" || n.tagName === "DIALOG")) window.__lab.probe.push(Math.round(performance.now()) + " +" + n.tagName + "." + String(n.className || "").slice(0, 30) + " in " + (n.parentElement ? n.parentElement.tagName + "." + String(n.parentElement.className || n.parentElement.id || "").slice(0, 30) : "") + " " + (n.getAttribute("href") || n.getAttribute("data-href") || n.getAttribute("data-precedence") || "") + " " + (n.tagName === "STYLE" ? (n.textContent || "").slice(0, 200) : "").replace(/\s+/g, " ")); }
    if (m.type === "attributes") { const t = m.target; if (t === document.documentElement || t === document.body || (t.contains && t.contains(document.querySelector("#event-overview h1")))) window.__lab.probe.push(Math.round(performance.now()) + " attr " + t.tagName + (t.id ? "#" + t.id : "") + " " + m.attributeName + "=" + String(t.getAttribute(m.attributeName) || "").slice(0, 80)); }
  } }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "data-theme", "hidden"] });
  let k = 0; const iv = setInterval(() => { if (++k > 3) clearInterval(iv); }, 2000);
  new MutationObserver((ms) => { for (const m of ms) { const t = m.target; if (t && t.closest && t.closest("h1")) window.__lab.probe.push(Math.round(performance.now()) + " h1-mut " + m.type); } }).observe(document, { childList: true, subtree: true, characterData: true });
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.removedNodes) { if (n.nodeType === 1 && (n.matches && (n.matches("h1,main,section,#event-overview") || (n.querySelector && n.querySelector("h1"))))) window.__lab.removed.push(Math.round(performance.now()) + " " + n.tagName + (n.id ? "#" + n.id : "") + "." + String(n.className || "").slice(0, 40)); } }).observe(document, { childList: true, subtree: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) {
    const el = e.element; let sel = "";
    if (el) { const parts = []; let n = el; for (let i = 0; n && n.nodeType === 1 && i < 4; i++, n = n.parentElement) parts.unshift(n.tagName.toLowerCase() + (n.id ? "#" + n.id : "") + (n.className && typeof n.className === "string" ? "." + n.className.trim().split(/\\s+/).slice(0, 2).join(".") : "")); sel = parts.join(">"); }
    window.__lab.lcp = { t: Math.round(e.startTime), url: e.url || "", size: e.size, sel, load: Math.round(e.loadTime || 0) };
    window.__lab.lcps.push(Math.round(e.startTime) + " " + e.size + " " + sel.slice(-50));
  } }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__lab.cls += e.value; }).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === "first-contentful-paint") window.__lab.fcp = Math.round(e.startTime); }).observe({ type: "paint", buffered: true });
})();`;

const med = (a) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); if (!s.length) return null; const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };

async function one(browser, path, dev) {
  const p = PROFILES[dev];
  const ctx = await browser.newContext({ viewport: p.viewport, deviceScaleFactor: p.deviceScaleFactor, isMobile: p.isMobile, hasTouch: p.hasTouch, userAgent: p.userAgent, locale: "en-US", timezoneId: "America/New_York" });
  await ctx.addInitScript(INIT);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.emulateNetworkConditions", { offline: false, ...p.net });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: p.cpu });
  const prio = new Map();
  cdp.on("Network.requestWillBeSent", (e) => { prio.set(e.request.url, e.request.initialPriority); });
  const errs = [];
  page.on("pageerror", (e) => errs.push("pageerror " + String(e.message).slice(0, 200)));
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errs.push(m.type() + " " + m.text().slice(0, 200)); });
  const url = BASE + path;
  let status = 0, hdr = {};
  try {
    const resp = await page.goto(url, { waitUntil: "load", timeout: 90000 });
    status = resp ? resp.status() : 0;
    if (resp) { const h = resp.headers(); hdr = { cache: h["x-vercel-cache"] || "", age: h["age"] || "", cc: (h["cache-control"] || "").slice(0, 60), id: (h["x-vercel-id"] || "").split("::")[0] }; }
  } catch (e) { errs.push("goto: " + String(e.message).slice(0, 120)); }
  await page.waitForTimeout(3000);
  const data = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0] || {};
    const res = performance.getEntriesByType("resource").map((r) => ({ name: r.name, type: r.initiatorType, start: Math.round(r.startTime), end: Math.round(r.responseEnd), bytes: r.transferSize || 0, rb: r.renderBlockingStatus || "" }));
    return { lab: window.__lab, ttfb: Math.round(nav.responseStart || 0), finalTtfb: Math.round(nav.finalResponseHeadersStart || nav.responseStart || 0), interim: Math.round(nav.firstInterimResponseStart || 0), docEnd: Math.round(nav.responseEnd || 0), docBytes: nav.transferSize || 0, docDecoded: nav.decodedBodySize || 0, load: Math.round(nav.loadEventEnd || 0), dcl: Math.round(nav.domContentLoadedEventEnd || 0), res };
  }).catch((e) => ({ err: String(e.message) }));
  await ctx.close();
  if (data.err) return { path, dev, status, hdr, errs: [...errs, data.err] };
  const imgs = data.res.filter((r) => r.type === "img" || r.type === "link" && /image|\.(webp|avif|jpe?g|png|svg)/i.test(r.name) || r.type === "css" && /\.(webp|avif|jpe?g|png|svg)/i.test(r.name));
  const lcpRes = data.lab.lcp && data.lab.lcp.url ? data.res.find((r) => r.name === data.lab.lcp.url) : null;
  const short = (u) => u.replace(BASE, "").replace(/^https?:\/\//, "").slice(0, 120);
  const before = lcpRes ? data.res.filter((r) => r.start <= lcpRes.start && r.name !== lcpRes.name).sort((a, b) => a.start - b.start).map((r) => `${r.start} ${r.type} ${Math.round(r.bytes / 1024)}KB ${prio.get(r.name) || ""} ${short(r.name)}`) : [];
  return {
    path, dev, status, hdr, errs: errs.slice(0, 8), lcps: data.lab.lcps.slice(-6), probe: (data.lab.probe || []).slice(0, 80), removed: data.lab.removed.slice(0, 6), finalTtfb: data.finalTtfb, interim: data.interim,
    lcp: data.lab.lcp ? data.lab.lcp.t : null, lcpSel: data.lab.lcp ? data.lab.lcp.sel : "", lcpUrl: data.lab.lcp ? short(data.lab.lcp.url) : "",
    lcpReqStart: lcpRes ? lcpRes.start : null, lcpReqEnd: lcpRes ? lcpRes.end : null, lcpPrio: lcpRes ? prio.get(lcpRes.name) || "" : "",
    fcp: data.lab.fcp, cls: Math.round(data.lab.cls * 10000) / 10000, ttfb: data.ttfb, docEnd: data.docEnd, docKB: Math.round(data.docBytes / 1024), docRawKB: Math.round(data.docDecoded / 1024), dcl: data.dcl, load: data.load,
    reqs: data.res.length, totalKB: Math.round(data.res.reduce((s, r) => s + r.bytes, 0) / 1024 + data.docBytes / 1024),
    imgKB: Math.round(imgs.reduce((s, r) => s + r.bytes, 0) / 1024), imgN: imgs.length,
    blockingCss: data.res.filter((r) => r.rb === "blocking").map((r) => `${short(r.name)} ${Math.round(r.bytes / 1024)}KB ${r.end}ms`),
    imgsTop: imgs.sort((a, b) => a.start - b.start).slice(0, 14).map((r) => `${r.start}-${r.end} ${Math.round(r.bytes / 1024)}KB ${prio.get(r.name) || ""} ${short(r.name)}`),
    before: before.slice(0, 40),
  };
}

const browser = await chromium.launch();
const all = [];
for (const dev of DEVICES) {
  for (let i = 0; i < RUNS; i++) {
    for (const path of PATHS) {
      const r = await one(browser, path, dev);
      r.run = i + 1;
      all.push(r);
      console.log(`${dev} run${i + 1} ${path} cache=${(r.hdr || {}).cache} age=${(r.hdr || {}).age} pop=${(r.hdr || {}).id} ttfbFinal=${r.finalTtfb} interim=${r.interim} lcps=[${(r.lcps || []).join(" | ")}] probe=[${(r.probe || []).join(" | ")}] removed=[${(r.removed || []).join(" | ")}] errs=[${(r.errs || []).join(" | ")}]`);
      console.log(`${dev} run${i + 1} ${path} lcp=${r.lcp} fcp=${r.fcp} ttfb=${r.ttfb} cls=${r.cls} img=${r.imgKB}KB lcpEl=${r.lcpSel} ${r.lcpUrl} req@${r.lcpReqStart}`);
    }
  }
}
await browser.close();
fs.writeFileSync(OUT, JSON.stringify(all, null, 1));
let md = `## LCP lab (${RUNS} cold runs, ${new Date().toISOString()})\n\n| device | page | LCP median (min-max) | FCP | TTFB | CLS | img KB | doc KB gz/raw | LCP element |\n|---|---|---|---|---|---|---|---|---|\n`;
for (const dev of DEVICES) for (const path of PATHS) {
  const rs = all.filter((r) => r.path === path && r.dev === dev);
  const l = rs.map((r) => r.lcp).filter(Number.isFinite);
  const last = rs[rs.length - 1] || {};
  md += `| ${dev} | ${path} | ${med(l)} (${Math.min(...l)}-${Math.max(...l)}) | ${med(rs.map((r) => r.fcp))} | ${med(rs.map((r) => r.ttfb))} | ${med(rs.map((r) => r.cls))} | ${med(rs.map((r) => r.imgKB))} | ${last.docKB}/${last.docRawKB} | ${(last.lcpSel || "").slice(-60)} ${last.lcpUrl ? "`" + last.lcpUrl.slice(0, 60) + "`" : ""} |\n`;
}
md += "\n### First run detail\n";
for (const r of all.filter((x) => x.run === 1)) {
  md += `\n#### ${r.dev} ${r.path}\nLCP ${r.lcp} (req ${r.lcpReqStart}-${r.lcpReqEnd} ${r.lcpPrio}), blocking CSS: ${r.blockingCss.join("; ")}\n\n\`\`\`\nIMAGES:\n${r.imgsTop.join("\n")}\nBEFORE LCP REQUEST:\n${r.before.join("\n")}\n\`\`\`\n`;
}
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
fs.writeFileSync(OUT.replace(/\.json$/, ".md"), md);
console.log(md);
