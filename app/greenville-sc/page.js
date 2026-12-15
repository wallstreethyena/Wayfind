import ShareButton from "../components/ShareButton";
import { socialMeta } from "../../lib/socialMeta";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { GREENVILLE_HREF, GREENVILLE_RADIUS_MI } from "../../lib/greenvilleEntry";
import { GREENVILLE_CATEGORIES, GREENVILLE_PLACES, greenvilleDate, greenvilleHolidayPicks, greenvilleGoogleMaps, greenvilleDirections } from "../../lib/greenvilleMarket";
import { charlotteHolidayStops, charlotteReel, greenvilleTrips } from "../../lib/greenvilleTrips";
import ScenicPhoto from "./ScenicPhoto";
import { tripPhoto } from "../../lib/greenvilleTripPhotos";
import styles from "./market.module.css";

export const revalidate = 3600;
export const metadata = {
  title: { absolute: "Things to Do in Greenville, SC | GoWayfind" },
  description: "Plan a day in Greenville, SC, from Liberty Bridge to Main Street. Find local restaurants, family outings, parks, events and seasonal road trips.",
  alternates: { canonical: GREENVILLE_HREF },
  ...socialMeta({
    title: "Things to Do in Greenville, SC",
    description: "Explore restaurants, parks, live music and family outings within 30 miles of downtown Greenville.",
    url: pageShareUrl(GREENVILLE_HREF),
  }),
};

function Pick({ pick, anchor, trip = false }) {
  const maps = trip ? null : greenvilleGoogleMaps(pick);
  const shot = tripPhoto(pick.id);
  return (
    <article className={styles.pick} id={anchor || pick.id}>
      {shot ? <img src={shot.src} alt="" width={shot.width} height={shot.height} style={{ width: "100%", height: "auto", borderRadius: 10 }} /> : null}
      {shot ? <p className={styles.address}>Photo: <a href={shot.href}>{shot.credit}</a></p> : null}
      {pick.price && <span className={styles.price}>{pick.price}</span>}
      <h3>{pick.name}</h3>
      {pick.schedule && <p className={styles.schedule}>{pick.schedule}</p>}
      <p>{pick.description}</p>
      {pick.address && <p className={styles.address}>{pick.address}{trip ? ", NC" : ", SC"}</p>}
      {pick.reel && <p className={styles.address}>{pick.credit}</p>}
      <div className={styles.actions}>
        <a href={pick.href}>{pick.action}</a>
        {maps && <a href={maps}>Google Maps<span className={styles.srOnly}> for {pick.name}</span></a>}
        {pick.address && <a href={greenvilleDirections(pick.address, trip ? "NC" : "SC")}>Directions<span className={styles.srOnly}> to {pick.name}</span></a>}
        {pick.reel && <a href={pick.reel}>Watch the 2025 Reel</a>}
      </div>
    </article>
  );
}

export default function GreenvilleMarket() {
  const today = greenvilleDate();
  const holiday = greenvilleHolidayPicks(today);
  const trips = greenvilleTrips(today);
  const bars = charlotteHolidayStops(today);
  const hasTrip = (id) => trips.some((trip) => trip.id === id);
  const market = holiday.some(({ id }) => id === "christmas-market");
  const rink = holiday.some(({ id }) => id === "ice-on-main");
  return (
    <main className={styles.root}>
      <div className={styles.shell}>
        <header className={styles.hero}>
          <div className={styles.top}>
            <a href="/" className={styles.home}>GoWayfind</a>
            <ShareButton url={pageShareUrl("/greenville-sc")} title="Explore Greenville, SC" tone="dark" label="Share" event="page_share" meta={{ surface: "greenville_market" }} />
          </div>
          <div className={styles.feature}>
            <div>
              <p className={styles.eyebrow}>SOUTH CAROLINA · LOCAL PICKS WITHIN {GREENVILLE_RADIUS_MI} MILES</p>
              <h1>Explore Greenville, SC</h1>
              <p className={styles.lede}>
                Start at <a href="#attractions-falls">Falls Park</a> while the light is good. Walk out onto Liberty Bridge for a view of the falls, then follow Main Street to {rink ? <a href="#christmas-ice-on-main">the ice rink</a> : <a href="#nightlife-peace">the Peace Center</a>}.
                {market && <> On <a href="#christmas-christmas-market">market days</a>, stop at the Grand Bohemian first. Some stalls wrap up before dinner.</>}
              </p>
              {holiday.length > 0 && <a className={styles.heroAction} href="#christmas">See Christmas events</a>}
            </div>
            <ScenicPhoto scene="falls" />
          </div>
        </header>
        <nav className={styles.nav} aria-label="Greenville categories">
          {GREENVILLE_CATEGORIES.filter(([id]) => id !== "christmas" || holiday.length > 0).map(([id, label]) => <a key={id} href={"#" + id}>{label}</a>)}
          {trips.length > 0 && <a href="#nc-trips">North Carolina road trips</a>}
          {hasTrip("knights") && <a href="#trip-knights">Light the Knights</a>}
          {bars.length > 0 && <a href="#charlotte-bars">Charlotte holiday bars</a>}
        </nav>
        {GREENVILLE_CATEGORIES.map(([id, label, summary]) => {
          const picks = id === "christmas" ? holiday : GREENVILLE_PLACES.filter((p) => p.categories.includes(id));
          if (!picks.length) return null;
          return (
            <section key={id} id={id} className={styles.section} aria-labelledby={"title-" + id}>
              <h2 id={"title-" + id}>{label}</h2>
              <p className={styles.sectionNote}>{summary}</p>
              <div className={styles.grid}>{picks.map((p) => <Pick key={p.id} pick={p} anchor={id + "-" + p.id} />)}</div>
            </section>
          );
        })}
        {trips.length > 0 && (
          <section id="nc-trips" className={styles.section} aria-labelledby="title-nc-trips">
            <div className={styles.feature + " " + styles.trips}>
              <div>
                <p className={styles.eyebrow}>NORTH CAROLINA · BEYOND {GREENVILLE_RADIUS_MI} MILES</p>
                <h2 id="title-nc-trips">Christmas road trips from Greenville</h2>
                <p className={styles.sectionNote}>
                  {hasTrip("winter-lights") && <>For a garden walk, try <a href="#trip-winter-lights">Winter Lights in Asheville</a>. </>}
                  {hasTrip("biltmore") && <>For a date night, book <a href="#trip-biltmore">Biltmore by candlelight</a>. </>}
                  For an overnight, head to <a href="#trip-lanterns">Cary’s lantern festival</a>.

                </p>
                <p className={styles.sectionNote}>
                  Pick one outing per trip. Check the route, return drive and ticket calendar before leaving. For the full state roundup, see <a href="https://www.visitnc.com/list/your-guide-december-holiday-events-north-carolina">Visit NC</a>.
                </p>
              </div>
              {hasTrip("winter-lights") && <ScenicPhoto scene="lights" />}
            </div>
            <div className={styles.grid}>
              {trips.map((p) => <Pick key={p.id} trip pick={{ ...p, id: "trip-" + p.id, price: p.town + ", NC · " + p.price }} />)}
            </div>
          </section>
        )}
        {bars.length > 0 && (
          <section id="charlotte-bars" className={styles.section} aria-labelledby="title-charlotte-bars">
            <div className={styles.feature + " " + styles.trips}>
              <div>
                <p className={styles.eyebrow}>CHARLOTTE, NC · NIGHT OUT</p>
                <h2 id="title-charlotte-bars">Five Charlotte holiday bars</h2>
                <p className={styles.sectionNote}>
                  Pair Hermanita with The Lost Plot in Plaza Midwood, or make a night of VINYL and DeepCuts in South End. For dinner by the fire, head to NoDa.
                </p>
                <p className={styles.sectionNote}>
                  See all five with @lizamahachektv and @positivelyclt. Check each venue’s seasonal dates, hours and age policy before heading out.
                </p>
                <a className={styles.heroAction} href={charlotteReel}>Watch the Instagram Reel</a>
              </div>
              <ScenicPhoto scene="charlotte" />
            </div>
            <div className={styles.grid}>
              {bars.map((p) => <Pick key={p.id} trip pick={{ ...p, id: "bar-" + p.id }} />)}
            </div>
          </section>
        )}
        <p className={styles.footer}>Check hours and availability with each venue before you go. All times are Eastern. A curated starting list, not a live availability feed. There’s no coastal beach within this search area; try the local parks and trails instead.</p>
      </div>
    </main>
  );
}
