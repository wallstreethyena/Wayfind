// GET /.well-known/mcp.json and /.well-known/mcp/server-card.json (rewrites in
// next.config.js): the Wayfind connector's public card, so an assistant, a
// directory or a crawler can find /api/mcp and see what it offers without a
// handshake. Content: lib/connectorCard.js. Read only, no input, cached.
import { connectorCard } from "../../../../lib/connectorCard.js";

export const runtime = "nodejs";
export const revalidate = 3600;

export function GET() {
  return new Response(JSON.stringify(connectorCard(), null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
      "access-control-allow-origin": "*",
    },
  });
}
