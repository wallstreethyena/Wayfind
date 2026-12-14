import ShareButton from "../components/ShareButton";
import { socialMeta } from "../../lib/socialMeta";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { GREENVILLE_HREF, GREENVILLE_RADIUS_MI } from "../../lib/greenvilleEntry";
import { GREENVILLE_CATEGORIES, GREENVILLE_PLACES, greenvilleDate, greenvilleHolidayPicks, greenvilleGoogleMaps, greenvilleDirections } from "../../lib/greenvilleMarket";
import { greenvillePhotos } from "../../lib/greenvillePhotos";
import CardPhotoSlides from "../components/CardPhotoSlides";
import styles from "./market.module.css";

export const revalidate = 3600;
export const metadata = {
  title: { absolute: "Things to Do in Greenville, SC | GoWayfind" },
  description: "Explore Greenville and nearby towns within 30 miles. Find Christmas events, restaurants, cafés, live music, parks, family outings, shopping and stays.",
  alternates: { canonical: GREENVILLE_HREF },
  ...socialMeta({
    title: "Things to Do in Greenville, SC",
    description: "Explore restaurants, parks, live music and family outings within 30 miles of downtown Greenville.",
    url: pageShareUrl(GREENVILLE_HREF),
  }),
};

function Pick({ pick, anchor }) {
  const maps = greenvilleGoogleMaps(pick);
  const slides = greenvillePhotos(pick.id);
  return (
    <article className={styles.pick} id={anchor}>
      {slides.length ? <div className={styles.photo}><CardPhotoSlides slides={slides} name={pick.name} layout="page" /></div> : null}
      {pick.price && <span className={styles.price}>{pick.price}</span>}
      <h3>{pick.name}</h3>
      {pick.schedule && <p className={styles.schedule}>{pick.schedule}</p>}
      <p>{pick.description}</p>
      {pick.address && <p className={styles.address}>{pick.address}</p>}
      <div className={styles.actions}>
        <a href={pick.href}>{pick.action}</a>
        {maps && <a href={maps}>Google Maps<span className={styles.srOnly}> for {pick.name}</span></a>}
        {pick.address && <a href={greenvilleDirections(pick.address)}>Directions<span className={styles.srOnly}> to {pick.name}</span></a>}
      </div>
    </article>
  );
}

export default function GreenvilleMarket() {
  const holiday = greenvilleHolidayPicks(greenvilleDate());
  return (
    <main className={styles.root}>
      <div className={styles.shell}>
        <header className={styles.hero}>
          <div className={styles.top}>
            <a href="/" className={styles.home}>GoWayfind</a>
            <ShareButton url={pageShareUrl("/greenville-sc")} title="Explore Greenville, SC" tone="dark" label="Share" event="page_share" meta={{ surface: "greenville_market" }} />
          </div>
          <p className={styles.eyebrow}>SOUTH CAROLINA · {GREENVILLE_RADIUS_MI} MILES FROM DOWNTOWN</p>
          <h1>Explore Greenville, SC</h1>
          <p className={styles.lede}>Find a good reason to go out, from Falls Park to the towns just beyond it. Check the official details before you head out.</p>
          {holiday.length > 0 && <a className={styles.heroAction} href="#christmas">See Christmas events</a>}
        </header>
        <nav className={styles.nav} aria-label="Greenville categories">
          {GREENVILLE_CATEGORIES.filter(([id]) => id !== "christmas" || holiday.length > 0).map(([id, label]) => <a key={id} href={"#" + id}>{label}</a>)}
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
        <p className={styles.footer}>A curated starting list, not a live availability feed. There’s no coastal beach within this search area; try the local parks and trails instead.</p>
      </div>
    </main>
  );
}
