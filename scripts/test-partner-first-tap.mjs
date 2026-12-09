// scripts/test-partner-first-tap.mjs — one tap on a partner ticket button opens
// the partner once, and one person's tap counts once (2026-12-09).
//
// Locks:
//   1. lib/partnerTapGuard.js's INLINE SCRIPT (run for real in a vm against a
//      fake window/document): first tap passes untouched and is marked as
//      opening, a repeat tap on the same button inside the hold is cancelled
//      whole, a tap after the hold passes, non-partner links, other hosts,
//      modifier clicks and middle clicks are never touched, and a page
//      restored from the back/forward cache is live again.
//   2. app/layout.js injects that script and its pressed style.
//   3. lib/affiliateClickAttribution.js: the same browser asking for the same
//      offer again inside REPEAT_HANDOFF_MS gets the first token and writes no
//      second row; another offer, another browser, or no browser identity
//      writes as before.
//   4. supabase/migrations/20261209150000_wf_affiliate_clicks_counted.sql: the
//      two count views exist, are security_invoker, closed to anon, and carry
//      the repeat and burst rules.
// Never contacts a network.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

let checks = 0;
const check = (cond, msg) => { assert.ok(cond, msg); checks += 1; };

const guard = await import("../lib/partnerTapGuard.js");
const { partnerTapGuardScript, partnerTapDecision, PARTNER_TAP_HOLD_MS, PARTNER_TAP_CSS } = guard;

// ── 1. The inline script, executed ─────────────────────────────────────────
function makeAnchor(href) {
  const attrs = new Map([["href", href]]);
  return {
    getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
    setAttribute: (k, v) => attrs.set(k, String(v)),
    removeAttribute: (k) => attrs.delete(k),
    hasAttribute: (k) => attrs.has(k),
    closest(sel) { return sel === "a[href]" ? this : null; },
    attrs,
  };
}
function makeWorld() {
  const listeners = { click: [], pageshow: [] };
  const timers = [];
  let now = 1_000_000;
  const anchors = [];
  const window = {
    addEventListener: (type, fn, capture) => { if (listeners[type]) listeners[type].push({ fn, capture }); },
  };
  const document = {
    querySelectorAll: (sel) => {
      const m = /^a\[(.+)\]$/.exec(sel);
      return m ? anchors.filter((a) => a.hasAttribute(m[1])) : [];
    },
  };
  const ctx = {
    window, document,
    location: { href: "https://www.gowayfind.com/new-years-in-florida", host: "www.gowayfind.com" },
    URL,
    Date: { now: () => now },
    setTimeout: (fn, ms) => { timers.push({ at: now + ms, fn }); return timers.length; },
  };
  vm.createContext(ctx);
  vm.runInContext(partnerTapGuardScript(), ctx);
  return {
    listeners, anchors, ctx,
    advance(ms) { now += ms; for (const t of timers.splice(0)) { if (t.at <= now) t.fn(); else timers.push(t); } },
    click(anchor, opts = {}) {
      const ev = {
        target: anchor, button: opts.button || 0, metaKey: !!opts.meta, ctrlKey: false, shiftKey: false, altKey: false,
        prevented: false, stopped: false,
        preventDefault() { this.prevented = true; }, stopImmediatePropagation() { this.stopped = true; },
      };
      for (const l of listeners.click) l.fn(ev);
      return ev;
    },
  };
}

{
  const w = makeWorld();
  check(w.listeners.click.length === 1 && w.listeners.click[0].capture === true, "one capture-phase click listener on window");
  vm.runInContext(partnerTapGuardScript(), w.ctx);
  check(w.listeners.click.length === 1, "running the script twice registers nothing new");

  const tm = makeAnchor("/api/ticketmaster/go?url=https%3A%2F%2Fwww.ticketmaster.com%2Fevent%2FZ1&surface=nye_hub&offer=tm_1");
  w.anchors.push(tm);
  const first = w.click(tm);
  check(!first.prevented && !first.stopped, "first tap on a partner button goes through untouched");
  check(tm.attrs.get("aria-busy") === "true" && tm.attrs.has("data-wf-opening"), "first tap marks the button as opening");

  w.advance(400);
  const second = w.click(tm);
  check(second.prevented && second.stopped, "a repeat tap 0.4 s later is cancelled (no second tab, no second click row)");
  w.advance(900);
  const third = w.click(tm);
  check(third.prevented && third.stopped, "a third tap 1.3 s after the first is cancelled too");

  w.advance(PARTNER_TAP_HOLD_MS);
  check(!tm.attrs.has("aria-busy") && !tm.attrs.has("data-wf-opening"), "the opening mark clears after the hold");
  const later = w.click(tm);
  check(!later.prevented && !later.stopped, "a tap after the hold works again (never a dead button)");

  const other = makeAnchor("/api/commerce/go?provider=undercover_tourist&offer=5&surface=compare");
  w.anchors.push(other);
  check(!w.click(other).prevented, "a different partner button is its own first tap");

  const plain = makeAnchor("/florida-events/sunset-to-sparkle");
  w.click(plain); const plain2 = w.click(plain);
  check(!plain2.prevented && !plain.attrs.has("data-wf-opening"), "a normal page link is never touched");

  const foreign = makeAnchor("https://evil.example/api/ticketmaster/go?url=x");
  w.click(foreign); check(!w.click(foreign).prevented, "another host's /api/*/go path is never treated as ours");

  const apex = makeAnchor("https://gowayfind.com/api/viator/go?product=1");
  w.click(apex); check(w.click(apex).prevented, "an absolute gowayfind.com partner link is guarded too");

  const mod = makeAnchor("/api/hotels/go?mode=area");
  w.click(mod, { meta: true }); w.click(mod, { meta: true });
  check(!mod.attrs.has("data-wf-tap-at"), "a deliberate open-in-new-tab (modifier key) is never touched");
  check(!w.click(mod, { button: 1 }).prevented, "a middle click is never touched");

  const bf = makeAnchor("/api/stubhub/go?url=x");
  w.anchors.push(bf);
  w.click(bf);
  for (const l of w.listeners.pageshow) l.fn({ persisted: true });
  check(!bf.attrs.has("data-wf-tap-at") && !w.click(bf).prevented, "a page restored from the back/forward cache is live again");
}

// The pure decision agrees with the script.
{
  const base = "https://www.gowayfind.com/x";
  const d = (href, lastAt, now, extra = {}) => partnerTapDecision({ href, baseHref: base, locationHost: "www.gowayfind.com", lastAt, now, ...extra });
  check(d("/api/ticketmaster/go?x=1", 0, 10) === "first", "decision: first");
  check(d("/api/ticketmaster/go?x=1", 10, 10 + PARTNER_TAP_HOLD_MS - 1) === "repeat", "decision: repeat inside the hold");
  check(d("/api/ticketmaster/go?x=1", 10, 10 + PARTNER_TAP_HOLD_MS) === "first", "decision: first again at the hold");
  check(d("/guides/x", 10, 11) === "ignore", "decision: not a partner route");
  check(d("/api/ticketmaster/go", 10, 11, { modifier: true }) === "ignore", "decision: modifier click ignored");
}

// ── 2. The layout injects it ───────────────────────────────────────────────
{
  const src = readFileSync(new URL("../app/layout.js", import.meta.url), "utf8")
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/^\s*\/\/.*$/gm, "");
  check(/import\s*\{[^}]*\bpartnerTapGuardScript\b[^}]*\}\s*from\s*"\.\.\/lib\/partnerTapGuard\.js"/.test(src), "layout imports partnerTapGuardScript");
  check((src.match(/__html:\s*partnerTapGuardScript\(\)/g) || []).length === 1, "layout renders the guard script exactly once");
  check((src.match(/styleHtml\(PARTNER_TAP_CSS\)/g) || []).length === 1, "layout renders the pressed style exactly once");
  check(/a\[data-wf-opening\]\{[^}]*opacity/.test(PARTNER_TAP_CSS), "pressed style dims the opening button");
}

// ── 3. One browser, one offer, one click row ───────────────────────────────
{
  const attr = await import("../lib/affiliateClickAttribution.js");
  const { tmImpactLink } = await import("../lib/affiliates.js");
  const { rawPathDeepLink } = await import("../lib/deals.js");
  const inserts = [];
  const fetchStub = async (url, init) => { inserts.push(JSON.parse(init.body)); return new Response(null, { status: 201 }); };
  const sb = { url: "https://fixture.supabase.co", key: "k" };
  const H = (ip, ua) => new Headers({ "x-forwarded-for": ip, "user-agent": ua });
  const phone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";
  const tm = tmImpactLink("https://www.ticketmaster.com/event/Z7r9jZ1AAvk77", "nye_hub");
  const base = { network: "impact", provider: "ticketmaster", offerId: "tm_1", trackedUrl: tm, surface: "nye_hub" };
  const t0 = new Date("2026-12-09T15:00:00Z");
  attr.__resetRecentHandoffs();

  const a = await attr.attributedNetworkDestination(base, { sb, fetch: fetchStub, headers: H("203.0.113.5", phone), now: t0 });
  check(a.dest && inserts.length === 1, "first hand-off writes one row");
  const b = await attr.attributedNetworkDestination(base, { sb, fetch: fetchStub, headers: H("203.0.113.5", phone), now: new Date(t0.getTime() + 600) });
  check(b.repeat === true && b.token === a.token && b.dest === a.dest && inserts.length === 1, "same browser, same offer 0.6 s later: same token, no second row");
  const c = await attr.attributedNetworkDestination(base, { sb, fetch: fetchStub, headers: H("203.0.113.5", phone), now: new Date(t0.getTime() + attr.REPEAT_HANDOFF_MS) });
  check(!c.repeat && c.token !== a.token && inserts.length === 2, "after REPEAT_HANDOFF_MS it is a new click");
  await attr.attributedNetworkDestination(base, { sb, fetch: fetchStub, headers: H("198.51.100.9", phone), now: new Date(t0.getTime() + 700) });
  check(inserts.length === 3, "another browser asking for the same offer is its own click");
  await attr.attributedNetworkDestination({ ...base, offerId: "tm_2" }, { sb, fetch: fetchStub, headers: H("203.0.113.5", phone), now: new Date(t0.getTime() + 800) });
  check(inserts.length === 4, "the same browser asking for another offer is its own click");
  await attr.attributedNetworkDestination(base, { sb, fetch: fetchStub, now: new Date(t0.getTime() + 900) });
  await attr.attributedNetworkDestination(base, { sb, fetch: fetchStub, now: new Date(t0.getTime() + 950) });
  check(inserts.length === 6, "no browser identity means no merging (fail open to the old behaviour)");
  const failing = async () => new Response(null, { status: 500 });
  attr.__resetRecentHandoffs();
  const f1 = await attr.attributedNetworkDestination(base, { sb, fetch: failing, headers: H("203.0.113.7", phone), now: t0 });
  const f2 = await attr.attributedNetworkDestination(base, { sb, fetch: fetchStub, headers: H("203.0.113.7", phone), now: new Date(t0.getTime() + 300) });
  check(f1.error && f2.dest && !f2.repeat, "a failed store is never remembered: the next tap gets a real stored token");
  const ut = rawPathDeepLink("https://www.undercovertourist.com/orlando/", "coupon_wdw");
  attr.__resetRecentHandoffs();
  const u1 = await attr.attributedNetworkDestination({ network: "cj", provider: "undercover_tourist", offerId: "5", trackedUrl: ut, surface: "compare" }, { sb, fetch: fetchStub, headers: H("203.0.113.8", phone), now: t0 });
  const u2 = await attr.attributedNetworkDestination({ network: "cj", provider: "undercover_tourist", offerId: "5", trackedUrl: ut, surface: "compare" }, { sb, fetch: fetchStub, headers: H("203.0.113.8", phone), now: new Date(t0.getTime() + 1000) });
  check(u2.repeat && u2.dest === u1.dest && u1.dest.includes("/sid/" + u1.token + "/"), "CJ links reuse the first token in the sid segment too");
}

// ── 4. The count views ─────────────────────────────────────────────────────
{
  const sql = readFileSync(new URL("../supabase/migrations/20261209150000_wf_affiliate_clicks_counted.sql", import.meta.url), "utf8")
    .replace(/--.*$/gm, "");
  check(/create or replace view public\.wf_affiliate_click_quality\s+with \(security_invoker = true\)/.test(sql), "quality view is security_invoker");
  check(/create or replace view public\.wf_affiliate_clicks_counted\s+with \(security_invoker = true\)/.test(sql), "counted view is security_invoker");
  check(/where q\.not_counted_reason is null/.test(sql), "counted view keeps only counted rows");
  check(/revoke all on table public\.wf_affiliate_click_quality from public, anon, authenticated/.test(sql)
    && /revoke all on table public\.wf_affiliate_clicks_counted from public, anon, authenticated/.test(sql), "both views closed to anon and signed-in users");
  check(/interval '5 seconds'/.test(sql) && /then 'repeat'/.test(sql), "repeat rule: same offer within 5 s");
  check(/run_offers >= 3/.test(sql) && /interval '15 seconds'/.test(sql) && /interval '2 seconds'/.test(sql) && /then 'burst'/.test(sql), "burst rule: 3+ offers in one run, or two offers under 2 s apart");
  check(!/\b(delete|update|insert|alter table|drop)\b/i.test(sql), "the migration changes no row and no table");
  check(!/count\(distinct[^)]*\)\s*over/i.test(sql), "no count(distinct) window function (Postgres has none)");
}

console.log(`test-partner-first-tap: OK (${checks} checks)`);
