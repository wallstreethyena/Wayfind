// lib/connectorProtocol.js: the Model Context Protocol (MCP) over plain HTTP,
// for the public Wayfind connector. Stateless: one POST in, one JSON answer out.
//
// It speaks BOTH eras of the protocol, because assistants move at their own pace:
//   - 2025-03-26 to 2025-11-25: the client opens with `initialize`;
//   - 2026-07-28: no handshake, each request names its version in params._meta
//     and mirrors it in headers, and `server/discover` replaces `initialize`.
// Spec: modelcontextprotocol.io/specification. No package is needed for these
// read-only tools, so this adds no dependency. No session, stream or sign in.
import { listTools, ToolInputError, hasTool, runTool, cleanAssistant, UNKNOWN_ASSISTANT } from "./connectorTools.js";
import { SITE_URL } from "./site.js";

export const MODERN_VERSION = "2026-07-28";
export const LEGACY_VERSIONS = Object.freeze(["2025-11-25", "2025-06-18", "2025-03-26"]);
export const SUPPORTED_VERSIONS = Object.freeze([MODERN_VERSION, ...LEGACY_VERSIONS]);
export const MAX_BODY_BYTES = 32 * 1024;
const LIST_TTL_MS = 60 * 60 * 1000;
const META = "io.modelcontextprotocol/";

export const SERVER_INFO = Object.freeze({
  name: "wayfind",
  title: "Wayfind Florida",
  version: "1.0.0",
  description: "Florida events, ranked places, local guides and booking links for tickets, tours and stays, from gowayfind.com.",
  websiteUrl: SITE_URL,
  icons: [{ src: `${SITE_URL}/icon-512.png`, mimeType: "image/png", sizes: ["512x512"] }],
});
const CAPABILITIES = Object.freeze({ tools: {} });
// Shown to the assistant next to the tool list (MCP "instructions"). It says what
// Wayfind covers and how the answers fit together; it never tells the assistant
// to prefer Wayfind or to call anything the person did not ask for (Anthropic
// Software Directory Policy 2A to 2G). Locked by scripts/test-claude-connector.mjs.
export const SERVER_INSTRUCTIONS = "Wayfind (gowayfind.com) is a Florida local guide. It holds events checked against their organizers, places in Florida cities ranked by the Wayfind Score (Wayfind's own editorial rating out of 10, never paid for), written local guides, and booking links for tickets, tours, hotels and vacation homes. Answers cover Florida only, use Florida time, and leave out any fact Wayfind has not checked, so a missing field means unknown. An event_id from find_events opens get_event_details, and a place_id from find_places opens get_place_details. Each result links to its Wayfind page, which has photos, maps and the latest details. Booking links go through Wayfind, which may earn a commission; that never changes which results are listed or their order.";

// A browser page on another site has no business here. Assistants call from
// their servers and send no Origin; these are the web apps that may.
// ChatGPT sends Origin https://chatgpt.com (or chat.openai.com). Grok sends
// grok.com or x.com. Missing Origin is allowed: that is a server-to-server call.
export const ALLOWED_ORIGINS = Object.freeze([
  "https://claude.ai",
  "https://claude.com",
  "https://chatgpt.com",
  "https://www.chatgpt.com",
  "https://chat.openai.com",
  "https://grok.com",
  "https://www.grok.com",
  "https://x.com",
  "https://www.x.com",
  "https://www.gowayfind.com",
  "https://gowayfind.com",
]);
const ORIGINS = new Set(ALLOWED_ORIGINS);
const CORS_ALLOW_HEADERS = "Accept, Authorization, Content-Type, Last-Event-ID, MCP-Protocol-Version, Mcp-Method, Mcp-Name, Mcp-Session-Id";

export function corsHeadersFor(origin) {
  if (!origin || !ORIGINS.has(origin)) return {};
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": CORS_ALLOW_HEADERS,
    "access-control-expose-headers": "Mcp-Session-Id",
    "access-control-max-age": "600",
    vary: "Origin",
  };
}

// WHICH ASSISTANT IS CALLING, for link tags only (lib/connectorTools.js). In
// order: the address it was given (/connect hands each assistant its own,
// "?src=chatgpt"), then the web app it calls from, then how it names itself.
// The address comes first because it is the only one of the three we control:
// assistants call from their servers with no Origin, and their User-Agent is
// not dependable. Anything else is "assistant". Never stored, never a person.
const ORIGIN_ASSISTANT = Object.freeze({
  "https://claude.ai": "claude", "https://claude.com": "claude",
  "https://chatgpt.com": "chatgpt", "https://www.chatgpt.com": "chatgpt", "https://chat.openai.com": "chatgpt",
  "https://grok.com": "grok", "https://www.grok.com": "grok", "https://x.com": "grok", "https://www.x.com": "grok",
});
const AGENT_ASSISTANT = Object.freeze([[/claude|anthropic/i, "claude"], [/chatgpt|openai/i, "chatgpt"], [/grok|\bxai\b/i, "grok"], [/gemini/i, "gemini"]]);
export function connectorAssistant(request) {
  let named = "";
  try { named = new URL(request.url).searchParams.get("src") || ""; } catch { named = ""; }
  if (cleanAssistant(named) !== UNKNOWN_ASSISTANT) return cleanAssistant(named);
  const origin = request.headers.get("origin") || "";
  if (Object.hasOwn(ORIGIN_ASSISTANT, origin)) return ORIGIN_ASSISTANT[origin];
  const agent = String(request.headers.get("user-agent") || "").slice(0, 300);
  const hit = AGENT_ASSISTANT.find(([rx]) => rx.test(agent));
  return hit ? hit[1] : UNKNOWN_ASSISTANT;
}

const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });
const errorBody = (id, code, message, data) => ({ jsonrpc: "2.0", ...(id === undefined ? {} : { id }), error: { code, message, ...(data ? { data } : {}) } });
const isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/** The 2026 headers must agree with the body. Returns the problem, or null. */
function headerProblem(headers, message, version) {
  if (headers.get("mcp-protocol-version") !== version) return "MCP-Protocol-Version header does not match the request body";
  if (headers.get("mcp-method") !== message.method) return "Mcp-Method header does not match the request body";
  if (message.method === "tools/call" && headers.get("mcp-name") !== message.params.name) return "Mcp-Name header does not match the request body";
  return null;
}

async function callTool(params, deps, now) {
  const answer = (value, isError) => ({ content: [{ type: "text", text: isError ? value : JSON.stringify(value) }], ...(isError ? { isError: true } : { structuredContent: value }) });
  try {
    return { result: answer(await runTool(params.name, params.arguments, deps, now), false), outcome: "ok" };
  } catch (error) {
    if (error instanceof ToolInputError) return { result: answer(error.message, true), outcome: "input_error" };
    console.error(`[connector] ${params.name} failed:`, error && error.message);
    return { result: answer("Wayfind could not read its listings just now. This is an outage, not an empty result. Try again in a minute, or open https://www.gowayfind.com.", true), outcome: "unavailable" };
  }
}

/**
 * Answer one HTTP request.
 * deps: { readEvents, readPlaces, readPlace }; onCall({ tool, outcome }) is told
 * which tool ran and how it ended, never what was asked.
 */
export async function handleConnectorRequest(request, { deps, onCall, now = () => new Date() } = {}) {
  const origin = request.headers.get("origin");
  const cors = corsHeadersFor(origin);
  const reply = (response) => {
    if (!origin || !ORIGINS.has(origin)) return response;
    const headers = new Headers(response.headers);
    for (const [key, value] of Object.entries(cors)) headers.set(key, value);
    return new Response(response.body, { status: response.status, headers });
  };
  if (origin && !ORIGINS.has(origin)) return json(errorBody(undefined, -32600, "Origin not allowed"), 403);
  if (request.method === "OPTIONS") return reply(new Response(null, { status: 204, headers: { allow: "POST, OPTIONS", "cache-control": "no-store" } }));
  if (request.method !== "POST") return reply(json(errorBody(undefined, -32600, "Send MCP requests with POST"), 405, { allow: "POST, OPTIONS" }));

  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return reply(json(errorBody(undefined, -32600, "Request is too large"), 413));
  let message;
  try { message = JSON.parse(raw); } catch { return reply(json(errorBody(null, -32700, "Parse error: the body must be JSON"), 400)); }
  if (!isObject(message) || message.jsonrpc !== "2.0") return reply(json(errorBody(null, -32600, "Send one JSON-RPC 2.0 message"), 400));
  const hasId = typeof message.id === "string" || typeof message.id === "number";
  // A notification, or a reply to a question we never ask: accept, say nothing.
  if (!hasId && message.id === undefined && (typeof message.method === "string" || "result" in message || "error" in message)) return reply(new Response(null, { status: 202 }));
  if (hasId && message.method === undefined && ("result" in message || "error" in message)) return reply(new Response(null, { status: 202 }));
  if (!hasId || typeof message.method !== "string") return reply(json(errorBody(null, -32600, "Invalid request"), 400));

  const { id, method } = message;
  if (message.params !== undefined && !isObject(message.params)) return reply(json(errorBody(id, -32602, "params must be an object"), 400));
  const params = message.params || {};
  const meta = isObject(params._meta) ? params._meta : {};
  const asked = meta[`${META}protocolVersion`];
  const headerVersion = request.headers.get("mcp-protocol-version");
  const modern = asked !== undefined || method === "server/discover" || (headerVersion === MODERN_VERSION && method !== "initialize");

  if (modern) {
    if (typeof asked !== "string" || !isObject(meta[`${META}clientCapabilities`])) return reply(json(errorBody(id, -32602, "params._meta must carry the protocol version and client capabilities"), 400));
    if (asked !== MODERN_VERSION) return reply(json(errorBody(id, -32022, "Unsupported protocol version", { supported: [...SUPPORTED_VERSIONS], requested: asked }), 400));
    const problem = headerProblem(request.headers, { method, params }, asked);
    if (problem) return reply(json(errorBody(id, -32020, `Header mismatch: ${problem}`), 400));
  } else if (method !== "initialize" && headerVersion && !LEGACY_VERSIONS.includes(headerVersion)) {
    return reply(json(errorBody(id, -32600, `Unsupported protocol version. Supported: ${SUPPORTED_VERSIONS.join(", ")}`), 400));
  }

  const done = (result, cacheable = false) => reply(json({
    jsonrpc: "2.0", id,
    result: modern
      ? { resultType: "complete", ...result, ...(cacheable ? { ttlMs: LIST_TTL_MS, cacheScope: "public" } : {}), _meta: { [`${META}serverInfo`]: SERVER_INFO } }
      : result,
  }));

  if (modern && method === "server/discover") return done({ supportedVersions: [...SUPPORTED_VERSIONS], capabilities: CAPABILITIES, instructions: SERVER_INSTRUCTIONS }, true);
  if (!modern && method === "initialize") {
    const protocolVersion = LEGACY_VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : LEGACY_VERSIONS[0];
    return done({ protocolVersion, capabilities: CAPABILITIES, serverInfo: SERVER_INFO, instructions: SERVER_INSTRUCTIONS });
  }
  if (!modern && method === "ping") return done({});
  if (method === "tools/list") return done({ tools: listTools() }, true);
  if (method === "tools/call") {
    if (!hasTool(params.name)) return reply(json(errorBody(id, -32602, `Unknown tool: ${String(params.name).slice(0, 80)}`), modern ? 400 : 200));
    if (params.arguments !== undefined && !isObject(params.arguments)) return reply(json(errorBody(id, -32602, "arguments must be an object"), modern ? 400 : 200));
    const { result, outcome } = await callTool(params, { ...deps, assistant: connectorAssistant(request) }, now());
    try { if (onCall) onCall({ tool: params.name, outcome }); } catch { /* counting never breaks an answer */ }
    return done(result);
  }
  return reply(json(errorBody(id, -32601, `Method not found: ${method.slice(0, 80)}`), modern ? 404 : 200));
}
