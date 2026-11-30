import { slimPlace } from "./itineraryMigrate.js";
import { ensureSignedOutTripIsolation, tripsForOwner } from "./itinerarySync.js";
import { normalizeStopDate } from "./tripDays.js";
import { getSupabase } from "./lazySupabase.js";
import { safeLocalStorage } from "./safeStorage.js";

// Save a snapshot of the visitor's current stop order and dates. The key belongs
// to this version of the plan so another save cannot overwrite edits in Trips.
async function asTrip(plan, now) {
  const items = [];
  const seen = new Set();
  for (const [dayIndex, day] of plan.days.entries()) {
    for (const stop of day.stops) {
      if (!stop?.id || !stop.name) throw new Error("Invalid planner stop");
      const event = stop.kind === "event";
      const date = normalizeStopDate(day.date);
      const order = items.length;
      const place = slimPlace({
        id: stop.id, name: stop.name, city: stop.city || plan.city,
        lat: stop.lat, lng: stop.lng, photo: stop.photo, type: stop.type, price: stop.price,
        itemType: event ? "event" : "place", detailHref: stop.href,
        time: stop.fixedTime || stop.slot, slotLabel: stop.slot,
        ticketUrl: stop.ticket?.href, ticketLabel: stop.ticket?.label,
        ...(event ? { kind: "event", _event: true, href: stop.href } : {}),
      });
      items.push({
        id: seen.has(stop.id) ? `dayplan:${order}:${stop.id}` : stop.id,
        place, order, day: date, dayIndex, dayUpdatedTs: now,
        addedTs: now, addedVia: "plan_my_day", visited: false, note: stop.why || "",
      });
      seen.add(stop.id);
    }
  }
  if (!items.length) throw new Error("Empty planner itinerary");
  const identity = JSON.stringify([plan.city, plan.state, plan.startDate, plan.endDate, items.map(it => [it.day, it.place.id])]);
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(identity));
  const key = "dayplan_" + Array.from(new Uint8Array(hash).slice(0, 16), byte => byte.toString(16).padStart(2, "0")).join("");
  return { key, title: plan.title, city: plan.city, state: plan.state, startDate: plan.startDate, endDate: plan.endDate, items, createdTs: now, updatedTs: now };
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
    const trips = JSON.parse(store.getItem("wayfind_trips") || "{}");
    if (!trips || typeof trips !== "object" || Array.isArray(trips)) throw new Error("Invalid trip store");
    if (trips[trip.key]) return { created: false };
    trips[trip.key] = trip;
    store.setItem("wayfind_trips", JSON.stringify(trips));
    return { created: true };
  };
  const locks = globalThis.navigator?.locks;
  return locks ? locks.request("wayfind-trips-write", save) : save();
}
