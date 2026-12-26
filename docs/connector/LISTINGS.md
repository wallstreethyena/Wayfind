# Wayfind connector listings

Status (2026-12-23, owner said yes): the MCP Registry entry is PUBLISHED.
The Anthropic directory entry needs the owner's signed-in Claude account and his
agreement to the directory terms, so he submits it with the text below.

## 1. Anthropic connector directory (Claude)

Portal: the Claude connector submission portal (claude.com/docs/connectors/building/submission).

- **Name:** Wayfind
- **Server URL:** https://www.gowayfind.com/api/mcp
- **Authentication:** none (public, read only)
- **Short description:** Florida events, ranked places, local guides and booking links from Wayfind.
- **Long description:** Ask Claude what to do in Florida and get answers from Wayfind (gowayfind.com): upcoming events checked against their organizers, the top places in Florida cities ranked by the Wayfind Score, Wayfind's written local guides and holiday pages, and links to book tickets, tours, hotels and vacation homes. Every answer links to its Wayfind page. Read only: it never books, buys or changes anything, and it does not receive your conversation.
- **Categories:** Travel, Local, Events
- **Example prompts:**
  1. What's happening in Orlando this weekend?
  2. Find free things to do near Tampa in the next 7 days.
  3. What are the best beaches near Sarasota?
  4. Where should we stay in Siesta Key from March 6 to 9?
  5. Is there a Wayfind guide to swimming with manatees?
- **Documentation:** https://www.gowayfind.com/connect
- **Privacy policy:** https://www.gowayfind.com/privacy
- **Support:** hello@gowayfind.com
- **Test account:** not needed (no sign in)
- **Tools and annotations:** every tool has a title, `readOnlyHint: true`, `destructiveHint: false`.
- **Note for reviewers:** booking links are Wayfind's own tracked links to the seller (tickets, tours, hotels, homes). They are added after results are ranked, never change which results appear or their order, and every answer that carries one says so. Wayfind sells no placement.

## 2. Official MCP Registry (registry.modelcontextprotocol.io)

File: docs/connector/server.json (name `com.gowayfind/wayfind`).

PUBLISHED 2026-12-23 as `com.gowayfind/wayfind` 1.0.0 (status active):
https://registry.modelcontextprotocol.io/v0/servers?search=com.gowayfind

Domain proof is a DNS TXT record on gowayfind.com (Vercel DNS, comment "MCP
Registry domain proof"), not the `/.well-known/mcp-registry-auth` file: the
apex 308-redirects to www and the registry does not follow redirects. The
private key was thrown away after publishing. To publish an update: make a new
Ed25519 key, replace that TXT record's `p=` value with the new public key, sign
the current RFC 3339 timestamp, POST it to `/v0/auth/dns`, then POST the new
server.json (higher `version`) to `/v0/publish` with the returned token.
