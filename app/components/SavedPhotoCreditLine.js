"use client";
// The credit of a saved place photo, at the bottom right of the picture, on any
// card that draws the file itself (owner rule 2026-12-10: "credit shows bottom
// right on every photo"). The card passes the src: a saved file names its own
// place. It asks when the picture nears the screen, and calls `onMissing` when
// the photo is on file with no credit, so the card shows its no-photo design.
// Tested by scripts/test-saved-photo-credits.mjs.
import { useEffect, useRef, useState } from "react";
import PhotoCreditLink from "./PhotoCreditLink.js";
import { shortPhotoCredit } from "../../lib/shortPhotoCredit.js";
import { creditPlaceFor } from "../../lib/savedPhotoKey.js";
import { peekSavedCredits, savedCreditFor } from "../../lib/savedPhotoCreditBook.js";
import { loadSavedCredits } from "../../lib/savedPhotoCreditLoader.js";

const creditLine = { color: "rgba(255,255,255,.6)", textShadow: "0 1px 2px rgba(0,0,0,.65)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontFamily: "Roboto, sans-serif", fontSize: 9.5, lineHeight: "12px", fontWeight: 500 };
const creditCorner = { position: "absolute", bottom: 4, left: 4, right: 4, zIndex: 8, display: "flex", justifyContent: "flex-end", pointerEvents: "none" };
const words = { ...creditLine, display: "inline-block", maxWidth: "100%", fontStyle: "normal", letterSpacing: "normal", textDecoration: "none" };

/** One place's saved credits once read, else null. */
export function useSavedCredits(placeId) {
  const [read, setRead] = useState(null);
  useEffect(() => {
    if (!placeId) return undefined;
    let live = true;
    loadSavedCredits(placeId).then((credits) => { if (live && credits) setRead({ placeId, credits }); });
    return () => { live = false; };
  }, [placeId]);
  return read && read.placeId === placeId ? read.credits : placeId ? peekSavedCredits(placeId) : null;
}

export default function SavedPhotoCreditLine({ src, placeId: cardPlaceId, linked = true, onMissing }) {
  const placeId = creditPlaceFor(src, cardPlaceId);
  const at = useRef(null);
  const [near, setNear] = useState(() => !!(placeId && peekSavedCredits(placeId)));
  const credits = useSavedCredits(near ? placeId : "");
  const credit = savedCreditFor(credits, src);
  const missing = credit === null;
  const miss = useRef(onMissing);
  miss.current = onMissing;
  useEffect(() => {
    if (!placeId || near) return undefined;
    if (typeof IntersectionObserver === "undefined") { setNear(true); return undefined; }
    const seen = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) setNear(true); }, { rootMargin: "200px" });
    seen.observe(at.current);
    return () => seen.disconnect();
  }, [placeId, near]);
  useEffect(() => { if (missing && miss.current) miss.current(); }, [missing, src]);
  if (!placeId) return null;
  const href = linked && credit && /^https?:\/\//.test(credit.uri) ? credit.uri : "";
  const label = credit ? shortPhotoCredit(credit.name, { license: credit.license, linked: !!href }) : "";
  return <div ref={at} data-saved-photo-credit={credit ? "shown" : ""} style={creditCorner}>
    {!label ? null : href
      ? <PhotoCreditLink href={href} onClick={(e) => e.stopPropagation()} style={{ ...words, pointerEvents: "auto" }}>{label}</PhotoCreditLink>
      : <span style={words}>{label}</span>}
  </div>;
}
