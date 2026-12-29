"use client";
// The Grand Openings poster's drop (owner 2026-12-10). Two shelves in the
// standard rail card: "Just opened" and "Coming soon". Loaded only when the
// poster is opened, so none of this (or its data) rides the home bundle.
//
// Every card opens its own story page on Wayfind (/grand-openings/<slug>):
// what it is, the opening day and ceremony, the background, and the sources.
// A hosted file is shown at card width. Otherwise the card uses the place id
// on the entry, or a safe name and town match (/api/openings/places), and the
// existing photo route serves a vault photo when one exists. It does not buy
// a Google photo. No match, or no photo yet, keeps the chalkboard tile.
// A place that is not open yet carries the yellow COMING SOON banner across
// its picture and an "Opens <date>" badge in the corner where a score sits.
import { useEffect, useMemo, useState } from "react";
import { captureOrQueue } from "../../lib/browserAnalytics";
import RailCard, { RailDots, RailNav } from "./RailCard";
import RailHeading from "./RailHeading";
import { useSiteToday } from "../../lib/siteDayClock.js";
import { siteTodayStr } from "../../lib/siteTime.js";
import { openingPhotoSrc } from "../../lib/openingPlaceMatch.js";
import {
  GRAND_OPENINGS_PATH, grandOpeningShelves, openingCategory, openingFacts, openingPath, openingShelfPhoto, openingTake, openingTile, openingWhen,
} from "../../lib/grandOpenings.js";

const COLORS = { text: "#F1F5F9", muted: "#8b93a1" };
// The yellow COMING SOON banner across the bottom of the photo box.
const RIBBON_STYLE = {
  position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 3, padding: "5px 6px", textAlign: "center",
  background: "#FACC15", color: "#111", fontSize: 10.5, fontWeight: 900, letterSpacing: ".09em", textTransform: "uppercase",
  lineHeight: 1.15, pointerEvents: "none", boxShadow: "0 -2px 10px rgba(0,0,0,.35)",
};
// A brand press photo is not a picture of this project. Say so on the photo.
const BRAND_STYLE = {
  position: "absolute", left: 8, top: 8, zIndex: 4, maxWidth: "68%", padding: "4px 7px",
  background: "rgba(4,8,15,.88)", color: "#fff", fontSize: 10, fontWeight: 800, letterSpacing: ".03em",
  textTransform: "uppercase", lineHeight: 1.2, pointerEvents: "none", borderRadius: 6,
};

function OpeningShelf({ id, title, deck, entries, state, today, city, onTrack, placeBySlug }) {
  if (!entries.length) return null;
  const railId = "openings-" + id;
  return (
    <section aria-label={title} style={{ marginTop: 22 }} data-openings-shelf={id}>
      <RailHeading title={title} description={deck}>
        <RailNav railId={railId} count={entries.length} total={entries.length} loaded={entries.length} unit={entries.length === 1 ? "place" : "places"} />
      </RailHeading>
      <div className="wf-rail wf-rail-exploding" data-rail={railId} tabIndex={0} role="region" aria-label={title}>
        {entries.map((entry, index) => {
          const href = openingPath(entry.slug);
          const soon = state === "soon";
          const brand = !!(entry.photo && entry.photo.brand);
          const matched = placeBySlug && typeof placeBySlug[entry.slug] === "string" ? placeBySlug[entry.slug] : "";
          const placeId = matched || entry.placeId || "";
          // A hosted file stays on the shelf rendition. With no hosted file,
          // ask only for a photo we already store, and queue a miss. Do not
          // buy a Google photo. No photo keeps the chalkboard tile.
          const hosted = entry.photo && typeof entry.photo.src === "string" && entry.photo.src.startsWith("/")
            ? openingShelfPhoto(entry)
            : null;
          const photo = hosted || openingPhotoSrc(placeId) || null;
          // With no photo the placeholder tile already says "Coming soon", so no ribbon is drawn over it.
          const ribbon = soon && !!photo;
          return (
            <RailCard
              key={entry.slug}
              className="wf-exploding-primary"
              photo={photo}
              photoAttr={entry.photo ? entry.photo.credit : null}
              photoAttrHref={entry.photo ? entry.photo.creditHref : null}
              placeholder={openingTile(entry, state)}
              photoRibbon={(ribbon || brand) ? <>
                {brand ? <span data-brand-photo="" data-nosnippet="" style={BRAND_STYLE}>Brand photo, not this place</span> : null}
                {ribbon ? <span data-photo-ribbon="" aria-hidden="true" data-nosnippet="" style={RIBBON_STYLE}>Coming soon</span> : null}
              </> : null}
              title={entry.name}
              eyebrow={openingCategory(entry).label}
              when={openingWhen(entry, today)}
              facts={openingFacts(entry, today)}
              take={openingTake(entry)}
              cta={{ label: soon ? "See the opening plan" : "Read the opening story", href }}
              href={href}
              ariaLabel={"Read about " + entry.name + (soon ? ", coming soon to " : ", now open in ") + entry.city}
              actionItem={{ id: "opening:" + entry.slug, placeId: placeId || "", type: "guide", title: entry.name, url: href, omitPhoto: !photoSrc }}
              eagerMedia={index < 2}
              onOpen={() => {
                if (onTrack) onTrack("grand_opening_open", { slug: entry.slug, state, position: index + 1, city: city || "" });
                if (typeof window !== "undefined") window.location.assign(href);
              }}
            />
          );
        })}
      </div>
      {entries.length > 1 ? <RailDots railId={railId} count={entries.length} /> : null}
    </section>
  );
}

export default function GrandOpeningRails({ center = null, city = "" }) {
  const onTrack = (name, props) => { try { captureOrQueue(window, name, props || {}); } catch (e) {} };
  const [placeBySlug, setPlaceBySlug] = useState(null);
  useEffect(() => {
    let live = true;
    fetch("/api/openings/places", { headers: { accept: "application/json" } })
      .then((r) => (r && r.ok ? r.json() : null))
      .then((body) => {
        if (live && body && body.places && typeof body.places === "object") setPlaceBySlug(body.places);
      })
      .catch(() => {});
    return () => { live = false; };
  }, []);
  const siteDay = useSiteToday();
  const today = siteDay || siteTodayStr();
  const lat = center && Number.isFinite(Number(center.lat)) ? Number(center.lat) : null;
  const lng = center && Number.isFinite(Number(center.lng)) ? Number(center.lng) : null;
  const shelves = useMemo(
    () => grandOpeningShelves(today, { center: lat != null && lng != null ? { lat, lng } : null }),
    [today, lat, lng],
  );
  const near = city ? " Closest to " + city + " first." : "";
  if (!shelves.open.length && !shelves.soon.length) {
    return <p style={{ margin: "14px 0", fontSize: 14, color: COLORS.muted }} data-openings-empty="">No verified openings to show right now. We only list a place once its opening is confirmed by a source.</p>;
  }
  return (
    <div data-grand-openings="" style={{ color: COLORS.text }}>
      <OpeningShelf id="open" title="Just opened" deck={"New doors you can walk through today." + near}
        entries={shelves.open} state="open" today={today} city={city} onTrack={onTrack} placeBySlug={placeBySlug} />
      <OpeningShelf id="soon" title="Coming soon" deck={"Announced and on the way. Tap a card for the opening date and the story." + near}
        entries={shelves.soon} state="soon" today={today} city={city} onTrack={onTrack} placeBySlug={placeBySlug} />
      <p style={{ margin: "16px 0 4px", fontSize: 13.5 }}>
        <a href={GRAND_OPENINGS_PATH} style={{ color: "#FDBA74", fontWeight: 800, textDecoration: "none" }}>See every new opening in Florida →</a>
      </p>
    </div>
  );
}
