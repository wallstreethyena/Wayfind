// lib/nyeNextPicks.js: New Year's Eve ticket picks for the pages people land on
// in the last days of December (owner 2026-12-22, "Build them": Christmas ends
// Thursday Dec 25, so New Year's goes to the top of the homepage and the
// Christmas pages).
//
// Nothing here is new data. The rows are the New Year's page's own "Top picks
// with tickets" (app/new-years-in-florida/page.js): the editors' partner order
// (nyeHolidayFeatured), then any other partner ticket listing with a real
// photo. A row with no photo, no ticket button or a sold out price is left
// out, never shown with a placeholder. The read is the same hourly cached
// curated list the New Year's page uses, so this adds no database load.
import { NYE_DATE } from "./newYearsEve.js";
import { nyeHolidayFeatured, nyeHolidayTicketRows } from "./newYearsEveHoliday.js";
import { withNyeRowExtras } from "./newYearsEveExtras.js";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
// The push runs from Dec 20 through Dec 31 of the New Year's Eve the pages cover.
export const NYE_PUSH_FROM = NYE_DATE.slice(0, 5) + "12-20";

/** True from Dec 20 through New Year's Eve itself (site time, YYYY-MM-DD). */
export function nyePushActive(today) {
  const day = String(today || "");
  return ISO_DAY.test(day) && day >= NYE_PUSH_FROM && day <= NYE_DATE;
}

function hasPhoto(row) {
  return Array.isArray(row && row.photos) && row.photos.some((p) => p && typeof p.src === "string" && p.src);
}

/** Pure: the sellable New Year's rows from a nyePageModel result, best first. */
export function nyeTicketPicks(model, { max = 6 } = {}) {
  if (!model || !Array.isArray(model.all)) return [];
  const rows = withNyeRowExtras(nyeHolidayTicketRows(model, { curatedRows: model.curatedRows || [] }), model.all, { today: model.today });
  const featured = nyeHolidayFeatured(rows);
  const seen = new Set(featured.map((row) => row.id));
  const more = rows.filter((row) => !seen.has(row.id) && row.cta && row.cta.kind === "affiliate" && !row.isFree);
  return [...featured, ...more]
    .filter((row) => row && row.id && row.cta && row.cta.href && !(row.price && row.price.soldOut) && hasPhoto(row))
    .slice(0, Math.max(0, max));
}

/** The live picks; [] outside the push window or when the read fails (never throws). */
// The data module reads through next/cache, so it loads only when the live read
// runs; the pure helpers above stay importable from plain Node tests.
async function readNyePageModel(opts) {
  const { nyePageModel } = await import("./newYearsEveData.js");
  return nyePageModel(opts);
}

export async function loadNyeTicketPicks({ today, max = 6, read = readNyePageModel } = {}) {
  if (!nyePushActive(today)) return [];
  try {
    const model = await read({ includeCuratedRows: true, today });
    return nyeTicketPicks(model, { max });
  } catch {
    return [];
  }
}
