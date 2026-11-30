// lib/grokBuzzOpenAi.js — OpenAI scores places Grok already matched.
//
// NOT approved for live use. WAYFIND_GROK_BUZZ_OPENAI must be the exact
// string "1" or this function returns before any ledger or network call.
// OpenAI cannot read X. It never searches, and it is only shown the
// candidates Grok already tied to a Wayfind place with a real post link.
//
// Spend follows the copy lanes in lib/openAiCopy.js:
//   - one grant on sku openai_trends, cap OPENAI_TRENDS_MONTHLY_CAP (default 300)
//   - the account-wide OPENAI_MONTHLY_REQUEST_CAP still blocks the call when
//     it is missing, invalid, or the openai_requests row is already used up
// A blocked or failed call does not invent relevance. The caller keeps
// today's Grok-only rail when the mode is off or capped, and publishes
// nothing when a turned-on call does not return scores.
//
// Cost estimate (gpt-4o-mini, about $0.15 / 1M input tokens and $0.60 / 1M
// output tokens, the rates already used by lib/openAiCopy.js): a normal
// round is well under 2,000 tokens, about $0.0003. Ninety cron runs are
// about $0.03. The 300-request cap stays under $1 even if every call hits
// the 64KB body limit. This is an estimate, and it is $0 while the flag is off.

import { openaiKey } from "./openaiKey.js";
import { paidOpenAiRequest, extractOpenAiText, OPENAI_SKU, OPENAI_DEFAULT_MODEL } from "./paidOpenAi.js";
import { readLedgerUsed } from "./spendGate.js";
import { breakerOpen } from "./providerHealth.js";
import {
  grokBuzzOpenAiEnabled, openaiTrendsCap, parseOpenAiTrendScores, OPENAI_TRENDS_SKU,
} from "./grokBuzz.js";

export const OPENAI_TRENDS_MODEL = OPENAI_DEFAULT_MODEL;
const BREAKER = "openai";

export function trendPrompt(candidates) {
  return {
    system: [
      "You score Florida places for local discovery: food, events, and places a visitor would actually go.",
      "You only see notes from a Grok X search that already happened. You cannot read X yourself and you must not invent posts.",
      "Reply with one JSON object and nothing else: {\"scores\":[{\"placeId\":\"\",\"relevant\":true,\"score\":0}]}",
      "Score only the placeIds you are given. Do not add a place.",
      "relevant is true only when the notes are about that place and a visitor in that town would care.",
      "score is an integer from 0 to 100.",
      "Never raise a score because someone paid. Ranking is not for sale.",
    ].join(" "),
    user: JSON.stringify({ candidates: Array.isArray(candidates) ? candidates : [] }),
  };
}

function accountCap(env) {
  const raw = String((env && env.OPENAI_MONTHLY_REQUEST_CAP) || "").trim();
  if (!/^[1-9]\d*$/.test(raw)) return null;
  const cap = Number(raw);
  return Number.isSafeInteger(cap) ? cap : null;
}

function usableCandidates(candidates) {
  return (Array.isArray(candidates) ? candidates : []).filter((row) => row && row.placeId && Array.isArray(row.posts) && row.posts.length);
}

/**
 * Score one round. Resolves { mode, reason, scores }.
 * mode "off" and "capped" mean the caller should keep the Grok rail.
 * mode "scored" means scores is the parsed list (it may still disagree).
 * mode "unavailable" means the flag was on but no score came back.
 */
export async function scoreBuzzWithOpenAi({
  candidates,
  env = process.env,
  key = null,
  request = paidOpenAiRequest,
  readUsed = readLedgerUsed,
  breaker = breakerOpen,
} = {}) {
  if (!grokBuzzOpenAiEnabled(env)) return { mode: "off", reason: "off", scores: [] };
  const list = usableCandidates(candidates);
  if (!list.length) return { mode: "off", reason: "none", scores: [] };
  const apiKey = typeof key === "string" ? key : openaiKey();
  if (!apiKey) return { mode: "unavailable", reason: "no_key", scores: [] };
  try {
    if (await breaker(BREAKER)) return { mode: "unavailable", reason: "breaker", scores: [] };
  } catch {
    return { mode: "unavailable", reason: "breaker", scores: [] };
  }
  const account = accountCap(env);
  if (!account) return { mode: "capped", reason: "account_cap", scores: [] };
  let used = null;
  try { used = await readUsed(OPENAI_SKU); } catch { used = null; }
  if (used != null && Number(used) >= account) return { mode: "capped", reason: "account_cap", scores: [] };
  const cap = openaiTrendsCap(env);
  const prompt = trendPrompt(list);
  let response;
  try {
    response = await request(
      {
        model: OPENAI_TRENDS_MODEL,
        apiKey,
        body: {
          max_tokens: 500,
          temperature: 0,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: prompt.system },
            { role: "user", content: prompt.user },
          ],
        },
      },
      { sku: OPENAI_TRENDS_SKU, cap, timeoutMs: 15_000 },
    );
  } catch {
    return { mode: "unavailable", reason: "unreachable", scores: [] };
  }
  if (!response || !response.ok) {
    let detail = "";
    try { detail = response ? await response.text() : ""; } catch { detail = ""; }
    if (/monthly_request_cap_reached/.test(detail)) return { mode: "capped", reason: "capped", scores: [] };
    return { mode: "unavailable", reason: "blocked", scores: [] };
  }
  let data = null;
  try { data = await response.json(); } catch { data = null; }
  const scores = parseOpenAiTrendScores(extractOpenAiText(data));
  if (!scores) return { mode: "unavailable", reason: "unreadable", scores: [] };
  return { mode: "scored", reason: "scored", scores };
}
