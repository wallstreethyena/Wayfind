// GET /api/wallet/event: an Apple Wallet pass for one saved event. Contract and
// rules: lib/walletPassRoute.js. Free: reads the row the event page reads.
import { handleWalletRequest } from "../../../../lib/walletPassRoute.js";
import { routeRateLimitHit } from "../../../../lib/apiGuard.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  if (routeRateLimitHit("wallet-event", ip, 30)) return Response.json({ error: "slow_down" }, { status: 429, headers: { "retry-after": "60", "cache-control": "no-store" } });
  return handleWalletRequest(request);
}
