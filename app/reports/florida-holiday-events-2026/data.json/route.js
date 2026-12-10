// /reports/florida-holiday-events-2026/data.json: machine-readable Dataset
// download for the Florida Holiday Events Report. Aggregate counts and computed
// findings only, matching the page and CSV.
import { holidayReportData } from "../../../../lib/holidayReportData.js";
import { holidayReportJson } from "../../../../lib/holidayReport.js";
import { SITE_URL } from "../../../../lib/site.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const data = await holidayReportData();
  if (!data.ok) {
    return new Response(
      JSON.stringify({ ok: false, error: "The report data is refreshing. Please try again in a few minutes." }) + "\n",
      {
        status: 503,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store",
        },
      }
    );
  }
  return new Response(JSON.stringify(holidayReportJson(data.model, { siteUrl: SITE_URL }), null, 2) + "\n", {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
      "cache-control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
