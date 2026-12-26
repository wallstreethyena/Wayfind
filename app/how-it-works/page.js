// /how-it-works: the premium explainer (owner ask 2026-12-23: "a premium front
// end page with professional 3d animation explaining how gowayfind works").
//
// Owner ask 2026-12-25: "more engaging and more like in your face animation
// ... reference the most unique things about florida ... things jump out of
// the map and at you". So the page opens with "Only in Florida": six Florida
// moments, one per scroll beat, then night falls and the real Wayfind map
// lights up for the six chapters.
//
// Owner note 2026-12-26: "the graphic looks horrible and needs to look
// cinematic" (the 3D island, palms and neon pins read as toy-like). So the
// picture is now the six films themselves, full frame and letterboxed, then
// Florida at night drawn from real places (CinematicStage.js, hiwNight.js).
// No three.js and no WebGL.
//
// The words are server-rendered and complete on their own: a phone that never
// loads the picture, a reader who prefers reduced motion, a crawler and a
// screen reader all get the whole story.
//
// Every claim here must stay true of the product:
//   - merit-only ranking, money kept out of the Score: /how-wayfind-ranks;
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
import { HIW_CATEGORIES, hiwLightColor } from "../../lib/howItWorksMap.js";
import CinematicStage from "./CinematicStage";
import styles from "./cinematic.module.css";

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

// The films, one per moment, in SHOW order. Each is
// a short generated scene (Runway, made for Wayfind, so Wayfind holds the
// rights) and says so in its corner credit; none is passed off as footage of
// a real show, venue or animal. `srcPortrait` is the phone cut of the same clip.
const FILM_CREDIT = "AI generated scene";
// Where each film's subject sits in the frame (read off the poster frames), so
// a phone's tall crop keeps the rocket, the manatee or the rooster in view.
const FILM_FOCUS = {
  rocket: ["49%", "50%"],
  manatee: ["52%", "50%"],
  mermaid: ["50%", "45%"],
  gator: ["52%", "55%"],
  flamingos: ["58%", "45%"],
  keywest: ["72%", "50%"],
};
// Rendered in Runway for this page (owner approved, Dec 26, 2026) and
// encoded for the web: 1080p for big screens, 720p for phones.
const FILMS = ["rocket", "manatee", "mermaid", "gator", "flamingos", "keywest"].map((key) => ({
  key,
  src: `/how-it-works/films/${key}-1080.mp4`,
  srcPortrait: `/how-it-works/films/${key}-720.mp4`,
  poster: `/how-it-works/films/${key}-poster.jpg`,
  focus: FILM_FOCUS[key],
}));

// The chapters. They play at scroll positions 7..12, after the opening.
const SHOW_STEPS = SHOW.length + 1;
const CHAPTERS = [
  {
    n: "01",
    kicker: "Every dot is a real place",
    title: "Now meet the rest of Florida",
    body: "When the sun goes down, every point of light is a real spot on Wayfind: places to eat, things to do, beaches, nightlife, shops and hotels. More than 20,000 of them, from Pensacola to Key West. We did the work of sorting them, so you just go.",
    legend: true,
  },
  {
    n: "02",
    kicker: "Closed places come off first",
    title: "We clear out what you can't go to",
    body: "Places that have closed for good, or that we can't verify, are taken off before anything gets ranked. The red lights are real places we removed. You never waste a drive on them.",
  },
  {
    n: "03",
    kicker: "Ranked on merit",
    title: "Every place earns its Wayfind Score",
    body: "A track record built by many real visitors counts for more than a handful of perfect ratings. The brightest lights are the best scored places. Nobody can pay for a score or a spot, and commission never changes the order.",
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

// The still behind the chapters until the night map has loaded (or where it
// never does): the outline alone, no lights, because every light must be a
// real place.
function NightPoster() {
  return (
    <svg className={styles.nightPosterSvg} viewBox={`0 0 ${FLORIDA_MAP_W} ${FLORIDA_MAP_H}`} role="presentation" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid meet">
      <defs>
        <radialGradient id="hiw-night-land" cx="0.72" cy="0.55" r="0.8">
          <stop offset="0" stopColor="#151c22" />
          <stop offset="1" stopColor="#0c1116" />
        </radialGradient>
      </defs>
      <path d={FLORIDA_MAP_PATH} fill="url(#hiw-night-land)" stroke="#E9B872" strokeOpacity="0.38" strokeWidth="0.7" strokeLinejoin="round" />
    </svg>
  );
}

export default function HowItWorksPage() {
  return (
    <div className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(PAGE_LD) }} />
      <CinematicStage nightPoster={<NightPoster />} films={FILMS} credit={FILM_CREDIT}>
        <header className={styles.step} data-hiw-step="0">
          <div className={styles.card}>
            <p className={styles.slate}>How Wayfind works</p>
            <h1 className={styles.h1}><span className={styles.h1Big}>Only in Florida.</span><span className={styles.h1Sub}>And we find the best of it.</span></h1>
            <p className={styles.lede}>Rockets, gators, mermaids and sunsets that stop a whole town. Scroll through the Florida we love, then see how Wayfind ranks more than 20,000 places on merit. Nobody can pay to be on a list.</p>
            <p className={styles.scrollCue} aria-hidden="true">Scroll</p>
          </div>
        </header>
        {SHOW.map((b, i) => (
          <section key={b.key} className={styles.step} data-hiw-step={i + 1} aria-labelledby={`hiw-show-${b.key}`}>
            <div className={styles.card}>
              <p className={styles.slate}><span className={styles.slateNum}>{String(i + 1).padStart(2, "0")} / 06</span>{b.place}</p>
              <h2 id={`hiw-show-${b.key}`} className={styles.title}>{b.title}</h2>
              <p className={styles.body}>{b.body}</p>
              {b.link ? <a className={styles.textLink} href={b.link.href}>{b.link.text}</a> : null}
            </div>
          </section>
        ))}
        {CHAPTERS.map((c, i) => (
          <section key={c.n} className={styles.step} data-hiw-step={i + SHOW_STEPS} aria-labelledby={`hiw-${c.n}`}>
            <div className={styles.card}>
              <p className={styles.slate}><span className={styles.slateNum}>{c.n}</span>{c.kicker}</p>
              <h2 id={`hiw-${c.n}`} className={styles.title}>{c.title}</h2>
              <p className={styles.body}>{c.body}</p>
              {c.legend ? (
                <ul className={styles.legend} aria-label="What the colors mean">
                  {HIW_CATEGORIES.map((k, ci) => (
                    <li key={k.key}><span className={styles.swatch} style={{ background: hiwLightColor(ci) }} />{k.label}</li>
                  ))}
                </ul>
              ) : null}
              {c.cta ? <a className={styles.cta} href={c.cta.href}>{c.cta.text}</a> : null}
              {c.link ? <a className={styles.textLink} href={c.link.href}>{c.link.text}</a> : null}
            </div>
          </section>
        ))}
      </CinematicStage>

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
