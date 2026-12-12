// /reports/florida-free-things-to-do-index-2027/data.json — CORS-enabled
// machine-readable Dataset download for the Florida Free Things to Do Index
// 2027. Aggregate verified counts and findings only, matching the page and CSV.
import { freeThingsIndexJson, freeThingsIndexModel } from "../../../../lib/freeThingsIndex2027.js";
import { SITE_URL } from "../../../../lib/site.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  let model = null;
  try {
    model = freeThingsIndexModel();
  } catch {
    model = null;
  }
  if (!model || !Number.isFinite(model.totalFree) || model.totalFree <= 0) {
    return new Response(
      JSON.stringify({ ok: false, error: "The 2027 Free Things dataset is temporarily unavailable." }) + "\n",
      {
        status: 503,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store",
        },
      }
    );
  }
  return new Response(JSON.stringify(freeThingsIndexJson(model, { siteUrl: SITE_URL }), null, 2) + "\n", {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
      "cache-control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
