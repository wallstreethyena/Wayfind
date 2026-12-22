// Place ids for the Grand Openings cards. Read only.
// The rail uses these ids to ask the existing photo route for a vault photo.
// No Google call and no database write.
import { NextResponse } from "next/server";
import { GRAND_OPENINGS_DATA } from "../../../../lib/grandOpeningsData.js";
import { resolveOpeningPlaces } from "../../../../lib/openingPlaceMatch.js";
import { readOpeningInventory } from "../../../../lib/openingPlaceRead.js";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const places = await resolveOpeningPlaces(GRAND_OPENINGS_DATA, (entries) => readOpeningInventory(entries));
    return NextResponse.json({ places }, {
      headers: { "Cache-Control": "public, max-age=3600, s-maxage=3600" },
    });
  } catch {
    return NextResponse.json({ places: {} }, { headers: { "Cache-Control": "private, no-store" } });
  }
}
