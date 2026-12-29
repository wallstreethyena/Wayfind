#!/usr/bin/env node
// scripts/report-upcoming-ticketed-missing-photos.mjs
//
// Permanent missing-photo report for upcoming ticketed GoWayfind cards
// (Dec 24–26 photo cleanup). Names every upcoming card that currently shows
// a ticket button and no photo: id, title, date, city, ticket provider, link.
//
// Report mode is the default: missing photos print, the process exits 0.
// A designed no-photo tile is allowed when no rights cleared photo exists
// yet, so this must not fail the build. --strict exits 1 when any such card
// is found. Past cards and cards with no ticket button are ignored.
//
//   node scripts/report-upcoming-ticketed-missing-photos.mjs
//   node scripts/report-upcoming-ticketed-missing-photos.mjs --json
//   node scripts/report-upcoming-ticketed-missing-photos.mjs --today=2026-12-27
//   node scripts/report-upcoming-ticketed-missing-photos.mjs --strict
//   npm run report:missing-ticket-photos
import { siteTodayStr } from "../lib/siteTime.js";
import {
  findMissingUpcomingTicketedPhotos,
  formatMissingPhotoReport,
  loadRepoHolidayCards,
} from "../lib/upcomingTicketedPhotoReport.js";

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const value = (name) => {
  const hit = argv.find((a) => a.startsWith(name + "="));
  return hit ? hit.slice(name.length + 1) : null;
};

const today = value("--today") || siteTodayStr();
if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) {
  console.error("report-upcoming-ticketed-missing-photos: FAIL — --today must be YYYY-MM-DD");
  process.exit(1);
}

const cards = await loadRepoHolidayCards({ today, now: new Date(today + "T17:00:00Z") });
if (!cards.length) {
  console.error("report-upcoming-ticketed-missing-photos: FAIL — the holiday catalogs loaded zero cards");
  process.exit(1);
}

const result = findMissingUpcomingTicketedPhotos(cards, today);
if (flag("--json")) console.log(JSON.stringify(result, null, 2));
else console.log(formatMissingPhotoReport(result));

if (flag("--strict") && result.missing.length) {
  console.error(`report-upcoming-ticketed-missing-photos: STRICT — ${result.missing.length} upcoming ticketed card(s) have no photo`);
  process.exit(1);
}
