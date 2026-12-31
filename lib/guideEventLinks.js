// lib/guideEventLinks.js: a hub guide links to every real Wayfind event page
// of its kind (SEO engine 2026-11-28).
//
// The Florida boat parade guide named five parades and linked to none of the
// event pages Wayfind already has (29 upcoming Florida boat parades in
// wf_events on 2026-11-28). Those event pages are where free Google visitors
// actually land (Winter Haven, St. Pete, Venice), so the hub now lists each one
// with its own name, town and date, read live from the same rows that power
// /florida-events/[slug]. Nothing is typed in by hand: a row that is not
// scheduled or sold out, not in Florida, or already over never shows, and a
// failed read hides the section instead of guessing.

import { isFloridaEvent, dateRangeLabel, upcomingFilter } from "./curatedEvents.js";
import { guideFetch } from "./landingInventory.js";
import { eventCalledOff } from "./ticketAvailability.js";

export const GUIDE_EVENT_LINKS = Object.freeze({
  "florida-christmas-boat-parades-2026": Object.freeze({
    heading: "Every Florida boat parade on Wayfind",
    lede: "Each parade has its own page with the organizer's date, start time and where to watch.",
    // PostgREST or() terms over wf_events. Name and slug only, never free text.
    match: Object.freeze([
      "slug.ilike.*boat*parade*",
      "slug.ilike.*boat-a-long*",
      "event_name.ilike.*boat parade*",
      "event_name.ilike.*lighted boat*",
    ]),
    max: 60,
    // The statewide parades page lists street and boat parades together on a
    // map (SEO engine 2026-12-02: parade event pages are the top free landings).
    seeAll: Object.freeze({ href: "/christmas-in-florida/parades", label: "See every Florida Christmas parade, street and boat, on one map" }),
  }),
  // Nutcracker ballets are ticketed, so these pages feed partner and box office
  // clicks. Same live rows, same filters; the guide named shows and linked none.
  "florida-nutcracker-and-holiday-shows-2026": Object.freeze({
    heading: "Every Florida Nutcracker on Wayfind",
    lede: "Each ballet has its own page with the company's dates and venue.",
    match: Object.freeze([
      "slug.ilike.*nutcracker*",
      "event_name.ilike.*nutcracker*",
    ]),
    max: 40,
    seeAll: Object.freeze({ href: "/christmas-in-florida/nutcracker", label: "See every Nutcracker in Florida by region" }),
  }),
  // Topic link only: the free lights guide never lists rows here, because a
  // name match cannot prove a show is free. It points to the statewide page,
  // which shows each listing's own price.
  "free-christmas-lights-florida-2026": Object.freeze({
    heading: "More Florida Christmas lights",
    lede: "Free and ticketed light shows across Florida, by region, with each listing's dates and price.",
    match: Object.freeze([]),
    max: 0,
    seeAll: Object.freeze({ href: "/christmas-in-florida/light-shows", label: "See every Florida Christmas light show" }),
  }),
  // SEO engine 2026-12-01: street Christmas parades are the biggest group of
  // free Google landings (Bonita, St. Pete, Venice, Mount Dora, Crystal River),
  // and "christmas parades near me" is about 4,400 searches a month, yet no
  // guide linked to the 45 upcoming Florida parade pages. The small town
  // Christmas guide is their natural home. Boat parades keep their own hub,
  // and Mardi Gras or spring parades never match.
  "florida-christmas-markets-and-towns-2026": Object.freeze({
    heading: "Every Florida Christmas parade on Wayfind",
    lede: "Each parade has its own page with the organizer's date, start time and where it runs.",
    match: Object.freeze([
      "slug.ilike.*christmas*parade*",
      "slug.ilike.*holiday*parade*",
      "event_name.ilike.*christmas*parade*",
      "event_name.ilike.*holiday*parade*",
      "event_name.ilike.*santa*parade*",
      "event_name.ilike.*elf parade*",
      "event_name.ilike.*yuletide*parade*",
      "event_name.ilike.*candy cane parade*",
      "event_name.ilike.*starlight parade*",
      "event_name.ilike.*festival of lights parade*",
    ]),
    // Applied to slug and name after the read: a boat parade belongs to the
    // boat parade hub, and a parade that is not about the holidays never shows.
    exclude: /boat|mardi gras|krewe|perch|edison/i,
    max: 80,
    seeAll: Object.freeze({ href: "/christmas-in-florida/parades", label: "See every Florida Christmas parade, street and boat, on one map" }),
  }),
  // SEO engine 2026-12-02: New Year's Eve event pages are starting to win free
  // Google visits (Fort Myers River District, NYE on the Pier), and the New
  // Year's Eve guide ranks for "new years eve florida" (about 590 searches a
  // month) yet linked to none of the 14 live Florida New Year's Eve pages.
  // Same live rows and filters; Lunar New Year festivals never match.
  "florida-new-years-eve-2026": Object.freeze({
    // Owner report 2026-12-04: this list reads only the events that have their
    // own page, while the statewide page lists every plan (parties, dinners,
    // ticketed shows). The old "Every ... event" heading made the short list
    // look like all of Wayfind's New Year's Eve coverage.
    heading: "Florida New Year's Eve countdowns with their own page",
    lede: "These fireworks and countdowns have a full page with the organizer's date and place. The statewide page lists every party, dinner, show and kids' countdown.",
    match: Object.freeze([
      "slug.ilike.*new-year*",
      "slug.ilike.*nye*",
      "event_name.ilike.*new year*",
      "event_name.ilike.*nye*",
      "event_name.ilike.*ball drop*",
    ]),
    exclude: /lunar|chinese|tet festival/i,
    max: 60,
    seeAll: Object.freeze({ href: "/new-years-in-florida", label: "See every New Year's Eve plan in Florida, by region" }),
  }),
});

export function guideEventLinkConfig(slug) {
  return GUIDE_EVENT_LINKS[slug] || null;
}

const SLUG_RX = /^[a-z0-9][a-z0-9-]{1,150}$/;

/** Rows → links. Pure, so the guard can prove the filtering. */
export function guideEventLinkRows(rows, { today, max = 60, exclude = null } = {}) {
  if (!Array.isArray(rows)) return [];
  const seen = new Set();
  const out = [];
  for (const r of rows) {
    if (!r || typeof r !== "object") continue;
    const slug = String(r.slug || "");
    if (!SLUG_RX.test(slug) || seen.has(slug)) continue;
    if (r.event_status !== "scheduled" && r.event_status !== "sold_out") continue;
    if (eventCalledOff(r)) continue;
    if (!isFloridaEvent(r)) continue;
    const last = r.end_date || r.start_date;
    if (!last || (today && String(last) < today)) continue;
    const name = String(r.event_name || r.short_title || "").trim();
    if (!name) continue;
    if (exclude instanceof RegExp && (exclude.test(slug) || exclude.test(name))) continue;
    seen.add(slug);
    out.push({
      slug,
      href: "/florida-events/" + slug,
      name,
      city: String(r.city || "").trim() || null,
      when: dateRangeLabel(r) || null,
      start: String(r.start_date || ""),
      soldOut: r.event_status === "sold_out",
    });
  }
  out.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : String(a.city || "").localeCompare(String(b.city || ""))));
  return out.slice(0, max);
}

/** Live read. Returns [] when unconfigured, at build time, or on any failure. */
export async function fetchGuideEventLinks(slug, { today, fetcher = guideFetch, env = process.env } = {}) {
  const cfg = guideEventLinkConfig(slug);
  if (!cfg || !today || !cfg.match.length) return [];
  // Runs at build too (guideFetch has a deadline), so the first baked page is not empty.
  const url = (env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const anon = (env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  if (!url || !anon) return [];
  try {
    const q = new URLSearchParams();
    q.set("select", "slug,event_name,short_title,start_date,end_date,city,state,lat,lng,event_status,ticket_status");
    q.set("event_status", "in.(scheduled,sold_out)");
    q.append("and", `(or(${upcomingFilter(today)}),or(${cfg.match.join(",")}))`);
    q.set("order", "start_date.asc");
    q.set("limit", String(cfg.max + 20));
    const r = await fetcher(`${url}/rest/v1/wf_events?${q.toString()}`, {
      headers: { apikey: anon, Authorization: "Bearer " + anon },
      next: { revalidate: 900 },
    });
    if (!r || !r.ok) return [];
    return guideEventLinkRows(await r.json(), { today, max: cfg.max, exclude: cfg.exclude || null });
  } catch {
    return [];
  }
}
