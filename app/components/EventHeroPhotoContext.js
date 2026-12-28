"use client";
// The event hero's photo outcome, shared between the picture (EventPlacePhoto,
// inside the photo rail) and its credit line (EventHeroCredit, on the photo's bottom edge).
// The credit is decided here, in the browser, from the photo that actually
// rendered, never on the server: a server-rendered caption used to stay on the
// page under a broken-image box ("Photo: Google Maps" with no photo above it).
//
//   pending  -> no caption (a Google photo has not been resolved yet)
//   failed   -> no caption (a miss, a refusal or a broken image: the tile shows)
//   ready    -> one short line at the bottom of the picture; for a Google answer it names the
//              author(s) and links "Google Maps", the same credit the card viewer shows
//
// An owned / licensed src (not /api/photo) starts as `ready`: its <img> is in the
// server HTML, so its credit stays in the server HTML too. EventPlacePhoto flips it
// to `failed` if that image turns out to be broken.
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import PhotoCreditLink from "./PhotoCreditLink.js";
import { shortPhotoCredit } from "../../lib/shortPhotoCredit.js";
import { isApiPhotoSrc } from "../../lib/cardPhotoRequest.js";

const Ctx = createContext(null);
export const useEventHeroPhoto = () => useContext(Ctx);

export function EventHeroPhotoProvider({ src, children }) {
  const [state, setState] = useState(() => ({ status: isApiPhotoSrc(src) ? "pending" : "ready", photo: null }));
  const report = useCallback((next) => setState((prev) => (prev.status === next.status && prev.photo === next.photo ? prev : next)), []);
  const value = useMemo(() => ({ state, report }), [state, report]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

const safe = (href) => (typeof href === "string" && /^https:\/\//.test(href) ? href : undefined);

/** Author (linked when the answer has a profile link) then "Google Maps" / the licence. */
function AnswerCredit({ photo, linkStyle }) {
  const c = photo?.credit || {};
  const authors = (c.authors?.length ? c.authors : [{ name: c.name, uri: c.uri }]).filter((a) => a && a.name);
  const google = photo?.source === "google";
  if (!google && authors.length < 2) {
    const href = safe(authors[0]?.uri), text = shortPhotoCredit(authors[0]?.name, { license: c.license, linked: !!href });
    return href ? <PhotoCreditLink style={linkStyle} href={href}>{text}</PhotoCreditLink> : <>{text}</>;
  }
  const parts = authors.map((a, i) => (
    <span key={i}>{i ? ", " : ""}{safe(a.uri) ? <PhotoCreditLink style={linkStyle} href={safe(a.uri)}>{a.name}</PhotoCreditLink> : a.name}</span>
  ));
  const tail = google
    ? <PhotoCreditLink style={linkStyle} href={safe(c.mapsUri)} translate="no">Google Maps</PhotoCreditLink>
    : shortPhotoCredit("", { license: c.license }) || null;
  return <>{parts}{parts.length && tail ? " · " : ""}{tail}</>;
}

/**
 * The one short credit line at the bottom of the event photo (owner, 2026-12-22,
 * global). Renders nothing until a photo is visible.
 * `isVenue`: the picture shows the venue, not the event, so the line starts "Venue photo".
 * `registryCredit`: the consent-gated owned-photo credit; it covers every photo in the rail.
 * `attr` / `attrHref`: the stored credit text for a non-Google photo.
 */
export function EventHeroCredit({ isVenue = false, registryCredit = null, registryCreditHref = null, attr = null, attrHref = null, style, linkStyle }) {
  const ctx = useEventHeroPhoto();
  // No provider means nothing reports a photo outcome, so there is no photo to credit.
  const { status, photo } = ctx ? ctx.state : { status: "pending", photo: null };
  if (status !== "ready") return null;
  if (registryCredit) {
    return <p style={style} data-event-hero-credit data-credit-every-photo="">Photos: {registryCreditHref ? <PhotoCreditLink style={linkStyle} href={registryCreditHref} rel="nofollow noopener">{registryCredit}</PhotoCreditLink> : registryCredit}</p>;
  }
  // A licensed photo of the event itself (lib/licensedEventCovers.js, kind
  // "event") still owes its credit: CC BY / BY-SA require it, and the credit
  // text is also where a past edition is named ("2014 Homecoming show"), so
  // the page never implies it documents this year's event (owner, 2026-11-06).
  const stored = attr ? shortPhotoCredit(attr, { linked: !!attrHref }) : "";
  const storedNode = stored ? (attrHref ? <PhotoCreditLink style={linkStyle} href={attrHref}>{stored}</PhotoCreditLink> : stored) : null;
  if (!isVenue) return storedNode ? <p style={style} data-event-hero-credit>Photo: {storedNode}</p> : null;
  const body = photo?.credit ? <AnswerCredit photo={photo} linkStyle={linkStyle} /> : storedNode;
  return <p style={style} data-event-hero-credit>Venue photo{body ? <>: {body}</> : null}</p>;
}
