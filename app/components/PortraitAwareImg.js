"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isPortrait } from "../../lib/portraitPhoto.js";

// Detail galleries preserve every aspect ratio. Other surfaces opt into the
// same blurred fill for portraits only. Reuse the browser's selected source
// so a responsive photo never requests its large original for decoration.
export default function PortraitAwareImg({ imgRef, style, onLoad, ...rest }) {
  const inner = useRef(null);
  const [backdropSrc, setBackdropSrc] = useState("");
  const whole = style?.objectFit === "contain";
  const cover = style?.objectFit === "cover";
  const setRef = useCallback((el) => {
    inner.current = el;
    if (typeof imgRef === "function") imgRef(el);
    else if (imgRef) imgRef.current = el;
  }, [imgRef]);
  const measure = (el) => {
    // Cover fills the frame edge to edge. Never swap a cover request back to
    // contain: that is what letterboxed Madison Avenue Pizza into a tiny box.
    const fill = !cover && el?.complete && el.naturalWidth && (whole || isPortrait(el.naturalWidth, el.naturalHeight));
    setBackdropSrc(fill ? el.currentSrc : "");
  };
  // Covers a server-rendered image that finished before hydration, and src swaps.
  useEffect(() => { measure(inner.current); }, [rest.src, whole]);
  const backdrop = backdropSrc ? (
    <span aria-hidden="true" data-portrait-backdrop=""
      style={{ position: "absolute", inset: 0, backgroundImage: `url(${JSON.stringify(backdropSrc)})`, backgroundPosition: "center", backgroundSize: "cover", filter: "blur(18px) brightness(.55)", transform: "scale(1.15)", pointerEvents: "none", opacity: style?.opacity, transition: style?.transition }} />
  ) : null;
  return (
    <>
      {backdrop}
      <img {...rest} ref={setRef} onLoad={(e) => { measure(e.currentTarget); if (onLoad) onLoad(e); }}
        style={backdropSrc ? { ...style, position: "relative", objectFit: "contain", objectPosition: "center" } : style} />
    </>
  );
}
