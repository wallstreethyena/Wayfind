// lib/grokBuzz.js — pure rules for the Florida buzzing rail.
//
// Grok may only point at a place or event Wayfind already has, and only by
// the exact place id. A different town is dropped. A place that is not on
// Wayfind becomes a board proposal, never a new card. A closure, crowd, or
// weather note about a place already in a guide becomes a board proposal,
// never an edit. Nothing here ranks by payment.

import { cleanText, LIMITS } from "./aiBoard/core.js";
import { isFullStreetAddress } from "./guidePlaceAddress.js";
import { siteTodayStr } from "./siteTime.js";
import { addCalendarDays, normalizeStopDate } from "./tripDays.js";

export const BUZZ_MIN_ITEMS = 3;
export const BUZZ_PATH = "/buzzing";
const ISSUES = new Set(["closed", "packed", "weather"]);
const POST_URL = /^https:\/\/(?:x\.com|twitter\.com)\/[A-Za-z0-9_]{1,15}\/status\/\d{1,25}$/;

export function grokBuzzEnabled(env = process.env) {
  return String(env["WAYFIND_GROK_BUZZ_ENABLED"] || "").trim() === "1";
}

// OpenAI may score the places Grok already matched. It is not approved for
// live use. Exact "1" turns the check on. Anything else leaves the rail
// Grok-only and spends nothing.
export const OPENAI_TRENDS_SKU = "openai_trends";
export const OPENAI_TRENDS_DEFAULT_CAP = 300;
export const OPENAI_TRENDS_CAP_ENV = "OPENAI_TRENDS_MONTHLY_CAP";

export function grokBuzzOpenAiEnabled(env = process.env) {
  return String((env && env.WAYFIND_GROK_BUZZ_OPENAI) || "").trim() === "1";
}

/** Lane cap. A positive integer overrides. Anything else stays at 300. */
export function openaiTrendsCap(env = process.env) {
  const raw = String((env && env[OPENAI_TRENDS_CAP_ENV]) || "").trim();
  if (/^[1-9]\d{0,6}$/.test(raw)) {
    const n = Number(raw);
    if (Number.isSafeInteger(n)) return n;
  }
  return OPENAI_TRENDS_DEFAULT_CAP;
}

export function citationUrl(value) {
  const s = String(value || "").trim();
  return POST_URL.test(s) ? s : "";
}

// xAI's tool accepts whole UTC dates; the end date is exclusive.
export function buzzSearchWindow(today) {
  return { fromDate: addCalendarDays(today, -6), toDate: addCalendarDays(today, 1) };
}

// Provider metadata and model text may cite the same status under different handles.
export function buzzPostIdInWindow(url, window) {
  if (typeof url !== "string") return null;
  const id = /^https:\/\/(?:www\.)?(?:x|twitter)\.com\/(?:[A-Za-z0-9_]{1,15}|i\/web)\/status\/([1-9]\d{0,19})\/?(?:[?#][^\s]*)?$/i.exec(url.trim())?.[1];
  if (!id) return null;
  // X Snowflakes store milliseconds since X’s epoch above 22 low bits.
  const createdMs = Number((BigInt(id) >> 22n) + 1288834974657n);
  return createdMs >= Date.parse(window.fromDate + "T00:00:00Z") &&
    createdMs < Date.parse(window.toDate + "T00:00:00Z") ? id : null;
}

export function normTown(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}

export function sameTown(stated, record) {
  const want = normTown(stated);
  if (!want || !record) return false;
  const towns = [record.locality, record.postal_city, record.city, record.town].map(normTown).filter(Boolean);
  return towns.includes(want);
}

export function buzzCitations(list, window) {
  const out = [];
  for (const value of Array.isArray(list) ? list : []) {
    const url = citationUrl(value);
    if (url && !out.includes(url) && (!window || buzzPostIdInWindow(url, window))) out.push(url);
    if (out.length >= 4) break;
  }
  return out;
}

function findByNameAndTown(list, name, town) {
  const want = normTown(name);
  if (!want || !normTown(town)) return null;
  const hits = (list || []).filter((row) => row && normTown(row.name) === want && sameTown(town, row));
  return hits.length === 1 ? hits[0] : null;
}

function findRecord(ref, world) {
  const isObj = ref && typeof ref === "object";
  const id = String(isObj ? (ref.placeId || "") : (ref || "")).trim();
  if (id) {
    const name = normTown(ref.name);
    const place = (world.places || []).find((row) => row && row.placeId === id && (!name || name === normTown(row.name)));
    // An event's place ID identifies its venue. Several events can share it.
    const event = findByNameAndTown((world.events || []).filter((row) => row && row.placeId === id), ref.name, ref.town);
    return { id, place: place || null, event: event || null };
  }
  if (!isObj) return null;
  const name = String(ref.name || "").trim();
  const town = String(ref.town || "").trim();
  if (!name || !town) return null;
  const place = findByNameAndTown(world.places, name, town);
  const event = findByNameAndTown(world.events, name, town);
  if (!place && !event) return null;
  return { id: (place && place.placeId) || (event && event.placeId) || "", place, event };
}

export function railReady(record) {
  if (!record || record.excluded === true || record.operational === false) return false;
  if (!record.photo) return false;
  if (!isFullStreetAddress(record.address) || !record.mapsUrl) return false;
  if (!record.name || !record.href) return false;
  return true;
}

function asRailItem(record, statedTown, note, posts) {
  if (!sameTown(statedTown, record) || !railReady(record) || !posts.length) return null;
  return {
    placeId: record.placeId,
    name: cleanText(record.name, 80),
    town: cleanText(statedTown, 40),
    href: record.href,
    ...(record.eventLastDay ? { eventLastDay: record.eventLastDay } : {}),
    photo: record.photo,
    address: record.address,
    mapsUrl: record.mapsUrl,
    note: cleanText(note, 180),
    citations: posts,
  };
}

/**
 * Turn a parsed Grok report plus Wayfind rows into rail items and proposals.
 * `world.pendingRoom` is how many new proposals still fit under the board cap.
 */
export function settleBuzz(report, world = {}) {
  const src = report && typeof report === "object" ? report : {};
  const items = [];
  const seen = new Set();
  for (const row of Array.isArray(src.matches) ? src.matches : []) {
    const found = findRecord(row, world);
    if (!found) continue;
    const posts = buzzCitations(row.posts);
    let record = found.place || found.event;
    if (row.kind === "event") record = found.event;
    if (row.kind === "place") record = found.place;
    const item = asRailItem(record, row.town, row.note, posts);
    if (!item || seen.has(item.placeId)) continue;
    seen.add(item.placeId);
    items.push(item);
  }
  const names = new Set([
    ...(world.places || []).map((row) => normTown(row && row.name)),
    ...items.map((item) => normTown(item && item.name)),
  ].filter(Boolean));
  const proposals = [];
  const titles = new Set((world.pendingTitles || []).map((t) => String(t)));
  const room = Number.isInteger(world.pendingRoom) ? world.pendingRoom : 0;
  const pushProposal = (title, body) => {
    if (proposals.length >= room || titles.has(title) || !title || !body) return;
    titles.add(title);
    proposals.push({ title, body, status: "pending", to: "owner" });
  };
  for (const row of Array.isArray(src.unseen) ? src.unseen : []) {
    const name = cleanText(row && row.name, 80);
    const town = cleanText(row && row.town, 40);
    const posts = buzzCitations(row && row.posts);
    if (!name || !town || !posts.length || names.has(normTown(name))) continue;
    const title = cleanText("New on X: " + name, LIMITS.titleChars);
    const body = cleanText(`${name} in ${town} is being talked about on X and is not on Wayfind yet. ${row.note || ""}`, 900)
      + "\nPosts:\n" + posts.join("\n");
    pushProposal(title, body.slice(0, LIMITS.bodyChars));
  }
  const recommended = new Set(world.recommendedIds || []);
  for (const row of Array.isArray(src.alerts) ? src.alerts : []) {
    const issue = String(row && row.issue || "");
    if (!ISSUES.has(issue)) continue;
    const found = findRecord(row, world);
    const record = (found && found.place) || (found && found.event);
    const posts = buzzCitations(row && row.posts);
    if (!record || !recommended.has(record.placeId) || !sameTown(row.town, record) || !posts.length) continue;
    const title = cleanText(`Check ${record.name}: ${issue}`, LIMITS.titleChars);
    const body = cleanText(`${record.name} in ${row.town} has X posts about ${issue}. This does not change the page. ${row.note || ""}`, 900)
      + "\nPosts:\n" + posts.join("\n");
    pushProposal(title, body.slice(0, LIMITS.bodyChars));
  }
  return {
    items,
    visible: items.length >= BUZZ_MIN_ITEMS,
    reason: items.length >= BUZZ_MIN_ITEMS ? "ready" : "too_few",
    proposals,
  };
}

export function buzzEventIsCurrent(item, today) {
  if (typeof item?.href !== "string" || !item.href.startsWith("/florida-events/")) return true;
  const lastDay = normalizeStopDate(item.eventLastDay);
  return !!lastDay && lastDay >= today;
}

/** Re-check a cached rail, including events that have since ended. */
export function recheckBuzz(items, today = siteTodayStr()) {
  const window = buzzSearchWindow(today);
  const out = [];
  for (const item of Array.isArray(items) ? items : []) {
    if (!item || typeof item.placeId !== "string" || !item.placeId) continue;
    if (typeof item.photo !== "string" || !item.photo || item.photo.startsWith("/api/photo?")) continue;
    if (!isFullStreetAddress(item.address) || typeof item.mapsUrl !== "string" || !item.mapsUrl.startsWith("https://www.google.com/maps/search/")) continue;
    if (typeof item.href !== "string" || !/^\/(?:p|florida-events)\//.test(item.href)) continue;
    if (!buzzEventIsCurrent(item, today)) continue;
    const posts = buzzCitations(item.citations, window);
    if (!posts.length || !item.name || !item.town) continue;
    out.push({
      placeId: item.placeId,
      name: item.name,
      town: item.town,
      href: item.href,
      ...(item.eventLastDay ? { eventLastDay: item.eventLastDay } : {}),
      photo: item.photo,
      address: item.address,
      mapsUrl: item.mapsUrl,
      note: item.note || "",
      citations: posts,
    });
  }
  return {
    items: out,
    visible: out.length >= BUZZ_MIN_ITEMS,
    reason: out.length >= BUZZ_MIN_ITEMS ? "ready" : "too_few",
  };
}

function withCitations(items) {
  return (Array.isArray(items) ? items : []).filter((item) => item && item.placeId && buzzCitations(item.citations).length);
}

function agreedScore(row) {
  if (!row || row.relevant !== true) return null;
  const score = Number(row.score);
  return Number.isInteger(score) && score >= 1 && score <= 100 ? score : null;
}

/**
 * The evidence OpenAI is allowed to see: Wayfind rows Grok already matched,
 * their validated post links, and any short post text Grok quoted. OpenAI
 * cannot add a place by being handed a longer list.
 */
export function buzzCandidates(items, report) {
  const extra = new Map();
  const byNameTown = new Map();
  for (const row of Array.isArray(report && report.matches) ? report.matches : []) {
    const id = String(row && row.placeId || "").trim();
    if (id && !extra.has(id)) extra.set(id, row);
    const nt = `${normTown(row && row.name)}|${normTown(row && row.town)}`;
    if (normTown(row && row.name) && normTown(row && row.town) && !byNameTown.has(nt)) byNameTown.set(nt, row);
  }
  const out = [];
  for (const item of withCitations(items)) {
    const src = extra.get(item.placeId) || byNameTown.get(`${normTown(item.name)}|${normTown(item.town)}`) || {};
    out.push({
      placeId: item.placeId,
      name: cleanText(item.name, 80),
      town: cleanText(item.town, 40),
      note: cleanText(item.note, 180),
      text: cleanText(src.text || src.quote || "", 240),
      posts: buzzCitations(item.citations),
    });
  }
  return out;
}

/** Parse OpenAI's score object. Null when the body is not that object. */
export function parseOpenAiTrendScores(text) {
  let obj = null;
  try { obj = JSON.parse(String(text || "").trim()); } catch { return null; }
  if (!obj || typeof obj !== "object" || Array.isArray(obj) || !Array.isArray(obj.scores)) return null;
  const out = [];
  const seen = new Set();
  for (const row of obj.scores) {
    const placeId = String(row && row.placeId || "").trim();
    if (!placeId || seen.has(placeId) || placeId.length > 200) continue;
    seen.add(placeId);
    const score = Number(row && row.score);
    const clean = Number.isInteger(score) && score >= 0 && score <= 100 ? score : null;
    out.push({ placeId, relevant: agreedScore({ relevant: row && row.relevant, score: clean }) != null, score: clean });
  }
  return out;
}

/**
 * Decide the rail from Grok's matches plus OpenAI's scores.
 * OpenAI off or capped keeps every Grok match (today's rail).
 * A scored round keeps a place only when OpenAI also calls it relevant.
 * A place OpenAI names that Grok did not match is ignored.
 * A row without a real X citation is ignored in every mode.
 * Order stays Grok's order. Score never reorders the rail.
 */
export function combineBuzzAgreement(items, openai) {
  const list = withCitations(items);
  const mode = openai && openai.mode;
  const scores = {};
  if (mode === "off" || mode === "capped") {
    for (const item of list) scores[item.placeId] = { grok: { relevant: true }, openai: null };
    const visible = list.length >= BUZZ_MIN_ITEMS;
    return {
      items: list,
      visible,
      reason: mode === "capped" ? "grok_only_capped" : "grok_only",
      scores,
      comparison: { agreed: list.length, disagreed: 0, mode: "grok_only", reason: mode },
      publish: visible,
    };
  }
  if (mode !== "scored") {
    return {
      items: [],
      visible: false,
      reason: "openai_unavailable",
      scores,
      comparison: { agreed: 0, disagreed: list.length, mode: "both", reason: "unavailable" },
      publish: false,
    };
  }
  const byId = new Map();
  for (const row of Array.isArray(openai.scores) ? openai.scores : []) {
    const id = String(row && row.placeId || "").trim();
    if (!id || byId.has(id)) continue;
    byId.set(id, row);
  }
  const kept = [];
  let agreed = 0;
  let disagreed = 0;
  for (const item of list) {
    const row = byId.get(item.placeId);
    const score = agreedScore(row);
    const relevant = score != null;
    scores[item.placeId] = {
      grok: { relevant: true },
      openai: { relevant, score: row && Number.isInteger(Number(row.score)) && Number(row.score) >= 0 && Number(row.score) <= 100 ? Number(row.score) : null },
    };
    if (relevant) { agreed++; kept.push(item); }
    else disagreed++;
  }
  const visible = kept.length >= BUZZ_MIN_ITEMS;
  return {
    items: kept,
    visible,
    reason: visible ? "agreed" : "too_few",
    scores,
    comparison: { agreed, disagreed, mode: "both", reason: "scored" },
    publish: true,
  };
}

export function buzzPrompt(today, fromDate, maxPosts = 30) {
  // 30 matches GROK_SEARCH_MAX_POSTS. The live cron passes that constant.
  // The x_search tool has no max-results field, so this sentence is the request limit.
  const limit = Number.isInteger(maxPosts) && maxPosts >= 1 ? maxPosts : 30;
  return {
    fromDate,
    system: [
      "You look at public X posts about Florida places and events.",
      "Reply with ONE JSON object and nothing else.",
      "Make one targeted X keyword or semantic search for people discussing named Florida venues or events.",
      "Set the retrieval limit to " + limit + " posts in that search call. Do not expand threads, quoted posts, or user profiles.",
      "Use only posts returned by that call, and copy their exact status URLs into the matching row.",
      "Each post must identify the Florida venue or event in that row. Give the exact venue or event name and town, and describe what the cited posts say.",
      "Omit rows without a supporting post in the date window. Empty arrays are valid.",
      "Do not invent a place id. Leave placeId empty unless you are sure it is the venue's existing Google place id.",
      "Do not use web search.",
      "Never say a place should rank higher because someone paid.",
      "matches: Florida places or events people are talking about on X that Wayfind may list.",
      "unseen: hot places that are not Wayfind listings. No place id.",
      "alerts: only closed, packed, or weather trouble at a Florida venue or event.",
    ].join(" "),
    user: `Florida posts from ${fromDate} through ${today}. JSON shape: {"matches":[{"placeId":"","name":"","town":"","kind":"place","note":"","posts":[]}],"unseen":[{"name":"","town":"","note":"","posts":[]}],"alerts":[{"placeId":"","name":"","town":"","issue":"closed","note":"","posts":[]}]}`,
  };
}
