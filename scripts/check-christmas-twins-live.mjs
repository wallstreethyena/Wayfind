#!/usr/bin/env node
// Live side of scripts/test-christmas-twins.mjs (2026-11-12 duplicate sweep).
// Builds the Christmas browse exactly as /api/christmas/browse does, from the
// live wf_events table, and fails if any SUSPECTED twin is neither linked in
// CHRISTMAS_DB_RESEARCH_IDS nor listed in REVIEWED_DISTINCT. New rows from the
// weekly discovery run are the usual source, which is why this runs in the
// 30 minute canary (called from scripts/check-inventory-integrity.mjs) and not
// in the offline prebuild. It reports; it never merges anything.
//
// Credentials: SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (canary), or the
// public NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY. Without
// either it SKIPs with exit 0, like check-inventory-integrity.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.log("check-christmas-twins-live: SKIP — no Supabase credentials in env");
  process.exit(0);
}
process.env.NEXT_PUBLIC_SUPABASE_URL = url;
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = key;

const { fetchCuratedEvents } = await import("../lib/curatedEvents.js");
const { christmasBrowseCached, parseChristmasBrowseQuery } = await import("../lib/christmasBrowse.js");
const { siteTodayStr } = await import("../lib/siteTime.js");
const { findChristmasTwinCandidates, christmasTwinFailureNote } = await import("../lib/christmasTwins.js");

const today = siteTodayStr();
const cards = [];
let total = null;
for (let p = 1; p <= 100; p += 1) {
  const { page } = await christmasBrowseCached(parseChristmasBrowseQuery(new URLSearchParams("page=" + p)), today, () => fetchCuratedEvents({ signal: AbortSignal.timeout(20000) }));
  total = page.total;
  cards.push(...(page.cards || []));
  if (!page.hasMore) break;
}
// Fail closed: a short read must not pass as "no twins".
if (!cards.length || cards.length !== total) {
  console.error(`check-christmas-twins-live: FAIL — read ${cards.length} of ${total} Christmas cards`);
  console.error(`TWIN_NOTE: Christmas card read was short (${cards.length} of ${total}), so duplicate pairs could not be checked`);
  process.exit(1);
}
const ids = cards.map((c) => c.id);
const repeated = ids.filter((id, i) => ids.indexOf(id) !== i);
const twins = findChristmasTwinCandidates(cards.filter((c) => c.kind === "event"));
// Same-id twins (SEO engine, 2026-12-11): a wf_events row whose slug IS an
// unclaimed research id merges into one card, so the card check above passes,
// yet the research row still publishes a second "-christmas" page. Read the
// rows themselves; a failed read throws (fail closed), never "no twins".
const { unclaimedSameIdResearchSlugs } = await import("../lib/christmasResearch.js");
const liveRows = await fetchCuratedEvents({ signal: AbortSignal.timeout(20000) });
if (!Array.isArray(liveRows) || !liveRows.length) {
  console.error("check-christmas-twins-live: FAIL — wf_events read returned no rows");
  console.error("TWIN_NOTE: wf_events read was empty, so same-id Christmas pages could not be checked");
  process.exit(1);
}
const sameId = unclaimedSameIdResearchSlugs(liveRows.map((r) => r && r.slug));
if (sameId.length) {
  for (const s of sameId) console.error(`check-christmas-twins-live: FAIL — /florida-events/${s} and /florida-events/${s}-christmas are two pages for one id. Same event: add "${s}": "${s}" to CHRISTMAS_DB_RESEARCH_IDS and "${s}-christmas": "${s}" to CHRISTMAS_RESEARCH_ALIASES (lib/christmasResearch.js).`);
  console.error("TWIN_NOTE: " + sameId.length + " Christmas id" + (sameId.length === 1 ? " has" : "s have") + " a second -christmas page: " + sameId.slice(0, 3).join(", "));
  process.exit(1);
}
// Row level twins (December 25, 2026): a coverage row added under a new slug
// for a listing the research already had never became a Christmas card, so the
// card check above could not see it (Conch Tour Train, two pages, two prices).
const { unclaimedResearchRowTwins } = await import("../lib/christmasResearch.js");
const rowLevel = unclaimedResearchRowTwins(liveRows);
for (const d of rowLevel.dbDuplicates) console.log(`check-christmas-twins-live: NOTE — ${d.key}: two wf_events rows for one research listing (${d.reason}); this check does not fold wf_events rows into each other.`);
if (rowLevel.twins.length) {
  for (const t of rowLevel.twins) console.error(`check-christmas-twins-live: FAIL — /florida-events/${t.dbId} and /florida-events/${t.researchId} look like one event (${t.reason}, similarity ${t.similarity}). Same event: add "${t.dbId}": "${t.researchId}" to CHRISTMAS_DB_RESEARCH_IDS (lib/christmasResearch.js). Different events: add the pair to REVIEWED_DISTINCT (lib/christmasTwins.js).`);
  console.error("TWIN_NOTE: " + rowLevel.twins.length + " Christmas event" + (rowLevel.twins.length === 1 ? " has" : "s have") + " a second page: " + rowLevel.twins.slice(0, 3).map((t) => t.dbId).join(", "));
  process.exit(1);
}
if (repeated.length || twins.length) {
  if (repeated.length) console.error("check-christmas-twins-live: FAIL — card id repeated: " + [...new Set(repeated)].join(", "));
  for (const t of twins) console.error(`check-christmas-twins-live: FAIL — suspected twin ${t.key} (similarity ${t.similarity}${t.samePage ? ", same official page" : ""}). Same event: add the wf_events id to CHRISTMAS_DB_RESEARCH_IDS (lib/christmasResearch.js). Different events: add the pair to REVIEWED_DISTINCT (lib/christmasTwins.js).`);
  // One line the inventory canary can put in the job-watch note. The per-pair
  // lines above stay in the log. This line is the sentence a person reads.
  if (twins.length) console.error("TWIN_NOTE: " + christmasTwinFailureNote(twins));
  else console.error("TWIN_NOTE: " + repeated.length + " Christmas card id" + (repeated.length === 1 ? " is" : "s are") + " repeated: " + [...new Set(repeated)].slice(0, 4).join(", "));
  process.exit(1);
}
console.log(`check-christmas-twins-live: OK — ${cards.length} live Christmas cards, no repeated id, no unreviewed twin`);
