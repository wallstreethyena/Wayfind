#!/usr/bin/env node
// Locks lib/upcomingTicketedPhotoReport.js: upcoming ticketed cards with no
// photo are named; a card with a photo passes; past ticketed cards and
// upcoming cards with no ticket button are ignored. Designed tiles stay
// allowed, so the live catalog scan reports and does not fail the suite.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  cardHasValidPhoto,
  classifyCard,
  findMissingUpcomingTicketedPhotos,
  formatMissingPhotoReport,
  loadRepoHolidayCards,
  ticketActionOf,
} from "../lib/upcomingTicketedPhotoReport.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n += 1; };

const TODAY = "2026-12-27";

const upcomingTicketedPhoto = {
  id: "photo-ok",
  title: "Harbor Lights Walk",
  city: "Sarasota",
  start_date: "2026-12-28",
  end_date: "2026-12-30",
  surface: "christmas",
  photos: [{ src: "/events/christmas/harbor-lights.jpg" }],
  cta: { href: "/api/ticketmaster/go?e=harbor", label: "Get Tickets", provider: "ticketmaster" },
};

const upcomingTicketedBlank = {
  id: "blank-ticketed",
  title: "Palace New Year Party",
  city: "Orlando",
  start_date: "2026-12-31",
  end_date: "2026-12-31",
  surface: "new-years",
  photos: [],
  cta: { href: "https://www.eventbrite.com/e/palace-nye-tickets-1", label: "Get tickets", via: "Eventbrite" },
};

const pastTicketedBlank = {
  id: "past-blank",
  title: "Finished Boat Parade",
  city: "Naples",
  start_date: "2026-12-10",
  end_date: "2026-12-12",
  surface: "christmas",
  photos: [],
  ticketRow: { cta: { href: "https://example.org/parade-tickets", label: "Official Tickets", provider: "organizer" } },
};

const upcomingFreeBlank = {
  id: "free-blank",
  title: "Town Tree Lighting",
  city: "Tampa",
  start_date: "2026-12-29",
  surface: "christmas",
  photos: [],
  is_free: true,
  cta: null,
};

ok(cardHasValidPhoto(upcomingTicketedPhoto), "control: a hosted event photo counts as a valid photo");
ok(!cardHasValidPhoto(upcomingTicketedBlank), "an empty photos list is no photo");
ok(!cardHasValidPhoto({ photos: [], image: null, placeholder: { label: "Holiday lights" } }), "the designed tile is not a photo");
ok(!cardHasValidPhoto({ image: "/cards-v8/trending-760.webp" }), "rail art under /cards-v8/ is not an event photo");
ok(!!ticketActionOf(upcomingTicketedBlank), "an Eventbrite ticket URL is a ticket button");
ok(!!ticketActionOf({ ticketRow: { cta: { href: "/api/viator/go?sku=1" } } }), "a Viator /go button is a ticket button");
ok(!ticketActionOf(upcomingFreeBlank), "a free card with no button is not ticketed");
ok(!ticketActionOf({ soldOut: true, cta: { href: "https://www.eventbrite.com/e/x" } }), "a sold out card is not ticketed");

const pass = classifyCard(upcomingTicketedPhoto, TODAY);
ok(pass.upcoming && pass.ticketed && pass.hasPhoto && !pass.flag, "upcoming ticketed card with a valid photo passes");

const flagged = classifyCard(upcomingTicketedBlank, TODAY);
ok(flagged.flag, "upcoming ticketed card with no photo is flagged");
ok(flagged.id === "blank-ticketed" && flagged.title === "Palace New Year Party" && flagged.date === "2026-12-31" && flagged.city === "Orlando", "the flag names id, title, date and city");
ok(/eventbrite/i.test(flagged.ticketProvider) && /eventbrite\.com/.test(flagged.ticketHref), "the flag names the ticket provider and link");

const past = classifyCard(pastTicketedBlank, TODAY);
ok(!past.upcoming && past.ticketed && !past.hasPhoto && !past.flag, "past ticketed card with no photo is ignored");

const free = classifyCard(upcomingFreeBlank, TODAY);
ok(free.upcoming && !free.ticketed && !free.hasPhoto && !free.flag, "upcoming non-ticketed card with no photo is ignored");

const result = findMissingUpcomingTicketedPhotos([
  upcomingTicketedPhoto, upcomingTicketedBlank, pastTicketedBlank, upcomingFreeBlank,
], TODAY);
ok(result.missing.length === 1 && result.missing[0].id === "blank-ticketed", "the finder returns only the upcoming ticketed blank card");
ok(result.upcomingTicketed === 2, "past and non-ticketed cards do not count as upcoming ticketed");
const text = formatMissingPhotoReport(result);
ok(text.includes("blank-ticketed") && text.includes("Palace New Year Party") && text.includes("Orlando") && text.includes("2026-12-31") && text.includes("eventbrite.com"), "the printed report names id, title, date, city and ticket link");
ok(!text.includes("past-blank") && !text.includes("free-blank") && !text.includes("photo-ok"), "the printed report leaves ignored cards out");

const live = await loadRepoHolidayCards({ today: TODAY, now: new Date("2026-12-27T17:00:00Z") });
ok(live.length >= 50, `control: the repo holiday catalogs load cards (${live.length})`);
ok(live.some((c) => c.surface === "christmas") && live.some((c) => c.surface === "new-years"), "control: Christmas and New Year's catalogs are in the scan");
const liveResult = findMissingUpcomingTicketedPhotos(live, TODAY);
ok(liveResult.scanned === live.length, "every loaded card is classified");
for (const row of liveResult.missing) {
  ok(row.id && row.title && row.city && row.ticketHref, `live finding names id, title, city and ticket link: ${row.id}`);
  ok(row.flag && row.upcoming && row.ticketed && !row.hasPhoto, `live finding is an upcoming ticketed blank: ${row.id}`);
}

const cli = spawnSync(process.execPath, [path.join(ROOT, "scripts/report-upcoming-ticketed-missing-photos.mjs"), "--today=" + TODAY], { encoding: "utf8" });
ok(cli.status === 0, "the report exits 0 in default report mode");
ok(/upcoming ticketed cards missing a photo:/.test(cli.stdout), "the report prints its heading");
ok(cli.stdout.includes("Designed no-photo tiles stay allowed"), "the report states that a designed tile is allowed");

console.log(`test-upcoming-ticketed-missing-photos: OK (${n} assertions, ${liveResult.missing.length} live upcoming ticketed blanks named)`);
if (liveResult.missing.length) console.log(formatMissingPhotoReport(liveResult));
