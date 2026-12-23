// lib/knownFor.js — the "known for" line a place shows in a sheet.
//
// THE PROBLEM THIS REPLACES. Sheet rows described places generically: "An easy
// meal out.", "Quick and casual.", "A nicer sit-down meal." Those are derived
// from a price bucket and a Google type, so they are true of ten thousand places
// and useful about none. A reader learns nothing, and a page of them reads like
// filler — which is worse than silence, because it teaches the reader to skip
// every line on the page including the good ones.
//
// THE SOURCE IS RESEARCH WE ALREADY HOLD. wf_editorial rows carry `hook` (what
// the place is actually known for), `local_tip` (the thing a regular would tell
// you) and `why_here`. That is written and checked copy about THIS place, not a
// template and not an improvisation. 612 of 1,488 rows currently carry a hook.
//
// NOTHING IS GENERATED HERE. No model, no inference from type or price. If we
// hold no editorial for a place, this returns null and the caller shows nothing
// rather than falling back to a generic sentence — omitted beats generic, the
// same rule the guides run on.
//
// A row that FAILED VERIFICATION is not eligible. It exists precisely because
// its claims did not survive checking, and an unverifiable claim about a real
// business is the one thing we cannot ship.

import { isUsableCardHook } from "./editorialHook.js";

// A hook that is actually a verification-status note — "Independent verification"
// of this listing's specifics was not completed in this research pass. None
// confirmed yet." — is PENDING RESEARCH, not a fact about the place. It leaked
// onto a live card (owner, 2026-08-07: Louie Beans on the ranked list). It is the
// same failure as FAILED VERIFICATION in a different shape: an un-established
// claim rendered as if it were established. These phrases only appear in
// placeholder/pending copy, never in a real researched hook.
const UNVERIFIED_PLACEHOLDER = /\b(independent verification|not (?:yet )?(?:been )?(?:confirmed|completed|verified)|none confirmed|this research pass|unverified|awaiting verification|pending verification|to be verified|could not (?:be )?verif)/i;

/** Rows whose claims failed checking, or are still pending research, must never reach a card. */
export function editorialUsable(row) {
  if (!row) return false;
  // The honesty gate. verified is derived from issues at write time
  // (lib/atlasEditorial.js). An explicit false is an unpublished row —
  // same class as FAILED VERIFICATION. Omit-the-field fixtures (tests,
  // Atlas-mapped rows) still pass through the issue/placeholder checks.
  if (row.verified === false) return false;
  const issues = Array.isArray(row.issues) ? row.issues : [];
  if (issues.includes("FAILED VERIFICATION")) return false;
  // Same rule as FAILED VERIFICATION, different failure shape: a hook/why_here
  // that is a "not verified yet" placeholder is pending research, not a fact.
  if (UNVERIFIED_PLACEHOLDER.test(String((row.hook || "") + " " + (row.why_here || "")))) return false;
  return true;
}

// Two to three lines on a phone is roughly 150-210 characters. Past that the
// card grows and the list stops scanning, which is the whole point of a sheet.
const MAX = 210;

/** Trim to the last sentence that fits, so a line never ends mid-thought. */
function toSentences(text, budget) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  if (clean.length <= budget) return clean;
  const cut = clean.slice(0, budget + 1);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  // No sentence boundary in budget: drop the fragment rather than ship a
  // truncated claim with an ellipsis, which reads as broken data.
  return stop > 40 ? clean.slice(0, stop + 1).trim() : "";
}

/**
 * Compose the known-for line for one wf_editorial row.
 *
 * `hook` leads because it is the "what is this place known for" field. The tip
 * is appended only when the pair still fits — a hook alone that says something
 * specific beats a hook plus half a tip.
 *
 * Returns null when there is nothing real to say.
 */
export function knownForLine(row) {
  if (!editorialUsable(row)) return null;
  const name = row && row.name;
  const hook = toSentences(row && row.hook, MAX);
  const why = toSentences(row && row.why_here, MAX);
  const lead = (hook && isUsableCardHook(hook, name) ? hook : "")
    || (why && isUsableCardHook(why, name) ? why : "");
  if (!lead) return null;
  const tip = String((row && row.local_tip) || "").replace(/\s+/g, " ").trim();
  // Join on a sentence boundary. Hooks are often fragments with no closing
  // punctuation; a bare space welds them to the tip mid-thought ("…street
  // eatery Come for a quick lunch…"), which reads as broken data.
  const sep = /[.!?]$/.test(lead) ? " " : ". ";
  if (tip && isUsableCardHook(tip, name) && lead.length + sep.length + tip.length <= MAX) return lead + sep + tip;
  return lead;
}

/** place_id -> line, skipping every row that has nothing real to say. */
export function knownForMap(rows) {
  const out = {};
  for (const r of Array.isArray(rows) ? rows : []) {
    const line = knownForLine(r);
    if (line && r.place_id) out[r.place_id] = line;
  }
  return out;
}

/**
 * place_id -> verified line, read from the servable editorial view.
 *
 * Server-side twin of the loop above for callers that hold ids, not rows
 * (rail payloads, served inventory cards). This is a DISPLAY read of
 * already-verified rows — it never selects failed rows for another attempt.
 * `fetchImpl(url)` must resolve to a Response-like { ok, json() }.
 * Never throws; a failed read degrades to an empty map.
 */
export async function verifiedLineMap(placeIds, { baseUrl, headers, fetchImpl, fetchInit } = {}) {
  const out = new Map();
  const ids = [...new Set((placeIds || []).map((id) => String(id || "").trim()).filter(Boolean))];
  if (!ids.length || !baseUrl || typeof fetchImpl !== "function") return out;
  const CHUNK = 300;
  for (let i = 0; i < ids.length; i += CHUNK) {
    const chunk = ids.slice(i, i + CHUNK);
    const list = chunk.map(encodeURIComponent).join(",");
    const url = `${baseUrl}/rest/v1/wf_editorial_servable?select=place_id,hook,why_here,local_tip,verified,issues&place_id=in.(${list})&limit=${chunk.length}`;
    try {
      const cacheInit = fetchInit && typeof fetchInit === "object" ? fetchInit : { cache: "no-store" };
      const r = await fetchImpl(url, { headers, ...cacheInit });
      if (!r || !r.ok) continue;
      for (const row of await r.json()) {
        if (!row || !row.place_id) continue;
        const line = knownForLine(row);
        if (line) out.set(row.place_id, line);
      }
    } catch { /* display enrichment only — callers keep their fallback */ }
  }
  return out;
}
