// /how-it-works: the premium explainer (owner ask 2026-12-23: "a premium front
// end page with professional 3d animation explaining how gowayfind works").
//
// The words are server-rendered and complete on their own: a phone with no
// WebGL, a reader who prefers reduced motion, a crawler and a screen reader all
// get the whole story. HowItWorksStage then lays a 3D Florida built from real
// Wayfind places behind them (hiwScene.js, loaded after the page has painted).
//
// Every claim here must stay true of the product:
//   - merit-only ranking, money kept out of the Score: /how-wayfind-ranks;
//   - "more than 20,000 Florida places": wf_inventory held 21,942 live Florida
//     rows on 2026-12-23 (the live count also shows once the map loads);
//   - closed and unverifiable places removed before ranking: inventory status
//     and the exclusion flag (lib/placeFilter.js);
//   - Plan My Day book buttons: lib/plannerBookActions.js;
//   - Group Vote voters need no account: app/group-plans/GroupPlanClient.js.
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
const DESCRIPTION = "See how Wayfind turns more than 20,000 Florida places into picks you can trust: closed spots removed, every place scored on merit, and plans in one tap.";
const OG = `${SITE_URL}/api/og?t=${encodeURIComponent("How Wayfind works")}`;

export const metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}${PATH}` },
  openGraph: { title: "How Wayfind works", description: DESCRIPTION, url: `${SITE_URL}${PATH}`, siteName: "Wayfind", images: [{ url: OG, width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", title: "How Wayfind works", description: DESCRIPTION, images: [OG] },
};

const PAGE_LD = policyPageLd({ path: PATH, name: "How Wayfind works", description: DESCRIPTION });

// The chapters. `step` is the scroll position the 3D scene plays at.
const CHAPTERS = [
  {
    n: "01",
    kicker: "Every dot is a real place",
    title: "All of Florida, in one guide",
    body: "Each point of light is a real spot on Wayfind: places to eat, things to do, beaches, nightlife, shops and hotels. More than 20,000 of them, from Pensacola to Key West.",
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
    body: "A track record built by many real visitors counts for more than a handful of perfect ratings. The taller the light, the higher the score. Nobody can pay for a score or a spot, and commission never changes the order.",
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

function Poster() {
  return (
    <svg className={styles.posterSvg} viewBox={`0 0 ${FLORIDA_MAP_W} ${FLORIDA_MAP_H}`} role="presentation" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="hiw-coast" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5AB0FF" />
          <stop offset="0.55" stopColor="#3EE6C8" />
          <stop offset="1" stopColor="#FF8A3D" />
        </linearGradient>
        <radialGradient id="hiw-land" cx="0.7" cy="0.55" r="0.75">
          <stop offset="0" stopColor="#16314f" />
          <stop offset="1" stopColor="#0b1628" />
        </radialGradient>
      </defs>
      <path d={FLORIDA_MAP_PATH} fill="url(#hiw-land)" stroke="url(#hiw-coast)" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export default function HowItWorksPage() {
  return (
    <div className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(PAGE_LD) }} />
      <HowItWorksStage poster={<Poster />}>
        <header className={`${styles.step} ${styles.hero}`} data-hiw-step="0">
          <div className={styles.heroCard}>
            <p className={styles.kicker}>How Wayfind works</p>
            <h1 className={styles.h1}>We did the work.<br />You just go.</h1>
            <p className={styles.lede}>Wayfind is a free guide to Florida that ranks places on merit. Nobody can pay to be on a list or to move up one. Scroll to see how a pick gets made.</p>
            <p className={styles.scrollCue} aria-hidden="true"><span>Scroll</span><span className={styles.chevron} /></p>
          </div>
        </header>
        {CHAPTERS.map((c, i) => (
          <section key={c.n} className={styles.step} data-hiw-step={i + 1} aria-labelledby={`hiw-${c.n}`}>
            <div className={styles.card}>
              <p className={styles.kicker}><span className={styles.num}>{c.n}</span>{c.kicker}</p>
              <h2 id={`hiw-${c.n}`} className={styles.h2}>{c.title}</h2>
              <p className={styles.body}>{c.body}</p>
              {c.legend ? (
                <ul className={styles.legend} aria-label="What the colors mean">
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
