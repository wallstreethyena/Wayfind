"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getPlacePhoto } from "../../lib/photoAnswers.js";
import { isGooglePlaceId, isPlaceOwnedPhotoUrl } from "../../lib/placePhoto.js";
import { isRepresentativePlacePhotoUrl } from "../../lib/imageHostPolicy.js";
import { PLACE_DETAIL_PHOTO_STANDARD } from "../../lib/placeDetailPhotoStandard.js";
import PhotoCredit from "./PhotoCredit.js";
import PortraitAwareImg from "./PortraitAwareImg.js";
import PhotoLightbox from "./PhotoLightbox.js";
import { track } from "../../lib/track";
import { RailCount, RailDots, scrollRailTo, useRailIndex } from "./PhotoRailIndicators.js";

// Existing Google bytes only. The free lookup must never make an ephemeral
// provider redirect into a durable-page image; permitted/licensed answers
// retain their own source and credit.
function usableAnswer(photo, placeId) {
  if (!photo?.src || photo.placeId !== placeId) return null;
  if (photo.source === "google") {
    try {
      const u = new URL(photo.src, "https://wayfind.invalid");
      const parts = u.pathname.split("/");
      if (u.origin !== "https://wayfind.invalid" || parts[1] !== "api" || parts[2] !== "photo" || parts[3] !== "stored" || parts[4] !== placeId) return null;
    } catch { return null; }
  } else if (!["wayfind", "licensed", "permitted"].includes(photo.source)) return null;
  return photo;
}

// An internal caller may supply an already-curated local venue asset. Keep
// its established Wayfind source treatment without inventing author credit.
function usableInitial(photo, placeId, name) {
  return photo?.placeId === placeId && photo.subjectName === name && photo.source === "wayfind" &&
    photo.credit == null && typeof photo.src === "string" && /^\/(?!\/)/.test(photo.src) &&
    !/^\/(?:api|cards)\//.test(photo.src) ? photo : null;
}

const STORED_PHOTO_RX = /^\/api\/photo\/stored\/([A-Za-z0-9_-]+)\?v=[a-f0-9]{64}$/;

// Self-contained responsive /_next/image srcSet helper (kept inline without new
// module imports so scripts/test-place-detail-photo-surfaces.mjs can compile
// this file in its isolated Function harness). Preserves raw `src` for guards
// and fallback recovery, and never touches /api/* or external third-party hosts.
const PLACE_HERO_WIDTHS = [384, 640, 750, 828, 1080, 1200];
const PLACE_HERO_SIZES = "(max-width: 720px) 100vw, 720px";
const PLACE_HERO_QUALITY = 65;
const OWN_ORIGIN_RX = /^https:\/\/(?:www\.)?gowayfind\.com(?=\/(?!\/))/i;
const LOCAL_RASTER_RX = /^\/(?!\/|_next\/|api\/)[^?#]+\.(?:jpe?g|png|webp)(?:[?#].*)?$/i;

function placeHeroSrcSet(src) {
  const raw = typeof src === "string" ? src.trim() : "";
  if (!raw) return undefined;
  const localPath = raw.replace(OWN_ORIGIN_RX, "");
  if (!LOCAL_RASTER_RX.test(localPath)) return undefined;
  const enc = encodeURIComponent(localPath);
  return PLACE_HERO_WIDTHS.map((w) => `/_next/image?url=${enc}&w=${w}&q=${PLACE_HERO_QUALITY} ${w}w`).join(", ");
}

function recoverHeroRawSrc(event, rawSrc) {
  const image = event?.currentTarget;
  if (!image || typeof image.getAttribute !== "function" || typeof image.removeAttribute !== "function") return false;
  const ss = image.getAttribute("srcset");
  if (!ss || ss === rawSrc || !ss.includes("/_next/image")) return false;
  image.removeAttribute("srcset");
  image.removeAttribute("sizes");
  image.src = rawSrc;
  return true;
}

function validPhotos(photos, placeId) {
  if (!Array.isArray(photos) || photos.length === 0) return [];
  const out = [];
  const seen = new Set();
  for (const item of photos) {
    const raw = typeof item === "string" ? item : (item && (item._directUri || item.url || item.src || item.photo_url || item.photoUrl));
    const src = typeof raw === "string" ? raw.trim() : "";
    if (!src || seen.has(src) || isRepresentativePlacePhotoUrl(src)) continue;
    const storedMatch = STORED_PHOTO_RX.exec(src);
    const stored = !!storedMatch;
    if (!(isPlaceOwnedPhotoUrl(src) || stored)) continue;
    if (stored && (!placeId || storedMatch[1] !== placeId)) continue;
    seen.add(src);
    const credit = item && typeof item === "object" && typeof item.credit === "string" ? item.credit.trim() : "";
    const creditHref = item && typeof item === "object" && typeof item.creditHref === "string" ? item.creditHref.trim() : "";
    out.push({ src, credit, creditHref, stored });
  }
  return out;
}

function cleanCreditName(credit) {
  return String(credit || "")
    .replace(/^Photo(?:\s+by)?\s*:\s*|^Photo\s+by\s+/i, "")
    .replace(/\s+on\s+Google\s+Maps$/i, "")
    .replace(/\s*[·•]\s*Google\s+Maps$/i, "")
    .replace(/\s+Google\s+Maps$/i, "")
    .trim();
}

function singleServerPhoto(photos, placeId, name) {
  if (photos.length !== 1) return null;
  const item = photos[0];
  if (item.stored) {
    const author = cleanCreditName(item.credit);
    const mapsUri = "https://www.google.com/maps/search/?api=1&query=Google&query_place_id=" + encodeURIComponent(placeId);
    return {
      src: item.src,
      source: "google",
      placeId,
      subjectName: name,
      credit: { name: author, uri: item.creditHref || undefined, mapsUri },
    };
  }
  const creditName = cleanCreditName(item.credit);
  return {
    src: item.src,
    source: creditName ? "licensed" : "wayfind",
    placeId,
    subjectName: name,
    credit: creditName ? { name: creditName, uri: item.creditHref || undefined } : null,
  };
}

function FullPhoto({ photo, name, close, fail }) {
  const dialog = useRef(null);
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    const previous = document.activeElement;
    d.showModal();
    return () => { d.close(); previous?.focus?.(); };
  }, []);
  return createPortal(
    <dialog ref={dialog} aria-label={name + " photo"} onKeyDown={event => event.stopPropagation()} onCancel={event => { event.preventDefault(); close(); }} onClick={event => { event.stopPropagation(); if (event.target === event.currentTarget) close(); }} style={{ width: "min(94vw, 1100px)", maxHeight: "94dvh", padding: 16, border: "1px solid #64748b", borderRadius: 12, background: "#101820", color: "#fff" }}>
      <button type="button" autoFocus onClick={close} style={{ float: "right", minHeight: 44, padding: "8px 16px", cursor: "pointer" }}>Close photo</button>
      <h2 style={{ fontSize: 20, margin: "0 0 6px" }}>{name}</h2>
      <PhotoCredit credit={photo.credit ? { ...photo.credit, source: photo.source } : null} />
      <img src={photo.src} alt={name} onError={fail} style={{ display: "block", width: "100%", height: "auto", maxHeight: "72dvh", objectFit: "contain", clear: "both", marginTop: 12 }} />
    </dialog>, document.body,
  );
}

export default function PlaceDetailPhotoHeader({ placeId, name, initialPhoto, photos, titleAs = "h1", titleId, titleStyle, className, eyebrow }) {
  const valid = validPhotos(photos, placeId);
  const multi = valid.length > 1;
  const gallery = multi ? valid : [];
  const [answer, setAnswer] = useState(null);
  const [viewer, setViewer] = useState(null);
  const photoRef = useRef(null);
  const [rail, setRail] = useState(null);
  const { count: railCount, index: railAt } = useRailIndex(multi ? rail : null);
  const eligible = isGooglePlaceId(String(placeId || ""));
  const initial = usableInitial(initialPhoto, placeId, name) || (!multi ? singleServerPhoto(valid, placeId, name) : null);
  const initialKey = initial ? initial.src + "|" + initial.subjectName + "|" + (initial.credit?.name || "") : "";
  const requestKey = placeId + "|" + initialKey;
  const current = answer?.requestKey === requestKey ? answer : initial ? { photo: initial, pending: false, loaded: false, removed: false } : null;
  const photo = current?.photo || null;
  const pending = !multi && eligible && !photo && (!current || current.pending);
  const compact = pending;
  const visible = !!photo && current.loaded;
  const photoState = multi || visible
    ? "decoded"
    : (pending || !!photo)
      ? "pending"
      : (current?.removed ? "removed" : "terminal-unavailable");
  useEffect(() => {
    let disposed = false;
    let retryTimer = null;
    let retryUsed = false;
    setViewer(null);
    if (multi) {
      setAnswer({ requestKey, placeId, photo: null, pending: false, loaded: true, removed: false });
      return undefined;
    }
    if (initial) {
      // Catch both successful loads and failures that happened before hydration.
      const image = photoRef.current;
      const failed = image?.complete && image.naturalWidth === 0;
      setAnswer({ requestKey, placeId, photo: failed ? null : initial, pending: false, loaded: !!image?.complete && !failed, removed: false });
      return undefined;
    }
    setAnswer({ requestKey, placeId, photo: null, pending: eligible, loaded: false, removed: false });
    if (eligible) {
      const requestFree = () => {
        getPlacePhoto(placeId, { surface: "detail", nospend: true }).then(result => {
          if (disposed) return;
          const usable = usableAnswer(result, placeId);
          if (usable) {
            setAnswer({ requestKey, placeId, photo: usable, pending: false, loaded: false, removed: false });
            return;
          }
          const status = typeof getPlacePhoto.status === "function" ? getPlacePhoto.status(placeId, { nospend: true }) : null;
          if (!retryUsed && status?.httpTransient && status.retryable) {
            retryUsed = true;
            retryTimer = setTimeout(() => {
              retryTimer = null;
              if (!disposed) requestFree();
            }, Math.max(1, status.retryAfterMs || 1));
            return;
          }
          setAnswer({ requestKey, placeId, photo: null, pending: false, loaded: false, removed: !!status?.removed });
        }).catch(() => {
          if (!disposed) setAnswer({ requestKey, placeId, photo: null, pending: false, loaded: false, removed: false });
        });
      };
      requestFree();
    }
    return () => { disposed = true; if (retryTimer !== null) clearTimeout(retryTimer); };
  }, [placeId, eligible, initialKey, multi, requestKey]);
  const fail = () => {
    setViewer(previous => previous === photo ? null : previous);
    setAnswer(previous => previous?.requestKey === requestKey && previous.photo === photo
      ? { requestKey, placeId, photo: null, pending: false, loaded: false, removed: false } : previous);
  };
  const Title = titleAs === "h2" ? "h2" : "h1";
  const slide = multi && rail ? gallery[railAt] : null;
  const activePhoto = slide ? singleServerPhoto([slide], placeId, name) : !multi && visible ? photo : null;
  const heroCredit = activePhoto?.credit ? { ...activePhoto.credit, source: activePhoto.source } : null;
  const primaryHeroSrc = multi ? gallery[0]?.src : photo?.src;
  const primaryHeroSrcSet = primaryHeroSrc ? placeHeroSrcSet(primaryHeroSrc) : undefined;
  return (
    <header className={className} data-place-detail-photo-header data-place-detail-photo-state={photoState} style={{ minWidth: 0 }}>
      {primaryHeroSrcSet ? (
        <link rel="preload" as="image" imageSrcSet={primaryHeroSrcSet} imageSizes={PLACE_HERO_SIZES} fetchPriority="high" />
      ) : null}
      {(multi || pending || photo) ? <div data-place-detail-photo-media style={{ ...(compact ? PLACE_DETAIL_PHOTO_STANDARD.compactFrame : PLACE_DETAIL_PHOTO_STANDARD.frame), position: "relative", overflow: "hidden", background: "#101820" }}>
        {multi ? <div ref={setRail} data-place-detail-photo-rail style={{ position: "absolute", inset: 0, display: "flex", gap: 0, overflowX: "auto", overscrollBehaviorX: "contain", scrollSnapType: "x mandatory", WebkitOverflowScrolling: "touch", scrollbarWidth: "none" }}>
          {gallery.map((photo, i) => {
            const slideSrcSet = placeHeroSrcSet(photo.src);
            return (
              <button key={photo.src} type="button" onClick={() => { setViewer({ src: photo.src, source: "wayfind", credit: photo.credit ? { name: photo.credit, uri: photo.creditHref || undefined, source: "licensed" } : null, placeId, start: i }); try { track("photo_viewer_open", { surface: "paid_landing", photo_index: i + 1, photo_count: gallery.length }); } catch {} }} aria-label={"View full photo of " + name + " (" + (i + 1) + " of " + gallery.length + ")"} style={{ flex: "0 0 100%", height: "100%", position: "relative", overflow: "hidden", padding: 0, border: 0, scrollSnapAlign: "start", scrollSnapStop: "always", background: "transparent", cursor: "zoom-in" }}>
                <PortraitAwareImg
                  src={photo.src}
                  srcSet={slideSrcSet}
                  sizes={slideSrcSet ? PLACE_HERO_SIZES : undefined}
                  alt={name}
                  width={1200}
                  height={800}
                  loading={i === 0 ? "eager" : "lazy"}
                  decoding={i === 0 ? "sync" : "async"}
                  fetchPriority={i === 0 ? "high" : undefined}
                  onError={(event) => { recoverHeroRawSrc(event, photo.src); }}
                  style={{ ...PLACE_DETAIL_PHOTO_STANDARD.image, width: "100%", height: "100%", display: "block" }}
                />
              </button>
            );
          })}
        </div> : photo ? <button type="button" onClick={() => visible && setViewer(photo)} aria-label={"View full photo of " + name} disabled={!visible} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", padding: 0, border: 0, background: "transparent", cursor: visible ? "zoom-in" : "default" }}>
          <PortraitAwareImg
            imgRef={photoRef}
            src={photo.src}
            srcSet={primaryHeroSrcSet}
            sizes={primaryHeroSrcSet ? PLACE_HERO_SIZES : undefined}
            alt={name}
            width={1200}
            height={800}
            loading="eager"
            decoding="sync"
            fetchPriority="high"
            onLoad={() => setAnswer(previous => previous?.requestKey === requestKey && previous.photo === photo ? { ...previous, loaded: true } : previous)}
            onError={(event) => { if (!recoverHeroRawSrc(event, photo.src)) fail(); }}
            style={{ ...PLACE_DETAIL_PHOTO_STANDARD.image, width: "100%", height: "100%", display: "block" }}
          />
        </button> : <div data-place-detail-photo-pending style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: 12, color: "#94A3B8" }}>Loading photo…</div>}
        {heroCredit ? <div style={{ position: "absolute", left: 0, right: 0, bottom: multi ? 26 : 0, height: 0 }}><PhotoCredit onPhoto credit={heroCredit} /></div> : null}
        {multi && rail ? <>
          <RailCount index={railAt} count={railCount} onOpen={() => setViewer({ start: railAt })} style={{ position: "absolute", zIndex: 2, top: 10, right: 10 }} />
          <RailDots index={railAt} count={railCount} onPick={(i) => scrollRailTo(rail, i)} style={{ position: "absolute", zIndex: 2, left: 0, right: 0, bottom: 8, width: "fit-content", margin: "0 auto", padding: "0 4px", borderRadius: 12, background: "rgba(8,11,16,.55)" }} />
        </> : null}
      </div> : null}
      <div data-place-detail-text style={{ overflowWrap: "anywhere" }}>
        {eyebrow}
        <Title id={titleId} style={titleStyle}>{name}</Title>
      </div>
      {!multi && viewer && viewer === photo && visible ? <FullPhoto photo={viewer} name={name} close={() => setViewer(null)} fail={fail} /> : null}
      {multi && viewer ? <PhotoLightbox photos={gallery.map((photo) => ({ src: photo.src, alt: name, credit: photo.credit || "" }))} start={viewer.start || 0} title={name + " photos"} onClose={() => setViewer(null)} /> : null}
    </header>
  );
}
