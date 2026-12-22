// Server only. An ended holiday page's existing list comes from wf_events.
// The same-city calendar can also contain research-only events. Use the same
// published page resolver as their detail route and never add a ticket link.
import { CHRISTMAS_PUBLISHED_RESEARCH, isDbClaimedResearchId } from "./christmasResearch.js";
import { christmasLiveEventPageRow } from "./christmasEventPage.js";
import { availableAlternatives } from "./eventAlternatives.js";
import { christmasRegionLinks } from "./christmasTopicPages.js";
import { siteTodayStr, utcCalendarDateKey } from "./siteTime.js";

const cityKey = city => String(city || "").trim().toLowerCase();

// Only offer a broader calendar if the archive has no in-season local option.
// The shared directory owns both the region names and the season cutoff.
export function regionalOuting(ended, upcoming, local, today = siteTodayStr()) {
  if (local || ended?.event_status !== "completed" || !ended.christmas_research_id || !ended.region) return null;
  // Keep later events visible. Next summer's listings don't cover this holiday season.
  if (upcoming?.some(row => !row?.start_date || christmasRegionLinks(row.start_date).length > 0)) return null;
  return christmasRegionLinks(today).find(link => link.region === ended.region) || null;
}

export function nextLocalOuting(ended, upcoming = [], today = siteTodayStr()) {
  if (!ended?.christmas_research_id || ended.event_status !== "completed" || !cityKey(ended.city)) return null;
  const listed = new Set(upcoming.map(row => row?.slug));
  const candidates = CHRISTMAS_PUBLISHED_RESEARCH.filter(row =>
    cityKey(row.city) === cityKey(ended.city) && row.event_id !== ended.christmas_research_id &&
    !isDbClaimedResearchId(row.event_id) && !listed.has(row.slug) && row.start_date > today
  ).map(row => christmasLiveEventPageRow(null, row.slug, today)).filter(row =>
    row?.event_status === "scheduled" && row.christmas_state === "confirmed_dated" &&
    !row.season_undated && !row.closing_unannounced && row.start_date > today &&
    (!row.occurrence_dates?.length || row.occurrence_dates.includes(row.start_date))
  );
  // Reuse the sold-out, distance, date-window and relevance rules for nearby alternatives.
  const [pick] = availableAlternatives(ended, candidates, today, { limit: 1 });
  if (!pick) return null;
  const date = new Date(pick.start_date + "T12:00:00Z");
  if (!Number.isFinite(date.getTime()) || utcCalendarDateKey(date) !== pick.start_date) return null;
  const day = date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  return { href: "/florida-events/" + encodeURIComponent(pick.slug), name: pick.name, day };
}
