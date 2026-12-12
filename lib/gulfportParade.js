// Two database IDs, one reviewed edition. Never merge by similar names alone.
export const GULFPORT_PARADE = "boca-ciega-yacht-club-lighted-christmas-boat-parade-2026";
export const GULFPORT_ALIAS = "gulfport-boca-ciega-yacht-club-holiday-boat-parade-2026";
export const GULFPORT_VIEW = Object.freeze({
  place: "Gulfport Beach waterfront", address: "5500 Shore Blvd S", city: "Gulfport",
  lat: 27.7377307, lng: -82.707131, place_id: null, viewing: "Public viewing",
  coord_kind: "public_viewing", coord_source: "Reviewed Gulfport waterfront event pin at 5500 Shore Blvd S, Visit St. Pete Clearwater",
});

export function matchesGulfportParade(row) {
  return row?.event_id === row?.slug && [GULFPORT_PARADE, GULFPORT_ALIAS].includes(row?.slug)
    && row.city === "Gulfport" && row.state === "FL" && row.event_status === "scheduled"
    && row.start_date === "2026-12-12" && (!row.end_date || row.end_date === row.start_date)
    && row.start_time === "18:00:00" && (!row.end_time || row.end_time === "20:30:00")
    && row.is_free === true && !row.official_ticket_url && !(Number(row.price_min) > 0);
}

export function gulfportListingRows(rows) {
  if (!rows.some(r => r?.slug === GULFPORT_PARADE && matchesGulfportParade(r))) return rows;
  return rows.filter(r => r?.slug !== GULFPORT_ALIAS || !matchesGulfportParade(r));
}

export function gulfportViewingPoint(row) {
  if (!matchesGulfportParade(row)) return row;
  const {place, address, lat, lng, coord_kind, coord_source} = GULFPORT_VIEW;
  return {...row, venue: place, address, lat, lng, coord_kind, coord_source, place_id: null,
    end_time: "20:30:00", end_date: row.start_date,
    schedule_note: "The boats leave Gulfport Municipal Marina at 6 PM and pass Williams Pier before reaching the beach. The beach arrival time is unknown."};
}
