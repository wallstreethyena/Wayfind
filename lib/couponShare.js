import { publicCouponExpiry } from "./couponDates.js";

// Older shared URLs include the registry date in x, even for an internal review.
export function decodeCouponShare(raw) {
  if (!raw) return null;
  try {
    const base64 = String(raw).replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
    const coupon = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!coupon || typeof coupon !== "object" || Array.isArray(coupon)) return null;
    return { ...coupon, x: publicCouponExpiry({ id: coupon.id, expires: coupon.x, expiryKind: coupon.expiryKind === "seller" ? "seller" : undefined }) };
  } catch {
    return null;
  }
}
