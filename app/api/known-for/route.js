import { readPlaceCardCopy } from "../../../lib/readPlaceCardCopy.js";

export const runtime = "nodejs";

export async function POST(req) {
  const body = await req.json().catch(() => null);
  const ids = Array.isArray(body?.ids) ? body.ids.map(id => String(id || "").trim()).filter(Boolean).slice(0, 40) : [];
  const { verifiedRows, ...result } = await readPlaceCardCopy(ids, { includeSavedSummary: body?.includeSavedSummary === true });
  return Response.json(result);
}
