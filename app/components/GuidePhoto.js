"use client";

import { useCallback, useState } from "react";

// Keep GuidePhoto free of relative module imports: several existing guards
// (check-guide-visual-standard, check-guide-editorial, check-guide-pick-photos,
// test-guide-editorial-photos) compile this file in vm.runInNewContext with a
// require bound to scripts/. Parity with lib/guideImageUrl.js is locked by
// scripts/test-guides-speed-cls.mjs.
const ALLOWED_WIDTHS = [384, 640, 750, 828, 1080, 1200];
const LOCAL_RASTER_RE = /^\/(?!\/|_next\/|api\/)[^?#]+\.(?:jpe?g|png|webp)(?:[?#].*)?$/i;
const OWN_ORIGIN_RE = /^https:\/\/(?:www\.)?gowayfind\.com(?=\/(?!\/))/i;
const UNSPLASH_PHOTO_RE = /^https:\/\/images\.unsplash\.com\/photo-/i;
const SUPABASE_PLACE_PHOTO_RE = /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/place-photos\//i;
const DEFAULT_SIZES = "(max-width: 760px) calc(100vw - 36px), 760px";
const DEFAULT_QUALITY = 55;

function buildGuideSrcSet(src, maxWidth) {
  const raw = typeof src === "string" ? src.trim() : "";
  if (!raw) return undefined;
  const stripped = raw.replace(OWN_ORIGIN_RE, "");
  const s = stripped !== raw && LOCAL_RASTER_RE.test(stripped) ? stripped : raw;
  const isLocal = LOCAL_RASTER_RE.test(s);
  const isUnsplash = !isLocal && UNSPLASH_PHOTO_RE.test(s);
  const isVault = !isLocal && !isUnsplash && SUPABASE_PLACE_PHOTO_RE.test(s);
  if (!isLocal && !isUnsplash && !isVault) return undefined;
  const cap = Number.isFinite(Number(maxWidth)) && Number(maxWidth) > 0 ? Math.round(Number(maxWidth)) : null;
  const widths = [];
  for (const w of ALLOWED_WIDTHS) {
    if (cap && w > cap && widths.length > 0) continue;
    widths.push(w);
  }
  if (!widths.length) widths.push(640);
  if (isLocal || isVault) {
    const enc = encodeURIComponent(s);
    return widths.map((w) => `/_next/image?url=${enc}&w=${w}&q=${DEFAULT_QUALITY} ${w}w`).join(", ");
  }
  return widths.map((w) => {
    try {
      const u = new URL(s);
      const ow = Number(u.searchParams.get("w"));
      const oh = Number(u.searchParams.get("h"));
      u.searchParams.set("auto", "format");
      u.searchParams.delete("fm");
      u.searchParams.set("q", String(DEFAULT_QUALITY));
      u.searchParams.set("w", String(w));
      if (Number.isFinite(ow) && ow > 0 && Number.isFinite(oh) && oh > 0) {
        u.searchParams.set("h", String(Math.max(1, Math.round((oh * w) / ow))));
      }
      return `${u.toString()} ${w}w`;
    } catch {
      return `${s} ${w}w`;
    }
  }).join(", ");
}

function recoverRawSrc(image, rawSrc) {
  if (!image || typeof image.getAttribute !== "function" || typeof image.removeAttribute !== "function") return false;
  const ss = image.getAttribute("srcset");
  if (!ss || ss === rawSrc || !ss.includes(" ")) return false;
  image.removeAttribute("srcset");
  image.removeAttribute("sizes");
  image.src = rawSrc;
  return true;
}

function PhotoForSource({
  src,
  srcSet,
  alt = "",
  width,
  height,
  sizes,
  loading,
  fetchpriority,
  decoding = "async",
  className,
  fallbackClassName,
  fallbackText = "Explore the guide",
  style,
  onFailure,
  onLoaded,
}) {
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => {
    setFailed(true);
    onFailure?.();
  }, [onFailure]);
  // A server-rendered image can fail before hydration installs onError.
  // Inspect the achieved image state when React attaches, too.
  const imageRef = useCallback((image) => {
    if (image?.complete && image.naturalWidth === 0) {
      if (!recoverRawSrc(image, src)) fail();
    } else if (image?.complete && image.naturalWidth > 0) {
      onLoaded?.();
    }
  }, [fail, onLoaded, src]);

  if (!src || failed) {
    return (
      <div className={fallbackClassName} data-guide-photo-fallback>
        <span>{fallbackText}</span>
      </div>
    );
  }

  function handleLoad(event) {
    const image = event.currentTarget;
    if (image.naturalWidth > 0) onLoaded?.();
    if (typeof image.decode !== "function") return;
    image.decode().catch(() => {
      // A decode may settle after navigation. Only update the still-mounted,
      // still-current image so an old request cannot blank the next guide.
      if (image.isConnected && image.getAttribute("src") === src) {
        if (!recoverRawSrc(image, src)) fail();
      }
    });
  }

  function handleError(event) {
    if (recoverRawSrc(event?.currentTarget, src)) return;
    fail();
  }

  const resolvedSrcSet = srcSet !== undefined ? srcSet : buildGuideSrcSet(src, width);
  const resolvedSizes = resolvedSrcSet ? (sizes || DEFAULT_SIZES) : sizes;
  const resolvedPriority = fetchpriority || (loading === "eager" ? "high" : loading === "lazy" ? "low" : undefined);

  return (
    <img
      ref={imageRef}
      className={className}
      src={src}
      srcSet={resolvedSrcSet}
      alt={alt}
      width={width}
      height={height}
      sizes={resolvedSizes}
      loading={loading}
      fetchPriority={resolvedPriority}
      decoding={decoding}
      style={style}
      onLoad={handleLoad}
      onError={handleError}
    />
  );
}

/**
 * A single-attempt editorial image. The source identity keys its error state,
 * so route changes recover cleanly without effects or fallback request loops.
 */
export default function GuidePhoto(props) {
  const identity = `${props.src || "unavailable"}:${props.width || ""}x${props.height || ""}`;
  return <PhotoForSource key={identity} {...props} />;
}
