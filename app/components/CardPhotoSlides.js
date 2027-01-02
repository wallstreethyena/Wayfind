"use client";

import { useState } from "react";
import PhotoCredit from "./PhotoCredit.js";
import SavedPhotoCredit from "./SavedPhotoCredit.js";
import { useRailIndex } from "./PhotoRailIndicators.js";
import { optimizeLocalPhotoSrc } from "../../lib/startImageUrl.js";

// Cover is slides[0]. The rest sit in the same frame and scroll sideways.
// The caller owns the frame size, so a place card stays the shared card size.
export default function CardPhotoSlides({ slides, name = "", layout = "card", eager = false }) {
  const list = Array.isArray(slides) ? slides.filter((s) => s && s.src) : [];
  const [rail, setRail] = useState(null);
  const page = layout === "page";
  const { index } = useRailIndex(list.length > 1 ? rail : null);
  if (!list.length) return null;
  const frame = page
    ? { position: "relative", width: "100%", aspectRatio: "3 / 2", borderRadius: 12, overflow: "hidden", background: "#101820" }
    : { position: "relative", width: "100%", height: "100%" };
  const scroller = {
    display: "flex", width: "100%", height: "100%", overflowX: "auto", overscrollBehaviorX: "contain",
    scrollSnapType: "x mandatory", scrollbarWidth: "none", WebkitOverflowScrolling: "touch",
    ...(page ? { position: "absolute", inset: 0 } : null),
  };
  return (
    <div data-card-photo-slides={layout} style={frame}>
      <div ref={setRail} data-card-photo-rail="" role="region" aria-label={(name || "Place") + " photos"} tabIndex={0} style={scroller}>
        {list.map((item, i) => (
          <div key={item.src} style={{ position: "relative", flex: "0 0 100%", width: "100%", height: "100%", scrollSnapAlign: "start", scrollSnapStop: "always" }}>
            <img src={optimizeLocalPhotoSrc(item.src, page ? { width: 1200, quality: 75 } : { width: 1200, quality: 75 })}
              data-fallback={item.src} alt={page && i === 0 ? name : ""} draggable={false}
              width={page ? 828 : 96} height={page ? 552 : 268}
              loading={eager && i === 0 ? "eager" : "lazy"} decoding="async"
              onError={(e) => { const img = e.currentTarget; if (img.getAttribute("data-fallback") && img.src.includes("/_next/image")) img.src = item.src; }}
              style={{ display: "block", width: "100%", height: "100%", objectFit: "cover", objectPosition: item.position || "50% 50%" }} />
            {item.credit ? <PhotoCredit onPhoto credit={{ name: item.credit, license: item.license || "", uri: item.href, source: "licensed" }} /> : <SavedPhotoCredit src={item.src} />}
          </div>
        ))}
      </div>
      {list.length > 1 ? (
        <span data-card-photo-count="" aria-hidden="true" style={{ position: "absolute", top: 6, right: 6, zIndex: 2, color: "rgba(255,255,255,.6)", font: "500 9.5px/12px var(--wf-photo-credit-font, Roboto, sans-serif)", textShadow: "0 1px 2px rgba(0,0,0,.85)", pointerEvents: "none" }}>{index + 1} / {list.length}</span>
      ) : null}
    </div>
  );
}
