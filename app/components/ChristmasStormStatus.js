// Plain text on the Christmas hub. It reuses the page's xm-honest notice type
// (the same size and color as the honest line under the listings). HolidayPromoSlot
// is a partner offer card, VisitorAreaNotice is a one line location status, and
// EndedEvent is a full page, so none of those fit a short list of cancellations.
import { CHRISTMAS_STORM_STATUS, christmasStormStatusVisible } from "../../lib/christmasStormStatus.js";
import { siteTodayStr } from "../../lib/siteTime.js";

function SourceLink({ source }) {
  return <a data-storm-source="" href={source.url} target="_blank" rel="nofollow noopener">{source.label}</a>;
}

export default function ChristmasStormStatus({ today, notice = CHRISTMAS_STORM_STATUS } = {}) {
  const day = today || siteTodayStr();
  if (!christmasStormStatusVisible(day) || !notice || !Array.isArray(notice.items) || !notice.items.length) return null;
  return (
    <section className="xm-honest" data-christmas-storm-status="" role="status" aria-label="Christmas event weather status">
      <h2>{notice.title}</h2>
      <p>{notice.intro}</p>
      <p>{notice.watch} <SourceLink source={notice.watchSource} />.</p>
      <p>{notice.bayNews} <SourceLink source={notice.bayNewsSource} />.</p>
      <p>{notice.forecast}</p>
      <ul>
        {notice.items.map((item) => <li key={item.id} data-storm-item={item.id}>
          {item.name} in <span data-storm-town="">{item.town}</span>. {item.detail} {item.sources.length > 1 ? "Sources: " : "Source: "}
          {item.sources.map((s, i) => <span key={s.url}>{i === 0 ? null : i === item.sources.length - 1 ? " and " : ", "}<SourceLink source={s} /></span>)}
          .
        </li>)}
      </ul>
      <p>{notice.check}</p>
    </section>
  );
}
