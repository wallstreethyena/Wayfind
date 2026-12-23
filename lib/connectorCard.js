// lib/connectorCard.js: the public description of the Wayfind connector that
// apps and crawlers can read without speaking MCP. Served at
// /.well-known/mcp.json and /.well-known/mcp/server-card.json (rewrites in
// next.config.js onto app/api/mcp/server-card/route.js). Built from the same
// tool list and server info the connector itself answers with, so it cannot
// describe a tool that does not exist or miss one that does.
import { SERVER_INFO, SERVER_INSTRUCTIONS, SUPPORTED_VERSIONS } from "./connectorProtocol.js";
import { listTools } from "./connectorTools.js";
import { SITE_URL } from "./site.js";

export const CONNECTOR_URL = "https://www.gowayfind.com/api/mcp";

export function connectorCard(env = process.env) {
  return {
    name: SERVER_INFO.name,
    title: SERVER_INFO.title,
    description: SERVER_INFO.description,
    version: SERVER_INFO.version,
    websiteUrl: SITE_URL,
    documentationUrl: `${SITE_URL}/connect`,
    privacyPolicyUrl: `${SITE_URL}/privacy`,
    icons: SERVER_INFO.icons,
    remotes: [{ type: "streamable-http", url: CONNECTOR_URL }],
    protocolVersions: [...SUPPORTED_VERSIONS],
    authentication: { required: false },
    capabilities: { tools: {} },
    instructions: SERVER_INSTRUCTIONS,
    tools: listTools(env).map(({ name, title, description, annotations }) => ({ name, title, description, readOnly: annotations.readOnlyHint === true })),
    publisher: { name: "WAYFIND LLC", url: SITE_URL, contact: "hello@gowayfind.com" },
  };
}
