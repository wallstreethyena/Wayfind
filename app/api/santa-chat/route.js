// Live Santa chat for /christmas-in-florida (mirrors app/api/bo-haunt/route.js). The Anthropic request goes through
// lib/paidAi.js (one ledger grant, fail closed). Claude is the primary model.
// When Claude's cap, Santa's reserve, a 429, a 529/overload, or a network
// error stops that call, lib/santaOpenAi.js asks OpenAI with the same prompt
// and the same parser. A missing key, a shut gate, a tripped billing breaker,
// our own rate limit, or a reply that fails validation still returns Santa's
// catalog answer. No new visitor copy.
import { aiKey } from "../../../lib/aiKey.js";
import { paidAnthropicRequest } from "../../../lib/paidAi.js";
import { breakerOpen } from "../../../lib/providerHealth.js";
import { readSantaReply, writeSantaReply, santaAnthropicLane, SANTA_CHAT_CACHE, SANTA_REPLY_TTL_MS } from "../../../lib/santaLane.js";
import { resolveSantaModel, santaCachedAnswer, traceSantaAnswer } from "../../../lib/santaOpenAi.js";
import {
  SANTA_MAX_INPUT_CHARS,
  SANTA_WRAP_TURN,
  normalizeBoQuery,
  parseSantaGag,
  parseSantaReply,
  sanitizeAntic,
  sanitizeBoTurn,
  sanitizePageContext,
  santaCards,
  santaFallback,
  santaFallbackFixEnabled,
  santaGagFallback,
  santaGagPrompt,
  santaModel,
  santaPageKind,
  santaPrompt,
  santaReserveAnswer,
  santaReserveIntent,
  santaSmallTalk,
  santaTicketPicks,
  santaWrapReply,
} from "../../../lib/santaChat.js";

export const dynamic = "force-dynamic";

const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX_ENTRIES = 100;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX_REQUESTS = 10;

const responseCache = new Map();
const ipBuckets = new Map();

function clientIp(req) {
  try {
    const xff = req.headers.get("x-forwarded-for");
    if (xff) return xff.split(",")[0].trim().slice(0, 64) || "anon";
    const real = req.headers.get("x-real-ip");
    if (real) return real.trim().slice(0, 64) || "anon";
  } catch { /* ignore */ }
  return "anon";
}

function isRateLimited(ip, now = Date.now()) {
  const cutoff = now - RATE_WINDOW_MS;
  const prev = (ipBuckets.get(ip) || []).filter((ts) => ts > cutoff);
  if (prev.length >= RATE_MAX_REQUESTS) {
    ipBuckets.set(ip, prev);
    return true;
  }
  prev.push(now);
  ipBuckets.set(ip, prev);
  if (ipBuckets.size > 500) {
    for (const [key, timestamps] of ipBuckets.entries()) {
      if (!timestamps.some((ts) => ts > cutoff)) ipBuckets.delete(key);
    }
  }
  return false;
}

function readCachedReply(cacheKey, now = Date.now()) {
  const hit = responseCache.get(cacheKey);
  if (!hit) return null;
  if (now - hit.at > CACHE_TTL_MS) {
    responseCache.delete(cacheKey);
    return null;
  }
  return hit.value;
}

function writeCachedReply(cacheKey, value, now = Date.now()) {
  if (responseCache.size >= CACHE_MAX_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey !== undefined) responseCache.delete(oldestKey);
  }
  responseCache.set(cacheKey, { at: now, value });
}

function answer(body) {
  return Response.json(body, { headers: { "cache-control": "no-store" } });
}

let gagSeed = 0;
async function gagResponse(page, req) {
  const kind = santaPageKind(page);
  const model = await santaModel();
  const localGag = (reason) => {
    if (reason) traceSantaAnswer("gag", "catalog", { reason });
    return answer({ ...santaGagFallback(page, gagSeed++), source: "fallback", provider: "catalog" });
  };
  const cacheKey = "gag:" + (model.catalogVersion || "v1") + ":" + kind;
  const cached = readCachedReply(cacheKey) || await readSantaReply(SANTA_CHAT_CACHE, cacheKey);
  if (cached) {
    writeCachedReply(cacheKey, cached);
    const mark = santaCachedAnswer(cached);
    traceSantaAnswer("gag", mark.provider, { cached: true });
    return answer({ ...cached, source: mark.source, provider: mark.provider, cached: true });
  }
  const key = aiKey();
  if (!key) return localGag("no_key");
  if (isRateLimited(clientIp(req))) return localGag("rate");
  try {
    if (await breakerOpen("anthropic")) return localGag("breaker");
  } catch { return localGag("breaker"); }
  const prompt = santaGagPrompt(page);
  const settled = await resolveSantaModel({
    surface: "gag",
    prompt,
    callClaude: () => paidAnthropicRequest({
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: prompt.model,
        max_tokens: prompt.maxTokens,
        system: prompt.system,
        messages: [{ role: "user", content: prompt.user }],
      }),
    }, santaAnthropicLane() || { feature: "anthropic_santa" }),
    parse: (text) => parseSantaGag(text),
  });
  if (!settled.value) return answer({ ...santaGagFallback(page, gagSeed++), source: "fallback", provider: "catalog" });
  const stored = { ...settled.value, provider: settled.provider };
  writeCachedReply(cacheKey, stored);
  await writeSantaReply(SANTA_CHAT_CACHE, cacheKey, stored, SANTA_REPLY_TTL_MS);
  return answer({ ...stored, source: settled.provider === "openai_failover" ? "openai_failover" : "claude" });
}

export async function POST(req) {
  let message = "";
  let page = null;
  let turn = 1;
  let mode = "";
  let area = null;
  let bookingVisibility = false;
  try {
    const body = await req.json();
    message = String(body && body.message || "").trim().slice(0, SANTA_MAX_INPUT_CHARS);
    page = sanitizePageContext(body && body.page);
    turn = sanitizeBoTurn(body && body.turn);
    mode = body?.mode;
    area = body?.area;
    bookingVisibility = body?.bookingVisibility === true;
  } catch { message = ""; }
  if (mode === "ticket-picks" && message) return answer(await santaTicketPicks(message, area));
  if (mode === "gag" && !message) return gagResponse(page, req);
  const model = await santaModel();
  const fallback = (reason) => {
    if (reason) traceSantaAnswer("chat", "catalog", { reason });
    return answer({ ...santaFallback(message, model), source: "fallback", provider: "catalog" });
  };

  // Wrap turn: deterministic goodbye that pushes the ticket buttons. No model
  // call, no ledger grant, no rate bucket: it costs nothing.
  if (turn >= SANTA_WRAP_TURN) {
    const picks = santaFallback(message, model).recommendedIds;
    return answer({
      reply: santaWrapReply(turn),
      recommendedIds: picks,
      cards: santaCards(picks, model),
      wrap: true,
      antic: "bow",
      source: "wrap",
    });
  }

  if (!message) return fallback("empty");

  // Small talk (hi, who are you, lol, a joke): local in character answer, zero
  // cards, no pitch, no model call, no rate bucket.
  // A table request: no model call, no ledger grant. The client asks /api/reserve/find with these fields.
  const intent = santaReserveIntent(message, model.today, bookingVisibility ? { bookingVisibility: true } : undefined);
  if (intent) return answer({ ...santaReserveAnswer(intent), source: "reserve" });

  const chat = santaSmallTalk(message, message.length + turn);
  if (chat) return answer({ ...chat, source: "smalltalk" });

  const norm = normalizeBoQuery(message);
  if (!norm) return fallback("empty");
  // Coarse page kind only (christmas page vs other), never the full path.
  const cacheKey = (model.catalogVersion || "v1") + ":" + santaPageKind(page) + ":" + norm;
  const cached = readCachedReply(cacheKey) || await readSantaReply(SANTA_CHAT_CACHE, cacheKey);
  if (cached) {
    writeCachedReply(cacheKey, cached);
    const mark = santaCachedAnswer(cached);
    traceSantaAnswer("chat", mark.provider, { cached: true });
    return answer({ ...cached, source: mark.source, provider: mark.provider, cached: true });
  }

  const key = aiKey();
  if (!key) return fallback("no_key");

  const ip = clientIp(req);
  if (isRateLimited(ip)) return fallback("rate");

  try {
    if (await breakerOpen("anthropic")) return fallback("breaker");
  } catch { return fallback("breaker"); }

  const prompt = santaPrompt(model, message, { page, turn });
  const settled = await resolveSantaModel({
    surface: "chat",
    prompt,
    callClaude: () => paidAnthropicRequest({
      method: "POST",
      headers: {
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: prompt.model,
        max_tokens: prompt.maxTokens,
        system: prompt.system,
        messages: [{ role: "user", content: prompt.user }],
      }),
    }, santaAnthropicLane() || { feature: "anthropic_santa" }),
    parse: (text) => parseSantaReply(text, model, message, { fix: santaFallbackFixEnabled() }),
  });
  if (!settled.value) return answer({ ...santaFallback(message, model), source: "fallback", provider: "catalog" });

  const parsed = settled.value;
  const source = settled.provider === "openai_failover" ? "openai_failover" : "claude";
  const out = { ...parsed, antic: sanitizeAntic(parsed.antic), cards: santaCards(parsed.recommendedIds, model), wrap: false, provider: settled.provider };
  writeCachedReply(cacheKey, out);
  await writeSantaReply(SANTA_CHAT_CACHE, cacheKey, out, SANTA_REPLY_TTL_MS);
  return answer({ ...out, source });
}
