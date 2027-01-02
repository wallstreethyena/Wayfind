// /api/photo/credits?place=<id>[,<id>...]: the credits of the photos Wayfind
// has SAVED for these places. { places: { id: { key: [name, link, licence] | 0 } } }
// Stored rows only. Google photos are not in it: theirs comes live with the
// photo from /api/photo. No spend, no writes.
import { NextResponse } from "next/server";
import { parseCreditPlaces, readSavedPhotoCredits } from "../../../../lib/savedPhotoCredits.js";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const ids = parseCreditPlaces(new URL(request.url).searchParams.get("place"));
  if (!ids.length) return NextResponse.json({ error: "place" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  const places = await readSavedPhotoCredits(ids);
  if (!places) return NextResponse.json({ error: "unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  return NextResponse.json({ places }, { headers: { "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400" } });
}
