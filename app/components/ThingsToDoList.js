"use client";
// ThingsToDoList — the restructured "Things to do" browse page (owner spec
// via Cowork, 2026-07-21): the three stacked Viator sections and their four
// competing filters are replaced by ONE ranked list from wf_things_to_do —
// tours, attractions and beaches interleaved, monetized tours earn their
// rank instead of owning shelves. The CategoryMenu sub-tabs above are the
// ONE filter row: this list IS the "All" view; picking a sub-tab returns
// the classic filtered place feed (those facets are real Places queries).
// Unified card: photo-top + dark panel. Places: proxied photo, green Score,
// distance, category label, "✦ Wayfind Pick" on rank 1, tap opens OUR
// detail sheet (owner call — never a Google tab). Tours: direct image, Score,
// from-$, duration, "Selling fast" ONLY on the engine's flag, tap books.
// scripts/test-todays-best.mjs locks the contract.
import { useEffect, useMemo, useState } from "react";
import { C, FOCUS, WayfindScoreBadge } from "./kit";
import IconicPlaceCard from "./IconicPlaceCard";
import { topPickAward } from "../../lib/topPickAward";
import { fallCardClass } from "../../lib/fallSkin.js";
import { spookyOverFall } from "../../lib/spookySkin.js";
import { siteTodayStr } from "../../lib/siteTime.js";
import { useSiteToday } from "../../lib/siteDayClock.js";
import { toDisplayScore } from "../../lib/score";
// v7.06 — the ONE editorial-line compressor, shared by every place surface.
import { toHookLine } from "../../lib/editorialHook";
import { wayfindScore } from "../../lib/google";
import { fetchThingsToDo, tbPhotoUrl } from "../../lib/todaysBest.js";
import PlaceCardPhotoFallback from "./PlaceCardPhotoFallback.js";
import SafeImg from "./SafeImg.js";
import { upgradePartnerImageUrl } from "../../lib/partnerImageUrl.js";
// v6.80: 823ebf7 added the viatorDirectUrl() call below (closing the `|| raw`
// unattributed fallback) but not this import. A bare reference is valid
// JavaScript until it RUNS — this would have been a ReferenceError on every
// Things-to-do render, the same failure #486 shipped to production as a 404.
// Caught by check-lib-call-imports, which is exactly why that guard exists.
// v6.72: one source for the hour, the bucket and the outdoor gate.
import { nowContext } from "../../lib/nowContext.js";
import { rankForNow } from "../../lib/ranking.js";
import { useCuratorPicks, applyCuratorPicks } from "../../lib/curatorPicks.js";
import { supabase } from "../../lib/supabase.js";
import { waterForBeaches, sampledShort } from "../../lib/waterStations.js";
import { WATER_PLAIN, waterQualityKey } from "../../lib/beachChip.js";
import ViatorCommerceLink from "./ViatorCommerceLink";
import RailCard from "./RailCard";
import { experienceVideoFor } from "../../lib/experienceVideos.js";
// WO-B (2026-09-03, owner, verbatim): "Every rail card, regardless of what it
// is, should have the like, dislike, share and save button." This tour Card
// had only Book and a conditionally-rendered Share — Save/Like/Dislike never
// existed. A Viator tour row is not a Google place (no `place_id` this list
// can save against), so it is wired the same way every other tour/experience
// rail already wires a non-place row on main (BestNearby, SummerPicksRails,
// HomeAffiliateActivityRail, ViatorRail's own RailCard `actionItem`): the
// shared non-place content store, never the place-ranking store.
import { useContentCardActions } from "../../lib/contentCardActions";
import { styleHtml } from "../../lib/styleHtml.js";

// Same thumb glyph RailCard.js / IconicPlaceCard.js / SponsoredPlaceCard.js
// already draw — a thumb is one drawing readers recognize, not a fourth shape
// that almost matches.
const ThumbGlyph = ({ down = false }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {down
      ? <><path d="M8 4v10H4V4h4Z" /><path d="M8 6h8.5a2 2 0 0 1 1.9 1.4l1.3 4a2 2 0 0 1-1.9 2.6H14l.6 3.1a2.4 2.4 0 0 1-2.4 2.9L8 14V6Z" /></>
      : <><path d="M8 10v10H4V10h4Z" /><path d="M8 18h8.5a2 2 0 0 0 1.9-1.4l1.3-4a2 2 0 0 0-1.9-2.6H14l.6-3.1A2.4 2.4 0 0 0 12.2 4L8 10v8Z" /></>}
  </svg>
);

// Same drawing as IconicPlaceCard's HeartIcon (see that file's header for
// why: the literal "♡"/"♥" character it replaced sits outside every common
// UI sans font, so it is a font-fallback-width flake, not a fixed glyph).
const HeartGlyph = ({ filled = false }) => (
  <svg className="wf-save-heart" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M12 20.2c-.3 0-.6-.1-.8-.3-1.6-1.3-7.7-6.5-7.7-11 0-3 2.3-5.2 5.1-5.2 1.5 0 2.9.7 3.4 1.8.5-1.1 1.9-1.8 3.4-1.8 2.8 0 5.1 2.2 5.1 5.2 0 4.5-6.1 9.7-7.7 11-.2.2-.5.3-.8.3Z" />
  </svg>
);

// v6.47 (owner: "the little experience chip are also not workign i used to be
// able to click on them and open a page"). The chips rendered as inert <span>s
// with a "›" glyph — they LOOKED like links and did nothing. They are now real
// links into the same collections the PlaceCard chips open, via ?exp=, which
// app/home.js:2876 already resolves for every key below. Two hard constraints:
//   • a TOUR card IS an <a> (booking link), so a link-chip inside it would be a
//     nested anchor — invalid HTML. Tour chips stay plain <span>s.
//   • a PLACE card is a <div role="button">, so an <a> inside it is legal, but
//     it must stopPropagation or the card's own onClick fires the detail sheet
//     underneath the navigation.

// v7.15 (owner, 2026-08-11): the chip-bubble machinery (Chip, CAT_EXP,
// chip styles) is deleted — no card renders decorative tag bubbles anymore.
const fmtDur = (m) => (m == null ? null : m >= 60 ? (m % 60 ? Math.floor(m / 60) + "h " + (m % 60) + "m" : m / 60 + "h") : m + "m");

// ONE row -> place mapping. Every consumer that hands a row to app/home.js (the
// detail sheet, Save, Like, Dislike) goes through here, because those consumers
// store what they are given: toggleLike keeps `{ place: p }` in wf_liked_items
// and that object is what the Saved screen's Liked folder later renders. When
// this mapping was inline per call site, Save stored a row with no photo and no
// category and the folder rendered a placeholder.
// v6.57: `category` is load-bearing — isBeach(detail) identifies a beach row
// from it alone, since wf_things_to_do rows carry no coordinates or types.
export function ttdPlace(r) {
  return {
    id: r.id,
    name: r.title,
    rating: r.rating,
    reviews: r.reviews,
    photo: tbPhotoUrl(r.photo_ref, 640),
    category: r.category,
    distMi: r.distance_mi,
    governed_score: r.governed_score,
    trending: r.trending,
    trend_reason: r.trend_reason,
    types: r.category === "beach" ? ["beach", "natural_feature"] : (Array.isArray(r.types) ? r.types : []),
  };
}

// Named export (WO-B, 2026-09-03) — scripts/check-card-action-parity.mjs
// renders this in isolation to assert its four controls; it is otherwise
// used only through ThingsToDoList's own default-export map below.
export function Card({ r, first, rank, city, blurb, beachSignal, onOpenPlace, onLog, onSave, onShare, liked, disliked, onLike, onDislike }) {
  const isTour = r.kind === "experience";
  const place = ttdPlace(r);
  // Hooks run on EVERY render, unconditionally (rules of hooks) — the
  // `if (!isTour)` early return below (delegating to IconicPlaceCard, which
  // owns its own place-store wiring) must come after this, not before.
  const content = useContentCardActions(isTour ? {
    id: r.id, type: "experience", title: r.title, image: r.image_url || null, url: r.booking_url || r.url || "",
  } : null);
  // GUARD-HONESTY 2026-09-07 — same class as RailCard.js / IconicPlaceCard.js:
  // this tour row's <img src={r.image_url}> had no onError at all, so a
  // Viator image that fails to load left `.wf-place-card-media` fully sized
  // (CSS height:100%!important;min-height:176px!important) and empty — a
  // blank panel, never the monogram this same branch already draws when
  // r.image_url is absent. Declared unconditionally (rules of hooks): the
  // `if (!isTour)` branch below returns before this would otherwise run.
  const [imgFailed, setImgFailed] = useState("");
  const open = () => {
    if (isTour) return;
    try { onLog && onLog("ttd_detail", { id: r.id, name: r.title }); } catch (e) {}
    onOpenPlace && onOpenPlace(place);
  };
  const ds = Number.isFinite(r.governed_score)
    ? toDisplayScore(r.governed_score)
    : Number(r.rating) > 0 ? toDisplayScore(wayfindScore(Number(r.rating), Number(r.reviews) || 0)) : null;
  const waterBadge = r.category === "beach" && beachSignal && beachSignal.water ? (() => {
    const w = beachSignal.water;
    const key = waterQualityKey(w);
    if (!key) return null;
    const when = sampledShort(w.sampled_at);
    return <span title={when ? `FL Healthy Beaches sample, ${when}` : undefined}>🌊 {WATER_PLAIN[key]}{when ? ` · ${when}` : ""}</span>;
  })() : null;
  const trendBadge = r.trending && r.trend_reason ? <span title={"Trending — " + r.trend_reason}>🔥 {r.trend_reason}</span> : null;
  // Place rows ARE the house card. Tour rows cannot mount IconicPlaceCard —
  // a Viator product id is not a Google place id — so they wear the same
  // .wf-place-card chrome, no yellow rank-next-to-title, no BEST … PICK.
  if (!isTour) {
    return (
      <IconicPlaceCard
        place={place}
        rank={rank}
        editorial={r.editorial_hook}
        aiSummary={blurb && typeof blurb === "object" ? blurb : null}
        rankingNote={r.drive_deduction ? "ranked lower for the drive (−" + r.drive_deduction.toFixed(1) + ")" : null}
        badge={<>{trendBadge}{waterBadge}</>}
        saved={false}
        liked={!!liked}
        disliked={!!disliked}
        onOpen={open}
        onSave={onSave ? (e, p) => onSave(p) : undefined}
        onLike={onLike}
        onDislike={onDislike}
        onShare={onShare ? () => onShare(r) : undefined}
        surface="ttd"
      />
    );
  }
  const award = topPickAward({ category: "Activities", rank });
  const facts = [
    r.reviews > 0 ? Number(r.reviews).toLocaleString() + " reviews" : null,
    r.price_from != null ? "from $" + r.price_from : null,
    fmtDur(r.duration_min),
  ].filter(Boolean);
  const take = toHookLine(r.editorial_hook, r.title);
  // An attached tour uses the shared card so its video button and modal are
  // siblings of the booking link, never interactive content inside an anchor.
  if (experienceVideoFor({ provider: "viator", id: r.id })) {
    return <RailCard title={r.title} photo={r.image_url} rank={rank} score={ds}
      eyebrow="Activities" facts={facts} take={take} award={award}
      badge={r.selling_out ? <span>Selling fast</span> : null}
      actionItem={{ id: r.id, type: "experience", provider: "viator", title: r.title, image: r.image_url, url: r.booking_url || r.url || "" }}
      onShare={onShare ? () => onShare(r) : undefined}
      onOpen={(event) => event.currentTarget.querySelector("a[data-offer]")?.click()}
      ctaNode={<ViatorCommerceLink t={{ ...r, code: r.id }} city={city} surface="ttd_ranked_card" contentId={city} rank={rank}
        className="wf-place-card-book wf-rail-card-cta" onClick={(event, clickId) => { event.stopPropagation(); try { onLog?.("ttd_book", { id: r.id, name: r.title }, { click_id: clickId }); } catch {} }}>Book ↗</ViatorCommerceLink>} />;
  }
  const body = (
    <article className={"wf-place-card wf-ttd-focus" + fallCardClass(r.place_id || r.id, siteTodayStr()) + spookyOverFall(r, siteTodayStr())} style={{ marginBottom: 12 }}>
      {/* v8.62: score in the top right corner of the CARD, never on the photo
          (owner, 2026-08-26). Direct child of .wf-place-card — css.js rule. */}
      {ds != null ? <div className="wf-place-card-score"><WayfindScoreBadge score={ds} /></div> : null}
      <div className="wf-place-card-layout">
        <div className="wf-place-card-media">
          {r.image_url && imgFailed !== r.image_url
            ? <SafeImg src={upgradePartnerImageUrl(r.image_url)} alt="" loading="lazy" onError={() => setImgFailed(r.image_url)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            : <PlaceCardPhotoFallback name={r.title} />}
          {rank ? <span className="wf-place-card-rank" aria-label={"Rank " + rank}>{rank}</span> : null}
        </div>
        <div className="wf-place-card-content" style={{ position: "relative" }}>
          <div className="wf-place-card-title-row">
            <div className="wf-place-card-heading">
              <span className="wf-place-card-category">Activities</span>
              <div className="wf-place-card-name" style={{ color: "#F8F5EE" }}>{r.title}</div>
            </div>
          </div>
          {facts.length ? (
            <div className="wf-place-card-meta">{facts.map((f) => <span key={f}>{f}</span>)}</div>
          ) : null}
          {award ? (
            <div className={`wf-place-card-award is-rank-${award.rank}`}>
              <span className="wf-place-card-award-icon" aria-hidden="true">{award.icon}</span>
              <span>{award.label}</span>
            </div>
          ) : null}
          {r.selling_out ? <div className="wf-place-card-highlights"><span>Selling fast</span></div> : null}
          {take ? <div className="wf-place-card-take">{take}</div> : null}
          <div className="wf-place-card-actions wf-sheet-card-actions">
            <span className="wf-place-card-book" style={{ color: "#FF9B50" }}>Book ↗</span>
            {/* WO-B (2026-09-03) — a tour product has no place row, so these
                write into the shared non-place content store (never the
                place-ranking store), the same one every other tour/experience
                rail on main already uses (BestNearby, SummerPicksRails,
                HomeAffiliateActivityRail, ViatorRail). `<span role="button">`,
                not `<button>`: the whole card is a `<ViatorCommerceLink>`
                anchor, and a `<button>` nested inside an `<a>` is invalid
                HTML — the working Share control just below already used this
                pattern for exactly that reason. */}
            <span
              role="button" tabIndex={0}
              className={"wf-place-card-save" + (content.saved ? " is-active" : "")}
              aria-pressed={content.saved}
              aria-label={content.saved ? "Remove from saved: " + r.title : "Save " + r.title}
              style={{ color: content.saved ? "#FF9B50" : "#DFE5EE" }}
              onClick={(e) => { e.stopPropagation(); e.preventDefault(); content.toggleSave(); }}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.stopPropagation(); e.preventDefault(); content.toggleSave(); } }}
            ><HeartGlyph filled={content.saved} />{content.saved ? "Saved" : "Save"}</span>
            <span
              role="button" tabIndex={0}
              className={"wf-place-card-like" + (content.liked ? " is-active" : "")}
              aria-pressed={content.liked}
              aria-label={content.liked ? "Remove like: " + r.title : "Like " + r.title}
              style={{ color: content.liked ? "#34D399" : "#DFE5EE" }}
              onClick={(e) => { e.stopPropagation(); e.preventDefault(); content.toggleLike(); }}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.stopPropagation(); e.preventDefault(); content.toggleLike(); } }}
            ><ThumbGlyph /></span>
            <span
              role="button" tabIndex={0}
              className={"wf-place-card-dislike" + (content.disliked ? " is-active" : "")}
              aria-pressed={content.disliked}
              aria-label={content.disliked ? "Remove dislike: " + r.title : "Not for me: " + r.title}
              style={{ color: content.disliked ? "#F87171" : "#DFE5EE" }}
              onClick={(e) => { e.stopPropagation(); e.preventDefault(); content.toggleDislike(); }}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.stopPropagation(); e.preventDefault(); content.toggleDislike(); } }}
            ><ThumbGlyph down /></span>
            <span role="button" tabIndex={0} className="wf-place-card-share" style={{ color: "#DFE5EE" }} onClick={(e) => { e.stopPropagation(); e.preventDefault(); if (onShare) onShare(r); else content.share(); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.stopPropagation(); e.preventDefault(); if (onShare) onShare(r); else content.share(); } }}>↗ Share</span>
          </div>
        </div>
      </div>
    </article>
  );
  // ViatorCommerceLink is the outer anchor. Set its inherited colour in
  // writing so a browser's default blue can never paint card copy when a CSS
  // chunk is late, missing, or reordered.
  const style = { display: "block", textAlign: "left", textDecoration: "none", color: "#F8F5EE", padding: 0, border: 0, background: "transparent" };
  return (
    <ViatorCommerceLink t={r} city={city} surface="ttd_ranked_card" contentId={city} rank={rank} className="wf-place-card-slot wf-ttd-focus" style={style} onClick={(e, clickId) => { try { onLog && onLog("ttd_book", { id: r.id, name: r.title }, { click_id: clickId }); } catch (er) {} }}>
      {body}
    </ViatorCommerceLink>
  );
}

export default function ThingsToDoList({ center, city, weather, onOpenPlace, onLog, blurbs, loadBlurbs, onSave, onShare, liked, disliked, onLike, onDislike }) {
  useSiteToday(); // re-render at midnight Eastern so the card skins below flip without a reload
  const [fetchedRows, setFetchedRows] = useState(null); // null = loading
  const curatorPicks = useCuratorPicks();
  const nowCtx = useMemo(() => (center ? nowContext({ lat: center.lat, lng: center.lng, weather }) : null), [fetchedRows]); // eslint-disable-line react-hooks/exhaustive-deps
  // Owner picks applied BEFORE rank/slice (lib/curatorPicks.js); the printed governed_score is the sort key.
  const list = useMemo(() => {
    if (fetchedRows === null || !nowCtx) return fetchedRows;
    const mirrored = fetchedRows.map((r) => (Number.isFinite(r.governed_score) && !Number.isFinite(r.wfScore) ? { ...r, wfScore: r.governed_score } : r));
    return rankForNow(applyCuratorPicks(mirrored, curatorPicks), nowCtx, (p) => (p && p.score != null ? p.score : 50)).slice(0, 20);
  }, [fetchedRows, curatorPicks, nowCtx]);
  // v6.71 (Wave 2): batched water-quality + popularity for whichever beach
  // rows land in this ranked list — same wf_beach_water / wf_place_popularity_scored
  // reads as home.js's `beachSignals` effect, one query pair per list load
  // rather than per card.
  const [beachSignals, setBeachSignals] = useState({});
  useEffect(() => {
    if (!Array.isArray(list) || !list.length || !supabase) return;
    const ids = list.filter((r) => r.kind !== "experience" && r.category === "beach").map((r) => r.id);
    if (!ids.length) return;
    let dead = false;
    (async () => {
      try {
        // v8.19 — GEO-based water resolution (owner, fifth report; see
        // lib/waterStations.js). wf_things_to_do rows carry no coordinates,
        // so the beach ids' coords come from wf_inventory in the same batch;
        // each row then takes its exact station row or the nearest sampled
        // station within 1.5mi via wf_beach_water_geo.
        const [{ data: coords }, { data: pop }] = await Promise.all([
          supabase.from("wf_inventory").select("place_id,lat,lng").in("place_id", ids),
          supabase.from("wf_place_popularity_scored").select("place_id,tier2_popularity").in("place_id", ids),
        ]);
        if (dead) return;
        const rows = (coords || []).map((c) => ({ id: c.place_id, lat: c.lat, lng: c.lng }));
        const lats = rows.map((r) => Number(r.lat)).filter(Number.isFinite);
        const lngs = rows.map((r) => Number(r.lng)).filter(Number.isFinite);
        const pad = 0.05;
        const { data: water } = lats.length
          ? await supabase.from("wf_beach_water_geo").select("beach_place_id,result,advisory,sampled_at,lat,lng")
              .gte("lat", Math.min(...lats) - pad).lte("lat", Math.max(...lats) + pad)
              .gte("lng", Math.min(...lngs) - pad).lte("lng", Math.max(...lngs) + pad)
          : await supabase.from("wf_beach_water").select("beach_place_id,result,advisory,sampled_at").in("beach_place_id", ids);
        if (dead) return;
        const next = {};
        const matched = waterForBeaches(rows.length ? rows : ids.map((id) => ({ id })), water || []);
        Object.keys(matched).forEach((id) => { next[id] = { ...(next[id] || {}), water: matched[id] }; });
        (pop || []).forEach((r) => { next[r.place_id] = { ...(next[r.place_id] || {}), popularityPct: r.tier2_popularity }; });
        setBeachSignals(next);
      } catch (e) {}
    })();
    return () => { dead = true; };
  }, [list]);
  useEffect(() => {
    if (!center) return;
    let dead = false;
    setFetchedRows(null);
    (async () => {
      const now = nowContext({ lat: center.lat, lng: center.lng, weather });
      const fetched = await fetchThingsToDo({
        lat: center.lat, lng: center.lng,
        localHour: now.hour,
        tempF: weather && weather.temp != null ? weather.temp : null,
        condition: weather && weather.label ? weather.label : null,
        limit: 20,
      });
      // Gate + per-bucket reweight on top of the RPC's ordering. The RPC knows
      // the hour as a number; it does not know that a morning list should lean
      // quiet and close and an evening list should lean open-late, and it
      // cannot suppress an outdoor category outright.
      // (rank + slice now run in the `list` memo above, after the picks apply.)
      const rows = rankForNow(fetched, now, (p) => (p && p.score != null ? p.score : 50)).slice(0, 20);
      if (!dead) setFetchedRows(Array.isArray(fetched) ? fetched : []);
      // Standard-card blurbs for PLACE rows (the same shared AI pool the
      // other feeds use — cached 30d sitewide; tours have no blurb source).
      try { if (!dead && loadBlurbs) loadBlurbs((rows || []).filter((x) => x.kind !== "experience").slice(0, 8).map((x) => ({ id: x.id, name: x.title, rating: x.rating, reviews: x.reviews }))); } catch (e) {}
    })();
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center && center.lat, center && center.lng]);

  const shown = list || [];
  const hasTours = shown.some((r) => r.kind === "experience");

  return (
    <div style={{ marginBottom: 16 }}>
      <style dangerouslySetInnerHTML={styleHtml(`.wf-ttd-focus:focus-visible{outline:${FOCUS.outline};outline-offset:${FOCUS.outlineOffset}}`)} />
      <div style={{ fontSize: 12.5, color: C.muted, margin: "0 0 10px" }}>The best of right now — tours, beaches and attractions, ranked together for this hour and weather.</div>
      {list === null ? (
        <>
          <div className="wf-sk" style={{ height: 112, borderRadius: 14, marginBottom: 12 }} />
          <div className="wf-sk" style={{ height: 112, borderRadius: 14, marginBottom: 12 }} />
          <div className="wf-sk" style={{ height: 112, borderRadius: 14, marginBottom: 12 }} />
        </>
      ) : shown.length ? (
        <>
          {shown.map((r, i) => <Card key={r.id} r={r} first={i === 0} rank={i + 1} city={city} blurb={blurbs && r.kind !== "experience" ? blurbs[r.id] : null} beachSignal={beachSignals[r.id]} onOpenPlace={onOpenPlace} onLog={onLog} onSave={onSave} onShare={onShare} liked={!!(liked && liked[r.id])} disliked={!!(disliked && disliked[r.id])} onLike={onLike} onDislike={onDislike} />)}
          {hasTours ? <div style={{ fontSize: 13, color: "#E6EDF3", lineHeight: 1.45 }}>Some links on this page are affiliate links. We may earn a commission if you book through them. It never changes our rankings.</div> : null}
        </>
      ) : (
        <div style={{ padding: "14px 2px", fontSize: 13, color: C.muted }}>Nothing strong in this view right now.</div>
      )}
    </div>
  );
}
