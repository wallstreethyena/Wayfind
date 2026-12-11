import EditorialStandard, { EditorialHeroCredit, EditorialHeroMedia } from "./EditorialStandard.js";
import { NEARBY_EMPTY } from "../../lib/editorialStandard.js";
import { styleHtml } from "../../lib/styleHtml.js";

const SEASONAL_WHERE_CSS = `
.wfw,.wfw *{box-sizing:border-box}
.wfw{min-width:0;margin:22px 0 8px}
.wfw-card{position:relative;border-radius:22px;border:1px solid rgba(148,163,184,.18);background:linear-gradient(180deg,rgba(23,32,46,.92),rgba(13,19,28,.96));box-shadow:0 24px 60px rgba(0,0,0,.4),0 0 0 1px rgba(249,115,22,.06);overflow:hidden}
.wfw-card:before{content:"";position:absolute;inset:0 0 auto 0;height:1px;background:linear-gradient(90deg,transparent,rgba(249,115,22,.7),transparent);pointer-events:none}
.wfw-head{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:14px 18px;padding:18px 18px 14px}
.wfw-k{font-size:11px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;color:#F97316;margin:0 0 6px}
.wfw-name{font-size:clamp(19px,2.6vw,24px);font-weight:850;letter-spacing:-.3px;color:#F8FAFC;line-height:1.15;margin:0}
@media (max-width:560px){.wfw-head{align-items:stretch;padding:16px 14px 12px}}
`;

// Zero-client-JS region card matching EventWhere's venue-only server markup.
// Seasonal roundups have no single venue coordinates, map, or nearby rail, so
// importing EventWhere here previously pulled ~180 KiB gz of dead place-card
// and map client chunks into /christmas-in-florida and every seasonal hub.
function SeasonalWhereCard({ region }) {
  if (!region) return null;
  return (
    <section id="event-location" data-event-section="Map & directions" tabIndex={-1} className="wfw" aria-label="Where it is and how to get there">
      <style dangerouslySetInnerHTML={styleHtml(SEASONAL_WHERE_CSS)} />
      <div className="wfw-card">
        <div className="wfw-head">
          <div style={{ minWidth: 0, flex: "1 1 260px" }}>
            <p className="wfw-k">Where it is</p>
            <h2 className="wfw-name">{region}</h2>
          </div>
        </div>
      </div>
    </section>
  );
}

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
      where={<SeasonalWhereCard region={region} />}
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
