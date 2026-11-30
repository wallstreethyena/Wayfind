// lib/grokBuzzServer.js — the cron side. One x_search, then only Wayfind rows.
//
// The page never imports this file. A miss, a shut switch, or a full budget
// writes nothing and does not throw.

import { sbEnv } from "./serverCache.js";
import { grokKey } from "./grokKey.js";
import { grokEnabled, paidGrokXSearch, grokSearchBody, extractGrokResponseText, GROK_SEARCH_MAX_POSTS } from "./paidGrok.js";
import { hasStoredPlacePhoto, isPlaceOwnedPhotoUrl, landingCardPhotoSrc } from "./placePhoto.js";
import { guideWhereForRecord } from "./guidePlaceAddress.js";
import { isOperational } from "./businessStatus.js";
import { isNotPublicPlace } from "./notPublicPlaces.js";
import { siteTodayStr, utcCalendarDateKey } from "./siteTime.js";
import { grokBuzzEnabled, buzzPrompt, settleBuzz, buzzCandidates, combineBuzzAgreement, grokBuzzOpenAiEnabled, BUZZ_MIN_ITEMS } from "./grokBuzz.js";
import { scoreBuzzWithOpenAi } from "./grokBuzzOpenAi.js";
import { readBoard, insertPost } from "./aiBoard/server.js";
import { LIMITS } from "./aiBoard/core.js";

const EMPTY_CATALOG = { byPlaceId: {}, byPickKey: {} };

function daysAgo(today, n) {
  const [y, m, d] = String(today).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - n);
  return utcCalendarDateKey(dt);
}

function firstJson(text) {
  const s = String(text || "");
  const start = s.indexOf("{");
  if (start < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) {
        try { return JSON.parse(s.slice(start, i + 1)); } catch { return null; }
      }
    }
  }
  return null;
}

function whereOf(name, placeId, address) {
  const where = guideWhereForRecord({ name, placeId, address }, { catalog: EMPTY_CATALOG });
  if (!where || !where.address || !where.mapsUrl) return null;
  return where;
}

export function placeRowToBuzz(row) {
  if (!row || !row.place_id || row.excluded === true || isNotPublicPlace(row.place_id) || !isOperational(row)) return null;
  const signals = row.signals && typeof row.signals === "object" ? row.signals : {};
  const stored = hasStoredPlacePhoto(row) ? landingCardPhotoSrc(row, { noSpend: true }) : "";
  const photo = stored && !stored.startsWith("/api/photo") ? stored : "";
  const where = whereOf(row.name, row.place_id, signals.official_address || signals.formattedAddress || signals.address || "");
  if (!photo || !where) return null;
  return {
    placeId: row.place_id,
    name: row.name,
    locality: row.locality || "",
    postal_city: row.postal_city || "",
    photo,
    address: where.address,
    mapsUrl: where.mapsUrl,
    href: "/p/" + encodeURIComponent(row.place_id),
    operational: true,
    excluded: false,
  };
}

export function eventRowToBuzz(row) {
  if (!row || !row.place_id || !row.slug || row.event_status === "cancelled") return null;
  const photo = isPlaceOwnedPhotoUrl(row.hero_image) ? row.hero_image : "";
  const where = whereOf(row.event_name || row.venue, row.place_id, row.address || "");
  if (!photo || !where) return null;
  return {
    placeId: row.place_id,
    name: row.event_name || row.venue,
    city: row.city || "",
    photo,
    address: where.address,
    mapsUrl: where.mapsUrl,
    href: "/florida-events/" + encodeURIComponent(row.slug),
    operational: true,
    excluded: false,
  };
}

async function restGet(deps, path) {
  const s = (deps && deps.sb) || sbEnv();
  if (!s) return [];
  const f = (deps && deps.fetch) || fetch;
  const response = await f(`${s.url}/rest/v1/${path}`, {
    headers: { apikey: s.key, authorization: "Bearer " + s.key },
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) return [];
  const rows = await response.json();
  return Array.isArray(rows) ? rows : [];
}

function idList(ids) {
  return ids.map((id) => encodeURIComponent(id)).join(",");
}

export async function runBuzzRound(deps = {}) {
  const env = deps.env || process.env;
  if (!grokBuzzEnabled(env)) return { ok: true, skipped: "disabled", posted: 0, visible: false };
  if (!grokEnabled(env)) return { ok: true, skipped: "grok_off", posted: 0, visible: false };
  const today = (deps.today || siteTodayStr)();
  const prompt = buzzPrompt(today, daysAgo(today, 7));
  const search = deps.search || (async (body) => {
    const response = await paidGrokXSearch({ apiKey: grokKey(), body });
    const raw = await response.text();
    if (!response.ok) return { ok: false, raw };
    let data = null;
    try { data = JSON.parse(raw); } catch { data = null; }
    const posts = data && data.usage && data.usage.server_side_tool_usage_details && data.usage.server_side_tool_usage_details.x_posts_fetched;
    if (Number(posts) > GROK_SEARCH_MAX_POSTS) return { ok: false, raw: "too_many_posts" };
    return { ok: true, text: extractGrokResponseText(data) };
  });
  let reply;
  try { reply = await search(grokSearchBody(prompt, today)); } catch { reply = { ok: false, raw: "unreachable" }; }
  if (!reply || !reply.ok) return { ok: false, skipped: "search_failed", reason: String((reply && reply.raw) || "").slice(0, 80), posted: 0, visible: false };
  const report = firstJson(reply.text);
  if (!report) return { ok: false, skipped: "unreadable", posted: 0, visible: false };
  const ids = [...new Set([
    ...(Array.isArray(report.matches) ? report.matches : []),
    ...(Array.isArray(report.alerts) ? report.alerts : []),
  ].map((row) => String((row && row.placeId) || "").trim()).filter(Boolean))].slice(0, 20);
  const loadPlaces = deps.loadPlaces || (async (list) => {
    if (!list.length) return [];
    const rows = await restGet(deps, `wf_inventory?select=place_id,name,locality,postal_city,signals,photo_ref,status,excluded&place_id=in.(${idList(list)})&limit=${list.length}`);
    return rows.map(placeRowToBuzz).filter(Boolean);
  });
  const loadEvents = deps.loadEvents || (async (list) => {
    if (!list.length) return [];
    const rows = await restGet(deps, `wf_events?select=place_id,slug,event_name,venue,city,address,hero_image,event_status&place_id=in.(${idList(list)})&limit=${list.length}`);
    return rows.map(eventRowToBuzz).filter(Boolean);
  });
  const places = await loadPlaces(ids);
  const events = await loadEvents(ids);
  const recommended = deps.loadRecommendedIds ? await deps.loadRecommendedIds(ids) : ids.filter((id) => places.some((row) => row.placeId === id));
  let pendingTitles = [];
  let pendingRoom = LIMITS.maxPendingProposalsPerAi;
  if (deps.loadPending) {
    const pending = await deps.loadPending();
    pendingTitles = pending.titles || [];
    pendingRoom = pending.room ?? pendingRoom;
  } else {
    try {
      const board = await readBoard(deps, { limit: 40 });
      const mine = (board.posts || []).filter((p) => p.author === "grok" && p.kind === "proposal" && p.status === "pending");
      pendingTitles = mine.map((p) => p.title);
      pendingRoom = Math.max(0, LIMITS.maxPendingProposalsPerAi - mine.length);
    } catch { pendingRoom = 0; }
  }
  const settled = settleBuzz(report, { places, events, recommendedIds: recommended, pendingTitles, pendingRoom });
  let judgment = { mode: "off", reason: "off", scores: [] };
  if (grokBuzzOpenAiEnabled(env) && settled.items.length) {
    const score = deps.scoreOpenAi || scoreBuzzWithOpenAi;
    try {
      judgment = await score({ items: settled.items, candidates: buzzCandidates(settled.items, report), report, env });
    } catch {
      judgment = { mode: "unavailable", reason: "exception", scores: [] };
    }
    if (!judgment || !["off", "capped", "scored", "unavailable"].includes(judgment.mode)) {
      judgment = { mode: "unavailable", reason: "bad_result", scores: [] };
    }
  }
  const combined = combineBuzzAgreement(settled.items, judgment);
  const saveCache = deps.saveCache || (async (payload) => {
    const s = (deps && deps.sb) || sbEnv();
    if (!s) return;
    const f = (deps && deps.fetch) || fetch;
    await f(`${s.url}/rest/v1/wf_grok_buzz`, {
      method: "POST",
      headers: { apikey: s.key, authorization: "Bearer " + s.key, "content-type": "application/json", prefer: "resolution=merge-duplicates" },
      body: JSON.stringify({ id: "current", payload, written_at: new Date().toISOString() }),
      cache: "no-store",
      redirect: "error",
    });
  });
  if (combined.publish) await saveCache({ items: combined.items, scores: combined.scores, comparison: combined.comparison });
  let posted = 0;
  for (const proposal of settled.proposals) {
    const save = deps.saveProposal || (async (p) => insertPost(deps, { author: "grok", kind: "proposal", title: p.title, body: p.body, to_provider: "owner", status: "pending" }));
    const saved = await save(proposal);
    if (saved && saved.ok !== false) posted++;
  }
  return { ok: true, skipped: null, posted, visible: combined.visible, items: combined.visible ? combined.items.length : 0, min: BUZZ_MIN_ITEMS, comparison: combined.comparison };
}
