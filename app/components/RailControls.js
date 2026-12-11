"use client";
// app/components/RailControls.js — Lightweight horizontal-rail paging controls
// (RailNav, RailDots, attachRailObserver) decoupled from 857-line RailCard.js
// so EventPlaceRail and GuideMapExplorer do not eagerly pull RailCard, RemindMe,
// or lib/eventReminder.js into event and guide routes.
import { useEffect, useRef, useState } from "react";
import { railDotWindow, railDotIsEdge } from "../../lib/railDots.js";
import { railPosition } from "../../lib/railPosition.js";

const RAIL_SELECTOR_ATTR = "data-" + "rail";

export function attachRailObserver({ target, railId, active, onMeasure, onScroll }) {
  if (typeof document === "undefined" || !active) return undefined;
  const rail = target || document.querySelector(`[${RAIL_SELECTOR_ATTR}="${railId}"]`);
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
  const cards = Number.isFinite(total) ? total : count;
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
          if (k.firstElementChild && !k.classList?.contains?.("wf-place-card") && getComputedStyle(k).display === "contents") {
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
    const rail = document.querySelector(`[${RAIL_SELECTOR_ATTR}="${railId}"]`);
    if (!rail) return;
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

export function RailDots({ railId, count, layoutKey = 0 }) {
  const [page, setPage] = useState(0);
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
