"use client";
// "This weekend near you" (or "in Florida"): each category that has something
// this weekend, up to 10 options, in a row you can swipe. Family friendly is
// not a row. A tile opens the event page. When the card already has a ticket
// way in, the gold partner button uses that same tracked redirect, attributed
// to this rail. A tile with no real photo is not shown.
import { useEffect, useRef, useState } from "react";
import { styleHtml } from "../../lib/styleHtml.js";
import { optimizeLocalPhotoSrc } from "../../lib/startImageUrl.js";
import { emitCommerce, mintClickId } from "../../lib/commerce.js";
import { planRowOrganizerClick } from "../../lib/partnerClick.js";
import { track } from "../../lib/track.js";
import {
  CHRISTMAS_WEEKEND_RAIL_IMPRESSION, CHRISTMAS_WEEKEND_SURFACE, CHRISTMAS_WEEKEND_TILE_CLICK,
  weekendCardPhoto, weekendDistanceLabel, weekendDistanceScope,
  weekendRailImpressionProps, weekendTicketCta, weekendTileClickProps,
} from "../../lib/christmasWeekendTile.js";

const CSS = `
.xw-row{margin:22px 0 4px;padding:18px 0 6px;border-top:1px solid rgba(232,180,138,.22)}
.xw-head h2{margin:0;color:#FFF7ED;font-family:Georgia,serif;font-size:24px;font-weight:500;line-height:1.2;letter-spacing:-.3px}
.xw-when{margin:5px 0 0;color:#E1C6B6;font-size:13px;line-height:1.4}
.xw-group{margin:18px 0 0}.xw-label-row{display:flex;align-items:baseline;flex-wrap:wrap;gap:8px;margin:0 0 8px}.xw-label{margin:0;color:#E8B48A;font-size:11px;font-weight:750;letter-spacing:1.3px;text-transform:uppercase}.xw-scope{color:#E1C6B6;font-size:11px;font-weight:600;letter-spacing:.2px}
.xw-overflow{margin-top:24px;padding-top:18px;border-top:1px dashed rgba(232,180,138,.25)}.xw-subhead{margin:0;color:#FFF7ED;font-family:Georgia,serif;font-size:19px;font-weight:500;line-height:1.25}
.xw-tiles{display:flex;gap:10px;margin:0 -16px;padding:2px 16px 8px;overflow-x:auto;scroll-snap-type:x proximity;-webkit-overflow-scrolling:touch;list-style:none}
.xw-tile{flex:0 0 min(72vw,260px);scroll-snap-align:start;min-width:0;display:flex}
.xw-card{display:flex;flex-direction:column;width:100%;height:100%;box-sizing:border-box;overflow:hidden;border:1px solid #E8B48A40;border-radius:16px;background:linear-gradient(160deg,#3E0C19,#230710 80%);color:#FFF7ED}
.xw-open{display:flex;flex-direction:column;flex:1 1 auto;min-width:0;color:inherit;text-decoration:none}
.xw-open:focus-visible,.xw-buy:focus-visible{outline:2px solid #FFE9C8;outline-offset:3px}
.xw-photo{display:block;width:100%;height:118px;object-fit:cover;background:#2A0A12}
.xw-body{display:block;padding:11px 13px 8px}
.xw-title{display:block;color:#FFF7ED;font-family:Georgia,serif;font-size:17px;line-height:1.25}
.xw-meta{display:block;margin-top:5px;color:#E1C6B6;font-size:13px;line-height:1.4}
.xw-dist{color:#E8B48A}
.xw-foot{margin-top:auto;display:flex;flex-direction:column;align-items:stretch;gap:6px;padding:0 13px 13px}
.xw-buy{display:flex;align-items:center;justify-content:center;width:100%;min-height:44px;margin:0;padding:6px 8px;background:linear-gradient(180deg,#FFE9B8,#F5C451);color:#4A0610;border:2px solid #E8B48A;border-radius:12px;font-size:15px;font-weight:800;line-height:1.2;text-decoration:none;text-align:center;box-shadow:0 0 10px rgba(232,180,138,.25)}
.xw-price,.xw-via{display:flex;align-items:center;justify-content:center;min-height:1.4em;margin:0;color:#E1C6B6;font-size:13px;line-height:1.4;text-align:center}
.xw-via{min-height:1.6em;font-size:11.5px}
@media(min-width:720px){.xw-tiles{margin:0;padding:2px 2px 8px}}
`;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
function dayText(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  if (!m) return "";
  return DAYS[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()] + " " + MONTHS[+m[2] - 1] + " " + +m[3];
}
export function weekendRangeText(window) {
  if (!Array.isArray(window) || window.length !== 2) return "";
  return window[0] === window[1] ? dayText(window[0]) : dayText(window[0]) + " to " + dayText(window[1]);
}

// Where a tile goes: the card's own page, else the organizer's page.
export function weekendTileHref(card) {
  if (card.detailHref && String(card.detailHref).startsWith("/")) return card.detailHref;
  const url = card.url || card.sourceUrl || "";
  return /^https:\/\//.test(url) ? url : null;
}
function tileWhen(card) {
  return (card.ticketRow && card.ticketRow.when) || card.when || card.seasonalWhen || "";
}
function weekendPriceLine(card) {
  const price = card.ticketRow && card.ticketRow.price;
  if (!price) return "";
  if (price.kind === "from") return ["from", price.text, price.unit].filter(Boolean).join(" ");
  return price.text || "";
}
function weekendViaLine(card) {
  const via = card.ticketRow && card.ticketRow.cta && card.ticketRow.cta.via;
  return via || "";
}

function weekendTicketBadge(price, cta, button) {
  if (price?.availabilityNotice) return button ? "" : price.text;
  if (price?.kind === "from") return "From " + price.text + (cta ? " · Tickets" : "");
  if (cta?.kind === "affiliate") return "Tickets online";
  return price?.kind === "free" ? "Free" : "";
}

// A photo that fails to load falls back to nothing visible rather than a broken icon.
// Local photos load at tile size through Next's image optimizer (a 260px tile,
// so 640 wide covers a 2x phone screen); if that fails the original file is
// tried once before the tile gives up.
export function TilePhoto({ src }) {
  const [stage, setStage] = useState(0);
  if (!src || stage > 1) return null;
  const light = optimizeLocalPhotoSrc(src, { width: 640, quality: 72 });
  const shown = stage === 0 ? light : src;
  const next = () => setStage(stage === 0 && light !== src ? 1 : 2);
  return <img className="xw-photo" src={shown} alt="" loading="lazy" decoding="async" onError={next} />;
}

function filterPhotoGroups(list) {
  const groups = Array.isArray(list) ? list : [];
  const out = [];
  for (const group of groups) {
    if (!group || !Array.isArray(group.cards)) continue;
    const cards = group.cards.filter((card) => card && weekendCardPhoto(card));
    if (cards.length) out.push({ ...group, cards });
  }
  return out;
}

function visibleScopedGroups(data) {
  const located = !!(data && data.located);
  const rawNear = filterPhotoGroups(data && data.groups);
  const hasExplicitOverflow = !!(data && Array.isArray(data.statewideGroups));
  if (!located) return { nearGroups: rawNear, overflowGroups: [] };
  if (hasExplicitOverflow) {
    return { nearGroups: rawNear, overflowGroups: filterPhotoGroups(data.statewideGroups) };
  }
  // Defensive partition for legacy/fixture payloads that omitted statewideGroups:
  // never show > 150 mi cards under "This weekend near you".
  const nearGroups = [];
  const overflowGroups = [];
  for (const group of rawNear) {
    const nearCards = [];
    const farCards = [];
    for (const card of group.cards) {
      const scope = card.distanceScope || weekendDistanceScope(card.distMi);
      if (scope === "statewide") farCards.push({ ...card, distanceScope: "statewide" });
      else nearCards.push({ ...card, distanceScope: scope });
    }
    if (nearCards.length) nearGroups.push({ ...group, cards: nearCards });
    if (farCards.length) overflowGroups.push({ ...group, distanceScope: "statewide", cards: farCards });
  }
  return { nearGroups, overflowGroups };
}

// Official Tickets leaves our site, so the beacon cannot see it. Record that
// tap once here. /go links are the beacon's, from the surface on the href.
function organizerTap(card, cta) {
  try {
    const plan = planRowOrganizerClick(
      { id: card.slug || card.id, slug: card.slug || null, cta: { href: cta.href } },
      CHRISTMAS_WEEKEND_SURFACE,
      { locationHost: typeof location !== "undefined" ? location.host : undefined, mint: mintClickId },
    );
    if (plan) emitCommerce("commerce_cta_clicked", plan.ctx);
  } catch { /* ignore */ }
}

function renderGroup(group, { near, subHeading, overflow = false }) {
  const Heading = subHeading ? "h4" : "h3";
  const analyticsGroup = overflow ? `overflow:${group.id}` : group.id;
  const groupScope = near
    ? (group.distanceScope || (group.cards.some((c) => (c.distanceScope || weekendDistanceScope(c.distMi)) === "local") ? "local" : "day-trip"))
    : null;
  const scopeTag = near && !subHeading && groupScope === "day-trip" ? "Day trips · 90 to 150 mi" : null;
  return <div className="xw-group" key={analyticsGroup} data-weekend-group={group.id} data-weekend-analytics-group={analyticsGroup} data-weekend-group-scope={groupScope || undefined}>
    <div className="xw-label-row">
      <Heading className="xw-label">{group.label}</Heading>
      {scopeTag ? <span className="xw-scope">{scopeTag}</span> : null}
    </div>
    <ul className="xw-tiles">
      {group.cards.map((card, index) => {
        const href = weekendTileHref(card);
        const photo = weekendCardPhoto(card);
        const when = tileWhen(card);
        const distLabel = near ? weekendDistanceLabel(card) : null;
        const tPrice = card.ticketRow && card.ticketRow.price;
        const tCta = card.ticketRow && card.ticketRow.cta;
        const cta = weekendTicketCta(card);
        const badge = weekendTicketBadge(tPrice, tCta, cta);
        const position = index + 1;
        const open = <>
          <TilePhoto src={photo} />
          <span className="xw-body">
            <span className="xw-title">{card.title || card.name}</span>
            <span className="xw-meta">{[card.city, when].filter(Boolean).join(" · ")}{distLabel ? <span className="xw-dist">{" · " + distLabel}</span> : null}</span>
            {badge ? <span className="xw-dist" style={{ display: "inline-block", marginTop: 6, fontSize: 12, fontWeight: 700 }}>{badge}</span> : null}
          </span>
        </>;
        const onTile = () => { try { track(CHRISTMAS_WEEKEND_TILE_CLICK, weekendTileClickProps(analyticsGroup, position, !!cta)); } catch { /* ignore */ } };
        return <li className="xw-tile" key={card.id} data-weekend-position={position} data-weekend-cta={cta ? "1" : "0"}>
          <div className="xw-card">
            {href
              ? <a className="xw-open" href={href} onClick={onTile} {...(href.startsWith("/") ? {} : { target: "_blank", rel: "noopener noreferrer" })}>{open}</a>
              : <div className="xw-open">{open}</div>}
            {cta ? <div className="xw-foot">
              <a
                className="xw-buy"
                href={cta.href}
                target="_blank"
                rel={cta.kind === "affiliate" ? "sponsored nofollow noopener" : "nofollow noopener"}
                data-commerce-owner={cta.kind === "affiliate" ? undefined : "ChristmasWeekendRow"}
                onClick={cta.kind === "affiliate" ? undefined : () => organizerTap(card, cta)}
              >{cta.label}</a>
              <p className="xw-price">{weekendPriceLine(card)}</p>
              <p className="xw-via">{weekendViaLine(card)}</p>
            </div> : null}
          </div>
        </li>;
      })}
    </ul>
  </div>;
}

export default function ChristmasWeekendRow({ initial, lat, lng }) {
  const [data, setData] = useState(initial || null);
  const rootRef = useRef(null);
  const seen = useRef("");
  useEffect(() => {
    if (lat == null || lat === "" || lng == null || lng === "") { setData(initial || null); return undefined; }
    const controller = new AbortController();
    fetch("/api/christmas/browse?group=weekend&lat=" + encodeURIComponent(lat) + "&lng=" + encodeURIComponent(lng), { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("status " + r.status))))
      .then((json) => { if (json && (Array.isArray(json.groups) || Array.isArray(json.statewideGroups))) setData(json); })
      .catch(() => {});
    return () => controller.abort();
  }, [lat, lng]);
  const { nearGroups, overflowGroups } = visibleScopedGroups(data);
  const analyticsGroups = [
    ...nearGroups,
    ...overflowGroups.map((group) => ({ ...group, id: `overflow:${group.id}` })),
  ];
  const signature = analyticsGroups.map((group) => group.id + ":" + group.cards.length).join("|");
  const impressionRef = useRef(null);
  impressionRef.current = weekendRailImpressionProps(analyticsGroups);
  useEffect(() => {
    if (!signature || seen.current === signature) return undefined;
    const fire = () => {
      if (seen.current === signature) return;
      seen.current = signature;
      try { track(CHRISTMAS_WEEKEND_RAIL_IMPRESSION, impressionRef.current); } catch { /* ignore */ }
    };
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver !== "function") { fire(); return undefined; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) { fire(); io.disconnect(); }
    }, { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, [signature]);
  if (!analyticsGroups.length) return null;
  const near = !!data.located;
  const hasNear = nearGroups.length > 0;
  const hasLocal = near && nearGroups.some((g) => g.distanceScope === "local" || g.cards.some((c) => (c.distanceScope || weekendDistanceScope(c.distMi)) === "local"));
  const range = weekendRangeText(data.window);
  const heading = !near
    ? "This weekend in Florida"
    : hasLocal
      ? "This weekend near you"
      : hasNear
        ? "Weekend day trips from you"
        : "This weekend across Florida";
  const subtitle = !range
    ? ""
    : near && !hasNear
      ? `${range}. Nothing verified within 150 miles this weekend. Top rated choices across Florida.`
      : `${range}. Top rated choices in each kind.`;
  return <section ref={rootRef} className="xw-row" aria-labelledby="xw-heading" data-boo-clear="" data-christmas-weekend="" data-weekend-located={near ? "1" : "0"}>
    <style dangerouslySetInnerHTML={styleHtml(CSS)} />
    <div className="xw-head">
      <h2 id="xw-heading">{heading}</h2>
      {subtitle ? <p className="xw-when">{subtitle}</p> : null}
    </div>
    {hasNear ? <div data-weekend-scope={near ? "near" : "statewide"}>
      {nearGroups.map((group) => renderGroup(group, { near, subHeading: false, overflow: false }))}
    </div> : null}
    {near && overflowGroups.length ? (hasNear ? (
      <div className="xw-overflow" data-weekend-scope="statewide">
        <h3 className="xw-subhead">More across Florida this weekend</h3>
        <p className="xw-when">Farther than 150 miles away, shown separately from nearby picks.</p>
        {overflowGroups.map((group) => renderGroup(group, { near, subHeading: true, overflow: true }))}
      </div>
    ) : (
      <div data-weekend-scope="statewide">
        {overflowGroups.map((group) => renderGroup(group, { near, subHeading: false, overflow: true }))}
      </div>
    )) : null}
  </section>;
}
