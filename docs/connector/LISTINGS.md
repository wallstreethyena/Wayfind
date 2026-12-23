# Wayfind connector listings: ready to submit, NOT submitted

Submitting either listing publishes Wayfind in a public directory, so each one
waits for the owner's yes. Nothing here has been sent.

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

Publishing under the `com.gowayfind` name needs proof that Wayfind owns the
domain: host a public key at `https://gowayfind.com/.well-known/mcp-registry-auth`
(`v=MCPv1; k=ed25519; p=<public key>`), then `mcp-publisher login http
--domain=gowayfind.com` and `mcp-publisher publish`. The private key stays with
the owner and is never committed.
