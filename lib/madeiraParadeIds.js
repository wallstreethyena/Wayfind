// Public holiday listing and the original research listing used in saved plans and calendars.
import { GULFPORT_PARADE, GULFPORT_ALIAS } from "./gulfportParadeIds.js";
export const MADEIRA_PARADE_EVENT = "madeira-beach-festival-of-lights-holiday-boat-parade-2026";
export const MADEIRA_PARADE_RESEARCH = "madeira-beach-festival-of-lights-boat-parade-2026";

export function madeiraParadeLookupSlug(slug) {
  if (slug === GULFPORT_ALIAS) return GULFPORT_PARADE;
  return slug === MADEIRA_PARADE_RESEARCH ? MADEIRA_PARADE_EVENT : slug;
}
