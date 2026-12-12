// One media standard for place-detail surfaces. Feed cards and event heroes
// keep their own layouts. Reserve a smaller full-width strip when there is no
// initial image and enough room for two lines of attribution under the name.
export const PLACE_DETAIL_PHOTO_STANDARD = Object.freeze({
  frame: Object.freeze({ width: "100%", aspectRatio: "16 / 9", minHeight: 220, maxHeight: 420 }),
  compactFrame: Object.freeze({ width: "100%", height: 96 }),
  creditSpace: Object.freeze({ minHeight: 30, paddingTop: 4, boxSizing: "border-box", font: "var(--wf-photo-credit-font)" }),
  image: Object.freeze({ objectFit: "contain", objectPosition: "center" }),
});
