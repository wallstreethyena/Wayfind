// app/components/AirportRides.js — the "Flying in?" box: car rental and
// airport ride choices for the airports nearest a city, event or holiday page
// (owner, 2026-12-16). Server rendered, no client JS. Every button goes through
// our own /api/commerce/go with an opaque offer id (lib/airports.js); the route
// adds the partner tracking, refuses crawlers and records the click. Options,
// not orders: each airport lists its choices side by side. Not sticky.
import { airportGoHref, airportPath, rideLabel } from "../../lib/airports.js";
import styles from "./AirportRides.module.css";


/**
 * @param {{ airports: Array<object>, surface: string, title?: string, sub?: string, kicker?: string, showAll?: boolean, style?: object }} props
 */
export default function AirportRides({ airports = [], surface, title, sub, kicker = "Flying in?", showAll = true, style }) {
  const list = (airports || []).filter(Boolean);
  if (!list.length) return null;
  return (
    <section className={styles.box} aria-label="Car rental and airport rides" data-airport-rides={surface} style={style}>
      <p className={styles.k}>{kicker}</p>
      <h2 className={styles.t}>{title || "Rent a car or book your ride from the airport"}</h2>
      <p className={styles.d}>{sub || "Pick the airport you land at. Compare rental cars from every company there, or book a ride before you fly."}</p>
      <ul className={styles.list}>
        {list.map((a) => (
          <li key={a.code} className={styles.ap}>
            <p className={styles.name}><a href={airportPath(a)}>{a.short} <span>({a.code})</span></a></p>
            <div className={styles.acts}>
              {a.car ? <a className={`${styles.btn} ${styles.car}`} href={airportGoHref("awin_rentcars", a.car, surface, a.code)} target="_blank" rel="sponsored nofollow noopener" data-airport-car={a.code}>Compare rental cars at {a.code}</a> : null}
              {a.rides.slice(0, 1).map((r) => (
                <a key={r.offer} className={`${styles.btn} ${styles.ride}`} href={airportGoHref(r.provider, r.offer, surface, a.code)} target="_blank" rel="sponsored nofollow noopener" data-airport-ride={r.provider}>{rideLabel(r).button}</a>
              ))}
              <a className={`${styles.btn} ${styles.guide}`} href={airportPath(a)}>Airport guide</a>
            </div>
          </li>
        ))}
      </ul>
      {showAll ? <p className={styles.more}><a href="/airports">All Florida airports: rental cars, rides and getting around</a></p> : null}
    </section>
  );
}
