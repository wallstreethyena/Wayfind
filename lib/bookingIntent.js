// lib/bookingIntent.js — optional reading of a booking question.
//
// The click itself (/api/commerce/go and the other /go routes) never calls
// a model. This module is a separate lane, off unless
// WAYFIND_BOOKING_INTENT is exactly "on". It may only answer with one of
// tickets, table, directions, or none. It does not build a link and it
// does not rank a place.

import { openaiKey } from "./openaiKey.js";
import { paidOpenAiRequest, extractOpenAiText, openaiMonthlyCap, OPENAI_SKU, OPENAI_DEFAULT_MODEL } from "./paidOpenAi.js";
import { readLedgerUsed } from "./spendGate.js";

export const BOOKING_INTENT_FLAG = "WAYFIND_BOOKING_INTENT";
export const BOOKING_INTENT_SKU = "openai_booking_intent";
export const BOOKING_INTENT_CAP = 400;
export const BOOKING_INTENTS = Object.freeze(["tickets", "table", "directions", "none"]);

export function bookingIntentEnabled(env = process.env) {
  return String((env && env[BOOKING_INTENT_FLAG]) || "").trim() === "on";
}

export function parseBookingIntent(text) {
  const raw = String(text || "").trim();
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let obj;
  try { obj = JSON.parse(raw.slice(start, end + 1)); } catch { return null; }
  const intent = obj && typeof obj.intent === "string" ? obj.intent.trim() : "";
  return BOOKING_INTENTS.includes(intent) ? intent : null;
}

export async function classifyBookingIntent(message, deps = {}) {
  if (!bookingIntentEnabled(deps.env || process.env)) return { intent: null, called: false, reason: "flag_off" };
  const text = String(message || "").replace(/[\u0000-\u001F]/g, " ").replace(/\s+/g, " ").trim().slice(0, 240);
  if (text.length < 2) return { intent: null, called: false, reason: "empty" };
  const accountCap = typeof deps.accountCap === "number" ? deps.accountCap : openaiMonthlyCap();
  if (!accountCap) return { intent: null, called: false, reason: "missing_or_invalid_OPENAI_MONTHLY_REQUEST_CAP" };
  const used = deps.readUsed ? await deps.readUsed(OPENAI_SKU) : await readLedgerUsed(OPENAI_SKU);
  if (used != null && Number(used) >= accountCap) return { intent: null, called: false, reason: "account_cap" };
  const key = deps.apiKey != null ? String(deps.apiKey) : openaiKey();
  if (!key) return { intent: null, called: false, reason: "no_key" };
  const request = deps.openaiRequest || paidOpenAiRequest;
  let response;
  try {
    response = await request({
      model: OPENAI_DEFAULT_MODEL,
      apiKey: key,
      body: {
        max_tokens: 30,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "Classify one booking question. Reply with JSON {\"intent\":\"tickets\"|\"table\"|\"directions\"|\"none\"}. tickets means admission. table means a restaurant reservation. directions means how to get there. none means anything else. Do not name a business or build a link." },
          { role: "user", content: text },
        ],
      },
    }, { sku: BOOKING_INTENT_SKU, cap: BOOKING_INTENT_CAP });
  } catch {
    return { intent: null, called: true, reason: "failed" };
  }
  if (!response || !response.ok) return { intent: null, called: true, reason: "failed" };
  let data = null;
  try { data = await response.json(); } catch { return { intent: null, called: true, reason: "bad_json" }; }
  const intent = parseBookingIntent(extractOpenAiText(data));
  return intent ? { intent, called: true } : { intent: null, called: true, reason: "unusable" };
}
