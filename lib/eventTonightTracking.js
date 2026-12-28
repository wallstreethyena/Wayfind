// lib/eventTonightTracking.js: the measurement for "More near here tonight"
// (app/components/EventTonightNearby.js). Two PostHog events, so the row can
// be judged against one-page exits on event pages:
//   event_tonight_seen  once per page view, when half the row is on screen
//                       (the denominator: only readers who saw it);
//   event_tonight_tap   each tap on a pick, its ticket button or the "more"
//                       link: pick_kind (event or place), position (1 to 3),
//                       target (page, ticket or more).
// Both carry the page type and the picks shown. It never changes an href,
// never forwards a conversion (the partner /go route and CommerceClickBeacon
// own that), and never throws.
export const TONIGHT_SEEN_EVENT = "event_tonight_seen";
export const TONIGHT_TAP_EVENT = "event_tonight_tap";

/** The tap's properties, or null for a click that is not on a row link. */
export function tonightTapProperties(target, section) {
  const link = target && typeof target.closest === "function" ? target.closest("a") : null;
  if (!link || !section || typeof section.contains !== "function" || !section.contains(link)) return null;
  const base = sectionProperties(section);
  if (link.hasAttribute("data-tonight-more")) return { ...base, target: "more", pick_kind: null, position: null };
  const ticket = link.getAttribute("data-tonight-ticket");
  const pick = link.getAttribute("data-tonight-pick");
  const kind = ticket || pick;
  if (kind !== "event" && kind !== "place") return null;
  const position = Number(link.getAttribute("data-tonight-position"));
  return { ...base, target: ticket ? "ticket" : "page", pick_kind: kind, position: Number.isInteger(position) && position > 0 && position < 10 ? position : null };
}

function sectionProperties(section) {
  const kinds = [...section.querySelectorAll("[data-tonight-kind]")].map((li) => li.getAttribute("data-tonight-kind"));
  const page = section.getAttribute("data-event-tonight-page");
  return {
    page_type: page === "provider_event" ? "provider_event" : "florida_event",
    event_slug: String(section.getAttribute("data-event-tonight-slug") || "").slice(0, 120) || null,
    picks_shown: kinds.length,
    events_shown: kinds.filter((k) => k === "event").length,
    places_shown: kinds.filter((k) => k === "place").length,
  };
}

/** Watches one row. Returns a cleanup function, or undefined when it cannot run. */
export function watchTonightRow({ section, Observer, doc, permitted, capture }) {
  if (!section || !doc) return undefined;
  let seen = false;
  let observer = null;
  const record = (name, props) => {
    try {
      if (doc.visibilityState !== "visible" || !permitted()) return false;
      return !!capture(name, props);
    } catch { return false; }
  };
  const onClick = (event) => {
    const props = tonightTapProperties(event && event.target, section);
    if (props) record(TONIGHT_TAP_EVENT, props);
  };
  try {
    section.addEventListener("click", onClick, true);
    if (typeof Observer === "function") {
      observer = new Observer((entries) => {
        for (const { isIntersecting, intersectionRatio } of entries) {
          if (seen || !isIntersecting || !(intersectionRatio >= 0.5)) continue;
          if (record(TONIGHT_SEEN_EVENT, sectionProperties(section))) {
            seen = true;
            observer.disconnect();
          }
        }
      }, { threshold: 0.5 });
      observer.observe(section);
    }
  } catch { /* measurement never blocks the page */ }
  return () => {
    observer?.disconnect();
    section.removeEventListener("click", onClick, true);
  };
}
