#!/usr/bin/env node
// scripts/check-curated-events-read.mjs — a FAILED curated list read is not
// an empty queue.
//
// THE DEFECT (production /florida-events, 2026-09). The hub rendered
// "Nothing verified is coming up right now" with JSON-LD numberOfItems:0
// while /florida-events/howl-o-scream-busch-gardens-tampa-2026 still served
// and /api/events near Bradenton still returned that row. fetchCuratedEvents
// had three soft-fails to [] — !supabase, query error, catch — the same []
// as a healthy empty table. The hub then rendered the empty-success page as
// a 200 ISR response (revalidate=3600), which Vercel can cache.
//
// Atlas-build already named this: "A FAILED SELECTOR IS NOT AN EMPTY QUEUE."
// This guard proves the events list read follows the same law BY CALLING IT:
// an outage throws, a healthy empty remains a valid empty, and the hub model
// cannot launder a failed read into the empty copy.
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CuratedEventsUnavailableError,
  eventDetailTicketAction,
  eventOutboundUrl,
  fetchCuratedEvents,
  fetchCuratedEventBySlug,
  eventJsonLd,
  floridaEventsHubPageModel,
  FLORIDA_EVENTS_HUB_EMPTY_COPY,
  buildRail,
} from "../lib/curatedEvents.js";

import { appleDirectionsUrl } from "../lib/placeWhere.js";
import { springBreakModel } from "../lib/springBreak.js";
import { seafoodFestivalStop } from "../lib/sarasotaFestivals2027.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/^[ \t]*\/\/.*$/gm, " ");

let n = 0;
const ok = (label, fn) => {
  try {
    fn();
    n++;
  } catch (e) {
    console.error(`check-curated-events-read: FAIL — ${label}\n  ${e.message}`);
    process.exit(1);
  }
};
const okAsync = async (label, fn) => {
  try {
    await fn();
    n++;
  } catch (e) {
    console.error(`check-curated-events-read: FAIL — ${label}\n  ${e.message}`);
    process.exit(1);
  }
};

function mockEventsDb({
  pages = [[]],
  limitError = null,
  rangeError = null,
  rangeErrorOn = null,
  slugRow = null,
  slugError = null,
  throwOn = null,
  projectColumns = false,
} = {}) {
  let rangeCalls = 0;
  let selected = [];
  const result = (payload) => {
    if (throwOn === "query") return Promise.reject(new Error("socket hang up"));
    if (projectColumns && payload.data) {
      const project = (row) => Object.fromEntries(Object.entries(row).filter(([key]) => selected.includes(key)));
      payload = { ...payload, data: Array.isArray(payload.data) ? payload.data.map(project) : project(payload.data) };
    }
    return Promise.resolve(payload);
  };
  const chain = {
    select(columns) { selected = columns.split(","); return chain; },
    in() { return chain; },
    order() { return chain; },
    abortSignal() { return chain; },
    eq() { return chain; },
    retry(enabled) { assert.equal(enabled, false); return chain; },
    limit() {
      if (limitError) return result({ data: null, error: { message: limitError } });
      return result({ data: pages[0], error: null });
    },
    range() {
      rangeCalls += 1;
      if (rangeError && (rangeErrorOn == null || rangeCalls === rangeErrorOn)) {
        return result({ data: null, error: { message: rangeError } });
      }
      return result({ data: (rangeCalls <= pages.length ? pages[rangeCalls - 1] : []), error: null });
    },
    maybeSingle() {
      if (slugError) return result({ data: null, error: { message: slugError } });
      return result({ data: slugRow, error: null });
    },
  };
  return { from() { return chain; } };
}

const NOW = new Date("2026-09-06T12:00:00-04:00");
const RAIL_KEYS = ["this-weekend", "spooky-season", "coming-up"];
const base = {
  event_series_id: "s", city: "Tampa", card_hook: "hook", source_tier: 1,
  verification_confidence: "high", last_verified_at: "2026-09-01",
  event_status: "scheduled", editorial_score: 8, uniqueness_score: 5,
  popularity_score: 5, lat: 27.95, lng: -82.46, audience: [], tags: ["halloween"],
};
const ev = (o) => ({ ...base, ...o });
const howl = ev({
  event_id: "howl-o-scream-tampa-2026",
  event_series_id: "howl",
  event_name: "Howl-O-Scream Busch Gardens Tampa Bay",
  slug: "howl-o-scream-busch-gardens-tampa-2026",
  start_date: "2026-09-11",
  end_date: "2026-10-31",
});

function isUnavailable(err, reason) {
  return err instanceof CuratedEventsUnavailableError && (!reason || err.reason === reason);
}

await okAsync("reviewed ticket links match the night on both the feed and detail page", async () => {
  const id = "clash-at-daytona-2027";
  const venue = "https://www.daytonainternationalspeedway.com";
  const expected = venue + "/events/the-clash-at-daytona/";
  const clash = ev({
    event_id: id, slug: id, city: "Daytona Beach", state: "FL", start_date: "2027-02-13",
    event_name: "Wheatley Vodka Clash at Daytona", official_ticket_url: venue, link_ok: null,
  });
  const [listed] = await fetchCuratedEvents({ db: mockEventsDb({ pages: [[clash]], projectColumns: true }) });
  const readRow = (raw) => fetchCuratedEventBySlug(raw.slug, { db: mockEventsDb({ slugRow: raw, projectColumns: true }) });
  const button = (row) => eventDetailTicketAction(row, { today: "2026-12-11" });
  const detail = await readRow(clash);
  assert.equal(button(detail)?.href, expected);
  assert.equal(eventOutboundUrl(listed), expected);
  assert.equal(eventJsonLd(detail).offers.url, expected);
  assert.equal(button(await readRow({ ...clash, link_ok: false })), null);
  assert.equal(button(await readRow({ ...clash, start_date: "2027-02-14" })), null);
  assert.equal(button(await readRow({ ...clash, ticket_status: "sold_out" })), null);
  const replacement = venue + "/events/new-sale/";
  assert.equal(button(await readRow({ ...clash, official_ticket_url: replacement }))?.href, replacement);
  const fair = await readRow(ev({
    event_id: "orange-a-fair-2027", slug: "orange-a-fair-2027", state: "FL", city: "Citra",
    start_date: "2027-04-17", schedule_note: "Sat Mar 20, 10 AM to 3 PM",
    card_hook: "The fair returns to Wrigley Fields March 20, 2027, with a fish fry.",
    official_ticket_url: "https://www.zeffy.com/en-US/ticketing/citra-orange-a-fairhealth-fair", link_ok: true,
  }));
  assert.equal(button(fair), null);
  assert.doesNotMatch([fair.schedule_note, fair.card_hook].join(" "), /Mar(?:ch)? 20/);
  const concert = await readRow(ev({
    event_id: "maroon-5-hollywood-2026", slug: "maroon-5-hollywood-2026", state: "FL", city: "Hollywood",
    start_date: "2026-12-28", official_ticket_url: "https://www.myHRL.com/", link_ok: true,
  }));
  assert.equal(concert.official_ticket_url, null);
  const concertButton = button(concert);
  assert.equal(concertButton?.provider, "ticketmaster");
  assert.match(concertButton?.href || "", /0D006532A1F78D5A/);
  assert.doesNotMatch(concertButton?.href || "", /myhrl/i);
  const night = "cosmic-baseball-jacksonville-2027-03-19";
  const game = await readRow(ev({
    event_id: night, slug: night, state: "FL", city: "Jacksonville", start_date: "2027-03-19",
    schedule_note: "Friday, March 19, 2027, the first of two Jacksonville nights. Enter the lottery.",
    why_go: "The only Florida city with two nights.", ticket_status: "lottery", link_ok: false,
  }));
  assert.equal(game.schedule_note, "Friday, March 19, 2027. Enter the lottery.");
  assert.doesNotMatch(game.why_go, /two nights/);
  assert.equal(button(game), null);
});

/* 1 — fetch: outage throws; healthy empty is [] */
await okAsync("list and detail reads preserve sold-out ticket status from the selected database columns", async () => {
  const soldOut = { ...howl, ticket_status: "sold_out" };
  const rows = await fetchCuratedEvents({ db: mockEventsDb({ pages: [[soldOut]], projectColumns: true }) });
  const detail = await fetchCuratedEventBySlug(howl.slug, { db: mockEventsDb({ slugRow: soldOut, projectColumns: true }) });
  assert.equal(rows[0].ticket_status, "sold_out");
  assert.equal(detail.ticket_status, "sold_out");
});
await okAsync("the 2027 film festival keeps its dates and pass page without routing visitors to a 2026 theater", async () => {
  const slug = "sarasota-film-festival-2027";
  const film = ev({
    event_id: slug, slug, event_name: "Sarasota Film Festival", city: "Sarasota", state: "FL",
    start_date: "2027-04-09", end_date: "2027-04-18", official_ticket_url: "https://www.sarasotafilmfestival.com/box-office",
    venue: "New College of Florida, Mildred Sainer Pavilion", address: "5313 Bay Shore Rd", place_id: "old-pavilion",
    card_hook: "Five venues", parking_tip: "Cocoanut Avenue box office", insider_tip: "Book Sainer Pavilion",
  });
  const list = await fetchCuratedEvents({ db: mockEventsDb({ pages: [[film]], projectColumns: true }) });
  const detail = await fetchCuratedEventBySlug(slug, { db: mockEventsDb({ slugRow: film, projectColumns: true }) });
  const [card] = springBreakModel(list, "2026-12-13", { now: NOW }).all;
  assert.deepEqual(detail, list[0]);
  assert.equal(appleDirectionsUrl(detail), null);
  assert.equal(detail.venue_pending, true);
  assert.equal(detail.place_id, null);
  assert.equal(card.venue, null);
  assert.equal(card.jsonLd.location.geo, undefined);
  assert.equal(card.jsonLd.location.name, "Sarasota");
  assert.deepEqual([card.jsonLd.startDate, card.jsonLd.endDate], [film.start_date, film.end_date]);
  assert.doesNotMatch(JSON.stringify([card, detail]), /Sainer|Cocoanut|5313 Bay Shore|Five venues/);
  assert.match(card.hook, /not yet announced.*screening locations or schedule/);
  assert.equal(card.ticket.href, film.official_ticket_url);
  assert.equal(card.ticket.label, "Passes and memberships ↗");
  assert.equal(eventDetailTicketAction({ ...detail, link_ok: false }, { today: "2026-12-13" }), null);
  const other = { ...film, event_id: "other-film", slug: "other-film" };
  assert.equal(eventDetailTicketAction(other, { today: "2026-12-13" }).label, "Get tickets ↗");
});

await okAsync("Sarasota seafood hours vary by day and both credited breakfast stops precede Saturday’s opening", async () => {
  const slug = "sarasota-seafood-music-festival-2027";
  const original = ev({
    event_id: "sarasota-seafood-music-2027", slug, event_name: "Sarasota Seafood & Music Festival",
    city: "Sarasota", state: "FL", venue: "Sarasota Fairgrounds", start_date: "2027-01-08", end_date: "2027-01-10",
    editorial_summary: "Free parking", why_go: "Free to park", wayfind_verdict: "Do not plan it for a Friday.",
  });
  const detail = await fetchCuratedEventBySlug(slug, { db: mockEventsDb({ slugRow: original, projectColumns: true }) });
  assert.equal(detail.is_free, true);
  assert.equal(new URL(appleDirectionsUrl(detail)).searchParams.get("daddr"), "3000 Ringling Blvd, Sarasota, FL 34237");
  assert.match(detail.schedule_note, /Friday.*4:30 to 10 p.m.*Saturday.*11 a.m. to 10 p.m.*Sunday.*11 a.m. to 6 p.m.*Eastern/);
  assert.doesNotMatch(JSON.stringify(detail), /free parking|free to park|do not plan it for a Friday/i);
  for (const id of ["ChIJww1nz5VBw4gRl0xv985c9E4", "ChIJ7R-BEwBBw4gRPxw9nzLE4l0"]) {
    const picked = { id, rankingNote: "Coffee after · Featured in creator posts", creator: "cindy.selects", outing: { timing: "after" } };
    const result = seafoodFestivalStop(detail, picked);
    assert.match(result.rankingNote, /^Saturday .*before 11 a.m. · Featured in creator posts$/);
    assert.equal(result.creator, picked.creator);
    assert.equal(result.outing.timing, "before");
    assert.equal(seafoodFestivalStop(howl, picked), picked);
    assert.equal(picked.outing.timing, "after");
  }
});
await okAsync("Raprager's regular Santa visit stays free when the detail reads the old registration note", async () => {
  const slug = "raprager-farms-christmas-on-the-farm-2026";
  const farmUrl = "https://rapragerfarm.com/christmas";
  const original = {
    event_id: slug, slug, event_name: "Christmas on the Farm at Raprager Farms", event_status: "scheduled",
    city: "Odessa", state: "FL", lat: 28.1155987, lng: -82.6051591,
    start_date: "2026-11-27", end_date: "2026-12-20", admission_offer: "free_admission_paid_activities",
    schedule_note: "Free admission; activity bands from $15. Santa registration $5 per child.",
    official_event_url: "https://rapragerfarm.com/",
  };
  const detail = await fetchCuratedEventBySlug(slug, { db: mockEventsDb({ slugRow: original, projectColumns: true }) });
  assert.match(detail.schedule_note, /Farm admission is free.*Activity bands start at \$15/);
  assert.match(detail.schedule_note, /On scheduled Santa dates, a regular visit with Santa is free.*Optional personalized registration costs \$5 per child/);
  assert.match(detail.schedule_note, /Fridays 11 a.m. to 11 p.m., Saturdays 9 a.m. to 11 p.m., and Sundays 9 a.m. to 9 p.m./);
  const schema = eventJsonLd(detail);
  assert.equal(schema.offers.price, "0");
  assert.equal(schema.offers.url, farmUrl);
  assert.equal(detail.official_event_url, farmUrl);
  assert.deepEqual([schema.startDate, schema.endDate], [original.start_date, original.end_date]);
  assert.deepEqual([schema.location.geo.latitude, schema.location.geo.longitude], [original.lat, original.lng]);
});
await okAsync("!supabase is unavailable, not an empty queue", async () => {
  await assert.rejects(
    () => fetchCuratedEvents({ db: null }),
    (err) => isUnavailable(err, "supabase-unavailable"),
  );
});
await okAsync("a query error is unavailable, not an empty queue", async () => {
  await assert.rejects(
    () => fetchCuratedEvents({ limit: 10, db: mockEventsDb({ limitError: "JWT expired" }) }),
    (err) => isUnavailable(err, "query-error"),
  );
});
await okAsync("a thrown query is unavailable, not an empty queue", async () => {
  await assert.rejects(
    () => fetchCuratedEvents({ db: mockEventsDb({ throwOn: "query" }) }),
    (err) => isUnavailable(err, "query-threw"),
  );
});
await okAsync("a mid-pagination error throws — a partial list is the same silent truncation", async () => {
  const first = Array.from({ length: 500 }, (_, i) => ev({ event_id: "p" + i, event_series_id: "p" + i }));
  await assert.rejects(
    () => fetchCuratedEvents({ db: mockEventsDb({ pages: [first], rangeError: "timeout", rangeErrorOn: 2 }) }),
    (err) => isUnavailable(err, "query-error"),
  );
});
await okAsync("a successful empty list is [] — the honest empty stays valid", async () => {
  const rows = await fetchCuratedEvents({ db: mockEventsDb({ pages: [[]] }) });
  assert.deepEqual(rows, []);
});
await okAsync("a successful list returns the rows", async () => {
  const rows = await fetchCuratedEvents({ limit: 10, db: mockEventsDb({ pages: [[howl]] }) });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].event_id, howl.event_id);
});
await okAsync("SSG skip is still [] and does not throw (build must not hang)", async () => {
  process.env.NEXT_PHASE = "phase-production-build";
  try {
    const rows = await fetchCuratedEvents({ db: null });
    const one = await fetchCuratedEventBySlug("howl-o-scream-busch-gardens-tampa-2026", { db: null });
    assert.deepEqual(rows, []);
    assert.equal(one, null);
  } finally {
    delete process.env.NEXT_PHASE;
  }
});

// Invalid success envelopes must fail before they reach a cache or page model.
for (const payload of [null, {}, { message: "unexpected response" }, "html", [null], [{}]]) {
  for (const limit of [null, 10]) {
    await okAsync(`malformed list is unavailable (${JSON.stringify(payload)}, limit=${limit})`, async () => {
      await assert.rejects(
        () => fetchCuratedEvents({ limit, db: mockEventsDb({ pages: [payload] }) }),
        (err) => isUnavailable(err, "malformed-response"),
      );
    });
  }
}
await okAsync("malformed second page cannot publish a partial list", async () => {
  await assert.rejects(
    () => fetchCuratedEvents({ db: mockEventsDb({ pages: [Array(500).fill(howl), {}] }) }),
    (err) => isUnavailable(err, "malformed-response"),
  );
});
for (const payload of [{}, [], "html"]) {
  await okAsync("malformed slug is unavailable, never a false 404", async () => {
    await assert.rejects(
      () => fetchCuratedEventBySlug("howl", { db: mockEventsDb({ slugRow: payload }) }),
      (err) => isUnavailable(err, "malformed-response"),
    );
  });
}

/* 2 — slug: outage throws; honest miss is null */
await okAsync("slug outage throws — a live event must not 404 because the read failed", async () => {
  await assert.rejects(
    () => fetchCuratedEventBySlug("howl-o-scream-busch-gardens-tampa-2026", {
      db: mockEventsDb({ slugError: "connection reset" }),
    }),
    (err) => isUnavailable(err, "query-error"),
  );
});
await okAsync("slug miss is null — the honest 404 stays valid", async () => {
  const row = await fetchCuratedEventBySlug("no-such-event", { db: mockEventsDb({ slugRow: null }) });
  assert.equal(row, null);
});
await okAsync("a paused slug is null, not a throw", async () => {
  const row = await fetchCuratedEventBySlug("paused", {
    db: mockEventsDb({ slugRow: { ...howl, event_status: "paused" } }),
  });
  assert.equal(row, null);
});
await okAsync("a displayable slug returns the row", async () => {
  const row = await fetchCuratedEventBySlug(howl.slug, { db: mockEventsDb({ slugRow: howl }) });
  assert.equal(row.event_id, howl.event_id);
});

// One independently constructed query/signal per attempt; mocks never sleep or
// touch the network. Timeout allocation is observed at the platform boundary.
function sequenceSlugDb(results) {
  const calls = [];
  return {
    calls,
    from(table) {
      const call = { table };
      calls.push(call);
      const chain = {
        select(columns) { call.columns = columns; return chain; },
        eq(key, value) { call.key = key; call.value = value; return chain; },
        abortSignal(signal) { call.signal = signal; return chain; },
        retry(enabled) { call.retry = enabled; return chain; },
        async maybeSingle() {
          const result = results[calls.length - 1];
          assert.ok(result, "unexpected extra query");
          if (result.thrown) throw result.thrown;
          return result;
        },
      };
      return chain;
    },
  };
}
await okAsync("transient transport recovers once using a new query and signal", async () => {
  const db = sequenceSlugDb([
    { error: { message: "TypeError: fetch failed", code: "" }, status: 0 },
    { data: howl, error: null, status: 200 },
  ]);
  const timeouts = [];
  const realTimeout = AbortSignal.timeout;
  AbortSignal.timeout = (ms) => { timeouts.push(ms); return realTimeout(ms); };
  try {
    assert.equal((await fetchCuratedEventBySlug(howl.slug, { db })).event_id, howl.event_id);
  } finally { AbortSignal.timeout = realTimeout; }
  assert.equal(db.calls.length, 2);
  assert.notEqual(db.calls[0].signal, db.calls[1].signal);
  assert.deepEqual(timeouts, [8000, 2000]);
  assert.deepEqual(db.calls.map(c => [c.table, c.key, c.value]), Array(2).fill(["wf_events", "slug", howl.slug]));
  assert.equal(db.calls[0].columns, db.calls[1].columns);
  assert.deepEqual(db.calls.map(c => c.retry), [false, false]);
});
await okAsync("locked Supabase SDK makes exactly two fetches on repeated 503, with no hidden SDK retries", async () => {
  let fetches = 0;
  const signals = [];
  const db = createClient("https://event-read-test.supabase.co", "placeholder-key-not-real", {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: async (_url, init) => {
      fetches++;
      signals.push(init.signal);
      return new Response(JSON.stringify({ message: "fixture unavailable", code: "PGRST002" }), { status: 503, headers: { "content-type": "application/json" } });
    } },
  });
  await assert.rejects(() => fetchCuratedEventBySlug(howl.slug, { db }), err => {
    assert.ok(isUnavailable(err, "query-error"));
    assert.equal(err.diagnostics.status, 503);
    assert.equal(err.diagnostics.code, "PGRST002");
    assert.equal(err.diagnostics.attempts, 2);
    return true;
  });
  assert.equal(fetches, 2);
  assert.notEqual(signals[0], signals[1]);
});
await okAsync("recovery timeout respects the remaining ten-second budget", async () => {
  const realNow = Date.now;
  const realTimeout = AbortSignal.timeout;
  let now = 1000;
  const budgets = [];
  const db = sequenceSlugDb([{ thrown: new TypeError("fetch failed") }, { data: howl, error: null }]);
  Date.now = () => { const value = now; now += 4500; return value; };
  AbortSignal.timeout = ms => { budgets.push(ms); return realTimeout(ms); };
  try { await fetchCuratedEventBySlug(howl.slug, { db }); }
  finally { Date.now = realNow; AbortSignal.timeout = realTimeout; }
  assert.deepEqual(budgets, [8000, 1000]);
});
await okAsync("a thrown native TimeoutError recovers despite its numeric DOMException code", async () => {
  const db = sequenceSlugDb([{ thrown: new DOMException("deadline", "TimeoutError") }, { data: howl, error: null }]);
  assert.equal((await fetchCuratedEventBySlug(howl.slug, { db })).event_id, howl.event_id);
  assert.equal(db.calls.length, 2);
});
for (const status of [502, 503, 504, 520]) {
  await okAsync(`HTTP ${status} gets one recovery attempt`, async () => {
    const db = sequenceSlugDb([{ error: { message: "upstream" }, status }, { data: howl, error: null }]);
    assert.equal((await fetchCuratedEventBySlug(howl.slug, { db })).event_id, howl.event_id);
    assert.equal(db.calls.length, 2);
  });
}
await okAsync("schema-cache initialization HTTP 503 recovers without treating a permanent schema error as transient", async () => {
  const db = sequenceSlugDb([
    { error: { message: "schema cache initializing", code: "PGRST002" }, status: 503 },
    { data: howl, error: null, status: 200 },
  ]);
  assert.equal((await fetchCuratedEventBySlug(howl.slug, { db })).event_id, howl.event_id);
  assert.equal(db.calls.length, 2);
});
await okAsync("exhausted transport preserves final cause and query-threw contract, with safe diagnostics", async () => {
  const final = Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNRESET", secret: "never-publish" } });
  const db = sequenceSlugDb([{ thrown: new TypeError("fetch failed") }, { thrown: final }]);
  await assert.rejects(() => fetchCuratedEventBySlug(howl.slug, { db }), err => {
    assert.ok(isUnavailable(err, "query-threw"));
    assert.equal(err.cause, final);
    assert.deepEqual(err.diagnostics, { code: "ECONNRESET", status: null, attempts: 2, timeout: false });
    assert.match(err.message, /"attempts":2/);
    assert.doesNotMatch(err.message, /never-publish|fetch failed/);
    return true;
  });
  assert.equal(db.calls.length, 2);
});
await okAsync("a local timeout retries once and remains distinguishable on exhaustion", async () => {
  const cause = { message: "AbortError: The operation was aborted." };
  const db = sequenceSlugDb([{ error: cause, status: 0 }, { error: cause, status: 0 }]);
  const realTimeout = AbortSignal.timeout;
  AbortSignal.timeout = () => AbortSignal.abort(new DOMException("timeout", "TimeoutError"));
  try {
    await assert.rejects(() => fetchCuratedEventBySlug(howl.slug, { db }), err => {
      assert.ok(isUnavailable(err, "query-error"));
      assert.equal(err.cause, cause);
      assert.equal(err.diagnostics.timeout, true);
      assert.equal(err.diagnostics.attempts, 2);
      return true;
    });
  } finally { AbortSignal.timeout = realTimeout; }
  assert.equal(db.calls.length, 2);
});
for (const result of [
  { error: { message: "fetch failed", code: "PGRST301" }, status: 401 },
  { error: { message: "column missing", code: "42703" }, status: 400 },
  { error: { message: "fetch failed", code: "PGRST301" }, status: 0 },
  { error: { message: "fetch failed", code: "PGRST002" }, status: 0 },
  { error: { message: "fetch failed", code: "42703" }, status: 503 },
  { error: { message: "fetch failed" }, status: 429 },
  { error: { message: "unknown secret", code: "credential-not-a-code" }, status: 500 },
]) {
  await okAsync("permanent/auth/schema/rate-limit errors do not retry or expose raw fields", async () => {
    const db = sequenceSlugDb([result]);
    await assert.rejects(() => fetchCuratedEventBySlug(howl.slug, { db }), err => {
      assert.ok(isUnavailable(err, "query-error"));
      assert.equal(err.cause, result.error);
      assert.equal(err.diagnostics.attempts, 1);
      assert.doesNotMatch(err.message, /unknown secret|credential-not-a-code|fetch failed|column missing/);
      return true;
    });
    assert.equal(db.calls.length, 1);
  });
}
await okAsync("an unrelated TypeError is not retried", async () => {
  const cause = new TypeError("Cannot read properties of undefined");
  const db = sequenceSlugDb([{ thrown: cause }]);
  await assert.rejects(() => fetchCuratedEventBySlug(howl.slug, { db }), err => {
    assert.ok(isUnavailable(err, "query-threw"));
    assert.equal(err.cause, cause);
    assert.equal(err.diagnostics.attempts, 1);
    return true;
  });
  assert.equal(db.calls.length, 1);
});
for (const data of [null, { ...howl, event_status: "paused" }, { ...howl, state: "GA" }]) {
  await okAsync("genuine misses, hidden status and non-Florida rows never retry", async () => {
    const db = sequenceSlugDb([{ data, error: null }]);
    assert.equal(await fetchCuratedEventBySlug(howl.slug, { db }), null);
    assert.equal(db.calls.length, 1);
  });
}
await okAsync("malformed success is loud without retry", async () => {
  const db = sequenceSlugDb([{ data: {}, error: null }]);
  await assert.rejects(() => fetchCuratedEventBySlug(howl.slug, { db }), err => isUnavailable(err, "malformed-response"));
  assert.equal(db.calls.length, 1);
});

/* 3 — hub model: failed read cannot become empty-success; healthy empty can */
ok("a failed read cannot become the empty-success document", () => {
  assert.throws(
    () => floridaEventsHubPageModel({ ok: false, reason: "query-error" }, { now: NOW, railKeys: RAIL_KEYS }),
    (err) => isUnavailable(err, "query-error"),
  );
  assert.throws(
    () => floridaEventsHubPageModel({ ok: true, rows: null }, { now: NOW, railKeys: RAIL_KEYS }),
    (err) => isUnavailable(err, "invalid-read"),
  );
  assert.throws(
    () => floridaEventsHubPageModel(null, { now: NOW, railKeys: RAIL_KEYS }),
    (err) => isUnavailable(err),
  );
});
ok("a healthy empty result is allowed to be empty", () => {
  const model = floridaEventsHubPageModel({ ok: true, rows: [] }, { now: NOW, railKeys: RAIL_KEYS });
  assert.equal(model.skipped, false);
  assert.equal(model.empty, true);
  assert.equal(model.numberOfItems, 0);
  assert.equal(model.rails.length, 0);
});
ok("a thin successful pool (under the 3-card floor) is empty, not an outage", () => {
  assert.equal(buildRail("spooky-season", [howl], { now: NOW }), null);
  const model = floridaEventsHubPageModel({ ok: true, rows: [howl] }, { now: NOW, railKeys: RAIL_KEYS });
  assert.equal(model.empty, true);
  assert.equal(model.numberOfItems, 1);
});
ok("a successful pool ships rails and a non-zero ItemList", () => {
  const pool = [
    howl,
    ev({ event_id: "hhn", event_series_id: "hhn", event_name: "HHN", slug: "hhn", start_date: "2026-08-28", end_date: "2026-11-01" }),
    ev({ event_id: "mnsshp", event_series_id: "mnsshp", event_name: "MNSSHP", slug: "mnsshp", start_date: "2026-08-07", end_date: "2026-10-31" }),
    ev({ event_id: "fantasy", event_series_id: "fantasy", event_name: "Fantasy Fest", slug: "fantasy", start_date: "2026-10-16", end_date: "2026-10-25" }),
  ];
  const model = floridaEventsHubPageModel({ ok: true, rows: pool }, { now: NOW, railKeys: RAIL_KEYS });
  assert.equal(model.empty, false);
  assert.ok(model.numberOfItems >= 3, "eligible count " + model.numberOfItems);
  assert.ok(model.rails.some((r) => r.key === "spooky-season"), model.rails.map((r) => r.key).join(","));
});
await okAsync("dated hub copy reaches both statewide placements and the linked adult detail", async () => {
  const adult = "gasparilla-pirate-fest-2027";
  const child = "childrens-gasparilla-2027";
  const season = "crystal-river-manatee-season-2026";
  const iconTags = ["florida-icon", "only-in-florida"];
  const rows = [
    { id: adult, day: "2027-01-30", tags: iconTags },
    { id: child, day: "2027-01-23", audience: ["families"] },
    { id: season, day: "2026-11-15", end: "2027-03-31", audience: ["families"] },
    { id: "weekend-one", day: "2026-12-05", tags: iconTags, audience: ["families"] },
    { id: "weekend-two", day: "2026-12-06", tags: iconTags, audience: ["families"] },
  ].map(({ id, day, end, tags = [], audience = [] }) => ev({
    event_id: id, event_series_id: id, slug: id, state: "FL", start_date: day, end_date: end || day,
    tags, audience, is_free: id === adult, card_hook: "original hook", wayfind_verdict: "original verdict",
  }));
  const railKeys = ["florida-icons", "only-in-florida", "this-weekend", "bring-the-kids"];
  const model = floridaEventsHubPageModel({ ok: true, rows }, { now: new Date("2026-12-04T12:00:00-05:00"), railKeys });
  const appearances = id => model.rails.flatMap(rail => rail.cards.filter(card => card.event_id === id).map(card => [rail.key, card]));
  const paradeCards = appearances(adult);
  assert.deepEqual(paradeCards.map(([key]) => key), ["florida-icons", "only-in-florida"]);
  for (const [, card] of paradeCards) {
    assert.match(card.card_hook, /free Parade of Pirates on Bayshore Boulevard.*2 to 6 p.m. Eastern.*Saturday, Jan\. 30, 2027/);
    assert.match(card.wayfind_verdict, /ship docks.*1 p.m., before the parade/);
    assert.equal(card.is_free, true);
  }
  const seasonCards = appearances(season);
  assert.deepEqual(seasonCards.map(([key]) => key), ["this-weekend", "bring-the-kids"]);
  for (const [, card] of seasonCards) {
    assert.notEqual(card.card_hook, "original hook");
    assert.notEqual(card.wayfind_verdict, "original verdict");
  }
  const [, childCard] = appearances(child)[0];
  assert.equal(childCard.card_hook, "original hook");
  assert.equal(childCard.wayfind_verdict, "original verdict");
  const detailRow = { ...rows[0], editorial_summary: "An escort flotilla follows the pirate ship into Tampa Bay." };
  const detail = await fetchCuratedEventBySlug(adult, { db: mockEventsDb({ slugRow: detailRow }) });
  assert.equal(detail.card_hook, paradeCards[0][1].card_hook);
  assert.equal(detail.wayfind_verdict, paradeCards[0][1].wayfind_verdict);
  assert.equal(detail.editorial_summary, detailRow.editorial_summary);
  assert.equal(eventJsonLd(detail).description, detailRow.editorial_summary);
  assert.equal(eventJsonLd(detail).startDate, "2027-01-30");
  assert.equal(rows[0].card_hook, "original hook");
});
ok("an SSG skip is not a healthy empty — no empty copy, no ItemList:0", () => {
  const model = floridaEventsHubPageModel({ ok: true, rows: [] }, { now: NOW, railKeys: RAIL_KEYS, ssg: true });
  assert.equal(model.skipped, true);
  assert.equal(model.empty, false);
  assert.equal(model.numberOfItems, null);
  assert.equal(model.rails.length, 0);
});

/* 4 — the hub page uses the model (role, not substring) and does not catch */
{
  const hub = read("app/florida-events/page.js");
  const hubFn = hub.match(/export default async function FloridaEventsHub\([\s\S]*?\n\}/);
  ok("the hub function is extractable (probe before absence checks)", () => {
    assert.ok(hubFn && hubFn[0].length > 200, "hub function length " + (hubFn && hubFn[0].length));
  });
  ok("the hub fetches then models a successful read — it cannot wrap a failure as ok:true/[]", () => {
    const body = strip(hubFn[0]);
    assert.match(body, /noStore\(\)/);
    assert.match(body, /const all = await fetchHubEvents\(\)/);
    assert.ok(body.indexOf("noStore()") < body.indexOf("await fetchHubEvents()"));
    assert.match(body, /floridaEventsHubPageModel\(\{\s*ok:\s*true,\s*rows:\s*all/);
    assert.doesNotMatch(body, /\bcatch\b/);
    assert.doesNotMatch(body, /\btry\b/);
  });
  ok("the empty copy is gated on model.empty, not on rails.length after a soft-fail []", () => {
    const body = strip(hubFn[0]);
    assert.match(body, /\{model\.empty \? \(/);
    assert.match(body, /FLORIDA_EVENTS_HUB_EMPTY_COPY/);
    assert.doesNotMatch(body, /rails\.length === 0 \?/);
    assert.equal(
      FLORIDA_EVENTS_HUB_EMPTY_COPY,
      "Nothing verified is coming up right now. Rather than pad this page, we have left it empty.",
    );
  });
  ok("JSON-LD ItemList is omitted on an SSG skip — numberOfItems:0 cannot be baked from a skipped read", () => {
    const body = strip(hubFn[0]);
    assert.match(body, /const jsonLd = model\.skipped \? null/);
    // 2026-11-27: the count is what the list HOLDS (first 30), still derived from the model.
    assert.match(body, /numberOfItems: Math\.min\(model\.eligible\.length, 30\)/);
    assert.match(body, /\{jsonLd \? <script type="application\/ld\+json"/);
  });
  ok("the hub ISR clock and buildRail's three-card floor are unchanged", () => {
    assert.match(hub, /export const revalidate = 3600/);
    const curated = strip(read("lib/curatedEvents.js"));
    assert.match(curated, /if \(cards\.length < 3\) return null/);
    assert.equal((curated.match(/if \(cards\.length < 3\) return null/g) || []).length, 1);
  });
  ok("the detail page 404s only after a successful miss, not by catching the throw", () => {
    const detail = strip(read("app/florida-events/[slug]/page.js"));
    const pageFn = detail.match(/export default async function CuratedEventPage\([\s\S]*?\n\}/);
    assert.ok(pageFn, "detail page function");
    const notFound = pageFn[0].indexOf("if (!e) notFound()");
    assert.ok(notFound > 0, "a successful miss gives an honest 404");
    const beforeNotFound = pageFn[0].slice(0, notFound);
    assert.match(beforeNotFound, /const e = await fetchCuratedEventBySlug\(params\.slug, \{ now \}\)/);
    assert.doesNotMatch(beforeNotFound, /\bcatch\b/);
  });
}

/* 5 — red-prove: wrapping a failed read as {ok:true, rows:[]} WOULD empty-succeed */
ok("RED-PROVE: laundering a failure as a successful [] produces the empty-success the guard forbids", () => {
  const laundered = floridaEventsHubPageModel({ ok: true, rows: [] }, { now: NOW, railKeys: RAIL_KEYS });
  assert.equal(laundered.empty, true, "the sabotage really does produce empty-success");
  assert.equal(laundered.numberOfItems, 0);
  assert.throws(
    () => floridaEventsHubPageModel({ ok: false, reason: "query-error" }, { now: NOW, railKeys: RAIL_KEYS }),
    (err) => isUnavailable(err, "query-error"),
  );
});

console.log(`check-curated-events-read: OK — ${n} assertions; outage throws, healthy empty stays empty, SSG skip is not ItemList:0`);
