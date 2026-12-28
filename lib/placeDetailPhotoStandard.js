// Both the live sheet and standalone place headers use the full frame once
// they have a photo. Only the loading strip and empty state may be compact.
// Viewers use the uncropped original.
export const PLACE_DETAIL_PHOTO_STANDARD = Object.freeze({
  frame: Object.freeze({ width: "100%", aspectRatio: "16 / 9", minHeight: 220, maxHeight: 420 }),
  compactFrame: Object.freeze({ width: "100%", height: 96 }),
  creditSpace: Object.freeze({ minHeight: 30, paddingTop: 4, boxSizing: "border-box", font: "var(--wf-photo-credit-font)" }),
  image: Object.freeze({ objectFit: "cover", objectPosition: "center" }),
});
