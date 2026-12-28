// Guardrail: the canonical-domain contract. Stale *.vercel.app deployment
// URLs must never be reachable or propagated. Locks the v4.54 fix.
// v5.35: scans the ENTIRE app/ and lib/ trees — app/p/[id]/page.js shipped
// share metadata on the stale domain for months because only home.js and
// layout.js were checked.
import { readFileSync, readdirSync, statSync } from "fs";
import { execFileSync } from "child_process";
import { fileURLToPath } from "url";
import { join } from "path";
import { createRequire } from "module";
const page = readFileSync(new URL("../app/home.js", import.meta.url), "utf8");
const cfg = readFileSync(new URL("../next.config.js", import.meta.url), "utf8");
const lay = readFileSync(new URL("../app/layout.js", import.meta.url), "utf8");
if (lay.includes("wayfind-xi.vercel.app")) fail("stale vercel.app domain in layout.js metadata");
if (!lay.includes("metadataBase: new URL(SITE_URL)")) fail("metadataBase not pinned to SITE_URL");
const fail = (m) => { console.error("check-canon: FAIL — " + m); process.exit(1); };
if (!page.includes('const CANON_ORIGIN = "https://www.gowayfind.com"')) fail("CANON_ORIGIN missing");
if (page.includes("wayfind-xi.vercel.app")) fail("stale vercel.app domain literal reappeared");
// v6.72: this asserted the LITERAL `return CANON_ORIGIN + path`, and that is
// exactly why it passed for months on code that shipped the bug it exists to
// prevent. originUrl() used to ALLOWLIST the hosts it canonicalised —
// *.vercel.app and gowayfind.com got CANON_ORIGIN, and everything else fell
// through to `window.location.origin + path`. The canonical branch was present,
// so this check was green, while a share taken from a dev server produced
// http://localhost:3000/... and reached a real iMessage thread.
//
// The invariant is not "a canonical branch exists". It is "there is NO path
// through originUrl that returns the current window origin". Both halves are
// asserted now, and the second is the one that matters.
{
  const m = /function originUrl\(path\)\s*\{([\s\S]*?)\n\}/.exec(page);
  if (!m) fail("originUrl() not found — share links have no single canonical builder");
  const body = m[1];
  if (!/CANON_ORIGIN|canonicalShareUrl/.test(body)) fail("share links not pinned to canonical origin");
  if (/window\.location\.origin/.test(body)) {
    fail("originUrl() can still return window.location.origin — that is the iMessage 'localhost' bug: a dev or preview host reaches a real thread. Canonicalise unconditionally.");
  }
  if (/hostname|\.vercel\.app/.test(body)) {
    fail("originUrl() is branching on the current host again. An allowlist of hosts to canonicalise is backwards — the recipient is never on the sender's host, so it must canonicalise ALWAYS.");
  }
}
if (!cfg.includes("vercel") || !cfg.includes('type: "host"') || !cfg.includes("https://www.gowayfind.com/:path") || !cfg.includes("permanent: true")) fail("host redirect for production *.vercel.app URLs missing from next.config.js");
// PR previews are the review surface. The old unconditional redirect sent the
// preview URL to production, so reviewers literally could not see the PR. Call
// the exported config under both explicit Vercel environments and assert the
// achieved rule set, not just that an if-statement exists in the source.
const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const readRedirects = (vercelEnv) => JSON.parse(execFileSync(process.execPath, [
  "-e",
  "const c=require('./next.config.js'); Promise.resolve(c.redirects()).then(x=>process.stdout.write(JSON.stringify(x)))",
], { cwd: repoRoot, env: { VERCEL_ENV: vercelEnv }, encoding: "utf8" }));
const previewRedirects = readRedirects("preview");
const productionRedirects = readRedirects("production");
const oldLummusPath = "/places/ChIJ--RbNpK02YgRuBwrQraWUZQ";
const lummusPath = "/places/lummus-park-miami-beach";
for (const redirects of [previewRedirects, productionRedirects]) {
  const oldMatches = redirects.filter((rule) => rule.source === oldLummusPath);
  if (oldMatches.length !== 1 || oldMatches[0].destination !== lummusPath || oldMatches[0].permanent !== true) {
    fail("Lummus Park's former URL must redirect directly to the readable canonical in both environments");
  }
  if (redirects.some((rule) => rule.source === lummusPath)) fail("Lummus Park's canonical must resolve directly");
}
const isVercelHostRedirect = (r) => Array.isArray(r && r.has) && r.has.some((h) => h && h.type === "host" && /vercel/.test(String(h.value)));
if (previewRedirects.some(isVercelHostRedirect)) fail("PR previews still redirect away from their own deployment");
if (!productionRedirects.some((r) => isVercelHostRedirect(r) && r.destination === "https://www.gowayfind.com/:path" && r.permanent === true)) fail("production no longer redirects stale *.vercel.app URLs to the canonical domain");
// v6.61: cron/webhook paths are deliberately excluded from the canonical-domain
// bounce -- Vercel's own scheduler hits *.vercel.app directly and never
// follows redirects, so without this exclusion every cron job silently never
// runs (this is exactly what happened: 7 jobs, 0 runs, ever). Lock it in place.
if (!cfg.includes("api/cron") || !cfg.includes("api/hooks")) fail("cron/hooks exclusion missing from the *.vercel.app redirect -- this silently breaks every cron job again");
// 2026-12-22: the bounce must also leave static image files alone. Vercel's
// image optimizer fetches the source photo from the deployment's own
// *.vercel.app host; with the bounce in its way every /_next/image answered a
// 308 to the full-size file and no photo on the site was resized. Match the
// achieved production rule the way Next matches it (path-to-regexp, strict,
// case-insensitive), on positive and negative controls.
{
  const { pathToRegexp } = createRequire(import.meta.url)("next/dist/compiled/path-to-regexp");
  const bounce = productionRedirects.find((r) => isVercelHostRedirect(r) && r.destination === "https://www.gowayfind.com/:path");
  if (!bounce) fail("production *.vercel.app bounce not found");
  const rx = pathToRegexp(bounce.source, [], { delimiter: "/", sensitive: false, strict: true });
  const bounced = (p) => rx.test(p);
  for (const p of ["/christmas-in-florida", "/places/lummus-park-miami-beach", "/florida-events/x-2026", "/api/search", "/guides/a.jpg-tips", "/x.jpgx"]) {
    if (!bounced(p)) fail("stale *.vercel.app page no longer bounces to the canonical domain: " + p);
  }
  for (const p of ["/place-photos/batch-2026-12g/ChIJ001Ra3p754gRq1bFeHUUxXY/pl_f12eb2e09b76c51b.jpg", "/events/christmas/a.webp", "/guides/b.png", "/brand/wayfind/logo.svg", "/cards/c.jpeg", "/x/y.avif", "/favicon.ico", "/api/cron/place-photos", "/api/hooks"]) {
    if (bounced(p)) fail("the *.vercel.app bounce catches " + p + " -- Vercel's image optimizer fetches source photos from that host, so every resized photo turns into a 308 to the full-size file");
  }
}
const walk = (dir, out = []) => { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) walk(p, out); else if (/\.(js|mjs|jsx)$/.test(f)) out.push(p); } return out; };
for (const base of ["app", "lib"]) {
  for (const file of walk(new URL("../" + base, import.meta.url).pathname)) {
    if (readFileSync(file, "utf8").includes("wayfind-xi.vercel.app")) fail("stale vercel.app domain in " + file);
  }
}
console.log("check-canon: OK — vercel.app URLs redirect to gowayfind.com; shares pinned to canonical domain; no stale domain anywhere in app/ or lib/");
