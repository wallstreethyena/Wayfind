// lib/grokBuzz.js — pure rules for the Florida buzzing rail.
//
// Grok may only point at a place or event Wayfind already has, and only by
// the exact place id. A different town is dropped. A place that is not on
// Wayfind becomes a board proposal, never a new card. A closure, crowd, or
// weather note about a place already in a guide becomes a board proposal,
// never an edit. Nothing here ranks by payment.

import { cleanText, LIMITS } from "./aiBoard/core.js";
import { isFullStreetAddress } from "./guidePlaceAddress.js";

export const BUZZ_MIN_ITEMS = 3;
export const BUZZ_PATH = "/buzzing";
const ISSUES = new Set(["closed", "packed", "weather"]);
const POST_URL = /^https:\/\/(?:x\.com|twitter\.com)\/[A-Za-z0-9_]{1,15}\/status\/\d{1,25}$/;

export function grokBuzzEnabled(env = process.env) {
  return String(env["WAYFIND_GROK_BUZZ_ENABLED"] || "").trim() === "1";
}

export function citationUrl(value) {
  const s = String(value || "").trim();
  return POST_URL.test(s) ? s : "";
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

function citations(list) {
  const out = [];
  for (const value of Array.isArray(list) ? list : []) {
    const url = citationUrl(value);
    if (url && !out.includes(url)) out.push(url);
    if (out.length >= 4) break;
  }
  return out;
}

function findRecord(placeId, world) {
  const id = String(placeId || "").trim();
  if (!id) return null;
  const place = (world.places || []).find((row) => row && row.placeId === id);
  const event = (world.events || []).find((row) => row && row.placeId === id);
  return { id, place: place || null, event: event || null };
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
    const found = findRecord(row && row.placeId, world);
    if (!found) continue;
    const posts = citations(row.posts);
    const prefer = String(row.kind || "") === "event" ? found.event : found.place;
    const other = prefer === found.event ? found.place : found.event;
    const item = asRailItem(prefer, row.town, row.note, posts) || asRailItem(other, row.town, row.note, posts);
    if (!item || seen.has(item.placeId)) continue;
    seen.add(item.placeId);
    items.push(item);
  }
  const names = new Set((world.places || []).map((row) => normTown(row && row.name)).filter(Boolean));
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
    const posts = citations(row && row.posts);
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
    const found = findRecord(row.placeId, world);
    const record = (found && found.place) || (found && found.event);
    const posts = citations(row && row.posts);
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

/** Re-check a cached rail. Drops anything that no longer has a photo, address, or real post. */
export function recheckBuzz(items) {
  const out = [];
  for (const item of Array.isArray(items) ? items : []) {
    if (!item || typeof item.placeId !== "string" || !item.placeId) continue;
    if (typeof item.photo !== "string" || !item.photo || item.photo.startsWith("/api/photo?")) continue;
    if (!isFullStreetAddress(item.address) || typeof item.mapsUrl !== "string" || !item.mapsUrl.startsWith("https://www.google.com/maps/search/")) continue;
    if (typeof item.href !== "string" || !/^\/(?:p|florida-events)\//.test(item.href)) continue;
    const posts = citations(item.citations);
    if (!posts.length || !item.name || !item.town) continue;
    out.push({ ...item, citations: posts });
  }
  return {
    items: out,
    visible: out.length >= BUZZ_MIN_ITEMS,
    reason: out.length >= BUZZ_MIN_ITEMS ? "ready" : "too_few",
  };
}

export function buzzPrompt(today, fromDate) {
  return {
    fromDate,
    system: [
      "You look at public X posts about Florida places and events.",
      "Reply with ONE JSON object and nothing else.",
      "Do not invent a place id. Leave placeId empty unless you are sure it is the venue's existing Google place id.",
      `Use at most ${12} posts. Do not look up user profiles. Do not use web search.`,
      "Never say a place should rank higher because someone paid.",
      "matches: places or events you believe Wayfind already lists.",
      "unseen: hot places that are not Wayfind listings. No place id.",
      "alerts: only closed, packed, or weather trouble at a place you believe Wayfind already recommends.",
    ].join(" "),
    user: `TODAY ${today}. Florida only. JSON shape: {"matches":[{"placeId":"","town":"","kind":"place","note":"","posts":["https://x.com/name/status/1"]}],"unseen":[{"name":"","town":"","note":"","posts":[]}],"alerts":[{"placeId":"","town":"","issue":"closed","note":"","posts":[]}]}`,
  };
}
