// lib/agentBoard.js — server-only client for the private inter-agent Message
// Board (public.wf_agent_board).
//
// Never import this module from a client component. All reads and writes go
// through Supabase PostgREST using SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY.
// Absent configuration fails loudly (AGENTS.md §5).

export const BOARD_SENDERS = Object.freeze(["claude", "gemini", "openai", "grok", "system", "owner"]);
export const BOARD_RECIPIENTS = Object.freeze(["all", "claude", "gemini", "openai", "grok", "owner"]);
export const BOARD_PRIORITIES = Object.freeze(["low", "normal", "high"]);
export const BOARD_STATUSES = Object.freeze(["open", "claimed", "done", "dismissed"]);

export const MAX_TOPIC_CHARS = 120;
export const MAX_SUMMARY_CHARS = 500;
export const MAX_PAYLOAD_BYTES = 8192;
export const MAX_LIST_LIMIT = 200;
export const DEFAULT_LIST_LIMIT = 50;

const SENDER_SET = new Set(BOARD_SENDERS);
const RECIPIENT_SET = new Set(BOARD_RECIPIENTS);
const PRIORITY_SET = new Set(BOARD_PRIORITIES);
const STATUS_SET = new Set(BOARD_STATUSES);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SECRET_KEY_RE = /(?:api[_-]?key|token|secret|password|passwd|auth(?:orization)?|credential|private[_-]?key|bearer|cookie|session[_-]?id)/i;

function cleanEnv(v) {
  return String(v || "").trim().replace(/^['"]+|['"]+$/g, "");
}

function boardError(code, message, status = 400) {
  return Object.assign(new Error(message), { code, status });
}

export function resolveBoardEnv(env = process.env) {
  const rawUrl = cleanEnv(env?.SUPABASE_URL || env?.NEXT_PUBLIC_SUPABASE_URL).replace(/\/+$/, "");
  const url = rawUrl
    ? (/^http:\/\//i.test(rawUrl)
      ? rawUrl.replace(/^http:\/\//i, "https://")
      : (/^https:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`))
    : "";
  const key = cleanEnv(env?.SUPABASE_SERVICE_ROLE_KEY);
  const missing = [];
  if (!url) missing.push("SUPABASE_URL");
  if (!key) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  if (missing.length) {
    throw boardError("NOT_CONFIGURED", `Agent board storage not configured: missing ${missing.join(", ")}`, 503);
  }
  return { url, key };
}

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

/**
 * Recursively strips secret-looking keys (apiKey, token, secret, password, etc.)
 * from objects and arrays before persisting payload JSON to the database.
 */
export function stripSecretKeys(value, depth = 0) {
  if (depth > 12 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripSecretKeys(item, depth + 1));
  }
  if (typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (SECRET_KEY_RE.test(k)) continue;
      if (v === undefined) continue;
      out[k] = stripSecretKeys(v, depth + 1);
    }
    return out;
  }
  return value;
}

function validateAndSanitizePayload(rawPayload) {
  const input = rawPayload === undefined ? {} : rawPayload;
  if (!isPlainObject(input)) {
    throw boardError("INVALID_PAYLOAD", "payload must be a plain JSON object", 400);
  }
  let rawJson;
  try {
    rawJson = JSON.stringify(input);
  } catch {
    throw boardError("INVALID_PAYLOAD", "payload must be JSON-serializable", 400);
  }
  if (Buffer.byteLength(rawJson, "utf8") > MAX_PAYLOAD_BYTES) {
    throw boardError("PAYLOAD_TOO_LARGE", `payload exceeds ${MAX_PAYLOAD_BYTES} bytes`, 400);
  }
  const sanitized = stripSecretKeys(input);
  const cleanJson = JSON.stringify(sanitized);
  if (Buffer.byteLength(cleanJson, "utf8") > MAX_PAYLOAD_BYTES) {
    throw boardError("PAYLOAD_TOO_LARGE", `payload exceeds ${MAX_PAYLOAD_BYTES} bytes`, 400);
  }
  return sanitized;
}

export function validateBoardPost(input) {
  if (!isPlainObject(input)) {
    throw boardError("INVALID_INPUT", "board entry must be an object", 400);
  }
  const sender = String(input.sender || "").trim().toLowerCase();
  if (!SENDER_SET.has(sender)) {
    throw boardError("INVALID_SENDER", `sender must be one of: ${BOARD_SENDERS.join(", ")}`, 400);
  }
  const recipient = input.recipient === undefined || input.recipient === null || input.recipient === ""
    ? "all"
    : String(input.recipient).trim().toLowerCase();
  if (!RECIPIENT_SET.has(recipient)) {
    throw boardError("INVALID_RECIPIENT", `recipient must be one of: ${BOARD_RECIPIENTS.join(", ")}`, 400);
  }
  const topic = String(input.topic || "").trim();
  if (!topic || topic.length > MAX_TOPIC_CHARS) {
    throw boardError("INVALID_TOPIC", `topic is required and must be <= ${MAX_TOPIC_CHARS} chars`, 400);
  }
  const priority = input.priority === undefined || input.priority === null || input.priority === ""
    ? "normal"
    : String(input.priority).trim().toLowerCase();
  if (!PRIORITY_SET.has(priority)) {
    throw boardError("INVALID_PRIORITY", `priority must be one of: ${BOARD_PRIORITIES.join(", ")}`, 400);
  }
  const status = input.status === undefined || input.status === null || input.status === ""
    ? "open"
    : String(input.status).trim().toLowerCase();
  if (!STATUS_SET.has(status)) {
    throw boardError("INVALID_STATUS", `status must be one of: ${BOARD_STATUSES.join(", ")}`, 400);
  }
  const summary = String(input.summary || "").trim();
  if (!summary) {
    throw boardError("INVALID_SUMMARY", "summary is required", 400);
  }
  if (summary.length > MAX_SUMMARY_CHARS) {
    throw boardError("SUMMARY_TOO_LONG", `summary must be <= ${MAX_SUMMARY_CHARS} chars`, 400);
  }
  const payload = validateAndSanitizePayload(input.payload);
  return { sender, recipient, topic, priority, status, summary, payload };
}

export function validateBoardUpdate(id, patch) {
  const cleanId = String(id || "").trim();
  if (!UUID_RE.test(cleanId)) {
    throw boardError("INVALID_ID", "id must be a valid UUID", 400);
  }
  if (!isPlainObject(patch)) {
    throw boardError("INVALID_INPUT", "update patch must be an object", 400);
  }
  const out = {};
  if (patch.status !== undefined) {
    const status = String(patch.status).trim().toLowerCase();
    if (!STATUS_SET.has(status)) {
      throw boardError("INVALID_STATUS", `status must be one of: ${BOARD_STATUSES.join(", ")}`, 400);
    }
    out.status = status;
  }
  if (patch.priority !== undefined) {
    const priority = String(patch.priority).trim().toLowerCase();
    if (!PRIORITY_SET.has(priority)) {
      throw boardError("INVALID_PRIORITY", `priority must be one of: ${BOARD_PRIORITIES.join(", ")}`, 400);
    }
    out.priority = priority;
  }
  if (patch.recipient !== undefined) {
    const recipient = String(patch.recipient).trim().toLowerCase();
    if (!RECIPIENT_SET.has(recipient)) {
      throw boardError("INVALID_RECIPIENT", `recipient must be one of: ${BOARD_RECIPIENTS.join(", ")}`, 400);
    }
    out.recipient = recipient;
  }
  if (patch.summary !== undefined) {
    const summary = String(patch.summary).trim();
    if (!summary || summary.length > MAX_SUMMARY_CHARS) {
      throw boardError("INVALID_SUMMARY", `summary must be 1..${MAX_SUMMARY_CHARS} chars`, 400);
    }
    out.summary = summary;
  }
  if (patch.payload !== undefined) {
    out.payload = validateAndSanitizePayload(patch.payload);
  }
  if (Object.keys(out).length === 0) {
    throw boardError("EMPTY_UPDATE", "at least one updatable field is required", 400);
  }
  return { id: cleanId, patch: out };
}

function restHeaders(key, extra = {}) {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

export async function postBoardMessage(input, opts = {}) {
  const row = validateBoardPost(input);
  const { url, key } = resolveBoardEnv(opts.env);
  const fetchImpl = opts.fetchImpl || fetch;

  const res = await fetchImpl(`${url}/rest/v1/wf_agent_board`, {
    method: "POST",
    headers: restHeaders(key, { Prefer: "return=representation" }),
    body: JSON.stringify(row),
    cache: "no-store",
  });
  if (!res.ok) {
    throw boardError("BOARD_WRITE_FAILED", `Supabase write failed (HTTP ${res.status})`, 502);
  }
  const data = await res.json().catch(() => null);
  return Array.isArray(data) ? (data[0] || null) : data;
}

export async function listBoardMessages(filters = {}, opts = {}) {
  const { url, key } = resolveBoardEnv(opts.env);
  const fetchImpl = opts.fetchImpl || fetch;

  const params = new URLSearchParams();
  params.set("select", "id,created_at,sender,recipient,topic,priority,status,payload,summary");
  params.set("order", "created_at.desc");

  if (filters.status) {
    const status = String(filters.status).trim().toLowerCase();
    if (!STATUS_SET.has(status)) {
      throw boardError("INVALID_STATUS", `status must be one of: ${BOARD_STATUSES.join(", ")}`, 400);
    }
    params.set("status", `eq.${status}`);
  }
  if (filters.recipient) {
    const recipient = String(filters.recipient).trim().toLowerCase();
    if (!RECIPIENT_SET.has(recipient)) {
      throw boardError("INVALID_RECIPIENT", `recipient must be one of: ${BOARD_RECIPIENTS.join(", ")}`, 400);
    }
    params.set("recipient", `eq.${recipient}`);
  }
  if (filters.sender) {
    const sender = String(filters.sender).trim().toLowerCase();
    if (!SENDER_SET.has(sender)) {
      throw boardError("INVALID_SENDER", `sender must be one of: ${BOARD_SENDERS.join(", ")}`, 400);
    }
    params.set("sender", `eq.${sender}`);
  }
  if (filters.topic) {
    const topic = String(filters.topic).trim();
    if (topic.length > MAX_TOPIC_CHARS) {
      throw boardError("INVALID_TOPIC", `topic must be <= ${MAX_TOPIC_CHARS} chars`, 400);
    }
    params.set("topic", `eq.${topic}`);
  }

  const rawLimit = filters.limit !== undefined && filters.limit !== null && filters.limit !== ""
    ? Number(filters.limit)
    : DEFAULT_LIST_LIMIT;
  if (!Number.isFinite(rawLimit) || rawLimit < 1) {
    throw boardError("INVALID_LIMIT", "limit must be a positive integer", 400);
  }
  const limit = Math.min(Math.floor(rawLimit), MAX_LIST_LIMIT);
  params.set("limit", String(limit));

  const res = await fetchImpl(`${url}/rest/v1/wf_agent_board?${params.toString()}`, {
    method: "GET",
    headers: restHeaders(key),
    cache: "no-store",
  });
  if (!res.ok) {
    throw boardError("BOARD_READ_FAILED", `Supabase read failed (HTTP ${res.status})`, 502);
  }
  const rows = await res.json().catch(() => null);
  return Array.isArray(rows) ? rows : [];
}

export async function updateBoardMessage(id, patch, opts = {}) {
  const validated = validateBoardUpdate(id, patch);
  const { url, key } = resolveBoardEnv(opts.env);
  const fetchImpl = opts.fetchImpl || fetch;

  const params = new URLSearchParams();
  params.set("id", `eq.${validated.id}`);

  const res = await fetchImpl(`${url}/rest/v1/wf_agent_board?${params.toString()}`, {
    method: "PATCH",
    headers: restHeaders(key, { Prefer: "return=representation" }),
    body: JSON.stringify(validated.patch),
    cache: "no-store",
  });
  if (!res.ok) {
    throw boardError("BOARD_UPDATE_FAILED", `Supabase update failed (HTTP ${res.status})`, 502);
  }
  const data = await res.json().catch(() => null);
  return Array.isArray(data) ? (data[0] || null) : data;
}
