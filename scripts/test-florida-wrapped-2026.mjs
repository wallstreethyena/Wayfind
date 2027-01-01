// The page behind the Florida 2026 Wrapped Reel (/florida-2026-wrapped, owner
// 2027-01-01). Everyone who comments WRAPPED is sent this ONE link, so every
// card must always lead somewhere: a booking button through our own redirect,
// or our own page once a tour dies or the event ends. CALLS the real row
// builder and RENDERS the real page; static source checks are named as such.
import { existsSync, readFileSync } from "node:fs";
import {
  WRAPPED_COVER, WRAPPED_DESCRIPTION, WRAPPED_METHOD, WRAPPED_PATH, WRAPPED_PICKS, WRAPPED_REEL, WRAPPED_SURFACE, WRAPPED_TITLE,
  readWrappedLiveRows, wrappedRows, wrappedSchema, wrappedSitemapRows,
} from "../lib/floridaWrapped2026.js";
import { pageKeyFromPath } from "../lib/commerce.js";
import { PROVIDERS } from "../lib/commerceProviders.js";
import { UT_PLACE_DEAL_IDS } from "../lib/deals.js";
import { isBlockedPartnerOffer } from "../lib/partnerOfferHolds.js";
import { isDeniedViatorSku } from "../lib/viatorDenylist.js";
import { GUIDE_OFFER_COMMISSION_LINE } from "../lib/affiliateDisclosure.js";

let pass = 0; const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };
const root = new URL("..", import.meta.url).pathname;
const IN_SEASON = "2027-01-02", AFTER = "2027-01-19";
const live = WRAPPED_PICKS.filter((p) => p.provider === "viator").map((p) => ({ product_code: p.offerId, image: p.viatorImage || null, rating: 4.8, reviews: 1037, from_price: 59, duration_min: 90, link_ok: true }));
const byId = (rows, id) => rows.find((r) => r.id === "wrapped-" + id);
const sells = (r) => /^\/api\/commerce\/go\?/.test((r.cta && r.cta.href) || "");

// 0. Positive controls.
const DASH = /[\u2013\u2014]| - /, PRICE = /\$\s?\d/;
ok(DASH.test("a \u2014 b") && DASH.test("a - b") && !DASH.test("self-hosted"), "dash probe sees a dash and leaves a compound word alone (control)");
ok(PRICE.test("from $59") && !PRICE.test("No. 1"), "price probe sees a price (control)");

// 1. The picks: five, in rank order, each sold by a partner we can still pay a click to.
ok(WRAPPED_PICKS.length === 5 && WRAPPED_PICKS.every((p, i) => p.rank === i + 1 && p.chip.startsWith("No. " + (i + 1) + " ")), "five picks in rank order, each chip naming its rank");
for (const p of WRAPPED_PICKS) {
  ok(!!PROVIDERS[p.provider], p.id + ": known provider");
  ok(p.provider === "viator" ? /^\d+P\d+$/.test(p.offerId) && !isDeniedViatorSku(p.offerId) : !!UT_PLACE_DEAL_IDS[p.offerId] && !isBlockedPartnerOffer(p.offerId), p.id + ": offer resolves and is not denied or on hold");
  ok(/^\/[a-z0-9/-]+$/.test(p.pageHref), p.id + ": falls back to a Wayfind page");
  if (p.photo) ok(existsSync(root + "public" + p.photo.src) && !!p.photo.credit && /^https:/.test(p.photo.creditHref) && !!p.photo.license && /^https:/.test(p.photo.licenseUrl), p.id + ": self hosted photo exists with credit and licence");
  else ok(/^https:\/\/media-cdn\.tripadvisor\.com\//.test(p.viatorImage), p.id + ": uses the tour's own Viator photo");
  const copy = [p.name, p.chip, p.city, p.when, p.whenOpen, p.label, p.via, p.priceNote, p.pageLabel].filter(Boolean).join(" ");
  ok(!DASH.test(copy) && !PRICE.test(copy), p.id + ": no dash and no typed price in the copy");
}
ok(existsSync(root + "public" + WRAPPED_COVER.src) && existsSync(root + "public" + WRAPPED_REEL.src), "the Reel and its cover exist");
ok(!DASH.test(WRAPPED_TITLE + WRAPPED_DESCRIPTION + WRAPPED_METHOD), "no dash in title, description or method");

// 2. Rows: every card sells in season, and no card is ever a dead end.
const open = wrappedRows(live, { today: IN_SEASON });
ok(open.every(sells), "in season all five cards carry a ticket button through our redirect");
ok(open.every((r) => r.cta.href.includes("surface=" + WRAPPED_SURFACE) && r.cta.href.includes("page=florida-2026-wrapped")), "every button carries the surface and the page key");
ok(byId(open, "lido-mangrove-tunnels").price.text === "$59" && byId(open, "walt-disney-world").price.kind === "note", "price comes from the live row, and a pick with no known price says so");
const noRead = wrappedRows([], { today: IN_SEASON });
ok(noRead.every(sells) && noRead.every((r) => r.price.kind === "note"), "a failed price read keeps every button and shows no price");
const over = byId(wrappedRows(live, { today: AFTER }), "nights-of-lights-boat");
ok(sells(byId(wrappedRows(live, { today: "2027-01-18" }), "nights-of-lights-boat")), "the last night, January 18, still sells");
ok(!over.cta && !over.price && over.eventHref === "/florida-events/st-augustine-nights-of-lights-2026" && !/until/i.test(over.when), "from January 19 the boat card drops its ticket and opens our event page");
const dead = byId(wrappedRows(live.map((r) => r.product_code === "120329P1" ? { ...r, link_ok: false } : r), { today: IN_SEASON }), "sarasota-trolley");
ok(!dead.cta && dead.eventHref === "/guides/things-to-do-sarasota", "a tour the nightly sweep calls dead falls back to our page");
ok(pageKeyFromPath(WRAPPED_PATH) === "florida-2026-wrapped", "taps on the page carry its page key");

// 3. The read: revalidating, never no-store, and [] on any failure.
const env = { NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "k" };
let seen = null;
const got = await readWrappedLiveRows({ env, fetch: async (url, opts) => { seen = { url, opts }; return { ok: true, json: async () => live }; } });
ok(got.length === 4 && seen.opts.next.revalidate === 3600 && seen.opts.cache === undefined && live.every((r) => seen.url.includes(r.product_code)), "reads the four tours through a revalidating fetch");
ok((await readWrappedLiveRows({ env, fetch: async () => { throw new Error("down"); } })).length === 0 && (await readWrappedLiveRows({ env: {} })).length === 0, "a failed or unconfigured read gives []");

// 4. Sitemap and schema.
ok(wrappedSitemapRows("https://www.gowayfind.com")[0].url === "https://www.gowayfind.com/florida-2026-wrapped", "sitemap row");
ok(/\.\.\.wrappedSitemapRows\(SITE_URL\)/.test(readFileSync(root + "app/sitemap.js", "utf8").replace(/\/\/[^\n]*/g, "")), "static: app/sitemap.js spreads the row in");
ok(wrappedSchema("https://www.gowayfind.com")[0].itemListElement.map((x) => x.position).join() === "1,2,3,4,5", "ItemList positions follow the ranking");

// 5. Render the real page with zero network.
{
  const { loadComponent } = await import("./lib/jsxLoad.mjs");
  const { renderToStaticMarkup } = await import("react-dom/server");
  // Set, never read: the page's price read must not run here, whatever the shell holds.
  process.env.NEXT_PUBLIC_SUPABASE_URL = ""; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "";
  {
    const mod = await loadComponent(root + "app/florida-2026-wrapped/page.js", root);
    const html = renderToStaticMarkup(await mod.default());
    ok((html.match(/<h1[\s>]/g) || []).length === 1 && html.includes(">Florida 2026, wrapped</h1>"), "exactly one h1");
    ok((html.match(/<article /g) || []).length === 5, "five cards");
    const order = WRAPPED_PICKS.map((p) => html.indexOf('data-ticket-id="wrapped-' + p.id + '"'));
    ok(order.every((n, i) => n > 0 && (i === 0 || n > order[i - 1])), "cards render in rank order");
    ok((html.match(/class="xm-buy"/g) || []).length === 5, "a main button on every card");
    ok(!/https?:\/\/(?:www\.)?(?:viator|undercovertourist)\.com/.test(html), "no raw partner URL in the HTML");
    ok(html.includes(`<video src="${WRAPPED_REEL.src}"`) && / controls=""/.test(html) && !/ autoplay/i.test(html) && !/instagram\.com/.test(html), "the Reel plays on the page, on a tap, and nothing sends the visitor to Instagram");
    ok(html.split(GUIDE_OFFER_COMMISSION_LINE).length === 2, "the disclosure shows once, on the page and not per card");
    ok(WRAPPED_PICKS.filter((p) => p.photo).every((p) => html.includes(p.photo.creditHref)), "photo credits link to their source");
    ok(mod.revalidate === 3600 && mod.metadata.alternates.canonical.endsWith(WRAPPED_PATH), "hourly copy with a canonical URL");
  }
}

if (fail.length) { console.error("test-florida-wrapped-2026: FAIL"); for (const f of fail) console.error("  - " + f); process.exit(1); }
console.log(`test-florida-wrapped-2026: OK - ${pass} assertions`);
