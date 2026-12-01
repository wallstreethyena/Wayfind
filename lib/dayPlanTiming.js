function fixedTime(stop, day) {
  return stop?.fixedTime && (!stop.fixedDate || stop.fixedDate === day) ? stop.fixedTime : null;
}

export function dayPlanStopTiming(day, index) {
  const stop = day.stops[index];
  const time = fixedTime(stop, day.date);
  if (time) return { label: `Starts ${time}`, time };
  if (!stop?.slot) return null;

  if (stop.suggestedBeforeStopId) {
    const following = day.stops[index + 1];
    const beforeTime = fixedTime(following, day.date);
    if (following?.id !== stop.suggestedBeforeStopId || !beforeTime) return null;
    return { label: `Suggested ${stop.slot}`, beforeTime };
  }
  return day.edited ? null : { label: `Suggested ${stop.slot}` };
}

// Saved schedule metadata uses actual trip item IDs, including repeat visits.
// Fixed starts are tied to a date, paired suggestions to the following show,
// and ordinary suggestions to the original day's order.
export function savedDayPlanTimingMatches(timing, day, items, itemId) {
  if (timing.day !== day) return false;
  if (timing.beforeId) {
    const index = items.findIndex((item) => String(item.id) === String(itemId));
    const next = index < 0 ? null : items[index + 1];
    return String(next?.id) === timing.beforeId && next?.place?.time === timing.beforeTime
      && next.place.planTiming?.day === day;
  }
  return timing.stopIds == null || (Array.isArray(timing.stopIds) && timing.stopIds.length === items.length
    && timing.stopIds.every((id, index) => id === String(items[index].id)));
}

export function legacyDayPlanNoteTiming(item) {
  const place = item.place;
  if (item.addedVia !== "plan_my_day" || !place?.name || place.planTiming || typeof item.note !== "string") return null;
  const match = /^((?:0?[1-9]|1[0-2]):[0-5]\d [AP]M) (suggested dinner at|performance of)\s+(.+)$/i.exec(item.note.trim());
  if (!match) return null;
  const event = place.itemType === "event" || place.kind === "event";
  const isPerformance = match[2].toLowerCase() === "performance of";
  if (event !== isPerformance) return null;
  const name = String(place.name).trim().toLowerCase();
  const subject = match[3].toLowerCase();
  if (!name || !subject.startsWith(name) || !/^(?:$|[,.;:–—]|\s+(?:at|before)\b)/.test(subject.slice(name.length))) return null;
  const time = match[1].toUpperCase().replace(/^0/, "");
  return { label: `${event ? "Planned" : "Suggested"} ${time}`, time };
}

export function savedDayPlanSlotLabel(item, day, dayItems) {
  const place = item.place;
  if (item.slotLabel) return item.slotLabel;
  if (!place) return "";
  if (place.planTiming) {
    return savedDayPlanTimingMatches(place.planTiming, day, dayItems, item.id) ? place.slotLabel || "" : "";
  }
  if (item.addedVia !== "plan_my_day") return place.slotLabel || "";
  const planned = legacyDayPlanNoteTiming(item);
  if (planned) return planned.label;
  // Older snapshots used the same value for suggested time and slot. Only a
  // different event time is positively distinguishable as a fixed start.
  if (place.itemType === "event" && place.time && place.time !== place.slotLabel) return `Starts ${place.time}`;
  return place.slotLabel ? `Suggested ${place.slotLabel}` : "";
}
