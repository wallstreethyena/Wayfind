"use client";

import RailCard, { RailDots, RailNav } from "./RailCard.js";
import RailHeading from "./RailHeading.js";
import { GREENVILLE_CATEGORIES, GREENVILLE_PLACES, greenvilleHolidayPicks, greenvilleGoogleMaps, greenvilleDirections } from "../../lib/greenvilleMarket.js";
import { greenvillePhotos } from "../../lib/greenvillePhotos.js";
import { eventPlaceholder } from "../../lib/eventPlaceholder.js";
import { optimizeLocalPhotoSrc } from "../../lib/startImageUrl.js";
import { GREENVILLE_POSTER_RAILS_ON, greenvilleHook, greenvilleMapLink, greenvillePosterRails } from "../../lib/greenvillePosterRails.js";
import { useSiteToday } from "../../lib/siteDayClock.js";
import { publicPhotoLicense } from "../../lib/publicPhotoLicense.js";

const POSTER_CATEGORIES = {
  today: ["attractions", "family"],
  breakfast: ["breakfast"],
  eat: ["food"],
  family: ["family"],
  tonight: ["nightlife", "events"],
  datenight: ["food", "nightlife"],
  events: ["events"],
};

function pickCard(pick, { holiday, anchor, index }) {
  // A North Carolina road trip carries its own photos and state; local picks
  // read the Greenville photo set and stay in SC.
  const slides = pick.photos || greenvillePhotos(pick.id);
  const cover = slides[0] || null;
  const credit = cover ? [cover.credit, publicPhotoLicense(cover.license)].filter(Boolean).join(", ") : undefined;
  const state = pick.state || "SC";
  const maps = state === "SC" ? greenvilleGoogleMaps(pick) : null;
  const chips = [];
  if (maps) chips.push({ key: "maps", label: "Google Maps", href: maps });
  if (pick.address) chips.push({ key: "directions", label: "Directions", href: greenvilleDirections(pick.address, state) });
  return (
    <div key={pick.id} id={anchor} className="wf-place-card-slot">
      <RailCard key={pick.id} title={pick.name}
        eyebrow={pick.eyebrow || (holiday ? "Christmas" : "Greenville area")}
        photo={cover ? optimizeLocalPhotoSrc(cover.src, { width: 1200, quality: 75 }) : undefined}
        photoFallback={cover ? cover.src : undefined}
        photoAttr={slides.length === 1 ? credit : undefined}
        photoAttrHref={slides.length === 1 ? cover.href : undefined}
        photoSlides={slides.length > 1 ? slides : undefined}
        eagerMedia={index < 2}
        photoFallbackCategory={holiday ? "christmas" : (pick.categories && pick.categories[0])}
        placeholder={cover ? null : eventPlaceholder("community", { name: pick.name, title: pick.name })}
        when={holiday ? pick.schedule : null}
        facts={holiday ? [pick.address, pick.price].filter(Boolean) : [pick.address].filter(Boolean)}
        take={pick.description}
        href={pick.href} external
        chips={chips}
        cta={{ label: pick.action, href: pick.href, external: true }}
        actionItem={{
          id: "greenville:" + pick.id, type: holiday ? "event" : "place",
          title: pick.name, url: pick.href, provider: "organizer",
        }}
      />
    </div>
  );
}

// The shared rail from the Greenville page layout. Photos stay on the card id,
// so the same file is reused when a place appears in more than one rail.
export function GreenvilleRails({ sections }) {
  return sections.map((section) => {
    const railId = "greenville-" + section.id;
    const count = section.picks.length;
    return (
      <section key={section.id} id={section.id} aria-label={section.title} style={{ marginTop: 22 }}>
        <RailHeading title={section.title} description={section.summary || null} id={"title-" + section.id}>
          {count > 1 ? <RailNav railId={railId} count={count} unit={count === 1 ? "place" : "places"} /> : null}
        </RailHeading>
        <div className="wf-rail wf-rail-exploding" data-rail={railId} role="region" aria-label={section.title} tabIndex={0}>
          {section.picks.map((pick, index) => pickCard(pick, { holiday: !!section.holiday, anchor: section.id + "-" + pick.id, index }))}
        </div>
        {count > 1 ? <RailDots railId={railId} count={count} /> : null}
      </section>
    );
  });
}

function sameRailCard(pick) {
  const hook = greenvilleHook(pick);
  const facts = [pick.address, pick.schedule, pick.price, hook ? null : pick.note].filter(Boolean);
  return (
    <RailCard key={pick.id} title={pick.name}
      eyebrow={pick.town}
      photo={pick.photo || undefined}
      facts={facts}
      take={hook || null}
      href={pick.href} external
      chips={[{ key: "map", label: "Map", href: greenvilleMapLink(pick) }]}
      cta={{ label: "Official details", href: pick.href, external: true }}
      actionItem={{
        id: "greenville:" + pick.id, type: pick.end ? "event" : "place",
        title: pick.name, url: pick.href, provider: "organizer", omitPhoto: !pick.photo,
      }}
    />
  );
}

export default function GreenvilleHomePicks({ poster = null, category = null, sub = "all" }) {
  const today = useSiteToday();
  // Same rail names as the other cities. Off until vault photos exist, so a
  // card never falls back to a monogram or a glyph.
  const sameRails = GREENVILLE_POSTER_RAILS_ON && poster ? greenvillePosterRails(poster, today) : null;
  if (sameRails && sameRails.length) {
    const rails = sameRails.filter((rail) => rail.visible.length);
    return <div data-greenville-home-picks={poster} data-greenville-poster-rails={poster}>
      {!rails.length ? <p>No verified picks for this filter near Greenville yet.</p> : rails.map((rail) => {
        const blurb = rail.deck || rail.line;
        return (
        <section key={rail.id} aria-label={rail.title} style={{ marginTop: 22 }}>
          <RailHeading title={rail.title} description={blurb}>
            {rail.visible.length > 1 ? <RailNav railId={"greenville-" + rail.id} count={rail.visible.length} unit={rail.visible.length === 1 ? "place" : "places"} /> : null}
          </RailHeading>
          <div className="wf-rail wf-rail-exploding" data-rail={"greenville-" + rail.id} role="region" aria-label={rail.title} tabIndex={0}>
            {rail.visible.map((pick) => sameRailCard(pick))}
          </div>
          {rail.visible.length > 1 ? <RailDots railId={"greenville-" + rail.id} count={rail.visible.length} /> : null}
        </section>
        );
      })}
    </div>;
  }
  const holiday = poster === "christmas";
  const categoryKey = category === "food" && /^(breakfast|brunch|cafe|cafes|coffee)$/.test(sub) ? "breakfast" : category;
  const keys = POSTER_CATEGORIES[poster] || (categoryKey ? [categoryKey] : []);
  const supportedFilter = !category || sub === "all" || categoryKey === "breakfast";
  const seasonal = holiday ? greenvilleHolidayPicks(today) : [];
  // The market is explicitly closed Dec. 14. Put the city-confirmed skating
  // session first that day without hiding upcoming dates or claiming live stock.
  if (today === "2026-12-14") seasonal.sort((a, b) => Number(b.id === "ice-on-main") - Number(a.id === "ice-on-main"));
  const rows = holiday ? seasonal : supportedFilter
    ? GREENVILLE_PLACES.filter((pick) => pick.address && keys.some((key) => pick.categories.includes(key)))
    : [];
  const title = holiday ? "Christmas near Greenville" : category
    ? (GREENVILLE_CATEGORIES.find(([key]) => key === categoryKey)?.[1] || "Local picks") + " near Greenville"
    : "Greenville, SC picks";
  const sectionId = poster || category || "places";

  return <div data-greenville-home-picks={poster || category}>
    {!rows.length ? <p>No verified picks for this filter near Greenville yet.</p> : (
      <GreenvilleRails sections={[{
        id: sectionId,
        title,
        summary: "Local picks within 30 miles of downtown Greenville.",
        holiday,
        picks: rows,
      }]} />
    )}
  </div>;
}
