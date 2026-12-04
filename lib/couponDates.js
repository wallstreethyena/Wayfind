// Older saved cards and share links carry only the registry ID and raw date.
// These IDs were issued with a Wayfind review cutoff in their expires field.
export function couponUsesReviewCutoff(coupon) {
  if (!coupon) return false;
  if (coupon.expiryKind) return coupon.expiryKind === "review";
  const id = coupon.id || "";
  return /^cpn-clipp-(?:fl|m)-/.test(id) ||
    id === "cpn-ut-car-rentals" || id === "cpn-ut-movie-tickets" ||
    id === "cpn-barracuda-bottles-beats";
}

export function publicCouponExpiry(coupon) {
  return coupon?.expires && !couponUsesReviewCutoff(coupon) ? coupon.expires : null;
}
