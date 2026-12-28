# The Wayfind connector (MCP)

A public, read only Model Context Protocol server that lets Claude and other
assistants answer Florida questions from Wayfind's own data.

| what | where |
|---|---|
| Connector address | `https://www.gowayfind.com/api/mcp` (Streamable HTTP, no sign in) |
| Per assistant address | `…/api/mcp?src=claude`, `?src=chatgpt`, `?src=grok`, `?src=gemini`. Every link in an answer is tagged with the assistant that asked (`utm_source=<name>`, booking surface `<name>_connector`). Order: the `src` in the address, then the calling web app's Origin, then the User-Agent; anything else is `assistant`. Fixed list in `lib/connectorTools.js` (`CONNECTOR_ASSISTANTS`); never stored. |
| Public guide | `/connect` (app/connect/page.js) |
| Public card | `/.well-known/mcp.json` and `/.well-known/mcp/server-card.json` (lib/connectorCard.js) |
| Protocol | lib/connectorProtocol.js (2025-03-26 to 2025-11-25 handshake era, and 2026-07-28) |
| Tools | lib/connectorTools.js |
| Data readers | lib/connectorData.js |
| Route | app/api/mcp/route.js |
| Lock | scripts/test-claude-connector.mjs |
| Listings, ready to submit | docs/connector/LISTINGS.md, docs/connector/server.json |

## Tools

`find_events`, `get_event_details`, `find_places`, `get_place_details`,
`find_stays`, `find_guides`. All read only, all free: no tool calls an AI
model, Google Places or a partner API. Booking links are the site's own
tracked routes with the analytics surface `claude_connector`
(`claude_connector_stay` and `claude_connector_homes` for stays), attached
after ranking, and every answer that carries one says Wayfind may earn a
commission.

## Turning on the trip planner (`plan_my_trip`)

The planner is built and tested but OFF, because each fresh plan can make paid
OpenAI calls (the same server /plan-my-day uses: app/api/plan-my-day/route.js,
with its own cache, monthly OpenAI cap and per visitor limit).

To turn it on, in Vercel Production:

1. Set `WAYFIND_CONNECTOR_PLANNER` to `on`.
2. Optional: set `WAYFIND_CONNECTOR_PLANNER_DAILY_CAP` to the most plans the
   connector may ask for per Florida day (default 50, `0` refuses every plan).
3. Redeploy. `plan_my_trip` then appears in `tools/list` and on the public card.

To turn it off, remove `WAYFIND_CONNECTOR_PLANNER` (or set it to anything but
`on`) and redeploy. While off the tool is not listed and a call to it is
answered as an unknown tool. The daily count lives in the shared server cache
under `connector-planner|<YYYY-MM-DD>`; a failed read of that count refuses the
plan rather than letting a paid call through uncounted.

## Checking it by hand

```
curl -s https://www.gowayfind.com/api/mcp -H 'content-type: application/json' \
  -H 'accept: application/json, text/event-stream' -H 'mcp-protocol-version: 2025-11-25' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```
