import PhotoFallbackTile from "./PhotoFallbackTile.js";

export function placeInitials(name) {
  return String(name || "").trim().split(/\s+/, 2)
    .map((word) => Array.from(word)[0]).join("").toUpperCase() || "WF";
}

// Shared no-photo card tile. Visible placeholder words and monogram letters
// used to leak into Google snippets ("Photo unavailable", "BR"). The designed
// tile keeps an accessible name and draws no crawlable fallback copy.
export default function PlaceCardPhotoFallback({ name, category }) {
  return (
    <div className="wf-place-card-monogram wf-place-photo-unavailable" data-photo-fallback="unavailable">
      <PhotoFallbackTile name={name} category={category} />
    </div>
  );
}
