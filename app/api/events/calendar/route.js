export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/events/calendar: the Apple (.ics) leg of "Save to calendar" on every
// event page. All logic and the full contract live in lib/eventCalendarRoute.js.
// Reads the same event the page reads, calls no paid provider, sends no secret.
import { handleCalendarRequest } from "../../../../lib/eventCalendarRoute.js";

export async function GET(request) {
  return handleCalendarRequest(request);
}
