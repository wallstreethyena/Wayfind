"use client";

import RailCard, { RailDots, RailNav } from "./RailCard.js";
import RailHeading from "./RailHeading.js";
import { GREENVILLE_CATEGORIES, GREENVILLE_PLACES, greenvilleHolidayPicks } from "../../lib/greenvilleMarket.js";
import { greenvillePhotos } from "../../lib/greenvillePhotos.js";
import { optimizeLocalPhotoSrc } from "../../lib/startImageUrl.js";
import { useSiteToday } from "../../lib/siteDayClock.js";

const POSTER_CATEGORIES = {
  today: ["attractions", "family"],
  breakfast: ["breakfast"],
  eat: ["food"],
  family: ["family"],
  tonight: ["nightlife", "events"],
  datenight: ["food", "nightlife"],
  events: ["events"],
};

export default function GreenvilleHomePicks({ poster = null, category = null, sub = "all" }) {
  const today = useSiteToday();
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
  const railId = "greenville-home-" + (poster || category || "places");

  return <section aria-label={title} data-greenville-home-picks={poster || category}>
    <RailHeading title={title} description={rows.length ? "Local picks within 30 miles of downtown Greenville." : null}>
      {rows.length > 1 ? <RailNav railId={railId} count={rows.length} unit="places" /> : null}
    </RailHeading>
    {!rows.length ? <p>No verified picks for this filter near Greenville yet.</p> : <>
      <div className="wf-rail" data-rail={railId} role="region" aria-label={title} tabIndex={0}>
        {rows.map((pick, index) => {
          const slides = greenvillePhotos(pick.id);
          const cover = slides[0] || null;
          const credit = cover ? [cover.credit, cover.license].filter(Boolean).join(", ") : undefined;
          return (
            <RailCard key={pick.id} title={pick.name}
              eyebrow={holiday ? "Christmas" : "Greenville area"}
              photo={cover ? optimizeLocalPhotoSrc(cover.src, { width: 384, quality: 60 }) : undefined}
              photoFallback={cover ? cover.src : undefined}
              photoAttr={slides.length === 1 ? credit : undefined}
              photoAttrHref={slides.length === 1 ? cover.href : undefined}
              photoSlides={slides.length > 1 ? slides : undefined}
              eagerMedia={index < 2}
              photoFallbackCategory={holiday ? "christmas" : pick.categories[0]}
              when={holiday ? pick.schedule : null}
              facts={holiday ? [pick.address, pick.price] : [pick.address]}
              take={pick.description}
              href={pick.href} external
              cta={{ label: pick.action, href: pick.href, external: true }}
              actionItem={{
                id: "greenville:" + pick.id, type: holiday ? "event" : "place",
                title: pick.name, url: pick.href, provider: "organizer",
              }}
            />
          );
        })}
      </div>
      {rows.length > 1 ? <RailDots railId={railId} count={rows.length} /> : null}
    </>}
  </section>;
}
