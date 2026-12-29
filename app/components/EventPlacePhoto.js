"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import PhotoFallbackTile from "./PhotoFallbackTile.js";
import PortraitAwareImg from "./PortraitAwareImg.js";
import { useEventHeroPhoto } from "./EventHeroPhotoContext.js";
import { isApiPhotoSrc, photoPlaceIdFromSrc } from "../../lib/cardPhotoRequest.js";
import { fetchLivePhoto } from "../../lib/livePhoto.js";
import { forgetPlacePhoto, getPlacePhoto, seedPlacePhoto, MAX_ATTEMPTS, RETRY_DELAY_MS } from "../../lib/photoAnswers.js";

// Preserve SSR's initial credit markup; in the browser publish the outcome
// before paint so a fallback tile cannot retain the previous photo's credit.
const usePhotoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

// Keep the photo's geometry when a provider fails. Never substitute another venue.
//
// A Google venue photo (/api/photo?place=<id>) is only served to the credited
// lane, so it is NEVER put in an <img src> as /api/photo: the bare URL answers
// 404 for any place whose photo is Google-only, which painted a broken-image icon
// in a big empty box. It is resolved through lib/livePhoto (surface "detail", the
// same shared, spend-gated, once-per-page answer the cards and the detail sheet
// use) and the <img> gets the answer's src. Owned / licensed srcs render as before.
//
//   pending      quiet tile, same geometry (the answer is bounded: one retry, then final)
//   miss/refusal the shared "Photo not available" tile
//   broken <img> the same tile; a server-rendered <img> that failed before React
//                hydrated is caught on mount (complete && naturalWidth === 0)
//
// `hero` publishes the outcome so EventHeroCredit shows the credit only when a photo is visible.
//
// Server read hero (2026-12-29): when the page already read this place's photo on
// the server (EventHeroPhotoProvider initialPhoto, lib/eventHeroPhotoServer.js),
// the hero paints that answer in the server HTML with a high priority preload, and
// seeds the shared answer so no browser request is made for it. If that picture
// turns out to be broken (a re-saved copy), the seed is dropped and the hero asks
// the free lane once, exactly as it did before.
const STORED_RX = /^\/api\/photo\/stored\/[A-Za-z0-9_-]+\?v=[a-f0-9]{64}$/;

// Self-contained responsive /_next/image srcSet helper (kept inline with zero
// extra imports so scripts/test-event-hero-credited-photo.mjs's VM harness stays
// hermetic). Rewrites only local / own-origin static raster photos; /api/photo*
// and external hosts pass through untouched without a srcSet.
const EVENT_HERO_WIDTHS = [384, 640, 750, 828, 1080];
const EVENT_HERO_SIZES = "(max-width: 800px) calc(100vw - 40px), 640px";
const EVENT_HERO_QUALITY = 65;
const OWN_ORIGIN_RX = /^https:\/\/(?:www\.)?gowayfind\.com(?=\/(?!\/))/i;
const LOCAL_RASTER_RX = /^\/(?!\/|_next\/|api\/)[^?#]+\.(?:jpe?g|png|webp)(?:[?#].*)?$/i;

function eventHeroSrcSet(src) {
  const raw = typeof src === "string" ? src.trim() : "";
  if (!raw) return undefined;
  const localPath = raw.replace(OWN_ORIGIN_RX, "");
  if (!LOCAL_RASTER_RX.test(localPath)) return undefined;
  const enc = encodeURIComponent(localPath);
  return EVENT_HERO_WIDTHS.map((w) => `/_next/image?url=${enc}&w=${w}&q=${EVENT_HERO_QUALITY} ${w}w`).join(", ");
}

function recoverEventRawSrc(event, rawSrc) {
  const image = event?.currentTarget;
  if (!image || typeof image.getAttribute !== "function" || typeof image.removeAttribute !== "function") return false;
  const ss = image.getAttribute("srcset");
  if (!ss || ss === rawSrc || !ss.includes("/_next/image")) return false;
  image.removeAttribute("srcset");
  image.removeAttribute("sizes");
  image.src = rawSrc;
  return true;
}

export default function EventPlacePhoto({ src, name = "Place", priority = false, hero = false }) {
  // A stored photo is already one specific image. Do not ask the place lane
  // again or every slide in the rail collapses to the same answer.
  const storedDirect = STORED_RX.test(String(src || ""));
  const placeId = storedDirect ? null : photoPlaceIdFromSrc(src);
  const proxied = !storedDirect && isApiPhotoSrc(src);
  const ctx = useEventHeroPhoto();
  const report = hero && ctx ? ctx.report : null;
  const seed = hero && placeId && ctx?.initial && ctx.initial.src === src ? ctx.initial.photo : null;
  const ref = useRef(null);
  const [answer, setAnswer] = useState(() => (seed ? { key: src, photo: seed } : null));   // { key, photo|null } for the src that was asked
  const [failed, setFailed] = useState(null);   // the img src that errored
  const [seedBroken, setSeedBroken] = useState(false);   // the server read picture failed to load
  const useSeed = !!seed && !seedBroken;

  useEffect(() => {
    if (!placeId) return;
    if (useSeed) {
      // Same object a card would get, so no surface on this page asks again.
      seedPlacePhoto(placeId, seed);
      setAnswer((prev) => (prev?.key === src && prev.photo === seed ? prev : { key: src, photo: seed }));
      return;
    }
    let disposed = false, retry = null;
    // One ask now; if it was a temporary miss, ONE more after the shared delay.
    // photoAnswers enforces the attempt limit and the delay, so this cannot loop.
    const run = (attempt) => {
      const lookup = src.startsWith("/api/photo/stored/") || seedBroken
        ? getPlacePhoto(placeId, { surface: "detail", nospend: true }) : fetchLivePhoto(placeId);
      lookup.then((photo) => {
        if (disposed) return;
        setAnswer({ key: src, photo });
        if (!photo && attempt + 1 < MAX_ATTEMPTS) retry = setTimeout(() => run(attempt + 1), RETRY_DELAY_MS + 50);
      });
    };
    run(0);
    return () => { disposed = true; if (retry) clearTimeout(retry); };
  }, [src, placeId, useSeed, seed, seedBroken]);

  const photo = placeId && answer?.key === src ? answer.photo : null;
  const imgSrc = storedDirect ? src : (!src ? "" : placeId ? (photo ? photo.src : "") : proxied ? "" : src);
  const pending = !storedDirect && !!placeId && answer?.key !== src;
  const visible = !!imgSrc && failed !== imgSrc;

  // A broken server read picture is not final: drop it (free-lane memo only, the
  // spend lane is never reopened by an image error) and ask the free lane once.
  const broken = (failedSrc) => {
    if (useSeed && failedSrc === seed.src) {
      forgetPlacePhoto(placeId);
      setAnswer(null);
      setSeedBroken(true);
      return;
    }
    setFailed(failedSrc);
  };

  // A server-rendered <img> can fail before hydration installs onError.
  useEffect(() => {
    const el = ref.current;
    if (el && imgSrc && el.complete && el.naturalWidth === 0) {
      if (!recoverEventRawSrc({ currentTarget: el }, imgSrc)) broken(imgSrc);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imgSrc]);

  const status = visible ? "ready" : pending ? "pending" : "failed";
  usePhotoLayoutEffect(() => {
    if (report) report({ status, photo: visible ? photo : null });
  }, [report, status, visible, photo]);

  const photoSrcSet = visible ? eventHeroSrcSet(imgSrc) : undefined;

  return visible ? (
    <>
      {priority && photoSrcSet ? (
        <link rel="preload" as="image" imageSrcSet={photoSrcSet} imageSizes={EVENT_HERO_SIZES} fetchPriority="high" />
      ) : priority && useSeed && imgSrc === seed.src ? (
        <link rel="preload" as="image" href={imgSrc} fetchPriority="high" />
      ) : null}
      <PortraitAwareImg
        imgRef={ref}
        src={imgSrc}
        srcSet={photoSrcSet}
        sizes={photoSrcSet ? EVENT_HERO_SIZES : undefined}
        alt={name}
        width="640"
        height="640"
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "low"}
        decoding={priority ? "sync" : "async"}
        onError={(event) => { if (!recoverEventRawSrc(event, imgSrc)) broken(imgSrc); }}
      />
    </>
  ) : (
    <PhotoFallbackTile name={name} pending={pending} />
  );
}
