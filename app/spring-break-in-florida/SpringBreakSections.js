// The category sections of /spring-break-in-florida (owner 2026-12-16): the
// ten iconic spring break categories plus Spring break parties and Festivals
// and parades. Every card is the Christmas page's standard listing card
// (<TicketCard>, photo on top, one big button); rows come from
// lib/springBreakCategories.js. An event with no licensed photo is listed by
// name and date under the cards instead of drawing an empty photo box.
import { TicketCard } from "../components/ChristmasTicketCard";
import { SPRING_BREAK_SURFACE } from "../../lib/springBreak";
import styles from "./experience.module.css";

const CHROME = { eventPage: "Event page" };
const SHARE_PATH = "https://www.gowayfind.com/spring-break-in-florida";

export function SpringBreakCategoryNav({ sections }) {
  return (
    <nav className={styles.catNav} id="sb-categories" aria-label="Spring break categories" data-holiday-jump-target="" data-sb-categories="">
      <ul>
        {sections.map((s) => <li key={s.id}><a href={"#sb-" + s.id}>{s.title}</a></li>)}
      </ul>
    </nav>
  );
}

export default function SpringBreakSections({ sections, stay = null }) {
  return (
    <div data-sb-sections="">
      {sections.map((section, index) => (
        <section key={section.id} id={"sb-" + section.id} className={styles.section} aria-labelledby={"sb-h-" + section.id} data-sb-section={section.id}>
          <div className={styles.sectionHead}>
            <span className={styles.num} aria-hidden="true">{index + 1}</span>
            <h2 id={"sb-h-" + section.id}>{section.title}</h2>
          </div>
          <p className={styles.line}>{section.line}</p>
          {section.stay ? stay : null}
          {section.rows?.length ? (
            <div className="xm-grid">
              {section.rows.map((row, i) => (
                <TicketCard key={row.id} row={row} chrome={CHROME} idPrefix="sbc-" headingLevel={3}
                  surface={SPRING_BREAK_SURFACE} sharePath={SHARE_PATH} priority={index === 0 && i === 0} />
              ))}
            </div>
          ) : null}
          {section.more?.length ? (
            <div className={styles.more} data-sb-more={section.id}>
              <h3>{section.rows?.length ? "More dates" : "On the 2027 calendar"}</h3>
              <ul>
                {section.more.map((ev) => (
                  <li key={ev.id}>
                    {ev.href ? <a href={ev.href}>{ev.name}</a> : <strong>{ev.name}</strong>}
                    {" · "}{ev.when}{ev.city ? " · " + ev.city : ""}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {section.events && !section.rows?.length && !section.more?.length ? (
            <p className={styles.empty}>Organizers are still posting 2027 dates. Every date here is checked against the organizer before it is listed.</p>
          ) : null}
        </section>
      ))}
    </div>
  );
}
