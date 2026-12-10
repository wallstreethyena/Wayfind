// lib/editorialIndexRecheck.js — the nightly polite re-check behind the
// Florida Experiences Editorial Index (owner Phases 3E to 3G, Dec 10 2026).
//
// For every venue that is live on the site (lib/editorialIndex.js
// isListable), it re-reads the venue's own website and its reservations or
// ordering page, once each, to catch a closure, a move or new hours. It only
// REPORTS: a change opens an alert row for editorial review
// (wf_editorial_index_watch, shown in the Command Center). It never edits the
// index and never publishes anything.
//
// Manners (coordinator brief):
//   - identifies as "WayfindBot/1.0 (https://gowayfind.com)", no personal contact;
//   - reads robots.txt for each host first and skips any path it disallows
//     (a robots.txt that cannot be read is treated as allowing, per RFC 9309,
//     except a 401/403 which is treated as disallowing everything);
//   - one request per page per night, at most one at a time per host;
//   - a 403, 429, 5xx or timeout is "unknown" and raises nothing.

import { createHash } from "node:crypto";
import { allVenues, isListable } from "./editorialIndex.js";

export const RECHECK_UA = "WayfindBot/1.0 (https://gowayfind.com)";
export const RECHECK_TIMEOUT_MS = 9000;
const MAX_BYTES = 1_500_000;

// ---------- robots.txt ----------

/** Rules that apply to WayfindBot: its own group if present, else "*". */
export function parseRobots(text) {
  const groups = [];
  let cur = null;
  let lastWasAgent = false;
  for (const raw of String(text || "").split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    if (!line) continue;
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const val = m[2].trim();
    if (key === "user-agent") {
      if (!cur || !lastWasAgent) { cur = { agents: [], rules: [] }; groups.push(cur); }
      cur.agents.push(val.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!cur) continue;
    if (key === "allow" || key === "disallow") cur.rules.push({ allow: key === "allow", path: val });
  }
  const mine = groups.filter((g) => g.agents.some((a) => a !== "*" && "wayfindbot".includes(a.replace(/\/.*$/, ""))));
  const chosen = mine.length ? mine : groups.filter((g) => g.agents.includes("*"));
  return chosen.flatMap((g) => g.rules);
}

function ruleMatches(pattern, path) {
  if (!pattern) return false;
  const anchored = pattern.endsWith("$");
  const body = (anchored ? pattern.slice(0, -1) : pattern).split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*");
  return new RegExp("^" + body + (anchored ? "$" : "")).test(path);
}

/** Longest matching rule wins; Allow wins a tie. An empty Disallow allows all. */
export function robotsAllows(rules, path) {
  let best = null;
  for (const r of rules) {
    if (!r.allow && r.path === "") continue;
    if (!ruleMatches(r.path, path)) continue;
    if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow)) best = r;
  }
  return !best || best.allow;
}

// ---------- page facts ----------

export function pageText(html) {
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr|section)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&rsquo;/g, "'")
    .replace(/[ \t]+/g, " ");
}

const FACT_LINE = /\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*\b|\b\d{1,2}(:\d\d)?\s?(am|pm)\b|\bclosed\b|\breservation|\bwalk[ -]?ins?\b|\bopen(ing)? (daily|hours|at)\b/i;
export const CLOSURE_WORDS = /\b(permanently closed|closed permanently|closed for good|we have closed|we('| ha)ve closed our doors|closing our doors|final (day|night|service) (is|was|will be)|thank you for \d+ years|we are now closed|has closed)\b/i;
const MOVE_WORDS = /\b(we('ve| have)? moved|new location|now located at|relocat(ed|ing) to)\b/i;

/** The lines that carry hours, closures and booking policy, normalized. */
export function factLines(text) {
  const seen = new Set();
  for (const raw of String(text).split("\n")) {
    const line = raw.replace(/\s+/g, " ").trim();
    if (line.length < 4 || line.length > 220 || !FACT_LINE.test(line)) continue;
    // Drop lines that are only a date stamp or a countdown, which change daily.
    if (/^(today|updated|last updated|©|copyright)\b/i.test(line)) continue;
    seen.add(line.toLowerCase());
  }
  return [...seen].sort();
}

export function addressFound(text, address) {
  if (!address || !address.street) return null;
  const m = String(address.street).match(/^(\d+)\s+(?:[NSEW]\.?\s+)?([A-Za-z][A-Za-z'.]+)/);
  if (!m) return null;
  const t = String(text).toLowerCase();
  return t.includes(m[1]) && t.includes(m[2].toLowerCase().replace(/\.$/, ""));
}

export function factsFor(html, { address, kind }) {
  const text = pageText(html);
  const lines = factLines(text);
  return {
    factsHash: createHash("sha256").update(lines.join("\n")).digest("hex").slice(0, 32),
    factCount: lines.length,
    addressFound: kind === "booking" ? null : addressFound(text, address),
    closureHint: CLOSURE_WORDS.test(text) ? (text.match(CLOSURE_WORDS) || [""])[0].slice(0, 80) : null,
    moveHint: MOVE_WORDS.test(text) ? (text.match(MOVE_WORDS) || [""])[0].slice(0, 80) : null,
  };
}

// ---------- what to check ----------

/** One row per distinct URL of each live venue: its site, evidence page and booking page. */
export function recheckTargets(venues = allVenues()) {
  const out = new Map();
  for (const r of venues) {
    if (!isListable(r)) continue;
    const add = (url, kind) => {
      if (!/^https?:\/\//.test(url || "")) return;
      const u = url.replace(/^http:\/\//, "https://");
      if (!out.has(u)) out.set(u, { url: u, venueId: r.id, venueName: r.name, kind, address: r.address || null });
    };
    add(r.verification && r.verification.evidence_url, "official");
    add(r.official_url, "official");
    add(r.booking && r.booking.url, "booking");
  }
  return [...out.values()];
}

// ---------- comparing ----------

/**
 * What changed since the last good read. Returns an alert sentence or null.
 * The first read of a page only sets its baseline. "unknown" never alerts.
 */
export function compareRead(prev, cur) {
  if (cur.outcome === "gone") return `The page now answers HTTP ${cur.status}. The venue may have closed or moved its site.`;
  if (cur.outcome !== "ok") return null;
  if (cur.closureHint) return `The page mentions "${cur.closureHint}". Check whether the venue closed.`;
  if (!prev || !prev.facts_hash) return null;
  if (cur.moveHint && !prev.move_hint) return `The page now mentions "${cur.moveHint}". Check for a new address.`;
  if (prev.address_found === true && cur.addressFound === false) return "The street address we show is no longer on the venue's page. Check for a move.";
  if (cur.factsHash !== prev.facts_hash && cur.factCount > 0) return "The hours or booking wording on this page changed. Check hours, closed days and booking rules.";
  return null;
}

// ---------- fetching ----------

async function timedFetch(fetchImpl, url, init = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), RECHECK_TIMEOUT_MS);
  try {
    return await fetchImpl(url, { ...init, redirect: "follow", cache: "no-store", signal: ctrl.signal, headers: { "User-Agent": RECHECK_UA, Accept: "text/html,text/plain;q=0.9,*/*;q=0.5", ...(init.headers || {}) } });
  } finally { clearTimeout(t); }
}

async function readCapped(res) {
  const text = await res.text();
  return text.length > MAX_BYTES ? text.slice(0, MAX_BYTES) : text;
}

/** robots rules for a host, cached per run. null = all disallowed. */
export async function robotsFor(origin, fetchImpl, cache) {
  if (cache.has(origin)) return cache.get(origin);
  let rules = [];
  try {
    const res = await timedFetch(fetchImpl, origin + "/robots.txt");
    if (res.status === 401 || res.status === 403) rules = null;
    else if (res.ok) rules = parseRobots(await readCapped(res));
  } catch { rules = []; }
  cache.set(origin, rules);
  return rules;
}

/** Read one target politely. Never throws. */
export async function readTarget(target, { fetchImpl = fetch, robotsCache = new Map() } = {}) {
  let u;
  try { u = new URL(target.url); } catch { return { outcome: "unknown", status: null, note: "bad url" }; }
  const rules = await robotsFor(u.origin, fetchImpl, robotsCache);
  if (rules === null || !robotsAllows(rules, u.pathname + u.search)) return { outcome: "skipped", status: null, robotsAllowed: false, note: "robots.txt disallows this page" };
  try {
    const res = await timedFetch(fetchImpl, target.url);
    if (res.status === 404 || res.status === 410) return { outcome: "gone", status: res.status, robotsAllowed: true };
    if (!res.ok) return { outcome: "unknown", status: res.status, robotsAllowed: true, note: `HTTP ${res.status}` };
    const html = await readCapped(res);
    return { outcome: "ok", status: res.status, robotsAllowed: true, ...factsFor(html, target) };
  } catch (e) {
    return { outcome: "unknown", status: null, robotsAllowed: true, note: e && e.name === "AbortError" ? "timeout" : "fetch failed" };
  }
}

/** Run targets with at most `limit` in flight and never two on one host at once. */
export async function runPolitely(targets, worker, limit = 6) {
  const busy = new Set();
  const queue = [...targets];
  const out = [];
  async function lane() {
    while (queue.length) {
      const idx = queue.findIndex((t) => !busy.has(new URL(t.url).host));
      if (idx === -1) { await new Promise((r) => setTimeout(r, 50)); continue; }
      const [t] = queue.splice(idx, 1);
      const host = new URL(t.url).host;
      busy.add(host);
      try { out.push({ target: t, read: await worker(t) }); } finally { busy.delete(host); }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, targets.length) }, lane));
  return out;
}
