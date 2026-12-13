import ShareButton from "../components/ShareButton";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { GREENVILLE_HREF, GREENVILLE_RADIUS_MI } from "../../lib/greenvilleEntry";
import { GREENVILLE_CATEGORIES, GREENVILLE_PLACES, greenvilleDate, greenvilleHolidayPicks, greenvilleDirections } from "../../lib/greenvilleMarket";
import { greenvilleTrips } from "../../lib/greenvilleTrips";
import ScenicPhoto from "./ScenicPhoto";
import styles from "./market.module.css";

export const revalidate = 3600;
export const metadata = {
  title: { absolute: "Things to Do in Greenville, SC | GoWayfind" },
  description: "Plan a day in Greenville, SC, from Liberty Bridge to Main Street. Find local restaurants, family outings, parks, events and seasonal road trips.",
  alternates: { canonical: GREENVILLE_HREF },
};

function Pick({ pick, trip = false }) {
  return (
    <article className={styles.pick} id={pick.id}>
      {pick.price && <span className={styles.price}>{pick.price}</span>}
      <h3>{pick.name}</h3>
      {pick.schedule && <p className={styles.schedule}>{pick.schedule}</p>}
      <p>{pick.description}</p>
      {pick.address && <p className={styles.address}>{pick.address}{trip ? ", NC" : ", SC"}</p>}
      <div className={styles.actions}>
        <a href={pick.href}>{pick.action}</a>
        {pick.address && <a href={greenvilleDirections(pick.address, trip ? "NC" : "SC")}>Directions<span className={styles.srOnly}> to {pick.name}</span></a>}
      </div>
    </article>
  );
}

export default function GreenvilleMarket() {
  const today = greenvilleDate();
  const holiday = greenvilleHolidayPicks(today);
  const trips = greenvilleTrips(today);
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
        </nav>
        {GREENVILLE_CATEGORIES.map(([id, label, summary]) => {
          const picks = id === "christmas" ? holiday : GREENVILLE_PLACES.filter((p) => p.categories.includes(id));
          if (!picks.length) return null;
          return (
            <section key={id} id={id} className={styles.section} aria-labelledby={"title-" + id}>
              <h2 id={"title-" + id}>{label}</h2>
              <p className={styles.sectionNote}>{summary}</p>
              <div className={styles.grid}>{picks.map((p) => <Pick key={p.id} pick={{ ...p, id: id + "-" + p.id }} />)}</div>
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
                  Want to stretch your legs? Walk through <a href="#trip-winter-lights">Winter Lights in Asheville</a>. Want to stay in pajamas? Try the <a href="#trip-speedway">drive through Concord’s speedway</a>.
                </p>
                <p className={styles.sectionNote}>
                  Pick one outing per trip. Check the route, return drive and ticket calendar before leaving. For the full state roundup, see <a href="https://www.visitnc.com/list/your-guide-december-holiday-events-north-carolina">Visit NC</a>.
                </p>
              </div>
              <ScenicPhoto scene="lights" />
            </div>
            <div className={styles.grid}>
              {trips.map((p) => <Pick key={p.id} trip pick={{ ...p, id: "trip-" + p.id, price: p.town + ", NC · " + p.price }} />)}
            </div>
          </section>
        )}
        <p className={styles.footer}>Check hours and availability with each venue before you go. All times are Eastern.</p>
      </div>
    </main>
  );
}
