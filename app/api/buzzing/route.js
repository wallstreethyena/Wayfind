// Public read of the cached buzzing rail. Never calls xAI.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { readBuzzForPage } from "../../../../lib/grokBuzzRead.js";

export async function GET() {
  const rail = await readBuzzForPage();
  return Response.json({ ok: true, hidden: !rail.visible, reason: rail.reason, items: rail.items }, {
    headers: { "cache-control": "no-store" },
  });
}
