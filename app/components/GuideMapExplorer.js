"use client";

// app/components/GuideMapExplorer.js — THE SHARED GUIDE MAP + HOUSE-CARD RAIL
// + CATEGORY-FILTER EXPLORER (2026-09-22).
//
// Generalized from the Florida Fall Guide's bespoke FallGuideExplorer.js
// (sol/fall-guide-house-cards-map, #1413) so any guide with >=3 mappable
// places gets the same look for free: an Apple Map synced to horizontal
// RailCard scroll, with category-filter chips, and NO bespoke per-guide
// component. A guide opts in purely with data — see lib/guides.js's
// `mapExplorer` field on a GUIDES entry, wired by app/guides/[slug]/page.js.
//
// Every place card here renders through RailCard (app/components/RailCard.js)
// — the one standard horizontal rail place card (score badge top-right, no
// Directions button) — never a bespoke card. scripts/check-guide-standard.mjs
// enforces that no guide route renders place cards any other way.
import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import MapCategoryPin from "./MapCategoryPin";
import RailCard from "./RailCard";
import { RailDots, RailNav } from "./RailControls";
import styles from "./GuideMapExplorer.module.css";
import { clampRailTarget, isAtRailTarget, followShouldRelease, revealScrollTop } from "../../lib/mapRailFollow.js";
import { measureStickyInsets, scrollParentOf } from "../../lib/stickyInsets.js";

// Below-the-fold Apple map: dynamic with default ssr:true preserves server
// markup while keeping CreatorAppleMap out of the guide route's initial JS
// chunk list. RailCard stays synchronous so SSR and JSDOM guards that render
// GuideMapExplorer (e.g. UniversalHolidayMap) always receive real card DOM.
const CreatorAppleMap = dynamic(() => import("./CreatorAppleMap"));

function prefersReducedMotion() {
  try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; }
}

// How long a card tapped from the map stays highlighted.
export const PICKED_HIGHLIGHT_MS = 1800;

function isExternal(href) {
  return /^https?:\/\//i.test(String(href || ""));
}

function isPlace(spot) {
  return /^ChIJ/.test(String(spot?.id || ""));
}

function titleCase(id) {
  return String(id || "")
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Derive filter chips from spots' own `groups` when a guide does not supply
 * its own — every distinct group becomes a chip, in first-seen order, plus
 * "All" appended last. A guide with a single group renders no filter row at
 * all (nothing to filter). */
function deriveFilters(spots) {
  const seen = [];
  for (const spot of spots) {
    for (const g of Array.isArray(spot.groups) ? spot.groups : []) {
      if (g && !seen.includes(g)) seen.push(g);
    }
  }
  const filters = seen.map((id) => ({ id, label: titleCase(id), family: "other" }));
  if (filters.length > 1) filters.push({ id: "all", label: "Everything", family: "other" });
  return filters;
}

export default function GuideMapExplorer({
  spots = [],
  filters = null,
  kicker = "Pick a category, then swipe",
  heading = "The card and the map stay together.",
  description = "Swipe through a category and the matching map pin follows the card you are viewing. Tap a pin to bring that card into view.",
  proof = ["Verified picks", "Exact locations", "Mapped together"],
  note = "Swipe the cards to move the selected pin. Tap a pin to jump back to its card.",
  accent = "#f97316",
  railIdPrefix = "guide-map",
  // Optional: ({ active, visible, selectedId, onSelect }) => the map node, for a
  // guide whose places sit on an illustrated park map (IllustratedParkMap)
  // instead of the Apple map. Same card, chips, rail and pin sync either way
  // (owner 2026-11-20: every guide map uses this one standard card). Spots on
  // an illustrated map need no lat/lng.
  renderMap = null,
  // The page path, so a saved card from an illustrated map links back to its
  // entry (pagePath + "#entry") instead of a bare page-relative hash.
  pagePath = "",
  // Optional: (hash) => filter id, so a link like #park-epcot opens that chip.
  filterForHash = null,
}) {
  const illustrated = Boolean(renderMap);
  const FILTERS = useMemo(() => (Array.isArray(filters) && filters.length ? filters : deriveFilters(spots)), [filters, spots]);
  const GROUP_LABEL = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.id, f.label])), [FILTERS]);
  const hasFilters = FILTERS.length > 1;
  const [active, setActive] = useState(() => (FILTERS[0] && FILTERS[0].id) || "all");
  const [selectedId, setSelectedId] = useState(null);
  // Read on mount and on hash changes only (callers pass inline props, so the
  // latest values come through a ref instead of effect dependencies).
  const hashFollow = useRef({ filterForHash, FILTERS });
  hashFollow.current = { filterForHash, FILTERS };
  useEffect(() => {
    const follow = () => {
      const { filterForHash: toFilter, FILTERS: list } = hashFollow.current;
      if (!toFilter) return;
      const id = toFilter(decodeURIComponent(window.location.hash.slice(1)));
      if (id && list.some((f) => f.id === id)) { setActive(id); setSelectedId(null); }
    };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);
  const railRef = useRef(null);
  const cardNodes = useRef(new Map());
  const scrollFrame = useRef(0);
  // The card a pin tap is carrying the rail to. While it is set, the scroll
  // handler holds the tapped pin instead of re-selecting every card the rail
  // passes on the way; the viewer touching the rail cancels it.
  const followMap = useRef(null);
  const railZone = useRef(null);
  // The card a map tap last highlighted, and the timer that clears it.
  const picked = useRef({ node: null, timer: 0 });
  useEffect(() => () => clearTimeout(picked.current.timer), []);

  const rows = useMemo(
    () => (Array.isArray(spots) ? spots : []).filter((spot) =>
      spot && spot.id && spot.name && (illustrated || (Number.isFinite(spot.lat) && Number.isFinite(spot.lng)))
    ),
    [spots, illustrated],
  );

  const counts = useMemo(() => {
    const next = { all: rows.length };
    for (const filter of FILTERS.filter((f) => f.id !== "all")) {
      next[filter.id] = rows.filter((spot) => Array.isArray(spot.groups) && spot.groups.includes(filter.id)).length;
    }
    return next;
  }, [rows, FILTERS]);

  const visible = useMemo(
    () => (!hasFilters || active === "all")
      ? rows
      : rows.filter((spot) => Array.isArray(spot.groups) && spot.groups.includes(active)),
    [rows, active, hasFilters],
  );

  const selected = useMemo(
    () => visible.find((spot) => String(spot.id) === String(selectedId)) || visible[0] || null,
    [visible, selectedId],
  );

  useEffect(() => {
    if (!visible.length) {
      setSelectedId(null);
      return;
    }
    if (!visible.some((spot) => String(spot.id) === String(selectedId))) {
      setSelectedId(visible[0].id);
    }
  }, [visible, selectedId]);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail || !visible.length) return undefined;
    followMap.current = null;

    const readViewedCard = () => {
      cancelAnimationFrame(scrollFrame.current);
      scrollFrame.current = requestAnimationFrame(() => {
        const box = rail.getBoundingClientRect();
        const center = box.left + box.width / 2;
        let best = null;
        let bestDistance = Infinity;
        for (const spot of visible) {
          const node = cardNodes.current.get(String(spot.id));
          if (!node) continue;
          const rect = node.getBoundingClientRect();
          if (rect.right <= box.left || rect.left >= box.right) continue;
          const distance = Math.abs((rect.left + rect.right) / 2 - center);
          if (distance < bestDistance) {
            bestDistance = distance;
            best = spot.id;
          }
        }
        const follow = followMap.current;
        if (follow) {
          // Arrived at the tapped card, or at the end of the rail (the last card
          // cannot centre): release the hold but keep the tapped pin selected.
          if (followShouldRelease(follow, best, rail.scrollLeft)) {
            followMap.current = null;
          }
          return;
        }
        if (best != null) setSelectedId((current) => String(current) === String(best) ? current : best);
      });
    };
    // Any hand on the rail or its arrows means the viewer is steering again.
    const takeOver = () => { followMap.current = null; };
    const zone = railZone.current || rail;
    const takeOverEvents = ["pointerdown", "touchstart", "wheel", "keydown"];

    rail.addEventListener("scroll", readViewedCard, { passive: true });
    for (const type of takeOverEvents) zone.addEventListener(type, takeOver, { passive: true });
    readViewedCard();
    return () => {
      rail.removeEventListener("scroll", readViewedCard);
      for (const type of takeOverEvents) zone.removeEventListener(type, takeOver);
      cancelAnimationFrame(scrollFrame.current);
    };
  }, [visible]);

  // Mark the card a map tap chose so the eye lands on it (CSS:
  // [data-map-picked]); the mark clears itself.
  const highlightPicked = (node) => {
    const last = picked.current;
    clearTimeout(last.timer);
    if (last.node && last.node !== node) delete last.node.dataset.mapPicked;
    node.dataset.mapPicked = "true";
    picked.current = { node, timer: setTimeout(() => { delete node.dataset.mapPicked; }, PICKED_HIGHLIGHT_MS) };
  };

  // Scroll the PAGE so the card rail sits fully in the band the sticky bars
  // leave visible (the rail is below the map on phones and on every
  // illustrated park map, so a pin tap otherwise moves a card off screen).
  // Keyboard and screen-reader users land on the card too: focus moves to it
  // without a second, jumpy scroll.
  const revealRail = (node, smooth) => {
    const zone = railZone.current;
    const scroller = zone && scrollParentOf(zone);
    if (scroller && typeof scroller.scrollTo === "function") {
      // The visible band is the viewport, clipped to the scroller's own box
      // (the document, or the shell's scroll area) and minus the sticky bars.
      const vh = window.innerHeight;
      const isDocument = scroller === document.scrollingElement || scroller === document.documentElement;
      const frame = isDocument ? { top: 0, bottom: vh } : scroller.getBoundingClientRect();
      const insets = measureStickyInsets(window);
      const box = zone.getBoundingClientRect();
      const target = revealScrollTop({
        top: box.top,
        bottom: box.bottom,
        scrollY: scroller.scrollTop,
        viewportHeight: vh,
        topInset: Math.max(insets.top, frame.top),
        bottomInset: Math.max(insets.bottom, vh - frame.bottom),
      });
      if (target != null) scroller.scrollTo({ top: target, behavior: smooth ? "smooth" : "auto" });
    }
    try { node.focus({ preventScroll: true }); } catch { /* old browsers: focus is a nicety */ }
  };

  // A pin tap (reveal: true) also brings the rail on screen and marks the
  // card; a tap on a card itself (onOpen) only re-centres the rail.
  const selectFromMap = (id, { reveal = false } = {}) => {
    if (id == null) return;
    followMap.current = { id: String(id), left: null };
    setSelectedId(id);
    requestAnimationFrame(() => {
      const rail = railRef.current;
      const node = cardNodes.current.get(String(id));
      if (!rail || !node) return;
      const smooth = !prefersReducedMotion();
      if (reveal) {
        highlightPicked(node);
        revealRail(node, smooth);
      }
      const railBox = rail.getBoundingClientRect();
      const cardBox = node.getBoundingClientRect();
      const left = rail.scrollLeft
        + (cardBox.left - railBox.left)
        - Math.max(0, (rail.clientWidth - cardBox.width) / 2);
      const target = clampRailTarget(left, rail.scrollWidth, rail.clientWidth);
      // Already there: no scroll event will come to release the hold.
      if (isAtRailTarget(rail.scrollLeft, target)) {
        followMap.current = null;
        return;
      }
      if (followMap.current) followMap.current.left = target;
      rail.scrollTo({ left: target, behavior: smooth ? "smooth" : "auto" });
    });
  };
  const selectFromPin = (id) => selectFromMap(id, { reveal: true });

  if (rows.length < 3) return null;

  const railId = railIdPrefix + "-" + active;

  return (
    <section className={styles.explorer} data-stack={illustrated ? "true" : undefined} style={{ "--gme-accent": accent }} aria-labelledby={railIdPrefix + "-heading"}>
      <div className={styles.explorerIntro}>
        <div>
          <p className={styles.kicker}>{kicker}</p>
          <h2 id={railIdPrefix + "-heading"}>{heading}</h2>
          <p>{description}</p>
        </div>
        {proof && proof.length ? (
          <div className={styles.explorerProof}>
            {proof.map((line) => <span key={line}>{line}</span>)}
          </div>
        ) : null}
      </div>

      {hasFilters ? (
        <div className={styles.filterRow} aria-label="Filter this guide">
          {FILTERS.map((filter) => {
            const pressed = active === filter.id;
            const count = counts[filter.id] || 0;
            if (filter.id !== "all" && count === 0) return null;
            return (
              <button
                type="button"
                key={filter.id}
                className={styles.filterChip}
                data-active={pressed ? "true" : "false"}
                aria-pressed={pressed}
                onClick={() => {
                  setActive(filter.id);
                  setSelectedId(null);
                }}
              >
                <MapCategoryPin family={filter.family || "other"} height={24} />
                <span>{filter.label}</span>
                <b>{count}</b>
              </button>
            );
          })}
        </div>
      ) : null}

      <div className={styles.mapRailStage}>
        <div className={styles.mapWrap} data-map-kind={renderMap ? "illustrated" : "apple"}>
          {renderMap
            ? renderMap({ active, visible, selectedId: selected?.id ?? null, onSelect: selectFromPin })
            : <CreatorAppleMap places={visible} selectedId={selected?.id || null} onSelect={selectFromPin} deferUntilVisible />}
        </div>

        <div ref={railZone} className={styles.activeRail}>
          <div className={styles.activeRailHead}>
            <div>
              <span className={styles.activeRailKicker}>{GROUP_LABEL[active] || "Picks"}</span>
              <strong>{visible.length} {visible.length === 1 ? "pick" : "picks"}</strong>
            </div>
            <RailNav railId={railId} count={visible.length} total={visible.length} loaded={visible.length} unit="picks" />
          </div>

          <div ref={railRef} className={"wf-rail " + styles.houseRail} data-rail={railId} role="region" aria-label={(GROUP_LABEL[active] || "Guide") + " picks"}>
            {visible.map((spot, index) => {
              const photo = spot.image || spot.photo || null;
              const place = isPlace(spot) ? {
                id: spot.id,
                name: spot.name,
                lat: spot.lat,
                lng: spot.lng,
                category: spot.category || null,
                primaryType: spot.primary_type || null,
                types: spot.primary_type ? [spot.primary_type] : [],
                photo,
                hook: spot.detail || null,
              } : null;
              const cta = spot.href ? {
                label: spot.archiveLabel || (isExternal(spot.href) ? "Official details ↗" : String(spot.href).startsWith("#") ? "See the details ↓" : "View details ↗"),
                href: spot.href,
                external: isExternal(spot.href),
              } : null;
              return (
                <RailCard
                  key={spot.id}
                  className="wf-exploding-primary"
                  separateActions
                  domRef={(node) => {
                    const key = String(spot.id);
                    if (node) {
                      cardNodes.current.set(key, node);
                      node.dataset.guideSpotId = key;
                    } else {
                      cardNodes.current.delete(key);
                    }
                  }}
                  photo={photo}
                  photoAttr={spot.photoAttr || null}
                  photoAttrHref={spot.photoAttrHref || null}
                  photoFallbackCategory={spot.photoFallbackCategory || undefined}
                  photoPosition={spot.photoPosition || undefined}
                  placeholder={photo ? null : spot.placeholder || null}
                  place={place}
                  title={spot.name}
                  eyebrow={spot.eyebrow || GROUP_LABEL[Array.isArray(spot.groups) ? spot.groups[0] : active] || "Guide pick"}
                  rank={spot.rank || index + 1}
                  facts={[spot.city || null, spot.when || null].filter(Boolean)}
                  take={spot.detail || null}
                  chips={spot.tip ? [{ key: "tip", icon: "✓", label: "Insider tip", title: spot.tip }] : []}
                  cta={cta}
                  href={spot.href || null}
                  external={isExternal(spot.href)}
                  ariaLabel={spot.href ? "Open " + spot.name : "Show " + spot.name + " on the map"}
                  onOpen={spot.href ? undefined : () => selectFromMap(spot.id)}
                  actionItem={!place ? {
                    // Illustrated-map spots are entries on one guide page: namespace the id
                    // and save a link that returns to that entry.
                    id: illustrated ? railIdPrefix + ":" + spot.id : spot.id,
                    placeId: spot.placeId || spot.place_id || "",
                    type: "event",
                    title: spot.name,
                    image: photo,
                    omitPhoto: spot.editorialPhoto,
                    url: String(spot.href || "").startsWith("#") ? pagePath + spot.href : (spot.href || pagePath),
                  } : null}
                  eagerMedia={false}
                />
              );
            })}
          </div>
          {visible.length > 1 ? <RailDots railId={railId} count={visible.length} /> : null}

          {selected?.tip ? (
            <div className={styles.viewedTip} aria-live="polite">
              <b>Good to know</b>
              <span>{selected.tip}</span>
            </div>
          ) : null}
        </div>
      </div>

      {note ? <p className={styles.mapNote}>{note}</p> : null}
    </section>
  );
}
