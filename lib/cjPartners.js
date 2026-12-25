// Server-only CJ integrations. The owner website PID and all three deep-link
// creatives were read from CJ's signed-in generator on 2026-10-15. No tracking
// URL was followed to obtain this evidence. Keep each advertiser host separate.
import { CJ_PID } from "./deals.js";
import { siteTodayStr } from "./siteTime.js";
import { vrboMarketLabel } from "./vrboMarkets.js";

export const CJ_PARTNERS = Object.freeze({
  ticketsmarter: Object.freeze({ advertiserId: "5346842", linkId: "15735296", host: "ticketsmarter.com", trackingHost: "www.kqzyfj.com" }),
  epicpass: Object.freeze({ advertiserId: "7418759", linkId: "17171490", host: "epicpass.com", trackingHost: "www.jdoqocy.com" }),
  vrbo: Object.freeze({ advertiserId: "2691607", linkId: "10697641", host: "vrbo.com", trackingHost: "www.dpbolvw.net" }),
});

export function cjPartnerDeepLink(key, destination, subId = "place_pick") {
  const p = Object.hasOwn(CJ_PARTNERS, key) ? CJ_PARTNERS[key] : null;
  if (!p || !destination) return null;
  let u;
  try { u = new URL(destination); } catch { return null; }
  if (u.protocol !== "https:" || u.username || u.password || u.port ||
      ![p.host, "www." + p.host].includes(u.hostname.toLowerCase())) return null;
  const out = new URL(`https://${p.trackingHost}/click-${CJ_PID}-${p.linkId}`);
  out.searchParams.set("url", u.toString());
  out.searchParams.set("sid", String(subId || "place_pick").replace(/[^\w.:-]/g, "").slice(0, 40) || "place_pick");
  return out.toString();
}

// Verified merchant destinations, never accepted from a visitor's request.
// Venue/market browse pages are labelled as browsing, not a particular event,
// available room, price or date. Epic Pass has no Florida placement.
export const CJ_PARTNER_OFFERS = Object.freeze({
  // 2026-11-05: verified Enchant St. Petersburg listings at this venue. This is a
  // resale marketplace browse choice, not an exact-date or official ticket.
  "enchant-stpete-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/venues/tropicana-field", verifiedOn: "2026-11-05" }),
  // Audit 2026-11-09: every Enchant St. Petersburg night listed on the Tropicana
  // Field venue page that day. Each destination is that night's /e/ ticket
  // listing (the page with the ticket rows and the quantity control). The
  // Christmas button never uses the venue browse row above.
  "enchant-stpete-nov20-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-11-20-2026-tropicana-field/3528820", verifiedOn: "2026-11-09", expiresOn: "2026-11-20" }),
  "enchant-stpete-nov21-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-11-21-2026-tropicana-field/3519500", verifiedOn: "2026-11-09", expiresOn: "2026-11-21" }),
  "enchant-stpete-nov22-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-11-22-2026-tropicana-field/3523801", verifiedOn: "2026-11-09", expiresOn: "2026-11-22" }),
  "enchant-stpete-nov25-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-11-25-2026-tropicana-field/3517716", verifiedOn: "2026-11-09", expiresOn: "2026-11-25" }),
  "enchant-stpete-nov27-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-11-27-2026-tropicana-field/3513010", verifiedOn: "2026-11-09", expiresOn: "2026-11-27" }),
  "enchant-stpete-nov28-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-11-28-2026-tropicana-field/3523868", verifiedOn: "2026-11-09", expiresOn: "2026-11-28" }),
  "enchant-stpete-nov29-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-11-29-2026-tropicana-field/3528818", verifiedOn: "2026-11-09", expiresOn: "2026-11-29" }),
  "enchant-stpete-dec1-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-12-1-2026-tropicana-field/3517782", verifiedOn: "2026-11-09", expiresOn: "2026-12-01" }),
  "enchant-stpete-dec2-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-12-2-2026-tropicana-field/3528821", verifiedOn: "2026-11-09", expiresOn: "2026-12-02" }),
  "enchant-stpete-dec3-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-12-3-2026-tropicana-field/3513891", verifiedOn: "2026-11-09", expiresOn: "2026-12-03" }),
  "enchant-stpete-dec4-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-12-4-2026-tropicana-field/3514970", verifiedOn: "2026-11-09", expiresOn: "2026-12-04" }),
  "enchant-stpete-dec5-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-12-5-2026-tropicana-field/3512279", verifiedOn: "2026-11-09", expiresOn: "2026-12-05" }),
  "enchant-stpete-dec6-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-tickets-st-petersburg-12-6-2026-tropicana-field/3529098", verifiedOn: "2026-11-09", expiresOn: "2026-12-06" }),
  "enchant-stpete-dec10-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-12-10-2026-tropicana-field/3528822", verifiedOn: "2026-11-09", expiresOn: "2026-12-10" }),
  "enchant-stpete-dec11-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-12-11-2026-tropicana-field/3511361", verifiedOn: "2026-11-09", expiresOn: "2026-12-11" }),
  "enchant-stpete-dec13-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-12-13-2026-tropicana-field/3517100", verifiedOn: "2026-11-09", expiresOn: "2026-12-13" }),
  "enchant-stpete-dec15-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-12-15-2026-tropicana-field/3523017", verifiedOn: "2026-11-09", expiresOn: "2026-12-15" }),
  "enchant-stpete-dec16-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-12-16-2026-tropicana-field/3512021", verifiedOn: "2026-11-09", expiresOn: "2026-12-16" }),
  "enchant-stpete-dec17-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-12-17-2026-tropicana-field/3528823", verifiedOn: "2026-11-09", expiresOn: "2026-12-17" }),
  "enchant-stpete-dec20-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-12-20-2026-tropicana-field/3516043", verifiedOn: "2026-11-09", expiresOn: "2026-12-20" }),
  "enchant-stpete-dec21-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-12-21-2026-tropicana-field/3528825", verifiedOn: "2026-11-09", expiresOn: "2026-12-21" }),
  "enchant-stpete-dec22-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-12-22-2026-tropicana-field/3513895", verifiedOn: "2026-11-09", expiresOn: "2026-12-22" }),
  "enchant-stpete-dec23-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-12-23-2026-tropicana-field/3516332", verifiedOn: "2026-11-09", expiresOn: "2026-12-23" }),
  "enchant-stpete-dec24-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-12-24-2026-tropicana-field/3528827", verifiedOn: "2026-11-09", expiresOn: "2026-12-24" }),
  "enchant-stpete-dec25-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-12-25-2026-tropicana-field/3522653", verifiedOn: "2026-11-09", expiresOn: "2026-12-25" }),
  "enchant-stpete-dec26-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-12-26-2026-tropicana-field/3528829", verifiedOn: "2026-11-09", expiresOn: "2026-12-26" }),
  "enchant-stpete-dec27-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/enchant-christmas-saint-petersburg-tickets-st-petersburg-12-27-2026-tropicana-field/3513769", verifiedOn: "2026-11-09", expiresOn: "2026-12-27" }),
  "orlando-theater-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/venues/dr-phillips-center-walt-disney-theater", verifiedOn: "2026-10-15" }),
  // Exact performances reviewed against organizer schedules and selectable
  // merchant inventory on 2026-11-06. Their cards describe longer runs; the
  // secondary choice labels and cutoffs in secondaryEventTickets bind ONE date.
  "christmas-carol-orlando-nov29-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/a-christmas-carol-tickets-orlando-11-29-2026-margeson-theatre-at-orlando-shakespeare-center/3434093", verifiedOn: "2026-11-06", expiresOn: "2026-11-29" }),
  "miami-nutcracker-dec11-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/miami-city-ballet-the-nutcracker-tickets-miami-12-11-2026-ziff-opera-house-at-the-adrienne-arsht-center/3388768", verifiedOn: "2026-11-06", expiresOn: "2026-12-11" }),
  "orange-park-nutcracker-dec12-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/the-florida-ballet-the-nutcracker-tickets-orange-park-12-12-2026-thrasher-horne-center/3494618", verifiedOn: "2026-11-06", expiresOn: "2026-12-12" }),
  "parker-nutcracker-dec18-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/arts-ballet-theatre-of-florida-the-nutcracker-tickets-fort-lauderdale-12-18-2026-lillian-s-wells-hall-at-the-parker/3478410", verifiedOn: "2026-11-06", expiresOn: "2026-12-18" }),
  "parker-celtic-christmas-dec23-ticketsmarter": Object.freeze({ provider: "ticketsmarter", destination: "https://www.ticketsmarter.com/e/celtic-angels-christmas-tickets-fort-lauderdale-12-23-2026-lillian-s-wells-hall-at-the-parker/3478675", verifiedOn: "2026-11-06", expiresOn: "2026-12-23" }),
  "epic-pass-compare": Object.freeze({ provider: "epicpass", destination: "https://www.epicpass.com/pass-results/passes.aspx", verifiedOn: "2026-10-15" }),
  "vrbo-orlando": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/central-disney-orlando/orlando", verifiedOn: "2026-10-15" }),
  "vrbo-tampa": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/central-west/tampa", verifiedOn: "2026-10-15" }),
  "vrbo-sarasota": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/south-west/sarasota", verifiedOn: "2026-10-15" }),
  "vrbo-siesta-key": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/south-west/siesta-key", verifiedOn: "2026-10-15" }),
  "vrbo-miami": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/south-east/miami", verifiedOn: "2026-10-15" }),
  // 2026-12-16 (owner, on a call: "Yeah, all of it. Yeah, 100%." to Vrbo in
  // more cities). Each page was read that day without the tracking redirect:
  // its heading names the city, its breadcrumb is that Florida county, and it
  // shows a listings count. These are area browse pages, never a particular
  // home, price or date.
  "vrbo-st-petersburg": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/central-west/st-petersburg", verifiedOn: "2026-12-16" }),
  "vrbo-clearwater-beach": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/central-west/clearwater-beach", verifiedOn: "2026-12-16" }),
  "vrbo-fort-lauderdale": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/south-east/fort-lauderdale", verifiedOn: "2026-12-16" }),
  "vrbo-hollywood": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/south-east/hollywood", verifiedOn: "2026-12-16" }),
  "vrbo-miami-beach": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/south-east/miami-beach", verifiedOn: "2026-12-16" }),
  "vrbo-boca-raton": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/south-east/boca-raton", verifiedOn: "2026-12-16" }),
  "vrbo-west-palm-beach": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/south-east/west-palm-beach", verifiedOn: "2026-12-16" }),
  "vrbo-naples": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/south-west/naples-area", verifiedOn: "2026-12-16" }),
  "vrbo-fort-myers": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/south-west/fort-myers", verifiedOn: "2026-12-16" }),
  "vrbo-destin": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/north-west/destin", verifiedOn: "2026-12-16" }),
  "vrbo-kissimmee": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/central-disney-orlando/kissimmee", verifiedOn: "2026-12-16" }),
  "vrbo-key-west": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/keys/key-west-area/key-west", verifiedOn: "2026-12-16" }),
  "vrbo-longboat-key": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/south-west/longboat-key", verifiedOn: "2026-12-16" }),
  "vrbo-venice": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/south-west/venice", verifiedOn: "2026-12-16" }),
  "vrbo-st-augustine": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/north-east/st-augustine", verifiedOn: "2026-12-16" }),
  "vrbo-cocoa-beach": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/central-east/cocoa-beach", verifiedOn: "2026-12-16" }),
  // These five towns have no general Vrbo city page that a search returned,
  // so each uses the town's own filtered list (oceanfront, beach or house
  // rentals), read the same day with the same checks.
  "vrbo-panama-city-beach": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/oceanfront/usa/florida/north-west/panama-city-beach", verifiedOn: "2026-12-16" }),
  "vrbo-pensacola-beach": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/beach/usa/florida/north-west/main-north-west/pensacola-beach", verifiedOn: "2026-12-16" }),
  "vrbo-anna-maria-island": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/houses/usa/florida/south-west/anna-maria-island", verifiedOn: "2026-12-16" }),
  "vrbo-bradenton": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/houses/usa/florida/south-west/bradenton", verifiedOn: "2026-12-16" }),
  "vrbo-daytona-beach": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/houses/usa/florida/central-east/daytona-beach", verifiedOn: "2026-12-16" }),
  // 2026-12-22 second batch (owner: "Is there an opportunity to add more?"),
  // read the same way that day: heading names the place, Florida county
  // breadcrumb, listings count shown. Charlotte County is the county page
  // (Port Charlotte and Punta Gorda have no city page a search returned);
  // Tallahassee, Port St. Lucie and Santa Rosa Beach use the town's own
  // house or beach list.
  "vrbo-jacksonville-beach": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/north-east/jacksonville-beach", verifiedOn: "2026-12-22" }),
  "vrbo-lakeland": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/central-disney-orlando/lakeland", verifiedOn: "2026-12-22" }),
  "vrbo-ocala": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/central-disney-orlando/ocala", verifiedOn: "2026-12-22" }),
  "vrbo-gainesville": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/north-central/gainesville", verifiedOn: "2026-12-22" }),
  "vrbo-vero-beach": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/central-east/vero-beach", verifiedOn: "2026-12-22" }),
  "vrbo-stuart": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/central-east/stuart", verifiedOn: "2026-12-22" }),
  "vrbo-cape-coral": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/south-west/cape-coral", verifiedOn: "2026-12-22" }),
  "vrbo-the-villages": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/central-disney-orlando/the-villages", verifiedOn: "2026-12-22" }),
  "vrbo-spring-hill": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/central-west/spring-hill", verifiedOn: "2026-12-22" }),
  "vrbo-sebring": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/central-disney-orlando/sebring", verifiedOn: "2026-12-22" }),
  "vrbo-charlotte-county": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/charlotte-county", verifiedOn: "2026-12-22" }),
  "vrbo-st-pete-beach": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/central-west/st-pete-beach", verifiedOn: "2026-12-22" }),
  "vrbo-fort-myers-beach": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/south-west/fort-myers-beach", verifiedOn: "2026-12-22" }),
  "vrbo-davenport": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/usa/florida/central-disney-orlando/davenport", verifiedOn: "2026-12-22" }),
  "vrbo-tallahassee": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/houses/usa/florida/north-central/tallahassee", verifiedOn: "2026-12-22" }),
  "vrbo-port-st-lucie": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/houses/usa/florida/central-east/port-st-lucie", verifiedOn: "2026-12-22" }),
  "vrbo-santa-rosa-beach": Object.freeze({ provider: "vrbo", destination: "https://www.vrbo.com/vacation-rentals/beach/usa/florida/north-west/beaches-of-south-walton/santa-rosa-beach", verifiedOn: "2026-12-22" }),
});

// 2026-12-22 (owner picked "Check the sales": Vrbo taps were not booking).
// A Vrbo market page asks the visitor for dates before it shows a single
// price, so a tap from an event page landed on a calendar. When the event page
// knows the night (the same one night its hotel link already uses), the tap
// goes to Vrbo's own search for that market and those dates, which lists
// homes with prices for those nights (read on vrbo.com 2026-12-22). Only a
// verified market's own label is ever written into the search, the dates must
// be real calendar days from today on, and anything else falls back to the
// verified market page, never a guessed place or a past night.
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_VRBO_NIGHTS = 14;
const MAX_VRBO_LEAD_DAYS = 500;
function dayNumber(iso) {
  if (!ISO_DAY.test(String(iso || ""))) return null;
  const [y, m, d] = String(iso).split("-").map(Number);
  const t = Date.UTC(y, m - 1, d);
  const back = new Date(t);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== m - 1 || back.getUTCDate() !== d) return null;
  return Math.round(t / 86400000);
}
export function vrboDatedSearchUrl(offerId, stay, today = siteTodayStr()) {
  const row = Object.hasOwn(CJ_PARTNER_OFFERS, offerId) ? CJ_PARTNER_OFFERS[offerId] : null;
  if (row?.provider !== "vrbo" || !stay) return null;
  const label = vrboMarketLabel(offerId);
  if (!label) return null;
  const inDay = dayNumber(stay.checkin);
  const outDay = dayNumber(stay.checkout);
  const nowDay = dayNumber(today);
  if (inDay == null || outDay == null || nowDay == null) return null;
  if (inDay < nowDay || inDay - nowDay > MAX_VRBO_LEAD_DAYS) return null;
  if (outDay <= inDay || outDay - inDay > MAX_VRBO_NIGHTS) return null;
  const u = new URL("https://www.vrbo.com/search");
  u.searchParams.set("destination", `${label}, Florida, United States of America`);
  u.searchParams.set("adults", "2");
  u.searchParams.set("startDate", stay.checkin);
  u.searchParams.set("endDate", stay.checkout);
  return u.toString();
}

export function cjPartnerOfferById(id, provider, { today = siteTodayStr() } = {}) {
  const row = Object.hasOwn(CJ_PARTNER_OFFERS, id) ? CJ_PARTNER_OFFERS[id] : null;
  if (row?.provider !== provider) return null;
  // The redirect resolves this again on every click: an old shared /go URL
  // must not outlive the exact performance merely because its card is gone.
  if (row.expiresOn && (!/^\d{4}-\d{2}-\d{2}$/.test(today || "") || today > row.expiresOn)) return null;
  return row;
}
