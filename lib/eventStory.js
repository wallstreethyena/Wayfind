const clean = (value, max = 240) => String(value || "").replace(/\s+/g, " ").trim().slice(0, max);

export function eventStoryEvidence(event = {}) {
  return {
    id: clean(event.id, 120),
    name: clean(event.name, 180),
    segment: clean(event.segment, 60),
    genre: clean(event.genre, 80),
    venue: clean(event.venue, 160),
    city: clean(event.city, 100),
    date: clean(event.date, 20),
    time: clean(event.time, 12),
    price: clean(event.price, 60),
    description: clean(event.description, 700),
    ticketed: !!event.ticketed,
  };
}

// NO CANNED STORY (owner 2026-12-29: "this is super wack and provides no value at all"). This file used to hold
// one stock paragraph per category ("A live game gives the night a built-in rhythm...") and print it on every
// event of that kind. A line that fits any event tells the reader nothing about this one, so it is gone: an event
// shows "Why it's worth going" only when there is something true and specific to say. Never add a category
// fallback back. Locked by scripts/test-events-contract.mjs.
//
// The page passes a story object (possibly empty) so no visitor's page view starts a model call; only a caller
// with no story at all may ask for one.
export function shouldRequestEventStory(initialStory) {
  return initialStory == null;
}

/** The one line search engines show: this event's own name, date and place, nothing generic. */
export function eventMetaDescription({ name, when, where, ticketed } = {}) {
  const what = [clean(name, 140), when ? "on " + clean(when, 60) : "", where ? "at " + clean(where, 120) : ""].filter(Boolean).join(" ");
  return `${what}. ${ticketed ? "Tickets, start time" : "Start time"}, map, and places to eat and stay nearby.`;
}

const words = (value) => clean(value).split(/\s+/).filter(Boolean).length;
const unsafe = /\b(best ever|world[- ]class|unforgettable|must[- ]see|guaranteed|everyone will|you will love|iconic)\b/i;

export function validateEventStory(value) {
  if (!value || typeof value !== "object") return null;
  const story = {
    eyebrow: clean(value.eyebrow, 40),
    whyGo: clean(value.whyGo, 320),
    bestFor: clean(value.bestFor, 100),
    expect: clean(value.expect, 180),
  };
  if (!story.eyebrow || !story.whyGo || !story.bestFor || !story.expect) return null;
  if (words(story.eyebrow) > 5 || words(story.whyGo) > 48 || words(story.bestFor) > 12 || words(story.expect) > 24) return null;
  if (unsafe.test(Object.values(story).join(" "))) return null;
  return story;
}
