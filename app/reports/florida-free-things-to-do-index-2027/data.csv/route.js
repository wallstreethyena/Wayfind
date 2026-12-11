// /reports/florida-free-things-to-do-index-2027/data.csv — downloadable
// open Dataset CSV for the Florida Free Things to Do Index 2027.
import { freeThingsIndexCsv, freeThingsIndexModel } from "../../../../lib/freeThingsIndex2027.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const model = freeThingsIndexModel();
  return new Response(freeThingsIndexCsv(model), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="wayfind-florida-free-things-to-do-index-${model.asOf}.csv"`,
      "cache-control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
