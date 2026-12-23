// POST /api/mcp: the public Wayfind connector for Claude and other assistants
// that speak MCP. Public guide: /connect. Rules: lib/connectorTools.js.
//
// NOT in middleware.js's matcher, on purpose. That guard admits same-origin
// browser calls and counts 120 a minute per IP; every Claude user reaches us
// from the same small Anthropic address range, so it would block all of them at
// once. There is no metered upstream here (scripts/test-claude-connector.mjs),
// every read is cached, and this route keeps its own wider per-IP limit.
import { handleConnectorRequest } from "../../../lib/connectorProtocol.js";
import { connectorDeps } from "../../../lib/connectorData.js";
import { routeRateLimitHit } from "../../../lib/apiGuard.js";
import { captureServerInBackground } from "../../../lib/serverEvents.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 20;

const PER_MINUTE = 600;
const ip = (request) => (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || (request.headers.get("x-real-ip") || "").trim();

async function handle(request) {
  if (routeRateLimitHit("connector", ip(request), PER_MINUTE)) {
    return Response.json({ jsonrpc: "2.0", error: { code: -32000, message: "Too many requests. Try again in a minute." } }, { status: 429, headers: { "retry-after": "60", "cache-control": "no-store" } });
  }
  return handleConnectorRequest(request, {
    deps: connectorDeps,
    // Which tool ran and whether it worked. Never the question, city or person.
    onCall: ({ tool, outcome }) => { captureServerInBackground("connector_tool_call", { distinctId: "wayfind-connector", personless: true, properties: { tool, outcome } }); },
  });
}

export { handle as GET, handle as POST, handle as DELETE };
