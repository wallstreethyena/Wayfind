import ShareButton from "../../components/ShareButton";
import { archiveMonth, archiveRoot, periods } from "../../../lib/pastEventCalendar";
import { SITE_URL } from "../../../lib/site";
import styles from "./archive.module.css";

// A navigation aid, like the month selector on a calendar. The original
// details keep their own URLs and search policy. This is not a new event feed.
export function archiveMetadata(period) {
  const month = archiveMonth(period);
  return {
    title: month ? "Past Florida events by city, " + month + " | Wayfind" : "Florida event archive, August to December 2026 | Wayfind",
    description: month
      ? "Look up past Florida events listed for " + month + " by city and original start date. Check each listing for cancellations or changes."
      : "Find a past Florida festival, concert or community event by its original month and city. Look up date changes or return to upcoming Florida events.",
    alternates: { canonical: SITE_URL + archiveRoot + (month ? "/" + period : "") },
  };
}

export function ArchiveFrame({ period, children }) {
  const month = archiveMonth(period);
  const shareUrl = SITE_URL + archiveRoot + (month ? "/" + period : "");
  return (
    <main className={styles.page}>
      <div className={styles.heading}>
        <a href="/florida-events">‹ Upcoming Florida events</a>
        <ShareButton url={shareUrl} title={archiveMetadata(period).title} tone="dark" label="Share" />
      </div>
      <h1>{month ? "Florida events in " + month : "Past Florida events"}</h1>
      <p>{month
        ? "These listings are past. Dates show the original start, including for events that changed. Check the listing for the full schedule."
        : "Looking for a show you went to or a festival you missed? Choose the month it was due to start, then find the city. These dates are from 2026."}</p>
      <nav aria-label="Past events by month" className={styles.months}>
        {month && <a href={archiveRoot}>Archive</a>}
        {periods.map(p => <a key={p} href={archiveRoot + "/" + p} aria-current={period === p ? "page" : undefined}>{archiveMonth(p)}</a>)}
      </nav>
      {children}
      <p>Planning a new trip? <a href="/florida-events">See upcoming Florida events</a>.</p>
    </main>
  );
}

export function Listing({ row }) {
  return <li className={styles.row}>
    {row.start ? <time dateTime={row.start}>{row.dateLabel}</time> : <span>{row.city}</span>}
    <div>
      <a href={"/florida-events/" + row.slug}>{row.name}</a>
      {row.status && <strong> · {row.status === "postponed" ? "Postponed" : "Cancelled"}</strong>}
    </div>
  </li>;
}
