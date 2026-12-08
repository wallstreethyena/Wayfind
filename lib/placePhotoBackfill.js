// lib/placePhotoBackfill.js — the DRAIN for the free permanent-photo lane.
// Imported by app/api/cron/place-photos (an ordinary app/ -> lib/ import,
// not app/ -> scripts/) and by scripts/backfill-place-photos.mjs's thin CLI —
// same split as lib/photoRepair.js / app/api/cron/photo-repair /
// scripts/photo-repair-worker.mjs.
//
// WHAT IT DOES, each run: reads a page of wf_inventory rows from the
// categories Wikimedia Commons actually covers (beach, and the attractions
// tags landmarks/museums/outdoors — see priorityScore below), drops any
// place_id that already holds a wf_place_photo row of ANY status (that row's
// mere existence is what stops a rejected place from being re-attempted
// forever — see supabase/migrations/20260909_wf_place_photo.sql), takes the
// highest-priority `limit` of what remains, and resolves each through
// lib/commonsPhotos.js findCommonsPhoto(). Attachment rules: docs/photo-importer-rules.md.
// A resolved photo writes
// status='active'; anything findCommonsPhoto rejects (no candidate article,
// failed identity verification, no free license, no Commons file at all)
// writes status='rejected' with the reason folded into source_ref, via the
// SAME findCommonsPhoto call's onReject hook — never a second, re-derived
// diagnosis.
//
// NEVER CALLS GOOGLE. This lane exists BECAUSE Google's photo terms forbid
// storing a Places photo past 30 days (20260908_wf_photo_repair_queue.sql)
// and September's photos ledger is already exhausted — it would defeat its
// own purpose to spend against that ledger. No import of lib/spendGate.js,
// no occurrence of "places.googleapis.com" anywhere in this file or in
// lib/commonsPhotos.js.
//
// EVERY WRITE IS EFFECTIVELY ONE-SHOT, WITH ONE CONTROLLED EXCEPTION.
// The candidate query still excludes any place_id already holding a row
// UNLESS that row is exactly `source_ref=rejected:no_wiki_candidate`.
// Those rows were decided before Commons-direct existed; reopening them
// is a one-time replay of that specific miss, not a general retry loop.
// A definitive Commons-direct miss rewrites the same row to a NEW
// terminal reason (`rejected:no_direct_commons_candidate` or
// `commons_identity_*` / `license_*`) so it cannot be selected again.
// A transport failure on a replay row bumps `verified_at` only and
// keeps the old source_ref, which is what makes the fair cursor
// advance instead of resticking on the same 25 ids. Identity / license
// / chain-brand rejects are never reopened.
//
// wf_place_photo's image_url/license/attribution_text/attribution_url/
// source_ref columns are all NOT NULL (the migration's exact, agreed schema
// — no separate "reason" column). A rejected row therefore stores the empty
// sentinel REJECTED_STUB for the photo fields it has none of, and carries
// the actual reason as `source_ref: "rejected:<reason>"` instead — still a
// non-null, always-populated column, just repurposed for a row that has no
// real source to reference.
//
// VAULTING (2026-09-09, permanent-vault wiring). A resolved (active) photo
// is upserted FIRST (exactly as before), then handed to
// lib/photoVault.js#storePhotoPermanently — a sibling lane's file — which
// downloads the bytes and PATCHes storage_path/stored_at/bytes/content_type
// onto THAT SAME wf_place_photo row itself (storePhotoPermanently is its own
// idempotent read-then-write against the row; it requires the row to already
// exist, which is exactly why the upsert here happens BEFORE the vault call,
// not after). `image_url` stays the ORIGIN url (provenance/attribution,
// never overwritten by this file); `storage_path` — written by
// storePhotoPermanently, never by this file directly — is the signal
// lib/freePhoto.js uses to prefer serving our own copy. A photo that
// resolves but cannot be vaulted (license gate refusal, download/upload
// failure, the vault module not yet deployed) is still written with its
// image_url — we keep the hotlink rather than losing the place — with
// storage_path left null and the reason recorded in this run's
// `details`/pulse note (not a DB column: storage_path staying null IS the
// durable, query-able "not vaulted yet" signal every downstream reader —
// lib/freePhoto.js included — already checks for).
//
// lib/photoVault.js is loaded LAZILY (see loadStorePhotoPermanently below),
// never statically imported at the top of this file — same seam
// lib/freePhoto.js's loadVaultPublicUrl uses, and the same reason
// lib/inventoryServe.js/lib/ownedPool.js already lazy-import lib/serverCache.js
// ("keeps this module test-importable"): this file stays importable, and
// scripts/test-photo-vault-wiring.mjs stays hermetic, whether or not that
// sibling lane's file happens to be present. When it is genuinely
// unavailable (not deployed, or a caller passes storePhoto:null) vaulting
// no-ops to "not stored" rather than throwing — a photo is never lost over
// it. A DRY RUN never calls it at all (see runBackfill below) — vaulting
// downloads and uploads real bytes, which "don't touch anything" must not do.
//
// PRIORITISATION — "beat the cliff" (2026-09-09). 5,238 places' cached
// Google photos expire 2026-09-25..2026-10-04 with zero replacement lined
// up. `public.wf_photo_at_risk` (same migration) lists places with a live
// (unexpired) cached Google photo and no ACTIVE vault row yet, earliest
// expiry first, across EVERY category — not just beach/attractions, because
// the point is which places go dark first, not which places Commons covers
// best. This worker drains THAT worklist FIRST, before falling back to the
// general beach/attractions inventory scan below (which has no expiry
// pressure behind it — it is filling in coverage Google never had in the
// first place). The view's own comment records that it deliberately still
// lists a place with a REJECTED (not active) row — "rejected means no
// free-licensed substitute exists yet, not that the place stopped being at
// risk" — so this worker applies its OWN existing-row exclusion (ANY status,
// same as the general scan always has) on top of the view's results; the
// view is a reporting superset, this worker's candidate list is not.
// `runBackfill({ source })` — "repair" | "at-risk" | "all" | unset — lets
// an operator drive one worklist exclusively. "repair" is the live reader
// failure queue from photo-monitor; it is intentionally allowed to include
// food/nightlife/hotels/shopping because these are observed failures, not a
// blind catalogue scan. The SAME strict Commons identity/license resolver still
// decides whether a photo is safe to use.
import { findCommonsPhoto, distinctivePlaceTokens, splitPlacePrimaryName } from "./commonsPhotos.js";
import { installWikimediaFetchPolicy } from "./wikimediaFetchPolicy.js";
import { isUnavailableReason } from "./commonsPhotos.js";
import { CURATED_PLACE_PHOTO_IDS } from "./curatedPlacePhotos.js";
import { sbEnvHere } from "./photoRepair.js";

// The ONLY rejected source_ref this worker may reopen. Everything else
// (identity_*, license_*, geo, chain-brand, and the new direct-Commons
// terminal reasons) stays a one-shot decision. Exact string — a prefix
// match would reopen `rejected:no_wiki_candidate_something` and we do
// not have one of those, but exactness is what the regression locks.
export const REPLAY_SOURCE_REF = "rejected:no_wiki_candidate";
export const REPLAY_HOUR_MS = 3_600_000;

// 2026-10-15 COHORT WIDENING. A dry run of the unchanged matcher over rows
// that were rejected for exactly these two reasons between Sep 21 and Oct 1
// flipped 6 of 8 (Commons data changed since). Every other reason (title /
// branch / name / chain / geo / no_direct_commons_candidate / license_*)
// flipped 0 and stays closed. This is an EXPLICIT allow-list of exact
// strings — never a prefix, never a pattern, never a File: ref.
export const REPLAY_EXTRA_SOURCE_REFS = Object.freeze([
  "rejected:commons_identity_no_geo_or_city",
  "rejected:no_lead_image",
]);
export const REPLAY_SOURCE_REFS = Object.freeze([REPLAY_SOURCE_REF, ...REPLAY_EXTRA_SOURCE_REFS]);

// EACH EXTRA-COHORT ROW IS RETRIED EXACTLY ONCE. A row is only eligible
// while its verified_at is EARLIER than this checked-in instant. A definitive
// re-miss goes through the normal rejected branch of runBackfill, which
// rewrites the row with verified_at = now (> cutoff), so it drops out with no
// extra state. A hit becomes status=active and is no longer rejected at all.
// INVARIANT: this instant must not be later than the deploy time of the
// change that introduces it, or a re-miss written before the cutoff would be
// eligible again. The legacy ref (rejected:no_wiki_candidate) keeps its
// original semantics and has no cutoff.
export const REPLAY_RETRY_CUTOFF_ISO = "2026-10-15T00:00:00Z";
export const REPLAY_RETRY_CUTOFF_MS = Date.parse(REPLAY_RETRY_CUTOFF_ISO);

const DEFAULT_LIMIT = 25;
const DEFAULT_SCAN_LIMIT = 1000;
const AT_RISK_CANDIDATE_VIEW = "wf_photo_at_risk_free_candidate";
const GENERAL_CANDIDATE_VIEW = "wf_photo_general_free_candidate";
const REPAIR_QUEUE = "wf_photo_repair_queue";

// Wikimedia's own guidance (lib/wikimediaFetchPolicy.js) caps this process at
// 2 concurrent Wikimedia requests regardless of caller concurrency — this
// pool size just avoids queuing far more than that behind the semaphore at
// once.
const POOL_SIZE = 2;

// The wf_inventory categories Commons actually has coverage for (task audit,
// 2026-09-09): beach is its own category; parks/gardens/preserves, museums
// and historic landmarks are TAGS under category=attractions (see
// lib/placeCategory.js's tag vocabulary — "museums", "outdoors", "landmarks"
// — there is no separate top-level category for any of them). A plain
// business has a much lower expected yield. The :50 general run gives the four
// operating business categories a separate, capped share of its existing slots.
const TARGET_CATEGORIES = ["beach", "attractions"];
const BUSINESS_CATEGORIES = ["food", "nightlife", "shopping", "hotels"];
const BUSINESS_CANDIDATE_VIEW = "wf_photo_business_free_candidate";
const HIGH_VALUE_TAGS = new Set(["landmarks", "museums"]);

const REJECTED_STUB = Object.freeze({ image_url: "", license: "none", attribution_text: "", attribution_url: "" });

/**
 * Pure. A wf_place_photo row is replay-eligible only when it is the
 * exact pre-direct-Commons miss. Used by the candidate filter AND by
 * fetchReplayBacklog (the fake DBs in the vault-wiring guard ignore
 * query-string filters, so we re-check here rather than trusting the URL).
 */
export function isReplayEligible(row) {
  if (!row || String(row.status || "") !== "rejected") return false;
  const ref = String(row.source_ref || "");
  if (ref === REPLAY_SOURCE_REF) return true;
  if (!REPLAY_EXTRA_SOURCE_REFS.includes(ref)) return false;
  // Extra cohort: retry-once window. Fails CLOSED on a missing/garbled stamp.
  const t = Date.parse(row.verified_at || row._verified_at || "");
  return Number.isFinite(t) && t < REPLAY_RETRY_CUTOFF_MS;
}

// Legacy-ref rows keep the old "fairness touch" (verified_at bump with the
// ref preserved) on a defer/skip. Extra-cohort rows must NOT be touched: a
// bump would push verified_at past the cutoff and burn their one retry
// without any verdict.
function wantsFairnessTouch(place) {
  return !!(place && place._replay && String(place._replay_ref || REPLAY_SOURCE_REF) === REPLAY_SOURCE_REF);
}

// Words that name a SUBJECT of a photo (an animal / plant) rather than a
// venue. A replayed match whose file title carries one of these is refused
// unless the place's own name carries the same word (Discovery Cove returned
// a bird photo). Deliberately short; only ever refuses, never admits.
const REPLAY_OFF_SUBJECT_WORDS = Object.freeze([
  "bird", "birds", "parrot", "parrots", "flamingo", "flamingos", "heron", "egret", "pelican",
  "gull", "seagull", "eagle", "owl", "duck", "ducks", "butterfly", "butterflies", "bee",
  "insect", "spider", "snake", "lizard", "frog", "turtle", "fish", "shark", "ray",
  "dolphin", "manatee", "flower", "flowers", "orchid", "plant", "tree", "leaf",
]);

function plainTokens(s) {
  return String(s || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
}

/**
 * Pure. PRECISION TIGHTENING FOR REPLAYED ROWS ONLY (never applied to a
 * fresh candidate, never loosens findCommonsPhoto). findCommonsPhoto returns
 * match_confidence and source_ref "File:<name>" (no categories), so the file
 * TITLE is the evidence. A replayed match is accepted only when ALL of:
 *   1. match_confidence >= 0.85 (the matcher's strong tiers: geo_and_name 0.95,
 *      city_and_name 0.85);
 *   2. source_ref is a File: ref;
 *   3. EVERY name token of the place's primary name (generic words like "cove"
 *      or "beach" included, tokens >= 3 chars) appears in the file title
 *      (exact or plural), not just the distinctive ones;
 *   4. the title carries no animal/plant subject word the place name lacks.
 */
export function replayPhotoPassesPrecision(place, photo) {
  if (!place || !photo) return { ok: false, reason: "missing" };
  if (!(Number(photo.match_confidence) >= 0.85)) return { ok: false, reason: "weak_confidence" };
  const ref = String(photo.source_ref || "");
  if (!/^File:/i.test(ref)) return { ok: false, reason: "not_file_ref" };
  const primary = splitPlacePrimaryName(place.name);
  const titleToks = new Set(plainTokens(decodeURIComponentSafe(ref.replace(/^File:/i, "").replace(/\.[a-z0-9]{2,5}$/i, ""))));
  const nameToks = plainTokens(primary).filter((t) => t.length >= 3 && !["the", "and", "inc", "llc"].includes(t));
  const need = nameToks.length ? nameToks : distinctivePlaceTokens(primary);
  if (!need.length) return { ok: false, reason: "no_name_tokens" };
  for (const t of need) {
    const plural = t.endsWith("s") ? t.slice(0, -1) : t + "s";
    if (!titleToks.has(t) && !titleToks.has(plural)) return { ok: false, reason: "name_token_missing:" + t };
  }
  const nameSet = new Set(plainTokens(place.name));
  for (const w of REPLAY_OFF_SUBJECT_WORDS) {
    if (titleToks.has(w) && !nameSet.has(w)) return { ok: false, reason: "off_subject:" + w };
  }
  return { ok: true, reason: null };
}

function decodeURIComponentSafe(x) {
  try { return decodeURIComponent(x); } catch { return String(x); }
}

/**
 * Pure. Fair window over a replay cohort. Sorts by verified_at ASC then
 * place_id ASC (oldest attempt first), then rotates by hour-bucket so a
 * Wikimedia outage cannot restick on the same first `limit` rows forever.
 *
 * Rotation is deterministic: start = (floor(now/1h) * limit) % length.
 * A later batch becomes eligible on the next hour even if nobody wrote
 * a cursor. The worker ALSO bumps verified_at on a deferred replay row
 * so two runs in the same hour still advance — that write is a fairness
 * touch, not a new verdict (source_ref stays rejected:no_wiki_candidate).
 */
export function selectReplaySlice(rows, { limit = DEFAULT_LIMIT, now = Date.now(), demandRank = null } = {}) {
  const list = Array.isArray(rows) ? rows.filter((r) => r && r.place_id) : [];
  const byAge = (a, b) => {
    const ta = Date.parse(a.verified_at || a._verified_at || "") || 0;
    const tb = Date.parse(b.verified_at || b._verified_at || "") || 0;
    if (ta !== tb) return ta - tb;
    return String(a.place_id).localeCompare(String(b.place_id));
  };
  const cap = Math.max(1, Number(limit) || DEFAULT_LIMIT);
  const bucket = Math.floor(Number(now) / REPLAY_HOUR_MS);
  const rotate = (arr, n) => {
    if (arr.length <= n) return arr;
    const start = (bucket * n) % arr.length;
    return [...arr.slice(start), ...arr.slice(0, start)].slice(0, n);
  };
  // DEMAND FIRST (2026-10-15): places already in wf_photo_repair_queue (a
  // user-visible miss was detected) go ahead of the rest, most detections
  // first (demandRank: place_id -> 0-based rank in detections-desc order).
  // The rotation below still applies within each segment, so a persistently
  // deferring row cannot monopolise the window.
  const rank = demandRank instanceof Map ? demandRank : null;
  const demand = rank ? list.filter((r) => rank.has(r.place_id)).sort((a, b) => rank.get(a.place_id) - rank.get(b.place_id) || byAge(a, b)) : [];
  const rest = (rank ? list.filter((r) => !rank.has(r.place_id)) : list).sort(byAge);
  if (demand.length >= cap) return rotate(demand, cap);
  return [...demand, ...rotate(rest, cap - demand.length)];
}

/**
 * Pure. Renders the at-risk half of a place-photos pulse note.
 *
 * WHY THIS IS NOT JUST `at-risk ${taken}/${scanned}` (2026-09-09): three very
 * different runs all rendered the byte-identical string `at-risk 0/0`.
 *
 *   1. A run that asked for the general worklist ONLY (`source=all` /
 *      `--source=all`). Nothing was ever meant to be drained — correct.
 *   2. A run where `wf_photo_at_risk` came back EMPTY. Nothing is left to
 *      drain — the good end state, and the one we are working toward.
 *   3. A run whose worklist read THREW and was silently downgraded to
 *      general-only by the catch in runBackfill. Places keep marching toward
 *      their cache expiry and NOTHING in the pulse says so.
 *
 * (3) is an outage wearing (1)'s clothes. It is not hypothetical: the view
 * joins ~10k live `photo|places/%` cache rows against wf_inventory through
 * split_part() with no supporting index, and a cold read of it was measured at
 * 7.3s on 2026-09-09 — well inside the range where a transport timeout turns
 * into `atRiskUnavailable`. Eleven consecutive `at-risk 0/0` pulses that day
 * were read as a drain bug when they were in fact case (1) by hand, which is
 * exactly the confusion this removes: the note now names which one happened.
 *
 * `atRiskUnavailable` is checked FIRST and outranks `source` — a failed read is
 * the more urgent fact even if the caller had also asked for something narrower.
 */
export function describeAtRisk({ atRiskUnavailable, atRiskTaken, atRiskScanned, source, atRiskStatus, atRiskCode, atRiskRetried } = {}) {
  if (atRiskUnavailable) {
    const why = [atRiskStatus != null ? `HTTP ${atRiskStatus}` : null, atRiskCode || null].filter(Boolean).join("/");
    return `at-risk UNAVAILABLE (${AT_RISK_CANDIDATE_VIEW} read failed${why ? ` — ${why}` : ""}${atRiskRetried ? ", retried once" : ""} — general scan only)`;
  }
  if (source === "all") return "at-risk skipped (source=all)";
  return `at-risk ${atRiskTaken || 0}/${atRiskScanned || 0}${atRiskRetried ? " (retried)" : ""}`;
}

/**
 * Pure. The replay half of the pulse note. Empty backlog and unreadable
 * backlog are opposite facts: 0 rows we observed is idle; a thrown read
 * wearing "replay 0/0" is how 1,636 legacy rows silently disappear.
 */
export function describeReplay({ replayUnavailable, replayTaken, replayBacklog, source } = {}) {
  if (replayUnavailable) return "replay UNAVAILABLE (wf_place_photo backlog read failed — fresh drain only)";
  if (source === "at-risk") return "replay skipped (source=at-risk)";
  return `replay ${replayTaken || 0}/${replayBacklog || 0}`;
}

/**
 * Pure. The repair half of the pulse note.
 *
 * `repair 0/278 ... 278 already covered` read as "278 queue rows are covered
 * but never closed" (2026-10-27). It is neither a close nor a defect: this
 * worker only attempts a queued place that has NO wf_place_photo decision yet.
 * A queued place with a decided row (Commons already said rejected, or it is
 * active) is skipped by design - the Commons lane has nothing left to try - and
 * is closed ONLY by lib/photoRepair.js, from evidence (a fresh same-place cache
 * hit or an active vault row). A photo_ref sitting in wf_inventory is not that
 * evidence: it is the ref a paid Google fetch would need, which is exactly why
 * the row is classified source-unavailable. The note now says so.
 */
export function describeRepair({ repairTaken, repairScanned, repairDecided, repairUnavailable } = {}) {
  if (repairUnavailable) return "repair UNAVAILABLE (queue read failed)";
  const base = `repair ${repairTaken || 0}/${repairScanned || 0}`;
  const decided = Number(repairDecided) || 0;
  return decided > 0 ? `${base} (${decided} queued place(s) already decided by wf_place_photo; only photo-repair closes them)` : base;
}

function headers(s) {
  return { apikey: s.key, Authorization: "Bearer " + s.key, "content-type": "application/json" };
}

const quoteId = (id) => `"${String(id).replace(/["\\]/g, "\\$&")}"`;

/**
 * Pure. Higher score = scanned/attempted first. Beach places and the two
 * attractions tags Commons covers best (well-known monuments/museums almost
 * always have a dedicated, easy-to-verify Wikipedia article) outrank a
 * park/garden ("outdoors"), which outranks a generic attractions row with
 * none of these tags — still worth trying, just less likely to resolve.
 */
export function priorityScore(row) {
  if (row && row.category === "beach") return 4;
  const tags = Array.isArray(row && row.tags) ? row.tags : [];
  if (tags.some((t) => HIGH_VALUE_TAGS.has(t))) return 3;
  if (tags.includes("outdoors")) return 2;
  return 1;
}

// PostgREST CAPS EVERY RESPONSE AT ITS `max-rows` SETTING — 1000 on this
// project — REGARDLESS of the `limit` asked for. So a single request could
// never see past the first 1000 rows, and because the scan is ordered by
// place_id with no cursor, every run re-read the SAME 1000 rows forever.
//
// Measured 2026-09-09: 5,757 OPERATIONAL beach/attractions rows exist;
// `--scan=5000` reported `scanned=1000`; successive runs fell from 9 active
// per 100 attempted to 1 per 100 as that one window filled with rejected
// rows, and 4,757 eligible places were unreachable by any invocation. The
// lane looked like it was "running out of Commons coverage" when it had
// simply run out of the only rows it could see.
//
// Fixed by keyset pagination on the primary key: each page asks for rows
// strictly after the last place_id seen, so the scan advances through the
// whole table across pages. Keyset, not offset, because place_id is the
// index we are already ordering by and OFFSET degrades linearly on deep
// pages. A short page means the table is exhausted, which is the only
// termination condition that does not assume the server's cap.
const PAGE_ROWS = 1000;

async function fetchCandidateInventory(s, scanLimit) {
  // Filter decided places in SQL BEFORE the bounded page. Paging raw inventory
  // only advanced inside one invocation: the scheduled scan=1000 restarted at
  // the same 1000 decided places forever. Legacy replay keeps its own worklist.
  const catList = TARGET_CATEGORIES.map((c) => encodeURIComponent(c)).join(",");
  const want = Math.max(1, scanLimit);
  const rows = [];
  let cursor = "";
  while (rows.length < want) {
    const pageSize = Math.min(PAGE_ROWS, want - rows.length);
    const after = cursor ? `&place_id=gt.${encodeURIComponent(cursor)}` : "";
    const r = await fetch(
      `${s.url}/rest/v1/${GENERAL_CANDIDATE_VIEW}?select=place_id,name,lat,lng,category,tags&category=in.(${catList})&status=eq.OPERATIONAL${after}&order=place_id.asc&limit=${pageSize}`,
      { headers: headers(s), cache: "no-store" }
    );
    if (!r.ok) {
      const err = new Error(`${GENERAL_CANDIDATE_VIEW} read failed: HTTP ${r.status}`);
      err.status = r.status;
      throw err;
    }
    const page = await r.json();
    if (!Array.isArray(page) || page.length === 0) break;
    rows.push(...page);
    const last = page[page.length - 1];
    if (!last || typeof last.place_id !== "string" || !last.place_id) break;
    if (last.place_id === cursor) break; // defensive: never loop on a stuck cursor
    cursor = last.place_id;
    if (page.length < pageSize) break; // short page => table exhausted
  }
  return rows;
}

// The DB excludes existing decisions, open repairs and actual stored/direct/gallery
// covers before LIMIT. Keep the code-owned static cover exclusions in their one registry.
async function fetchBusinessCandidates(s, scanLimit, deadlineAt) {
  const params = new URLSearchParams({
    select: "place_id,name,lat,lng,category,city",
    place_id: `not.in.(${CURATED_PLACE_PHOTO_IDS.join(",")})`,
    order: "category_position.asc,category.asc,place_id.asc",
    limit: String(scanLimit),
  });
  const remaining = deadlineAt == null ? 12000 : Math.min(12000, deadlineAt - Date.now());
  const response = await fetch(`${s.url}/rest/v1/${BUSINESS_CANDIDATE_VIEW}?${params}`, {
    headers: headers(s), cache: "no-store", signal: AbortSignal.timeout(Math.max(1, remaining)),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const rows = await response.json();
  if (!Array.isArray(rows)) throw new Error("invalid candidate list");
  return rows.slice(0, scanLimit).filter(row => row?.place_id && BUSINESS_CATEGORIES.includes(row.category)
    && !CURATED_PLACE_PHOTO_IDS.includes(row.place_id));
}

function selectBusinessCandidates(rows, limit, now) {
  const groups = BUSINESS_CATEGORIES.map(category => rows.filter(row => row.category === category));
  const hour = Math.floor(new Date(now).getTime() / 3600000) || 0;
  const offset = ((hour % groups.length) + groups.length) % groups.length;
  const ordered = [];
  for (let rank = 0; ordered.length < limit && groups.some(group => rank < group.length); rank++) {
    for (let i = 0; i < groups.length && ordered.length < limit; i++) {
      const row = groups[(i + offset) % groups.length][rank];
      if (row) ordered.push(row);
    }
  }
  return ordered;
}

// wf_photo_at_risk_free_candidate is the worker-safe subset of
// wf_photo_at_risk: it excludes terminal wf_place_photo decisions while
// preserving the one legacy rejected:no_wiki_candidate cohort that the
// direct-Commons replay is allowed to revisit. This prevents the 1000-row
// PostgREST cap from letting already-decided rows starve later actionable
// places. It orders by `earliest_expiry asc`; requested explicitly here too
// rather than trusted implicitly, since Postgres does not guarantee a view's
// internal ORDER BY survives an outer SELECT ... LIMIT unless the outer
// query asks for it as well. `fetchLimit`, not the caller's `limit`: the
// view deliberately still lists a place with a REJECTED (non-active) row
// (its own comment: "rejected means no free-licensed substitute exists yet,
// not that the place stopped being at risk"), so a page sized to exactly
// `limit` could come back mostly/entirely already-decided after this
// worker's own existing-row exclusion runs, starving the at-risk portion of
// the budget for no reason — scan wide, like the general inventory scan
// already does with `scanLimit`, then filter and slice to `limit` below.
// Exactly one retry for a transient SQLSTATE/server failure, on the CURRENT
// actionable free-candidate view. Every attempt stays inside the worker clock.
async function readAtRiskOnce(s, fetchLimit, deadlineAt) {
  const remaining = deadlineAt == null ? 12000 : Math.min(12000, deadlineAt - Date.now());
  const r = await fetch(
    `${s.url}/rest/v1/${AT_RISK_CANDIDATE_VIEW}?select=place_id,name,category,earliest_expiry&order=earliest_expiry.asc&limit=${Math.max(1, fetchLimit)}`,
    // fetchAtRiskWorklist owns the bounded retry, including this first attempt.
    { headers: { ...headers(s), "x-wf-retry-owner": "photo-at-risk" }, cache: "no-store", signal: AbortSignal.timeout(Math.max(1, remaining)) }
  );
  if (r.ok) return { ok: true, rows: await r.json() };
  let code = null;
  try { const body = await r.json(); code = typeof body?.code === "string" && /^[A-Z0-9]{5,8}$/.test(body.code) ? body.code : null; } catch {}
  return { ok: false, status: r.status, code };
}

async function fetchAtRiskWorklist(s, fetchLimit, deadlineAt) {
  let retried = false;
  try {
    let attempt = await readAtRiskOnce(s, fetchLimit, deadlineAt);
    const transient = !attempt.ok && (attempt.code === "57014" || (attempt.status >= 500 && attempt.status <= 599));
    if (transient && (deadlineAt == null || Date.now() < deadlineAt)) {
      retried = true;
      attempt = await readAtRiskOnce(s, fetchLimit, deadlineAt);
    }
    if (!attempt.ok) {
      const error = new Error(`${AT_RISK_CANDIDATE_VIEW} read failed: HTTP ${attempt.status}${attempt.code ? ` (${attempt.code})` : ""}`);
      error.status = attempt.status;
      error.code = attempt.code;
      throw error;
    }
    return { rows: attempt.rows, retried };
  } catch (error) {
    error.retried = retried;
    throw error;
  }
}

// STARVATION FIX (2026-11-27, owner: "images are missing all over"). The
// queue is read highest-detections first, and its first 1,000 rows are all
// places Commons already decided, so every hourly repair run read the same
// 1,000 decided rows and attempted ZERO (pulse: "repair 0/1000 (1000 queued
// place(s) already decided ...)") while 1,962 open / budget_blocked places
// further down had never been tried once. When the first window holds fewer
// undecided places than this run can attempt, keep paging (bounded) and take
// only the UNDECIDED rows from the later pages, so the free Commons lane
// reaches them. Decided rows from the first window still count in the note.
const REPAIR_PAGE_ROWS = 1000;
const REPAIR_MAX_PAGES = 10;

async function readRepairQueuePage(s, size, offset) {
  const r = await fetch(
    `${s.url}/rest/v1/${REPAIR_QUEUE}?select=place_id,detections,last_seen_at,status&status=in.(open,budget_blocked)&order=detections.desc,last_seen_at.desc,place_id.asc&limit=${Math.max(1, size)}&offset=${Math.max(0, offset)}`,
    { headers: headers(s), cache: "no-store" }
  );
  if (!r.ok) {
    const err = new Error(`${REPAIR_QUEUE} read failed: HTTP ${r.status}`);
    err.status = r.status;
    throw err;
  }
  const queue = await r.json();
  return (Array.isArray(queue) ? queue : []).map((row) => row && row.place_id).filter(Boolean);
}

async function fetchRepairQueueWorklist(s, fetchLimit, wantUndecided = 0) {
  const first = Math.max(1, Math.min(REPAIR_PAGE_ROWS, fetchLimit));
  const ids = await readRepairQueuePage(s, first, 0);
  if (wantUndecided > 0 && ids.length === first) {
    let undecided = 0;
    try {
      const seen = await fetchExistingPhotoRows(s, ids);
      undecided = ids.filter((id) => !seen.has(id)).length;
      for (let page = 1, offset = first; undecided < wantUndecided && page < REPAIR_MAX_PAGES; page++, offset += REPAIR_PAGE_ROWS) {
        const more = await readRepairQueuePage(s, REPAIR_PAGE_ROWS, offset);
        if (!more.length) break;
        const decided = await fetchExistingPhotoRows(s, more);
        for (const id of more) if (!decided.has(id)) { ids.push(id); undecided++; }
        if (more.length < REPAIR_PAGE_ROWS) break;
      }
    } catch {
      // A failed deeper read never costs the first window: run on what we have.
    }
  }
  const inventory = await fetchInventoryByIds(s, ids);
  const order = new Map(ids.map((id, i) => [id, i]));
  return inventory
    .filter((row) => row && row.status === "OPERATIONAL" && row.place_id)
    .sort((a, b) => (order.get(a.place_id) ?? Number.MAX_SAFE_INTEGER) - (order.get(b.place_id) ?? Number.MAX_SAFE_INTEGER));
}

// Lazily-loaded real lib/photoVault.js#storePhotoPermanently, cached after
// the first successful load. See the header comment above for why this is a
// dynamic import rather than a static one. Resolves to `null` (never
// throws) when the sibling module is unavailable — callers treat that
// identically to a real `{ stored: false, reason: "vault unavailable" }`.
let _cachedStorePhotoPermanently;
async function loadStorePhotoPermanently() {
  if (_cachedStorePhotoPermanently !== undefined) return _cachedStorePhotoPermanently;
  try {
    const mod = await import("./photoVault.js");
    _cachedStorePhotoPermanently = typeof mod.storePhotoPermanently === "function" ? mod.storePhotoPermanently : null;
  } catch {
    _cachedStorePhotoPermanently = null;
  }
  return _cachedStorePhotoPermanently;
}

async function fetchExistingPhotoRows(s, ids) {
  const existing = new Map();
  const CHUNK = 200;
  for (let i = 0; i < ids.length; i += CHUNK) {
    const chunk = ids.slice(i, i + CHUNK);
    const r = await fetch(
      `${s.url}/rest/v1/wf_place_photo?select=place_id,source_ref,status,verified_at&place_id=in.(${encodeURIComponent(chunk.map(quoteId).join(","))})`,
      { headers: headers(s), cache: "no-store" }
    );
    if (!r.ok) {
      const err = new Error(`wf_place_photo read failed: HTTP ${r.status}`);
      err.status = r.status;
      throw err;
    }
    const rows = await r.json();
    for (const row of rows) {
      if (row && row.place_id) existing.set(row.place_id, row);
    }
  }
  return existing;
}

async function fetchInventoryByIds(s, ids) {
  if (!ids.length) return [];
  const out = [];
  const CHUNK = 100;
  for (let i = 0; i < ids.length; i += CHUNK) {
    const chunk = ids.slice(i, i + CHUNK);
    const r = await fetch(
      `${s.url}/rest/v1/wf_inventory?select=place_id,name,lat,lng,category,tags,status&place_id=in.(${encodeURIComponent(chunk.map(quoteId).join(","))})`,
      { headers: headers(s), cache: "no-store" }
    );
    if (!r.ok) {
      const err = new Error(`wf_inventory id-read failed: HTTP ${r.status}`);
      err.status = r.status;
      throw err;
    }
    const page = await r.json();
    if (Array.isArray(page)) out.push(...page);
  }
  return out;
}

// Dedicated read of the 1,636-row production backlog. The inventory /
// at-risk scans cannot see a rejected row they already decided — that is
// the whole bug this replay exists to fix — so we ask wf_place_photo
// directly, then join inventory for name/coords. No new table.
// PostgREST reserves , . : ( ) inside in-lists, so every value MUST be
// double-quoted ("rejected:no_lead_image" contains ':'). Exported so the guard
// asserts on the real builder output.
export function replaySourceRefInList() {
  return encodeURIComponent(REPLAY_SOURCE_REFS.map((v) => '"' + v + '"').join(","));
}

async function fetchReplayBacklog(s, scanLimit) {
  const r = await fetch(
    `${s.url}/rest/v1/wf_place_photo?select=place_id,source_ref,status,verified_at&status=eq.rejected&source_ref=in.(${replaySourceRefInList()})&order=verified_at.asc,place_id.asc&limit=${Math.max(1, scanLimit)}`,
    { headers: headers(s), cache: "no-store" }
  );
  if (!r.ok) {
    const err = new Error(`wf_place_photo replay read failed: HTTP ${r.status}`);
    err.status = r.status;
    throw err;
  }
  const photos = (await r.json() || []).filter(isReplayEligible);
  const ids = photos.map((p) => p.place_id);
  const inv = await fetchInventoryByIds(s, ids);
  const byId = new Map(inv.map((row) => [row.place_id, row]));
  const out = [];
  for (const p of photos) {
    const row = byId.get(p.place_id);
    if (!row || typeof row.name !== "string" || !row.name.trim()) continue;
    out.push({
      ...row,
      _replay: true,
      _replay_ref: p.source_ref,
      verified_at: p.verified_at,
    });
  }
  return out;
}

// place_id -> 0-based rank by detections desc, for the demand-first replay
// order. A failed/absent queue degrades to "no demand ordering" (empty map),
// never to a failed run: the order is an optimisation, not a gate.
async function fetchRepairDemandRank(s) {
  const rank = new Map();
  try {
    const r = await fetch(
      `${s.url}/rest/v1/${REPAIR_QUEUE}?select=place_id,detections&order=detections.desc,last_seen_at.desc&limit=2000`,
      { headers: headers(s), cache: "no-store" }
    );
    if (!r.ok) return rank;
    const rows = await r.json();
    for (const row of Array.isArray(rows) ? rows : []) {
      if (row && row.place_id && !rank.has(row.place_id)) rank.set(row.place_id, rank.size);
    }
  } catch {
    // ordering only
  }
  return rank;
}

// 2026-09-17 (oversized-original fix, retry pass). Reads a bounded page of
// ACTIVE rows that never got a vault copy — a row can go active with
// storage_path staying null forever if its ONE vault attempt (right after
// resolution, above) failed for a reason that was really just "too big" or
// "timed out" (before the rendition fix) or a one-off upload error; nothing
// else in this file ever revisits it, because the candidate scans above only
// exclude a place_id that ALREADY has a row — they never look at whether
// that row got vaulted. `limit` bounds this to a small page per run, the
// same read+download+upload cost as a fresh candidate, so this can never
// balloon a run's own time budget.
async function fetchUnvaultedActiveRows(s, limit) {
  const r = await fetch(
    `${s.url}/rest/v1/wf_place_photo?select=place_id,image_url,license,width&status=eq.active&storage_path=is.null&order=verified_at.asc&limit=${Math.max(1, limit)}`,
    { headers: headers(s), cache: "no-store" }
  );
  if (!r.ok) {
    const err = new Error(`wf_place_photo unvaulted-active read failed: HTTP ${r.status}`);
    err.status = r.status;
    throw err;
  }
  const rows = await r.json();
  return Array.isArray(rows) ? rows : [];
}

async function upsertPhotoRow(s, row, freshBusiness = false) {
  const prefer = freshBusiness ? "resolution=ignore-duplicates,return=representation" : "resolution=merge-duplicates,return=minimal";
  const r = await fetch(`${s.url}/rest/v1/wf_place_photo${freshBusiness ? "?select=place_id" : ""}`, {
    method: "POST",
    cache: "no-store",
    headers: { ...headers(s), Prefer: prefer },
    body: JSON.stringify([row]),
  });
  if (!r.ok) throw new Error(`wf_place_photo write failed for ${row.place_id}: HTTP ${r.status}`);
  return !freshBusiness || (await r.json()).some(saved => saved.place_id === row.place_id);
}

async function markRepairRecovered(s, place, photo, nowIso) {
  const placeId = place && place.place_id;
  if (!placeId) return;
  const r = await fetch(`${s.url}/rest/v1/${REPAIR_QUEUE}?place_id=eq.${encodeURIComponent(placeId)}`, {
    method: "PATCH",
    cache: "no-store",
    headers: { ...headers(s), Prefer: "return=minimal" },
    body: JSON.stringify({
      status: "recovered",
      recovery_source: "wikimedia-free-photo",
      recovery_ref: photo && photo.source_ref ? photo.source_ref : null,
      attribution: {
        source: "wikimedia",
        attribution_text: photo && photo.attribution_text ? photo.attribution_text : null,
        attribution_url: photo && photo.attribution_url ? photo.attribution_url : null,
        license: photo && photo.license ? photo.license : null,
        recovered_at: nowIso,
      },
      last_error: null,
      updated_at: nowIso,
    }),
  });
  if (!r.ok) throw new Error(`${REPAIR_QUEUE} recovery patch failed for ${placeId}: HTTP ${r.status}`);
}

async function pool(items, n, fn) {
  const q = items.slice();
  await Promise.all(
    Array.from({ length: Math.max(1, n) }, async () => {
      while (q.length) {
        const it = q.shift();
        await fn(it);
      }
    })
  );
}

/**
 * The whole backfill pass, as one importable function. `resolvePhoto`
 * defaults to the real lib/commonsPhotos.js findCommonsPhoto and `storePhoto`
 * to the real (lazily-loaded) lib/photoVault.js#storePhotoPermanently, so
 * tests can inject fabricated doubles for both without a network call and
 * without lib/photoVault.js needing to exist at all.
 *
 * `source`: "at-risk" drains ONLY wf_photo_at_risk; "all" drains ONLY the
 * general beach/attractions inventory scan (byte-identical to this
 * function's pre-vault behaviour); unset (the default, and what the cron
 * fires with on schedule) drains wf_photo_at_risk FIRST, earliest expiry
 * first, then fills whatever of `limit` is left from the general scan. See
 * the header comment for why.
 */
export async function runBackfill({
  limit = DEFAULT_LIMIT,
  scanLimit = DEFAULT_SCAN_LIMIT,
  dryRun = false,
  sbEnv,
  resolvePhoto = findCommonsPhoto,
  storePhoto,
  source,
  // Injectable Wikimedia controller. Production omits it and uses
  // installWikimediaFetchPolicy(). Tests inject { canRequest: () => false }
  // to prove the backoff-skip path still advances the replay cursor.
  wikimedia: injectedWikimedia,
  // Injectable clock for selectReplaySlice — tests prove hour-rotation
  // without waiting a real hour. Production omits it.
  now = Date.now(),
  // Absolute epoch-ms after which NO NEW candidate is started. Not a timeout on
  // work already in flight — the at most POOL_SIZE candidates already running
  // finish, their rows land, and the run reports what it actually did.
  //
  // WHY THIS EXISTS (2026-09-09, measured in production). The first scheduled
  // hourly run after v8.56.14 returned **504** and wrote NOTHING: no pulse, no
  // decisions, no trace except a Vercel status code. `maxDuration` on the cron
  // route was 60s, and 25 candidates — each up to four Wikimedia calls at
  // POOL_SIZE 2, plus a full-resolution Commons download and upload for every
  // hit, on top of an at-risk view read measured at 4.7s warm and 12.4s cold —
  // does not fit in 60s. The platform killed the function mid-flight, and
  // because the route does not pulse until runBackfill RETURNS, the job could
  // not report that it had been killed. A cron that fails this way is invisible
  // to app/api/cron/job-watch, which is the exact failure class
  // scripts/check-cron-honesty.mjs exists to prevent one layer up.
  //
  // Raising maxDuration alone would only buy the same silent failure a bigger
  // clock. The fix is a budget the WORKER owns, set safely inside the
  // platform's, so the run always ends by choosing to stop rather than by being
  // killed — and always gets to say so.
  deadlineAt = null,
  // Bounded re-attempt count for ACTIVE rows already missing a vault copy
  // (2026-09-17). 0 (the default) runs NONE of this — every existing caller
  // that does not pass this keeps byte-identical behaviour. The production
  // cron route passes a small positive number explicitly (see that route's
  // header for why "inside the existing cron" rather than a second job).
  revaultLimit = 0,
} = {}) {
  const s = sbEnv || sbEnvHere();
  if (!s) {
    return { ok: false, reason: "SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY missing", attempted: 0, active: 0, rejected: 0, failed: 0 };
  }

  // The RETURNED CONTROLLER, not a bare install call. lib/wikimediaFetchPolicy.js's
  // own header specifies this exact use: "the cron asks controller.canRequest()
  // before starting the NEXT Wikipedia candidate, so unstarted candidates are not
  // stamped into the attempt ledger." That is precisely the hazard here — a
  // candidate started during a Retry-After window gets the policy's SYNTHETIC 429,
  // resolves to nothing, and (before this change) earned a permanent rejected row
  // for a request that never reached Wikimedia at all.
  const wikimedia =
    injectedWikimedia && typeof injectedWikimedia.canRequest === "function"
      ? injectedWikimedia
      : installWikimediaFetchPolicy();
  // storePhoto:null is a legitimate injected double ("simulate the vault
  // module being absent") — only an OMITTED storePhoto (undefined) falls
  // through to the lazy real loader.
  const doStore = storePhoto !== undefined ? storePhoto : await loadStorePhotoPermanently();

  // ── BOUNDED RE-VAULT PASS (2026-09-17) — see fetchUnvaultedActiveRows'
  // comment for why this exists. Runs FIRST, before the at-risk/general
  // candidate work below and independent of whatever those paths do (an
  // at-risk read failure, an empty scan, ...) still lets this small page get
  // its turn. Skipped entirely on a dry run (no bytes downloaded/uploaded,
  // matching this whole file's existing dry-run contract) or when
  // revaultLimit is 0 (every existing caller that omits it). ──
  let revaultAttempted = 0,
    revaulted = 0,
    revaultFailed = 0;
  const revaultDetails = [];
  if (!dryRun && revaultLimit > 0 && doStore) {
    let unvaultedRows = [];
    try {
      unvaultedRows = await fetchUnvaultedActiveRows(s, revaultLimit);
    } catch {
      // An unreadable page is a non-event here, same as every other
      // "table/view not there yet" branch in this file — the ordinary
      // candidate work below still runs.
      unvaultedRows = [];
    }
    for (const row of unvaultedRows) {
      if (deadlineAt != null && Date.now() >= deadlineAt) break;
      revaultAttempted++;
      let vaultResult;
      try {
        vaultResult = await doStore(
          { placeId: row.place_id, sourceUrl: row.image_url, source: "wikimedia", license: row.license, width: row.width },
          { env: { SUPABASE_URL: s.url, SUPABASE_SERVICE_ROLE_KEY: s.key } }
        );
      } catch (e) {
        vaultResult = { stored: false, reason: "vault threw: " + String((e && e.message) || e) };
      }
      const stored = !!(vaultResult && vaultResult.stored);
      if (stored) revaulted++;
      else revaultFailed++;
      revaultDetails.push({
        placeId: row.place_id,
        outcome: "revault",
        vaulted: stored,
        vaultReason: stored ? null : (vaultResult && vaultResult.reason) || "unknown",
      });
    }
  }
  const revaultInfo = { revaultAttempted, revaulted, revaultFailed };

  const wantRepair = source === "repair";
  const wantAtRisk = source !== "all" && source !== "repair";
  const wantGeneral = source !== "at-risk" && source !== "repair";

  let repairRows = [];
  let repairUnavailable = false;
  let repairStatus = null;
  if (wantRepair) {
    try {
      repairRows = await fetchRepairQueueWorklist(s, scanLimit, limit);
    } catch (e) {
      repairUnavailable = true;
      repairStatus = e && e.status != null ? e.status : null;
    }
    if (repairUnavailable) {
      return {
        ok: true, attempted: 0, active: 0, rejected: 0, failed: 0,
        repairUnavailable: true, repairStatus, ...revaultInfo, details: revaultDetails,
        note: `unavailable: place-photos ${REPAIR_QUEUE} read failed (HTTP ${repairStatus != null ? repairStatus : "unknown"})`,
      };
    }
  }

  // ── STEP 1: the at-risk worklist, earliest expiry first ─────────────────
  let atRiskRows = [];
  let atRiskUnavailable = false;
  let atRiskStatus = null;
  let atRiskCode = null;
  let atRiskRetried = false;
  if (wantAtRisk) {
    try {
      const worklist = await fetchAtRiskWorklist(s, scanLimit, deadlineAt);
      atRiskRows = worklist.rows;
      atRiskRetried = worklist.retried;
    } catch (e) {
      // The vault migration (and its view) may not have landed yet on this
      // environment — an operational non-event: "at-risk" mode reports it
      // below; the default combined mode just falls through to the general
      // scan, same shape as the pre-existing wf_place_photo-unavailable
      // handling further down.
      atRiskUnavailable = true;
      atRiskStatus = e && e.status != null ? e.status : null;
      atRiskCode = e && e.code ? e.code : null;
      atRiskRetried = !!(e && e.retried);
    }
  }
  if (source === "at-risk" && atRiskUnavailable) {
    // THE PREFIX IS THE FIX (2026-09-09). This is the exact path that filed
    // "place-photos: wf_photo_at_risk unavailable" in production at
    // 19:35:19Z and was read as idle by both lib/jobPulse.js's classifyHealth
    // (attempted=0, consecutive_zero=0 matched the idle branch) and
    // public.wf_job_health's `dead` expression (also gated on attempted>0 OR
    // failed>0) — a job that cannot even READ its worklist never gets to
    // ATTEMPT, so it could stay dead forever and never page. `unavailable:`
    // at column 0 is lib/jobPulse.js's DETERMINISTIC_NOTE_PREFIX — a required
    // input could not be read, which is deterministic infrastructure failure,
    // never "nothing to do". The route composes the final pulse note WITHOUT
    // re-wrapping this in a `place-photos: ` prefix precisely so the anchor
    // survives — see app/api/cron/place-photos/route.js.
    return {
      ok: true,
      attempted: 0,
      active: 0,
      rejected: 0,
      failed: 0,
      atRiskUnavailable: true,
      atRiskStatus,
      atRiskCode,
      atRiskRetried,
      ...revaultInfo,
      details: revaultDetails,
      note: `unavailable: place-photos ${AT_RISK_CANDIDATE_VIEW} read failed (HTTP ${atRiskStatus != null ? atRiskStatus : "unknown"}${atRiskCode ? `/${atRiskCode}` : ""}${atRiskRetried ? ", retried once" : ""})`,
    };
  }

  // ── STEP 2: the general beach/attractions inventory scan. Always fetched
  //      when wanted (at-risk-only mode never reaches here) — how MANY
  //      at-risk rows survive this worker's own existing-row exclusion is
  //      not known until after that filter runs below (the view can return
  //      mostly already-rejected rows on purpose, see fetchAtRiskWorklist's
  //      comment), so skipping this fetch on a raw pre-filter row count
  //      would risk under-filling `limit` for no real saving — it is one
  //      more cheap REST call, not a second network round-trip per row. ──
  let inventory = [];
  let businessRows = [];
  let businessError = null;
  // At the scheduled limit of 25 this is at most four places. A small test or
  // one-off run never displaces its sole original slot. The two reads together
  // stay within the existing scan allowance, as do the subsequent resolutions.
  const businessCap = source === "all" ? Math.min(4, Math.floor(limit / 5), Math.floor(scanLimit / 5)) : 0;
  const businessScan = businessCap ? Math.min(businessCap * 10, Math.floor(scanLimit / 5)) : 0;
  if (businessScan) {
    try { businessRows = await fetchBusinessCandidates(s, businessScan, deadlineAt); }
    catch (error) { businessError = String(error?.message || error); }
  }
  if (wantGeneral) {
    try {
      inventory = await fetchCandidateInventory(s, businessError ? scanLimit : scanLimit - businessScan);
    } catch (e) {
      const status = e && e.status != null ? e.status : null;
      return {
        ok: false,
        reason: `${GENERAL_CANDIDATE_VIEW} unavailable (${status != null ? status : (e && e.message) || e})`,
        attempted: 0,
        active: 0,
        rejected: 0,
        failed: 0,
        ...revaultInfo,
        details: revaultDetails,
      };
    }
  }

  // A place_id decided once (any wf_place_photo status — active OR
  // rejected) is NEVER re-attempted from EITHER worklist — the same
  // invariant the general scan always held, now shared across both. First
  // occurrence wins if a place_id somehow appears in both lists.
  const seenIds = new Set();
  const dedupedRepair = [];
  for (const row of repairRows) {
    if (!row || !row.place_id || seenIds.has(row.place_id)) continue;
    seenIds.add(row.place_id);
    dedupedRepair.push(row);
  }
  const dedupedAtRisk = [];
  for (const row of atRiskRows) {
    if (seenIds.has(row.place_id)) continue;
    seenIds.add(row.place_id);
    dedupedAtRisk.push(row);
  }
  const dedupedInventory = [];
  for (const row of [...inventory, ...businessRows]) {
    if (seenIds.has(row.place_id)) continue;
    seenIds.add(row.place_id);
    dedupedInventory.push(row);
  }

  let existing;
  try {
    existing = await fetchExistingPhotoRows(s, [...dedupedRepair, ...dedupedAtRisk, ...dedupedInventory].map((r) => r.place_id));
  } catch (e) {
    // wf_place_photo may not exist yet on this environment (the base
    // migration has not landed) — an operational non-event, not a worker
    // failure, same shape as lib/photoRepair.js's queueUnavailable handling.
    const status = e && e.status != null ? e.status : null;
    return { ok: true, attempted: 0, active: 0, rejected: 0, failed: 0, tableUnavailable: true, tableStatus: status, ...revaultInfo, details: revaultDetails };
  }

  // Global replay backlog (the 1,636). source=at-risk stays on the cliff
  // worklist only — those replay-eligible at-risk rows still get a turn
  // via the scan filter below, just not the dedicated photo-table read.
  //
  // An unreadable backlog is NOT an empty backlog. Catching the throw and
  // continuing with [] made 1,636 rows vanish while the pulse still read
  // as replay 0/0. Flag it; the cron note/JSON must say UNAVAILABLE.
  let backlog = [];
  let replayUnavailable = false;
  let replayStatus = null;
  if (source !== "at-risk") {
    try {
      backlog = await fetchReplayBacklog(s, scanLimit);
    } catch (e) {
      replayUnavailable = true;
      replayStatus = e && e.status != null ? e.status : null;
      backlog = [];
    }
  }

  const replayById = new Map();
  for (const row of backlog) {
    if (row && row.place_id && !replayById.has(row.place_id)) replayById.set(row.place_id, row);
  }
  for (const row of [...dedupedAtRisk, ...dedupedInventory]) {
    if (!isReplayEligible(existing.get(row.place_id))) continue;
    if (replayById.has(row.place_id)) continue;
    replayById.set(row.place_id, {
      ...row,
      _replay: true,
      _replay_ref: existing.get(row.place_id).source_ref,
      verified_at: existing.get(row.place_id).verified_at,
    });
  }
  // Slice by the RUN budget (`limit`, typically 25), never scanLimit
  // (typically 1000). start = (hour * limit) % length is a no-op when
  // cap === length === 1000 — that is the starvation the hour rotation
  // exists to prevent.
  const demandRank = replayById.size ? await fetchRepairDemandRank(s) : new Map();
  const replayPool = selectReplaySlice([...replayById.values()], { limit, now, demandRank });

  // THE ORDER THAT MATTERS: at-risk FRESH (already earliest-expiry-first)
  // then a reserved replay window, then the general scan. Replay gets half
  // the budget whenever a backlog exists so the fresh drain cannot starve
  // the 1,636, and the fresh drain still gets the other half so replay
  // cannot starve new places either. When only one side exists, it takes
  // the full limit.
  const repairNew = dedupedRepair.filter((r) => !existing.has(r.place_id));
  const atRiskNew = dedupedAtRisk.filter((r) => !existing.has(r.place_id));
  const businessIds = new Set(businessRows.map(row => row.place_id));
  const businessPool = dedupedInventory.filter(row => businessIds.has(row.place_id) && !existing.has(row.place_id));
  const generalPool = dedupedInventory
    .filter((r) => !businessIds.has(r.place_id) && !existing.has(r.place_id))
    .sort((a, b) => priorityScore(b) - priorityScore(a));

  let repairCandidates = [];
  let replayCandidates = [];
  let atRiskCandidates = [];
  let generalCandidates = [];
  let businessCandidates = [];
  if (wantRepair) {
    repairCandidates = repairNew.slice(0, limit);
    // Leftover hourly budget (the repair queue is usually shorter than
    // `limit`) drains the replay cohort instead of idling. Same pool, same
    // demand-first order, same per-run cap — no new cron, no extra load.
    const leftover = Math.max(0, limit - repairCandidates.length);
    replayCandidates = replayPool.slice(0, leftover).map((r) => ({ ...r, _replay: true }));
  } else {
    const replayTakeN = replayPool.length
      ? Math.min(
          replayPool.length,
          limit,
          atRiskNew.length + (wantGeneral ? generalPool.length + businessPool.length : 0)
            ? Math.max(1, Math.ceil(limit / 2))
            : limit
        )
      : 0;
    const freshBudget = Math.max(0, limit - replayTakeN);
    atRiskCandidates = atRiskNew.slice(0, freshBudget);
    const generalBudget = wantGeneral ? Math.max(0, freshBudget - atRiskCandidates.length) : 0;
    const businessSlots = Math.min(businessCap, generalPool.length ? Math.floor(generalBudget / 3) : generalBudget);
    businessCandidates = selectBusinessCandidates(businessPool, businessSlots, now);
    generalCandidates = generalPool.slice(0, generalBudget - businessCandidates.length);
    // The earliest general slot stays with a beach/attraction when present.
    // Placing businesses next gives them a turn even on a deadline-limited run.
    generalCandidates.splice(Math.min(1, generalCandidates.length), 0, ...businessCandidates);
    replayCandidates = replayPool.slice(0, replayTakeN).map((r) => ({ ...r, _replay: true }));
  }
  const candidates = [...repairCandidates, ...atRiskCandidates, ...replayCandidates, ...generalCandidates];

  if (!candidates.length && !dedupedRepair.length && !dedupedAtRisk.length && !dedupedInventory.length && !replayById.size) {
    return {
      ok: true,
      attempted: 0,
      active: 0,
      rejected: 0,
      failed: 0,
      scanned: 0,
      businessScanned: businessRows.length, businessTaken: 0, businessAttempted: 0, businessError,
      repairScanned: dedupedRepair.length,
      repairTaken: 0,
      repairUnavailable,
      repairStatus,
      atRiskScanned: 0,
      atRiskUnavailable,
      atRiskStatus,
      atRiskCode,
      atRiskRetried,
      replayUnavailable,
      replayStatus,
      replayTaken: 0,
      replayBacklog: 0,
      ...revaultInfo,
      details: revaultDetails,
      note: replayUnavailable
        ? `unavailable: place-photos replay backlog read failed (HTTP ${replayStatus != null ? replayStatus : "unknown"})`
        : atRiskUnavailable
          ? `unavailable: place-photos ${AT_RISK_CANDIDATE_VIEW} read failed (HTTP ${atRiskStatus != null ? atRiskStatus : "unknown"}${atRiskCode ? `/${atRiskCode}` : ""}${atRiskRetried ? ", retried once" : ""}); no eligible beach/attractions rows`
          : "no eligible rows (at-risk worklist empty, no eligible beach/attractions rows, replay backlog empty)",
    };
  }

  let businessAttempted = 0;
  let active = 0,
    rejected = 0,
    failed = 0,
    // NOT a kind of `failed`. A deferred place is one this run could not
    // OBSERVE — Wikimedia was throttling or unreachable — so no row is written
    // and the place stays undecided and is retried on the next run. Counted
    // separately because `failed === attempted` is what pages the owner
    // (app/api/cron/place-photos), and a Retry-After window is normal
    // operation, not an incident. Paging on normal operation is how monitors
    // stop being read.
    deferred = 0,
    // Candidates never STARTED, because the backoff window was already open
    // when their turn came. They are excluded from `attempted` entirely so
    // that number keeps meaning "places this run actually looked at".
    skipped = 0,
    // Candidates never started because the run ran out of its own time budget.
    // Kept separate from `skipped` so a run that stopped short says WHICH wall
    // it hit — the operator's next move is different for each.
    deadlineStopped = 0,
    vaulted = 0,
    vaultSkipped = 0;
  const details = [...revaultDetails];

  await pool(candidates, POOL_SIZE, async (place) => {
    if (deadlineAt != null && Date.now() >= deadlineAt) {
      // Checked BEFORE the backoff check: out of time outranks throttled, and
      // conflating the two would misreport why the run stopped short.
      deadlineStopped++;
      details.push({ placeId: place.place_id, outcome: "unstarted", reason: "deadline" });
      return;
    }
    if (!wikimedia.canRequest()) {
      skipped++;
      details.push({ placeId: place.place_id, outcome: "skipped", reason: "wikimedia-backoff", replay: !!place._replay });
      // Fairness must survive the skip path. A backoff that returns
      // before the verified_at touch resticks the same first `limit`
      // rows forever — the hour rotation never sees them move.
      if (!dryRun && wantsFairnessTouch(place)) {
        try {
          await upsertPhotoRow(s, {
            place_id: place.place_id,
            source: "wikimedia",
            ...REJECTED_STUB,
            source_ref: REPLAY_SOURCE_REF,
            match_confidence: 0,
            status: "rejected",
            verified_at: new Date().toISOString(),
          });
        } catch {
          // A lost fairness write still counted the skip; the next hour
          // rotation is the backup cursor.
        }
      }
      return;
    }
    const freshBusiness = businessIds.has(place.place_id) && !place._replay;
    if (freshBusiness) businessAttempted++;
    const writeDecision = async row => {
      if (await upsertPhotoRow(s, row, freshBusiness)) return true;
      // Another worker or owner published a decision after this fresh selection.
      // Never overwrite it or vault different media into that record.
      deferred++;
      details.push({ placeId: place.place_id, outcome: "deferred", reason: "concurrent-photo-decision" });
      return false;
    };
    let reason = null;
    try {
      let photo = await resolvePhoto(place, {
        onReject: (r) => {
          reason = r;
        },
      });
      if (photo && place._replay) {
        const gate = replayPhotoPassesPrecision(place, photo);
        if (!gate.ok) {
          // A replayed row is stricter than a fresh one. Refusal is a
          // definitive terminal verdict (not in the allow-list, so it closes).
          photo = null;
          reason = "replay_precision_" + String(gate.reason).split(":")[0];
        }
      }
      const nowIso = new Date().toISOString();
      if (photo) {
        if (!dryRun) {
          // The row goes down FIRST — storePhotoPermanently is its own
          // idempotent read-then-PATCH against wf_place_photo and requires
          // the row to already exist (it returns { stored:false,
          // reason:"no_photo_row" } otherwise). image_url/license/
          // attribution/source_ref are written here and NEVER touched again
          // by the vault call below — storePhotoPermanently only ever
          // PATCHes its own four storage_* columns.
          if (!await writeDecision({
            place_id: place.place_id,
            source: "wikimedia",
            image_url: photo.image_url,
            width: photo.width,
            height: photo.height,
            license: photo.license,
            attribution_text: photo.attribution_text,
            attribution_url: photo.attribution_url,
            source_ref: photo.source_ref,
            match_confidence: photo.match_confidence,
            status: "active",
            verified_at: nowIso,
          })) return;
        }
        active++;
        // Vault it. NEVER lets a vault failure lose the photo row — the row
        // above is already written with its origin image_url regardless of
        // what happens here; storage_path just stays null. A dry run never
        // calls this at all: it downloads and uploads real bytes and PATCHes
        // the live row, which "don't touch anything" must not do — there is
        // also no row yet for it to find in a dry run, since the upsert
        // above was skipped too.
        let vaultResult = null;
        if (dryRun) {
          vaultResult = { stored: false, reason: "dry-run" };
        } else if (doStore) {
          try {
            // deps.env is set EXPLICITLY to the same { url, key } this
            // worker resolved (`s` — sbEnvHere() or a caller-provided
            // override), never left to storePhotoPermanently's own
            // `process.env` default. Without this, a caller that passes an
            // explicit `sbEnv` different from process.env (a test target, a
            // second project) would upsert the row to ONE database and let
            // the vault silently read/write against WHATEVER process.env
            // happens to hold instead — same class of bug as a spend check
            // that reads a different config than the request it's guarding.
            vaultResult = await doStore(
              {
                placeId: place.place_id,
                sourceUrl: photo.image_url,
                source: "wikimedia",
                license: photo.license,
                // 2026-09-17 (oversized-original fix): the resolver already
                // knows the file's width here — passing it lets the vault
                // skip straight to the 1280px rendition for a known-oversized
                // original instead of trying (and likely failing on) the raw
                // ORIGINAL first. Omitted entirely is still handled: the
                // vault treats an unknown width the same as oversized.
                width: photo.width,
              },
              { env: { SUPABASE_URL: s.url, SUPABASE_SERVICE_ROLE_KEY: s.key } }
            );
          } catch (e) {
            vaultResult = { stored: false, reason: "vault threw: " + String((e && e.message) || e) };
          }
        } else {
          vaultResult = { stored: false, reason: "vault unavailable" };
        }
        const stored = !!(vaultResult && vaultResult.stored);
        if (stored) vaulted++;
        else vaultSkipped++;
        // A free origin URL is already servable even if the optional vault
        // copy fails, so close the exact live repair row immediately. The
        // monitor may reopen it later only if the place becomes a real miss
        // again. This keeps launch-health counts tied to what users can see.
        if (!dryRun && wantRepair) await markRepairRecovered(s, place, photo, nowIso);
        details.push({
          placeId: place.place_id,
          outcome: "active",
          vaulted: stored,
          vaultReason: stored ? null : (vaultResult && vaultResult.reason) || "unknown",
          replay: !!place._replay,
        });
      } else if (isUnavailableReason(reason)) {
        // THE HEADLINE INVARIANT OF THIS CHANGE: no NEW verdict, ever, for
        // an answer we did not get to see. A fresh place keeps no row. A
        // replay place keeps source_ref=rejected:no_wiki_candidate so it
        // stays eligible — we only bump verified_at so the fair cursor
        // advances and the same 25 rows cannot monopolize every hour.
        deferred++;
        details.push({
          placeId: place.place_id,
          outcome: "deferred",
          reason: reason || "unknown",
          replay: !!place._replay,
        });
        if (!dryRun && wantsFairnessTouch(place)) {
          await upsertPhotoRow(s, {
            place_id: place.place_id,
            source: "wikimedia",
            ...REJECTED_STUB,
            source_ref: REPLAY_SOURCE_REF,
            match_confidence: 0,
            status: "rejected",
            verified_at: nowIso,
          });
        }
      } else {
        if (!dryRun) {
          if (!await writeDecision({
            place_id: place.place_id,
            source: "wikimedia",
            ...REJECTED_STUB,
            source_ref: "rejected:" + (reason || "unknown"),
            match_confidence: 0,
            status: "rejected",
            verified_at: nowIso,
          })) return;
        }
        rejected++;
        details.push({
          placeId: place.place_id,
          outcome: "rejected",
          reason: reason || "unknown",
          replay: !!place._replay,
        });
      }
    } catch (e) {
      failed++;
      details.push({ placeId: place.place_id, outcome: "error", error: String((e && e.message) || e) });
    }
  });

  return {
    ok: true,
    // Places actually looked at. A candidate skipped because the Wikimedia
    // backoff window was already open was never attempted, and counting it
    // would understate success rate and overstate reach in the same breath.
    attempted: candidates.length - skipped - deadlineStopped,
    active,
    rejected,
    failed,
    deferred,
    skipped,
    deadlineStopped,
    // A run that stopped on its own budget did NOT drain what it was given.
    // Callers must not read it as a complete pass — the remaining candidates
    // are still undecided and are picked up by the next run unchanged, because
    // nothing was written for them.
    partial: deadlineStopped > 0,
    vaulted,
    vaultSkipped,
    ...revaultInfo,
    dryRun,
    details,
    scanned: dedupedInventory.length,
    businessScanned: businessRows.length,
    businessTaken: businessCandidates.length,
    businessAttempted,
    businessError,
    repairScanned: dedupedRepair.length,
    repairTaken: repairCandidates.length,
    repairDecided: dedupedRepair.length - repairNew.length,
    repairUnavailable,
    repairStatus,
    atRiskScanned: dedupedAtRisk.length,
    atRiskTaken: atRiskCandidates.length,
    atRiskUnavailable,
    // Carried on the NORMAL return too, not only the source=at-risk early
    // return: a combined run that lost the worklist still needs to say what
    // the read answered (or null for a transport throw with no status).
    atRiskStatus,
    atRiskCode,
    atRiskRetried,
    alreadyCovered: existing.size,
    replayTaken: replayCandidates.length,
    replayBacklog: replayPool.length,
    replayUnavailable,
    replayStatus,
    ...(replayUnavailable
      ? { note: `unavailable: place-photos replay backlog read failed (HTTP ${replayStatus != null ? replayStatus : "unknown"})` }
      : {}),
  };
}

// Test seam only (scripts/test-repair-queue-starvation.mjs).
export { fetchRepairQueueWorklist as _fetchRepairQueueWorklistForTest };
