import { gateShut, spendAllow, spendAllowPhotos, spendAllowPhotosDetailed, photosCeiling, refundToLedger } from "../../../lib/spendGate";
// Server-side Places photo resolution keeps API keys out of the browser.
// Licensed images keep their normal cache policy. Google image bytes and same-
// photo credits use the shared private store; metadata remains revocable.
import { NextResponse } from "next/server";
import { waitUntil } from "@vercel/functions";
import { FALLBACK_PATH, PHOTO_REF_RX, placeIdFromRef, resolvePlacePhoto } from "../../../lib/placePhotoServe";
import { findFreePhoto, LICENSED_SOURCES } from "../../../lib/freePhoto";
import { recordPhotoOutcome, recordPhotoDeniedCeiling, ledgerOutcomeClass } from "../../../lib/photoOutcomes";
import { recordPhotoPurchase, bucketHash, idempotencyKey, uaClass } from "../../../lib/photoPurchaseLog";
import { unclassifiedCardPhotoGrant } from "../../../lib/unclassifiedCardPhotoBudget";
import { recordReaderPhotoMiss } from "../../../lib/photoReaderMissQueue";
import { isAutomatedPhotoReader } from "../../../lib/crawler.js";
import { creditedRequest } from "../../../lib/apiGuard.js";
import { googlePhotoBackfillEligible, takeGoogleBackfillPhotoGrant, refundGoogleBackfillPhotoGrant } from "../../../lib/googlePhotoBackfill.js";

// Licensed/owned photos of THIS place come first. Live Google photos require
// a credited surface: the detail page or a card with a same-image full-credit
// viewer (owner decision, 2026-10-09). Card requests must return JSON so the
// renderer receives the image and its credit together.
const GOOGLE_SURFACES = new Set(["detail", "card"]);

export const dynamic = "force-dynamic";

// Only a real Google photo resource name may be proxied — never an arbitrary
// URL. Shape: places/{placeId}/photos/{photoId}. This is the SSRF guard: the
// proxy can reach exactly one host, one endpoint, nothing else.
const REF_RX = PHOTO_REF_RX;

const THIRTY_DAYS = 60 * 60 * 24 * 30;
// wf_place_photo rows are FREE and PERMANENT (Wayfind is licensed to keep
// them indefinitely), but the REDIRECT to them is not permanent: which copy
// the lane picks can change (rendition, vault, wrong-place rejection).
const FREE_REDIRECT_TTL = 60 * 60 * 24; // owned-free redirects revalidate daily (see the free rung below)

// v8.19 — ?place=<placeId> mode: the CURRENT first photo of a place, no
// stored ref needed. Deal cards key their artwork on the venue's placeId
// (stable forever) instead of a photo ref (expires); the details lookup is
// the same cached call the self-heal below already makes.
const PLACE_RX = /^[A-Za-z0-9_-]{10,}$/;

// SPEND ATTRIBUTION (2026-09-09). Vercel's runtime logs carry no UA, no IP,
// and not this route's own x-wayfind-photo-result header — which is exactly
// why a 93-grant burst at 18:30 UTC (111 grants total, ~$0.78) had to be
// reconstructed from request TIMING instead of looked up. Called ONLY where
// the caller actually READS "google" off `result.reason` below — a request
// that took a real ledger grant and fetched from Google, never a
// cache/inventory/recovery/owned-free/probe hit, so this stays silent at
// normal volume. Exactly three fields, nothing else: user-agent,
// x-forwarded-for, and the result reason itself — NEVER the photo ref, the
// query string, any key, or any env value (scripts/test-secret-output-guard.mjs
// and scripts/test-client-paid-boundary.mjs both read this area of the repo).
// Wrapped so a logging failure can never turn a working photo redirect into
// an error response.
function logGoogleGrant(req, reason) {
  try {
    console.log("photo-spend", {
      ua: req.headers.get("user-agent") || null,
      xff: req.headers.get("x-forwarded-for") || null,
      reason,
    });
  } catch {
    // A logging failure must never break the response path.
  }
}

async function handlePhotoGet(req) {
  // COST GUARD (2026-08-25 / 2026-08-26): photo media is metered. #956
  // deleted the category+metro Pexels pool (one manatee on three Family
  // cards) and then 302'd EVERY gated miss to /wf-photo-fallback.svg — so
  // distinct inventory photo_refs still painted one teal compass. Empty /
  // branded is allowed ONLY when that placeId has no photo. Another place's
  // photo is not. A shared stock pool is not.
  //
  // Order: exact cache → inventory → fresh SAME-PLACE older cache → ledger
  // (spendAllowPhotos for `photos`, spendAllow(sku) for everything else) →
  // Google. Every recovery read is free, read-only, identity-scoped, and
  // keeps the source row's remaining expiry instead of minting a fresh
  // 30-day clock (lib/photoCacheRecovery.js, #1184). A denied/shut/
  // unconfigured/probed miss then gets ONE MORE free, read-only chance: the
  // FREE PERMANENT lane (lib/freePhoto.js, wf_place_photo) — checked AFTER
  // same-place recovery, because a Google photo of the actual venue that is
  // already paid for still wins over a substitute, even a free one.
  //
  // The free rung then runs for EVERY remaining dead end, not only a budget
  // denial: `empty`/no-photo (a place Google never photographed at all — the
  // single biggest coverage win in the lane, since a park or beach with no
  // Google photo is exactly what Commons covers best) and `owned-miss` (an
  // owned ref whose bytes would not fetch). Before v8.57 both of those
  // painted a blank while a licensed photo of the place sat unused.
  // Locked by scripts/test-free-photo-serving.mjs section B7.
  //
  // x-wayfind-photo-result values: cache | inventory | inventory-ref-cache |
  // google | same-place-cache (redirect, 302 — a fresher/older cached Google
  // photo of this same venue) | owned-free (redirect, 302 — a FREE,
  // PERMANENTLY-licensed Wikimedia photo of this same venue from
  // wf_place_photo; served only when same-place recovery has nothing, and
  // its 302 never took a photos-ledger grant) | spend-denied | gate-shut |
  // probe-no-spend | quota-open | negative-cached (2026-09-16 — this ref
  // proved within the last 24h that it has no fetchable photo; the resolver
  // refused before asking the ledger or Google) | owned-miss | unconfigured (404 JSON — #1182: a
  // catalogued ref is not the same thing as a genuinely photoless place, so
  // the card's own <img> error path renders a per-title monogram instead of
  // one shared branded SVG) | no-photo (302 to /wf-photo-fallback.svg,
  // private no-store — genuinely no photo at all for this place).
  //
  // probe-no-spend (v8.56.12): a monitor probe (x-wayfind-photo-probe: 1) hit
  // an uncached ref and never asked the ledger at all — the resolver never
  // even calls authorizeSpend while probing, so labelling that
  // "spend-denied" would claim a denial that never happened. It is added to
  // the recovery-eligible reasons below so a probe still sees a free
  // same-place recovery (or, failing that, a free PERMANENT photo) exactly
  // like a real denied/shut/unconfigured reader would — neither lookup ever
  // takes a ledger grant, so a probe reading them spends nothing either way.
  const { searchParams } = new URL(req.url);
  const ref = searchParams.get("ref") || "";
  const place = searchParams.get("place") || "";
  const w = searchParams.get("w") || "640";
  if (ref && !REF_RX.test(ref) && !place) {
    return NextResponse.json({ error: "bad ref" }, { status: 400 });
  }
  if (!ref && place && !PLACE_RX.test(place)) {
    return NextResponse.json({ error: "bad place" }, { status: 400 });
  }

  const shut = gateShut();
  // A probe (scripts/photo-monitor.mjs) sees cache/inventory/recovery truth
  // WITHOUT taking a photos grant. Unauthenticated on purpose: the header can
  // only ever DENY spend, never grant it — lib/placePhotoServe's resolver
  // never even calls authorizeSpend while probing, so this is provable by
  // call count, not merely "asked and denied".
  // NO-SPEND READS (2026-09-30): `nospend=1` is the same no-spend read as the
  // header, in the only form an <img src> can carry. Evergreen landing towns
  // (lib/evergreenCities.js) put it on every card photo so a reader view can
  // never buy a photo for them. Like the header it can only DENY spend: the
  // resolver's probe branch never calls authorizeSpend, and a probe is never
  // queued for repair. Locked by scripts/check-evergreen-landing-zero-spend.mjs.
  // AUTOMATED READERS NEVER BUY (owner, 2026-10-08: "investigate why normal visitor
  // traffic consumes so much"). The photo-spend log for Oct 7 showed 258 of 304 paid
  // grants from HeadlessChrome (automated QA browsers) and ~20/day from Meta's
  // page-rendering crawler (meta-externalagent), which loads card images even though
  // robots.js disallows /api/photo. A self-identified crawler, headless browser or our
  // own synthetic monitor gets the SAME no-spend read as the probe header: cached,
  // inventory and free photos still serve (with their credits); only the paid Google
  // media call is withheld. Same conservative UA list the /go routes use
  // (lib/crawler.js) minus real in-app browsers, so an odd or empty UA is still a person. Server-side
  // callers (photo-warm cron, vision scoring) send no browser UA and are unaffected.
  const ua = req.headers.get("user-agent") || "";
  const automated = isAutomatedPhotoReader(ua);
  const probe = req.headers.get("x-wayfind-photo-probe") === "1" || searchParams.get("nospend") === "1" || automated;
  const recoveryPlaceId = placeIdFromRef(ref) || (PLACE_RX.test(place) ? place : "");
  const wantJson = searchParams.get("fmt") === "json";
  const surfaceWanted = GOOGLE_SURFACES.has(searchParams.get("s") || "") && (searchParams.get("s") !== "card" || wantJson);
  // PAGE-ORIGINATED ONLY (2026-10-14). The paid lane is reachable by a bare URL
  // (s=detail / s=card&fmt=json), so a script could drain the cap. Every real
  // purchase is a same-origin fetch() from lib/photoAnswers.js; anything else
  // keeps the free rungs and gets a neutral miss, never authorizeSpend.
  const pageRequest = creditedRequest(req.headers);
  // A PROBE is exempt from the page-origin test: it can only ever DENY spend (the
  // resolver short-circuits to probe-no-spend before any authorizer call), and the
  // monitor/coverage tooling reads that exact reason from non-browser callers.
  const googleSurface = surfaceWanted && (pageRequest || probe);
  // Same memoized-promise shape as getRecovery(), and the same identity
  // scope (recoveryPlaceId — never a neighbour). Read-only: lib/freePhoto.js
  // never writes wf_place_photo, so a probe hitting this is exactly as safe
  // as a probe hitting getRecovery(). The .catch is defence in depth on top
  // of findFreePhoto's own "never throws" contract: this closure is awaited
  // from inside authorizeSpend (itself awaited from inside resolvePlacePhoto)
  // AND from the miss-handling block below, so a rejection here — today
  // impossible, but this is exactly the seam a future edit could break —
  // must fail closed to "no free photo", never surface as a 500 that a
  // free-photo LOOKUP problem has no business causing.
  let freePhotoPromise = null;
  const getFreePhoto = () => {
    if (!recoveryPlaceId) return Promise.resolve(null);
    if (!freePhotoPromise) {
      freePhotoPromise = findFreePhoto({ placeId: recoveryPlaceId, width: w }).catch(() => null);
    }
    return freePhotoPromise;
  };

  // ONE OFF GOOGLE COVER BACKFILL (owner, 2026-11-23; lib/googlePhotoBackfill.js).
  // Only a cover request by place id (`?place=`, never a `?ref=` photo name) for a
  // place on lib/googlePhotoBackfillAllowlist.js may fall through to the separate
  // backfill allowance, and only after the main `photos` allowance said no. Grants
  // taken here are refunded to the backfill rows, never to `photos`.
  const backfillEligible = googlePhotoBackfillEligible({ placeId: place, ref });
  const backfillGrants = [];
  let backfillUsed = false;
  const refundPhotoGrants = async (sku, n = 1) => {
    let left = Math.max(0, Math.floor(Number(n)) || 0);
    if (sku === "photos") {
      while (left > 0 && backfillGrants.length) {
        try { await refundGoogleBackfillPhotoGrant(backfillGrants.pop()); } catch { /* best effort */ }
        left--;
      }
    }
    return left > 0 ? refundToLedger(sku, left) : true;
  };

  const resolved = await resolvePlacePhoto({
    ref,
    place,
    w,
    preferLandscape: backfillEligible,
    retainGoogle: true,
    storedSurface: surfaceWanted && wantJson,
    // Google is asked ONLY for a credited surface; everywhere else the
    // resolver stops before any grant (reason not-google-surface).
    googleSurface,
    gateShut: shut,
    probe,
    // Ask the ledger only after resolvePlacePhoto has missed both the exact
    // shared cache and inventory. Immediately before a real spend, give the
    // existing cache one identity-scoped chance to reuse an older ref for this
    // same venue. The promise is memoized so the post-result path never scans
    // twice. Returning false here prevents the Google grant when recovery hits.
    //
    // Per-SKU, per-request (2026-09-09): the resolver asks once per OUTBOUND
    // Google call, not once per decision. `photos` goes through
    // spendAllowPhotos — the free tier (950) unless the owner's photo-only
    // paid switch and GOOGLE_PHOTOS_MONTH_CAP are set; it never enables any
    // other SKU. The expired-ref self-heal's Place Details lookup takes a
    // metered `details_ids_only` grant through the ordinary ledger path, so no
    // path to Google runs without a counter in front of it.
    //
    // FREE LANE (2026-09-09, #1188): a `photos` grant is refused outright when
    // wf_place_photo already holds an active free photo for this exact place —
    // same reasoning as the recovery hit above, and the SAME closure this
    // resolver already calls before ANY outbound Google request, so the rung
    // is genuinely free: no ledger grant is ever taken, no Google call is ever
    // made, when a free photo exists. Scoped to `photos` ONLY — the expired-ref
    // self-heal's `details_ids_only` Place Details lookup must behave exactly
    // as it did before this change, free-photo or not, because a Details
    // response is what would let a FUTURE `photos` request find a fresher ref;
    // refusing it here would make the free lane quietly worse at healing.
    authorizeSpend: (sku = "photos") => getFreePhoto().then((free) => {
      // Named refusals, so telemetry never files a deliberate skip under a ledger failure:
      // a free photo of this place exists (no purchase needed) or the owner shut the gate.
      if (shut) return { ok: false, reason: "shut" };
      if (sku === "photos" && free) return { ok: false, reason: "free-photo" };
      // No per-visitor cutoff. Each paid photo still requires the global grant.
      // Card surface + ua_class "other" also has its own billed-grant budget
      // (lib/unclassifiedCardPhotoBudget.js). Classified browsers and the
      // detail surface do not. Stored and free photos never reach this take.
      const take = () => {
        return sku === "photos" ? spendAllowPhotosDetailed().then(async (main) => {
          if ((main && main.ok) || !backfillEligible) return main;
          const extra = await takeGoogleBackfillPhotoGrant(place).catch(() => ({ ok: false, reason: "http" }));
          if (!extra.ok) return main; // the main allowance's own refusal stays the recorded reason
          backfillGrants.push(extra);
          backfillUsed = true;
          return { ok: true, reason: "granted-backfill" };
        }) : spendAllow(sku);
      };
      if (sku === "photos" && searchParams.get("s") === "card") {
        let klass = null;
        try { klass = uaClass(ua); } catch { klass = null; }
        if (klass === "other") {
          const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
          return unclassifiedCardPhotoGrant({ ua, ip, placeId: recoveryPlaceId, env: process.env }).then((decision) => {
            if (!decision || decision.ok === false) return { ok: false, reason: (decision && decision.reason) || "other-card-budget" };
            return take();
          });
        }
      }
      return take();
    }),
    serverKey: process.env.GOOGLE_MAPS_SERVER_KEY || "",
  }, { refund: refundPhotoGrants });
  // Name the refusal: a surface that WOULD have been credited but arrived without
  // page-origin evidence is `not-page-request`, not an anonymous not-google-surface.
  const result = surfaceWanted && !pageRequest && !probe && resolved.reason === "not-google-surface"
    ? { ...resolved, reason: "not-page-request" }
    : resolved;

  // QUOTA TRUTH (2026-09-16) — TELEMETRY. Fail-soft, bounded (400ms,
  // lib/photoOutcomes.js), never for a probe (a probe never spends, so it is
  // not a real outcome to count). Recorded once per request, immediately —
  // before any downstream recovery/free-photo serving decision, because the
  // CLASSIFICATION is the fact being counted, not how the response ends up
  // served. Every Google-path result class (ok/quota/key-denied/server/
  // network/redirect/badjson/unowned/stale/client/stale-heal-*) and
  // quota-open both live in result.upstream already; a ledger denial
  // (`spend-denied` — the LEDGER, not Google, said no) is recorded as
  // "ledger-denied" since it never carries an upstream class of its own.
  // Every other reason (cache/inventory/gate-shut/unconfigured/
  // probe-no-spend/no-photo) is a free read with nothing Google-side to
  // count, and correctly records nothing here.
  const outcomeWrites = [];
  const queueOutcome = (cls) => {
    try { outcomeWrites.push(Promise.resolve(recordPhotoOutcome(cls)).catch(() => {})); } catch { /* telemetry only */ }
  };
  if (!probe) {
    const outcomeClass = result.reason === "spend-denied" ? ledgerOutcomeClass(result.ledgerReason) : result.reason === "not-page-request" ? "not-page-request" : result.reason === "not-place-id" ? "not-place-id" : result.upstream;
    if (outcomeClass) {
      queueOutcome(outcomeClass);
    }
    // 2026-09-30: on a LEDGER denial, also record which ceiling refused. The
    // Sep 24-27 blackout left no trace of the value that caused it, because
    // wf_spend_take only writes the cap on a SUCCESSFUL grant. Memoised per
    // (day, env, ceiling), so this is one extra write per lambda instance on
    // a blackout day, not one per request. Same fire-and-forget contract as
    // the line above: it can never change the response.
    if (result.reason === "spend-denied" && ledgerOutcomeClass(result.ledgerReason) === "ledger-cap") {
      try { await recordPhotoDeniedCeiling(photosCeiling()); } catch { /* never throws; defensive */ }
    }
    if (Number.isFinite(result.refunded) && result.refunded > 0) {
      queueOutcome("refunded");
    }
    // PURCHASE LOG (2026-10-15, observe-only): one privacy-safe row when the paid
    // decision point was reached. Fire-and-forget; never alters the response.
    if (result.reason === "google" || result.reason === "owned-miss" || result.reason === "spend-denied") {
      try {
        const surf = searchParams.get("s") === "card" ? "card" : (searchParams.get("s") === "detail" ? "detail" : null);
        const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
        const bucket = bucketHash({ ip, ua });
        await recordPhotoPurchase({
          placeId: recoveryPlaceId,
          surface: surf,
          requestId: req.headers.get("x-vercel-id"),
          idempotencyKey: idempotencyKey({ placeId: recoveryPlaceId, surface: surf, bucket }),
          ledgerReason: result.reason === "spend-denied" ? (result.ledgerReason || null) : (backfillGrants.length || backfillUsed ? "granted-backfill" : "granted"),
          upstream: result.upstream,
          retried: result.retried,
          refunded: result.refunded,
          bucketHash: bucket,
          uaClass: uaClass(ua),
          sfs: req.headers.get("sec-fetch-site") || "absent",
        }).catch(() => {}); // bounded 400ms inside; awaited so a serverless freeze cannot drop the row
      } catch { /* telemetry only */ }
    }
  }

  // fmt=json: the chosen image and the credit that must be shown with it.
  // Never cached anywhere when the image is Google's.
  const jsonAnswer = (body, cacheControl, reason) => NextResponse.json(body, {
    status: 200,
    headers: { "Cache-Control": cacheControl, "x-wayfind-photo-result": reason, "x-wayfind-photo-probe": probe ? "1" : "0" },
  });
  // Count the final answer separately from upstream/purchase outcomes. A
  // stored or licensed response serves an image without buying anything.
  const recordResponse = (cls) => {
    if (!probe && cls) queueOutcome(cls);
    // Keep bounded telemetry alive after the response without making stored
    // or licensed image hits wait for a ledger round trip.
    if (outcomeWrites.length) {
      try { waitUntil(Promise.all(outcomeWrites)); } catch { /* telemetry only */ }
    }
  };

  if (result.type === "redirect" && result.location) {
    recordResponse("response-served");
    if (wantJson) {
      if (result.reason === "google" && !probe) logGoogleGrant(req, result.reason);
      const c = result.credit || {};
      if (result.reason === "google" || result.reason === "google-stored") {
        return jsonAnswer({ src: result.location, source: "google", credit: { name: c.name || "", uri: c.uri || null, mapsUri: c.mapsUri || null, authors: c.authors || [] } }, "private, no-store", result.reason);
      }
      if (c.name && c.uri && c.license) {
        return jsonAnswer({ src: result.location, source: result.photoSource || "permitted", credit: { name: c.name, uri: c.uri, license: c.license } }, "public, max-age=" + FREE_REDIRECT_TTL + ", s-maxage=" + FREE_REDIRECT_TTL, result.reason || "inventory");
      }
      return jsonAnswer({ src: result.location, source: "wayfind", credit: null }, "private, max-age=300", result.reason || "inventory");
    }
    // "google" is the ONLY redirect reason that means a real ledger grant was
    // just taken (lib/placePhotoServe.js's other redirect reasons — cache,
    // inventory, inventory-ref-cache — are free reads). `!probe` is stated
    // explicitly, defence-in-depth style: a probe can never reach "google"
    // today (the resolver's own probe short-circuit runs BEFORE any Google
    // fetch), but this line does not want to depend on that staying true.
    if (result.reason === "google" && !probe) logGoogleGrant(req, result.reason);
    const dest = /^https?:\/\//i.test(result.location)
      ? result.location
      : new URL(result.location, req.url);
    // LIVENESS (2026-09-15): the resolver's cacheControl is authoritative and,
    // for a Google-hosted uri, is bounded to ONE day (lib/photoUriLiveness.js)
    // because 27% of the 30-day `immutable` redirects the CDN was replaying
    // pointed at photos Google now answers with 403. The 30-day fallback below
    // is reached only for an inventory-owned photo, which keeps its contract.
    const redirectHeaders = {
      "Cache-Control": result.cacheControl || ("public, max-age=" + THIRTY_DAYS + ", s-maxage=" + THIRTY_DAYS + ", immutable"),
      "x-wayfind-photo-result": result.reason || "redirect",
      "x-wayfind-photo-probe": probe ? "1" : "0",
    };
    // UPSTREAM TRUTH (2026-09-16): only a result that actually reached Google
    // carries a non-null `upstream` (the "google" redirect here; every other
    // redirect reason — cache/inventory/inventory-ref-cache/same-place-cache/
    // owned-free — is a free read and stays without the header). Never the
    // key, ref, placeId, or any URL — just the class string.
    if (result.upstream) redirectHeaders["x-wayfind-photo-upstream"] = result.upstream;
    return NextResponse.redirect(dest, {
      status: 302,
      headers: redirectHeaders,
    });
  }

  // The free permanent rung, for EVERY remaining outcome — not just a budget
  // denial. Three cases reach here and all three used to end in a blank:
  //   miss/spend-denied etc. with no same-place recovery (handled above first,
  //     because a cached photo of this venue beats a Commons photo of it),
  //   empty/no-photo — the place has no Google photo AT ALL. This is the
  //     biggest win in the lane: a park or beach Google never photographed can
  //     now carry a real, verified, permanently-licensed picture instead of the
  //     branded compass, and it costs nothing, forever.
  //   owned-miss — an owned ref whose bytes we could not fetch.
  // Law #3 (lib/placePhotoServe.js) is satisfied: findFreePhoto is keyed on
  // THIS placeId and lib/commonsPhotos.js attaches nothing it has not identity-
  // verified against this exact entity. It is this place's own photo, never a
  // shared stock pool.
  const free = await getFreePhoto();
  if (free && free.url) recordResponse("response-served");
  if (free && free.url && wantJson) {
    return jsonAnswer({ src: free.url, source: LICENSED_SOURCES.has(String(free.source || "wikimedia").toLowerCase()) ? "licensed" : "permitted", credit: { name: free.attributionText, uri: free.attributionUrl, license: free.license } }, "public, max-age=" + FREE_REDIRECT_TTL + ", s-maxage=" + FREE_REDIRECT_TTL, "owned-free");
  }
  if (free && free.url) {
    return NextResponse.redirect(free.url, {
      status: 302,
      headers: {
        // ONE DAY, never `immutable` (2026-09-17). This was a year, immutable,
        // and a browser that saw the redirect while the lane still pointed at
        // a 16 MB Commons original (EPCOT) or at a Commons photo later
        // rejected as the wrong place kept it for a year: no server fix could
        // reach it. The free lane's answer can change (rendition, vaulting,
        // rejection), so it revalidates daily like a Google redirect. The
        // vault bytes behind the redirect stay cacheable on their own.
        "Cache-Control": "public, max-age=" + FREE_REDIRECT_TTL + ", s-maxage=" + FREE_REDIRECT_TTL,
        "x-wayfind-photo-result": "owned-free",
        "x-wayfind-photo-probe": probe ? "1" : "0",
      },
    });
  }

  // A REAL reader who still has no image after exact cache, inventory,
  // same-place cache and free licensed recovery is the strongest defect
  // signal we have. Record that exact place in the existing free repair queue
  // so a miss like Mika Cafe cannot vanish merely because the sampled monitor
  // did not happen to probe it. This write is bounded and fail-soft, spends
  // nothing at Google, and deliberately ignores global gate/config outages.
  // queue=1 is the Just opened rail. nospend already made this a probe, and a
  // probe is not queued, so a new opening with no vault photo never reached
  // Picture Scrapper. Ask for the same free repair row a normal card miss
  // gets, without buying a Google photo. The monitor probe header still skips
  // the queue. The visible answer is unchanged.
  const askRepair = searchParams.get("queue") === "1" && req.headers.get("x-wayfind-photo-probe") !== "1";
  await recordReaderPhotoMiss({
    placeId: recoveryPlaceId,
    // Never a Google photo name: only the place ID may be kept.
    currentRef: "",
    result: askRepair ? { type: "empty", reason: "no-photo" } : result,
    probe: askRepair ? false : probe,
  });

  const refusal = result.reason === "spend-denied" ? ledgerOutcomeClass(result.ledgerReason) : result.upstream;
  const refusedResponse = /^(?:ledger-(?:denied|cap|timeout|http|unconfigured)|quota-open|storage-failed|place-lookup-denied|(?:(?:place-lookup-failed|fresh-failed|stale-heal-failed):)?(?:quota|key-denied|server|network|badjson|unowned|redirect))$/.test(refusal || "");
  recordResponse(refusedResponse ? "response-refused" : null);

  if (wantJson) {
    return jsonAnswer({ src: null, source: "none", credit: null }, "private, no-store", result.reason || "no-photo");
  }

  if (result.type === "empty") {
    return NextResponse.redirect(new URL(FALLBACK_PATH, req.url), {
      status: 302,
      headers: {
        "Cache-Control": "private, no-store",
        "x-wayfind-photo-result": result.reason || "no-photo",
        "x-wayfind-photo-probe": probe ? "1" : "0",
      },
    });
  }

  // Owned ref whose bytes we could not fetch (stale, no key, upstream) — or
  // #1182's honest miss for a denied/shut/unconfigured/probed catalogued ref
  // with no free recovery available. 404, not a shared SVG: the card's own
  // <img> error path renders its title-specific monogram, and distinct refs
  // stay distinct finals.
  //
  // UPSTREAM TRUTH (2026-09-16). A Google-path miss (result.reason ===
  // "owned-miss") always carries a non-null result.upstream now — quota/
  // server/network/redirect/badjson/unowned/client, or a stale-heal-* class
  // from the expired-ref self-heal. This is the fix for the production fact:
  // a 404 owned-miss used to record NOTHING beyond the reason string when
  // Google answered with anything outside {ok,400,403,404}. Never the key,
  // ref, placeId, or any URL — just the class string and the probe's own
  // already-public fields.
  const missHeaders = {
    "Cache-Control": "private, no-store",
    "x-wayfind-photo-result": result.reason || "owned-miss",
    "x-wayfind-photo-probe": probe ? "1" : "0",
  };
  if (result.upstream) missHeaders["x-wayfind-photo-upstream"] = result.upstream;
  if (result.reason === "owned-miss") {
    try {
      console.log("photo-upstream-miss", {
        upstream: result.upstream,
        retried: !!result.retried,
        w,
        probe,
        reason: result.reason,
      });
    } catch {
      // A logging failure must never break the response path.
    }
  }
  return NextResponse.json(
    { error: "no photo" },
    {
      status: 404,
      headers: missHeaders,
    }
  );
}

// BLOG READS THE SAME CREDITED ANSWER (owner approval 2026-10-14: live,
// credited Google photos for guide AND blog picks within the existing
// GOOGLE_PHOTOS_MONTH_CAP). blog.gowayfind.com is a separate Vercel project,
// same site, so creditedRequest() already accepts its Sec-Fetch-Site:
// same-site requests and every spend gate above (bots, probes, breaker,
// fail-closed ledger, cap) applies unchanged. The only thing
// missing was permission for that ONE origin to read the fmt=json body. No
// credentials, no other origin, no preflight-only headers are allowed.
const BLOG_PHOTO_ORIGINS = new Set(["https://blog.gowayfind.com"]);
export async function GET(req) {
  const res = await handlePhotoGet(req);
  const origin = req.headers.get("origin") || "";
  if (res && res.headers && BLOG_PHOTO_ORIGINS.has(origin) && new URL(req.url).searchParams.get("fmt") === "json") {
    res.headers.set("Access-Control-Allow-Origin", origin);
    res.headers.append("Vary", "Origin");
  }
  return res;
}
