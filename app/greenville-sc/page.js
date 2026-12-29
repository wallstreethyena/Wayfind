import WayfindWordmark from "../components/WayfindWordmark.js";
import ShareButton from "../components/ShareButton";
import { socialMeta } from "../../lib/socialMeta";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { GREENVILLE_HREF, GREENVILLE_RADIUS_MI } from "../../lib/greenvilleEntry";
import { styleHtml } from "../../lib/styleHtml";
import { WF_PLACE_CARD_CSS } from "../components/css";
import { GREENVILLE_CATEGORIES, GREENVILLE_PLACES, greenvilleDate, greenvilleHolidayPicks } from "../../lib/greenvilleMarket";
import { greenvilleTrips } from "../../lib/greenvilleTrips";
import { greenvilleTripPhotos } from "../../lib/greenvilleTripPhotos";
import { GreenvilleRails } from "../components/GreenvilleHomePicks";
import styles from "./market.module.css";

export const revalidate = 3600;
export const metadata = {
  title: { absolute: "Things to Do in Greenville, SC | Wayfind" },
  description: "Plan a day in Greenville, SC, from Liberty Bridge to Main Street. Find local restaurants, family outings, parks, events and seasonal road trips.",
  alternates: { canonical: GREENVILLE_HREF },
  ...socialMeta({
    title: "Things to Do in Greenville, SC",
    description: "Explore restaurants, parks, live music and family outings within 30 miles of downtown Greenville.",
    url: pageShareUrl(GREENVILLE_HREF),
  }),
};

export default function GreenvilleMarket() {
  const today = greenvilleDate();
  const holiday = greenvilleHolidayPicks(today);
  const sections = GREENVILLE_CATEGORIES.map(([id, title, summary]) => {
    const picks = id === "christmas" ? holiday : GREENVILLE_PLACES.filter((pick) => pick.categories.includes(id));
    return { id, title, summary, holiday: id === "christmas", picks };
  }).filter((section) => section.picks.length);
  // North Carolina road trips: editorial side trips beyond the 30 mile area,
  // each retired by its own end date (lib/greenvilleTrips.js).
  const trips = greenvilleTrips(today).map((trip) => ({
    ...trip, state: "NC", eyebrow: trip.town + ", NC", photos: greenvilleTripPhotos(trip.id),
  }));
  if (trips.length) sections.push({
    id: "nc-trips", title: "Christmas road trips from Greenville", holiday: true, picks: trips,
    summary: "North Carolina, beyond " + GREENVILLE_RADIUS_MI + " miles. Pick one outing per trip and check the route, return drive and ticket calendar before you leave.",
  });
  return (
    <main className={`${styles.root} wf-xmas-canvas`}>
      <style dangerouslySetInnerHTML={styleHtml(WF_PLACE_CARD_CSS)} />
      <div className={styles.shell}>
        <header className={styles.hero}>
          <div className={styles.top}>
            <a href="/" className={styles.home} aria-label="Wayfind home"><WayfindWordmark width={122} /></a>
            <ShareButton url={pageShareUrl("/greenville-sc")} title="Explore Greenville, SC" tone="dark" label="Share" event="page_share" meta={{ surface: "greenville_market" }} />
          </div>
          <p className={styles.eyebrow}>SOUTH CAROLINA · {GREENVILLE_RADIUS_MI} MILES FROM DOWNTOWN</p>
          <h1>Explore Greenville, SC</h1>
          <p className={styles.lede}>Find a good reason to go out, from Falls Park to the towns just beyond it. Check the official details before you head out.</p>
          {holiday.length > 0 && <a className={styles.heroAction} href="#christmas">See Christmas events</a>}
        </header>
        <nav className={styles.nav} aria-label="Greenville categories">
          {sections.map((section) => <a key={section.id} href={"#" + section.id}>{section.title}</a>)}
        </nav>
        <GreenvilleRails sections={sections} />
        <p className={styles.footer}>A curated starting list, not a live availability feed. There’s no coastal beach within this search area; try the local parks and trails instead.</p>
      </div>
    </main>
  );
}
