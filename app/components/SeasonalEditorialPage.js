import EditorialStandard, { EditorialHeroCredit, EditorialHeroMedia } from "./EditorialStandard.js";
import EventWhere from "./EventWhere.js";
import { NEARBY_EMPTY } from "../../lib/editorialStandard.js";

export const SEASONAL_BOOKING_NOTE = "Check dates, prices and availability with the organizer or booking partner. Wayfind may earn a commission from partner links.";

export default function SeasonalEditorialPage({
  title, summary, image, region, facts = {}, backHref, backLabel,
  actions, jumpHref, jumpLabel, quickChoices, leading, children,
  note = SEASONAL_BOOKING_NOTE, wideContent = true,
}) {
  return (
    <EditorialStandard
      title={title}
      facts={[
        { label: "When", value: facts.when },
        { label: "Where", value: region },
        { label: "Cost", value: facts.cost },
        { label: "Who it is for", value: facts.audience },
      ]}
      story={typeof summary === "string"
        ? <p data-editorial-summary="">{summary}</p>
        : <div data-editorial-summary="">{summary}</div>}
      heroSrc={typeof image === "string" ? image : image?.src}
      media={image ? <EditorialHeroMedia image={image} /> : null}
      credit={image ? <EditorialHeroCredit image={image} /> : null}
      backHref={backHref === "/" ? null : backHref}
      backLabel={backLabel}
      primaryAction={jumpHref ? <a className="wf-event-jump" href={jumpHref}>{jumpLabel}</a> : null}
      actions={actions}
      quickChoices={quickChoices}
      note={note}
      where={<EventWhere venue={region} />}
      afterWhere={<section data-editorial-nearby="" aria-label="Before and after">
        <h2>Before and after</h2>
        <p>{NEARBY_EMPTY}</p>
      </section>}
      leading={leading}
      wideContent={wideContent}
    >
      {children}
    </EditorialStandard>
  );
}
