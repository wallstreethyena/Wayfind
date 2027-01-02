#!/usr/bin/env node
/**
 * scripts/seo-weekly-striking-distance.mjs — 1-Command Weekly SEO
 * Striking-Distance & Conversion Health Report CLI.
 *
 * Manual operational CLI (excluded from offline prebuild guards.txt in
 * scripts/check-guard-manifest.mjs; its pure logic is unit-tested hermetically
 * by scripts/test-seo-loop-lcp-report.mjs).
 *
 * Usage:
 *   node scripts/seo-weekly-striking-distance.mjs
 *   node scripts/seo-weekly-striking-distance.mjs --out=/path/to/report.md
 *   node scripts/seo-weekly-striking-distance.mjs --json
 *   node scripts/seo-weekly-striking-distance.mjs --days=7 --env=/path/to/.env.local
 *
 * Security & Hygiene:
 *   - Strictly READ-ONLY against Supabase, GSC, and PostHog.
 *   - Loads .env.local into memory ONLY; NEVER prints, echoes, or writes secrets,
 *     tokens, emails, user_ids, device_ids, or click_tokens.
 *   - Excludes internal browsers/accounts/devices (wf_internal_browser_v1,
 *     wf_cc_excluded_users(), wf_cc_excluded_devices()) and bot/burst/repeat
 *     partner taps.
 *   - Strictly separates outbound partner clicks from provider-confirmed bookings.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  buildWeeklySeoReport,
  formatWeeklySeoReportMarkdown,
  summarizePrimaryCtaNullEvents,
} from "../lib/seoWeeklyReport.js";
import { siteTodayStr } from "../lib/siteTime.js";

function parseArgs(argv) {
  const args = { out: null, json: false, days: 7, envFile: null };
  for (const a of argv.slice(2)) {
    if (a === "--json") args.json = true;
    else if (a.startsWith("--out=")) args.out = a.slice("--out=".length).trim() || null;
    else if (a.startsWith("--env=")) args.envFile = a.slice("--env=".length).trim() || null;
    else if (a.startsWith("--days=")) {
      const n = Number(a.slice("--days=".length));
      if (Number.isFinite(n) && n >= 1 && n <= 90) args.days = Math.round(n);
    }
  }
  return args;
}

function loadEnvInMemory(explicitPath) {
  const out = { ...process.env };
  const candidates = [
    explicitPath || out.WF_ENV_FILE || null,
    path.resolve(process.cwd(), ".env.local"),
    path.resolve(process.cwd(), "../wayfind/.env.local"),
  ].filter(Boolean);

  for (const filePath of candidates) {
    if (!existsSync(filePath)) continue;
    try {
      const text = readFileSync(filePath, "utf8");
      for (const rawLine of text.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;
        const eq = line.indexOf("=");
        if (eq <= 0) continue;
        const key = line.slice(0, eq).trim();
        if (!key || out[key]) continue;
        let val = line.slice(eq + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        out[key] = val;
      }
    } catch {
      // ignore unreadable optional env file
    }
  }
  return out;
}

async function sbGet(sbUrl, sbKey, pathAndQuery) {
  const res = await fetch(`${sbUrl}/rest/v1/${pathAndQuery}`, {
    headers: { apikey: sbKey, Authorization: `Bearer ${sbKey}` },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Supabase GET ${pathAndQuery.split("?")[0]} HTTP ${res.status}`);
  return res.json();
}

async function sbRpc(sbUrl, sbKey, fnName, body) {
  const res = await fetch(`${sbUrl}/rest/v1/rpc/${fnName}`, {
    method: "POST",
    headers: {
      apikey: sbKey,
      Authorization: `Bearer ${sbKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body || {}),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Supabase RPC ${fnName} HTTP ${res.status}`);
  return res.json();
}

async function fetchKpiMap(sbUrl, sbKey, fromIso, toIso) {
  const rows = await sbRpc(sbUrl, sbKey, "wf_cc_kpis", { _from: fromIso, _to: toIso });
  const map = {};
  for (const row of Array.isArray(rows) ? rows : []) {
    map[row.metric] = Number(row.n) || 0;
  }
  return map;
}

async function fetchPrimaryCtaNullSummary(sbUrl, sbKey, fromIso, excludedUsers, excludedDevices) {
  const collected = [];
  const pageSize = 1000;
  const maxPages = 10;
  for (let page = 0; page < maxPages; page++) {
    const qs = new URLSearchParams({
      select: "device_id,user_id,meta",
      action: "eq.primary_cta_null",
      order: "created_at.desc",
      limit: String(pageSize),
      offset: String(page * pageSize),
    });
    const batch = await sbGet(
      sbUrl,
      sbKey,
      `events?${qs.toString()}&created_at=gte.${encodeURIComponent(fromIso)}`,
    );
    if (!Array.isArray(batch) || !batch.length) break;
    collected.push(...batch);
    if (batch.length < pageSize) break;
  }
  // Aggregates immediately; raw user_id/device_id never escape this function.
  return summarizePrimaryCtaNullEvents(collected, { excludedUsers, excludedDevices });
}

// Keep only aggregates in report output. A failed read must not look like zero sales.
async function ledger(url, key, query) {
  const rows = [];
  for (let offset = 0; ; offset += 500) {
    const batch = await sbGet(url, key, query + "&limit=500&offset=" + offset);
    if (!Array.isArray(batch)) throw new Error("Invalid ledger response");
    rows.push(...batch);
    if (batch.length < 500) return rows;
  }
}
async function fetchSales(url, key) {
  const [sales, refs] = await Promise.all([
    ledger(url, key, "wf_affiliate_sales?select=network,action_id,provider,state,event_at,posted_at,sale_amount_usd,commission_usd,matched_to_click,surface&order=network,action_id"),
    ledger(url, key, "wf_affiliate_commissions?select=network,action_id,order_ref,action_name&order=network,action_id"),
  ]);
  const index = new Map(refs.map(r => [r.network + ":" + r.action_id, r]));
  return sales.map(r => {
    const ref = index.get(r.network + ":" + r.action_id);
    return { ...r, order_ref: ref?.order_ref ?? r.order_ref ?? null, action_name: ref?.action_name ?? r.action_name ?? null };
  });
}

async function fetchPartnerClickAudit(sbUrl, sbKey, fromIso) {
  const rows = [];
  const pageSize = 1000;
  for (let page = 0; ; page++) {
    const qs = new URLSearchParams({
      select: "source_table,provider,surface,has_visitor,counted,not_counted_reason",
      order: "clicked_at.desc",
      limit: String(pageSize),
      offset: String(page * pageSize),
    });
    const batch = await sbGet(
      sbUrl,
      sbKey,
      `wf_partner_clicks_audit?${qs.toString()}&clicked_at=gte.${encodeURIComponent(fromIso)}`,
    );
    if (!Array.isArray(batch) || !batch.length) break;
    rows.push(...batch);
    if (batch.length < pageSize) break;
  }
  return rows;
}

function base64Url(input) {
  return Buffer.from(input).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function fetchGscStrikingDistance(env, now) {
  const raw = (env.GSC_SERVICE_ACCOUNT_JSON || "").trim();
  if (!raw) return { configured: false, rows: [], error: null };
  let siteUrl = (env.GSC_SITE_URL || "sc-domain:gowayfind.com").trim();
  try {
    const creds = JSON.parse(raw);
    if (!creds.client_email || !creds.private_key) {
      return { configured: true, siteUrl, rows: [], error: "GSC_SERVICE_ACCOUNT_JSON missing client_email or private_key" };
    }
    const iat = Math.floor(Date.now() / 1000);
    const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const payload = base64Url(JSON.stringify({
      iss: creds.client_email,
      scope: "https://www.googleapis.com/auth/webmasters.readonly",
      aud: "https://oauth2.googleapis.com/token",
      exp: iat + 3600,
      iat,
    }));
    const signer = crypto.createSign("RSA-SHA256");
    signer.update(`${header}.${payload}`);
    const sig = signer.sign(creds.private_key, "base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const jwt = `${header}.${payload}.${sig}`;

    const tokRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: jwt,
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (!tokRes.ok) return { configured: true, siteUrl, rows: [], error: `Google OAuth token HTTP ${tokRes.status}` };
    const { access_token: accessToken } = await tokRes.json();
    if (!accessToken) return { configured: true, siteUrl, rows: [], error: "Google OAuth returned no access_token" };

    const pacific = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit",
    });
    const endDate = pacific.format(new Date(now.getTime() - 3 * 86400e3));
    const startDate = pacific.format(new Date(now.getTime() - 30 * 86400e3));
    const request = () => fetch(
      `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          startDate,
          endDate,
          type: "web",
          dimensionFilterGroups: [{ filters: [{ dimension: "country", operator: "equals", expression: "usa" }] }],
          dimensions: ["query", "page"],
          rowLimit: 1000,
          dataState: "final",
        }),
        signal: AbortSignal.timeout(15000),
      },
    );
    let gscRes = await request();
    if (!env.GSC_SITE_URL && [403, 404].includes(gscRes.status)) {
      siteUrl = "https://www.gowayfind.com/";
      gscRes = await request();
    }
    if (!gscRes.ok) return { configured: true, siteUrl, rows: [], error: `GSC API HTTP ${gscRes.status}` };
    const data = await gscRes.json();
    return { configured: true, siteUrl, startDate, endDate, rows: Array.isArray(data.rows) ? data.rows : [], error: null };
  } catch (err) {
    return { configured: true, siteUrl, rows: [], error: String(err && err.message ? err.message : err).slice(0, 180) };
  }
}

async function fetchPostHogFieldCwv(env, windowDays) {
  const apiKey = (env.POSTHOG_PERSONAL_API_KEY || "").trim();
  if (!apiKey) return { configured: false, fieldCwv: null, error: null };
  const projectId = (env.POSTHOG_PROJECT_ID || "").trim();
  const host = (env.POSTHOG_HOST || "https://us.posthog.com").replace(/\/+$/, "");
  if (!projectId) {
    return { configured: true, fieldCwv: null, error: "POSTHOG_PROJECT_ID is required alongside POSTHOG_PERSONAL_API_KEY" };
  }
  try {
    const query = `
      SELECT
        properties.device AS device,
        properties.metric AS metric,
        round(quantile(0.75)(toFloat64OrNull(toString(properties.value))), 2) AS p75,
        count() AS samples
      FROM events
      WHERE event = 'web_vitals'
        AND timestamp >= now() - INTERVAL ${Number(windowDays) || 7} DAY
        AND properties.metric IN ('LCP', 'INP', 'CLS')
      GROUP BY device, metric
    `;
    const res = await fetch(`${host}/api/projects/${encodeURIComponent(projectId)}/query/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: { kind: "HogQLQuery", query } }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return { configured: true, fieldCwv: null, error: `PostHog API HTTP ${res.status}` };
    const payload = await res.json();
    const rows = (Array.isArray(payload.results) ? payload.results : []).map((r) => ({
      device: r[0],
      metric: r[1],
      p75: r[2],
      samples: r[3],
    }));
    return { configured: true, fieldCwv: rows, error: null };
  } catch (err) {
    return { configured: true, fieldCwv: null, error: String(err && err.message ? err.message : err).slice(0, 180) };
  }
}

async function main() {
  const args = parseArgs(process.argv);
  const env = loadEnvInMemory(args.envFile);
  const sbUrl = (env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const sbKey = (env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

  if (!sbUrl || !sbKey) {
    console.error("seo-weekly-striking-distance: missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY (set env vars or pass --env=/path/to/.env.local).");
    process.exit(1);
  }

  const now = new Date();
  const toIso = now.toISOString();
  const fromWindowIso = new Date(now.getTime() - args.days * 86400e3).toISOString();
  const from30dIso = new Date(now.getTime() - 30 * 86400e3).toISOString();

  // Read-only parallel queries (zero writes, zero PII printed).
  const [
    cwvMobile,
    cwvDesktop,
    kpis7d,
    kpis30d,
    excludedUsersArr,
    excludedDevicesArr,
    partnerClickAudit7d,
    affiliateSales,
    viatorBookings,
    tpConversions,
    gsc,
    posthog,
  ] = await Promise.all([
    sbGet(sbUrl, sbKey, "cwv_runs?select=url,strategy,perf_score,lcp_ms,cls,tbt_ms,ttfb_ms,run_at&strategy=eq.mobile&order=run_at.desc&limit=500"),
    sbGet(sbUrl, sbKey, "cwv_runs?select=url,strategy,perf_score,lcp_ms,cls,tbt_ms,ttfb_ms,run_at&strategy=eq.desktop&order=run_at.desc&limit=200"),
    fetchKpiMap(sbUrl, sbKey, fromWindowIso, toIso),
    fetchKpiMap(sbUrl, sbKey, from30dIso, toIso),
    sbRpc(sbUrl, sbKey, "wf_cc_excluded_users", {}),
    sbRpc(sbUrl, sbKey, "wf_cc_excluded_devices", {}),
    fetchPartnerClickAudit(sbUrl, sbKey, fromWindowIso),
    fetchSales(sbUrl, sbKey),
    ledger(sbUrl, sbKey, "wf_viator_bookings?select=booking_ref,status,attribution_status,original_booking_at,transaction_at,provider_modified_at,cancellation_at&order=booking_ref"),
    ledger(sbUrl, sbKey, "wf_tp_conversions?select=action_created_at&order=network,action_id"),
    fetchGscStrikingDistance(env, now),
    fetchPostHogFieldCwv(env, args.days),
  ]);

  const excludedUsers = new Set(Array.isArray(excludedUsersArr) ? excludedUsersArr : []);
  const excludedDevices = new Set(Array.isArray(excludedDevicesArr) ? excludedDevicesArr : []);

  const [primaryCtaNull7d, primaryCtaNull30d] = await Promise.all([
    fetchPrimaryCtaNullSummary(sbUrl, sbKey, fromWindowIso, excludedUsers, excludedDevices),
    fetchPrimaryCtaNullSummary(sbUrl, sbKey, from30dIso, excludedUsers, excludedDevices),
  ]);

  const report = buildWeeklySeoReport({
    now,
    windowDays: args.days,
    cwvRuns: [...(Array.isArray(cwvMobile) ? cwvMobile : []), ...(Array.isArray(cwvDesktop) ? cwvDesktop : [])],
    kpis7d,
    kpis30d,
    primaryCtaNull7d,
    primaryCtaNull30d,
    partnerClickAudit7d,
    affiliateSales,
    viatorBookings,
    tpConversions,
    gsc,
    posthog,
  });

  const output = args.json
    ? JSON.stringify(report, null, 2) + "\n"
    : formatWeeklySeoReportMarkdown(report);

  if (args.out) {
    const absOut = path.resolve(args.out);
    mkdirSync(path.dirname(absOut), { recursive: true });
    writeFileSync(absOut, output, "utf8");
  }
  process.stdout.write(output);
}

main().catch((err) => {
  console.error("seo-weekly-striking-distance: ERROR —", String(err && err.message ? err.message : err).slice(0, 240));
  process.exit(1);
});
