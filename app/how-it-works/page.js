// /how-it-works: the premium explainer (owner ask 2026-12-23: "a premium front
// end page with professional 3d animation explaining how gowayfind works").
//
// The page opens with "Only in Florida": six short films, each lifted out of
// its real spot on a crafted golden hour model of the state (hiwShow.js). Then
// night falls and the real Wayfind map lights up for the six chapters.
//
// The words are server-rendered and complete on their own: a phone with no
// WebGL, a reader who prefers reduced motion, a crawler and a screen reader all
// get the whole story. HowItWorksStage then lays a 3D Florida built from real
// Wayfind places behind them (hiwScene.js, loaded after the page has painted).
//
// Every claim here must stay true of the product:
//   - merit-only ranking, money kept out of the Score: /how-wayfind-ranks;
//   - a light on the map is an AREA about 2.5 km across, never one listing
//     (lib/howItWorksMap.js), so no line here may call a light a place;
//   - "more than 20,000 Florida places": wf_inventory held 21,942 live Florida
//     rows on 2026-12-23 (the live count also shows once the map loads);
//   - closed and unverifiable places removed before ranking: inventory status
//     and the exclusion flag (lib/placeFilter.js);
//   - Plan My Day book buttons: lib/plannerBookActions.js;
//   - Group Vote voters need no account: app/group-plans/GroupPlanClient.js.
// and every Florida fact in the opening (checked 2026-12-25):
//   - rockets: the Space Coast is America's busiest launch site, with 93
//     launches in 2024 alone, more than one a week (Space Florida);
//   - manatees: hundreds gather in Kings Bay and Three Sisters Springs, Crystal
//     River, when the Gulf cools (US Fish and Wildlife Service, Crystal River NWR);
//   - mermaids: Weeki Wachee Springs has run live mermaid shows since 1947
//     (Florida State Parks);
//   - alligators: about 1.3 million in Florida (Florida Fish and Wildlife
//     Conservation Commission);
//   - flamingos: Hialeah Park's flock dates to the 1930s, and wild flamingos
//     have been seen in South Florida in growing numbers since 2023 (Audubon);
//   - Key West: the nightly Sunset Celebration at Mallory Square, and the
//     free-roaming chickens of Old Town (City of Key West).
import { SITE_URL } from "../../lib/site";
import { pageShareUrl } from "../../lib/pageShareUrl";
import ShareButton from "../components/ShareButton";
import { policyPageLd } from "../../lib/brandEntity.js";
import { FLORIDA_MAP_PATH, FLORIDA_MAP_W, FLORIDA_MAP_H } from "../../lib/floridaMap.js";
import { HIW_CATEGORIES } from "../../lib/howItWorksMap.js";
import HowItWorksStage from "./HowItWorksStage";
import styles from "./howItWorks.module.css";

const PATH = "/how-it-works";
const TITLE = "How Wayfind works | Florida picks ranked on merit";
const DESCRIPTION = "Rockets, gators, mermaids and Key West sunsets: see the Florida we love, and how Wayfind turns more than 20,000 places into picks you can trust.";
const OG = `${SITE_URL}/api/og?t=${encodeURIComponent("How Wayfind works")}`;

export const metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}${PATH}` },
  openGraph: { title: "How Wayfind works", description: DESCRIPTION, url: `${SITE_URL}${PATH}`, siteName: "Wayfind", images: [{ url: OG, width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", title: "How Wayfind works", description: DESCRIPTION, images: [OG] },
};

const PAGE_LD = policyPageLd({ path: PATH, name: "How Wayfind works", description: DESCRIPTION });

// The opening: one Florida icon per beat. `link` only where Wayfind already
// has a page for it.
const SHOW = [
  {
    key: "rocket",
    place: "Space Coast",
    title: "Rockets go up here most weeks",
    body: "Cape Canaveral launches more rockets than anywhere else in America. Locals plan beach days around them.",
  },
  {
    key: "manatee",
    place: "Crystal River",
    title: "Manatees come here to winter",
    body: "When the Gulf turns cool, hundreds of manatees crowd the warm springs of Kings Bay. You can swim with them, gently.",
    link: { href: "/guides/swim-with-manatees-crystal-river", text: "Swim with manatees" },
  },
  {
    key: "mermaid",
    place: "Weeki Wachee",
    title: "Mermaid is a real job here",
    body: "Weeki Wachee Springs has run live mermaid shows since 1947, in a spring so clear you can see the bottom.",
    link: { href: "/guides/weeki-wachee-kayak-mermaids-guide", text: "Plan a Weeki Wachee day" },
  },
  {
    key: "gator",
    place: "Everglades",
    title: "Gators run the Everglades",
    body: "About 1.3 million alligators call Florida home. An airboat gets you face to face, from a very safe seat.",
  },
  {
    key: "flamingos",
    place: "Miami",
    title: "Flamingos? Miami has those",
    body: "Hialeah Park has kept a flock since the 1930s, and wild flamingos are showing up in South Florida again.",
    link: { href: "/things-to-do/miami", text: "Things to do in Miami" },
  },
  {
    key: "keywest",
    place: "Key West",
    title: "Key West claps for the sunset",
    body: "Every evening a crowd gathers at Mallory Square to watch the sun drop into the sea, while the town's wild chickens strut past.",
    link: { href: "/culture/keys", text: "Explore the Florida Keys" },
  },
];

// The films that rise out of the map, one per moment, in SHOW order. Each is
// a short generated scene (Runway, made for Wayfind, so Wayfind holds the
// rights) and says so in a label on the film and in the words beside it; none is passed off as footage of
// a real show, venue or animal. `srcPortrait` is the phone cut of the same clip.
const FILM_CREDIT = "AI generated scene";
// Rendered in Runway for this page (owner approved, Dec 26, 2026) and
// encoded for the web: 1080p for big screens, 720p for phones.
const FILMS = ["rocket", "manatee", "mermaid", "gator", "flamingos", "keywest"].map((key) => ({
  key,
  src: `/how-it-works/films/${key}-1080.mp4`,
  srcPortrait: `/how-it-works/films/${key}-720.mp4`,
  poster: `/how-it-works/films/${key}-poster.jpg`,
}));

// The chapters. They play at scroll positions 7..12, after the opening.
const SHOW_STEPS = SHOW.length + 1;
const CHAPTERS = [
  {
    n: "01",
    kicker: "Every glow is an area",
    title: "Now meet the rest of Florida",
    body: "Each light is an area about a mile and a half across with real Wayfind places in it: food, things to do, beaches, nightlife, shops and hotels. Bigger lights hold more places. That is more than 20,000 in all, from Pensacola to Key West, already sorted for you.",
    legend: true,
  },
  {
    n: "02",
    kicker: "Closed places come off first",
    title: "We clear out what you can't go to",
    body: "Places that have closed for good, or that we can't verify, are taken off before anything gets ranked. Each red ring marks an area where we took at least one off, so you don't waste a drive.",
  },
  {
    n: "03",
    kicker: "Ranked on merit",
    title: "Every place earns its Wayfind Score",
    body: "A track record built by many real visitors counts for more than a handful of perfect ratings. The lights that stay bright are areas with at least one high scoring place. Nobody can pay for a score or a spot, and commission never changes the order.",
    link: { href: "/how-wayfind-ranks", text: "Read how we rank" },
  },
  {
    n: "04",
    kicker: "Picked for right now",
    title: "The list moves with your day",
    body: "Distance, opening hours, the time of day and the weather all shape what you see. When rain rolls in, outdoor picks step back and great indoor spots move up, so the top of the list is somewhere you can actually go.",
  },
  {
    n: "05",
    kicker: "Plan in one tap",
    title: "Turn great picks into a day",
    body: "Plan My Day builds a route through the best spots near you, in an order that makes sense: morning, lunch, sunset. Tickets, tours and hotels are one tap away when you're ready to book.",
    cta: { href: "/plan-my-day", text: "Plan my day" },
  },
  {
    n: "06",
    kicker: "Decide together",
    title: "Let the group vote",
    body: "Can't agree on lunch? Send a Group Vote. Friends pick the spot and the day from one link on their own phones, with no account needed.",
    cta: { href: "/group-plans/new", text: "Start a group vote" },
  },
];

// The still model: what everyone sees first, and what phones without WebGL,
// Data Saver and very weak devices keep. It is the same solid Florida, drawn
// as stacked layers, so nobody is handed a flat outline.
const POSTER_LAYERS = [16, 14, 12, 10, 8, 6, 4, 2];
function Poster() {
  return (
    <svg className={styles.posterSvg} viewBox={`-24 -18 ${FLORIDA_MAP_W + 48} ${FLORIDA_MAP_H + 60}`} role="presentation" aria-hidden="true" focusable="false">
      <defs>
        <path id="hiw-fl" d={FLORIDA_MAP_PATH} strokeLinejoin="round" />
        <linearGradient id="hiw-land" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8fae78" />
          <stop offset="0.6" stopColor="#5f8f6c" />
          <stop offset="1" stopColor="#3f7560" />
        </linearGradient>
      </defs>
      <use href="#hiw-fl" x="12" y="26" fill="#0c1a2a" opacity="0.4" />
      <use href="#hiw-fl" y="18" fill="none" stroke="#3f9a9c" strokeWidth="16" opacity="0.28" />
      <use href="#hiw-fl" y="18" fill="none" stroke="#5fb7b2" strokeWidth="7" opacity="0.4" />
      {POSTER_LAYERS.map((y) => <use key={y} href="#hiw-fl" y={y} fill={y > 8 ? "#8a5f42" : "#b98a5c"} />)}
      <use href="#hiw-fl" fill="url(#hiw-land)" stroke="#ecd0a0" strokeWidth="2.4" />
    </svg>
  );
}

export default function HowItWorksPage() {
  return (
    <div className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(PAGE_LD) }} />
      <HowItWorksStage poster={<Poster />} films={FILMS.map((f) => ({ ...f, credit: FILM_CREDIT }))}>
        <header className={`${styles.step} ${styles.hero}`} data-hiw-step="0">
          <div className={styles.heroCard}>
            <p className={styles.kicker}>How Wayfind works</p>
            <h1 className={styles.h1}><span className={styles.h1Big}>Only in Florida.</span><span className={styles.h1Sub}>And we find the best of it.</span></h1>
            <p className={styles.lede}>Rockets, gators, mermaids and sunsets that stop a whole town. Scroll through the Florida we love, then see how Wayfind ranks more than 20,000 places on merit. Nobody can pay to be on a list.</p>
            <p className={styles.scrollCue} aria-hidden="true"><span>Scroll</span><span className={styles.chevron} /></p>
          </div>
        </header>
        {SHOW.map((b, i) => (
          <section key={b.key} className={`${styles.step} ${styles.showStep}`} data-hiw-step={i + 1} aria-labelledby={`hiw-show-${b.key}`}>
            <div className={styles.showCard}>
              <p className={styles.place}><span className={styles.pin} aria-hidden="true" />{b.place}</p>
              <p className={styles.srOnly}>Background film: {FILM_CREDIT}.</p>
              <h2 id={`hiw-show-${b.key}`} className={styles.showTitle}>{b.title}</h2>
              <p className={styles.showBody}>{b.body}</p>
              {b.link ? <a className={styles.showLink} href={b.link.href}>{b.link.text}</a> : null}
            </div>
          </section>
        ))}
        {CHAPTERS.map((c, i) => (
          <section key={c.n} className={styles.step} data-hiw-step={i + SHOW_STEPS} aria-labelledby={`hiw-${c.n}`}>
            <div className={styles.card}>
              <p className={styles.kicker}><span className={styles.num}>{c.n}</span>{c.kicker}</p>
              <h2 id={`hiw-${c.n}`} className={styles.h2}>{c.title}</h2>
              <p className={styles.body}>{c.body}</p>
              {c.legend ? (
                <ul className={styles.legend} aria-label="Light color: the most common kind of place in each area">
                  {HIW_CATEGORIES.map((k) => (
                    <li key={k.key}><span className={styles.swatch} style={{ background: k.color, boxShadow: `0 0 10px ${k.color}` }} />{k.label}</li>
                  ))}
                </ul>
              ) : null}
              {c.cta ? <a className={styles.ctaSmall} href={c.cta.href}>{c.cta.text}</a> : null}
              {c.link ? <a className={styles.textLink} href={c.link.href}>{c.link.text}</a> : null}
            </div>
          </section>
        ))}
      </HowItWorksStage>

      <section className={styles.finale} aria-labelledby="hiw-go">
        <h2 id="hiw-go" className={styles.finaleTitle}>Ready when you are</h2>
        <p className={styles.finaleBody}>Wayfind is free, and you don&apos;t need an account to explore.</p>
        <div className={styles.ctaRow}>
          <a className={styles.ctaPrimary} href="/">Find things to do</a>
          <a className={styles.ctaGhost} href="/florida/this-weekend">See this weekend</a>
          <a className={styles.ctaGhost} href="/plan-my-day">Plan my day</a>
        </div>
        <div className={styles.share}>
          <ShareButton url={pageShareUrl("/how-it-works")} title="How Wayfind works" text={DESCRIPTION} tone="dark" event="page_share" meta={{ surface: "how_it_works" }} />
        </div>
        <p className={styles.fine}>
          Some links earn Wayfind a commission when you book. It never changes our rankings.{" "}
          <a href="/how-wayfind-ranks">How we rank</a> · <a href="/editorial-policy">Editorial policy</a>
        </p>
      </section>
    </div>
  );
}
