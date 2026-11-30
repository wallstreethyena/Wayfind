// lib/taxonomySuggest.js — OpenAI may suggest one shared category for a
// place, an event, or a guide. The suggestion is written ONLY to
// wf_taxonomy_suggestions with status needs_review. It never updates a
// card, an event, or a guide, and it never ranks anything.
//
// Off unless WAYFIND_TAXONOMY_SUGGEST is exactly "on".
// Hard cap: 3,000 suggestions in the current UTC month, and the same
// number on the openai_taxonomy ledger row. A duplicate open suggestion
// does not call the model again.

import { openaiKey } from "./openaiKey.js";
import { paidOpenAiRequest, extractOpenAiText, openaiMonthlyCap, OPENAI_SKU, OPENAI_DEFAULT_MODEL } from "./paidOpenAi.js";
import { readLedgerUsed } from "./spendGate.js";
import { sbEnv } from "./serverCache.js";

export const TAXONOMY_FLAG = "WAYFIND_TAXONOMY_SUGGEST";
export const TAXONOMY_SKU = "openai_taxonomy";
export const TAXONOMY_SUGGESTION_CAP = 3000;
export const TAXONOMY_KINDS = Object.freeze(["place", "event", "guide"]);
export const SHARED_CATEGORIES = Object.freeze(["food", "nightlife", "attractions", "beach", "hotels", "shopping", "family"]);

const ID_RX = /^[A-Za-z0-9_.:-]{1,160}$/;

export function taxonomySuggestEnabled(env = process.env) {
  return String((env && env[TAXONOMY_FLAG]) || "").trim() === "on";
}

export function cleanTaxonomyInput(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const kind = String(src.kind || "").trim();
  const subjectId = String(src.id || src.subjectId || "").trim();
  const name = String(src.name || "").replace(/[\u0000-\u001F]/g, " ").replace(/\s+/g, " ").trim().slice(0, 140);
  const hint = String(src.hint || "").replace(/[\u0000-\u001F]/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);
  if (!TAXONOMY_KINDS.includes(kind) || !ID_RX.test(subjectId) || name.length < 2) return null;
  return { kind, subjectId, name, hint };
}

/** Accept only a category from the shared list. Anything else is no suggestion. */
export function parseTaxonomyCategory(text) {
  const raw = String(text || "").trim();
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let obj;
  try { obj = JSON.parse(raw.slice(start, end + 1)); } catch { return null; }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return null;
  if (obj.category == null) return null;
  const category = String(obj.category).trim();
  return SHARED_CATEGORIES.includes(category) ? category : null;
}

function monthStartIso(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

async function rest(deps, path, init = {}) {
  const s = (deps && deps.sb) || sbEnv();
  if (!s) return null;
  const f = (deps && deps.fetch) || fetch;
  return f(`${s.url}/rest/v1/${path}`, {
    ...init,
    cache: "no-store",
    redirect: "error",
    headers: { apikey: s.key, authorization: "Bearer " + s.key, ...(init.headers || {}) },
  });
}

async function openCount(deps, now) {
  const r = await rest(deps, `wf_taxonomy_suggestions?select=id&created_at=gte.${encodeURIComponent(monthStartIso(now))}`, {
    headers: { Prefer: "count=exact", Range: "0-0" },
  });
  if (!r || !r.ok) return null;
  const range = r.headers.get("content-range") || "";
  const total = Number(String(range.split("/")[1] || ""));
  return Number.isFinite(total) ? total : null;
}

async function alreadyQueued(deps, item) {
  const r = await rest(deps, `wf_taxonomy_suggestions?select=id&kind=eq.${item.kind}&subject_id=eq.${encodeURIComponent(item.subjectId)}&status=eq.needs_review&limit=1`);
  if (!r || !r.ok) return null;
  const rows = await r.json();
  return Array.isArray(rows) && rows.length > 0;
}

/**
 * One suggestion, or a skip. `called` is true only when OpenAI was asked.
 * The insert body is always status needs_review.
 */
export async function suggestTaxonomy(raw, deps = {}) {
  if (!taxonomySuggestEnabled(deps.env || process.env)) return { ok: true, skipped: "flag_off", called: false };
  const item = cleanTaxonomyInput(raw);
  if (!item) return { ok: false, reason: "invalid_item", called: false };
  const accountCap = typeof deps.accountCap === "number" ? deps.accountCap : openaiMonthlyCap();
  if (!accountCap) return { ok: false, reason: "missing_or_invalid_OPENAI_MONTHLY_REQUEST_CAP", called: false };
  const used = deps.readUsed ? await deps.readUsed(OPENAI_SKU) : await readLedgerUsed(OPENAI_SKU);
  if (used != null && Number(used) >= accountCap) return { ok: false, reason: "account_cap", called: false };

  const queued = await alreadyQueued(deps, item);
  if (queued === null) return { ok: false, reason: "queue_unreadable", called: false };
  if (queued) return { ok: true, skipped: "duplicate", called: false };
  const count = await openCount(deps, deps.now || new Date());
  if (count == null) return { ok: false, reason: "queue_unreadable", called: false };
  if (count >= TAXONOMY_SUGGESTION_CAP) return { ok: true, skipped: "cap", called: false };

  const key = deps.apiKey != null ? String(deps.apiKey) : openaiKey();
  if (!key) return { ok: false, reason: "no_key", called: false };
  const system = [
    "Pick one shared Wayfind category for this item. Reply with JSON only: {\"category\":\"...\"} or {\"category\":null}.",
    "category must be exactly one of: " + SHARED_CATEGORIES.join(", ") + ", or null when unsure.",
    "Do not invent a category. Do not rank, score, or recommend. Do not add any other key.",
  ].join(" ");
  const user = JSON.stringify({ kind: item.kind, name: item.name, hint: item.hint || null });
  const request = deps.openaiRequest || paidOpenAiRequest;
  let response;
  try {
    response = await request({
      model: OPENAI_DEFAULT_MODEL,
      apiKey: key,
      body: {
        max_tokens: 40,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [{ role: "system", content: system }, { role: "user", content: user }],
      },
    }, { sku: TAXONOMY_SKU, cap: TAXONOMY_SUGGESTION_CAP });
  } catch {
    return { ok: false, reason: "failed", called: true };
  }
  if (!response || !response.ok) return { ok: false, reason: "failed", called: true };
  let data = null;
  try { data = await response.json(); } catch { return { ok: false, reason: "bad_json", called: true }; }
  const category = parseTaxonomyCategory(extractOpenAiText(data));
  if (!category) return { ok: true, skipped: "unsure", called: true };

  const inserted = await rest(deps, "wf_taxonomy_suggestions", {
    method: "POST",
    headers: { "content-type": "application/json", prefer: "return=representation" },
    body: JSON.stringify({
      kind: item.kind,
      subject_id: item.subjectId,
      subject_name: item.name,
      category,
      status: "needs_review",
    }),
  });
  if (!inserted) return { ok: false, reason: "queue_unreadable", called: true };
  if (inserted.status === 409) return { ok: true, skipped: "duplicate", called: true };
  if (!inserted.ok) return { ok: false, reason: "not_saved", called: true };
  return { ok: true, saved: true, category, status: "needs_review", called: true };
}
