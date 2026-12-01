import EventPhotoRailControls from "./EventPhotoRailControls.js";
import SoldOutStamp, { SOLD_OUT_STAMP_CSS } from "./SoldOutStamp.js";
import { styleHtml } from "../../lib/styleHtml.js";

// Both event sources supply content to this shell. Reading order and action
// spacing belong here, so a new event cannot invent another page layout.
export default function EventDetailShell({ title, status, facts, quickAction, scheduleNote, story, similarHref, actions, note, media, credit, soldOut = false }) {
  return (
    <section className="wf-event-hero" id="event-overview" data-event-section="Overview" aria-label="Event overview" tabIndex={-1}>
      <div className="wf-event-media" aria-label="Event photos" style={soldOut ? { position: "relative" } : undefined}>
        {soldOut ? <><style dangerouslySetInnerHTML={styleHtml(SOLD_OUT_STAMP_CSS)} /><SoldOutStamp id="wf-event-soldout" /></> : null}
        <div className="wf-event-photo-rail" role="region" aria-label="Event photo rail" tabIndex={0}>
          {media}
        </div>
        <EventPhotoRailControls />
        {credit}
      </div>
      <aside className="wf-event-booking" aria-label="Event details and booking">
        <div className="wf-event-eyebrow">Your next good plan</div>
        {status}
        <h1>{title}</h1>
        <dl className="wf-event-summary">
          {facts.filter((fact) => fact.value !== null && fact.value !== undefined && fact.value !== "").map((fact) => (
            <div className="wf-event-fact" key={fact.label} id={!scheduleNote && fact.label === "When" ? "event-schedule" : undefined}>
              <dt>{fact.label}</dt><dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
        {/* The page's ONE primary booking control, when it has one: right after
            the facts so a phone shows it on the first screen (SEO audit
            2026-11-27). Everything else stays in the actions block below. */}
        {quickAction ? <div className="wf-event-quick" data-event-quick-action="">{quickAction}</div> : null}
        {scheduleNote || story ? <div className="wf-event-reason">
          {scheduleNote ? <div id="event-schedule">{scheduleNote}</div> : null}
          {story}
        </div> : null}
        {similarHref ? <a className="wf-event-similar" href={similarHref}>More like this <span aria-hidden="true">›</span></a> : null}
        <div className="wf-event-actions" id="event-tickets" data-event-section="Tickets & sharing" tabIndex={-1} aria-label="Plan this event">
          {actions}
          {note ? <p className="wf-event-booking-note">{note}</p> : null}
        </div>
      </aside>
    </section>
  );
}
