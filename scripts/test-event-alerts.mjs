#!/usr/bin/env node
// scripts/test-event-alerts.mjs — locks "Get alerts" on event pages (owner
// 2026-12-04: "Add alert buttons to popular events" ... "that's gonna be the
// standard, right?"). Executes the real modules where it can, with a positive
// and a negative control per rule.
//
//   1. THE STANDARD: every page that renders <EventDetailShell> (an event page
//      template) also renders <EventAlertSignup>, so a new event template
//      cannot ship without the button. Movies are the one named exception.
//   2. truth: only verified changes alert. A failed or missing read, a price,
//      "almost sold out", an off sale Ticketmaster listing, a free event, a
//      time appearing where there was none: none of these is ever news.
//   3. policy: one email per change, a gap per event, a cap per address, quiet
//      hours, a bulk rewrite held (executes runEventAlerts against a fake DB)
//   4. the emails: no dashes, the stop link + postal address + why line in
//      both html and text, ticket links only through our own redirects, no buy
//      button on a sold out / cancelled alert, never a blank photo
//   5. the button: a plain server form (no "use client"), honeypot, the exact
//      consent words, the weekly box carries the weekly email's own words, and
//      nothing renders while EVENT_ALERTS_ENABLED is off
//   6. wiring: middleware guards subscribe but NOT unsubscribe, the cron is
//      scheduled once and checks the switch before any read, the migration
//      turns RLS on and grants anon/authenticated nothing
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (p) => readFileSync(path.join(REPO, p), "utf8");
let pass = 0;
const fails = [];
const ok = (c, m) => { if (c) pass++; else fails.push(m); };
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1").replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, "");

const EA = await import(path.join(REPO, "lib/eventAlerts.js"));

// ── 1. THE STANDARD ────────────────────────────────────────────────────────
// Pages that use the event detail shell but are not events Wayfind can watch.
const EXEMPT = new Map([
  ["app/movies/[slug]/page.js", "a film's showtimes page: no event truth row and no ticket status to watch"],
]);
function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const abs = path.join(dir, name);
    if (statSync(abs).isDirectory()) walk(abs, out);
    else if (/\.(js|jsx|tsx)$/.test(name)) out.push(abs);
  }
  return out;
}
const appFiles = walk(path.join(REPO, "app")).map((f) => path.relative(REPO, f).split(path.sep).join("/"));
const shellUsers = appFiles.filter((f) => f !== "app/components/EventDetailShell.js" && /<EventDetailShell[\s/>]/.test(stripComments(read(f))));
const templates = shellUsers.filter((f) => /\/page\.js$/.test(f));
// Positive control: the probe must find the two known event templates.
ok(templates.includes("app/florida-events/[slug]/page.js") && templates.includes("app/events/[city]/[slug]/page.js"),
  "the probe did not find the known event page templates: " + JSON.stringify(templates));
for (const f of templates) {
  if (EXEMPT.has(f)) continue;
  const code = stripComments(read(f));
  ok(/<EventAlertSignup[\s/>]/.test(code), `${f} renders an event page without <EventAlertSignup> (the Get alerts standard, owner 2026-12-04)`);
  ok(/import\s+EventAlertSignup\s+from\s+["'][./]+components\/EventAlertSignup(\.js)?["']/.test(code), `${f} does not import the shared EventAlertSignup`);
}
for (const f of EXEMPT.keys()) ok(templates.includes(f), `exemption ${f} names no shell page any more; remove it`);
// Negative control: the same probe on source without the component fails.
{
  const src = stripComments(read("app/florida-events/[slug]/page.js")).replace(/<EventAlertSignup[\s\S]*?\/>/g, "");
  ok(!/<EventAlertSignup[\s/>]/.test(src), "negative control: stripping the component did not remove it");
}
// Each template hands the button the page's own key and path.
{
  const fl = stripComments(read("app/florida-events/[slug]/page.js"));
  ok(/<EventAlertSignup\s[^>]*slug=\{[^}]*\}[^>]*path=\{"\/florida-events\/"/.test(fl), "florida event page: alert key/path not its own slug");
  ok(/snapshot=\{curatedSnapshot\(e, \{ noSale: noSaleKind\(e\), ticket \}\)\}/.test(fl), "florida event page: snapshot not built from the page's own row, noSaleKind and ticket action");
  const tm = stripComments(read("app/events/[city]/[slug]/page.js"));
  ok(/<EventAlertSignup\s[^>]*providerId=\{e\.id\}[^>]*path=\{`\/events\/\$\{params\.city\}\/\$\{params\.slug\}`\}/.test(tm), "provider event page: alert key/path not its own");
}

// ── 2. truth ───────────────────────────────────────────────────────────────
const S = (o = {}) => ({ v: 1, status: "open", buyable: false, dated: true, start: "2026-12-12", end: "2026-12-14", time: "18:00", ...o });
const kinds = (a, b) => EA.diffAlertSnapshots(a, b).map((c) => c.kind).join(",");
ok(kinds(null, S()) === "", "a first read (no baseline) alerted");
ok(kinds(S(), null) === "" && kinds(S(), { v: 1 }) === "", "a failed or malformed read alerted");
ok(kinds(S(), S()) === "", "no change alerted");
ok(kinds(S(), S({ status: "cancelled" })) === "cancelled", "cancellation not alerted");
ok(kinds(S({ status: "cancelled" }), S({ status: "cancelled" })) === "", "cancellation alerted twice");
ok(kinds(S(), S({ status: "postponed" })) === "postponed", "postponement not alerted");
ok(kinds(S({ buyable: true }), S({ status: "sold_out" })) === "sold_out", "sell out not alerted");
ok(kinds(S(), S({ buyable: true })) === "on_sale", "on sale not alerted");
ok(EA.diffAlertSnapshots(S({ status: "sold_out" }), S({ buyable: true }))[0].back === true, "back on sale not said");
ok(EA.diffAlertSnapshots(S(), S({ buyable: true }))[0].back === false, "first on sale called back on sale");
ok(kinds(S({ buyable: true }), S({ status: "off_sale" })) === "", "off sale called sold out (or alerted at all)");
ok(kinds(S({ dated: false, start: null, end: null, time: null }), S()) === "dates_announced", "dates announced not alerted");
ok(kinds(S(), S({ start: "2026-12-19", end: "2026-12-21" })) === "date_changed", "date change not alerted");
ok(kinds(S(), S({ time: "19:00" })) === "time_changed", "time change not alerted");
ok(kinds(S({ time: null }), S({ time: "19:00" })) === "" && kinds(S({ time: "19:00" }), S({ time: null })) === "", "a time appearing or vanishing alerted");
ok(kinds(S(), S({ status: "sold_out", start: "2026-12-19", end: "2026-12-21" })) === "sold_out,date_changed", "changes not ordered most important first");
{
  const dc = EA.diffAlertSnapshots(S(), S({ start: "2026-12-19", end: "2026-12-21" }))[0];
  ok(dc.from === "Dec 12 to Dec 14, 2026" && dc.to === "Dec 19 to Dec 21, 2026", "date change words wrong: " + JSON.stringify(dc));
}
ok(!EA.CHANGE_KINDS.some((k) => /price|drop|almost|few|low|selling/.test(k)), "an unverifiable change kind exists: " + EA.CHANGE_KINDS);
// Curated snapshot: the page's own answers decide.
{
  const row = { start_date: "2026-12-12", end_date: "2026-12-14", start_time: "18:00:00", ticket_status: "on_sale" };
  ok(EA.curatedSnapshot(row, { ticket: { href: "/api/commerce/go?x" } }).buyable === true, "a ticketed row with a buy button is not buyable");
  ok(EA.curatedSnapshot(row, { ticket: null }).buyable === false, "a row with no buy button is buyable");
  ok(EA.curatedSnapshot({ ...row, ticket_status: "free" }, { ticket: { href: "/x" } }).buyable === false && EA.curatedSnapshot({ ...row, is_free: true }, { ticket: { href: "/x" } }).buyable === false, "a free event can be 'on sale'");
  ok(EA.curatedSnapshot(row, { noSale: "sold_out", ticket: null }).status === "sold_out", "sold out row not sold out");
  ok(EA.curatedSnapshot({ ...row, christmas_watchlist: true }).dated === false && EA.curatedSnapshot({ ...row, season_undated: true }).dated === false, "an unconfirmed season counted as dated");
  ok(EA.curatedSnapshot(row).time === "18:00", "time not normalized");
}
// Ticketmaster snapshot: a live status only; offsale is never sold out.
{
  const tm = { date: "2027-03-01", time: "19:30:00", url: "https://www.ticketmaster.com/e/1" };
  ok(EA.ticketmasterSnapshot({ ...tm, status: "onsale" }).buyable === true, "TM onsale not buyable");
  ok(EA.ticketmasterSnapshot({ ...tm, status: "offsale" }).status === "off_sale", "TM offsale not off_sale");
  ok(EA.ticketmasterSnapshot({ ...tm, status: "cancelled" }).status === "cancelled" && EA.ticketmasterSnapshot({ ...tm, status: "canceled" }).status === "cancelled", "TM cancelled not cancelled");
  ok(EA.ticketmasterSnapshot({ ...tm, status: "" }).buyable === false, "a TM row with no live status (a cache row) counted as on sale");
  ok(EA.ticketmasterSnapshot({ ...tm, date: "" }) === null, "an undated TM row made a snapshot");
}
ok(EA.eventAlertKey({ slug: "busch-gardens-christmas-town-2026" }) === "wfe:busch-gardens-christmas-town-2026" && EA.eventAlertKey({ providerId: "tm_vvG1VZbS6peNtB" }) === "tm:tm_vvG1VZbS6peNtB", "alert keys wrong");
ok(EA.eventAlertKey({ providerId: "ls_waterside_market_2026-12-05" }) === null && EA.eventAlertKey({ slug: "../x" }) === null, "an unwatchable event got an alert key");
ok(EA.safeEventPath("/florida-events/x") === "/florida-events/x" && EA.safeEventPath("//evil.com") === null && EA.safeEventPath("/places/x") === null, "event path check wrong");

// ── 3. policy ──────────────────────────────────────────────────────────────
{
  const now = new Date("2026-12-10T16:00:00Z");
  const c = [{ kind: "date_changed" }];
  ok(EA.mayAlert({ changes: c, now }).ok, "a first alert was refused");
  ok(!EA.mayAlert({ changes: c, lastAlertAt: "2026-12-10T06:00:00Z", now }).ok, "two alerts for one event inside the gap");
  ok(EA.mayAlert({ changes: c, lastAlertAt: "2026-12-09T06:00:00Z", now }).ok, "an alert after the gap was refused");
  ok(EA.mayAlert({ changes: [{ kind: "cancelled" }], lastAlertAt: "2026-12-10T15:00:00Z", now }).ok, "a cancellation waited for the gap");
  ok(!EA.mayAlert({ changes: [{ kind: "cancelled" }], sentToday: EA.MAX_PER_EMAIL_DAY, now }).ok, "the per address daily cap was skipped");
  ok(EA.inSendWindow(new Date("2026-12-10T15:00:00Z")) && !EA.inSendWindow(new Date("2026-12-10T08:00:00Z")) && !EA.inSendWindow(new Date("2026-12-11T03:00:00Z")), "quiet hours wrong (Eastern)");
}

// The real cron pass against a tiny in-memory PostgREST.
const { loadComponent } = await import(path.join(REPO, "scripts/lib/jsxLoad.mjs"));
const SRV = await loadComponent(path.join(REPO, "lib/eventAlertsServer.js"), REPO);
function fakeDb(subs) {
  const db = { subs: subs.map((s) => ({ status: "active", ...s })), sends: [] };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url);
    const t = u.pathname.split("/").pop();
    const q = u.searchParams;
    const m = (init.method || "GET").toUpperCase();
    const body = init.body ? JSON.parse(init.body) : null;
    const res = (status, data) => new Response(data == null ? null : JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
    if (!/supabase\.test/.test(u.host)) throw new Error("unexpected network call: " + url);
    if (t === "wf_event_alert_subscriptions") {
      if (m === "GET") return res(200, db.subs.filter((s) => s.status === "active"));
      if (m === "PATCH" && q.get("expires_on")) return res(200, []);
      if (m === "PATCH") { const id = Number(String(q.get("id")).replace("eq.", "")); const s = db.subs.find((x) => x.id === id); Object.assign(s, body); return res(204); }
    }
    if (t === "wf_event_alert_sends") {
      if (m === "GET") return res(200, db.sends.map((x) => ({ email: x.email })));
      if (m === "POST") { if (db.sends.some((x) => x.subscription_id === body.subscription_id && x.change_hash === body.change_hash)) return res(409, { code: "23505" }); db.sends.push(body); return res(201); }
      if (m === "PATCH") return res(204);
      if (m === "DELETE") { const h = String(q.get("change_hash")).replace("eq.", ""); db.sends = db.sends.filter((x) => x.change_hash !== h); return res(204); }
    }
    throw new Error("unhandled fake call " + m + " " + url);
  };
  return { db, restore: () => { globalThis.fetch = realFetch; } };
}
const ENV = { url: "https://x.supabase.test", key: "k" };
const NOW = new Date("2026-12-10T16:00:00Z"); // 11 AM Eastern
const state = (snap) => async () => ({ ok: true, snapshot: snap, name: "Holiday Lights", path: "/florida-events/holiday-lights-2026", whenText: "Dec 12 to Dec 14, 2026", photo: null, ticket: { href: "/api/commerce/go?provider=x&offer=1&surface=event_alert_email", label: "Get tickets" } });
const sub = (o = {}) => ({ id: 1, email: "reader@example.com", event_key: "wfe:holiday-lights-2026", event_path: "/florida-events/holiday-lights-2026", event_name: "Holiday Lights", unsubscribe_token: "c".repeat(64), last_snapshot: S(), last_alert_at: null, ...o });
{
  const sent = [];
  const send = async (m) => { sent.push(m); return "re_1"; };
  let f = fakeDb([sub({ last_snapshot: null })]);
  let r = await SRV.runEventAlerts({ env: ENV, now: NOW, stateFor: state(S({ buyable: true })), send });
  ok(r.baselines === 1 && sent.length === 0 && f.db.subs[0].last_snapshot && f.db.subs[0].last_snapshot.buyable === true, "a first read did not just record the baseline: " + JSON.stringify(r));
  f.restore();

  f = fakeDb([sub()]);
  r = await SRV.runEventAlerts({ env: ENV, now: NOW, stateFor: state(S({ buyable: true })), send });
  ok(r.sent === 1 && sent.length === 1 && /Tickets are on sale/.test(sent[0].mail.subject) && f.db.sends.length === 1, "an on sale change was not sent once: " + JSON.stringify(r));
  ok(f.db.subs[0].last_alert_at && f.db.subs[0].last_snapshot.buyable === true, "a sent alert did not move the baseline");
  ok(/^alert\/1\/[a-f0-9]{40}$/.test(sent[0].idempotency), "no Resend idempotency key per change");
  r = await SRV.runEventAlerts({ env: ENV, now: NOW, stateFor: state(S({ buyable: true })), send });
  ok(r.sent === 0 && sent.length === 1, "the same change was mailed twice");
  f.restore();

  sent.length = 0;
  f = fakeDb([sub()]);
  r = await SRV.runEventAlerts({ env: ENV, now: NOW, stateFor: async () => ({ ok: false, reason: "read_failed" }), send });
  ok(r.sent === 0 && r.readFailed === 1 && sent.length === 0 && f.db.subs[0].last_snapshot.buyable === false, "a failed read was treated as news or moved the baseline");
  r = await SRV.runEventAlerts({ env: ENV, now: NOW, stateFor: async () => ({ ok: false, reason: "not_listed" }), send });
  ok(r.sent === 0 && r.missing === 1 && r.readFailed === 0, "a listing that left the page was not counted as missing, or alerted");
  f.restore();

  f = fakeDb([sub()]);
  r = await SRV.runEventAlerts({ env: ENV, now: new Date("2026-12-11T05:00:00Z"), stateFor: state(S({ status: "cancelled" })), send });
  ok(r.quiet && r.deferred === 1 && sent.length === 0 && f.db.subs[0].last_snapshot.status === "open", "an alert went out at midnight, or was marked told while held");
  r = await SRV.runEventAlerts({ env: ENV, now: NOW, stateFor: state(S({ status: "cancelled" })), send });
  ok(r.sent === 1 && /Cancelled/.test(sent[0].mail.subject) && !/Get tickets/.test(sent[0].mail.html), "the held cancellation did not go out in the morning, or carried a buy button");
  f.restore();

  // A change an interrupted run already claimed is marked told, never re-sent.
  sent.length = 0;
  f = fakeDb([sub()]);
  const cur = S({ buyable: true });
  f.db.sends.push({ subscription_id: 1, email: "reader@example.com", change_hash: SRV.changeHash(EA.diffAlertSnapshots(S(), cur), cur) });
  r = await SRV.runEventAlerts({ env: ENV, now: NOW, stateFor: state(cur), send });
  ok(r.sent === 0 && sent.length === 0 && f.db.subs[0].last_snapshot.buyable === true, "an already claimed change was re-sent or never marked told");
  f.restore();

  sent.length = 0;
  f = fakeDb([sub({ last_alert_at: "2026-12-10T10:00:00Z" })]);
  r = await SRV.runEventAlerts({ env: ENV, now: NOW, stateFor: state(S({ time: "19:00" })), send });
  ok(r.sent === 0 && r.deferred === 1 && f.db.subs[0].last_snapshot.time === "18:00", "a second alert for one event inside the gap was sent or dropped");
  f.restore();

  const many = Array.from({ length: EA.BULK_CHANGE_HOLD }, (_, i) => sub({ id: i + 1, email: `reader${i}@example.com`, event_key: "wfe:event-" + i, event_path: "/florida-events/event-" + i }));
  f = fakeDb(many);
  r = await SRV.runEventAlerts({ env: ENV, now: NOW, stateFor: state(S({ start: "2027-01-02", end: "2027-01-02" })), send });
  ok(r.bulkHold === true && sent.length === 0 && f.db.sends.length === 0, "a bulk rewrite across many events was mailed");
  const fewer = many.slice(0, EA.BULK_CHANGE_HOLD - 1);
  f.restore();
  f = fakeDb(fewer);
  r = await SRV.runEventAlerts({ env: ENV, now: NOW, stateFor: state(S({ start: "2027-01-02", end: "2027-01-02" })), send });
  ok(!r.bulkHold && r.sent === fewer.length, "positive control: real changes below the hold line were not sent");
  f.restore();

  sent.length = 0;
  f = fakeDb([sub()]);
  r = await SRV.runEventAlerts({ env: ENV, now: NOW, stateFor: state(S({ buyable: true })), send: async () => { throw new Error("Resend 500"); } });
  ok(r.sent === 0 && r.sendErrors === 1 && f.db.sends.length === 0 && f.db.subs[0].last_snapshot.buyable === false, "a failed send kept its claim or moved the baseline (it would never retry)");
  f.restore();
}
ok(SRV.pathMatchesKey("wfe:holiday-lights-2026", "/florida-events/holiday-lights-2026") && !SRV.pathMatchesKey("wfe:holiday-lights-2026", "/florida-events/other"), "key/path match wrong (curated)");
ok(SRV.pathMatchesKey("tm:tm_vvG1VZbS6peNtB", "/events/tampa/ed-sheeran-loop-tour--tm_vvG1VZbS6peNtB") && !SRV.pathMatchesKey("tm:tm_vvG1VZbS6peNtB", "/events/tampa/other--tm_other"), "key/path match wrong (Ticketmaster)");

// ── 4. the emails ──────────────────────────────────────────────────────────
const visible = (h) => h.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ");
const UNSUB = "https://www.gowayfind.com/event-alerts/stop?t=" + "d".repeat(64);
const ev = { name: "Holiday Lights — Night Market", path: "/florida-events/holiday-lights-2026", whenText: "Dec 12 to Dec 14, 2026, starts 6:00 PM", photo: null };
for (const ch of [[{ kind: "on_sale", back: false }], [{ kind: "date_changed", from: "Dec 12, 2026", to: "Dec 19, 2026" }], [{ kind: "sold_out" }], [{ kind: "cancelled" }], [{ kind: "postponed" }], [{ kind: "dates_announced", to: "Dec 12, 2026" }], [{ kind: "time_changed", from: "6:00 PM", to: "7:00 PM" }]]) {
  const m = EA.buildAlertEmail({ event: ev, changes: ch, ticket: { href: "/api/commerce/go?provider=x&offer=1&surface=event_alert_email", label: "Get tickets" }, today: "2026-12-10", siteUrl: "https://www.gowayfind.com", unsubscribeUrl: UNSUB });
  const k = ch[0].kind;
  ok(m && m.subject && m.html && m.text, `${k}: email not built`);
  ok(!/[–—]/.test(m.subject + visible(m.html) + m.text), `${k}: email copy carries a dash`);
  for (const [part, body] of [["html", m.html], ["text", m.text]]) {
    ok(body.includes("event-alerts/stop?t=" + "d".repeat(64)), `${k} ${part}: stop link missing`);
    ok(body.includes("6547 Midnight Pass Rd"), `${k} ${part}: postal address missing`);
    ok(/turned on alerts for/.test(body), `${k} ${part}: why-you-got-this line missing`);
  }
  const buys = /Get tickets/.test(m.html);
  ok(["sold_out", "cancelled", "postponed"].includes(k) ? !buys : buys, `${k}: buy button wrong`);
  ok(!/\$\d|price|drop|almost sold|selling fast|few left/i.test(visible(m.html) + m.text), `${k}: unverifiable price or urgency words`);
  const imgs = m.html.match(/<img\b[^>]*>/g) || [];
  ok(imgs.length >= 2 && imgs.every((t) => /\balt="[^"]+"/.test(t) && /\bwidth="\d+"/.test(t)), `${k}: a blank photo, or an image without alt/width`);
}
{
  const raw = EA.buildAlertEmail({ event: ev, changes: [{ kind: "on_sale" }], ticket: { href: "https://partner.example.com/buy", label: "Get tickets" }, today: "2026-12-10", siteUrl: "https://www.gowayfind.com", unsubscribeUrl: UNSUB });
  ok(!raw.html.includes("partner.example.com") && !raw.text.includes("partner.example.com"), "a raw partner URL reached an alert email");
  ok(EA.buildAlertEmail({ event: ev, changes: [], today: "2026-12-10", unsubscribeUrl: UNSUB }) === null, "an alert with no change was built");
  ok(EA.buildAlertEmail({ event: { ...ev, path: "https://evil.com" }, changes: [{ kind: "sold_out" }], today: "2026-12-10", unsubscribeUrl: UNSUB }) === null, "an alert linking off site was built");
  const c = EA.buildConfirmEmail({ event: ev, today: "2026-12-10", siteUrl: "https://www.gowayfind.com", unsubscribeUrl: UNSUB, statusLine: "Tickets are on sale now." });
  ok(c && /Alerts are on/.test(c.subject) && c.html.includes(UNSUB.replace(/&/g, "&amp;")) && c.text.includes(UNSUB) && !/[–—]/.test(c.subject + visible(c.html) + c.text), "confirmation email wrong");
  ok(c.html.includes("wayfind-logo-white-orange-transparent-a.png"), "the owner's logo is missing from the alert email");
}

// ── 5. the button ──────────────────────────────────────────────────────────
{
  const src = read("app/components/EventAlertSignup.js");
  ok(!/^\s*["']use client["']/m.test(src), "EventAlertSignup became a client component (it must stay a zero JS server form)");
  ok(/action="\/api\/event-alerts\/subscribe"/.test(src) && /method="post"/.test(src), "button form does not post to the subscribe route");
  ok(/name="website"/.test(src) && /FREE_EVENT_ALERT_CONSENT_TEXT : ALERT_CONSENT_TEXT/.test(src) && /\{CONSENT_TEXT\}/.test(src), "honeypot or consent words missing");
  ok(/process\.env\.EVENT_ALERTS_ENABLED !== "1"/.test(src), "the button does not hide while alerts are off");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const React = (await import("react")).default;
  const Comp = (await loadComponent(path.join(REPO, "app/components/EventAlertSignup.js"), REPO)).default;
  const prev = process.env.EVENT_ALERTS_ENABLED;
  process.env.EVENT_ALERTS_ENABLED = "";
  ok(renderToStaticMarkup(React.createElement(Comp, { slug: "holiday-lights-2026", path: "/florida-events/holiday-lights-2026", snapshot: S() })) === "", "the button rendered while alerts are off");
  process.env.EVENT_ALERTS_ENABLED = "1";
  const on = renderToStaticMarkup(React.createElement(Comp, { slug: "holiday-lights-2026", path: "/florida-events/holiday-lights-2026", snapshot: S(), region: "tampa", name: "Holiday Lights" }));
  ok(/data-event-alerts="wfe:holiday-lights-2026"/.test(on) && /value="wfe:holiday-lights-2026"/.test(on) && /<summary[^>]*>[\s\S]*Get alerts<\/summary>/.test(on), "the button did not render its key or its Get alerts button");
  ok(/<input type="checkbox" name="weekly"[^>]*checked=""/.test(on) && /name="region" value="tampa"/.test(on), "weekly picks box missing for a known area");
  const freeRow = EA.curatedSnapshot({ is_free: true, start_date: "2026-12-12", start_time: "18:00" }, { ticket: { href: "/optional-cruise" } });
  const freeForm = renderToStaticMarkup(React.createElement(Comp, { slug: "free-parade", path: "/florida-events/free-parade", snapshot: freeRow }));
  ok(/Get event updates/.test(freeForm) && freeForm.includes(EA.FREE_EVENT_ALERT_CONSENT_TEXT) && freeForm.includes(`name="consent_version" value="${EA.FREE_EVENT_ALERT_CONSENT_VERSION}"`) && !/tickets go on sale|sells out/i.test(freeForm), "a free parade offered ticket alerts, even though its paid excursion is optional");
  const { free: _free, ...legacyFreeRow } = freeRow;
  ok(SRV.changeHash([{ kind: "time_changed" }], freeRow) === SRV.changeHash([{ kind: "time_changed" }], legacyFreeRow), "rollout re-keyed an alert already claimed with an older snapshot");
  ok(EA.alertPitch({...freeRow, dated: false}).head === "Get event updates", "undated free event falls through to ticket copy");
  ok(kinds(freeRow, {...freeRow, status: "sold_out"}) === "" && kinds(freeRow, {...freeRow, status: "cancelled"}) === "cancelled" && kinds(freeRow, {...freeRow, time: "19:00"}) === "time_changed", "free event alerts did not match the event updates promised");
  ok(EA.eventAlertConsent(EA.FREE_EVENT_ALERT_CONSENT_VERSION).text === EA.FREE_EVENT_ALERT_CONSENT_TEXT && EA.eventAlertConsent(undefined).text === EA.ALERT_CONSENT_TEXT && EA.eventAlertConsent("unknown").version === EA.ALERT_CONSENT_VERSION, "existing forms no longer record their original consent or the new choice was not recognized");
  ok(/Know when tickets go on sale/.test(on) && on.includes(EA.ALERT_CONSENT_TEXT), "ticketed or unknown admission lost its existing alert copy");
  const freeMail = EA.buildConfirmEmail({ event: ev, today: "2026-12-10", siteUrl: "https://www.gowayfind.com", unsubscribeUrl: UNSUB, free: true });
  ok(!!freeMail && /postponed or cancelled/.test(freeMail.text) && !/tickets go on sale|sells out/i.test(freeMail.preheader + freeMail.text + visible(freeMail.html)), "free confirmation promises a ticket sale or omits event updates");
  const noArea = renderToStaticMarkup(React.createElement(Comp, { providerId: "tm_vvG1VZbS6peNtB", path: "/events/tampa/ed-sheeran--tm_vvG1VZbS6peNtB", snapshot: S({ buyable: true }) }));
  ok(/tm:tm_vvG1VZbS6peNtB/.test(noArea) && !/name="weekly"/.test(noArea), "provider event button wrong, or a weekly box with no area");
  ok(renderToStaticMarkup(React.createElement(Comp, { slug: "holiday-lights-2026", path: "/florida-events/holiday-lights-2026", snapshot: S({ status: "cancelled" }) })) === "", "a cancelled event offered alerts");
  ok(renderToStaticMarkup(React.createElement(Comp, { providerId: "ls_waterside_market", path: "/events/sarasota/market--ls_waterside_market" })) === "", "an unwatchable listing offered alerts");
  process.env.EVENT_ALERTS_ENABLED = prev == null ? "" : prev;
}

// ── 6. wiring ──────────────────────────────────────────────────────────────
{
  const mw = read("middleware.js");
  ok(/"\/api\/event-alerts\/subscribe"/.test(mw) && /path === "\/api\/event-alerts\/subscribe" \? EVENT_ALERTS_RL/.test(mw), "middleware does not guard and rate limit the subscribe route");
  ok(!/"\/api\/event-alerts\/unsubscribe"/.test(mw), "middleware same-origin gate would block mail app one-click unsubscribe");
  const crons = (JSON.parse(read("vercel.json")).crons || []).filter((c) => c.path === "/api/cron/event-alerts");
  ok(crons.length === 1, "event alerts cron not scheduled exactly once");
  const route = stripComments(read("app/api/cron/event-alerts/route.js"));
  const gate = route.indexOf('process.env.EVENT_ALERTS_ENABLED !== "1"');
  ok(gate > 0 && gate < route.indexOf("sbEnv()") && gate < route.indexOf("runEventAlerts()"), "the cron reads before checking EVENT_ALERTS_ENABLED");
  const sql = read("supabase/migrations/20261204230000_wf_event_alerts.sql");
  for (const t of ["wf_event_alert_subscriptions", "wf_event_alert_sends"]) {
    ok(new RegExp(`alter table public\\.${t} enable row level security`).test(sql) && new RegExp(`revoke all on table public\\.${t} from anon, authenticated`).test(sql), `${t}: RLS or revoke missing`);
  }
  ok(/unique \(subscription_id, change_hash\)/.test(sql) && /unique \(email, event_key\)/.test(sql), "one-send-per-change or one-row-per-event constraint missing");
  ok(!/create policy/i.test(sql), "the alert tables got a policy (only the service role may read them)");
}

if (fails.length) {
  console.error(`test-event-alerts: FAIL (${fails.length} of ${pass + fails.length})\n  - ` + fails.join("\n  - "));
  process.exit(1);
}
console.log(`test-event-alerts: OK (${pass} checks) — ${templates.length} shell pages scanned, ${templates.length - EXEMPT.size} event templates carry Get alerts; only verified changes alert; one email per change, gap, cap, quiet hours, bulk hold; emails and button locked`);
