// scripts/test-nye-next-picks.mjs: New Year's Eve at the top of the homepage
// and the Christmas pages, Dec 20 to Dec 31 (owner 2026-12-22, "Build them").
//
// Locks: the date window; only partner ticket rows with a real photo, a ticket
// button and no sold out price; a failed read never breaks a page; the homepage
// section sits above the weekend tiles; the Christmas strip renders a ticket
// button per pick through its own surface and nothing outside the window.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { nyeModel } from "../lib/newYearsEve.js";
import { NYE_PUSH_FROM, nyePushActive, nyeTicketPicks, loadNyeTicketPicks } from "../lib/nyeNextPicks.js";
import { loadSellModel, __resetSellMemo, SELL_NYE_MAX } from "../lib/insiderSellPreview.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const fail = (m) => { console.error("test-nye-next-picks: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { n++; if (!c) fail(m); };

// 1 — the window.
ok(NYE_PUSH_FROM === "2026-12-20", "push starts Dec 20, got " + NYE_PUSH_FROM);
ok(!nyePushActive("2026-12-19"), "not active Dec 19");
ok(nyePushActive("2026-12-20") && nyePushActive("2026-12-25") && nyePushActive("2026-12-31"), "active Dec 20 through Dec 31");
ok(!nyePushActive("2027-01-01") && !nyePushActive("") && !nyePushActive("12/22/2026"), "off Jan 1 and on a bad date");

// 2 — the picks, from the real offline model (ticketed listings only).
const model = nyeModel([], "2026-12-22");
const picks = nyeTicketPicks(model, { max: 6 });
ok(picks.length > 0, "the ticketed New Year's listings give at least one pick");
ok(picks.length <= 6, "max is respected");
ok(picks.every((r) => r.cta && r.cta.kind === "affiliate" && /^\/api\/[a-z0-9/_-]+\/go\?/.test(r.cta.href)), "every pick is a partner ticket button");
ok(picks.every((r) => r.photos.some((p) => p && p.src)), "every pick has a real photo");
ok(picks.every((r) => !(r.price && r.price.soldOut)), "no sold out pick");
ok(nyeTicketPicks(model, { max: 2 }).length <= 2 && nyeTicketPicks(null).length === 0, "max 2 and a null model");

// A partner row with no photo Wayfind may show is left out, never a blank tile.
const base = model.all.find((c) => c.id === picks[0].id);
const ghost = { ...base, id: "ghost-no-photo-2026", editionPickId: undefined };
const withGhost = nyeTicketPicks({ ...model, all: [ghost, ...model.all] }, { max: 50 });
ok(withGhost.length > 0 && !withGhost.some((r) => r.id === "ghost-no-photo-2026"), "a partner row with no photo is left out");

// 3 — the loader: off outside the window, empty on a failed read.
ok((await loadNyeTicketPicks({ today: "2026-12-19", read: async () => model })).length === 0, "nothing before Dec 20");
ok((await loadNyeTicketPicks({ today: "2027-01-01", read: async () => model })).length === 0, "nothing on Jan 1");
ok((await loadNyeTicketPicks({ today: "2026-12-22", read: async () => { throw new Error("down"); } })).length === 0, "a failed read gives no picks, never a throw");
const live = await loadNyeTicketPicks({ today: "2026-12-22", max: 3, read: async () => model });
ok(live.length > 0 && live.length <= 3, "in the window the loader returns picks");

// 4 — the homepage model carries them, compacted, beside a failed Christmas read.
__resetSellMemo();
const sm = await loadSellModel({ today: "2026-12-22", read: async () => { throw new Error("down"); }, readNye: async ({ max }) => nyeTicketPicks(model, { max }) });
ok(sm.nye.length > 0 && sm.nye.length <= SELL_NYE_MAX, "homepage model has New Year's rows");
ok(sm.nye.every((r) => r.photos.length === 1 && r.cta && r.cta.href), "rows are compacted to one photo and keep the ticket button");
__resetSellMemo();
const sm2 = await loadSellModel({ read: async () => { throw new Error("down"); }, readNye: async () => { throw new Error("down"); } });
ok(Array.isArray(sm2.nye) && sm2.nye.length === 0 && sm2.weekend.length === 0, "both reads failing leaves an empty page model");
__resetSellMemo();

// 5 — the Christmas strip renders real ticket buttons, or nothing.
const { default: Strip } = await loadComponent(path.join(ROOT, "app/components/NewYearsNextStrip.js"), ROOT);
const html = renderToStaticMarkup(React.createElement(Strip, { picks: nyeTicketPicks(model, { max: 3 }), surface: "christmas_hub_nye_next" }));
const buttons = html.match(/>Get tickets</g) || [];
ok(buttons.length >= 1 && buttons.length <= 3, "the strip shows one to three ticket buttons, got " + buttons.length);
ok(/surface=christmas_hub_nye_next/.test(html) && !/click_id=/.test(html), "buttons carry the strip's surface and no stale click id");
ok(/rel="sponsored nofollow"/.test(html), "partner buttons are sponsored nofollow");
ok(/href="\/new-years-in-florida"/.test(html), "the strip links the New Year's page");
ok(!/<img/.test(html), "no thumbnail without its credit line");
ok(!/\u2014|\u2013/.test(html.replace(/<[^>]+>/g, "")), "no dashes in the copy");
ok(renderToStaticMarkup(React.createElement(Strip, { picks: [] })) === "" && renderToStaticMarkup(React.createElement(Strip, {})) === "", "no picks renders nothing");

// 6 — wiring.
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const client = strip(readFileSync(path.join(ROOT, "app/preview/insider-tips/InsiderTipsClient.js"), "utf8"));
const nyeAt = client.indexOf("data-sell-nye");
ok(nyeAt > 0 && nyeAt < client.indexOf("data-sell-weekend") && nyeAt < client.indexOf("data-sell-christmas"), "homepage New Year's section sits above the weekend tiles and the Christmas grid");
const hub = strip(readFileSync(path.join(ROOT, "app/christmas-in-florida/page.js"), "utf8"));
ok(/<NewYearsNextStrip picks=\{nyePicks\}/.test(hub) && /loadNyeTicketPicks\(\{ today, max: 3 \}\)/.test(hub) && hub.indexOf("<NewYearsNextStrip") < hub.indexOf("<ChristmasBrowse"), "the Christmas hub shows the strip above its listings");
const topic = strip(readFileSync(path.join(ROOT, "app/christmas-in-florida/[topic]/page.js"), "utf8"));
ok(/<NewYearsNextStrip picks=\{nyePicks\}/.test(topic) && /loadNyeTicketPicks\(\{ today, max: 3 \}\)/.test(topic), "every Christmas topic page shows the strip");

console.log(`test-nye-next-picks: OK — ${n} assertions (Dec 20 to Dec 31 window, partner picks only, failed reads, homepage order, Christmas strip)`);
