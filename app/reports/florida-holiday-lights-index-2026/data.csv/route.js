// /reports/florida-holiday-lights-index-2026/data.csv: the Dataset download for
// the Florida Holiday Lights Index. Aggregate counts plus the ranked list as the
// page shows it (name, rank, city, price status and season dates), never the
// listing feed (no links, hooks, photos or coordinates). Same read and model.
import { lightsIndexData } from "../../../../lib/lightsIndexData.js";
import { lightsIndexCsv } from "../../../../lib/lightsIndex.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const data = await lightsIndexData();
  if (!data.ok) {
    return new Response("The Lights Index data is refreshing. Please try again in a few minutes.\n", { status: 503, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
  }
  return new Response(lightsIndexCsv(data.model), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="wayfind-florida-holiday-lights-index-${data.today}.csv"`,
      "cache-control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
