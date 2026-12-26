// lib/seasonOfficialPhotos.js: SERVER ONLY. Photos from the organizer's or
// venue's own website for the holiday listing cards (owner 2026-11-23: "event
// cards can use venue or organizer website photos with credit"; photo work
// approved 2026-12-25). Keyed by the exact event id or the exact Google place
// id, never by a similar name, a chain or a city. Every file was opened and
// looked at, is hosted by us and carries its credit and source page.
// Dec 26: free licence photos (Creative Commons) of the exact venue live here too,
// hosted by us so a card never waits on another site.
import photos from "../data/season-official-photos.json" with { type: "json" };

const own = (map, id) => (id && Object.hasOwn(map, id) ? map[id] : null);

/** The organizer's own photo of this exact event, or null. */
export function officialEventPhoto(eventId) {
  const photo = own(photos.events, String(eventId || ""));
  return photo ? { ...photo, context: "event" } : null;
}

/**
 * The photo of the venue named for this exact event, for a listing whose row
 * carries no place id, or a second picture of a venue that hosts many shows.
 */
export function officialEventVenuePhoto(eventId) {
  return officialPlacePhoto(own(photos.eventVenues, String(eventId || "")));
}

/** The venue's own photo of this exact place, or null. */
export function officialPlacePhoto(placeId) {
  const photo = own(photos.places, String(placeId || ""));
  return photo ? { ...photo, context: "venue" } : null;
}
