// /reports/florida-holiday-lights-index-2026/data.json: machine-readable Dataset
// download for the Florida Holiday Lights Index. Aggregate counts plus ranked
// display rows (no links, hooks, photos, or coordinates), matching the CSV.
import { lightsIndexData } from "../../../../lib/lightsIndexData.js";
import { lightsIndexJson } from "../../../../lib/lightsIndex.js";
import { SITE_URL } from "../../../../lib/site.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const data = await lightsIndexData();
  if (!data.ok) {
    return new Response(
      JSON.stringify({ ok: false, error: "The Lights Index data is refreshing. Please try again in a few minutes." }) + "\n",
      {
        status: 503,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store",
        },
      }
    );
  }
  return new Response(JSON.stringify(lightsIndexJson(data.model, { siteUrl: SITE_URL }), null, 2) + "\n", {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
      "cache-control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
