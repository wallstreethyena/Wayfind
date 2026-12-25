// lib/insiderSellPreview.js — the selling half of the insider-tips homepage
// mockup (app/preview/insider-tips). Owner 2026-11-28: "This homepage is not
// very converting." The first screen now leads with things you can book this
// weekend (real photo, rating, price, a ticket button), then the Christmas
// events that sell tickets, then the insider tips.
//
// Nothing here is new data. Every tile is a card the live Christmas page
// already shows (lib/christmasPageData.js): the weekend row's cards and the
// ticket grid's rows, with the same ticket ways in (lib/christmasWeekendTile.js
// weekendTicketCta: our own /go routes or the organizer's official page), the
// same honest prices (lib/christmasTickets.js ticketPrice) and the same honest
// urgency. A card with no real photo or no ticket way in is left out, never
// shown with a placeholder. "Top rated on Wayfind" uses the one shared rule
// (lib/topRatedLine.js, Wayfind score 90 or more).
import { christmasPageData } from "./christmasPageData.js";
import { weekendCardPhoto, weekendTicketCta } from "./christmasWeekendTile.js";
import { topRatedLine } from "./topRatedLine.js";
import { honestUrgency } from "./honestUrgency.js";
import { optimizeLocalPhotoSrc } from "./startImageUrl.js";
import { siteTodayStr } from "./siteTime.js";
import { loadNyeTicketPicks } from "./nyeNextPicks.js";

export const SELL_WEEKEND_MAX = 10;
export const SELL_CHRISTMAS_MAX = 6;
// New Year's Eve ticket picks at the top of the page, Dec 20 to Dec 31 (lib/nyeNextPicks.js).
export const SELL_NYE_MAX = 6;
export const SELL_CHRISTMAS_PHOTOS_MAX = 1;
const MEMO_MS = 10 * 60 * 1000;
let memo = { at: 0, value: null };

const clean = (s, max = 120) => String(s || "").replace(/\s+/g, " ").trim().slice(0, max);

function compactPhoto(photo) {
  if (!photo || typeof photo.src !== "string" || !photo.src) return null;
  const opt = optimizeLocalPhotoSrc(photo.src, { width: 640, quality: 70 });
  const scaled = opt !== photo.src;
  const rawW = Number(photo.width);
  const rawH = Number(photo.height);
  const width = scaled && Number.isFinite(rawW) && rawW > 640 ? 640 : (Number.isFinite(rawW) && rawW > 0 ? rawW : undefined);
  const height = scaled && Number.isFinite(rawW) && rawW > 640 && Number.isFinite(rawH) && rawH > 0
    ? Math.round((rawH * 640) / rawW)
    : (Number.isFinite(rawH) && rawH > 0 ? rawH : undefined);
  const out = { src: opt, alt: photo.alt || "" };
  if (width) out.width = width;
  if (height) out.height = height;
  if (photo.position) out.position = photo.position;
  if (photo.context) out.context = photo.context;
  if (photo.credit) out.credit = photo.credit;
  if (photo.creditHref) out.creditHref = photo.creditHref;
  if (photo.license) out.license = photo.license;
  if (photo.licenseUrl) out.licenseUrl = photo.licenseUrl;
  if (photo.wrapCredit) out.wrapCredit = true;
  if (photo.modificationNotice) out.modificationNotice = photo.modificationNotice;
  return out;
}

function compactCta(cta) {
  if (!cta || !cta.href) return null;
  const out = { kind: cta.kind, href: cta.href, label: cta.label };
  if (cta.via) out.via = cta.via;
  if (cta.provider) out.provider = cta.provider;
  if (cta.partner) out.partner = cta.partner;
  return out;
}

function compactRemind(remind, today) {
  if (!remind || typeof remind !== "object") return undefined;
  const cut = typeof today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(today) ? today : "";
  const nights = Array.isArray(remind.nights)
    ? (cut ? remind.nights.filter((d) => typeof d === "string" && d >= cut) : remind.nights)
    : undefined;
  const out = {};
  for (const k of ["slug", "name", "start_date", "end_date", "start_time", "end_time", "select_nights", "tz", "location", "hook", "startIso"]) {
    if (remind[k] != null && remind[k] !== "") out[k] = remind[k];
  }
  if (nights && nights.length) out.nights = nights;
  return out;
}

/** Trim unused fields and cap gallery slides on /start Christmas teaser cards to slim HTML + RSC payload. */
export function compactChristmasRow(row, today = "") {
  if (!row || !row.id) return null;
  const photos = (Array.isArray(row.photos) ? row.photos : [])
    .map(compactPhoto)
    .filter(Boolean)
    .slice(0, SELL_CHRISTMAS_PHOTOS_MAX);
  if (!photos.length) return null;
  const cta = compactCta(row.cta);
  if (!cta) return null;
  const out = { id: String(row.id), photos, cta };
  if (row.slug) out.slug = row.slug;
  if (row.name) out.name = row.name;
  if (row.chip) out.chip = row.chip;
  if (row.city) out.city = row.city;
  if (row.venue) out.venue = row.venue;
  if (row.when) out.when = row.when;
  if (row.urgency) out.urgency = row.urgency;
  if (row.temporalBadge) out.temporalBadge = row.temporalBadge;
  if (row.temporalState) out.temporalState = row.temporalState;
  if (row.price) out.price = row.price;
  if (Array.isArray(row.options) && row.options.length) out.options = row.options;
  if (row.secondaryCta) out.secondaryCta = row.secondaryCta;
  if (row.eventHref) out.eventHref = row.eventHref;
  if (row.sourceHref) out.sourceHref = row.sourceHref;
  if (row.shareHref) out.shareHref = row.shareHref;
  if (row.pageLabel) out.pageLabel = row.pageLabel;
  if (row.placeholder) out.placeholder = row.placeholder;
  if (row.remind) out.remind = compactRemind(row.remind, today);
  if (row.remindTicketHref) out.remindTicketHref = row.remindTicketHref;
  return out;
}

function ratingOf(card) {
  const r = Number(card && card.rating);
  const n = Number(card && card.reviews);
  if (!Number.isFinite(r) || r <= 0 || r > 5) return null;
  return { stars: Math.round(r * 10) / 10, reviews: Number.isFinite(n) && n > 0 ? Math.round(n) : 0 };
}

function priceLine(card) {
  const p = card && card.ticketRow && card.ticketRow.price;
  if (!p || p.soldOut) return "";
  if (p.kind === "from") return ["From", p.text, p.unit].filter(Boolean).join(" ");
  if (p.kind === "free") return clean(p.text, 40);
  return "";
}

// "Last day", "Final weekend": only from a confirmed last date (lib/honestUrgency.js).
function urgencyLabel(card, today) {
  if (card.kind === "tour") return "";
  try { const u = honestUrgency(card, today); return u && u.label ? clean(u.label, 30) : ""; } catch { return ""; }
}

/** One weekend tile, or null when it has no real photo, no ticket way in, or is sold out. */
export function sellTile(card, today = "") {
  if (!card || card.kind === "place" || !card.id) return null;
  const price = card.ticketRow && card.ticketRow.price;
  if (price && price.soldOut) return null;
  const photo = weekendCardPhoto(card);
  const cta = weekendTicketCta(card);
  if (!photo || !cta) return null;
  const rating = ratingOf(card);
  const when = clean((card.ticketRow && card.ticketRow.when) || card.when || "", 60);
  const href = card.detailHref && String(card.detailHref).startsWith("/") ? card.detailHref : null;
  return {
    id: String(card.id),
    slug: card.slug || null,
    title: clean(card.title || card.name, 90),
    city: clean(card.city, 40),
    when,
    photo,
    rating,
    topRated: rating ? !!topRatedLine({ rating: rating.stars, reviews: rating.reviews }) : false,
    price: priceLine(card),
    urgency: urgencyLabel(card, today),
    cta: { href: cta.href, partner: cta.label, kind: cta.kind, provider: cta.provider || "" },
    href,
  };
}

/** Pure: the page model from christmasPageData's result. */
export function sellModel(data, { weekendMax = SELL_WEEKEND_MAX, christmasMax = SELL_CHRISTMAS_MAX } = {}) {
  const empty = { window: null, weekend: [], christmas: [], nye: [], chrome: { eventPage: "Full event page" } };
  if (!data || typeof data !== "object") return empty;
  const seen = new Set();
  const weekend = [];
  const groups = data.weekend && Array.isArray(data.weekend.groups) ? data.weekend.groups : [];
  // Round robin across the kinds (lights, parades, shows ...) so the strip is a
  // mix, each kind in its own top rated order.
  const lists = groups.map((g) => (Array.isArray(g && g.cards) ? g.cards : []));
  for (let i = 0; weekend.length < weekendMax && lists.some((l) => i < l.length); i++) {
    for (const list of lists) {
      if (weekend.length >= weekendMax) break;
      const tile = i < list.length ? sellTile(list[i], data.today || "") : null;
      if (tile && !seen.has(tile.id)) { seen.add(tile.id); weekend.push(tile); }
    }
  }
  // Best rated first within the strip; ties keep the mix order.
  weekend.sort((a, b) => (b.topRated - a.topRated) || ((b.rating ? b.rating.stars : 0) - (a.rating ? a.rating.stars : 0)));
  const rows = data.tickets && Array.isArray(data.tickets.rows) ? data.tickets.rows : [];
  const christmas = rows.filter((r) => r && r.id && !seen.has(String(r.id)) && r.cta && r.cta.href
    && !(r.price && r.price.soldOut)
    && Array.isArray(r.photos) && r.photos.some((p) => p && typeof p.src === "string" && p.src))
    .slice(0, christmasMax)
    .map((r) => compactChristmasRow(r, data.today || ""))
    .filter(Boolean);
  return {
    window: data.weekend && Array.isArray(data.weekend.window) ? data.weekend.window : null,
    weekend,
    christmas,
    nye: [],
    chrome: { eventPage: (data.tickets && data.tickets.chrome && data.tickets.chrome.eventPage) || "Full event page" },
  };
}

/** The live model, cached 10 minutes per server instance; empty (never throws) when the reads fail. */
export async function loadSellModel({ nowMs = Date.now(), read = christmasPageData, readNye = loadNyeTicketPicks, today = siteTodayStr() } = {}) {
  if (memo.value && nowMs - memo.at < MEMO_MS) return memo.value;
  // Both reads at once; either one failing leaves its section out, never the page.
  const nyeRead = Promise.resolve().then(() => readNye({ today, max: SELL_NYE_MAX })).catch(() => []);
  let value;
  try { value = sellModel(await read()); } catch { value = sellModel(null); }
  const nyeRows = await nyeRead;
  const nye = (Array.isArray(nyeRows) ? nyeRows : []).map((r) => compactChristmasRow(r, today)).filter(Boolean).slice(0, SELL_NYE_MAX);
  value = { ...value, nye };
  if (value.weekend.length || value.christmas.length || value.nye.length) memo = { at: nowMs, value };
  return value;
}

export function __resetSellMemo() { memo = { at: 0, value: null }; }
