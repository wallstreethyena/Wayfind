// /reports/florida-free-things-to-do-index-2027/data.csv — downloadable
// open Dataset CSV served strictly from the frozen 2027 index snapshot.
import { freeThingsIndexCsv, freeThingsIndexSnapshot } from "../../../../lib/freeThingsIndex2027.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const model = freeThingsIndexSnapshot();
  return new Response(freeThingsIndexCsv(model), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="wayfind-florida-free-things-to-do-index-${model.asOf}.csv"`,
      "cache-control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
