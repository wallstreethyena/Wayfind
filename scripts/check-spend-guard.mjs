// scripts/check-spend-guard.mjs — THE $1,878 GUARD (2026-08-25).
//
// August 1-25, 2026: $1,878.92 of Google Places spend. Root causes, so they are
// never rediscovered the hard way:
//   (a) `editorialSummary` in the Place Details field mask billed EVERY call at
//       the Enterprise + Atmosphere SKU (~$25/1k) — $1,198 of the bill — for a
//       field the product does not display (v6.61).
//   (b) The same Text Search query was bought at two radii (27359m AND 32000m):
//       Google support case 74703052 measured a 10–86% duplicate rate.
//   (c) Background pipelines re-bought cached places on a schedule.
//
// This guard pins the fixes:
//   1. No atmosphere-tier field (editorialSummary, reviews, serves*, allowsDogs)
//      may appear in a server-side Places field mask. lib/google.js (the client
//      detail sheet) is the ONE allowlisted exception — an owner spend decision;
//      volume is a handful of detail-opens a day and the project quota cap
//      bounds it. atlas-build lost the field with the rest.
//   2. Every metered server call site must import the spend gate (lib/spendGate.js)
//      or define the identical local gate (search route), so WAYFIND_GATE=shut
//      always means ZERO paid Google calls.
//   3. The radius ladder must stay in /api/places/search.
import { readFileSync, readdirSync } from "node:fs";

let failed = 0;
const die = (msg) => { console.error("check-spend-guard: FAIL — " + msg); failed++; };
const read = (p) => readFileSync(p, "utf8");

const ATMOSPHERE = /editorialSummary|\breviews\b|serves[A-Z]|allowsDogs/;

// 1 — masks that must stay lean (file → mask const name, for the error message)
const MASK_FILES = [
  "lib/placeDetails.js",
  "lib/landing.js",
  "lib/nightlifeCensus.js",
  "app/api/places/search/route.js",
  "app/api/places/refresh/route.js",
  "app/api/city/unlock/route.js",
  "app/api/cron/atlas-build/route.js",
];
for (const f of MASK_FILES) {
  const src = read(f);
  // Only inspect mask-bearing lines: const *FIELDS*/MASK* strings and FieldMask headers.
  const maskLines = src.split("\n").filter((l) =>
    /X-Goog-FieldMask|FIELDS\s*=|FIELD_MASK\s*=|_MASK\s*=|PLACE_FIELDS\s*=/.test(l) && /"/.test(l) && !l.trim().startsWith("//")
  );
  for (const l of maskLines) {
    if (ATMOSPHERE.test(l)) die(`${f} carries an atmosphere-tier field in a mask line: ${l.trim().slice(0, 120)} — this re-creates the August 2026 bill. Owner spend decision required.`);
  }
}

// 2 — every metered call site is gated.
//
// 2026-09-04 — THIS LIST USED TO BE HARDCODED, AND THAT IS HOW THREE LIVE
// GOOGLE CALLERS SHIPPED WITH NO GATE AT ALL: app/api/places/details,
// app/api/places/autocomplete and app/api/sources/compare. The first two are
// wired to the home search box, so autocomplete billed on typing. The guard
// was green the entire time because those files were simply not in the array —
// the same scoped-by-name disease CLAUDE.md names, and the same shape as the
// $1,878 August bill this guard exists to prevent.
//
// The list is now DISCOVERED: every route/lib file that actually names
// places.googleapis.com must hold a gate. A new metered caller is therefore
// guarded the day it is written, whether or not anyone remembers this file.
function discoverGoogleCallers() {
  const roots = ["app", "lib", "scripts/lib"];
  const out = [];
  const walk = (dir) => {
    let entries = [];
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const full = dir + "/" + e.name;
      if (e.isDirectory()) { if (e.name !== "node_modules" && e.name !== ".next") walk(full); continue; }
      if (!/\.(js|mjs)$/.test(e.name)) continue;
      const src = read(full);
      // Comments are prose, not calls — this repo documents the API constantly.
      const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
      if (!/places\.googleapis\.com/.test(code)) continue;
      // A GUARD THAT FIRES ON CORRECT CODE IS WORSE THAN NO GUARD (CLAUDE.md),
      // and the first draft of this discovery fired on three of them:
      //   - app/layout.js  <link rel="preconnect" href="https://places.googleapis.com">
      //     is a DNS hint, not a request. Only a fetch spends money.
      //   - lib/placePhotoServe.js takes gateShut/spendAllowed as INJECTED
      //     PARAMETERS so it stays pure and unit-testable; its caller holds the
      //     gate. Gating by injection is gating.
      // So: flag only a real fetch to that host, and accept either an imported
      // gate or an injected one.
      // DETECT BROADLY, EXCLUDE PRECISELY. A first draft required the URL to sit
      // literally inside a fetch(...) call and MISSED lib/nightlifeCensus.js,
      // which stores the URL in a const and calls it as `f(NEARBY, …)` through an
      // injected fetch. Narrow detection is how the original hardcoded list
      // failed in the first place, so the rule is: any places.googleapis.com in
      // CODE counts, and only two things excuse it.
      //   1. a preconnect/dns-prefetch <link> — a DNS hint, not a request.
      //   2. gating by INJECTION — lib/placePhotoServe.js takes gateShut /
      //      spendAllowed as parameters so it stays pure; its caller holds the
      //      gate. Gating by injection is gating.
      const onlyPreconnect = !/places\.googleapis\.com/.test(
        code.replace(/<link[^>]*places\.googleapis\.com[^>]*>/g, " ")
      );
      if (onlyPreconnect) continue;
      const injected = /\binput\s*&&\s*input\.gateShut|\bgateShut\s*=\s*!!\(?\s*input|\bspendAllowed\b/.test(code);
      if (injected) continue;
      out.push(full);
    }
  };
  roots.forEach(walk);
  return out.sort();
}

const GATED_FILES = discoverGoogleCallers();
for (const f of GATED_FILES) {
  const src = read(f);
  if (!/spendGate/.test(src)) die(`${f} calls Google but does not import lib/spendGate.js — WAYFIND_GATE=shut would leak spend here.`);
  if (!/gateShut\(\)/.test(src)) die(`${f} imports the gate but never calls gateShut().`);
}
const search = read("app/api/places/search/route.js");
if (!/WAYFIND_GATE/.test(search)) die("search route lost its WAYFIND_GATE kill switch.");

// 3 — the radius ladder stays
if (!/RADIUS_LADDER/.test(search)) die("search route lost the radius ladder — duplicate paid searches return (Google case 74703052).");

// 4 - FREE MODE invariants (WAYFIND_GATE=free must stay inside Google's free tier)
const gate = read("lib/spendGate.js");
if (!/wf_spend_take/.test(gate)) die("spendGate lost the ledger RPC - free mode would spend unmetered.");
for (const [sku, cap] of [["text_pro", 4800], ["details_enterprise", 950], ["details_pro", 4800], ["photos", 950], ["nearby_pro", 4800]]) {
  if (!new RegExp(sku + ":\\s*" + cap).test(gate)) die(`spendGate cap for ${sku} moved off ${cap} - it must stay ~5% under Google's monthly free line.`);
}
if (!/TEXT_PRO_MASK/.test(search)) die("search route lost TEXT_PRO_MASK - free mode would bill Enterprise Text Search.");
const proMask = search.match(/const TEXT_PRO_MASK = \[([^\]]*)\]/);
if (!proMask) die("TEXT_PRO_MASK not parseable");
else if (/rating|priceLevel|priceRange|regularOpeningHours|businessStatus/.test(proMask[1])) die("TEXT_PRO_MASK carries an Enterprise-tier field - free mode would bill.");
if (!/places\.primaryType/.test(proMask?.[1] || "")) die("TEXT_PRO_MASK dropped primaryType - category identity becomes source-mode dependent.");
const richMask = search.match(/const FIELD_MASK = \[([^\]]*)\]/);
if (!richMask || !/places\.primaryType/.test(richMask[1])) die("rich Text Search dropped primaryType - category identity becomes source-mode dependent.");
const refreshMask = read("app/api/places/refresh/route.js").match(/const FIELD_MASK = \[([^\]]*)\]/);
if (!refreshMask || !/places\.primaryType/.test(refreshMask[1])) die("refresh Text Search dropped primaryType - refreshed cards can change category.");
if (!/place:\s*"[^"]*primaryType/.test(read("app/api/places/details/route.js"))) die("Place Details dropped primaryType - selected cards can change category.");
if (!/spendAllow\("text_pro"\)/.test(search)) die("search route can pay Google without a text_pro ledger grant.");
if (!/spendAllow\("details_enterprise"\)/.test(read("lib/placeDetails.js"))) die("placeDetails can pay Google without a details_enterprise ledger grant.");
// 2026-09-09 — the photo route's grant is spendAllowPhotos(): the SAME
// `photos` ledger row, free tier 950 unless the owner's photo-only paid switch
// (WAYFIND_PHOTOS_PAID=1 + GOOGLE_PHOTOS_MONTH_CAP) is set. It must be the
// literal call, not a comment, and spendGate must route it through
// takeFromLedger("photos", …) — a bigger cap is still a counted-down ceiling.
{
  const photoRoute = read("app/api/photo/route.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  if (!/spendAllowPhotos(?:Detailed)?\(\)/.test(photoRoute)) /* Detailed = same atomic photos grant, returns the refusal class (5fcb2d3) */  die("photo route can pay Google without a photos ledger grant (spendAllowPhotos).");
  if (/spendAllow\("photos"\)/.test(photoRoute)) die("photo route bypasses the photo ceiling by calling the bare free-tier spendAllow(\"photos\") — use spendAllowPhotos().");
  if (!/spendAllow\(sku\)/.test(photoRoute)) die("photo route's authorizer no longer meters non-photo SKUs (the expired-ref Details lookup would run ungated).");
  const gateCode = gate.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  if (!/export async function spendAllowPhotos\(\)[\s\S]{0,400}takeFromLedger\("photos",\s*cap\)/.test(gateCode)) die("spendAllowPhotos no longer takes an atomic photos ledger grant.");
  if (!/GOOGLE_PHOTOS_MONTH_CAP/.test(gateCode) || !/WAYFIND_PHOTOS_PAID/.test(gateCode)) die("the photo-only paid path lost its explicit enable switch or its finite ceiling.");
  if (!/if \(gateMode\(\) === "shut"\) return false;[\s\S]{0,200}WAYFIND_PHOTOS_PAID/.test(gateCode)) die("photosPaidEnabled must refuse when WAYFIND_GATE is shut.");
  // One grant, one outbound request: the resolver must consult the authorizer
  // before every further Google call, not once per decision.
  const serve = read("lib/placePhotoServe.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const fetchFn = serve.slice(serve.indexOf("async function defaultFetchOwnedUri"), serve.indexOf("export async function resolvePlacePhoto"));
  // 2026-09-16: defaultFetchOwnedUri's raw fetch is now `fetchImpl` (an
  // injectable parameter for scripts/test-photo-upstream-truth.mjs, default
  // `= fetch`), so both spellings count as one outbound call site.
  const mediaCalls = (fetchFn.match(/await fetch(?:Impl)?\(/g) || []).length;
  const grants = (fetchFn.match(/await grant\(/g) || []).length;
  if (mediaCalls < 3 || grants < mediaCalls) die(`placePhotoServe: ${mediaCalls} outbound Google calls but only ${grants} ledger grants in defaultFetchOwnedUri — one grant must precede every request.`);
  if (!/grant\("details_ids_only"\)/.test(fetchFn)) die("the expired-ref Place Details lookup runs without a details_ids_only grant.");
}

// 5 - FREE MODE serving invariants (live empty-results incident, 2026-08-25):
// the rich v1 cache must be consulted before any paid decision, and lean
// Pro-mask results must be enriched from owned inventory signals.
if (!/kRich/.test(search) || !/rich-cache/.test(search)) die("free mode lost the rich v1 cache fallback - warm cache orphaned, empty results return.");
if (!/enrichFromInventory\(places\)/.test(search)) die("free mode lost inventory enrichment - lean results fail the ranking floors and every list renders empty.");

// red-prove ourselves: the atmosphere regex must actually catch the original sin
if (!ATMOSPHERE.test('const FIELDS = "id,editorialSummary";')) die("self-test: atmosphere regex is broken");

// 6 — Anthropic requests are discovered, then exercised entirely behind a
// fetch stub. The billing incident was not a route-specific problem: a new
// provider caller must be impossible to add without this shared gate.
function discoverAnthropicEndpointLiterals() {
  const out = [];
  const walk = (dir) => {
    let entries = [];
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      const full = dir + "/" + entry.name;
      if (entry.isDirectory()) { if (entry.name !== "node_modules" && entry.name !== ".next") walk(full); continue; }
      if (!/\.js$/.test(entry.name)) continue;
      const code = read(full).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
      if (/api\.anthropic\.com\/v1\/messages/.test(code)) out.push(full);
    }
  };
  ["app/api", "lib"].forEach(walk);
  return out.sort();
}
const ok = (condition, message) => { if (!condition) die(message); };
const ANTHROPIC_LITERAL_CALLERS = discoverAnthropicEndpointLiterals();
if (JSON.stringify(ANTHROPIC_LITERAL_CALLERS) !== JSON.stringify(["lib/paidAi.js"])) {
  die(`Anthropic endpoint literals must live only in lib/paidAi.js; found ${ANTHROPIC_LITERAL_CALLERS.join(", ") || "none"}`);
}

const { spawnSync } = await import("node:child_process");
const paidAiProbe = (env) => {
  const code = `
    const calls = [];
    globalThis.fetch = async (url, init = {}) => {
      const target = String(url); calls.push({ target, init: { method: init.method, redirect: init.redirect, cache: init.cache, body: target === "https://api.anthropic.com/v1/messages" ? init.body : undefined } });
      if (target.includes("/rest/v1/rpc/wf_spend_take")) return new Response(process.env.LEDGER === "true" ? "true" : "false", { status: 200, headers: { "content-type": "application/json" } });
      if (target === "https://api.anthropic.com/v1/messages") return new Response('{"content":[]}', { status: 200, headers: { "content-type": "application/json" } });
      throw new Error("unexpected network target: " + target);
    };
    const { paidAnthropicRequest } = await import("./lib/paidAi.js");
    const kind = process.env.PROBE_KIND;
    const msg = [{ role: "user", content: "test" }];
    const payload = kind === "bad_shape"
      ? { model: "claude-haiku-4-5", max_tokens: 10, messages: [] }
      : kind === "haiku55" ? { model: "claude-haiku-5-5", max_tokens: 40, temperature: 0.4, top_p: 0.9, top_k: 5, messages: msg }
      : kind === "haiku55_explicit" ? { model: "claude-haiku-5-5", max_tokens: 40, thinking: { type: "adaptive" }, output_config: { effort: "medium" }, messages: msg }
      : kind === "other_model" ? { model: "claude-haiku-4-5", max_tokens: 40, temperature: 0.4, messages: msg }
      : kind === "sonnet56" ? { model: "claude-sonnet-5-6", max_tokens: 40, temperature: 0.4, top_p: 0.9, output_config: { effort: "medium" }, messages: msg }
      : { model: "claude-haiku-4-5", max_tokens: kind === "bad_max" ? 4097 : 10, messages: [{ role: "user", content: kind === "oversize" ? "x".repeat(65_537) : "test" }] };
    const response = await paidAnthropicRequest({
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": "test-key", "anthropic-version": "2023-06-01" },
      body: JSON.stringify(payload),
    });
    console.log(JSON.stringify({ status: response.status, calls }));
  `;
  const result = spawnSync(process.execPath, ["--input-type=module", "-e", code], {
    cwd: process.cwd(),
    env: { ...env }, encoding: "utf8",
  });
  if (result.status !== 0) throw new Error(`paid AI probe failed: ${(result.stderr || result.stdout).slice(0, 500)}`);
  return JSON.parse(result.stdout.trim());
};
const ledgerEnv = { SUPABASE_URL: "https://ledger.test", SUPABASE_SERVICE_ROLE_KEY: "test-service-key", ANTHROPIC_MONTHLY_REQUEST_CAP: "17" };
const invalidShape = paidAiProbe({ ...ledgerEnv, PROBE_KIND: "bad_shape", LEDGER: "true" });
ok(invalidShape.status === 400 && invalidShape.calls.length === 0, "paid AI: malformed Messages payload blocks before the ledger");
const invalidMax = paidAiProbe({ ...ledgerEnv, PROBE_KIND: "bad_max", LEDGER: "true" });
ok(invalidMax.status === 400 && invalidMax.calls.length === 0, "paid AI: max_tokens above the hard ceiling blocks before the ledger");
const oversized = paidAiProbe({ ...ledgerEnv, PROBE_KIND: "oversize", LEDGER: "true" });
ok(oversized.status === 400 && oversized.calls.length === 0, "paid AI: oversized payload blocks before the ledger");
const missingCap = paidAiProbe({ ...ledgerEnv, ANTHROPIC_MONTHLY_REQUEST_CAP: "", LEDGER: "true" });
ok(missingCap.status === 503 && missingCap.calls.length === 0, "paid AI: missing ANTHROPIC_MONTHLY_REQUEST_CAP blocks before any network call");
const invalidCap = paidAiProbe({ ...ledgerEnv, ANTHROPIC_MONTHLY_REQUEST_CAP: "17.5", LEDGER: "true" });
ok(invalidCap.status === 503 && invalidCap.calls.length === 0, "paid AI: invalid ANTHROPIC_MONTHLY_REQUEST_CAP blocks before any network call");
const unsetGate = paidAiProbe({ ...ledgerEnv, LEDGER: "true" });
ok(unsetGate.status === 503 && unsetGate.calls.length === 0, "paid AI: an unset WAYFIND_GATE fails closed before ledger or provider network");
const typoGate = paidAiProbe({ ...ledgerEnv, WAYFIND_GATE: "enabled", LEDGER: "true" });
ok(typoGate.status === 503 && typoGate.calls.length === 0, "paid AI: an unrecognized WAYFIND_GATE fails closed before ledger or provider network");
const shut = paidAiProbe({ ...ledgerEnv, WAYFIND_GATE: "shut", LEDGER: "true" });
ok(shut.status === 503 && shut.calls.length === 0, "paid AI: WAYFIND_GATE=shut blocks before ledger or provider network");
const denied = paidAiProbe({ ...ledgerEnv, WAYFIND_GATE: "free", LEDGER: "false" });
ok(denied.status === 503 && denied.calls.length === 1 && /wf_spend_take$/.test(denied.calls[0].target), "paid AI: denied atomic ledger grant never reaches Anthropic");
const granted = paidAiProbe({ ...ledgerEnv, WAYFIND_GATE: "open", LEDGER: "true" });
ok(granted.status === 200 && granted.calls.length === 2 && /wf_spend_take$/.test(granted.calls[0].target) && granted.calls[1].target === "https://api.anthropic.com/v1/messages" && granted.calls[1].init.redirect === "error" && granted.calls[1].init.cache === "no-store", "paid AI: granted request takes the ledger then reaches Anthropic with redirect:error and no-store");

// Haiku 5.5 contract (2026-10-30): sampling params are HTTP 400 on this model and
// default adaptive thinking can spend a small max_tokens budget with no text, so
// lib/paidAi.js must rewrite the body it actually sends. Asserted on the bytes
// that reach the provider, not on the caller's payload.
const sentBody = (probe) => JSON.parse(probe.calls[1].init.body);
const h55 = paidAiProbe({ ...ledgerEnv, WAYFIND_GATE: "open", LEDGER: "true", PROBE_KIND: "haiku55" });
const h55Body = h55.status === 200 && h55.calls.length === 2 ? sentBody(h55) : {};
ok(!("temperature" in h55Body) && !("top_p" in h55Body) && !("top_k" in h55Body), "paid AI: claude-haiku-5-5 never receives temperature/top_p/top_k (HTTP 400 on that model)");
ok(h55Body.thinking?.type === "disabled" && h55Body.output_config?.effort === "low" && h55Body.max_tokens === 40 && h55Body.model === "claude-haiku-5-5", "paid AI: claude-haiku-5-5 defaults to thinking disabled at effort low, leaving model and max_tokens unchanged");
const h55x = paidAiProbe({ ...ledgerEnv, WAYFIND_GATE: "open", LEDGER: "true", PROBE_KIND: "haiku55_explicit" });
const h55xBody = h55x.calls.length === 2 ? sentBody(h55x) : {};
ok(h55xBody.thinking?.type === "adaptive" && h55xBody.output_config?.effort === "medium", "paid AI: an explicit caller thinking/effort choice on claude-haiku-5-5 is respected, never overwritten");
const other = paidAiProbe({ ...ledgerEnv, WAYFIND_GATE: "open", LEDGER: "true", PROBE_KIND: "other_model" });
const otherBody = other.calls.length === 2 ? sentBody(other) : {};
ok(otherBody.temperature === 0.4 && !("thinking" in otherBody) && !("output_config" in otherBody), "paid AI: models that accept sampling params (claude-haiku-4-5) pass through byte-for-byte unchanged");
// Claude 5 Sonnet / Opus / Fable reject sampling params with HTTP 400 too, but
// thinking can't be turned off there: strip sampling only, keep the caller's effort.
const s56 = paidAiProbe({ ...ledgerEnv, WAYFIND_GATE: "open", LEDGER: "true", PROBE_KIND: "sonnet56" });
const s56Body = s56.calls.length === 2 ? sentBody(s56) : {};
ok(s56Body.model === "claude-sonnet-5-6" && !("temperature" in s56Body) && !("top_p" in s56Body) && !("thinking" in s56Body) && s56Body.output_config?.effort === "medium", "paid AI: claude-sonnet-5-6 never receives sampling params and its thinking/effort are left as sent");

// 7 — Gemini requests follow the same single-gate discovery & fail-closed law.
function discoverGeminiEndpointLiterals() {
  const out = [];
  const walk = (dir) => {
    let entries = [];
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      const full = dir + "/" + entry.name;
      if (entry.isDirectory()) { if (entry.name !== "node_modules" && entry.name !== ".next") walk(full); continue; }
      if (!/\.js$/.test(entry.name)) continue;
      const code = read(full).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
      if (/generativelanguage\.googleapis\.com/.test(code)) out.push(full);
    }
  };
  ["app/api", "lib"].forEach(walk);
  return out.sort();
}
const GEMINI_LITERAL_CALLERS = discoverGeminiEndpointLiterals();
if (JSON.stringify(GEMINI_LITERAL_CALLERS) !== JSON.stringify(["lib/paidGemini.js"])) {
  die(`Gemini endpoint literals must live only in lib/paidGemini.js; found ${GEMINI_LITERAL_CALLERS.join(", ") || "none"}`);
}
const paidGeminiProbe = (env) => {
  const code = `
    const calls = [];
    globalThis.fetch = async (url, init = {}) => {
      const target = String(url);
      calls.push({ target, init: { method: init.method, redirect: init.redirect, cache: init.cache, headers: init.headers, body: init.body } });
      if (target.includes("/rest/v1/rpc/wf_spend_take")) return new Response(process.env.LEDGER === "true" ? "true" : "false", { status: 200, headers: { "content-type": "application/json" } });
      if (target.includes("/rest/v1/rpc/wf_spend_refund")) return new Response("true", { status: 200, headers: { "content-type": "application/json" } });
      if (target.startsWith("https://generativelanguage.googleapis.com/v1beta/models/")) {
        if (process.env.PROBE_KIND === "provider_404") return new Response('{"error":{"code":404,"status":"NOT_FOUND"}}', { status: 404, headers: { "content-type": "application/json" } });
        if (process.env.PROBE_KIND === "provider_throw") throw new Error("socket reset");
        return new Response('{"candidates":[{"content":{"parts":[{"text":"ok"}]}}]}', { status: 200, headers: { "content-type": "application/json" } });
      }
      throw new Error("unexpected network target: " + target);
    };
    const { paidGeminiRequest } = await import("./lib/paidGemini.js");
    const { CARBON_EDITORIAL_LANE, CARBON_EDITORIAL_MODEL } = await import("./lib/geminiEditorialPolicy.js");
    const kind = process.env.PROBE_KIND;
    const carbon = kind?.startsWith("carbon_");
    const body = kind === "bad_shape"
      ? { contents: [], generationConfig: { maxOutputTokens: 100 } }
      : { contents: [{ role: "user", parts: [{ text: kind === "oversize" ? "x".repeat(65_537) : "test" }] }], generationConfig: { maxOutputTokens: kind === "bad_max" ? 4097 : 100 } };
    if (kind === "carbon_bytes") body.contents[0].parts[0].text = "x".repeat(12_288);
    if (kind === "carbon_tokens") body.generationConfig.maxOutputTokens = 3201;
    if (kind === "carbon_candidates") body.generationConfig.candidateCount = 2;
    if (kind === "carbon_tools") body.tools = [{ googleSearch: {} }];
    if (kind === "strip_sampling" || kind === "strip_minimal") {
      body.generationConfig.temperature = 0;
      body.generationConfig.topP = 0.9;
      body.generationConfig.thinkingConfig = { thinkingLevel: kind === "strip_minimal" ? "minimal" : "low", thinkingBudget: 0 };
    }
    const lane = carbon && kind !== "carbon_default" ? { ...CARBON_EDITORIAL_LANE } : undefined;
    if (kind === "carbon_cap") lane.cap++;
    const response = await paidGeminiRequest({
      model: carbon ? CARBON_EDITORIAL_MODEL : kind === "bad_model" ? "gpt-4o" : kind === "explicit_model" ? "gemini-3.6-flash" : "gemini-2.5-flash",
      apiKey: "AIzaTestKeyValue0000000000000000000000",
      body,
    }, lane);
    console.log(JSON.stringify({ status: response.status, calls }));
  `;
  const result = spawnSync(process.execPath, ["--input-type=module", "-e", code], {
    cwd: process.cwd(),
    env: { ...env }, encoding: "utf8",
  });
  if (result.status !== 0) throw new Error(`paid Gemini probe failed: ${(result.stderr || result.stdout).slice(0, 500)}`);
  return JSON.parse(result.stdout.trim());
};
const gemEnv = { SUPABASE_URL: "https://ledger.test", SUPABASE_SERVICE_ROLE_KEY: "test-service-key", GEMINI_MONTHLY_REQUEST_CAP: "120" };
for (const kind of ["carbon_default", "carbon_cap", "carbon_bytes", "carbon_tokens", "carbon_candidates", "carbon_tools"]) {
  const blockedCarbon = paidGeminiProbe({ ...gemEnv, PROBE_KIND: kind, WAYFIND_GATE: "open", LEDGER: "true" });
  ok(blockedCarbon.status === 400 && blockedCarbon.calls.length === 0, `paid Gemini: ${kind} never reaches ledger or provider`);
}
const carbonOk = paidGeminiProbe({ ...gemEnv, PROBE_KIND: "carbon_ok", WAYFIND_GATE: "open", LEDGER: "true" });
ok(carbonOk.status === 200 && carbonOk.calls.length === 2 && carbonOk.calls[1].target.endsWith("/gemini-4-carbon:generateContent"), "paid Gemini: valid bounded editorial Carbon reaches the provider");
ok(paidGeminiProbe({ ...gemEnv, PROBE_KIND: "bad_shape", LEDGER: "true" }).status === 400, "paid Gemini: malformed contents blocks before ledger");
ok(paidGeminiProbe({ ...gemEnv, PROBE_KIND: "bad_model", LEDGER: "true" }).status === 400, "paid Gemini: non-gemini model blocks before ledger");
ok(paidGeminiProbe({ ...gemEnv, PROBE_KIND: "bad_max", LEDGER: "true" }).status === 400, "paid Gemini: maxOutputTokens above ceiling blocks before ledger");
ok(paidGeminiProbe({ ...gemEnv, PROBE_KIND: "oversize", LEDGER: "true" }).status === 400, "paid Gemini: oversized payload blocks before ledger");
ok(paidGeminiProbe({ ...gemEnv, GEMINI_MONTHLY_REQUEST_CAP: "", WAYFIND_GATE: "open", LEDGER: "true" }).status === 503, "paid Gemini: missing GEMINI_MONTHLY_REQUEST_CAP fails closed before network");
ok(paidGeminiProbe({ ...gemEnv, WAYFIND_GATE: "shut", LEDGER: "true" }).status === 503, "paid Gemini: WAYFIND_GATE=shut fails closed before ledger");
const gemDenied = paidGeminiProbe({ ...gemEnv, WAYFIND_GATE: "free", LEDGER: "false" });
ok(gemDenied.status === 503 && gemDenied.calls.length === 1 && /wf_spend_take$/.test(gemDenied.calls[0].target), "paid Gemini: denied ledger grant never reaches Gemini");
const gemOk = paidGeminiProbe({ ...gemEnv, WAYFIND_GATE: "open", LEDGER: "true" });
ok(
  gemOk.status === 200 && gemOk.calls.length === 2
  && /wf_spend_take$/.test(gemOk.calls[0].target)
  && gemOk.calls[1].target === "https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent"
  && !gemOk.calls[1].target.includes("AIza")
  && gemOk.calls[1].init.headers["x-goog-api-key"] === "AIzaTestKeyValue0000000000000000000000"
  && gemOk.calls[1].init.redirect === "error"
  && gemOk.calls[1].init.cache === "no-store",
  "paid Gemini: granted request takes ledger, passes API key only in x-goog-api-key header (never URL), and uses redirect:error + no-store"
);
const gemOverride = paidGeminiProbe({ ...gemEnv, WAYFIND_GATE: "open", LEDGER: "true", GEMINI_MODEL: "gemini-3.1-flash-lite" });
ok(gemOverride.status === 200 && gemOverride.calls[1].target.endsWith("/gemini-3.1-flash-lite:generateContent"), "paid Gemini: GEMINI_MODEL replaces a hardcoded retired model id");
const gemExplicit = paidGeminiProbe({ ...gemEnv, PROBE_KIND: "explicit_model", WAYFIND_GATE: "open", LEDGER: "true", GEMINI_MODEL: "gemini-3.1-flash-lite" });
ok(gemExplicit.status === 200 && gemExplicit.calls[1].target.endsWith("/gemini-3.6-flash:generateContent"), "paid Gemini: an explicit current model wins over GEMINI_MODEL");
const stripped = paidGeminiProbe({ ...gemEnv, PROBE_KIND: "strip_sampling", WAYFIND_GATE: "open", LEDGER: "true" });
const strippedBody = stripped.calls.length === 2 ? JSON.parse(stripped.calls[1].init.body) : {};
ok(
  stripped.status === 200
  && !("temperature" in strippedBody.generationConfig)
  && !("topP" in strippedBody.generationConfig)
  && strippedBody.generationConfig.thinkingConfig.thinkingLevel === "low"
  && !("thinkingBudget" in strippedBody.generationConfig.thinkingConfig),
  "paid Gemini: Gemini 4 requests drop sampling params and thinkingBudget, and keep thinking level low"
);
const strippedMinimal = paidGeminiProbe({ ...gemEnv, PROBE_KIND: "strip_minimal", WAYFIND_GATE: "open", LEDGER: "true" });
const minimalBody = strippedMinimal.calls.length === 2 ? JSON.parse(strippedMinimal.calls[1].init.body) : {};
ok(
  strippedMinimal.status === 200
  && !("thinkingLevel" in (minimalBody.generationConfig?.thinkingConfig || {}))
  && !("thinkingBudget" in (minimalBody.generationConfig?.thinkingConfig || {})),
  "paid Gemini: Hydrogen drops minimal because that level is rejected"
);
const gem404 = paidGeminiProbe({ ...gemEnv, PROBE_KIND: "provider_404", WAYFIND_GATE: "open", LEDGER: "true" });
const refundBody = gem404.calls.length === 3 ? JSON.parse(gem404.calls[2].init.body) : {};
ok(
  gem404.status === 404
  && gem404.calls.length === 3
  && /wf_spend_take$/.test(gem404.calls[0].target)
  && gem404.calls[1].target.includes(":generateContent")
  && /wf_spend_refund$/.test(gem404.calls[2].target)
  && refundBody.p_sku === "gemini_requests"
  && refundBody.p_n === 1,
  "paid Gemini: a 404 gives the monthly grant back"
);
const gemDown = paidGeminiProbe({ ...gemEnv, PROBE_KIND: "provider_throw", WAYFIND_GATE: "open", LEDGER: "true" });
ok(
  gemDown.status === 503
  && gemDown.calls.length === 3
  && /wf_spend_refund$/.test(gemDown.calls[2].target),
  "paid Gemini: a dropped connection gives the monthly grant back"
);

function discoverXaiEndpointLiterals() {
  const out = [];
  const walk = (dir) => {
    let entries = [];
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      const full = dir + "/" + entry.name;
      if (entry.isDirectory()) { if (entry.name !== "node_modules" && entry.name !== ".next") walk(full); continue; }
      if (!/\.js$/.test(entry.name)) continue;
      const code = read(full).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
      if (/api\.x\.ai/.test(code)) out.push(full);
    }
  };
  ["app/api", "lib"].forEach(walk);
  return out.sort();
}
const XAI_LITERAL_CALLERS = discoverXaiEndpointLiterals();
if (JSON.stringify(XAI_LITERAL_CALLERS) !== JSON.stringify(["lib/paidGrok.js"])) {
  die(`xAI endpoint literals must live only in lib/paidGrok.js; found ${XAI_LITERAL_CALLERS.join(", ") || "none"}`);
}

if (failed) { console.error(`check-spend-guard: ${failed} failure(s)`); process.exit(1); }
console.log("check-spend-guard: OK — Google, Anthropic, Gemini, and xAI requests are discovered, fail-closed, and capped");
