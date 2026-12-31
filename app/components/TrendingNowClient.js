"use client";
import { openShareFlow } from "../../lib/shareFlow.js";
import { shareOut } from "../../lib/shareOut.js";
// THIS PAGE IS A POPULARITY LIST, NOT A TRENDING ONE (owner, 2026-12-31).
// wf_buzz_picks measures how many people look a place up, not whether that rose
// this week, so the copy says popular. Trending is claimed only where a dated
// rise was measured: lib/trendEvidence.js, shown in TrendingRails.js.
// TrendingNowClient — the page behind the "Trending near you" hero (owner:
// the card must open a RANKED page of the top picks, not one detail sheet).
// Real tier-2 popularity via wf_buzz_picks; each row's editorial line is
// written by the built-in LLM in the Wayfind voice (/api/buzz/why, shared
// 1-day pool). Same /best-beaches standard shell, same honest gating: it
// shows only places carrying real popularity signals.
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import RankedExperiencePage from "./RankedExperiencePage";
import IconicPlaceCard from "./IconicPlaceCard";
// v7.06 — the ONE editorial-line compressor, shared by every place surface.
import { toHookLine } from "../../lib/editorialHook.js";
import CollectionFilter from "./CollectionFilter";
import { BackControl } from "../best-beaches/[metro]/parts";
import { supabase } from "../../lib/supabase";
import { wayfindScore } from "../../lib/google";
import { attachTrendSignals } from "../../lib/trendSignal";
import { byVisibleScore } from "../../lib/todaysBest";
import { rankByHour, timeFit } from "../../lib/trendingTime";
import { attachBuzzHours, filterBuzzOpenNow, trendingDefaultSort, orderTrendingRows } from "../../lib/trendingOpenNow.js";
import { useCuratedRows } from "../../lib/curatorPicks";
import { nowContext } from "../../lib/nowContext.js";
import { devicePosition } from "../../lib/tripLogClient.js";
import { fetchIpCenter } from "../../lib/intentLocationFallback.js";
import { locationFromLink, locationFromStored, pickTrendingLocation, trendingDefaultLocation } from "../../lib/trendingVisitorLocation.js";
import { canonicalShareUrl } from "../../lib/site";
import { track } from "../../lib/track";
import { readLocalLikeState, readLocalSavedState, persistLike, persistDislike, persistSave, recordLikeEvent, recordTasteSignal } from "../../lib/likeSignal";
import { useReactionServerSync, rollbackReactionOnError } from "../../lib/useReactionSync";
import { useCallback } from "react";
import { askShareIntent } from "./shareIntentSheet";
import { placeKinds } from "../../lib/placeKinds";
import { settleLoad } from "../../lib/loadState.js";
// v8.57 — THIS SURFACE PAINTS A SKELETON, SO IT MUST REACH A DECISION.
// A try/catch (or .catch) only ever sees the failure mode that THROWS. The one
// that stranded production was the other one: a fetch that neither resolves nor
// rejects, which leaves every await pending, skips catch AND finally, and
// leaves the reader on a permanent grey box. settleLoad (lib/loadState.js) arms
// its clock BEFORE the work, so the pending state is always overwritten.
// Locked by scripts/check-no-stuck-loading.mjs section 5.
const TRENDING_NOW_LOAD_TIMEOUT_MS = 12000;

export default function TrendingNowClient() {
  const sp = useSearchParams();
  // Link params are known on the server. Saved, browser, and IP resolve after
  // paint so the page is never blank while a permission prompt is open.
  const [loc, setLoc] = useState(() => locationFromLink(sp));
  const areaSource = useRef(loc ? loc.source : "");
  const [rows, setRows] = useState(null); // null = loading
  const [noneOpen, setNoneOpen] = useState(false);
  // wf_buzz_picks rows are keyed place_id; curatorPicks matches on id, so carry one (the card's own place={{...id: r.place_id}} is unchanged).
  const idRows = useMemo(() => (rows ? rows.map((r) => (r && r.id == null && r.place_id != null ? { ...r, id: r.place_id } : r)) : rows), [rows]);
  const curatedRows = useCuratedRows(idRows); // lib/curatorPicks.js: owner picks re-score rows BEFORE the govKey sort
  const [copied, setCopied] = useState(false);
  // At night the hour order stays the default. A rated sort would put a
  // daytime place back on top. The visitor can still choose Top rated or Closest.
  const areaForClock = loc || trendingDefaultLocation();
  const [sortBy, setSortBy] = useState(() => trendingDefaultSort(nowContext({ lat: areaForClock.lat, lng: areaForClock.lng, city: areaForClock.city }).hour));
  const sortTouched = useRef(false);
  // v6.90 — owner report: "trending near Parrish" rendered "No trending picks
  // fall within 17 miles" with real rows already fetched. Root cause: this
  // default (17) never matched the wf_buzz_picks RPC call below, which asks
  // for p_radius_mi: 25 — so any row 17-25mi out was fetched, then silently
  // dropped by the client-side distance filter before it ever reached the
  // empty-state check. 25 matches the actual fetch radius; a real empty
  // result now means what it says.
  const [radius, setRadius] = useState(25);
  // Like/Dislike (2026-08-01) — same fix and same reasoning as
  // IntentPageClient.js: see lib/likeSignal.js for the defect this replaces
  // (a two-hop navigation with no local state or visual feedback at all).
  const [user, setUser] = useState(null);
  const [saved, setSaved] = useState({});
  const [savedLists, setSavedLists] = useState(null);
  const [liked, setLiked] = useState({});
  const [disliked, setDisliked] = useState({});
  const [likedItems, setLikedItems] = useState({});
  const [dislikedItems, setDislikedItems] = useState({});
  // GLOBAL LIKE RULE: this page's maps converge with the shared store —
  // server likes load on sign-in, shared-store deltas fold in, failed
  // writes roll back (lib/useReactionSync.js).
  const reactionMapsRef = useRef({ liked, disliked, likedItems, dislikedItems });
  reactionMapsRef.current = { liked, disliked, likedItems, dislikedItems };
  const applyReactionMaps = useCallback((mapsOrFn) => {
    const next = typeof mapsOrFn === "function" ? mapsOrFn(reactionMapsRef.current) : mapsOrFn;
    if (!next) return;
    reactionMapsRef.current = next;
    setLiked(next.liked); setDisliked(next.disliked); setLikedItems(next.likedItems); setDislikedItems(next.dislikedItems);
  }, []);
  useReactionServerSync({ supabase, user, apply: applyReactionMaps });
  useEffect(() => {
    try { const s = readLocalLikeState(); setLiked(s.liked); setDisliked(s.disliked); setLikedItems(s.likedItems); setDislikedItems(s.dislikedItems); } catch (e) {}
    try { const s = readLocalSavedState(); setSaved(s.saved); setSavedLists(s.lists); } catch (e) {}
    if (!supabase) return;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active && data && data.session && data.session.user) setUser(data.session.user);
    }).catch(() => {});
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session && session.user ? session.user : null);
    });
    return () => { active = false; if (sub && sub.subscription) sub.subscription.unsubscribe(); };
  }, []);
  // lib/curatorPicksWrite.js trackCuratorWrite: bearer for the owner-verdict read.
  const getCuratorHeaders = async () => { try { const { data } = await supabase.auth.getSession(); const t = data?.session?.access_token; return t ? { Authorization: "Bearer " + t } : undefined; } catch (er) { return undefined; } };
  function toggleLike(e, p) {
    try { e && e.stopPropagation && e.stopPropagation(); } catch (er) {}
    const wasLiked = !!liked[p.id];
    const priorMaps = { liked, disliked, likedItems, dislikedItems };
    const next = persistLike({ supabase, user, place: p, wasLiked, liked, disliked, likedItems, dislikedItems });
    rollbackReactionOnError(next.write, priorMaps, applyReactionMaps);
    setLiked(next.liked); setDisliked(next.disliked); setLikedItems(next.likedItems); setDislikedItems(next.dislikedItems);
    if (next.write) import("../../lib/curatorPicksWrite").then((m) => m.trackCuratorWrite(p.id, !wasLiked, next.write, getCuratorHeaders, wasLiked)).catch(() => {});
    if (!wasLiked) { try { track("like", { ...{ place_id: p.id, surface: "trending_now" }, on: true }); } catch (er) {} try { recordLikeEvent("like", p, { supabase, user }); } catch (er) {} try { recordTasteSignal("like", p, { supabase, user }); } catch (er) {} } else { try { track("like", { ...{ place_id: p.id, surface: "trending_now" }, on: false }); } catch (er) {} }
  }
  function toggleDislike(e, p) {
    try { e && e.stopPropagation && e.stopPropagation(); } catch (er) {}
    const wasDis = !!disliked[p.id];
    const priorMaps = { liked, disliked, likedItems, dislikedItems };
    const next = persistDislike({ supabase, user, place: p, wasDisliked: wasDis, liked, disliked, likedItems, dislikedItems });
    rollbackReactionOnError(next.write, priorMaps, applyReactionMaps);
    setLiked(next.liked); setDisliked(next.disliked); setLikedItems(next.likedItems); setDislikedItems(next.dislikedItems);
    if (next.write && liked[p.id]) import("../../lib/curatorPicksWrite").then((m) => m.trackCuratorWrite(p.id, false, next.write, getCuratorHeaders, true)).catch(() => {});
    if (!wasDis) { try { track("dislike", { ...{ place_id: p.id, surface: "trending_now" }, on: true }); } catch (er) {} try { recordLikeEvent("dislike", p, { supabase, user }); } catch (er) {} try { recordTasteSignal("dislike", p, { supabase, user }); } catch (er) {} } else { try { track("dislike", { ...{ place_id: p.id, surface: "trending_now" }, on: false }); } catch (er) {} }
  }
  function toggleSave(e, p) {
    try { e && e.stopPropagation && e.stopPropagation(); e && e.preventDefault && e.preventDefault(); } catch (er) {}
    const wasSaved = !!saved[p.id];
    const next = persistSave({ supabase, user, place: p, wasSaved, lists: savedLists });
    setSaved(next.saved); setSavedLists(next.lists);
    if (!wasSaved) { try { track("save", { place_id: p.id, surface: "trending_now" }); } catch (er) {} try { recordLikeEvent("save", p, { supabase, user }); } catch (er) {} try { recordTasteSignal("save", p, { supabase, user }); } catch (er) {} }
  }

  useEffect(() => {
    if (areaSource.current === "link") return undefined;
    const saved = locationFromStored();
    if (saved) {
      areaSource.current = "saved";
      setLoc(saved);
      return undefined;
    }
    if (areaSource.current !== "browser" && areaSource.current !== "ip") {
      areaSource.current = "default";
      setLoc(trendingDefaultLocation());
    }
    let dead = false;
    devicePosition().then((pos) => {
      if (dead || !pos || !Number.isFinite(pos.lat) || !Number.isFinite(pos.lng)) return;
      if (areaSource.current === "link" || areaSource.current === "saved") return;
      areaSource.current = "browser";
      setLoc(pickTrendingLocation({ browser: pos }));
    }).catch(() => {});
    fetchIpCenter().then((ip) => {
      if (dead || !ip) return;
      if (areaSource.current === "link" || areaSource.current === "saved" || areaSource.current === "browser") return;
      areaSource.current = "ip";
      setLoc(pickTrendingLocation({ ip }));
    }).catch(() => {});
    return () => { dead = true; };
  }, []);

  useEffect(() => {
    if (sortTouched.current || !loc) return;
    setSortBy(trendingDefaultSort(nowContext({ lat: loc.lat, lng: loc.lng, city: loc.city }).hour));
  }, [loc]);

  useEffect(() => {
    if (!loc) return;
    if (!supabase || !isFinite(loc.lat)) { setRows([]); return; }
    let dead = false;
    settleLoad(() => (async () => {
      let picks = [];
      let intelByPlaceId = {};
      try {
        const intelUrl = "/api/intelligence/florida?lat=" + encodeURIComponent(loc.lat) + "&lng=" + encodeURIComponent(loc.lng);
        const [rpcRes, intelRes] = await Promise.all([
          supabase.rpc("wf_buzz_picks", { p_lat: loc.lat, p_lng: loc.lng, p_radius_mi: 25, p_max: 12 }),
          fetch(intelUrl).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        ]);
        const data = rpcRes && rpcRes.data;
        picks = (Array.isArray(data) ? data : []).filter((r) => (r.sources_count || 0) >= 1);
        if (intelRes && Array.isArray(intelRes.trendingPicks)) {
          for (const item of intelRes.trendingPicks) {
            if (item && item.placeId && item.why) intelByPlaceId[item.placeId] = item.why;
          }
        }
      } catch (e) {}
      // Stored inventory hours only. A failed read leaves hours unknown, and
      // unknown stays on the page. No Google call, no service role key.
      let hours = [];
      try {
        const ids = picks.map((p) => p && p.place_id).filter((id) => typeof id === "string" && id);
        if (ids.length) {
          const hr = await fetch("/api/trending-now/hours", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ placeIds: ids.slice(0, 12) }) });
          const body = hr.ok ? await hr.json() : null;
          if (body && Array.isArray(body.hours)) hours = body.hours;
        }
      } catch (e) {}
      // HOUR-AWARE: drop what servableNow can prove is closed, then re-rank by
      // time-of-day fit so tonight's list leans to things you can actually do
      // now, then take the top few and write editorial only for those.
      // v6.72: the hour comes from nowContext (venue-local ET, one source),
      // not from the visitor's device clock. rankByHour keeps its own
      // category fit table — that is a per-category curve, not a bucket.
      const now = new Date();
      const hour = nowContext({ lat: loc.lat, lng: loc.lng, city: loc.city, now }).hour;
      const hadSignal = picks.length > 0;
      picks = filterBuzzOpenNow(attachBuzzHours(picks, hours), { lat: loc.lat, lng: loc.lng, now: now.getTime() });
      const ranked = rankByHour(picks, hour).slice(0, 8);
      // Editorial in the Wayfind voice — one cached call per pick. Fail-soft:
      // a pick with no honest line falls back to the cached sourced note for that place, or none.
      const withWhy = await Promise.all(ranked.map(async (p) => {
        let line = null;
        try {
          const r = await fetch("/api/buzz/why", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ place_id: p.place_id, name: p.name, category: p.category, metro: p.metro, rating: p.rating, reviews: p.reviews, popularity: p.popularity, sources_count: p.sources_count, by_source: p.by_source, freshest: p.freshest }) });
          const j = r.ok ? await r.json() : null; line = j && j.line ? j.line : null;
        } catch (e) {}
        if (!line && p.place_id && intelByPlaceId[p.place_id]) line = intelByPlaceId[p.place_id];
        return { ...p, why: line, timeFit: timeFit(p.category, hour) };
      }));
      // 2026-08-07: the UNIFIED trend signal (lib/trendSignal.js) decorates
      // these rows, and byVisibleScore stamps governed_score (base +0.2 video
      // −0.2 far +0.6 trending) onto the same objects — so the "Top rated"
      // sort below, the card badge, and the 🔥 disclosure all read ONE number.
      // rankByHour's hour-fit order is preserved (decoration mutates in place).
      try { await attachTrendSignals(withWhy, {}); byVisibleScore(withWhy); } catch (e) {}
      if (!dead) { setNoneOpen(hadSignal && ranked.length === 0); setRows(withWhy); }
    })(), { timeoutMs: TRENDING_NOW_LOAD_TIMEOUT_MS }).then((settled) => {
      if (!settled.ok) {
        if (!dead) setRows((prev) => (prev == null ? [] : prev));
      }
    });
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc && loc.lat, loc && loc.lng]);

  const areaCity = loc && loc.city ? loc.city : "Tampa Bay";

  const share = () => {
    // Canonical origin — see lib/site.canonicalShareUrl.
    const url = canonicalShareUrl(window.location.href);
    openShareFlow({ title: "Popular places near " + areaCity, url }, () => { setCopied(true); setTimeout(() => setCopied(false), 1800); });
  };

  const sharePlace = (place) => {
    const url = canonicalShareUrl("/p/" + encodeURIComponent(place.id));
    try { track("place_card_share", { place_id: place.id, surface: "trending_now" }); } catch (e) {}
    try { recordLikeEvent("share", place, { supabase, user }); } catch (e) {}
    try { recordTasteSignal("share", place, { supabase, user }); } catch (e) {}
    // Report whether visible text-first choices opened. The intent sheet must
    // not start another composer underneath them. Copy feedback stays explicit.
    const doShare = (u, title, quiet) => shareOut({ title, text: title, url: u }, () => {
      if (!quiet) { setCopied(true); setTimeout(() => setCopied(false), 1800); }
    }) !== "failed";
    askShareIntent({
      name: place.name, city: areaCity, id: place.id, kind: placeKinds(place),
      onPlain: () => doShare(url, place.name),
      onInvite: (u, t) => { try { track("place_card_share", { place_id: place.id, kind: "invite" }); } catch (e) {} return doShare(u, t, true); },
    });
  };

  // "Top rated" sorts on the GOVERNED score — the same number the badge
  // shows (incl. the disclosed trending bump) — falling back to the base for
  // any row byVisibleScore could not score. Shown == sorted, on this page too.
  const govKey = (r) => (Number.isFinite(r.governed_score) ? r.governed_score : wayfindScore(r.rating, r.reviews) ?? -Infinity);
  const visibleRows = orderTrendingRows(
    (curatedRows || []).filter((r) => r.distance_mi == null || r.distance_mi <= radius),
    sortBy,
    govKey,
  );

  return (
    <RankedExperiencePage
      topLeft={<BackControl fallback="/" variant="editorial" />}
      titleTop="Popular places near"
      titleBottom={areaCity}
      subtitle={(loc && loc.source === "default" ? "Showing Tampa Bay until we know where you are. " : "") + "The places near " + areaCity + " that people look up the most, ordered for the time of day so what's worth doing this hour comes first."}
      actionSlot={(
        <button onClick={share} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 46, padding: "10px 20px", borderRadius: 14, border: "1px solid rgba(17,24,36,.12)", background: "#FF6B6B", color: "#111824", fontSize: 12.5, fontWeight: 850, cursor: "pointer", whiteSpace: "nowrap" }}>
          {copied ? "Link copied" : "Share this list"} <span aria-hidden="true">↗</span>
        </button>
      )}
      footNote="Popular means many people look a place up (search interest and cross-platform attention), never door counts or paid placement. It does not mean the place is trending this week. The Wayfind Score stays the same for everyone."
    >
      {rows === null ? (
        <div style={{ marginTop: 18 }}>{[0, 1, 2, 3].map((i) => <div key={i} className="wf-sk" style={{ height: 88, borderRadius: 14, marginBottom: 12, background: "#0B0E15" }} />)}</div>
      ) : rows.length ? (
        <>
          <CollectionFilter sortBy={sortBy} onSort={(key) => { sortTouched.current = true; setSortBy(key); }} radius={radius} onRadius={setRadius} city={areaCity} showPrice={false} includeHour />
          {visibleRows.length ? <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {visibleRows.map((r, i) => (
              // v7.06 — THE EDITORIAL LAW, applied here by deletion. The
              // `editorial` slot below used to read:
              //   r.why || (r.sources_count > 1
              //     ? "Drawing attention across N signals this week."
              //     : "More people are looking this up than usual.")
              // Both fallbacks are precisely what the law forbids. "More people
              // are looking this up than usual" is true of fifty other places,
              // says nothing about what you get out of going, and is sourced to
              // nothing — and it rendered on EVERY trending card with no `why`,
              // which is most of them. A verified line, compressed through the
              // one shared compressor, or nothing at all.
              <IconicPlaceCard key={r.place_id}
                place={{ ...r, id: r.place_id, photoRef: r.photo_ref, distMi: r.distance_mi, type: r.category, primaryType: r.category, types: r.category ? [r.category] : [] }}
                rank={i + 1}
                href={"/p/" + encodeURIComponent(r.place_id)}
                editorial={toHookLine(r.why, r.name) || null}
                rankingNote={r.timeFit || null}
                saved={!!saved[r.place_id]} liked={!!liked[r.place_id]} disliked={!!disliked[r.place_id]}
                onSave={toggleSave}
                onLike={toggleLike} onDislike={toggleDislike}
                onShare={sharePlace} />
            ))}
          </ol> : <p style={{ margin: "18px 0", fontSize: 13, color: "#8b93a1" }}>No popular picks fall within {radius} miles. Widen the filter to see more.</p>}
        </>
      ) : (
        <p style={{ marginTop: 18, fontSize: 13, color: "#8b93a1" }}>{noneOpen ? "None of the popular places near you are open right now. Check back when they open." : "We don't have enough on the places near you yet. Check back soon."}</p>
      )}
    </RankedExperiencePage>
  );
}
