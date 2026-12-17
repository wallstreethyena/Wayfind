import { eventCostSummary, eventHoursOnDay } from "./eventVisitFacts.js";

// Presentation facts only. The occurrence filter decides which dates can appear.
// Dated schedules in christmasResearchUpdates2026 and the published research
// schedule_note fields. Never reuse an opening night on a later performance.
const slots = new Map([
  ["sarasota-orchestra-happy-holley-days-2026", ["5:30pm", "7:30pm", "4pm"]],
  ["tamparep-miracle-on-34th-street-2026", ["7:30pm", "3pm & 7:30pm", "3pm"]],
  ["madeira-beach-merry-beach-market-2026", ["5–9pm", "2–8pm"]],
  ["christmas-classical-candlelight-clearwater-2026", ["6pm & 8pm"]],
  ["manatee-river-boat-parade-2026", [null, "Around sundown"]],
  ["art-ovation-holiday-art-mart-2026", [null, null, "10am–3pm"]],
  ["mi-cafecito-navideno-2026", [null, null, "10am–2pm"]],
  ["roberts-christmas-wonderland-2026", Array(3).fill("10am–5:30pm")],
  ["ergle-christmas-tree-farm-2026", Array(3).fill("9am–7pm")],
  ["tampa-bay-festival-of-lights-dover-2026", Array(3).fill("Gates at 6pm")],
  ["winter-wonder-lights-dover-2026", Array(3).fill("6:30–9:30pm")],
  ["victorian-christmas-stroll-henry-b-plant-museum-2026", ["10am–8pm", "10am–8pm", "10am–5pm"]],
  ["christmas-lane-plant-city-2026", Array(3).fill("Ticket booth 5:30pm")],
  ["zootampa-christmas-in-the-wild-2026", Array(3).fill("Timed entry · closes 10pm")],
]);

export function weekendVisit(event, day) {
  const key = /^\/florida-events\/([a-z0-9-]+)$/.exec(event.dest || "")?.[1] || event.slug;
  if (!key || !day || event.event_status === "cancelled") return null;
  if (key === "selby-lights-in-bloom-2026" || key === "selby-gardens-lights-in-bloom-2026") {
    if (day < "2026-12-05" || day > "2027-01-02" || ["2026-12-24", "2026-12-25", "2026-12-31"].includes(day)) return null;
    return { hours: "6:30pm general entry · 5:30pm early", price: "$34 general or $44 early (nonmember adult)" };
  }
  const hours = slots.get(key)?.[["2026-12-11", "2026-12-12", "2026-12-13"].indexOf(day)];
  if (!hours) return null;
  return { hours, price: key === "christmas-lane-plant-city-2026" ? "$12 ages 13+" : null };
}

// Use the same structured, date-specific facts on both surfaces. Never
// promote prose or an unrelated calendar day to a verified time or price.
export function weekendPickFacts(event, day) {
  const dated = weekendVisit(event, day);
  const hours = dated?.hours || eventHoursOnDay(event, day);
  const cost = dated?.price || eventCostSummary(event);
  const price = cost === "Check admission" ? "Admission not confirmed"
    : cost === "Check ticket price" ? "Ticket price not confirmed" : cost;
  return { hours: hours || "Hours not confirmed", price };
}

export function weekendPickFactLine(event, day) {
  const { hours, price } = weekendPickFacts(event, day);
  return [hours, price].filter(Boolean).join(" · ");
}

// Only an organizer's event-specific page may be offered as a show calendar.
// Retire each target with its edition. Never overwrite a provider time or sale status.
const calendars = new Map([
  ["utc-wonderland-circus-2026",["https://wonderlandcircus.com/the-show","2027-01-02"]],
  ["frrm-north-pole-express-2026",["https://www.frrm.org/north-pole-express/","2026-12-22"]],
  ["fst-deck-the-halls-2026",["https://www.floridastudiotheatre.org/events-and-tickets/childrens-theatre-2026-27/deck-the-halls","2026-12-24"]],
  ["fst-blunderful-life-2026",["https://www.floridastudiotheatre.org/events-and-tickets/fst-improv/its-a-blunderful-life","2026-12-19"]],
  ["asolo-wonderful-life-2026",["https://asolorep.org/show/wonderful-life-live-radio-play/","2027-01-03"]],
  ["wbtt-motown-christmas-2026",["https://www.westcoastblacktheatre.org/productions/a-motown-christmas-2/","2027-01-03"]],
  ["florida-orchestra-holiday-pops-tampa-bay-2026",["https://floridaorchestra.org/event/holiday-pops-tampa-bays-beloved-holiday-tradition/","2026-12-13"]],
  ["a-motown-christmas-wbtt-sarasota-2026",["https://www.westcoastblacktheatre.org/productions/a-motown-christmas-2/","2027-01-03"]],
]);

export function showCalendar(event) {
  if (event.destKind !== "internal" || event.time || event.allDay || event.windowAvailability ||
      !event.date || event.date < "2026-12-11") return null;
  const key = /^\/florida-events\/([a-z0-9-]+)$/.exec(event.dest || "")?.[1];
  const entry = calendars.get(key);
  return entry && event.date <= entry[1] ? entry[0] : null;
}
