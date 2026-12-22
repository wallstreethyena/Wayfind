#!/usr/bin/env node
// Read-only scan of production. No paid APIs, no database writes, no /api/ routes.
//
//   node scripts/improvement-scan.mjs
//
// Writes docs/improvement-loop/scan-latest.json and merges new rows into
// docs/improvement-loop/backlog.json. Same problem id is updated while it is
// still open. Shipped, measured, and dropped rows are left alone.

import { readFileSync, writeFileSync, renameSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { siteTodayStr } from "../lib/siteTime.js";
import {
  ORIGIN,
  LIMITS,
  analyzePage,
  bestUrlFinding,
  collectImageUrls,
  collectInternalLinks,
  collectOutboundUrls,
  finalizeFindings,
  imageFinding,
  internal404Finding,
  isRequestAllowed,
  keepSlowFindings,
  mergeFindings,
  outboundFinding,
  planFetches,
  validateBacklog,
} from "./lib/improvementLoop.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LOOP = path.join(ROOT, "docs", "improvement-loop");
const UA = "WayfindImprovementScan/1.0 (+https://www.gowayfind.com)";

let nextAt = 0;
let consecutive429 = 0;
let stopReason = "";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function takeSlot() {
  const now = Date.now();
  const wait = Math.max(0, nextAt - now);
  nextAt = Math.max(now, nextAt) + LIMITS.minIntervalMs;
  if (wait) await sleep(wait);
}

async function politeFetch(url, { method = "GET", kind = "page", readBody = false } = {}) {
  if (stopReason) return { url, status: 0, error: stopReason, html: "", durationMs: 0 };
  const allowedKind = kind === "image" ? "image" : kind === "outbound" ? "outbound" : "page";
  if (!isRequestAllowed(url, allowedKind)) return { url, status: 0, error: "refused", html: "", durationMs: 0 };
  await takeSlot();
  const started = Date.now();
  let res;
  try {
    res = await fetch(url, {
      method,
      redirect: "follow",
      signal: AbortSignal.timeout(LIMITS.timeoutMs),
      headers: {
        "user-agent": UA,
        accept: readBody ? "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8" : "*/*",
      },
    });
  } catch (error) {
    return { url, status: 0, error: error.name || "error", html: "", durationMs: Date.now() - started };
  }
  if (res.status === 429) {
    consecutive429 += 1;
    try { await res.body?.cancel(); } catch { /* already closed */ }
    if (consecutive429 >= 8) {
      stopReason = "stopped after repeated HTTP 429";
      return { url, status: 429, error: stopReason, html: "", durationMs: Date.now() - started };
    }
    await sleep(5000);
    return politeFetch(url, { method, kind, readBody });
  }
  consecutive429 = 0;
  let html = "";
  if (readBody && res.body) {
    const reader = res.body.getReader();
    const chunks = [];
    let size = 0;
    while (size < LIMITS.maxBodyBytes) {
      const step = await reader.read();
      if (step.done) break;
      size += step.value.length;
      chunks.push(step.value);
    }
    try { await reader.cancel(); } catch { /* already finished */ }
    html = Buffer.concat(chunks).toString("utf8");
  } else {
    try { await res.body?.cancel(); } catch { /* no body */ }
  }
  return { url, status: res.status, error: "", html, durationMs: Date.now() - started };
}

async function mapPool(items, fn) {
  const out = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(LIMITS.concurrency, items.length) }, async () => {
    while (!stopReason && cursor < items.length) {
      const index = cursor;
      cursor += 1;
      out[index] = await fn(items[index], index);
    }
  });
  await Promise.all(workers);
  return out;
}

function writeJson(file, data) {
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n");
  renameSync(tmp, file);
}

function locsFrom(xml) {
  return [...String(xml || "").matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((match) => match[1].replace(/&amp;/g, "&"));
}

async function loadSitemap() {
  const first = await politeFetch(`${ORIGIN}/sitemap.xml`, { readBody: true });
  if (first.status !== 200 || !first.html) throw new Error(`sitemap request failed (${first.status || first.error})`);
  let urls = locsFrom(first.html);
  if (/<sitemapindex[\s>]/i.test(first.html)) {
    const children = [];
    for (const loc of urls.slice(0, 20)) {
      if (!isRequestAllowed(loc, "page")) continue;
      const child = await politeFetch(loc, { readBody: true });
      if (child.status === 200) children.push(...locsFrom(child.html));
    }
    urls = children;
  }
  const kept = [];
  const seen = new Set();
  for (const loc of urls) {
    let parsed;
    try { parsed = new URL(loc); } catch { continue; }
    if (parsed.hostname !== "www.gowayfind.com") continue;
    if (!isRequestAllowed(parsed.href, "page")) continue;
    parsed.hash = "";
    const clean = parsed.href;
    if (seen.has(clean)) continue;
    seen.add(clean);
    kept.push(clean);
  }
  if (!kept.length) throw new Error("sitemap had no production URLs");
  return kept;
}

function readBacklog() {
  const file = path.join(LOOP, "backlog.json");
  const data = JSON.parse(readFileSync(file, "utf8"));
  const errors = validateBacklog(data);
  if (errors.length) throw new Error(`backlog.json is invalid: ${errors.slice(0, 5).join("; ")}`);
  return data;
}

async function main() {
  const today = siteTodayStr();
  const started = Date.now();
  console.error(`improvement-scan: today ${today} (US Eastern), origin ${ORIGIN}`);
  const sitemap = await loadSitemap();
  const plan = planFetches(sitemap);
  console.error(`improvement-scan: ${sitemap.length} sitemap URLs, ${plan.get.length} full reads, ${plan.head.length} status checks`);

  const findings = [];
  const imageQueue = [];
  const outboundQueue = [];
  const internalQueue = [];
  const seenImage = new Set();
  const seenOutbound = new Set();
  const seenInternal = new Set(sitemap);
  let measured = 0;
  let getDone = 0;
  let headDone = 0;

  await mapPool(plan.get, async (url) => {
    const res = await politeFetch(url, { readBody: true });
    getDone += 1;
    if (getDone % 50 === 0) console.error(`improvement-scan: full reads ${getDone}/${plan.get.length}`);
    if (res.status === 200) measured += 1;
    findings.push(...analyzePage({ url, status: res.status, html: res.html, durationMs: res.durationMs, today }));
    if (res.status === 200 && res.html) {
      for (const src of collectImageUrls(res.html, url)) {
        if (imageQueue.length >= LIMITS.imageChecks) break;
        if (seenImage.has(src)) continue;
        seenImage.add(src);
        imageQueue.push({ page: url, url: src });
        break;
      }
      for (const href of collectOutboundUrls(res.html, url)) {
        if (outboundQueue.length >= LIMITS.outboundChecks || seenOutbound.has(href)) continue;
        seenOutbound.add(href);
        outboundQueue.push({ page: url, url: href });
        break;
      }
      for (const href of collectInternalLinks(res.html, url)) {
        if (internalQueue.length >= LIMITS.extraInternalChecks || seenInternal.has(href)) continue;
        seenInternal.add(href);
        internalQueue.push({ page: url, url: href });
        break;
      }
    }
  });

  await mapPool(plan.head, async (url) => {
    const res = await politeFetch(url, { method: "HEAD" });
    headDone += 1;
    if (headDone % 100 === 0) console.error(`improvement-scan: status checks ${headDone}/${plan.head.length}`);
    if (res.status === 404 || res.status === 410 || (res.status >= 500 && res.status <= 599)) {
      findings.push(...analyzePage({ url, status: res.status, html: "", durationMs: res.durationMs, today }));
    }
  });

  let imagesChecked = 0;
  await mapPool(imageQueue, async (item) => {
    const res = await politeFetch(item.url, { method: "HEAD", kind: "image" });
    imagesChecked += 1;
    if (res.status === 404 || res.status === 410 || (res.status >= 500 && res.status <= 599)) {
      findings.push(imageFinding(item.page, item.url, res.status));
    }
  });

  let outboundChecked = 0;
  await mapPool(outboundQueue, async (item) => {
    const res = await politeFetch(item.url, { method: "HEAD", kind: "outbound" });
    outboundChecked += 1;
    if (res.status === 404 || res.status === 410 || (res.status >= 500 && res.status <= 599)) {
      findings.push(outboundFinding(item.page, item.url, res.status));
    }
  });

  let internalChecked = 0;
  await mapPool(internalQueue, async (item) => {
    const res = await politeFetch(item.url, { method: "HEAD" });
    internalChecked += 1;
    if (res.status === 404 || res.status === 410 || (res.status >= 500 && res.status <= 599)) {
      findings.push(internal404Finding(item.page, item.url, res.status));
    }
  });

  for (const url of sitemap) {
    const hit = bestUrlFinding(url);
    if (hit) findings.push(hit);
  }

  const slowed = keepSlowFindings(findings, measured);
  const finalFindings = finalizeFindings(slowed.findings);
  const backlog = readBacklog();
  const merged = mergeFindings(backlog, finalFindings, today);
  writeJson(path.join(LOOP, "backlog.json"), merged.backlog);

  const scan = {
    version: 1,
    scannedAt: new Date().toISOString(),
    origin: ORIGIN,
    today,
    sitemapUrlCount: sitemap.length,
    complete: !stopReason,
    stoppedReason: stopReason || null,
    durationMs: Date.now() - started,
    limits: LIMITS,
    fetched: {
      get: getDone,
      head: headDone,
      images: imagesChecked,
      outbound: outboundChecked,
      extraInternal: internalChecked,
    },
    slowSuppressed: slowed.suppressed,
    added: merged.added,
    updated: merged.updated,
    findings: finalFindings.map((row) => ({
      id: row.id,
      category: row.category,
      ruleKey: row.ruleKey,
      page: row.page,
      place: row.place || "",
      problem: row.problem,
      evidence: row.evidence || "",
      blockedBy: row.blockedBy || "",
    })),
  };
  writeJson(path.join(LOOP, "scan-latest.json"), scan);
  console.error(`improvement-scan: ${finalFindings.length} findings, ${merged.added} new, ${merged.updated} updated, complete=${scan.complete}`);
  console.log(JSON.stringify({
    today,
    complete: scan.complete,
    sitemapUrlCount: sitemap.length,
    findings: finalFindings.length,
    added: merged.added,
    updated: merged.updated,
    stoppedReason: scan.stoppedReason,
  }));
  if (stopReason) process.exit(2);
}

main().catch((error) => {
  console.error(`improvement-scan: ${error.message}`);
  process.exit(1);
});
