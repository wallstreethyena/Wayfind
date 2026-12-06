"use client";
// One photo slot on the weekend hub and itinerary pages (16:9 card or hero).
// A Google place photo goes through CardPhoto's credited lane, which draws the
// author credit on the photo; everything else (stored, partner, owned art)
// stays a GuidePhoto. Either way a miss ends in the named tile, never a blank
// box or a broken-image icon.
import CardPhoto from "../../components/CardPhoto.js";
import GuidePhoto from "../../components/GuidePhoto";
import { weekendPhotoUsesLane } from "../../../lib/weekendItineraries.js";

const FILL = { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: "block" };

export default function WeekendPhoto({ src, alt = "", fallbackText, width, height, loading = "lazy" }) {
  const label = fallbackText || alt;
  if (weekendPhotoUsesLane(src)) {
    return <CardPhoto inLink src={src} alt={alt} style={FILL} width={width} height={height} loading={loading} placeholder={<span className="wk-card-ph">{label}</span>} />;
  }
  return <GuidePhoto fallbackClassName="wk-card-ph" src={src} alt={alt} width={width} height={height} loading={loading} fallbackText={label} />;
}
