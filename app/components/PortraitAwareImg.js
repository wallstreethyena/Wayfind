"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isPortrait } from "../../lib/portraitPhoto.js";

// An explicit cover fills its frame even after a portrait decodes. Otherwise
// keep the existing blurred backdrop for portraits and full-image requests.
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
    const fill = !cover && el?.complete && el.naturalWidth && (whole || isPortrait(el.naturalWidth, el.naturalHeight));
    setBackdropSrc(fill ? el.currentSrc : "");
  };
  // Covers a server-rendered image that finished before hydration, and src swaps.
  useEffect(() => { measure(inner.current); }, [rest.src, whole, cover]);
  const backdrop = !cover && backdropSrc ? (
    <span aria-hidden="true" data-portrait-backdrop=""
      style={{ position: "absolute", inset: 0, backgroundImage: `url(${JSON.stringify(backdropSrc)})`, backgroundPosition: "center", backgroundSize: "cover", filter: "blur(18px) brightness(.55)", transform: "scale(1.15)", pointerEvents: "none", opacity: style?.opacity, transition: style?.transition }} />
  ) : null;
  return (
    <>
      {backdrop}
      <img {...rest} ref={setRef} onLoad={(e) => { measure(e.currentTarget); if (onLoad) onLoad(e); }}
        style={backdrop ? { ...style, position: "relative", objectFit: "contain", objectPosition: "center" } : style} />
    </>
  );
}
