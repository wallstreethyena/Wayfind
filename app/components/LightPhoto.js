"use client";
// A card photo that downloads at card size (audit 2026-12-10).
//
// Christmas and holiday cards drew the raw 1280x853 JPEGs from /place-photos (200 to 290 KB each) into
// 300 to 470px frames: Lighthouse counted about 1 MB of wasted image bytes on /christmas-in-florida on a
// phone, and the hubs scored 41 to 63 on mobile with LCP of 4 to 8 seconds. A local photo now goes through
// Next's image optimizer at card width (WebP or AVIF), the same route the home page uses since #3419.
// If the optimized copy fails to load, the card tries the original once before it reports the photo as
// failed, so a photo that loads today never disappears because of this change.
import { useState } from "react";
import GuidePhoto from "./GuidePhoto.js";
import { optimizeLocalPhotoSrc } from "../../lib/startImageUrl.js";

export default function LightPhoto({ src, cardWidth = 640, onFailure, ...rest }) {
  const [raw, setRaw] = useState(false);
  const light = optimizeLocalPhotoSrc(src, { width: cardWidth, quality: 72 });
  const useLight = !raw && light !== src;
  return (
    <GuidePhoto
      {...rest}
      src={useLight ? light : src}
      onFailure={useLight ? () => setRaw(true) : onFailure}
    />
  );
}
