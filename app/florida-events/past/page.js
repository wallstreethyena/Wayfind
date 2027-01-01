import { undatedChanges } from "../../../lib/pastEventCalendar";
import { archiveMetadata, ArchiveFrame, Listing } from "./Archive";
import styles from "./archive.module.css";

export const metadata = { ...archiveMetadata(), robots: { index: false, follow: true } };

export default function PastEvents() {
  return <ArchiveFrame>
    <h2>Changes without a published date</h2>
    <ul className={styles.list}>
      {undatedChanges.map(row => <Listing key={row.slug} row={row} />)}
    </ul>
    <h2>Looking for a past guide?</h2>
    <p><a href="/guides/past">Browse past Wayfind guides</a> for seasonal roundups and previous editions.</p>
  </ArchiveFrame>;
}
