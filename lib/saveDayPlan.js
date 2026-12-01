import { slimPlace } from "./itineraryMigrate.js";
import { ensureSignedOutTripIsolation, fetchRemoteTrips, tripsForOwner } from "./itinerarySync.js";
import { itemDayOf, normalizeStopDate, sortedItems } from "./tripDays.js";
import { dayPlanStopTiming, legacyDayPlanNoteTiming, savedDayPlanTimingMatches } from "./dayPlanTiming.js";
import { getSupabase } from "./lazySupabase.js";
import { safeLocalStorage } from "./safeStorage.js";

// Identity is the stop order and dates. A time correction can refresh the
// schedule of an existing snapshot without creating a second copy of the trip.
async function asTrip(plan, now) {
  const items = [];
  const seen = new Set();
  for (const [dayIndex, day] of plan.days.entries()) {
    const date = normalizeStopDate(day.date);
    const dayItems = day.stops.map((stop, index) => {
      if (!stop?.id || !stop.name) throw new Error("Invalid planner stop");
      const event = stop.kind === "event";
      const order = items.length + index;
      const id = seen.has(stop.id) ? `dayplan:${order}:${stop.id}` : stop.id;
      seen.add(stop.id);
      return { stop, event, order, id };
    });
    const stopIds = dayItems.map(({ id }) => String(id));
    for (const [index, { stop, event, order, id }] of dayItems.entries()) {
      const timing = dayPlanStopTiming(day, index);
      const planTiming = timing?.time ? { day: date }
        : timing?.beforeTime ? { day: date, beforeId: stopIds[index + 1], beforeTime: timing.beforeTime }
        : timing ? { day: date, stopIds } : null;
      const place = slimPlace({
        id: stop.id, name: stop.name, city: stop.city || plan.city,
        lat: stop.lat, lng: stop.lng, photo: stop.photo, type: stop.type, price: stop.price,
        itemType: event ? "event" : "place", detailHref: stop.href,
        time: timing?.time, slotLabel: timing?.label, planTiming,
        venue: stop.venue, hoursNote: stop.hoursNote,
        ticketUrl: stop.ticket?.href, ticketLabel: stop.ticket?.label,
        ...(event ? { kind: "event", _event: true, href: stop.href } : {}),
      });
      items.push({
        id,
        place, order, day: date, dayIndex, dayUpdatedTs: now,
        addedTs: now, addedVia: "plan_my_day", visited: false, note: stop.why || "",
      });
    }
  }
  if (!items.length) throw new Error("Empty planner itinerary");
  const identity = JSON.stringify([plan.city, plan.state, plan.startDate, plan.endDate, items.map(it => [it.day, it.place.id])]);
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(identity));
  const key = "dayplan_" + Array.from(new Uint8Array(hash).slice(0, 16), byte => byte.toString(16).padStart(2, "0")).join("");
  return { key, title: plan.title, city: plan.city, state: plan.state, startDate: plan.startDate, endDate: plan.endDate, items, createdTs: now, updatedTs: now };
}

function refreshSavedTiming(saved, trip) {
  if (!Array.isArray(saved.items)) return saved;
  const proposed = new Map(trip.items.map((item) => [item.id, item]));
  const eligible = new Map();
  const byDay = new Map();
  for (const item of sortedItems(saved, { today: null })) {
    const day = itemDayOf(item);
    if (!byDay.has(day)) byDay.set(day, []);
    const next = proposed.get(item.id);
    const planned = legacyDayPlanNoteTiming(item);
    const proposedTime = next?.place.slotLabel?.replace(/^(?:Starts|Suggested) /, "");
    const sameStop = next && item.addedVia === "plan_my_day" && !item.locked && !item.slotLabel
      && item.place?.id === next.place.id && day === next.day
      && (!planned || !proposedTime || planned.time === proposedTime);
    if (sameStop) eligible.set(item.id, next.place);
    // Evaluate dependent dinner suggestions against the corrected fixed
    // starts, even though the saved show still has its previous time.
    byDay.get(day).push(sameStop && next.place.time ? next : item);
  }
  let changed = false;
  const items = saved.items.map((item) => {
    const next = eligible.get(item?.id);
    if (!next) return item;
    const day = itemDayOf(item);
    const { time, slotLabel, planTiming, hoursNote } = next;
    if (planTiming && !time && !savedDayPlanTimingMatches(planTiming, day, byDay.get(day), item.id)) return item;
    const { time: oldTime, slotLabel: oldLabel, planTiming: oldTiming, hoursNote: oldHours, ...place } = item.place;
    const venue = place.venue || next.venue;
    if (time === oldTime && slotLabel === oldLabel && JSON.stringify(planTiming) === JSON.stringify(oldTiming)
      && venue === place.venue && hoursNote === oldHours) return item;
    changed = true;
    if (time) place.time = time;
    if (slotLabel) place.slotLabel = slotLabel;
    if (planTiming) place.planTiming = planTiming;
    if (venue) place.venue = venue;
    if (hoursNote) place.hoursNote = hoursNote;
    return { ...item, place };
  });
  return changed
    ? { ...saved, items, updatedTs: Math.max(trip.updatedTs, (Number(saved.updatedTs) || 0) + 1) }
    : saved;
}

export async function saveDayPlan(plan, { storage, client = getSupabase } = {}) {
  const trip = await asTrip(plan, Date.now());
  const save = async () => {
    const store = storage || safeLocalStorage();
    if (!store) throw new Error("Trip storage is unavailable");
    const sb = await client();
    const auth = sb ? await sb.auth.getSession() : null;
    if (auth?.error) throw new Error("Unable to determine trip owner");
    const userId = auth?.data?.session?.user?.id;
    const owner = store.getItem("wayfind_trips_owner");
    if (userId && owner !== userId) {
      tripsForOwner(store, userId);
    } else if (!userId && owner) {
      if (!sb || ensureSignedOutTripIsolation(store) === null) throw new Error("Unable to isolate account trips");
    }
    const readTrips = () => {
      const trips = JSON.parse(store.getItem("wayfind_trips") || "{}");
      if (!trips || typeof trips !== "object" || Array.isArray(trips)) throw new Error("Invalid trip store");
      return trips;
    };
    let trips = readTrips();
    let saved = trips[trip.key];
    if (!saved && userId) {
      const remote = await fetchRemoteTrips(sb, userId, { key: trip.key, signal: AbortSignal.timeout(2500) });
      if (store.getItem("wayfind_trips_owner") !== userId) throw new Error("Trip owner changed");
      trips = readTrips();
      saved = trips[trip.key] || remote?.[trip.key];
    }
    if (saved) {
      const refreshed = refreshSavedTiming(saved, trip);
      if (!trips[trip.key] || refreshed !== saved) {
        trips[trip.key] = refreshed;
        store.setItem("wayfind_trips", JSON.stringify(trips));
      }
      return { created: false, key: trip.key };
    }
    trips[trip.key] = trip;
    store.setItem("wayfind_trips", JSON.stringify(trips));
    return { created: true, key: trip.key };
  };
  const locks = globalThis.navigator?.locks;
  return locks ? locks.request("wayfind-trips-write", save) : save();
}
