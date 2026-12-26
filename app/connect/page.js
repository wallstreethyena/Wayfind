// /connect: the public guide to the Wayfind connector (POST /api/mcp). Directory
// listings for Claude, ChatGPT and Grok point here, so every sentence must stay
// true of lib/connectorTools.js (scripts/test-claude-connector.mjs checks that
// each tool is described and the address matches).
import ReturnToWayfind from "../components/ReturnToWayfind";
import ShareButton from "../components/ShareButton";
import { SITE_URL } from "../../lib/site";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { policyPageLd } from "../../lib/brandEntity.js";
import styles from "./connect.module.css";

const TITLE = "Use Wayfind in Claude, ChatGPT or Grok | Florida events and places";
const DESCRIPTION = "Add Wayfind to Claude, ChatGPT or Grok and ask what to do in Florida. Get verified events by city and date, top ranked places, local guides, and links to book tickets, tours and stays. Free, with no sign in.";
const OG = `${SITE_URL}/api/og?t=${encodeURIComponent("Use Wayfind in Claude, ChatGPT or Grok")}`;
const CONNECTOR_URL = "https://www.gowayfind.com/api/mcp";

export const metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/connect` },
  openGraph: { title: "Use Wayfind in Claude, ChatGPT or Grok", description: DESCRIPTION, url: `${SITE_URL}/connect`, siteName: "Wayfind", images: [{ url: OG, width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", title: "Use Wayfind in Claude, ChatGPT or Grok", images: [OG] },
};

const ASKS = [
  "What’s happening in Orlando this weekend?",
  "Find free things to do near Tampa in the next 7 days.",
  "What are the best beaches near Sarasota?",
  "Where can I get good seafood in St. Petersburg?",
  "Tell me more about that event. Is there parking?",
  "Where should we stay in Siesta Key from March 6 to 9?",
  "Is there a Wayfind guide to swimming with manatees?",
];

const TOOLS = [
  ["find_things_to_do", "Find things to do", "Ranked places in a Florida city or area, with optional date, category or vibe."],
  ["find_events", "Find events", "Upcoming Florida events by city, dates, keyword or free admission."],
  ["get_event_details", "Event details", "Dates, hours, venue, cost, entry rules, parking and tips for one event."],
  ["find_places", "Find places", "Our top ranked restaurants, beaches, nightlife and things to do in a city, with the Wayfind Score."],
  ["get_place_details", "Place details", "Why go, a local tip and the best time, when we have them."],
  ["find_stays", "Find stays", "Hotels for your nights, and vacation homes where we cover the area."],
  ["find_guides", "Find guides", "Our written Florida guides and holiday pages on a topic or city."],
];
const CARD_URL = "https://www.gowayfind.com/.well-known/mcp.json";

const LD = policyPageLd({ path: "/connect", name: "Use Wayfind in Claude, ChatGPT or Grok", description: DESCRIPTION });

export default function ConnectPage() {
  return (
    <article className={`${styles.page} wf-page-canvas`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(LD) }} />
      <ReturnToWayfind />
      <h1 className={styles.h1}>Use Wayfind in Claude, ChatGPT or Grok</h1>
      <p id="policy-summary" className={styles.lede}>Ask an assistant what to do in Florida and get real answers from Wayfind: events we checked, places we ranked, and a link to each one. It is free and you do not sign in to Wayfind.</p>
      <div className={styles.share}><ShareButton url={pageShareUrl("/connect")} title="Use Wayfind in Claude, ChatGPT or Grok" text={DESCRIPTION} tone="dark" event="page_share" meta={{ surface: "connect" }} /></div>

      <h2 className={styles.h2}>Add it in a minute</h2>
      <p className={styles.p}>Each assistant has its own address, so we can tell which one is sending people our way. Paste the one for your assistant into its connector or MCP settings:</p>
      <ol className={styles.steps}>
        <li><b>Claude:</b> open Claude on the web or the desktop app and go to <b>Customize</b>, then <b>Connectors</b>. Choose <b>Add custom connector</b>, name it <b>Wayfind</b>, paste this address, then choose <b>Add</b>.<code className={styles.code}>{CONNECTOR_URL}?src=claude</code></li>
        <li><b>ChatGPT:</b> in developer mode, add a custom connector or app with this address. No Wayfind login is required.<code className={styles.code}>{CONNECTOR_URL}?src=chatgpt</code></li>
        <li><b>Grok:</b> add a remote MCP connector with this address. No Wayfind login is required.<code className={styles.code}>{CONNECTOR_URL}?src=grok</code></li>
        <li>Save it, then ask a question about Florida.</li>
      </ol>
      <p className={styles.p}>On a Claude Team or Enterprise plan, an owner adds it once in <b>Organization settings</b>, then <b>Connectors</b>, and everyone else connects it from <b>Customize</b>. The free plan allows one custom connector.</p>

      <h2 className={styles.h2}>Try asking</h2>
      <ul className={styles.asks}>{ASKS.map((q) => <li key={q}>{q}</li>)}</ul>

      <h2 className={styles.h2}>What it can do</h2>
      <dl className={styles.tools}>
        {TOOLS.map(([name, label, what]) => <div key={name} data-connector-tool={name}><dt>{label}</dt><dd>{what}</dd></div>)}
      </dl>
      <p className={styles.p}>It only looks things up. It cannot book, buy, post or change anything for you. When an event has tickets, a place has a verified tour, or you ask about a stay, the answer includes a link where you can book it yourself.</p>
      <p className={styles.p}>Once it is added, the assistant can use it when you ask about Florida. You can also say “use Wayfind” in your question.</p>

      <h2 className={styles.h2}>What we see</h2>
      <p className={styles.p}>The assistant sends us what a lookup needs, such as a city and dates. We answer and do not store it. We never receive your conversation. Read our <a href="/privacy">privacy page</a>.</p>

      <h2 className={styles.h2}>How places are ranked</h2>
      <p className={styles.p}>By the Wayfind Score, our own opinion. Nobody can pay to be listed or moved up. Booking links go through Wayfind, and we may earn a commission when you book. That never changes what is listed or its order. See <a href="/how-wayfind-ranks">how Wayfind ranks</a>.</p>

      <h2 className={styles.h2}>If something looks off</h2>
      <ul className={styles.list}>
        <li><b>No events found:</b> try more days, a bigger city nearby, or fewer words.</li>
        <li><b>City not covered:</b> the assistant will get a list of cities we rank. Events cover the whole state.</li>
        <li><b>Not connecting:</b> check that the address matches the one above exactly.</li>
        <li><b>Before you go:</b> times can change, so open the event link to confirm.</li>
      </ul>
      <h2 className={styles.h2}>For developers</h2>
      <p className={styles.p}>A remote MCP server over Streamable HTTP at <code className={styles.inline}>{CONNECTOR_URL}</code>, read only, no sign in. Its public card, with every tool, is at <a href={CARD_URL}>{CARD_URL.replace("https://", "")}</a>.</p>
      <p className={styles.p}>Need help or found a mistake? See <a href="/support">support</a> or email <a href="mailto:hello@gowayfind.com">hello@gowayfind.com</a>.</p>
      <p className={styles.fine}>Wayfind is run by WAYFIND LLC. Claude, ChatGPT and Grok are products of their own companies, which do not run or endorse Wayfind.</p>
    </article>
  );
}
