// app/components/EventNextSteps.js: the LAST block of every event page (owner
// 2026-12-23: "We need to provide value ... before we ask them to do anything").
//
// Everything that asks the reader for something (Group Vote, Get alerts, the
// weekly email, share, log a visit) goes inside this block, and this block
// comes after everything that gives the reader something: the event's facts,
// planning tips, more to do nearby, the map with its places and stays, and
// the FAQ. Order: lib/eventPageFlow.js; locked by
// scripts/test-event-page-flow.mjs on every event template.
//
// Server component, no client JavaScript.
export default function EventNextSteps({ children }) {
  return (
    <section id="event-next-steps" data-event-section="Plan & alerts" data-event-next-steps="" tabIndex={-1}
      aria-labelledby="event-next-steps-h" style={{ maxWidth: 820, margin: "36px auto 0" }}>
      <h2 id="event-next-steps-h" style={{ fontSize: 22, fontWeight: 850, lineHeight: 1.25, color: "#FFFFFF", margin: "0 0 6px" }}>Ready to make it a plan?</h2>
      {children}
    </section>
  );
}
