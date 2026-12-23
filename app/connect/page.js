// /connect: the public guide to the Wayfind connector (POST /api/mcp). The
// Claude directory listing points here for documentation, so every sentence must
// stay true of lib/connectorTools.js (scripts/test-claude-connector.mjs checks
// that each tool is described and the address matches).
import ReturnToWayfind from "../components/ReturnToWayfind";
import ShareButton from "../components/ShareButton";
import { SITE_URL } from "../../lib/site";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { policyPageLd } from "../../lib/brandEntity.js";
import styles from "./connect.module.css";

const TITLE = "Use Wayfind inside Claude | Florida events and places";
const DESCRIPTION = "Add Wayfind to Claude and ask what to do in Florida. Get verified events by city and date, top ranked places, and local tips. Free, with no sign in.";
const OG = `${SITE_URL}/api/og?t=${encodeURIComponent("Use Wayfind inside Claude")}`;
const CONNECTOR_URL = "https://www.gowayfind.com/api/mcp";

export const metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/connect` },
  openGraph: { title: "Use Wayfind inside Claude", description: DESCRIPTION, url: `${SITE_URL}/connect`, siteName: "Wayfind", images: [{ url: OG, width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", title: "Use Wayfind inside Claude", images: [OG] },
};

const ASKS = [
  "What’s happening in Orlando this weekend?",
  "Find free things to do near Tampa in the next 7 days.",
  "What are the best beaches near Sarasota?",
  "Where can I get good seafood in St. Petersburg?",
  "Tell me more about that event. Is there parking?",
];

const TOOLS = [
  ["find_events", "Find events", "Upcoming Florida events by city, dates, keyword or free admission."],
  ["get_event_details", "Event details", "Dates, hours, venue, cost, entry rules, parking and tips for one event."],
  ["find_places", "Find places", "Our top ranked restaurants, beaches, nightlife and things to do in a city, with the Wayfind Score."],
  ["get_place_details", "Place details", "Why go, a local tip and the best time, when we have them."],
];

const LD = policyPageLd({ path: "/connect", name: "Use Wayfind inside Claude", description: DESCRIPTION });

export default function ConnectPage() {
  return (
    <article className={`${styles.page} wf-page-canvas`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(LD) }} />
      <ReturnToWayfind />
      <h1 className={styles.h1}>Use Wayfind inside Claude</h1>
      <p id="policy-summary" className={styles.lede}>Ask Claude what to do in Florida and get real answers from Wayfind: events we checked, places we ranked, and a link to each one. It is free and you do not sign in to Wayfind.</p>
      <div className={styles.share}><ShareButton url={pageShareUrl("/connect")} title="Use Wayfind inside Claude" text={DESCRIPTION} tone="dark" event="page_share" meta={{ surface: "connect" }} /></div>

      <h2 className={styles.h2}>Add it in a minute</h2>
      <ol className={styles.steps}>
        <li>On a computer, open Claude and choose <b>Plugins</b>.</li>
        <li>Choose <b>Add</b>, then <b>Add custom connector</b>.</li>
        <li>Name it <b>Wayfind</b> and paste this address:<code className={styles.code}>{CONNECTOR_URL}</code></li>
        <li>Save it, then ask Claude a question about Florida, on your computer or your phone.</li>
      </ol>

      <h2 className={styles.h2}>Try asking</h2>
      <ul className={styles.asks}>{ASKS.map((q) => <li key={q}>{q}</li>)}</ul>

      <h2 className={styles.h2}>What it can do</h2>
      <dl className={styles.tools}>
        {TOOLS.map(([name, label, what]) => <div key={name} data-connector-tool={name}><dt>{label}</dt><dd>{what}</dd></div>)}
      </dl>
      <p className={styles.p}>It only looks things up. It cannot book, buy, post or change anything.</p>

      <h2 className={styles.h2}>What we see</h2>
      <p className={styles.p}>Claude sends us what a lookup needs, such as a city and dates. We answer and do not store it. We never receive your conversation. Read our <a href="/privacy">privacy page</a>.</p>

      <h2 className={styles.h2}>How places are ranked</h2>
      <p className={styles.p}>By the Wayfind Score, our own opinion. Nobody can pay to be listed or moved up. See <a href="/how-wayfind-ranks">how Wayfind ranks</a>.</p>

      <h2 className={styles.h2}>If something looks off</h2>
      <ul className={styles.list}>
        <li><b>No events found:</b> try more days, a bigger city nearby, or fewer words.</li>
        <li><b>City not covered:</b> Claude will get a list of cities we rank. Events cover the whole state.</li>
        <li><b>Not connecting:</b> check that the address matches the one above exactly.</li>
        <li><b>Before you go:</b> times can change, so open the event link to confirm.</li>
      </ul>
      <p className={styles.p}>Need help or found a mistake? Email <a href="mailto:hello@gowayfind.com">hello@gowayfind.com</a>.</p>
      <p className={styles.fine}>Wayfind is run by WAYFIND LLC. Claude is a product of Anthropic, which does not run or endorse Wayfind.</p>
    </article>
  );
}
