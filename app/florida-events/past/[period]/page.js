import { notFound } from "next/navigation";
import { pastByCity, periods } from "../../../../lib/pastEventCalendar";
import { archiveMetadata, ArchiveFrame, Listing } from "../Archive";
import styles from "../archive.module.css";

export const dynamicParams = false;
export function generateStaticParams() {
  return periods.map(period => ({ period }));
}
export async function generateMetadata({ params }) {
  const { period } = await params;
  if (!periods.includes(period)) notFound();
  return { ...archiveMetadata(period), robots: { index: false, follow: true } };
}

export default async function PastMonth({ params }) {
  const { period } = await params;
  const cities = pastByCity(period);
  if (!cities.length) notFound();
  const letters = [...new Set(cities.map(([city]) => city[0].toUpperCase()))];
  return <ArchiveFrame period={period}>
    <h2 id="city-index" className={styles.anchor}>Find a city</h2>
    <nav className={styles.letters} aria-label="Jump to cities by first letter">
      {letters.map(letter => <a href={"#cities-" + letter} key={letter}>{letter}</a>)}
    </nav>
    {cities.map(([city, rows], i) => {
      const letter = city[0].toUpperCase();
      const first = !i || cities[i - 1][0][0].toUpperCase() !== letter;
      return <section key={city}>
        <div className={styles.heading}>
          <h2 id={first ? "cities-" + letter : undefined} className={styles.anchor}>{city}</h2>
          <a href="#city-index">Back to A–Z ↑</a>
        </div>
        <ul className={styles.list}>
          {rows.map(row => <Listing key={row.slug} row={row} />)}
        </ul>
      </section>;
    })}
  </ArchiveFrame>;
}
