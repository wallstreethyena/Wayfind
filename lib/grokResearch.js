// Pure rules for using cached X posts as private research.
// A row is kept only when the id is already in the packet, the town matches,
// and the post is a real x.com status URL. Scores are not read or written.

import { buzzEventIsCurrent, citationUrl, sameTown } from "./grokBuzz.js";
import { siteTodayStr } from "./siteTime.js";

function daysAgo(today, n) {
  const [y, m, d] = String(today || "").split("-").map(Number);
  if (!y || !m || !d) return "";
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - n);
  const pad = (v) => String(v).padStart(2, "0");
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

function packetRecords(packet) {
  const rows = [
    ...(packet && Array.isArray(packet.trendingPicks) ? packet.trendingPicks : []),
    ...(packet && packet.holiday && Array.isArray(packet.holiday.events) ? packet.holiday.events : []),
    ...(packet && packet.holiday && Array.isArray(packet.holiday.places) ? packet.holiday.places : []),
  ];
  const seen = new Set();
  const out = [];
  for (const row of rows) {
    if (!row || !row.id || seen.has(row.id)) continue;
    seen.add(row.id);
    out.push(row);
  }
  return out;
}

function recordMatchesId(record, id) {
  if (!record || !id) return false;
  if (record.id === id) return true;
  if (record.placeId && (record.placeId === id || record.id === "pl:" + id)) return true;
  if (record.slug && (record.slug === id || record.id === "ev:" + id)) return true;
  return false;
}

function postsOf(list) {
  const out = [];
  for (const value of Array.isArray(list) ? list : []) {
    const url = citationUrl(value);
    if (url && !out.includes(url)) out.push(url);
    if (out.length >= 4) break;
  }
  return out;
}

/**
 * Keep cited rows that name a verified packet id in the same town.
 * Unknown ids are dropped. This does not create events.
 */
export function settlePacketMatches(report, packet) {
  const records = packetRecords(packet);
  const matches = [];
  const seen = new Set();
  const rows = report && Array.isArray(report.matches) ? report.matches : [];
  for (const row of rows) {
    const id = String((row && (row.placeId || row.id)) || "").trim();
    const posts = postsOf(row && (row.posts || row.citations));
    if (!id || !posts.length) continue;
    const hits = records.filter((record) => recordMatchesId(record, id));
    if (!hits.length) continue;
    const wantEvent = String(row.kind || "") === "event";
    const record = hits.find((item) => (wantEvent ? item.kind === "event" : item.kind === "place")) || hits[0];
    const townRecord = { locality: record.city, postal_city: record.city, city: record.city, town: record.city };
    if (!sameTown(row.town, townRecord)) continue;
    if (seen.has(record.id)) continue;
    seen.add(record.id);
    matches.push({
      id: record.id,
      kind: record.kind,
      name: record.name,
      town: String(row.town || record.city || "").trim(),
      posts,
      note: String(row.note || "").replace(/\s+/g, " ").trim().slice(0, 180),
    });
  }
  return matches;
}

/** Attach citations beside the packet. Rank and signalStrength stay as they were. */
export function mergeGrokResearch(packet, matches, meta = {}) {
  if (!packet || !meta || !meta.day) return packet;
  return {
    ...packet,
    xResearch: {
      day: meta.day,
      status: meta.status || "cache",
      private: true,
      matches: Array.isArray(matches) ? matches : [],
    },
  };
}

/** One X search grounded on the packet's own next-10-day events and places. */
export function intelSearchPrompt(packet, today) {
  const verified = packetRecords(packet).slice(0, 24).map((row) => ({
    id: row.id,
    kind: row.kind,
    name: String(row.name || "").slice(0, 80),
    town: String(row.city || "").slice(0, 40),
    dates: row.startDate ? `${row.startDate} to ${row.endDate || row.startDate}` : "",
  }));
  return {
    fromDate: daysAgo(today, 7),
    system: [
      "You look at public X posts about the verified Florida places and events listed by the user.",
      "Reply with ONE JSON object and nothing else.",
      "Use only ids from that list. Do not invent a place, an event, or an id.",
      "Use at most 12 posts. Do not look up user profiles. Do not use web search.",
      "Each post URL must be an https://x.com status link.",
    ].join(" "),
    user: `TODAY ${today}. JSON shape: {"matches":[{"placeId":"","town":"","kind":"place","note":"","posts":["https://x.com/name/status/1"]}]} Verified: ${JSON.stringify(verified)}`,
  };
}

export function hasVerifiedRecords(packet) {
  return packetRecords(packet).length > 0;
}

/** Cache rows for one exact city. Other towns and bad post URLs are left out. */
export function catalogRowsForCity(items, city, today = siteTodayStr()) {
  const out = [];
  const seen = new Set();
  for (const item of Array.isArray(items) ? items : []) {
    if (!item || !item.placeId || !item.name) continue;
    if (!buzzEventIsCurrent(item, today)) continue;
    if (!sameTown(city, { locality: item.town, postal_city: item.town, city: item.town, town: item.town })) continue;
    const posts = postsOf(item.citations || item.posts);
    if (!posts.length) continue;
    const event = typeof item.href === "string" && item.href.startsWith("/florida-events/");
    const slug = event ? decodeURIComponent(item.href.slice("/florida-events/".length).split(/[?#]/)[0]) : "";
    const id = event && slug ? "event:" + slug : String(item.placeId);
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      placeId: item.placeId,
      name: item.name,
      city: String(item.town || city).trim(),
      town: String(item.town || city).trim(),
      address: item.address || "",
      mapsUrl: item.mapsUrl || "",
      photo: item.photo || "",
      href: item.href || "",
      kind: event ? "event" : "place",
      itemType: event ? "event" : "place",
      postUrl: posts[0],
      take: item.note || "",
    });
  }
  return out;
}
