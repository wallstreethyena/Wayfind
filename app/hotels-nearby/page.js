// /hotels-nearby — Wayfind's own hotel cards around one spot (owner, 2026-12-22:
// a hotel button must open place cards on Wayfind with deep links, never a
// partner site with no hotel chosen). Every "hotels" button built by
// lib/stayNearby.stayNearbyLink opens this page with the point and the night.
// Each card books that exact hotel (lib/hotelBookingLinksData.js). Personal
// query page, so noindex; the partner area search is the last option.
import ReturnToWayfind from "../components/ReturnToWayfind";
import HotelResults from "../components/HotelResults.js";
import StayNearbyStrip from "../components/StayNearbyStrip.js";
import { WF_PLACE_CARD_CSS } from "../components/css.js";
import { styleHtml } from "../../lib/styleHtml.js";
import { cachedBookableHotels } from "../../lib/eventStaysCached.js";
import { validStayOrigin } from "../../lib/stayOrigin.js";
import { normalizedStayDates } from "../../lib/hotelRedirect.js";
import { stayNearbyLink, stayNightLabel, vacationHomesLink } from "../../lib/stayNearby.js";
import { siteTodayStr } from "../../lib/siteTime.js";
import { HOTEL_TOWN_STARTS } from "../../lib/hotelsNearPage.js";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Hotels nearby | Wayfind",
  description: "Hotels near your plans, with photos, Wayfind scores and a booking button for each one.",
  robots: { index: false, follow: false },
};

const one = (v) => String((Array.isArray(v) ? v[0] : v) || "");
const cleanText = (v) => one(v).replace(/[\u0000-\u001f\u007f<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 90);

const CSS = `
.wf-hn{box-sizing:border-box;max-width:1120px;margin:0 auto;padding:18px 14px 64px;color:#E6EDF3;font-family:var(--wf-sans);min-width:0}
.wf-hn-k{margin:14px 0 4px;font-size:11.5px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;color:#F97316}
.wf-hn h1{margin:0;font-size:clamp(24px,6vw,34px);line-height:1.15;font-weight:850;color:#fff;overflow-wrap:anywhere}
.wf-hn-d{margin:8px 0 18px;font-size:15px;line-height:1.5;color:#CBD5E1}
.wf-hn-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,330px),1fr));gap:16px;margin:0;padding:0;list-style:none}
.wf-hn-list>.wf-hn-slot{width:auto;max-width:none;min-width:0}
.wf-hn-card{margin:0;padding:0;list-style:none;height:100%}
.wf-hn-slot a[href^="/api/hotels/go"]{background:#F97316!important;border-color:#F97316!important;color:#0D1117!important}
.wf-hn-slot a[href^="/api/hotels/go"] span{color:#0D1117!important}
.wf-hn-more{margin:22px 0 0}
.wf-hn-empty{margin:0 0 14px;padding:16px;border-radius:16px;border:1px solid rgba(148,163,184,.25);background:rgba(13,19,28,.7);font-size:15px;line-height:1.5}
.wf-hn-towns{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 0;padding:0;list-style:none}
.wf-hn-towns a{display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border-radius:999px;border:1px solid rgba(148,163,184,.35);color:#F8FAFC;text-decoration:none;font-weight:700}
.wf-hn-note{margin:14px 0 0;font-size:12px;line-height:1.45;color:#94A3B8}
`;

export default async function Page({ searchParams }) {
  const sp = (await searchParams) || {};
  const lat = one(sp.lat) ? Number(one(sp.lat)) : NaN;
  const lng = one(sp.lng) ? Number(one(sp.lng)) : NaN;
  const near = cleanText(sp.near);
  const asked = normalizedStayDates(one(sp.checkin), one(sp.checkout));
  const dates = asked && asked.checkin >= siteTodayStr() ? asked : null;
  const okPoint = validStayOrigin(lat, lng);
  const { places, unavailable } = okPoint ? await cachedBookableHotels(lat, lng) : { places: [], unavailable: false };
  const area = okPoint ? stayNearbyLink({ lat, lng, surface: "hotels_nearby_all", ...(dates ? { start: dates.checkin } : {}) }) : null;
  const homes = okPoint ? vacationHomesLink({ lat, lng, surface: "hotels_nearby_homes", dates }) : null;
  // The area search for the visitor's own nights, not just the first one.
  const partner = area ? new URL(area.partnerHref, "https://gowayfind.invalid") : null;
  if (partner && dates) { partner.searchParams.set("checkin", dates.checkin); partner.searchParams.set("checkout", dates.checkout); }
  const title = near ? `Hotels near ${near}` : "Hotels nearby";
  const night = dates ? stayNightLabel(dates) : "";
  return (
    <article className="wf-hn" data-hotels-nearby={places.length}>
      <style dangerouslySetInnerHTML={styleHtml(WF_PLACE_CARD_CSS + CSS)} />
      <ReturnToWayfind />
      <p className="wf-hn-k">Where to stay</p>
      <h1>{title}</h1>
      <p className="wf-hn-d">{places.length
        ? <>{night ? `${night}, 2 adults. ` : ""}Pick one and its button opens that hotel{night ? " with your dates filled in" : ""}.</>
        : null}</p>
      {places.length ? <HotelResults places={places} stayDates={dates} label={title} /> : (
        <>
          <p className="wf-hn-empty">{unavailable ? "Our hotel cards could not load just now. You can still search every hotel around here below." : okPoint ? "We do not have hotel cards for this spot yet. You can search every hotel around here below." : "Pick a Florida town to see hotels around it."}</p>
          {!okPoint ? <ul className="wf-hn-towns">{HOTEL_TOWN_STARTS.map((town) => <li key={town.label}><a href={`/hotels-nearby?lat=${town.lat}&lng=${town.lng}&near=${encodeURIComponent(town.label)}`}>{town.label}</a></li>)}</ul> : null}
        </>
      )}
      {partner ? <div className="wf-hn-more"><StayNearbyStrip hotelsHref={partner.pathname + partner.search} homesHref={homes ? homes.href : null} surface="hotels_nearby_all" homesSurface="hotels_nearby_homes" place={near} lead="Want more choices?" text={homes ? "Search every hotel around here on Booking.com, or a whole home on Vrbo." : "Search every hotel around here on Booking.com."} hotelsLabel="All hotels" /></div> : null}
      {partner ? <p className="wf-hn-note">We may earn a commission when you book. It never changes our rankings.</p> : null}
    </article>
  );
}
