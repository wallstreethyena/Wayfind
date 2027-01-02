"use client";
// app/components/RailCard.js — the ONE card every homepage rail renders.
//
// WHY THIS EXISTS. The homepage grew three horizontal rails that each invented
// their own card: CompactEventShareCard (156px wide, 108px photo band), the
// CreatorFinds tile (132x96), and the full-width ranked row in BestNearby. Three
// shapes, three type treatments, three photo sizes, stacked one above the other
// down a single screen. That is most of why the page reads as assembled rather
// than designed.
//
// v6.67 answered that with a NEW vertical card (photo on top, text below) on the
// reasoning that "a full-width row cannot scroll sideways". That component
// shipped and was never mounted anywhere.
//
// v7.02 REVERSES THAT CALL, on the owner's direction (2026-08-08, with a
// screenshot of the /best-of card): "this image is where the money is at... find
// where the design for these place cards is and apply everything else towards
// that style. That is the money style and that is what Wayfind should be known
// for. I want that image leveraged as the style for every card we offer — the
// finds from local creators should also match that style."
//
// So the rail card is no longer a second shape that merely borrows information
// from the place card. It IS the place card: this component renders the exact
// .wf-place-card DOM contract that app/home.js's PlaceCard and
// components/IconicPlaceCard.js render, so every rule in WF_PLACE_CARD_CSS —
// the orange hairline, the rank chip over the photo, the eyebrow with its
// orange tick, the 98x46 badge box, the award band, the orange chip pills, the
// action grid — applies to it with no second stylesheet to drift.
//
// The one thing a rail changes is that the card SNAPS, and .wf-rail in css.js
// owns that. The sideways objection from v6.67 was real but it was a width
// problem, not a shape problem. (v7.03: the card is full-width, not the
// fixed 318px this comment used to describe — the peek was traded for the
// explicit .wf-rail-nav row above the rail. See RailNav below.)
//
// WHAT IS OPTIONAL, AND WHY THAT MATTERS. The rails carry genuinely different
// data: a place has a Wayfind Score and a review count, an event has a start
// time and no score at all. Every enrichment below is null-guarded and NOTHING
// is invented to fill a slot — an event does not get a fabricated score, it gets
// the `when` badge in the same box, which is a fact it really carries. That is
// the same never-fabricate rule the rest of this codebase runs on.
import { shortPhotoCredit } from "../../lib/shortPhotoCredit.js";
import { eventPhotoCredit } from "../../lib/eventImageProvenance.js";
import ExperienceVideoAction from "./ExperienceVideoAction";
import useEventClock from "./useEventClock.js";
import { usePlaceDistance } from "./PlaceDistance.js";
import { formatDistanceMiles } from "../../lib/deviceDistance.js";
import { useReserveEntry } from "../../lib/reserveClient.js";
import { eventVisitStatus } from "../../lib/eventVisitFacts.js";
import { compactWhen } from "../../lib/whenCompact.js";
import { useEffect, useRef, useState } from "react";
import CardPhoto from "./CardPhoto";
import CardPhotoSlides from "./CardPhotoSlides.js";
import PlaceCardPhotoFallback, { placeInitials } from "./PlaceCardPhotoFallback.js";
import { cardPhotoRequest } from "../../lib/cardPhotoRequest.js";
// v8.29.2 — the same fallback hands IconicPlaceCard grew in v8.29. RailCard's
// thumbs were WORSE than a navigation: `onClick={... if (onLike) onLike(e)}`
// renders an enabled, pressable button that silently does nothing when the
// caller passed no handler — and several callers wrap their own optional prop
// the same way (`onLike={(e) => { if (onLike) onLike(e, place); }}`), so the
// prop is always a function and the card cannot even tell it is dead. Owner,
// 2026-08-20: "this button for the likes still not working under the exploding
// trends near you" — DaypartRail renders <ExplodingNearby> with isSaved and
// onSave and nothing else.
import RemindMe from "./RemindMe";
import { reminderFactsFor } from "../../lib/eventReminderFacts.js";
import { useCardActions, toggleLike as fallbackLike, toggleDislike as fallbackDislike, toggleSave as fallbackSave, shareCard as fallbackShare } from "../../lib/cardActions";
import { useContentCardActions } from "../../lib/contentCardActions";
import { railDotWindow, railDotIsEdge } from "../../lib/railDots.js";
import { railPosition } from "../../lib/railPosition.js";
import { KB_CLICK, WayfindScoreBadge } from "./kit";
import { emitCommerce, mintClickId, pageKeyFromPath } from "../../lib/commerce.js";
import { fallCardClass } from "../../lib/fallSkin.js";
import { siteTodayStr } from "../../lib/siteTime.js";
import useSavedPlaceCopy, { matchesSavedSummaryLead } from "./useSavedPlaceCopy.js";
import { useSiteToday } from "../../lib/siteDayClock.js";
import { stayOnRailReaction } from "../../lib/railReaction.js";
import { safeUrl } from "../../lib/links.js";
// v8.33 — the creator's face on the media column, resolved from the optional
// `place` row. A rail card without a place row (the Viator tour rail, an
// event) simply has nothing to resolve and renders no mark.
// v9 (2026-09-02, WO9 bundle fix) — from lib/creatorSignals.js: CreatorCardMark
// only reads .creator/.platform off each video, never the url, so the lean
// mirror (see that file's header) answers this without pulling the full
// ~56KB-gz lib/creatorVideos.js into the eager "/" bundle. RailCard.js is
// itself eager (app/home.js imports it directly).
import { creatorVideosFor } from "../../lib/creatorSignals.js";
import CreatorCardMark from "./CreatorCardMark";
import { couponForPlace } from "../../lib/coupons.js";
import { wayfindAwardFor } from "../../lib/wayfindAwards.js";
import { AwardSticker, AwardBand, AwardListRank, awardWinnerClass } from "./AwardCardParts";
import PlaceCardDefaultAction from "./PlaceCardDefaultAction.js";
import { normalizePlaceCardHref } from "../../lib/placeCardRoute.js";
import { ownedPlacePhotoSrc } from "../../lib/placePhoto.js";
import { placeCardPhotoPosition } from "../../lib/placeCardPhotoPosition.js";
import { usePhotoSrcFilter } from "./photoPolicyContext";
import { useCardTapIntent } from "./useCardTapIntent.js";
import { trendPulseClass, trendPulseLabel } from "../../lib/trendPulse.js";
import { storedPlaceHeader } from "../../lib/locationHonesty.js";
import { cardExperienceFacet, experienceDiscoveryHref, experienceDiscoveryNear } from "../../lib/experienceDiscoveryHref.js";

// Same glyphs as IconicPlaceCard's action row, so a thumb is one drawing in
// this app rather than two that almost match.
const ThumbIcon = ({ down = false }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {down
      ? <><path d="M8 4v10H4V4h4Z" /><path d="M8 6h8.5a2 2 0 0 1 1.9 1.4l1.3 4a2 2 0 0 1-1.9 2.6H14l.6 3.1a2.4 2.4 0 0 1-2.4 2.9L8 14V6Z" /></>
      : <><path d="M8 10v10H4V10h4Z" /><path d="M8 18h8.5a2 2 0 0 0 1.9-1.4l1.3-4a2 2 0 0 0-1.9-2.6H14l.6-3.1A2.4 2.4 0 0 0 12.2 4L8 10v8Z" /></>}
  </svg>
);

// Same drawing as IconicPlaceCard's HeartIcon (see that file's header for
// why: the literal "♡"/"♥" character it replaced sits outside every common
// UI sans font, so it is a font-fallback-width flake, not a fixed glyph).
const HeartIcon = ({ filled = false }) => (
  <svg className="wf-save-heart" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M12 20.2c-.3 0-.6-.1-.8-.3-1.6-1.3-7.7-6.5-7.7-11 0-3 2.3-5.2 5.1-5.2 1.5 0 2.9.7 3.4 1.8.5-1.1 1.9-1.8 3.4-1.8 2.8 0 5.1 2.2 5.1 5.2 0 4.5-6.1 9.7-7.7 11-.2.2-.5.3-.8.3Z" />
  </svg>
);

// The WHEN badge — the events counterpart to WayfindScoreBadge, and the reason
// an event card can wear the money card's layout honestly.
//
// The score box is the strongest element on the place card and the eye goes to
// it first. An event has no score and must never be given one, so the same box
// carries the one number an event really has and the one a reader actually acts
// on: when it starts. Geometry (98x46, 24px colour rail, 6.5px kicker over a
// large value) is copied from .wf-place-card-score's own rules in css.js rather
// than re-invented, so the two badges are interchangeable in the layout.
//
// `tone` is derived from the event's real date, never chosen for effect:
//   now   — starts today       soon — tomorrow        later — further out
export function RailWhenBadge(props) {
  // One grammar for every producer (lib/whenCompact.js): 3-letter days/months,
  // ranges split as kicker + "thru …" so nothing ellipsizes in the 104px box.
  const { label, value, tone = "later" } = compactWhen(props) || {};
  if (!label && !value) return null;
  return (
    <span className="wf-rail-when" data-when-tone={tone} aria-label={`${label}${value ? ": " + value : ""}`}>
      <span className="wf-rail-when-rail" aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="5" width="18" height="16" rx="3" /><path d="M8 3v4M16 3v4M3 11h18" />
        </svg>
      </span>
      <span className="wf-rail-when-body">
        <span className="wf-rail-when-label">{label}</span>
        {value ? <span className="wf-rail-when-value">{value}</span> : null}
      </span>
    </span>
  );
}

// A Directions CTA is recognised by its label or by a maps destination, so a
// relabelled "Get there ↗" pointing at Google/Apple Maps is caught too.
export function isDirectionsCta(cta) {
  if (!cta) return false;
  const label = String(cta.label || "");
  const href = String(cta.href || "");
  return /\bdirections?\b/i.test(label)
    || /^https?:\/\/(?:www\.)?(?:google\.[a-z.]+\/maps|maps\.google\.|maps\.apple\.com)/i.test(href);
}


// THE "THERE IS MORE" ROW (owner, 2026-08-08: "use a sign above the card to let
// the user know there is more, i want the card size to be full").
//
// The first pass leaned on a peek — a sliver of the next card past the right
// edge — to say the rail scrolls. That is the conventional signal and it costs
// ~50px of every card's width, which on a phone is the difference between the
// creator handle fitting and being clipped mid-word. The card now takes the
// full column and this row carries the signal explicitly instead: a real count
// of what is in the rail, and two controls that page it.
//
// It resolves its rail from the DOM by data-rail rather than taking a ref,
// because both call sites render the rail inside JSX that cannot hold a hook
// (app/home.js's rail lives in an IIFE inside the render tree). The query is
// scoped to a data attribute this component owns, so it cannot collide with
// anything else on the page.
// 2026-10-08 (owner): an event with no verified photo shows a designed
// category tile (lib/eventPlaceholder.js), never stock photography that could
// read as a picture of the event.
function EventPlaceholderTile({ tile }) {
  return (
    // Announced as artwork, never as a photo of the event or venue (owner,
    // 2026-10-08): flat tint + emoji + label, no photographic texture, no credit.
    <div className="wf-place-card-monogram wf-event-placeholder" role="img" aria-label={`${tile.label} illustration`} data-artwork="illustration" style={{ background: tile.tint, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6 }}>
      <span aria-hidden="true" style={{ fontSize: 30, lineHeight: 1 }}>{tile.icon}</span>
      <span aria-hidden="true" style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase", color: "rgba(255,255,255,.82)" }}>{tile.label}</span>
    </div>
  );
}

export function attachRailObserver({ target, railId, active, onMeasure, onScroll }) {
  if (typeof document === "undefined" || !active) return undefined;
  const rail = target || document.querySelector(`[data-rail="${railId}"]`);
  if (!rail) return undefined;
  const hasIo = typeof IntersectionObserver === "function";
  let near = !hasIo, rafId = 0, dirty = !hasIo;
  const raf = typeof requestAnimationFrame === "function" ? requestAnimationFrame : (cb) => setTimeout(cb, 0);
  const schedule = (needsMeasure) => {
    if (needsMeasure && !near) return;
    if (needsMeasure) dirty = true;
    if (rafId) return;
    rafId = raf(() => {
      rafId = 0;
      const m = dirty; dirty = false;
      if (m) onMeasure(rail); else if (!onScroll || !onScroll(rail)) { near = true; onMeasure(rail); }
    });
  };
  const onScr = () => schedule(false);
  const onRes = () => schedule(true);
  if (onScroll) rail.addEventListener("scroll", onScr, { passive: true });
  const io = hasIo ? new IntersectionObserver((es) => {
    if (es?.some((e) => e.isIntersecting)) { near = true; io.disconnect(); schedule(true); }
  }, { rootMargin: "350px 0px" }) : null;
  io?.observe(rail);
  const hasRo = typeof ResizeObserver === "function";
  const ro = hasRo ? new ResizeObserver(onRes) : null;
  ro?.observe(rail);
  if (!hasRo && typeof window !== "undefined") window.addEventListener("resize", onRes);
  if (near) schedule(true);
  return () => {
    if (rafId) (typeof cancelAnimationFrame === "function" ? cancelAnimationFrame : clearTimeout)(rafId);
    io?.disconnect();
    if (onScroll) rail.removeEventListener("scroll", onScr);
    if (ro) ro.disconnect();
    else if (typeof window !== "undefined") window.removeEventListener("resize", onRes);
  };
}

export function RailNav({ railId, count, unit, total, loaded }) {
  // v8.39 — `total` is how many CARDS the rail holds; `count` is the number the
  // hint is allowed to claim, which is not always the same thing (the trending
  // rails now carry categorical venues behind their proven ones and say so in
  // `unit`). The arrows exist when there is something to scroll to — that is a
  // fact about the rail, never about the claim — so they key off `total`, and
  // fall back to `count` for every caller that passes only the one number.
  const cards = Number.isFinite(total) ? total : count;
  // The "N of M" counter is a POSITION (lib/railPosition.js), read off the
  // rail's scroll the same way RailDots reads its page. It used to print the
  // LOADED count ("28 of 28" on card 1). SSR and first paint say 1.
  const [pos, setPos] = useState(1);
  const geoRef = useRef({ clientWidth: 0, scrollWidth: 0, cardOffsets: null, rawCount: 0 });
  useEffect(() => {
    geoRef.current.cardOffsets = null;
    geoRef.current.rawCount = 0;
    return attachRailObserver({
      railId,
      active: !!cards && cards >= 2,
      onMeasure: (rail) => {
        const kids = [];
        for (const k of rail.children) {
          if (k.firstElementChild && k.classList?.contains?.("wf-rail-guide-slot")) {
            kids.push(...k.children);
          } else kids.push(k);
        }
        if (!kids.length) return;
        const r0 = kids[0].getBoundingClientRect();
        let cardOffsets = null;
        if (kids.length >= 2 && kids.every((k) => !k.className || /wf-(?:place|rail)-card|wf8-guide-insert/.test(k.className))) {
          const r1 = kids[1].getBoundingClientRect();
          const pitch = r1.left - r0.left;
          if (r0.width > 0 && Math.abs(r1.width - r0.width) < 1 && pitch > 0) cardOffsets = Array.from({ length: kids.length }, (_, i) => i * pitch);
        }
        if (!cardOffsets) cardOffsets = kids.map((k) => k.getBoundingClientRect().left - r0.left);
        const clientWidth = rail.clientWidth, scrollWidth = rail.scrollWidth;
        geoRef.current = { clientWidth, scrollWidth, cardOffsets, rawCount: rail.children.length };
        setPos(railPosition({ scrollLeft: rail.scrollLeft, clientWidth, scrollWidth, cardOffsets }));
      },
      onScroll: (rail) => {
        const g = geoRef.current;
        if (!g.cardOffsets?.length || rail.children.length !== g.rawCount) return false;
        setPos(railPosition({ scrollLeft: rail.scrollLeft, clientWidth: g.clientWidth, scrollWidth: g.scrollWidth, cardOffsets: g.cardOffsets }));
        return true;
      },
    });
  }, [railId, cards, loaded]);
  if (!cards || cards < 2) return null;
  const move = (dir) => {
    if (typeof document === "undefined") return;
    const rail = document.querySelector(`[data-rail="${railId}"]`);
    if (!rail) return;
    // One viewport width. Before v8.35 that was exactly one card; now it is
    // however many cards the column fits, which is the right page either way.
    rail.scrollBy({ left: dir * rail.clientWidth, behavior: "smooth" });
  };
  return (
    <div className="wf-rail-nav">
      <span className="wf-rail-nav-hint">{Number.isFinite(loaded) && loaded <= cards
        ? <><b>{Math.min(pos, cards)}</b> of <b>{cards}</b></>
        : <><b>{count}</b> {unit}</>}</span>
      <span className="wf-rail-nav-btns">
        <button type="button" className="wf-rail-nav-btn" aria-label={"Previous " + unit} onClick={() => move(-1)}>‹</button>
        <button type="button" className="wf-rail-nav-btn" aria-label={"Next " + unit} onClick={() => move(1)}>›</button>
      </span>
    </div>
  );
}

// RailDots — the "there is more" bubble under a horizontal rail (owner,
// 2026-08-11: "a little bubble on the bottom to let them know there is more").
// Same hook-free, data-attribute-scoped pattern as RailNav above so any rail
// call site can adopt it. Full-width cards mean one card per page, so the
// active page is scrollLeft / clientWidth, read on scroll.
//
// v7.19 (owner, 2026-08-12): "on every rail I want the style from image 1 not
// image 2 — fix that globally." Image 1 is the DOTS; image 2 was the
// "9 of 10 · swipe for more" text pill this used to swap to above 8 pages.
// ONE indicator now, on every rail, at every length.
//
// THE PILL EXISTED FOR A REAL REASON and that reason still stands — 40 literal
// dots is noise, and at 6px + 5px gap they would overflow 390px past ~35 of
// them and wrap into a second row. So this does not just delete the branch: it
// renders a WINDOW of at most RAIL_DOTS_WINDOW dots that slides to keep the
// active one centred, which is the iOS/Instagram page-control behaviour people
// already know. When there is more beyond an edge, that edge dot shrinks —
// that taper IS the "there's more this way" signal the text pill used to spell
// out, carried by the same vocabulary as the rest of the strip.
export function RailDots({ railId, count, layoutKey = 0 }) {
  const [page, setPage] = useState(0);
  // v8.39 — THE DOTS COUNT PAGES, AND A PAGE STOPPED BEING ONE CARD.
  //
  // This component was written when `.wf-rail>.wf-rail-card` was `flex:0 0
  // 100%`, so "one card" and "one viewport" were the same distance and `count`
  // (cards) could stand in for pages. v8.35 sized the trending cards off the
  // drop's own column — about 3.4 across a desktop — and the identity broke:
  // `scrollLeft / clientWidth` now tops out around (12 - 3.4) / 3.4 ≈ 2.5, so a
  // twelve-dot strip could only ever light its first three. The strip said
  // there were nine pages left that no amount of scrolling could reach.
  //
  // Pages are therefore MEASURED off the rail's own geometry, and re-measured
  // on resize because the card width is a media-query variable — a phone
  // rotating to landscape changes how many pages exist. `count` stays the
  // honest fallback for the first paint (before layout, scrollWidth is 0) and
  // the ceiling: there is never more than one page per card.
  const [pages, setPages] = useState(count);
  const geoRef = useRef({ w: 0, n: count });
  useEffect(() => {
    geoRef.current.w = 0;
    return attachRailObserver({
      railId,
      active: !!count && count >= 2,
      onMeasure: (rail) => {
        const w = rail.clientWidth || 1;
        const n = Math.max(1, Math.min(count, Math.ceil((rail.scrollWidth || w) / w)));
        geoRef.current = { w, n };
        setPages(n);
        setPage(Math.max(0, Math.min(n - 1, Math.round(rail.scrollLeft / w))));
      },
      onScroll: (rail) => {
        const g = geoRef.current;
        if (!g.w) return false;
        setPage(Math.max(0, Math.min(g.n - 1, Math.round(rail.scrollLeft / g.w))));
        return true;
      },
    });
  }, [railId, count, layoutKey]);
  if (!count || count < 2 || pages < 2) return null;
  // The sliding window. Clamped at both ends so the strip never shows blanks:
  // near the start it pins to 0, near the end it pins to pages - W, and only in
  // the middle does it actually follow the active page.
  const { start, end } = railDotWindow(pages, page);
  const dots = [];
  for (let i = start; i < end; i++) dots.push(i);
  return (
    <div
      aria-hidden="true"
      data-rail-dots={railId}
      data-page={page + 1}
      data-count={pages}
      data-cards={count}
      style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 5, padding: "7px 0 1px" }}
    >
      {dots.map((i) => {
        const active = i === page;
        // An edge dot is only "tapered" when content actually continues past
        // it — at the true first/last card nothing is hidden, so nothing shrinks
        // and the strip reads as a plain, complete page control.
        const edge = railDotIsEdge(i, start, end, pages);
        return (
          <span
            key={i}
            style={{
              width: active ? 16 : (edge ? 4 : 6),
              height: active ? 6 : (edge ? 4 : 6),
              borderRadius: 999,
              background: active ? "#F97316" : (edge ? "rgba(255,255,255,.12)" : "rgba(255,255,255,.22)"),
              transition: "width .2s ease, height .2s ease, background .2s ease",
            }}
          />
        );
      })}
    </div>
  );
}

/**
 * @param {object}   p
 * @param {string}   p.photo       verified image URL, when available
 * @param {string}   p.photoFallback second src tried once if `photo` fails to load
 * @param {string}   p.photoAttr   photo credit line (e.g. a Wikimedia Commons
 *   author, "NPS", "Recreation.gov") — renders a small corner badge on the
 *   photo. Omit for a photo that needs no credit (the common case: Wayfind's
 *   own Google Places photos).
 * @param {string}   p.photoAttrHref link for that credit (the license / source
 *   page); the badge is a plain label instead of a link when omitted
 * @param {string}   p.title       place / event name (clamped to 2 lines by CSS)
 * @param {string}   p.eyebrow     the small category line ("Sports", "Fine dining")
 * @param {func}     p.onEyebrow   makes the eyebrow a real control; omit for a plain label
 * @param {number}   p.rank        renders the rank chip over the photo
 * @param {number}   p.score       Wayfind Score 0-10 — places only, never events
 * @param {object}   p.when        { label, value, tone } — events only, never places
 * @param {string[]} p.facts       meta row, middot-separated by CSS
 * @param {object}   p.award       { icon, label, tone, leads } tone: 1|2|3|creator;
 *   leads: this line is why the card is on this shelf, so an earned award keeps
 *   its photo badge and gives up only the text line
 * @param {object[]} p.chips       [{ key, icon, label, href, onClick }] — destinations are links and local actions are buttons
 * @param {object[]} p.creatorVideos compact, pre-verified creator reels for a
 *   non-place card; place cards continue to resolve their own creator signals
 * @param {node}     p.badge       caller-owned node in the chip row (a flame, a "Selling fast")
 * @param {object}   p.cta         { label, href, external, onClick } the money action
 * @param {node}     p.ctaNode     tracked caller-owned CTA rendered in the same money-action slot
 * @param {func}     p.onOpen      card body activation (opens the sheet / the event)
 * @param {string}   p.href        when the card body is a link rather than a handler
 * @param {string}   p.photoFallbackCategory the PhotoFallbackTile glyph key for a
 *   pending or failed photo (e.g. "christmas"); art only, never the image.
 */
export default function RailCard({
  photo, photoSlides = null, photoFallback, photoAttr, photoAttrHref, photoPosition = "50% 50%", visitFacts = null, spooky = false, placeholder = null, photoFallbackCategory, title, eyebrow, onEyebrow, rank, score, when, facts, award, chips, badge, cta, ctaNode, take,
  onOpen, href, external, ariaLabel, className, creatorVideos = null,
  // v8.70 — see the IconicPlaceCard note: inside .wf8-pcrail (the rail's
  // tap-expanded horizontal scroller) `loading="lazy"` never resolves, so a
  // lazy image there is a permanently blank one. Opt-out, default unchanged.
  eagerMedia = false, mediaPriority = null, photoWidth = 0, photoHeight = 0, photoSizes = "",
  saved, liked, disliked, onSave, onLike, onDislike, onShare,
  // v8.29.2 — the row this card is ABOUT. Without it the card has nothing to
  // like; with it, a caller that wires no handler still gets a working thumb
  // instead of a button that lies. Optional: a caller with no place row (the
  // events rail) keeps the old prop-only behaviour, and its thumbs now render
  // disabled rather than dead.
  place,
  // Legacy callers may still mark a card read-only. The shared non-place store
  // now gives those event/experience cards real actions without writing their
  // reactions into place ranking, so this prop no longer removes the row.
  actionsReadOnly = false,
  actionItem = null,
  // Opt-in look. variant="guide" adds .wf-guide-card (css.js): full, unclamped
  // title and the guide treatment. Omitted (every place/event/tour card) adds
  // nothing, so the markup is byte-identical to before. Place cards never pass it.
  variant = null,
  // Guide-card only: the guide slug and the covered place that earned it a seat
  // in this rail, rendered as data-guide-id / data-guide-matched-id so the
  // synthetic monitor can tell an owned guide from an unidentified card.
  guideId = null,
  guideMatchedId = null,
  // Guide-card only: a node rendered under the teaser (the "Top pick" or the
  // guide's one booking link). Ignored unless variant === "guide".
  lead = null,
  // WO11 — usePagedRail's IntersectionObserver watches ONE card (the loaded−3
  // sentinel) to know when to fetch the next page. This is a plain prop, not
  // React.forwardRef: every call site is ours, nothing renders
  // `<RailCard ref={…}>`, so a prop avoids forwardRef's wrapper cost for the
  // common case (every card that is NOT the sentinel passes nothing).
  domRef = null,
  // Map cards receive focus from pins and expose their primary action inside the article.
  separateActions = false,
  savedStopNote = null,
  titleAction = null,
  // Kept so existing callers stay valid. Owner rule 2026-12-05: cards carry no
  // commission sentence any more (the site footer and /privacy disclose), so
  // this flag no longer draws anything on the card.
  disclose = false,
  // Grand Openings (owner 2026-12-10: "do a little banner on the picture saying
  // coming soon"). A caller-owned node drawn inside the photo box, over a real
  // photo and the designed tile alike (the caller styles it, so the banner's
  // styles stay out of the home bundle). Omitted (every other card) adds nothing.
  photoRibbon = null,
  optimizePartner = false,
}) {
  const distanceLabel = formatDistanceMiles(usePlaceDistance(place));
  // Reservation entry (lib/reserveCapability.js): fills the money-action slot ONLY when the caller left it empty
  // (no cta, no ctaNode; a Directions cta is dropped below, so it counts as empty). One primary action per card.
  const reserveEntry = useReserveEntry(ctaNode || (cta && !isDirectionsCta(cta)) ? null : place);
  const ReserveSlot = reserveEntry && reserveEntry.Slot;
  const savedCopy = useSavedPlaceCopy(place && !actionItem && !visitFacts && variant !== "guide" ? place : null);
  take = savedCopy?.line || (matchesSavedSummaryLead(take, title, savedCopy?.summary) ? "" : take);
  const siteDay = useSiteToday(); // re-renders at midnight Eastern so the season skin flips without a reload
  // Interactive place cards always open the full /p/{id} detail experience.
  // /places/{id} remains the durable SEO document. Normalizing at this shared
  // renderer boundary makes the rule apply to every present and future rail.
  const cardHref = place && place.id ? normalizePlaceCardHref(href, place.id) : href;
  // "Remind me" (owner, 2026-10-14): EVERY event card, in every skin (Fall,
  // Halloween, Christmas, award, default), gets the button through this one
  // derivation. lib/eventReminderFacts.js says yes only for an event whose card
  // opens its /florida-events page and that has a real upcoming date, is not
  // canceled or postponed, and is not an undated season. Every other card
  // (places, feed events, past, undated) keeps the byte-identical four-control row.
  let remind = null;
  try { remind = visitFacts ? reminderFactsFor({ name: title, ...visitFacts }, { href: cardHref || null }) : null; } catch (e) { remind = null; }
  const remindTicketHref = visitFacts && visitFacts.ticket && typeof visitFacts.ticket.href === "string" ? visitFacts.ticket.href : null;
  // An EARNED Wayfind award (lib/wayfindAwards.js) is a fact about the PLACE,
  // so the shared renderer resolves it from the row itself and it wins the
  // one credential slot over whatever rank/creator band the caller passed.
  const shownAward = (place && wayfindAwardFor(place)) || award;
  // On the trending shelf the card must show its proof (award.leads).
  const lineAward = award && award.leads ? award : shownAward;
  if (place && place.id && cta && !cta.external && cta.href) {
    cta = { ...cta, href: normalizePlaceCardHref(cta.href, place.id) };
  }
  // PLACE CARD STANDARD (owner, 2026-09-16): a card never carries a
  // Directions button. Tapping the card opens the detail page, and Directions
  // lives there. Enforced HERE, at the one component every rail renders, so a
  // new rail that passes a Directions CTA gets no button instead of a card
  // that looks different. scripts/check-place-card-no-directions.mjs pins it.
  if (isDirectionsCta(cta)) cta = null;
  // 2026-09-02 (hijacked-domain incident): an external CTA renders ONLY when
  // lib/links.safeUrl accepts its href — malformed, junk, or quarantined
  // destinations drop the button instead of shipping a bad link. An internal
  // (app-relative) CTA is unaffected.
  const ctaHref = cta && cta.external ? safeUrl(cta.href) : null;


  // Hooks before the early return, always called (rules of hooks). Subscribes
  // only when this card actually needs the shared store.
  const canFallback = !!(place && place.id);
  const contentSubject = !canFallback ? {
    id: (actionItem && actionItem.id) || cardHref || title,
    placeId: (actionItem && (actionItem.placeId || actionItem.place_id)) || "",
    type: (actionItem && actionItem.type) || "experience",
    title: (actionItem && (actionItem.title || actionItem.name)) || title,
    // Editorial-only images stay on the guide when the entry is saved or shared.
    image: actionItem?.omitPhoto ? null : (actionItem && (actionItem.image || actionItem.photo)) || photo || null,
    url: (actionItem && actionItem.url) || cardHref || "",
    provider: actionItem && actionItem.provider,
    // What an event card already knows rides into Group Vote (its day, venue
    // and spot), so the vote never asks for them again (owner bug 2026-12-11).
    date: (actionItem && actionItem.date) || "",
    venue: (actionItem && actionItem.venue) || "",
    city: (actionItem && actionItem.city) || "",
    lat: actionItem && actionItem.lat != null ? actionItem.lat : null,
    lng: actionItem && actionItem.lng != null ? actionItem.lng : null,
  } : null;
  // v8.33 — the creator face. Guarded the same way IconicPlaceCard guards it:
  // a rail is the one surface where a single throw takes out a whole row.
  let railCreatorVideos = [];
  try {
    railCreatorVideos = Array.isArray(creatorVideos)
      ? creatorVideos
      : place ? (creatorVideosFor(place) || []) : [];
  } catch (e) { railCreatorVideos = []; }
  const fb = useCardActions(canFallback && !(onSave && onLike && onDislike));
  const content = useContentCardActions(contentSubject);
  // GUARD-HONESTY 2026-09-07 — the fallback-less half of the "photo fails to
  // load" path. Before this, a failed <img> with no photoFallback (every
  // place card: photoFallback is wired only for Events.js and ViatorRail.js,
  // never here) hid the broken <img> by toggling its CSS visibility off —
  // the image vanishes but `.wf-place-card-media` keeps its CSS-forced height:100%!important;
  // min-height:176px!important, so the box stays fully sized and paints
  // nothing: the owner's exact "entire image area renders as a blank panel".
  // Keyed to `photo` (not a bare boolean) so a different card reusing this
  // instance, or a fresh photo replacing a stale one, gets its own attempt
  // before ever falling back. See IconicPlaceCard.js for the same fix and
  // the live 2026-09-07 measurement (ChIJJZq0DJ1Bw4gRcuZ5y_XuNxM: one photo
  // ref 302→ok, a second 404 "owned-miss" — a currently-real, intermittent
  // failure of a well-formed ref, not a bad record).
  const visitNow = useEventClock(!!visitFacts);
  const liveWhen = visitFacts ? eventVisitStatus(visitFacts, visitNow) : null;
  if (liveWhen) when = liveWhen;
  const [imgFailed, setImgFailed] = useState("");
  const [fallbackPhoto, setFallbackPhoto] = useState(null);
  const tapIntent = useCardTapIntent();
  // 2026-09-30 — inside a PhotoPolicyProvider (guides) a Google photo cannot
  // render here: this card has no room for Google's required visible credit.
  // Outside it the filter returns every src unchanged.
  const routePhotoFilter = usePhotoSrcFilter();
  // Saved Google bytes go through CardPhoto's read-only JSON/credit viewer.
  // Keep filtering other Google URLs on guide surfaces.
  const photoSrcFilter = (src) => typeof src === "string" && /^\/api\/photo\/stored\/[A-Za-z0-9_-]+(?:[?#]|$)/.test(src) ? src : routePhotoFilter(src);
  const placeFallback = place && !visitFacts && !actionItem
    ? <PlaceCardPhotoFallback name={title} /> : null;
  const shownPhoto = photoSrcFilter(photo);
  const usingFallback = !!fallbackPhoto && fallbackPhoto.primary === shownPhoto;
  const displayedPhoto = usingFallback ? fallbackPhoto.src : shownPhoto;
  const mediaBox = photoWidth > 0 ? { width: photoWidth, height: photoHeight || undefined, sizes: photoSizes || undefined } : null;
  // A caller that kept the default crop gets the reviewed focal point for this
  // place's own photo, if one exists (lib/placeCardPhotoPosition.js).
  const shownPhotoPosition = photoPosition === "50% 50%" && !usingFallback && place?.id
    ? (placeCardPhotoPosition(place.id, displayedPhoto) || photoPosition) : photoPosition;
  // Owner, 2026-11-30 ("wtf is wrong with these pictures"): a card photo ALWAYS
  // fills its media slot edge to edge. The old `fullFramePhoto` prop drew the
  // image with objectFit:contain, so a landscape photo in this tall, narrow
  // slot shrank to a small centered strip between two empty gray bands, with
  // the credit floating on the empty band below it. Full-frame display belongs
  // on the guide page figure, never in a card slot;
  // scripts/check-card-photo-framing.mjs fails the build if contain returns.
  const shownPhotoStyle = { objectFit: "cover", objectPosition: shownPhotoPosition };
  if (visitFacts) {
    const photoEvent = usingFallback ? { ...visitFacts, image_is_venue: false, imageIsVenue: false, photoAttr: null, photoAttrHref: null } : visitFacts;
    if (usingFallback) { photoAttr = null; photoAttrHref = null; }
    const credit = eventPhotoCredit(photoEvent, displayedPhoto);
    if (!photoAttr && credit) { photoAttr = credit.label; photoAttrHref = credit.href; }
  }
  // If a stored photo_ref goes stale, retry the SAME venue through the stable
  // place-id resolver before giving up to the monogram. Caller-supplied event
  // fallbacks still win. Internal slugs are refused by ownedPlacePhotoSrc.
  const samePlacePhoto = place?.id ? photoSrcFilter(ownedPlacePhotoSrc(place.id, 1200)) : "";
  const resolvedPhotoFallback = photoSrcFilter(photoFallback) || (samePlacePhoto && samePlacePhoto !== shownPhoto ? samePlacePhoto : "");
  // The credited lane (/api/photo, CardPhoto) shows its own credit only after
  // its exact image painted; the card adds no "©" there (live 2026-10-14: the
  // "©" sat on an empty panel while the photo never arrived). A direct
  // licensed image keeps its required credit unless that image failed.
  const creditedLane = !!cardPhotoRequest(displayedPhoto);
  const handleImageError = (ev) => {
    const fallback = ev.currentTarget.dataset.fallback;
    if (fallback) {
      ev.currentTarget.dataset.fallback = "";
      setFallbackPhoto({ primary: shownPhoto, src: fallback });
    } else setImgFailed(shownPhoto);
  };
  const slideList = Array.isArray(photoSlides) ? photoSlides.filter((item) => item && item.src) : [];
  if (!title || liveWhen?.expired) return null;
  // A wired handler always wins; the store is what an unwired card falls back
  // to, so no surface can ship a thumb that does nothing.
  const useFb = canFallback && fb.hydrated;
  const doSave = onSave || (useFb ? () => fallbackSave(place, { surface: "rail_card" }) : content.toggleSave);
  const doLike = onLike || (useFb ? () => fallbackLike(place, { surface: "rail_card", position: rank }) : content.toggleLike);
  const doDislike = onDislike || (useFb ? () => fallbackDislike(place, { surface: "rail_card", position: rank }) : content.toggleDislike);
  const doShare = onShare || (canFallback ? () => fallbackShare(place, { surface: "rail_card" }) : content.share);
  const isSavedNow = onSave ? !!saved : useFb ? !!fb.saved[place.id] : contentSubject ? content.saved : !!saved;
  const isLikedNow = onLike ? !!liked : useFb ? !!fb.liked[place.id] : contentSubject ? content.liked : !!liked;
  const isDislikedNow = onDislike ? !!disliked : useFb ? !!fb.disliked[place.id] : contentSubject ? content.disliked : !!disliked;
  // Caller facts contain review/price/editorial facts only; distance has one
  // device-only source shared by every place rail. Unknown location stays blank.
  const list = [...(Array.isArray(facts) ? facts.filter(Boolean) : []),
    ...(place && distanceLabel !== null ? [distanceLabel + " mi"] : [])];
  const pills = Array.isArray(chips) ? chips.filter(Boolean) : [];
  const placeWhere = place ? storedPlaceHeader(place) : "";
  // Deal ownership belongs to the shared card, not to whichever rail happened
  // to remember the lookup. Exact place-id matching wins; the coupon resolver
  // deliberately returns null for an ambiguous branch or expired offer.
  const cardCoupon = place ? couponForPlace(place, siteTodayStr()) : null;
  const hasCallerDeal = pills.some((chip) => chip && chip.key === "deal");
  // The card body is the tap target; every control inside it stops propagation
  // (same nested-interactive contract check-collection-look.mjs pins on
  // IconicPlaceCard). role/tabIndex/KB_CLICK give it the keyboard path
  // test-card-a11y.mjs requires of anything that opens a place.
  return (
    <article
      ref={domRef}
      data-place-id={place?.id || undefined}
      data-guide-id={variant === "guide" && guideId ? guideId : undefined}
      data-guide-matched-id={variant === "guide" && guideId && guideMatchedId ? guideMatchedId : undefined}
      className={`wf-place-card wf-rail-card${fallCardClass(place && place.id, siteDay)}${spooky ? " wf-spooky-card" : ""}${trendPulseClass(place)}${awardWinnerClass(shownAward)}${variant === "guide" ? " wf-guide-card" : ""}${isLikedNow ? " is-liked" : ""}${isDislikedNow ? " is-disliked" : ""}${ReserveSlot ? " has-cta" : ""}${className ? " " + className : ""}`}
      data-rank={rank || undefined}
      role={separateActions ? undefined : "button"}
      tabIndex={separateActions ? -1 : 0}
      onPointerDown={tapIntent.onPointerDown}
      onPointerMove={tapIntent.onPointerMove}
      onPointerUp={tapIntent.onPointerUp}
      onPointerCancel={tapIntent.onPointerCancel}
      onKeyDown={(e) => { if (e.target === e.currentTarget) KB_CLICK(e); }}
      onClick={(e) => {
        const t = e && e.target;
        // Same nested-interactive contract as IconicPlaceCard: a tap that
        // landed on one of this card's own controls must not ALSO open the
        // card. Deliberately not "[role='button']" — the card root carries
        // that role itself, so closest() would match here and swallow every
        // tap on the body.
        if (t && typeof t.closest === "function" && t.closest("a,button,input,select,textarea,dialog")) return;
        if (!tapIntent.shouldOpen()) return;
        if (onOpen) onOpen(e);
        else if (cardHref && typeof window !== "undefined") {
          // 2026-09-02: an EXTERNAL destination goes through lib/links.safeUrl
          // (the app-wide chokepoint) — a quarantined or malformed href opens
          // nothing rather than a hijacked page. Internal routes are ours.
          if (external) { const safe = safeUrl(href); if (safe) window.open(safe, "_blank", "noopener"); }
          else window.location.assign(cardHref);
        }
      }}
      aria-label={trendPulseLabel(ariaLabel || title, place)}
    >
      {/* v8.62: score (or the when-badge that borrows its slot) in the top
          right corner of the CARD, never on the photo (owner, 2026-08-26).
          Direct child of .wf-place-card — the shared css.js rule anchors it. */}
      {score != null
        ? <div className="wf-place-card-score"><WayfindScoreBadge score={score} /></div>
        : when ? <div className="wf-place-card-score"><RailWhenBadge {...when} /></div> : null}
      <div className="wf-place-card-layout">
        <div className="wf-place-card-media">
          {/* GUARD-HONESTY 2026-09-07 — on a second (or only) failure this
              swaps to the monogram instead of the old `visibility:hidden`,
              which left the fully-sized media box painting nothing. Keyed
              to the ORIGINAL `photo` prop, not the fallback src that just
              replaced it, so this still flips once the fallback also fails. */}
          {slideList.length > 1
            ? <CardPhotoSlides slides={slideList} name={title} layout="card" eager={eagerMedia} />
            : <>{shownPhoto && imgFailed !== shownPhoto
            ? <CardPhoto
                src={displayedPhoto}
                data-fallback={usingFallback ? "" : resolvedPhotoFallback}
                alt=""
                {...mediaBox}
                loading={eagerMedia ? "eager" : "lazy"}
                decoding="async"
                optimizePartner={optimizePartner}
                hideCredit={!!photoAttr && !creditedLane}
                creditPlaceId={place?.id}
                {...(mediaPriority ? { fetchpriority: mediaPriority } : null)}
                onError={handleImageError}
                fallbackCategory={photoFallbackCategory}
                style={shownPhotoStyle}
              />
            : placeholder ? <EventPlaceholderTile tile={placeholder} />
              : placeFallback || <div className="wf-place-card-monogram" aria-hidden="true">{placeInitials(title)}</div>}</>}
          {/* After the photo, never before it: the media stylesheet stretches the
              FIRST child to fill the slot (scripts/check-card-photo-framing.mjs).
              Owner 2026-12-23: the rank number no longer sits on the photo. */}
          <AwardSticker award={shownAward} />
          {photoRibbon}
          {/* CC-license credit for the free permanent photo lane. A tiny line
              on the photo, bottom right. The full credit stays on title and
              aria-label. With no photoAttr, CardPhoto finds a saved photo's own. */}
          {photoAttr && shownPhoto && !creditedLane && imgFailed !== shownPhoto
            ? (slideList.length < 2
              ? (photoAttrHref
                ? <a
                    className="wf-place-card-photo-attr"
                    href={photoAttrHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={"Photo: " + photoAttr}
                    aria-label={"Photo credit: " + photoAttr + " (new tab)"}
                    onClick={(e) => e.stopPropagation()}
                  >{shortPhotoCredit(photoAttr, { linked: true })}</a>
                : <span className="wf-place-card-photo-attr" title={"Photo: " + photoAttr} aria-label={"Photo credit: " + photoAttr}>{shortPhotoCredit(photoAttr)}</span>)
              : null)
            : null}
        </div>
        <div className="wf-place-card-content" style={{ position: "relative" }}>
          <div className="wf-place-card-title-row" style={{ display: "flex", alignItems: "flex-start" }}>
            <div className="wf-place-card-heading">
              {/* Bookable experiences are not places (no Group Vote, no place
                  detail): say "Tour" in the existing eyebrow slot so a tour
                  card is never mistaken for a place card. Text only — the
                  slot, row, and card dimensions are unchanged. */}
              {(() => { const shownEyebrow = (!place && actionItem && actionItem.type === "experience") ? (eyebrow ? `Tour · ${eyebrow}` : "Tour") : eyebrow; return shownEyebrow ? (onEyebrow
                ? <button type="button" className="wf-place-card-category is-tappable" onClick={(e) => { e.stopPropagation(); e.preventDefault(); onEyebrow(e); }}>{shownEyebrow} ›</button>
                : <span className="wf-place-card-category">{shownEyebrow}</span>) : null; })()}
              <AwardListRank award={shownAward} rank={rank} />
              <div className="wf-place-card-name">
                {titleAction || (separateActions && onOpen ? (
                  <button type="button" aria-label={ariaLabel || title}
                    style={{ background: "none", border: 0, padding: 0, color: "inherit", font: "inherit", textAlign: "inherit", cursor: "pointer" }}
                    onClick={(e) => { if (e.detail === 0 || tapIntent.shouldOpen()) onOpen(e); }}
                  >{title}</button>
                ) : title)}
              </div>
              {placeWhere ? <div className="wf-place-card-where">{placeWhere}</div> : null}
            </div>
          </div>

          {list.length ? (
            <div className="wf-place-card-meta" style={{ display: "flex", alignItems: "center", flexWrap: "wrap" }}>
              {list.map((f) => <span key={f}>{f}</span>)}
            </div>
          ) : null}

          {lineAward && lineAward.wayfindAward ? <AwardBand award={lineAward} /> : lineAward ? (
            <div className={`wf-place-card-award is-${lineAward.tone === "creator" ? "creator" : lineAward.tone === "wayfind-award" ? "wayfind-award" : "rank-" + (lineAward.tone || 1)}`} aria-label={lineAward.ariaLabel || undefined}>
              <span className="wf-place-card-award-icon" aria-hidden="true">{lineAward.icon}</span>
              <span>{lineAward.label}</span>
            </div>
          ) : null}

          {pills.length || badge || (cardCoupon && !hasCallerDeal) ? (
            <div className="wf-place-card-highlights">
              {cardCoupon && !hasCallerDeal ? <span className="wf-place-card-deal" title={cardCoupon.title || "Deal available"}>🏷️ Deal</span> : null}
              {pills.map((chip) => {
                if (chip.onClick) return <button key={chip.key} type="button" title={chip.title || undefined} onClick={(e) => { e.stopPropagation(); e.preventDefault(); chip.onClick(e); }}>{chip.icon} {chip.label} ›</button>;
                const facet = place && cardExperienceFacet(chip.key, chip.label);
                const href = safeUrl(chip.href) || (facet && experienceDiscoveryHref({ facet, near: experienceDiscoveryNear(place) }));
                if (!href) return <span key={chip.key} title={chip.title || undefined}>{chip.icon} {chip.label}</span>;
                const opensNewTab = !href.startsWith("/");
                return <a key={chip.key} href={href} data-experience-chip="" title={chip.title || undefined}
                  target={opensNewTab ? "_blank" : undefined} rel={opensNewTab ? "noopener noreferrer" : undefined}
                  onClick={(e) => e.stopPropagation()}>{chip.icon} {chip.label} {opensNewTab ? "↗" : "›"}</a>;
              })}
              {/* Caller-owned node, exactly like IconicPlaceCard's `badge`: the
                  trending flame and the "Selling fast" scarcity tag are built by
                  the surface that has the evidence for them, never here. */}
              {badge || null}
            </div>
          ) : null}

          {/* THE EDITORIAL LINE. One sentence answering "why should I choose
              this place" — the app-wide law (2026-08-09). Rendered only when a
              VERIFIED line exists: no fallback, no template, no generated
              filler. An empty slot is honest; a generic line is not. */}
          {take ? <div className={`wf-place-card-take${savedCopy?.line && savedCopy.tier === "known" ? " is-known-for" : ""}`}>{take}</div>
            : savedCopy?.summary ? (
              <div className="wf-place-card-take is-known-for">
                <div>{savedCopy.summary.card_line_1}</div>
                <div style={{ marginTop: 2 }}>{savedCopy.summary.card_line_2}</div>
              </div>
            ) : savedCopy?.fact ? <div className="wf-place-card-take is-known-for" data-place-fact>{savedCopy.fact}</div> : null}

          {/* Guide-card only (variant="guide", 2026-10-07): the "Top pick" /
              booking line under the teaser. Omitted by every place card, so
              their markup stays byte-identical (check-guide-card fixture). */}
          {variant === "guide" && lead ? <div className="wf-guide-card-lead">{lead}</div> : null}

          {/* v8.34 — the creator credit sits directly above the bottom interactive
              band (CTA + actions), matching home.js PlaceCard and IconicPlaceCard. */}
          <CreatorCardMark videos={railCreatorVideos} />
          {!place && actionItem?.type === "experience" ? <ExperienceVideoAction provider={actionItem.provider} id={actionItem.id} /> : null}

          {savedStopNote}
          {ctaNode || (ctaHref || (cta && !cta.external) ? (
            <a
              className="wf-place-card-book wf-rail-card-cta"
              href={ctaHref || cta.href || "#"}
              {...(cta.external ? { target: "_blank", rel: cta.sponsored ? "sponsored nofollow noopener" : "noreferrer" } : cta.sponsored ? { rel: "sponsored nofollow" } : {})}
              data-commerce-owner={cta.commerce ? "RailCard" : undefined}
              onClick={(e) => {
                e.stopPropagation();
                if (cta.commerce) {
                  const clickId = mintClickId();
                  try {
                    const raw = e.currentTarget.getAttribute("href") || "";
                    const url = new URL(raw, "https://gowayfind.com");
                    if (url.pathname.startsWith("/api/") && url.pathname.endsWith("/go")) {
                      url.searchParams.set("click_id", clickId);
                      if (!url.searchParams.get("page") && typeof window !== "undefined" && window.location && window.location.pathname) {
                        const pk = pageKeyFromPath(window.location.pathname);
                        if (pk) url.searchParams.set("page", pk);
                      }
                      e.currentTarget.setAttribute("href", url.pathname + "?" + url.searchParams.toString());
                    }
                  } catch (err) {}
                  try { emitCommerce("commerce_cta_clicked", { ...cta.commerce, click_id: clickId }); } catch (err) {}
                }
                if (cta.onClick) cta.onClick(e);
              }}
            >{spooky ? <span className="wf-spooky-ghost" aria-hidden="true">{"\u{1F47B}"}</span> : null}{cta.label}</a>
          ) : (ReserveSlot ? <ReserveSlot place={place} surface="rail_card" lane={reserveEntry.lane} />
            : place?.id && !actionItem && !visitFacts && variant !== "guide" && !external
              ? <PlaceCardDefaultAction key={place.id} place={place} href={cardHref} onOpen={onOpen} surface="rail_card" rank={rank} />
              : null))}

          {/* Every card exposes the same four controls. Non-place cards use
              contentCardActions; place cards keep the ranking-aware store. */}
          <div className="wf-place-card-actions wf-sheet-card-actions">
            <button
              type="button"
              className={"wf-place-card-save" + (isSavedNow ? " is-active" : "")}
              aria-label={isSavedNow ? "Remove from saved: " + title : "Save " + title}
              aria-pressed={isSavedNow}
              onClick={(e) => { e.stopPropagation(); e.preventDefault(); if (doSave) doSave(e); }}
            ><HeartIcon filled={isSavedNow} />{isSavedNow ? "Saved" : "Save"}</button>
            <button
              type="button"
              className={"wf-place-card-like" + (isLikedNow ? " is-active" : "")}
              aria-label={isLikedNow ? "Remove like: " + title : "Like " + title}
              aria-pressed={isLikedNow}
              title={isLikedNow ? "Remove like" : "Like this"}
              // v8.29.6 — main PR #888 routes this through stayOnRailReaction so
              // the tap can never navigate; v8.29.2 makes sure there is a hand on
              // the other end of it. `disabled` is what remains honest for a card
              // that has neither a handler nor a place row (a Viator tour card):
              // stayOnRailReaction would return silently there, and a pressable
              // button that returns silently is the thing being fixed.
              onClick={(e) => stayOnRailReaction(e, doLike)}
            ><ThumbIcon /></button>
            <button
              type="button"
              className={"wf-place-card-dislike" + (isDislikedNow ? " is-active" : "")}
              aria-label={isDislikedNow ? "Remove dislike: " + title : "Not for me: " + title}
              aria-pressed={isDislikedNow}
              title={isDislikedNow ? "Remove dislike" : "Not for me"}
              onClick={(e) => stayOnRailReaction(e, doDislike)}
            ><ThumbIcon down /></button>
            {remind ? <RemindMe facts={remind} variant="card" ticketHref={remindTicketHref} surface="rail_card" /> : null}
            <button
              type="button"
              className="wf-place-card-share"
              aria-label={"Share " + title}
              onClick={(e) => { e.stopPropagation(); e.preventDefault(); doShare(e); }}
            >↗ Share</button>
          </div>
        </div>
      </div>
    </article>
  );
}
