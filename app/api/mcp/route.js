// POST /api/mcp: the public Wayfind connector for Claude, ChatGPT, Grok and
// other assistants that speak MCP. Public guide: /connect. Rules: lib/connectorTools.js.
//
// NOT in middleware.js's matcher, on purpose. That guard admits same-origin
// browser calls and counts 120 a minute per IP; every Claude user reaches us
// from the same small Anthropic address range, so it would block all of them at
// once. There is no metered upstream here (scripts/test-claude-connector.mjs),
// every read is cached, and this route keeps its own wider per-IP limit.
import { corsHeadersFor, handleConnectorRequest } from "../../../lib/connectorProtocol.js";
import { connectorDeps } from "../../../lib/connectorData.js";
import { routeRateLimitHit } from "../../../lib/apiGuard.js";
import { captureServerInBackground } from "../../../lib/serverEvents.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 20;

const PER_MINUTE = 600;
const ip = (request) => (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || (request.headers.get("x-real-ip") || "").trim();

// The trip planner (plan_my_trip) is OFF unless WAYFIND_CONNECTOR_PLANNER=on
// (lib/connectorTools.js plannerEnabled; docs/connector/README.md). When on,
// it asks the same server the /plan-my-day page uses, with the same quick
// picks, cache and limits. Loaded only when called, so the connector never
// carries the planner while it is off.
async function planTrip(picks, callerIp) {
  const { POST } = await import("../plan-my-day/route.js");
  const res = await POST(new Request("https://www.gowayfind.com/api/plan-my-day", {
    method: "POST",
    headers: { "content-type": "application/json", ...(callerIp ? { "x-forwarded-for": callerIp } : {}) },
    body: JSON.stringify({ area: picks.area, when: picks.when, vibe: picks.vibe }),
  }));
  return res.json().catch(() => null);
}

async function handle(request) {
  if (routeRateLimitHit("connector", ip(request), PER_MINUTE)) {
    return Response.json({ jsonrpc: "2.0", error: { code: -32000, message: "Too many requests. Try again in a minute." } }, { status: 429, headers: { "retry-after": "60", "cache-control": "no-store", ...corsHeadersFor(request.headers.get("origin")) } });
  }
  return handleConnectorRequest(request, {
    deps: { ...connectorDeps, planTrip: (picks) => planTrip(picks, ip(request)) },
    // Which tool ran and whether it worked. Never the question, city or person.
    onCall: ({ tool, outcome }) => { captureServerInBackground("connector_tool_call", { distinctId: "wayfind-connector", personless: true, properties: { tool, outcome } }); },
  });
}

export { handle as GET, handle as POST, handle as DELETE, handle as OPTIONS };
