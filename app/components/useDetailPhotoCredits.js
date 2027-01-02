"use client";
// Loads the credits of the saved photos an opened place card shows, and
// re-renders the sheet when they arrive. detailGalleryPhotos and liveCreditFor
// (lib/livePhoto.js) then find each photo's own credit. A card with no saved
// photo asks for nothing: a live photo brings its credit with it.
import { useSavedCredits } from "./SavedPhotoCreditLine.js";
import { ownedGalleryUrls } from "../../lib/placePhoto.js";

export default function useDetailPhotoCredits(detail) {
  const id = detail && !detail._event ? detail.placeId || detail.id : "";
  useSavedCredits(id && ownedGalleryUrls(detail).some((src) => !src.startsWith("/api/photo")) ? id : "");
}
