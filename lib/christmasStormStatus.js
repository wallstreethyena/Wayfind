// lib/christmasStormStatus.js — a short Christmas hub notice for the
// December 14, 2026 Tampa Bay tornado watch and the December 13 cancellations
// that were checked on the organizer or news page named here.
//
// The notice uses the Eastern calendar day from lib/siteTime.js. It stays up
// through December 16, 2026 and is gone on December 17. Nothing here calls a
// weather or AI API. Facts that were not on the cited page are not in this file.
import { siteTodayStr } from "./siteTime.js";

export const CHRISTMAS_STORM_STATUS_ENDS_ON = "2026-12-16";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
// Punctuation dashes, including a hyphen used as a dash. A hyphen inside a
// URL is not copy and is not checked here.
const DASH = /[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]|\s-\s|--/;

export function christmasStormStatusVisible(today = siteTodayStr()) {
  return typeof today === "string" && ISO_DAY.test(today) && today <= CHRISTMAS_STORM_STATUS_ENDS_ON;
}

const source = (label, url) => Object.freeze({ label, url });

export const CHRISTMAS_STORM_STATUS = Object.freeze({
  title: "Are Florida Christmas events canceled?",
  intro: "Some Sunday, December 13 events were canceled for weather. Most Christmas events in Florida are still on.",
  watch: "The National Weather Service in Tampa Bay set Tornado Watch 727 to last until 7 p.m. Eastern on Monday, December 14, 2026. It covered Citrus, Hardee, Hernando, Hillsborough, Manatee, Pasco, Pinellas, Polk, and Sumter counties, including Tampa. Sarasota County was not in that watch.",
  watchSource: source("National Weather Service Tampa Bay", "https://www.weather.gov/tbw/"),
  bayNews: "Bay News 9 reported a tornado watch until 6 p.m. Eastern that same day for Citrus, Hernando, Hillsborough, Manatee, Pasco, Pinellas, and Polk counties.",
  bayNewsSource: source("Bay News 9", "https://baynews9.com/fl/tampa/news/2026/12/14/svr-wx---watches-warnings-sandbox"),
  forecast: "The National Weather Service forecast for Tampa, updated at 2:59 p.m. Eastern on Monday, December 14, calls for widespread showers and thunderstorms Monday night and widespread rain showers on Tuesday, December 15.",
  check: "Check the event's own page before you go.",
  items: Object.freeze([
    Object.freeze({
      id: "redingtons-boat-parade",
      name: "The Redingtons Holiday Boat Parade",
      town: "Redington Beach and Redington Shores",
      detail: "Canceled for Sunday, December 13, 2026. The town pages do not name a new date.",
      sources: Object.freeze([
        source("Town of Redington Beach", "https://townofredingtonbeach.com/news-and-notices/the-redingtons-holiday-boat-parade-sunday-december-13th-2026/"),
        source("Town of Redington Shores", "https://townofredingtonshores.com/boat-parade-cancelled/"),
      ]),
    }),
    Object.freeze({
      id: "parrish-hometown-christmas",
      name: "Parrish Hometown Christmas",
      town: "Parrish",
      detail: "Canceled for Sunday, December 13, 2026. The organizer page says there is no rain date.",
      sources: Object.freeze([
        source("Parrish Civic Association", "https://memberaccess.parrishcivicassociation.com/events/Details/parrish-hometown-christmas-event-2026-1937559"),
      ]),
    }),
    Object.freeze({
      id: "best-of-sarasota-block-party",
      name: "Best of Sarasota Block Party",
      town: "Sarasota",
      detail: "Canceled for Sunday, December 13, 2026. Sarasota Magazine says it is not setting another date at this time.",
      sources: Object.freeze([
        source("Sarasota Magazine", "https://www.sarasotamagazine.com/news-and-profiles/2026/12/join-us-for-the-best-of-sarasota-block-party-2026"),
      ]),
    }),
    Object.freeze({
      id: "the-bay-sarasota-concert",
      name: "Sunday concert at The Bay",
      town: "Sarasota",
      detail: "The COVERGIRL Band concert was canceled for December 13, 2026. The Bay says it will be rescheduled next year and names no date.",
      sources: Object.freeze([
        source("The Bay Sarasota", "https://www.thebaysarasota.org/event/cancelled-sunday-concert-covergirl/"),
      ]),
    }),
    Object.freeze({
      id: "victory-church-christmas-town",
      name: "Christmas Town at Victory Church",
      town: "Lakeland",
      detail: "Canceled for Sunday, December 13, 2026. The church says no other night works this year.",
      sources: Object.freeze([
        source("Victory Church", "https://victorylakeland.org/events/all-church/christmas-town-2026"),
      ]),
    }),
    Object.freeze({
      id: "lake-eola-sunday",
      name: "Downtown for the Holidays at Lake Eola Park",
      town: "Orlando",
      detail: "Sunday, December 13 events at the park were canceled. The report names the Christmas tree show, the holiday projection show, visits with Santa and the Grinch, and the Merry Market.",
      sources: Object.freeze([
        source("FOX 35 Orlando", "https://www.fox35orlando.com/news/orlando-cancels-sunday-holiday-events-lake-eola-park-due-severe-weather-threat"),
        source("Gotta Go Orlando", "https://www.gottagoorlando.com/post/central-florida-holiday-events-canceled-weather-december-13"),
      ]),
    }),
  ]),
});

/** Every sentence a reader can see, not the source URLs. */
export function christmasStormStatusCopy(notice = CHRISTMAS_STORM_STATUS) {
  const bits = [notice.title, notice.intro, notice.watch, notice.watchSource.label, notice.bayNews, notice.bayNewsSource.label, notice.forecast, notice.check];
  for (const item of notice.items) {
    bits.push(item.name, item.town, item.detail, ...item.sources.map((s) => s.label));
  }
  return bits;
}

export function christmasStormStatusCopyProblem(notice = CHRISTMAS_STORM_STATUS) {
  for (const bit of christmasStormStatusCopy(notice)) {
    if (typeof bit !== "string" || !bit.trim() || DASH.test(bit)) return bit;
  }
  return null;
}
