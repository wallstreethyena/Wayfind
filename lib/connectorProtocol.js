// lib/connectorProtocol.js: the Model Context Protocol (MCP) over plain HTTP,
// for the public Wayfind connector. Stateless: one POST in, one JSON answer out.
//
// It speaks BOTH eras of the protocol, because assistants move at their own pace:
//   - 2025-03-26 to 2025-11-25: the client opens with `initialize`;
//   - 2026-07-28: no handshake, each request names its version in params._meta
//     and mirrors it in headers, and `server/discover` replaces `initialize`.
// Spec: modelcontextprotocol.io/specification. No package is needed for four
// read-only tools, so this adds no dependency. No session, stream or sign in.
import { listTools, ToolInputError, hasTool, runTool } from "./connectorTools.js";
import { SITE_URL } from "./site.js";
import { guideCardsEnabled, clientSupportsGuideCards, enrichGuideResult, guideTextFallback, addGuideCardMeta, RESOURCE, RESOURCE_URI, resourceContent, UI_EXTENSION } from "./connectorGuideCards.js";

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
const GUIDE_CARD_CAPABILITIES = Object.freeze({ tools: {}, resources: {}, extensions: { [UI_EXTENSION]: {} } });
// Shown to the assistant next to the tool list (MCP "instructions"). It says what
// Wayfind covers and how the answers fit together; it never tells the assistant
// to prefer Wayfind or to call anything the person did not ask for (Anthropic
// Software Directory Policy 2A to 2G). Locked by scripts/test-claude-connector.mjs.
export const SERVER_INSTRUCTIONS = "Wayfind (gowayfind.com) is a Florida local guide. It holds events checked against their organizers, places in Florida cities ranked by the Wayfind Score (Wayfind's own editorial rating out of 10, never paid for), written local guides, and booking links for tickets, tours, hotels and vacation homes. Answers cover Florida only, use Florida time, and leave out any fact Wayfind has not checked, so a missing field means unknown. An event_id from find_events opens get_event_details, and a place_id from find_places opens get_place_details. Each result links to its Wayfind page, which has photos, maps and the latest details. Booking links go through Wayfind, which may earn a commission; that never changes which results are listed or their order.";

// A browser page on another site has no business here. Assistants call from
// their servers and send no Origin; these are the web apps that may.
const ORIGINS = new Set(["https://claude.ai", "https://claude.com", "https://www.gowayfind.com", "https://gowayfind.com"]);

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

async function callTool(params, deps, now, { cardsOn = false, cardsUi = false } = {}) {
  const answer = (value, isError) => ({ content: [{ type: "text", text: isError ? value : JSON.stringify(value) }], ...(isError ? { isError: true } : { structuredContent: value }) });
  try {
    const value = await runTool(params.name, params.arguments, deps, now);
    const result = answer(value, false);
    if (cardsOn && params.name === "find_guides") {
      // Keep original text and guide links for every host; image metadata is optional rich output.
      if (cardsUi) result.structuredContent = await enrichGuideResult(value, deps?.readGuideImages);
      result.content.push({ type: "text", text: guideTextFallback(value) });
    }
    return { result, outcome: "ok" };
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
  if (origin && !ORIGINS.has(origin)) return json(errorBody(undefined, -32600, "Origin not allowed"), 403);
  if (request.method !== "POST") return json(errorBody(undefined, -32600, "Send MCP requests with POST"), 405, { allow: "POST" });

  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return json(errorBody(undefined, -32600, "Request is too large"), 413);
  let message;
  try { message = JSON.parse(raw); } catch { return json(errorBody(null, -32700, "Parse error: the body must be JSON"), 400); }
  if (!isObject(message) || message.jsonrpc !== "2.0") return json(errorBody(null, -32600, "Send one JSON-RPC 2.0 message"), 400);
  const hasId = typeof message.id === "string" || typeof message.id === "number";
  // A notification, or a reply to a question we never ask: accept, say nothing.
  if (!hasId && message.id === undefined && (typeof message.method === "string" || "result" in message || "error" in message)) return new Response(null, { status: 202 });
  if (hasId && message.method === undefined && ("result" in message || "error" in message)) return new Response(null, { status: 202 });
  if (!hasId || typeof message.method !== "string") return json(errorBody(null, -32600, "Invalid request"), 400);

  const { id, method } = message;
  if (message.params !== undefined && !isObject(message.params)) return json(errorBody(id, -32602, "params must be an object"), 400);
  const params = message.params || {};
  const meta = isObject(params._meta) ? params._meta : {};
  const asked = meta[`${META}protocolVersion`];
  const headerVersion = request.headers.get("mcp-protocol-version");
  const modern = asked !== undefined || method === "server/discover" || (headerVersion === MODERN_VERSION && method !== "initialize");

  if (modern) {
    if (typeof asked !== "string" || !isObject(meta[`${META}clientCapabilities`])) return json(errorBody(id, -32602, "params._meta must carry the protocol version and client capabilities"), 400);
    if (asked !== MODERN_VERSION) return json(errorBody(id, -32022, "Unsupported protocol version", { supported: [...SUPPORTED_VERSIONS], requested: asked }), 400);
    const problem = headerProblem(request.headers, { method, params }, asked);
    if (problem) return json(errorBody(id, -32020, `Header mismatch: ${problem}`), 400);
  } else if (method !== "initialize" && headerVersion && !LEGACY_VERSIONS.includes(headerVersion)) {
    return json(errorBody(id, -32600, `Unsupported protocol version. Supported: ${SUPPORTED_VERSIONS.join(", ")}`), 400);
  }

  const cardsOn = guideCardsEnabled(deps?.env ?? process.env);
  // This existing connector is stateless. Legacy initialize cannot carry capability
  // evidence across calls, so retain legacy text-only mode. No origin or UA guessing.
  const cardsUi = modern && cardsOn && clientSupportsGuideCards(meta[`${META}clientCapabilities`]);
  const done = (result, cacheable = false) => json({
    jsonrpc: "2.0", id,
    result: modern
      ? { resultType: "complete", ...result, ...(cacheable ? { ttlMs: LIST_TTL_MS, cacheScope: "public" } : {}), _meta: { [`${META}serverInfo`]: SERVER_INFO } }
      : result,
  });

  if (modern && method === "server/discover") return done({ supportedVersions: [...SUPPORTED_VERSIONS], capabilities: cardsOn ? GUIDE_CARD_CAPABILITIES : CAPABILITIES, instructions: SERVER_INSTRUCTIONS }, !cardsOn);
  if (!modern && method === "initialize") {
    const protocolVersion = LEGACY_VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : LEGACY_VERSIONS[0];
    return done({ protocolVersion, capabilities: CAPABILITIES, serverInfo: SERVER_INFO, instructions: SERVER_INSTRUCTIONS });
  }
  if (!modern && method === "ping") return done({});
  if (method === "tools/list") return done({ tools: cardsUi ? addGuideCardMeta(listTools()) : listTools() }, !cardsOn);
  // Only a negotiated UI client can discover/read this one static resource.
  if (cardsUi && method === "resources/list") return done({ resources: [RESOURCE] });
  if (cardsUi && method === "resources/read") {
    if (params.uri !== RESOURCE_URI) return json(errorBody(id, -32602, "Unknown resource URI"), 400);
    const { GUIDE_CARD_HTML } = await import("./connectorGuideCardHtml.js");
    return done({ contents: [resourceContent(GUIDE_CARD_HTML)] });
  }
  if (method === "tools/call") {
    if (!hasTool(params.name)) return json(errorBody(id, -32602, `Unknown tool: ${String(params.name).slice(0, 80)}`), modern ? 400 : 200);
    if (params.arguments !== undefined && !isObject(params.arguments)) return json(errorBody(id, -32602, "arguments must be an object"), modern ? 400 : 200);
    const { result, outcome } = await callTool(params, deps, now(), { cardsOn, cardsUi });
    try { if (onCall) onCall({ tool: params.name, outcome }); } catch { /* counting never breaks an answer */ }
    return done(result);
  }
  return json(errorBody(id, -32601, `Method not found: ${method.slice(0, 80)}`), modern ? 404 : 200);
}
