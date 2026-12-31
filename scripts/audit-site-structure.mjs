#!/usr/bin/env node
// Site structure audit crawler (read only, off box).
//
// Crawls every URL in the live sitemap, reads the server rendered HTML (what a
// search engine sees), and writes a deterministic link graph manifest:
//   url, type, status, title, h1, outgoing internal links (all + contextual),
//   inbound counts, and, for guide pages, place names mentioned in the copy
//   without a link to that place card.
//
// "Contextual" excludes sitewide chrome: any target linked from more than half
// of all crawled pages is treated as nav/footer and counted separately, so an
// orphan is a page nothing links to from page BODY content.
//
// Usage: node scripts/audit-site-structure.mjs [--base https://www.gowayfind.com] [--out /tmp/ssa/graph.json]
// Not a prebuild guard: it needs the network. The hermetic copy rule check is
// scripts/check-site-structure-copy.mjs.

import { writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const BASE = arg("--base", "https://www.gowayfind.com").replace(/\/$/, "");
const OUT = arg("--out", "/tmp/ssa/graph.json");
const CONC = Number(arg("--concurrency", "20"));

const decode = (s) => s.replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");

export function pageType(path) {
  if (/^\/places\//.test(path)) return "place";
  if (/^\/(florida-events|events\/[^/]+\/)/.test(path)) return "event";
  if (/^\/(guides|itineraries|christmas-in-florida|new-years-in-florida|valentines-day-in-florida|spring-break-in-florida|festivals-in-florida|halloween-in-florida|fall-in-florida|reports|cosmic-baseball-florida|compare)(\/|$)/.test(path)) return "guide";
  if (/^\/(florida\/(?!this-weekend|weekend)[^/]+|things-to-do\/|restaurants\/|nightlife\/|beaches\/|events\/[^/]+$|culture\/|best-beaches\/|trending\/|eat\/)/.test(path)) return "city";
  if (/^\/(things-to-do|restaurants|nightlife|beaches|events|creators|best-of|family|date-night|hidden-gems|worth-the-drive|seasonal|buzzing|tonight|florida\/this-weekend)(\/|$)/.test(path)) return "category";
  return "other";
}

export function normalizeHref(href) {
  let h = decode(href.trim());
  if (/^https?:\/\/(www\.)?gowayfind\.com/i.test(h)) h = h.replace(/^https?:\/\/(www\.)?gowayfind\.com/i, "") || "/";
  if (!h.startsWith("/") || h.startsWith("//")) return null;
  if (/^\/(_next|api|brand|favicon|icons?|images?|img|fonts?)\b/.test(h)) return null;
  if (/\.(png|jpe?g|webp|svg|ico|css|js|woff2?|xml|txt|json)(\?|$)/i.test(h)) return null;
  const [p] = h.split("#");
  const [path, query] = p.split("?");
  if (path === "/" && query) return null; // in-app SPA intents (/?q=, /?place=), not crawlable pages
  return path.replace(/\/$/, "") || "/";
}

function parse(html) {
  const title = decode((html.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || "").trim();
  const h1 = decode(((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || "").replace(/<[^>]+>/g, "")).trim();
  const links = [];
  const anchors = [];
  for (const m of html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    const n = normalizeHref(m[1]);
    if (n) { links.push(n); anchors.push([n, decode(m[2].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim()]); }
  }
  // Body copy without anchor text, scripts or styles: what a mention would sit in.
  const body = decode(html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<a\b[\s\S]*?<\/a>/gi, " ")
    .replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");
  return { title, h1, links: [...new Set(links)], anchors, body };
}

async function fetchPage(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(url, { redirect: "manual", headers: { "user-agent": "wayfind-site-structure-audit" } });
      const loc = r.headers.get("location");
      const html = r.status === 200 ? await r.text() : "";
      return { status: r.status, location: loc, html };
    } catch (e) { if (attempt === 2) return { status: 0, error: String(e), html: "" }; }
  }
}

async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
}

async function main() {
  const sm = await (await fetch(`${BASE}/sitemap.xml`)).text();
  const urls = [...new Set([...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => normalizeHref(m[1].trim()) ?? "/"))];
  if (urls.length < 100) throw new Error(`sitemap returned only ${urls.length} urls; refusing to build a graph from it`);
  let done = 0;
  const pages = await pool(urls, CONC, async (path) => {
    const r = await fetchPage(BASE + (path === "/" ? "/" : path));
    if (++done % 250 === 0) process.stderr.write(`  crawled ${done}/${urls.length}\n`);
    const p = r.html ? parse(r.html) : { title: "", h1: "", links: [], anchors: [], body: "" };
    return { url: path, type: pageType(path), status: r.status, location: r.location || null, ...p };
  });

  // Chrome detection: targets linked from >50% of OK pages.
  const ok = pages.filter((p) => p.status === 200);
  const freq = new Map();
  for (const p of ok) for (const l of p.links) freq.set(l, (freq.get(l) || 0) + 1);
  const chrome = new Set([...freq].filter(([, c]) => c > ok.length * 0.5).map(([l]) => l));

  const known = new Set(urls);
  const inbound = new Map(urls.map((u) => [u, 0]));
  const inboundCtx = new Map(urls.map((u) => [u, 0]));
  const linkedTargets = new Set();
  for (const p of ok) for (const l of p.links) {
    if (l === p.url) continue;
    linkedTargets.add(l);
    if (inbound.has(l)) inbound.set(l, inbound.get(l) + 1);
    if (!chrome.has(l) && inboundCtx.has(l)) inboundCtx.set(l, inboundCtx.get(l) + 1);
  }

  // Verify every linked target that is not in the sitemap (broken link / stale slug candidates).
  const offSitemap = [...linkedTargets].filter((l) => !known.has(l));
  const offStatus = new Map();
  await pool(offSitemap, CONC, async (l) => { const r = await fetchPage(BASE + l); offStatus.set(l, { status: r.status, location: r.location || null }); });

  // Place name index from crawled place pages (h1 is the venue name).
  const placeNames = ok.filter((p) => p.type === "place" && p.h1 && p.h1.length >= 6)
    .map((p) => ({ url: p.url, name: p.h1 }));
  const nameCount = new Map();
  for (const n of placeNames) nameCount.set(n.name.toLowerCase(), (nameCount.get(n.name.toLowerCase()) || 0) + 1);
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const out = pages.map((p) => {
    const linksCtx = p.links.filter((l) => !chrome.has(l) && l !== p.url);
    const rec = {
      url: p.url, type: p.type, status: p.status, location: p.location, title: p.title, h1: p.h1,
      outbound: p.links.filter((l) => l !== p.url).length, outboundContextual: linksCtx.length,
      outboundToPlaces: linksCtx.filter((l) => l.startsWith("/places/")).length,
      inbound: inbound.get(p.url) || 0, inboundContextual: inboundCtx.get(p.url) || 0,
      links: linksCtx,
    };
    if (p.type === "guide" && p.status === 200) {
      const linked = new Set(p.links);
      rec.unlinkedMentions = placeNames
        .filter((n) => nameCount.get(n.name.toLowerCase()) === 1 && !linked.has(n.url))
        .filter((n) => new RegExp(`(^|[^A-Za-z0-9])${esc(n.name)}([^A-Za-z0-9]|$)`).test(p.body))
        .map((n) => ({ name: n.name, place: n.url }));
    }
    return rec;
  });

  const broken = [];
  for (const p of ok) for (const l of p.links) {
    if (known.has(l)) continue;
    const s = offStatus.get(l);
    if (s && (s.status === 404 || s.status === 410 || s.status === 0 || s.status >= 500)) broken.push({ from: p.url, to: l, status: s.status });
  }
  const redirected = [...offStatus].filter(([, s]) => s.status >= 300 && s.status < 400).map(([l, s]) => ({ to: l, status: s.status, location: s.location }));

  const manifest = {
    base: BASE, crawledAt: new Date().toISOString(), sitemapUrls: urls.length,
    chrome: [...chrome].sort(), pages: out, broken, redirected,
    offSitemapLinked: [...offStatus].map(([l, s]) => ({ url: l, ...s })),
  };
  writeFileSync(OUT, JSON.stringify(manifest));
  const by = (k) => out.reduce((a, p) => ((a[p[k]] = (a[p[k]] || 0) + 1), a), {});
  console.log(`crawled ${out.length} sitemap urls; status ${JSON.stringify(by("status"))}; types ${JSON.stringify(by("type"))}`);
  console.log(`chrome targets ${chrome.size}; off-sitemap targets ${offSitemap.length}; broken edges ${broken.length}; redirected targets ${redirected.length}`);
  console.log(`wrote ${OUT}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });
