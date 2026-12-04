#!/usr/bin/env node
// scripts/audit-seo-crawl.mjs — full-site SEO crawl of every sitemap URL.
// Plain HTTP (no browser): status, redirects, title, description, canonical,
// robots, h1, JSON-LD types, word count, photo placeholders, past events,
// leaked "undefined/null/NaN", internal links (broken + orphan check).
// Read-only: loads public pages exactly like a crawler. Never calls a paid API.
import { writeFileSync, appendFileSync } from "node:fs";
const BASE = (process.env.AUDIT_BASE_URL || "https://www.gowayfind.com").replace(/\/$/, "");
const OUT = process.env.AUDIT_OUT || "seo-crawl.json";
const CONC = Number(process.env.AUDIT_CONCURRENCY || 6);
const UA = "WayfindBot/1.0 (https://gowayfind.com) seo-crawl";
const TODAY = new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    const t0 = Date.now();
    try {
      const res = await fetch(url, { redirect: "manual", headers: { "user-agent": UA, accept: "text/html,application/xml" }, signal: AbortSignal.timeout(45000) });
      const body = res.status >= 300 && res.status < 400 ? "" : await res.text();
      if (res.status === 429 || res.status >= 500) { await sleep(3000 * (i + 1)); if (i < tries - 1) continue; }
      return { status: res.status, location: res.headers.get("location"), body, ms: Date.now() - t0, xrobots: res.headers.get("x-robots-tag") };
    } catch (e) { if (i === tries - 1) return { status: 0, error: String(e).slice(0, 200), body: "", ms: Date.now() - t0 }; await sleep(2000); }
  }
}
const dec = (s) => s.replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");
function attr(tag, name) { const m = tag.match(new RegExp(name + `\\s*=\\s*("([^"]*)"|'([^']*)')`, "i")); return m ? dec(m[2] ?? m[3] ?? "") : null; }
function analyze(url, html) {
  const head = html.slice(0, html.search(/<\/head>/i) + 1 || 200000);
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1];
  const metas = html.match(/<meta\b[^>]*>/gi) || [];
  let description = null, robots = null, ogImage = null;
  for (const m of metas) {
    const n = (attr(m, "name") || attr(m, "property") || "").toLowerCase();
    if (n === "description") description = attr(m, "content");
    if (n === "robots") robots = attr(m, "content");
    if (n === "og:image" && !ogImage) ogImage = attr(m, "content");
  }
  const canon = (html.match(/<link\b[^>]*rel=["']canonical["'][^>]*>/i) || [])[0];
  const canonical = canon ? attr(canon, "href") : null;
  // JSON-LD
  const ld = []; const ldTypes = []; let pastEvent = null, eventDates = [];
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const j = JSON.parse(m[1]);
      const walk = (o) => { if (!o || typeof o !== "object") return; if (Array.isArray(o)) return o.forEach(walk);
        if (o["@type"]) ldTypes.push([].concat(o["@type"]).join("|"));
        if (/Event/.test([].concat(o["@type"] || []).join()) && (o.startDate || o.endDate)) eventDates.push({ s: o.startDate, e: o.endDate, n: o.name });
        for (const k in o) if (typeof o[k] === "object") walk(o[k]); };
      walk(j);
    } catch { ldTypes.push("INVALID_JSON"); }
  }
  const body = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<noscript[\s\S]*?<\/noscript>/gi, " ");
  const h1s = [...body.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => dec(m[1].replace(/<[^>]+>/g, "")).trim());
  const text = dec(body.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  const words = text ? text.split(" ").length : 0;
  const imgs = body.match(/<img\b[^>]*>/gi) || [];
  const imgNoAlt = imgs.filter((t) => attr(t, "alt") === null).length;
  const imgEmptySrc = imgs.filter((t) => { const s = attr(t, "src"); return !s || s === "" || s === "#"; }).length;
  const fallbackTiles = (body.match(/data-photo-fallback=["']unavailable["']/gi) || []).length;
  const photoUnavailText = (text.match(/photo unavailable|no photo yet|image unavailable/gi) || []).length;
  const leaks = (text.match(/\b(undefined|NaN|\[object Object\])\b/g) || []).length + (text.match(/(?:^|\s)null(?:\s|$)/g) || []).length;
  const emptyStates = (text.match(/(no (events|places|results|picks) (found|yet|right now)|nothing (here|to show) yet|coming soon|check back soon)/gi) || []).slice(0, 5);
  const hasPast = eventDates.filter((d) => (d.e || d.s) && String(d.e || d.s).slice(0, 10) < TODAY);
  const links = new Set();
  for (const m of body.matchAll(/<a\b[^>]*href=["']([^"'#]+)["']/gi)) {
    let h = dec(m[1]);
    if (h.startsWith("/") && !h.startsWith("//")) h = BASE + h;
    try { const u = new URL(h); if (/gowayfind\.com$/.test(u.hostname)) { u.hash = ""; links.add(u.origin.replace("://gowayfind", "://www.gowayfind") + u.pathname.replace(/\/$/, "") + u.search); } } catch {}
  }
  return { title: title ? dec(title).trim() : null, description, canonical, robots, ogImage, h1: h1s.slice(0, 3), h1Count: h1s.length, ldTypes: [...new Set(ldTypes)], eventDates: eventDates.slice(0, 3), pastEventCount: hasPast.length, allEventsPast: eventDates.length > 0 && hasPast.length === eventDates.length, words, imgs: imgs.length, imgNoAlt, imgEmptySrc, fallbackTiles, photoUnavailText, leaks, emptyStates, links: [...links] };
}
async function pool(items, fn) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: CONC }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } })); return out; }

const sm = await get(BASE + "/sitemap.xml");
const urls = [...sm.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => dec(m[1]).trim());
console.log("sitemap urls", urls.length, "today", TODAY);
const seen = new Set(urls.map((u) => u.replace(/\/$/, "")));
let n = 0;
const pages = await pool(urls, async (url) => {
  const r = await get(url);
  if (++n % 200 === 0) console.log("crawled", n);
  const row = { url, status: r.status, ms: r.ms, location: r.location || undefined, xrobots: r.xrobots || undefined, error: r.error };
  if (r.status === 200) Object.assign(row, analyze(url, r.body));
  return row;
});
// inbound counts + broken internal links
const inbound = {}; const linkSources = {};
for (const p of pages) for (const l of p.links || []) { inbound[l] = (inbound[l] || 0) + 1; (linkSources[l] ||= []).length < 3 && linkSources[l].push(p.url); }
const extra = Object.keys(inbound).filter((l) => !seen.has(l) && !/\/api\//.test(l) && !/[?&](utm_|ref=)/.test(l));
console.log("non-sitemap internal links", extra.length);
const extraRes = await pool(extra.slice(0, 3000), async (l) => { const r = await get(l, 2); return { url: l, status: r.status, location: r.location || undefined, inbound: inbound[l], from: linkSources[l] }; });
for (const p of pages) { p.inbound = inbound[p.url.replace(/\/$/, "")] || 0; delete p.links; }
const report = { base: BASE, today: TODAY, crawledAt: new Date().toISOString(), pages, nonSitemapLinks: extraRes };
writeFileSync(OUT, JSON.stringify(report));
const bad = pages.filter((p) => p.status !== 200).length;
const s = `# SEO crawl\n- sitemap pages: ${pages.length}\n- non-200: ${bad}\n- non-sitemap internal links checked: ${extraRes.length}, broken: ${extraRes.filter((x) => x.status >= 400 || x.status === 0).length}\n`;
console.log(s); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, s);
