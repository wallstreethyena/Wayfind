// One X search per Eastern day for the Florida monitor. Later runs reuse
// wf_grok_buzz. A shut switch, a full cap, or a bad reply leaves the packet
// deterministic and does not throw.

import { sbEnv } from "./serverCache.js";
import { grokKey } from "./grokKey.js";
import {
  grokEnabled, paidGrokXSearch, grokSearchBody, extractGrokResponseText, GROK_SEARCH_MAX_POSTS, keepWithinPostCap,
} from "./paidGrok.js";
import {
  settlePacketMatches, mergeGrokResearch, intelSearchPrompt, hasVerifiedRecords,
} from "./grokResearch.js";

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

function reportFromItems(items) {
  return {
    matches: (Array.isArray(items) ? items : []).map((item) => ({
      placeId: item && (item.placeId || item.id),
      town: item && item.town,
      kind: item && typeof item.href === "string" && item.href.startsWith("/florida-events/") ? "event" : (item && item.kind) || "place",
      note: item && item.note,
      posts: item && (item.posts || item.citations),
    })),
  };
}

function unionMatches(lists) {
  const out = [];
  const seen = new Set();
  for (const list of lists) {
    for (const row of list || []) {
      if (!row || !row.id || seen.has(row.id)) continue;
      seen.add(row.id);
      out.push(row);
    }
  }
  return out;
}

function stampedPayload(cache, today, matches, status, extra) {
  const prev = cache && cache.payload && typeof cache.payload === "object" ? cache.payload : {};
  return {
    ...prev,
    items: Array.isArray(prev.items) ? prev.items : [],
    intel: { day: today, status, matches, ...(extra && typeof extra === "object" ? extra : {}) },
  };
}

async function defaultSearch(body) {
  try {
    const response = await paidGrokXSearch({ apiKey: grokKey(), body });
    const raw = await response.text();
    if (!response.ok) return { ok: false, reason: raw.slice(0, 120) };
    let data = null;
    try { data = JSON.parse(raw); } catch { data = null; }
    const posts = data && data.usage && data.usage.server_side_tool_usage_details && data.usage.server_side_tool_usage_details.x_posts_fetched;
    return { ok: true, text: extractGrokResponseText(data), fetchedPosts: Number(posts) };
  } catch {
    return { ok: false, reason: "unreachable" };
  }
}

async function defaultSave(deps, payload) {
  const s = (deps && deps.sb) || sbEnv();
  if (!s) return;
  const f = (deps && deps.fetchImpl) || fetch;
  await f(`${s.url}/rest/v1/wf_grok_buzz`, {
    method: "POST",
    headers: {
      apikey: s.key,
      authorization: "Bearer " + s.key,
      "content-type": "application/json",
      prefer: "resolution=merge-duplicates",
    },
    body: JSON.stringify({ id: "current", payload, written_at: new Date().toISOString() }),
    cache: "no-store",
    redirect: "error",
  });
}

/**
 * Read today's research from wf_grok_buzz. Search only when that day is missing.
 * @returns {{ packet: object, status: string, searched: boolean }}
 */
export async function attachGrokResearch(packet, deps = {}) {
  const env = deps.env || process.env;
  if (!grokEnabled(env)) return { packet, status: "off", searched: false };
  const today = String(deps.today || "");
  const cache = deps.cache && typeof deps.cache === "object" ? deps.cache : null;
  const payload = cache && cache.payload && typeof cache.payload === "object" ? cache.payload : {};
  const cachedItems = settlePacketMatches(reportFromItems(payload.items), packet);
  if (payload.intel && payload.intel.day === today) {
    const stored = settlePacketMatches(reportFromItems(payload.intel.matches), packet);
    const matches = unionMatches([stored, cachedItems]);
    return {
      packet: mergeGrokResearch(packet, matches, { day: today, status: "cache" }),
      status: "cache",
      searched: false,
    };
  }
  const finish = async (matches, status, searched, extra) => {
    const next = stampedPayload(cache, today, matches, status, extra);
    try {
      const save = deps.save || ((body) => defaultSave(deps, body));
      await save(next);
    } catch { /* the packet still returns; the next run may try once more only if the stamp was not stored */ }
    return {
      packet: mergeGrokResearch(packet, matches, { day: today, status }),
      status,
      searched,
    };
  };
  if (!hasVerifiedRecords(packet)) return finish([], "nothing_to_ask", false);
  const search = deps.search || defaultSearch;
  let reply = null;
  try {
    reply = await search(grokSearchBody(intelSearchPrompt(packet, today, GROK_SEARCH_MAX_POSTS), today));
  } catch {
    reply = { ok: false, reason: "unreachable" };
  }
  if (!reply || !reply.ok) return finish(cachedItems, "failed", true);
  const report = firstJson(reply.text);
  if (!report) return finish(cachedItems, "failed", true);
  const capped = keepWithinPostCap(report);
  const fresh = settlePacketMatches(capped.report, packet);
  const fetched = Number(reply.fetchedPosts);
  const extra = Number.isFinite(fetched) && fetched > GROK_SEARCH_MAX_POSTS
    ? { overCap: fetched, kept: capped.kept }
    : undefined;
  return finish(unionMatches([fresh, cachedItems]), "searched", true, extra);
}
