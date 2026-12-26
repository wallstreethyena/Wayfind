// GET /api/picked-by-wayfind/check?place=<Wayfind place or guide link>
// Says whether Wayfind features that place or guide, so the badge builder on
// /picked-by-wayfind only hands its code to a place with a public Wayfind
// page. Rules: lib/pickedByWayfind.js checkPickedBadgeTarget.
//
// Cost: never spends Google. loadPlaceNoSpend reads our own tables and the
// existing details cache only (same reader as the Top Rated badge image).
// A yes or a plain no is cached for an hour; a failed read is never cached
// and is never a yes.
import { loadPlaceNoSpend, isIndexable } from "../../../../lib/placeData";
import { GUIDES } from "../../../../lib/guides";
import { STANDALONE_GUIDE_INDEX } from "../../../../lib/guideDedicatedRoutes";
import { checkPickedBadgeTarget } from "../../../../lib/pickedByWayfind";
import { routeRateLimitHit } from "../../../../lib/apiGuard";

export const runtime = "nodejs";

const PER_MINUTE = 60;
const ip = (request) => (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || (request.headers.get("x-real-ip") || "").trim();

function guideSlugs() {
  const slugs = new Set(Object.keys(GUIDES || {}));
  for (const row of STANDALONE_GUIDE_INDEX) if (row && row.slug) slugs.add(row.slug);
  return slugs;
}

export async function GET(req) {
  if (routeRateLimitHit("picked-badge-check", ip(req), PER_MINUTE)) {
    return Response.json({ ok: false, reason: "unavailable" }, { status: 429, headers: { "retry-after": "60", "cache-control": "no-store" } });
  }
  let asked = "";
  try {
    asked = new URL(req.url).searchParams.get("place") || "";
  } catch {
    asked = "";
  }
  const result = await checkPickedBadgeTarget(asked, { guideSlugs: guideSlugs(), loadPlace: loadPlaceNoSpend, isIndexable });
  const body = result.ok ? { ok: true, kind: result.target.kind, path: result.target.path } : { ok: false, reason: result.reason };
  return Response.json(body, {
    status: 200,
    headers: {
      "cache-control": result.ok || result.reason !== "unavailable" ? "public, max-age=300, s-maxage=3600" : "no-store",
      "x-robots-tag": "noindex",
    },
  });
}
