// app/api/metrics/visit/route.js — First-party site-wide page_view beacon.
// Counts real human visits across ALL routes (SSR + SPA) into public.events
// so Command Center always has a first-party visitor denominator even when
// external analytics connectors are unavailable.

import { handleFirstPartyVisit } from "../../../../lib/firstPartyVisit.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req) {
  return handleFirstPartyVisit(req);
}
