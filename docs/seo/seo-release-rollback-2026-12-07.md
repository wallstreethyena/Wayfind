# GoWayFind SEO Release & Rollback Runbook (2026-12-07)

**Release Branch:** `seo/20261207-integration` (merges `home-meta-arch`, `isr-perf`, `photos-robots`, `places-quality`, `sitemap-canon`)  
**Scope:** Crawlability & rendering fixes, thin/chain `/places/*` pruning + clean slugs, route cannibalization consolidation (21 permanent 301s), homepage/metadata/layout cleanup, local usefulness + event freshness rules, mobile/desktop CWV p75 tracking.  
**Caching Rule Compliance:** **ZERO caching changes** (`dynamic`, `revalidate`, `Cache-Control`, `CDN-Cache-Control`, `unstable_cache`, `fetch(..., { cache })` are byte-identical to `origin/main`).

---

## 1. Mandatory Pre-Deploy Gate (Do NOT Deploy Before Completing)

1. **Freeze Pre-Release Baselines (Zero Fabricated Numbers):**
   - Capture live 28-day & 7-day baselines in the Unified Results Report (`seo-results-report-baseline.md`) covering all 5 metric families (GSC impressions/clicks, PostHog saves & directions, ticket/reservation handoffs separated from confirmed bookings/commissions, mobile/desktop errors & p75 CWV) with internal/bot exclusions active (Gabriel, Cindy, `wf_internal_browser_v1`, ZIP `34219`, `Ashburn`, `$virt_is_bot`, `wayfind-server`).
   - Populate the `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` columns in:
     - `docs/seo/url-change-ledger-places-2026-12-07.md`
     - `docs/seo/url-change-ledger-routes-2026-12-07.md`
   - Flag any pruned chain/thin `/places/ChIJ...` URL with `>= 25` GSC clicks/28d or `>= 5` saves/directions/ticket clicks before releasing.
2. **Record the Current Production Deployment URL & Commit SHA:**
   ```bash
   # Save these two values before merging to main!
   PREV_MAIN_SHA=$(git rev-parse origin/main)
   vercel ls --prod | head -n 10
   ```
   - `PREV_MAIN_SHA`: `______________________` (baseline: `6aa3257e0`)
   - `PREV_VERCEL_PROD_URL`: `https://_______________________.vercel.app`

---

## 2. Post-Deploy Production Verification (Run Within 5 Minutes of Deploy)

Run the standalone post-deploy verifier against production immediately after Vercel promotes the build:

```bash
# 1. Core HTTP, redirects, robots.txt, sitemap, llms.txt, images, schema & instrumentation check
node scripts/verify-seo-prod-deploy.mjs --base=https://www.gowayfind.com

# 2. Live mobile + desktop PageSpeed Insights / CrUX CWV check (LCP <= 2.5s, INP <= 200ms, CLS <= 0.1)
PAGESPEED_API_KEY="<key>" node scripts/verify-seo-prod-deploy.mjs --base=https://www.gowayfind.com --cwv

# 3. Mobile 390x844 manual spot-check on a real iPhone/Android (append ?wf_test=seo_verify_20261207 for non-redirect pages so analytics stay quarantined)
```

Verify manually on a real phone:
- Open `https://www.gowayfind.com/` -> primary CTA visible & unobstructed, zero sideways scroll.
- Open `/restaurants/sarasota` & `/things-to-do/sarasota` -> ranked shortlist renders immediately (zero `"Loading the ranked shortlist."`).
- Open `/christmas-in-florida` -> tap an event -> verify dates, price/free label, and ticket link match the exact event.
- Open `/places/lummus-park-miami-beach` and `/places/ChIJ--RbNpK02YgRuBwrQraWUZQ` -> verify 1-hop 301/308 redirect, immediate hero photo (no `"Loading photo…"`), unobstructed Directions/Wayfind CTA.
- Open `/favorites` signed-in & signed-out -> verify AuthWall signed-out and existing saved places intact signed-in.
- Check PostHog (`app_error`, `web_vitals`) and Sentry for 30 minutes post-deploy.

---

## 3. Rollback Triggers (When to Roll Back Immediately)

Execute an **Immediate Rollback** if ANY of the following occur:
1. Any `5xx` spike or hydration crash (`app_error`) on `/`, `/places/*`, `/restaurants/*`, `/things-to-do/*`, `/christmas-in-florida`, or `/florida-events/*`.
2. Any redirect loop, broken `/p/[id]` share link, broken saved favorites (`saved_places`), or unintended `404` on a kept URL.
3. Any wrong-venue ticket link mismatch or broken `/api/*/go` handoff.
4. Mobile layout breakage (horizontal overflow, map/menu permanently covering primary CTAs on 390×844 screens).
5. Sustained real-user mobile or desktop CWV regression breaching p75 targets (`LCP > 2.5s`, `INP > 200ms`, or `CLS > 0.10`) attributable to this release.
6. Unintended `noindex` on any kept canonical hub (`/`, `/restaurants/*`, `/things-to-do/*`, `/beaches/[coastal]`, `/christmas-in-florida/*`, kept `/places/{slug}`).

---

## 4. Instant Production Rollback Procedure (<60 Seconds via Vercel)

**Step 1 — Restore Previous Known-Good Production Deployment Immediately (No Build Wait):**
- **Via Vercel Dashboard:**
  1. Open Vercel Project `wayfind` -> **Deployments** -> filter **Production**.
  2. Locate `PREV_VERCEL_PROD_URL` (the last green deployment on `PREV_MAIN_SHA`).
  3. Click `⋯` -> **Instant Rollback** -> Confirm.
- **Or via Vercel CLI:**
  ```bash
  vercel rollback <PREV_VERCEL_PROD_URL>
  ```
  *(Vercel switches production traffic atomically in seconds without waiting for `next build`.)*

---

## 5. Clean Git Revert Procedure (Permanent Code Rollback — Zero Force-Push)

After Vercel Instant Rollback restores production traffic, revert the merge cleanly in Git so the next push to `main` does not re-deploy the regression:

### Option A: Full Release Revert (Revert the Entire Integration Merge)
```bash
git checkout main
git pull --ff-only origin main
git revert -m 1 <INTEGRATION_MERGE_COMMIT_SHA> --no-edit
# Verify guards + build locally before pushing
NODE_OPTIONS="--no-warnings" npm run prebuild
git push origin main
```

### Option B: Surgical Single-Subdomain Revert (Because Every Sub-Branch Used `--no-ff`)
If only one domain caused an issue (e.g., `sitemap-canon` redirects or `places-quality` slugs), revert ONLY that sub-branch merge commit cleanly:
- `seo/20261207-home-meta-arch` (homepage, layout, MapLibre CSS, metadata, `/events/:city`)
- `seo/20261207-isr-perf` (city landing synchronous `<main>`, CWV p75 tracking)
- `seo/20261207-photos-robots` (`robots.txt`, `PlaceDetailPhotoHeader.js`, CWV cron list)
- `seo/20261207-places-quality` (`/places/*` pruning, clean slugs, schema, usefulness, event freshness)
- `seo/20261207-sitemap-canon` (`lib/seoRedirects.js`, off-topic `noindex`, sitemap/`llms.txt` sync — remember to also remove the `seoConsolidationRedirects()` spread in `next.config.js`)

```bash
git revert -m 1 <SUB_BRANCH_MERGE_SHA>
# Reconcile scripts/lib/guard-expectations.tsv if needed:
node scripts/check-guard-registry.mjs
NODE_OPTIONS="--no-warnings" npm run prebuild
git push origin main
```

---

## 6. Post-Rollback Verification Checklist

Run immediately after Vercel Instant Rollback (and again after Git Revert deploys):
1. **Core HTTP & Content Recovery:**
   ```bash
   for path in "/" "/robots.txt" "/sitemap.xml" "/restaurants/sarasota" "/things-to-do/sarasota" "/christmas-in-florida" "/places" "/places/lummus-park-miami-beach"; do
     code=$(curl -s -o /dev/null -w "%{http_code}" "https://www.gowayfind.com${path}")
     echo "${code} ${path}"
   done
   ```
   Confirm every route returns `200`.
2. **Error & Telemetry Stabilization:**
   - Confirm Sentry error rate and PostHog `app_error` return to baseline within 15 minutes.
   - Confirm saved favorites, `/p/[id]` share links, and `/api/*/go` ticket handoffs succeed normally on mobile (`390×844`).
3. **Browser / Redirect Cache Cleanup Note (If Permanent Redirects Were Reverted):**
   - Note that `301`/`308` permanent redirects may be cached by browsers that already hit them during the window. If a reverted redirect must be cleared for affected URLs, verify Google Search Console URL Inspection shows `200 OK` on the restored URL and request re-indexing once `main` is redeployed.
4. **Incident Note:** Record the rollback trigger, reverted commit SHA, and affected URLs in `seo-results-report-baseline.md` before re-shipping a fix.
