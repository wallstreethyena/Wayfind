import { SITE_URL } from "../../../lib/site";
import ShareButton from "../../components/ShareButton";
import PressCopySnippet from "../../components/PressCopySnippet";
import CommerceClickBeacon from "../../components/CommerceClickBeacon";
import { pageShareUrl } from "../../../lib/pageShareUrl";
import { lightsIndexData } from "../../../lib/lightsIndexData";
import {
  LIGHTS_INDEX_CSV_PATH, LIGHTS_INDEX_JSON_PATH, LIGHTS_INDEX_PATH, LIGHTS_INDEX_PUBLISHED, LIGHTS_INDEX_TITLE,
  formatLabel, lightsIndexSchema, reportDayLabel, reportLongDate, reportShortDay,
} from "../../../lib/lightsIndex";
import { HOLIDAY_REPORT_PATH, HOLIDAY_REPORT_TITLE } from "../../../lib/holidayReport";
import { buildReportCitationCard } from "../../../lib/pressResource";
import styles from "./lights.module.css";

// 2026-12-04 (owner: "So why don't we do that?"): the Florida Holiday Lights
// Index, original numbers built only from Wayfind's own verified listings, for
// reporters, bloggers and Google to cite. Every number is computed per request
// from the cached Christmas collection read by lib/lightsIndex.js; nothing is
// typed in by hand. A build time read is a skip, so it renders at request time.
export const dynamic = "force-dynamic";

const URL_ = SITE_URL + LIGHTS_INDEX_PATH;
const title = LIGHTS_INDEX_TITLE;
const description = "Every Florida holiday light display Wayfind tracks, ranked by run length with free counts, drive thru totals and busiest nights. Updated daily.";
const OG_URL = SITE_URL + "/api/og?t=" + encodeURIComponent(title);

export const metadata = {
  title: title + ": Ranked Data | Wayfind",
  description,
  alternates: { canonical: URL_ },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  openGraph: { title, description, url: URL_, type: "article", siteName: "Wayfind", publishedTime: LIGHTS_INDEX_PUBLISHED, images: [{ url: OG_URL, width: 1200, height: 630, alt: title }] },
  twitter: { card: "summary_large_image", title, description, images: [OG_URL] },
};

const BULBS = [["#ff4d5e", "rgba(255,77,94,.7)"], ["#F5C451", "rgba(245,196,81,.7)"], ["#4ade80", "rgba(74,222,128,.6)"], ["#60a5fa", "rgba(96,165,250,.65)"], ["#f472b6", "rgba(244,114,182,.6)"]];
function BulbStrip() {
  return <ul className={styles.bulbs} aria-hidden="true">
    {Array.from({ length: 20 }, (_, i) => {
      const [c, g] = BULBS[i % BULBS.length];
      return <li key={i} className={styles.bulb} style={{ "--c": c, "--g": g, "--d": `${(i * 0.37) % 3}s` }} />;
    })}
  </ul>;
}

function Bars({ items, labelOf, valueOf, max, label }) {
  const top = Math.max(1, max ?? Math.max(...items.map(valueOf)));
  return <ul className={styles.bars} aria-label={label}>
    {items.map((it) => {
      const v = valueOf(it);
      return <li className={styles.bar} key={labelOf(it)}>
        <span className={styles.barLabel}>{labelOf(it)}</span>
        <span className={styles.barTrack}>
          <span className={styles.barFill} style={{ width: `${Math.max(1, (v / top) * 82)}%` }} aria-hidden="true" />
          <span className={styles.barValue}>{v}</span>
        </span>
      </li>;
    })}
  </ul>;
}

function NightChart({ daily, busiest }) {
  const n = daily.length;
  if (!n || !busiest.length) return null;
  const max = Math.max(1, ...daily.map((d) => d.count));
  const cols = { gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` };
  const isSat = (day) => new Date(day + "T12:00:00Z").getUTCDay() === 6;
  const tops = new Set(busiest.map((d) => d.day));
  return <figure style={{ margin: 0 }}>
    <div className={styles.dayChart} style={cols} role="img" aria-label={`Light displays open each night from ${reportShortDay(daily[0].day)} to ${reportShortDay(daily[n - 1].day)}. The busiest ${busiest.length > 1 ? "nights are " + busiest.map((d) => reportDayLabel(d.day)).join(" and ") : "night is " + reportDayLabel(busiest[0].day)} with ${busiest[0].count}.`}>
      {daily.map((d) => <span key={d.day} title={`${reportDayLabel(d.day)}: ${d.count}`}
        className={`${styles.dayCol} ${tops.has(d.day) ? styles.dayColTop : isSat(d.day) ? styles.dayColSat : ""}`}
        style={{ height: `${Math.max(1, (d.count / max) * 100)}%` }} />)}
    </div>
    <div className={styles.dayTicks} style={cols} aria-hidden="true">
      {daily.map((d) => <span key={d.day} className={styles.dayTick}>{isSat(d.day) ? reportShortDay(d.day) : ""}</span>)}
    </div>
    <ul className={styles.legend}>
      <li><span className={styles.swatch} style={{ background: "#F5C451" }} />Busiest night</li>
      <li><span className={styles.swatch} style={{ background: "#e8a87c" }} />Saturday</li>
      <li><span className={styles.swatch} style={{ background: "rgba(255,236,220,.28)" }} />Other nights</li>
    </ul>
  </figure>;
}

const seasonText = (r) => {
  if (r.season_undated) return "2026 season confirmed, dates not announced yet";
  if (!r.start_date) return "Dates not announced";
  if (!r.end_date) return `Opens ${reportShortDay(r.start_date)}, closing date not announced`;
  return r.start_date === r.end_date ? reportDayLabel(r.start_date) : `${reportShortDay(r.start_date)} to ${reportShortDay(r.end_date)}`;
};

function TicketButton({ ticket, name }) {
  if (!ticket) return null;
  const affiliate = ticket.kind === "affiliate";
  return <a className={styles.buy} href={ticket.href} target="_blank" rel={affiliate ? "sponsored nofollow noopener" : "nofollow noopener"}
    aria-label={`${ticket.label} for ${name}`}>
    <span>{ticket.label} ↗</span>
    {ticket.via ? <span className={styles.buyVia}>{ticket.via}</span> : null}
  </a>;
}

function RankCard({ row, ticket }) {
  return <li className={styles.rankCard} id={"rank-" + row.id}>
    <span className={styles.rankNum} aria-label={"Rank " + row.rank}>{row.rank}</span>
    <div className={styles.rankBody}>
      <h3 className={styles.rankName}>{row.detailHref ? <a href={row.detailHref}>{row.name}</a> : row.name}</h3>
      <p className={styles.rankWhere}>{row.city}{row.region ? ` · ${row.region}` : ""}</p>
      <ul className={styles.chips}>
        <li className={`${styles.chip} ${row.price_kind === "free" ? styles.chipFree : ""}`}>{row.price}</li>
        {row.formats.map((f) => <li key={f} className={styles.chip}>{formatLabel(f)}</li>)}
        {row.family ? <li className={styles.chip}>Family friendly</li> : null}
      </ul>
      <p className={styles.rankSeason}>{seasonText(row)} · <strong>{row.days} {row.days === 1 ? "day" : "days"}</strong></p>
      {row.select_nights ? <p className={styles.rankNote}>Open select nights only, so check the organizer&rsquo;s calendar.</p> : null}
      {(ticket || row.detailHref) ? <div className={styles.rankActions}>
        <TicketButton ticket={ticket} name={row.name} />
        {row.detailHref ? <a className={styles.more} href={row.detailHref}>Times, parking and details</a> : null}
      </div> : null}
    </div>
  </li>;
}

export default async function Page() {
  const data = await lightsIndexData();
  const asOf = reportLongDate(data.today);
  const header = <>
    <p className={styles.crumbs}><a href="/christmas-in-florida">Christmas in Florida</a></p>
    <p className={styles.eyebrow}>Wayfind original data</p>
    <h1 className={styles.title}>Florida Holiday <span className={styles.titleAccent}>Lights Index</span> 2026</h1>
    <p className={styles.lede}>Every holiday light display in Florida that Wayfind tracks, counted and ranked by how long it runs. Free or ticketed, drive thru or on foot, where they are and the busiest nights to go. Built from Wayfind&rsquo;s own verified listings.</p>
    <p className={styles.meta}>Data as of <strong>{asOf}</strong>. Updated daily. Published {reportLongDate(LIGHTS_INDEX_PUBLISHED)}.</p>
    <BulbStrip />
  </>;
  if (!data.ok) {
    return <main className={styles.page} data-lights-index="">
      {header}
      <p className={styles.notice}>The live numbers are refreshing right now. Please check back in a few minutes. Every light show is on <a className={styles.inline} href="/christmas-in-florida?category=lights">Christmas in Florida</a>.</p>
    </main>;
  }
  const m = data.model;
  const tickets = data.tickets;
  const schema = lightsIndexSchema(m, { siteUrl: SITE_URL, description });
  const citeText = `Wayfind, "${title}," gowayfind.com${LIGHTS_INDEX_PATH}, data as of ${asOf}.`;
  const citeCard = buildReportCitationCard("lights", m, { siteUrl: SITE_URL, today: data.today });
  const pctOf = (n) => (m.total ? Math.round((n / m.total) * 100) : 0);
  const leader = m.top[0] || null;
  const topTen = m.ranking.filter((r) => r.rank != null && r.rank <= 10);
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
    <CommerceClickBeacon surface="lights_index" />
    <main className={styles.page} data-lights-index="">
      {header}
      <div className={styles.actions}>
        <ShareButton url={pageShareUrl("/reports/florida-holiday-lights-index-2026")} title={title} text={description} tone="dark" event="page_share" meta={{ surface: "lights_index" }} />
        <a className={styles.button} href={LIGHTS_INDEX_CSV_PATH} download>Download CSV</a>
        <a className={styles.button} href={LIGHTS_INDEX_JSON_PATH} target="_blank" rel="noopener">JSON data</a>
        <a className={styles.button} href="#cite">Cite this dataset</a>
        <a className={styles.button} href="#index">See the ranking</a>
      </div>

      <ul className={styles.stats} aria-label="The Index at a glance">
        <li className={styles.stat}><span className={styles.statValue}>{m.total}</span><span className={styles.statLabel}>light displays open or opening through {reportShortDay(m.seasonEnd)}</span></li>
        {m.freeShareOfPriced != null ? <li className={styles.stat}><span className={styles.statValue}>{m.freeShareOfPriced}%</span><span className={styles.statLabel}>of displays with a published price are free</span></li> : null}
        {leader ? <li className={styles.stat}><span className={styles.statValue}>{leader.days}</span><span className={styles.statLabel}>days, the longest published season</span></li> : null}
        <li className={styles.stat}><span className={styles.statValue}>{m.intoJanuary}</span><span className={styles.statLabel}>displays still open in January 2027</span></li>
      </ul>

      <section className={styles.section} id="findings" aria-labelledby="findings-h">
        <h2 id="findings-h">Key findings</h2>
        <p className={styles.sub}>Each line is computed from the listings below and can be quoted with the citation at the end of this page.</p>
        <ol className={styles.findings}>{m.findings.map((f) => <li className={styles.finding} id={"finding-" + f.id} key={f.id}>{f.text}</li>)}</ol>
      </section>

      <section className={styles.section} id="index" aria-labelledby="index-h">
        <h2 id="index-h">The Index: Florida&rsquo;s longest running light displays</h2>
        <p className={styles.sub}>Ranked by season length, the days from a display&rsquo;s first to its last announced date. Displays that run the same number of days share a rank. This is a measure of how long you have to go, not a quality score, and no display pays for its place.</p>
        <ol className={styles.rankList} aria-label="Top ranked Florida light displays">
          {topTen.map((row) => <RankCard key={row.id} row={row} ticket={tickets.get(row.id) || null} />)}
        </ol>
        <details className={styles.details}>
          <summary>See all {m.total} light displays</summary>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead><tr><th scope="col" className={styles.num}>Rank</th><th scope="col">Display</th><th scope="col" className={styles.hideSm}>Season</th><th scope="col" className={styles.num}>Days</th><th scope="col">Price</th></tr></thead>
              <tbody>{m.ranking.map((r) => <tr key={r.id}>
                <td className={styles.num}>{r.rank ?? "Not ranked"}</td>
                <td>{r.detailHref ? <a href={r.detailHref}>{r.name}</a> : r.name}<br /><span className={styles.muted}>{r.city}</span></td>
                <td className={styles.hideSm}>{seasonText(r)}</td>
                <td className={styles.num}>{r.days ?? "Not announced"}</td>
                <td>{r.price}</td>
              </tr>)}</tbody>
            </table>
          </div>
        </details>
      </section>

      {m.freePicks.length ? <section className={styles.section} id="free" aria-labelledby="free-h">
        <h2 id="free-h">Free light displays with the longest seasons</h2>
        <p className={styles.sub}>The organizer says these are free to see. Parking, rides and extras can still cost money.</p>
        <Bars items={m.freePicks} labelOf={(r) => `${r.name}, ${r.city}`} valueOf={(r) => r.days} label="Free Florida light displays by season length in days" />
        <p className={styles.barNote}>Days from first to last announced date.</p>
      </section> : null}

      {m.busiestDays.length ? <section className={styles.section} id="nights" aria-labelledby="nights-h">
        <h2 id="nights-h">The busiest nights for lights</h2>
        <p className={styles.sub}>Light displays open each night through {reportShortDay(m.seasonEnd)}, counting only displays whose schedule confirms that night.</p>
        <NightChart daily={m.daily} busiest={m.busiestDays} />
        <details className={styles.details}>
          <summary>See every night</summary>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead><tr><th scope="col">Night</th><th scope="col" className={styles.num}>Displays open</th></tr></thead>
              <tbody>{m.daily.map((d) => <tr key={d.day}><td>{reportDayLabel(d.day)}</td><td className={styles.num}>{d.count}</td></tr>)}</tbody>
            </table>
          </div>
        </details>
      </section> : null}

      <section className={styles.section} id="dates" aria-labelledby="dates-h">
        <h2 id="dates-h">Key dates</h2>
        <ul className={styles.dates}>
          {m.earliestOpen ? <li className={styles.date}><span className={styles.dateValue}>{reportShortDay(m.earliestOpen)}</span><span className={styles.dateLabel}>earliest opening of any display still on this season</span></li> : null}
          {m.latestClose ? <li className={styles.date}><span className={styles.dateValue}>{reportShortDay(m.latestClose)}</span><span className={styles.dateLabel}>last closing date{m.latestClosers.length ? `: ${m.latestClosers.slice(0, 3).join(", ")}${m.latestClosers.length > 3 ? ` and ${m.latestClosers.length - 3} more` : ""}` : ""}</span></li> : null}
          {m.christmasEve != null ? <li className={styles.date}><span className={styles.dateValue}>{m.christmasEve}</span><span className={styles.dateLabel}>displays with a confirmed opening on Christmas Eve</span></li> : null}
          {m.christmasDay != null ? <li className={styles.date}><span className={styles.dateValue}>{m.christmasDay}</span><span className={styles.dateLabel}>displays with a confirmed opening on Christmas Day</span></li> : null}
          {m.newYearsEve != null ? <li className={styles.date}><span className={styles.dateValue}>{m.newYearsEve}</span><span className={styles.dateLabel}>displays with a confirmed opening on New Year&rsquo;s Eve</span></li> : null}
          <li className={styles.date}><span className={styles.dateValue}>{m.closeByChristmas}</span><span className={styles.dateLabel}>displays that close on or before Christmas Day</span></li>
        </ul>
      </section>

      <section className={styles.section} id="where" aria-labelledby="where-h">
        <h2 id="where-h">Where the lights are</h2>
        <p className={styles.sub}>Light displays by region and by city. {m.cityCount} Florida cities and towns have at least one.</p>
        <div className={styles.grid2}>
          <div><h3>By region</h3><Bars items={m.regions} labelOf={(r) => r.name} valueOf={(r) => r.count} label="Light displays by Florida region" /></div>
          <div><h3>Top 10 cities</h3><Bars items={m.topCities} labelOf={(c) => c.city} valueOf={(c) => c.count} label="Light displays in the top 10 cities" /></div>
        </div>
        <details className={styles.details}>
          <summary>See every city</summary>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead><tr><th scope="col">City</th><th scope="col" className={styles.num}>Displays</th></tr></thead>
              <tbody>{m.cities.map((c) => <tr key={c.city}><td>{c.city}</td><td className={styles.num}>{c.count}</td></tr>)}</tbody>
            </table>
          </div>
        </details>
      </section>

      {m.formats.length ? <section className={styles.section} id="formats" aria-labelledby="formats-h">
        <h2 id="formats-h">How you see them</h2>
        <p className={styles.sub}>A display can fit more than one format, so these numbers add up to more than {m.total}. Zoos are counted from the venue name.</p>
        <Bars items={m.formats} labelOf={(f) => f.label} valueOf={(f) => f.count} max={m.total} label="Light displays by format" />
      </section> : null}

      <section className={styles.section} id="price" aria-labelledby="price-h">
        <h2 id="price-h">Free, ticketed or not announced</h2>
        <p className={styles.sub}>What organizers have published about admission. A display is free only when the organizer says so.</p>
        <div className={styles.split} role="img" aria-label={`${m.free} free, ${m.paid} ticketed, ${m.unannounced} with no price announced`}>
          <span className={styles.free} style={{ width: pctOf(m.free) + "%" }} />
          <span className={styles.paid} style={{ width: pctOf(m.paid) + "%" }} />
          <span className={styles.unknown} style={{ width: pctOf(m.unannounced) + "%" }} />
        </div>
        <ul className={styles.legend}>
          <li><span className={`${styles.swatch} ${styles.free}`} />Free: {m.free} ({pctOf(m.free)}%)</li>
          <li><span className={`${styles.swatch} ${styles.paid}`} />Ticketed: {m.paid} ({pctOf(m.paid)}%)</li>
          <li><span className={`${styles.swatch} ${styles.unknown}`} />No price announced: {m.unannounced} ({pctOf(m.unannounced)}%)</li>
        </ul>
        <p className={styles.barNote}>{m.family} displays ({m.familyShare}%) are marked family friendly by their organizers.</p>
      </section>

      {data.tours.length ? <section className={styles.section} id="tours" aria-labelledby="tours-h">
        <h2 id="tours-h">Guided light tours you can book</h2>
        <p className={styles.sub}>Tours that take you to see the lights. They are bookable tours, not displays, so they are not counted in the Index.</p>
        <ul className={styles.tours}>
          {data.tours.map((t) => <li className={styles.tour} key={t.id}>
            <div><p className={styles.tourName}>{t.name}</p><p className={styles.tourMeta}>{t.city}{t.price ? ` · from ${t.price}` : ""}</p></div>
            <a className={styles.buy} href={t.href} target="_blank" rel="sponsored nofollow noopener" aria-label={"Book " + t.name}><span>Book tour ↗</span><span className={styles.buyVia}>Tickets at Viator</span></a>
          </li>)}
        </ul>
      </section> : null}

      <section className={styles.section} id="cite" aria-labelledby="cite-h">
        <h2 id="cite-h">Cite this Florida dataset</h2>
        <PressCopySnippet
          id={citeCard.id}
          audience={citeCard.audience}
          title={citeCard.title}
          description={citeCard.description}
          html={citeCard.html}
          plainText={citeCard.plainText}
          csvHref={citeCard.csvPath}
          jsonHref={citeCard.jsonPath}
          tone="festive"
        />
        <p className={styles.cite} style={{ marginTop: 14 }}>{citeText}</p>
        <p className={styles.barNote}>Please link to this page. Numbers change as organizers announce dates, so include the date. Ready to copy HTML citations, event updates, and brand logos live on our <a className={styles.inline} href="/press">press and local organizer page</a>, or browse all datasets in the <a className={styles.inline} href="/reports">Florida Data Reports hub</a>. Questions about the data: <a className={styles.inline} href="mailto:hello@gowayfind.com">hello@gowayfind.com</a>.</p>
      </section>

      <section className={`${styles.section} ${styles.prose}`} id="method" aria-labelledby="method-h">
        <h2 id="method-h">How we counted and ranked</h2>
        <ul>
          <li><strong>Source:</strong> Wayfind&rsquo;s own Florida holiday listings, the same collection shown on <a href="/christmas-in-florida">Christmas in Florida</a>. Every listing carries a verified source for its 2026 dates, and traditions not yet confirmed for 2026 are left out.</li>
          <li><strong>What counts as a light display:</strong> a listing in the collection&rsquo;s Light displays or Drive thru lights type, such as garden light walks, zoo lights, drive thru shows, downtown and waterfront displays, theme park light shows and light cruises. Each display is counted once, however many nights it runs. Bookable third party tours are listed separately and not counted.</li>
          <li><strong>Date range:</strong> displays open on or after {asOf} through {reportLongDate(m.seasonEnd)}. Displays that already closed are not counted, so the total moves as the season goes on.</li>
          <li><strong>Ranking:</strong> season length, the number of calendar days from the first to the last date the organizer announced, both days included. Some displays open select nights only, so a long season does not mean every night. Displays with no announced closing date ({m.closingUnannounced}) or no announced dates ({m.undated}) are listed but not ranked.</li>
          <li><strong>Nights:</strong> a display counts toward a night only when its schedule confirms that night.</li>
          <li><strong>Price:</strong> free and ticketed come from the organizer. Dollar amounts are not compared here because organizers price differently (per car, per person, by age and by night). Each display&rsquo;s own page shows what its organizer publishes.</li>
          <li><strong>Not included:</strong> comparisons with past years or which displays are new this year. Wayfind has no comparable count from an earlier season, so the Index makes no year over year claim.</li>
        </ul>
        <p>Wayfind ranks and lists on merit and never for money. Ticket buttons appear only where an official seller or approved partner has tickets, and never change a rank. See <a href="/how-wayfind-ranks">how Wayfind ranks</a> and our <a href="/editorial-policy">editorial policy</a>.</p>
      </section>

      <section className={styles.section} id="more" aria-labelledby="more-h">
        <h2 id="more-h">Plan your holidays</h2>
        <ul className={styles.links}>
          <li><a href="/christmas-in-florida?category=lights">Every Florida light show on Christmas in Florida</a></li>
          <li><a href="/christmas-in-florida/light-shows">Christmas light shows in Florida, by region</a></li>
          <li><a href="/christmas-in-florida/zoo-lights">Zoo lights in Florida</a></li>
          <li><a href={HOLIDAY_REPORT_PATH}>{HOLIDAY_REPORT_TITLE}: every holiday event by the numbers</a></li>
          <li><a href="/new-years-in-florida">New Year&rsquo;s Eve in Florida 2026</a></li>
        </ul>
      </section>
    </main>
  </>;
}
