"use client";
// The insider-tips homepage mockup (see ./page.js). One "Where are you headed?"
// box, real tip cards with photos and a save heart, and one gentle sign-up
// nudge after the first save. Saves stay in this browser under a preview-only
// key so the mockup never touches anyone's real favorites.
import { useCallback, useEffect, useRef, useState } from "react";
import { styleHtml } from "../../../lib/styleHtml.js";
import { safeLocalStorage } from "../../../lib/safeStorage.js";
import { emitCommerce, mintClickId } from "../../../lib/commerce.js";
import { planRowOrganizerClick } from "../../../lib/partnerClick.js";
import { INSIDER_PREVIEW_TICKET_SURFACE, insiderTicketRow, weekendTrackedHref } from "../../../lib/christmasWeekendTile.js";
import { TicketCard, XM_CARD_CSS, XM_CARD_BG_SRCSET } from "../../components/ChristmasTicketCard.js";
import { HOME_APP_COOKIE, HOME_APP_COOKIE_MAX_AGE } from "../../../lib/homeRouting.js";
import { startAreaHandoff } from "../../../lib/startAreaHandoff.js";
import { optimizeStartPhotoSrc, responsiveStartPhotoSrcSet } from "../../../lib/startImageUrl.js";
import "./insiderTips.css";

const SAVE_KEY = "wf_preview_insider_saves";
const NUDGE_KEY = "wf_preview_insider_nudge_dismissed";

const safe = (fn, fallback) => { try { return fn(); } catch { return fallback; } };
const store = () => safeLocalStorage();
const readSaves = () => safe(() => new Set(JSON.parse((store() && store().getItem(SAVE_KEY)) || "[]")), new Set());

// "gemini-3-pro-preview" -> "Gemini 3 Pro": the reader sees which AI wrote the line.
function modelName(id) {
  const m = /^gemini-([\d.]+)-([a-z]+)/i.exec(String(id || ""));
  return m ? `Gemini ${m[1]} ${m[2].charAt(0).toUpperCase()}${m[2].slice(1)}` : "AI";
}

// Plain labels for the inventory's category slugs.
const KIND = { attractions: "Things to do", activities: "Things to do", beach: "Beach", beaches: "Beach", food: "Eat", restaurants: "Eat", nightlife: "Night out", shopping: "Shop", hotels: "Stay", parks: "Outdoors", outdoors: "Outdoors", museums: "Museum", culture: "Culture" };
const kindLabel = (c) => KIND[String(c || "").toLowerCase()] || (c ? String(c).replace(/[-_]/g, " ").replace(/^\w/, (m) => m.toUpperCase()) : "");

function openSignIn() {
  const door = safe(() => document.querySelector(".wf-signin-button"), null);
  if (door) { safe(() => door.click()); return; }
  window.location.href = "/?go=saved";
}

// Single shared SVG sprite removes ~11KB of duplicated icon paths from /start HTML.
function IconSprite() {
  return (
    <svg className="it-defs" aria-hidden="true" width="0" height="0">
      <defs>
        <symbol id="it-i-pin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></symbol>
        <symbol id="it-i-place" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a7 7 0 0 0-7 7c0 5.3 7 13 7 13s7-7.7 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z" /></symbol>
        <symbol id="it-i-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></symbol>
        <symbol id="it-i-spark" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9L12 2zm7 12 .9 2.6 2.6.9-2.6.9L19 21l-.9-2.6-2.6-.9 2.6-.9L19 14z" /></symbol>
        <symbol id="it-i-bulb" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.1V17h6v-.2c0-.8.4-1.6 1-2.1A7 7 0 0 0 12 2z" /></symbol>
        <symbol id="it-i-star" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" /></symbol>
        <symbol id="it-i-award" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 14.4l-4.8 2.5.9-5.4-3.9-3.8 5.4-.8z" opacity=".9" /><path d="M8 17.5L6.5 22l3-1.2L12 23l-1-4.6zM16 17.5l1.5 4.5-3-1.2L12 23l1-4.6z" /></symbol>
        <symbol id="it-i-ticket" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z" /><path d="M13 6v12" strokeDasharray="2 2.5" /></symbol>
        <symbol id="it-i-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></symbol>
        <symbol id="it-i-heart" viewBox="0 0 24 24"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 7.9 3.6 4.5 7 4.5c2 0 3.6 1.1 5 2.9 1.4-1.8 3-2.9 5-2.9 3.4 0 5.6 3.4 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" strokeWidth="1.8" strokeLinejoin="round" /></symbol>
      </defs>
    </svg>
  );
}

const useIcon = (id, className) => <svg className={className} viewBox="0 0 24 24" aria-hidden="true"><use href={"#" + id} /></svg>;
const Icon = {
  pin: useIcon("it-i-pin", "it-pin"),
  place: useIcon("it-i-place"),
  check: useIcon("it-i-check"),
  spark: useIcon("it-i-spark"),
  bulb: useIcon("it-i-bulb"),
  star: useIcon("it-i-star"),
  award: useIcon("it-i-award"),
  ticket: useIcon("it-i-ticket"),
  arrow: useIcon("it-i-arrow"),
};

function Heart({ on }) {
  return (
    <svg viewBox="0 0 24 24" fill={on ? "#FF4F8B" : "none"} stroke={on ? "#FF4F8B" : "#fff"} aria-hidden="true">
      <use href="#it-i-heart" />
    </svg>
  );
}

function TipCard({ c, saved, onSave, onBroken }) {
  const optPhoto = optimizeStartPhotoSrc(c.photo, { width: 1200, quality: 75 });
  const photoSrcSet = responsiveStartPhotoSrcSet(c.photo, [828, 1080, 1200], { quality: 75 });
  const [useRaw, setUseRaw] = useState(false);
  const photoSrc = useRaw ? c.photo : optPhoto;
  const onPhotoError = () => {
    if (!useRaw && (optPhoto !== c.photo || photoSrcSet)) { setUseRaw(true); return; }
    onBroken(c.id);
  };
  return (
    <article className="it-card" data-insider-card={c.id}>
      <button type="button" className="it-heart" aria-pressed={saved ? "true" : "false"} aria-label={(saved ? "Remove " : "Save ") + c.name} onClick={() => onSave(c.id)}>
        <Heart on={saved} />
      </button>
      <a href={c.href}>
        <div className="it-media">
          <img
            className="it-photo"
            src={photoSrc}
            srcSet={useRaw ? undefined : photoSrcSet}
            sizes={photoSrcSet && !useRaw ? "(max-width: 640px) calc(100vw - 32px), (max-width: 980px) 46vw, 360px" : undefined}
            alt={c.name}
            loading="lazy"
            fetchpriority="low"
            decoding="async"
            width="1200"
            height="800"
            onError={onPhotoError}
          />
          {c.town ? <span className="it-place">{Icon.place}{c.town}</span> : null}
        </div>
        <div className="it-body">
          <div className="it-titlerow">
            <h2 className="it-name">{c.name}</h2>
            {kindLabel(c.category) ? <span className="it-kind">{kindLabel(c.category)}</span> : null}
          </div>
          <div className="it-tipbox" title={c.ai ? "Wayfind's verified tip: " + c.tip : undefined}>
            <p className="it-tiplabel">{Icon.bulb}Insider tip</p>
            <p className="it-tip">{c.line}</p>
          </div>
          <div className="it-foot">
            {c.credit ? <p className="it-credit">Photo: {c.credit}</p> : <span />}
            <span className="it-more">See it{Icon.arrow}</span>
          </div>
        </div>
      </a>
    </article>
  );
}

// A tap on an organizer's own ticket page leaves our site, so it is recorded
// here, the same way the Christmas weekend row records it. Partner /go links
// are recorded by the server route itself.
function organizerTap(tile, ticketSurface) {
  try {
    const plan = planRowOrganizerClick(
      { id: tile.slug || tile.id, slug: tile.slug || null, cta: { href: tile.cta.href } },
      ticketSurface,
      { locationHost: typeof location !== "undefined" ? location.host : undefined, mint: mintClickId },
    );
    if (plan) emitCommerce("commerce_cta_clicked", plan.ctx);
  } catch { /* ignore */ }
}

const SELL_TILE_WIDTHS = Object.freeze([384, 640, 828, 1080]);
const SELL_TILE_SIZES = "(max-width: 373px) 76vw, 284px";

function SellTile({ t, index = 0, lead = true, saved, onSave, onBroken, ticketSurface }) {
  const partner = t.cta.partner === "Official Tickets" ? "the official site" : t.cta.partner;
  const affiliate = t.cta.kind === "affiliate";
  const ticketHref = affiliate ? weekendTrackedHref(t.cta.href, ticketSurface) || t.cta.href : t.cta.href;
  const optPhoto = optimizeStartPhotoSrc(t.photo, { width: 1200, quality: 75 });
  const [useRaw, setUseRaw] = useState(false);
  const photoSrc = useRaw ? t.photo : optPhoto;
  // Only a row that LEADS the page has first-screen photos (tile 0, plus tile 1
  // peeking in at the edge). When New Year's Eve tickets sit above this row
  // (Dec 20 to 31), every tile
  // here is below the fold: eager tiles were preloaded in full (1200px, about
  // 145 KB) ahead of the real first-screen card and pushed phone LCP to ~3.5s
  // (live lab, Dec 25). Tiles render min(76vw, 284px) wide, so the srcset lets
  // a phone pick about 850 device pixels and a desktop 284 or 568.
  const isLcp = lead && index === 0;
  const photoSrcSet = useRaw ? undefined : responsiveStartPhotoSrcSet(t.photo, SELL_TILE_WIDTHS);
  const onPhotoError = () => {
    if (!useRaw && optPhoto !== t.photo) { setUseRaw(true); return; }
    onBroken(t.id);
  };
  const head = (
    <>
      <div className="it-tmedia">
        <img className="it-tphoto" src={photoSrc} srcSet={photoSrcSet} sizes={photoSrcSet ? SELL_TILE_SIZES : undefined} alt={t.title} loading={lead && index < 2 ? "eager" : "lazy"} fetchpriority={isLcp ? "high" : "low"} decoding="async" width="1200" height="750" onError={onPhotoError} />
        {t.topRated ? <span className="it-tbadge">{Icon.award}Top rated on Wayfind</span> : null}
        {t.urgency ? <span className="it-turgent">{t.urgency}</span> : null}
      </div>
      <div className="it-tbody">
        <h3 className="it-ttitle">{t.title}</h3>
        <p className="it-tmeta">{[t.city, t.when].filter(Boolean).join(" · ")}</p>
        {t.rating ? <p className="it-trate">{Icon.star}{t.rating.stars.toFixed(1)}{t.rating.reviews ? <span>({t.rating.reviews.toLocaleString("en-US")} reviews)</span> : null}</p> : null}
      </div>
    </>
  );
  return (
    <li className="it-tile" data-sell-tile={t.id}>
      <article className="it-tcard">
        <button type="button" className="it-heart" aria-pressed={saved ? "true" : "false"} aria-label={(saved ? "Remove " : "Save ") + t.title} onClick={() => onSave(t.id)}>
          <Heart on={saved} />
        </button>
        {t.href ? <a className="it-topen" href={t.href}>{head}</a> : <div className="it-topen">{head}</div>}
        <div className="it-tfoot">
          <a className="it-tbuy" href={ticketHref} target="_blank"
            rel={affiliate ? "sponsored nofollow noopener" : "nofollow noopener"}
            data-commerce-owner={affiliate ? undefined : "InsiderTipsPreview"}
            onClick={affiliate ? undefined : () => organizerTap(t, ticketSurface)}
            aria-label={"Get tickets for " + t.title + " on " + partner + ", opens in a new tab"}>{Icon.ticket}Get tickets</a>
          <p className="it-tprice">{t.price ? <><b>{t.price}</b>{" · "}</> : null}on {partner}</p>
        </div>
      </article>
    </li>
  );
}

function weekendText(win) {
  if (!Array.isArray(win) || win.length !== 2) return "";
  const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const D = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const one = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || "")); if (!m) return ""; return D[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()] + " " + M[+m[2] - 1] + " " + +m[3]; };
  return win[0] === win[1] ? one(win[0]) : [one(win[0]), one(win[1])].filter(Boolean).join(" to ");
}

// "Explore the full map": the reader chose the full app, so "/" keeps opening
// it for them (lib/homeRouting.js). A plain link, so the click also carries a
// same-origin Referer for browsers that refuse the cookie.
function chooseApp() {
  safe(() => { document.cookie = HOME_APP_COOKIE + "=1; path=/; max-age=" + HOME_APP_COOKIE_MAX_AGE + "; samesite=lax"; });
}

export default function InsiderTipsClient({ initial, quickPicks = [], tipCount = 0, sell = null, signup = null, appLink = null, ticketSurface = INSIDER_PREVIEW_TICKET_SURFACE }) {
  const [answer, setAnswer] = useState(initial);
  const [q, setQ] = useState("");
  const [asked, setAsked] = useState("");
  // "plain": fetching the verified tips for a new town; "ai": verified tips on
  // screen while Gemini rewrites them; "done": settled.
  const [phase, setPhase] = useState("ai");
  const [saves, setSaves] = useState(() => new Set());
  const [nudge, setNudge] = useState(false);
  // A photo that fails to load takes its card with it: never a grey box.
  const [broken, setBroken] = useState(() => new Set());
  const onBroken = useCallback((id) => setBroken((prev) => (prev.has(id) ? prev : new Set(prev).add(id))), []);
  const seq = useRef(0);

  const ask = useCallback(async (text) => {
    const my = ++seq.current;
    const url = "/api/preview/insider-tips?q=" + encodeURIComponent(text);
    const get = async (u) => { try { const r = await fetch(u, { headers: { accept: "application/json" } }); const d = r.ok ? await r.json() : null; return d && Array.isArray(d.cards) ? d : null; } catch { return null; } };
    setAsked(text);
    // A new town: show its verified tips at once, then let the AI rewrite them.
    if (text) {
      setPhase("plain");
      const plain = await get(url + "&plain=1");
      if (my !== seq.current) return;
      if (plain) setAnswer(plain);
    }
    setPhase("ai");
    const data = await get(url);
    if (my !== seq.current) return;
    if (data) setAnswer(data);
    setPhase("done");
  }, []);

  useEffect(() => {
    setSaves(readSaves());
    let timer = null;
    let idleId = null;
    const run = () => { if (seq.current === 0) ask(""); };
    const arm = () => {
      if (timer !== null) return;
      timer = setTimeout(() => {
        timer = null;
        if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
          idleId = window.requestIdleCallback(run, { timeout: 2500 });
        } else {
          run();
        }
      }, 3500);
    };
    if (typeof document !== "undefined" && document.readyState === "complete") {
      arm();
    } else if (typeof window !== "undefined") {
      window.addEventListener("load", arm, { once: true });
    }
    return () => {
      if (typeof window !== "undefined") window.removeEventListener("load", arm);
      if (timer !== null) clearTimeout(timer);
      if (idleId !== null && typeof window !== "undefined" && typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idleId);
    };
  }, [ask]);

  const onSave = useCallback((id) => {
    setSaves((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      safe(() => store() && store().setItem(SAVE_KEY, JSON.stringify([...next])));
      if (next.size > prev.size && !safe(() => store() && store().getItem(NUDGE_KEY), null)) setNudge(true);
      return next;
    });
  }, []);

  // The site shell can pin its own bar to the bottom of the screen (the
  // seasonal host card). Lift the nudge above whatever is pinned there.
  const nudgeRef = useRef(null);
  useEffect(() => {
    if (!nudge) return;
    const lift = () => safe(() => {
      const vh = window.innerHeight;
      let bar = 0;
      for (const el of document.body.querySelectorAll("body *")) {
        if (el === nudgeRef.current || (nudgeRef.current && nudgeRef.current.contains(el))) continue;
        const cs = window.getComputedStyle(el);
        if (cs.position !== "fixed" || cs.display === "none" || cs.visibility === "hidden") continue;
        const r = el.getBoundingClientRect();
        if (r.height > 0 && r.height < vh / 2 && r.bottom >= vh - 2 && r.width > window.innerWidth / 2) bar = Math.max(bar, vh - r.top);
      }
      if (nudgeRef.current) nudgeRef.current.style.setProperty("--it-bar", bar + "px");
    });
    lift();
    const t = setTimeout(lift, 600);
    window.addEventListener("resize", lift);
    return () => { clearTimeout(t); window.removeEventListener("resize", lift); };
  }, [nudge]);

  const dismiss = () => { setNudge(false); safe(() => store() && store().setItem(NUDGE_KEY, "1")); };
  // An area the app covers outside the Florida tips (Greenville, SC) opens the
  // full app already switched there, with its own place cards (lib/startAreaHandoff.js).
  const goToArea = (text) => {
    const hand = startAreaHandoff(text);
    if (!hand) return false;
    seq.current++;
    setAsked(text);
    setPhase("plain");
    safe(() => { document.cookie = hand.cookie; });
    safe(() => store() && store().setItem("wf_center", JSON.stringify(hand.center)));
    window.location.assign(hand.href);
    return true;
  };
  const submit = (e) => { e.preventDefault(); const text = q.trim(); if (!goToArea(text)) ask(text); };
  const cards = (Array.isArray(answer && answer.cards) ? answer.cards : []).filter((c) => c && c.photo && !broken.has(c.id));
  const switching = phase === "plain";
  const polishing = phase === "ai";
  const loading = phase !== "done";
  const weekendTiles = (sell && Array.isArray(sell.weekend) ? sell.weekend : []).filter((t) => t && t.photo && !broken.has(t.id));
  const christmasRows = sell && Array.isArray(sell.christmas) ? sell.christmas : [];
  // New Year's Eve tickets lead the page Dec 20 to Dec 31 (owner 2026-12-22): the
  // server sends rows only in that window (lib/nyeNextPicks.js).
  const nyeRows = sell && Array.isArray(sell.nye) ? sell.nye : [];
  const area = answer && answer.metroLabel && answer.metroLabel !== "Florida" ? answer.metroLabel : "Florida";

  return (
    <main className="it-page" data-insider-preview="1" data-ai={answer && answer.ai ? "on" : "off"} data-model={(answer && answer.model) || ""}>
      {christmasRows.length || nyeRows.length ? <style dangerouslySetInnerHTML={styleHtml(XM_CARD_CSS)} /> : null}
      {/* The first New Year's Eve card is the largest thing on the first screen
          and its red background is a CSS image, which the browser only finds
          after the stylesheet and then fetches at low priority (~1.95 s load
          delay in the Dec 25 phone lab). Same fix as ended event pages: preload
          the two files the card CSS picks, at high priority. */}
      {nyeRows.length ? <link rel="preload" as="image" imageSrcSet={XM_CARD_BG_SRCSET} fetchPriority="high" /> : null}
      <IconSprite />
      {appLink ? (
        <nav className="it-bar" aria-label="Wayfind">
          <a href={appLink} onClick={chooseApp} aria-label="Wayfind home"><picture><img className="it-logo" src="/brand/wayfind-official-white.svg" alt="Wayfind" width="136" height="30" decoding="async" /></picture></a>
          <a className="it-app" href={appLink} onClick={chooseApp}>{Icon.pin}Explore the full map</a>
        </nav>
      ) : null}
      <div className="it-wrap">
        <header className="it-hero">
          <p className="it-eyebrow"><span className="it-dot" aria-hidden="true" />AI Local Decision Engine</p>
          <h1 className="it-h1">Things to do in Florida this weekend</h1>
          <p className="it-sub">Find local tips for your Florida town.</p>
          <p className="it-first"><a href="#it-find">Find tips for your town</a></p>
        </header>

        {nyeRows.length ? (
          <section className="it-nye" aria-labelledby="it-nye-h" data-sell-nye="">
            <div className="it-sellhead">
              <h2 id="it-nye-h">New Year&rsquo;s Eve tickets in Florida</h2>
              <a className="it-more" href="/new-years-in-florida">See all New Year&rsquo;s Eve events{Icon.arrow}</a>
            </div>
            <ul className="it-xgrid">
              {nyeRows.map((row, i) => <li key={row.id}><TicketCard row={insiderTicketRow(row, ticketSurface)} commerceSurface={ticketSurface} chrome={(sell && sell.chrome) || { eventPage: "Full event page" }} idPrefix="it-n-" headingLevel={3} priority={i === 0} /></li>)}
            </ul>
          </section>
        ) : null}

        {weekendTiles.length ? (
          <section className="it-sell" aria-labelledby="it-sell-h" data-sell-weekend="">
            <div className="it-sellhead">
              <h2 id="it-sell-h">Book for this weekend</h2>
              {weekendText(sell && sell.window) ? <p>{weekendText(sell.window)}</p> : null}
            </div>
            <ul className="it-tiles">
              {weekendTiles.map((t, i) => <SellTile key={t.id} t={t} index={i} lead={!nyeRows.length} saved={saves.has(t.id)} onSave={onSave} onBroken={onBroken} ticketSurface={ticketSurface} />)}
            </ul>
          </section>
        ) : null}

        <div className="it-trustbar">
          <span>{Icon.check}Official sellers and ticket partners</span>
          <span>{Icon.check}Real photos of the actual place</span>
          <span>{Icon.check}Ranked on merit, never paid placement</span>
        </div>

        {signup ? <div className="it-signup">{signup}</div> : null}

        <div className="it-find" id="it-find">
          <h2 className="it-h2">Where are you headed?</h2>
          <p className="it-sub">Tell us the town. We&apos;ll hand you the tips locals actually use.</p>
          <form className="it-form" role="search" onSubmit={submit}>
            <label htmlFor="it-q" className="it-sr">Where are you headed?</label>
            {Icon.pin}
            <input id="it-q" className="it-input" type="search" enterKeyHint="search" autoComplete="off" maxLength={80}
              placeholder="Try Sarasota or Key West" value={q} onChange={(e) => setQ(e.target.value)} />
            <button className="it-go" type="submit" disabled={switching}>{switching ? "Looking…" : "Show me"}</button>
          </form>
          <div className="it-chips" role="group" aria-label="Popular places">
            {quickPicks.map((p) => (
              <button key={p} type="button" className="it-chip" aria-pressed={asked === p ? "true" : "false"} onClick={() => { setQ(p); ask(p); }}>{p}</button>
            ))}
          </div>
          {tipCount ? <div className="it-trust"><span>{Icon.check}{tipCount} insider tips checked by Wayfind</span></div> : null}
        </div>

        <section aria-live="polite" aria-busy={loading ? "true" : "false"}>
          <div className="it-head">
            <span className="it-kicker">Local picks · {area}</span>
            <p className={"it-intro" + (switching ? " dim" : "")}>{answer && answer.intro}</p>
            {polishing ? <span className="it-ai working">{Icon.spark}Rewriting these tips in plain words…</span>
              : answer && answer.ai && !switching ? <span className="it-ai" title={answer.model || undefined}>{Icon.spark}Said simply by {modelName(answer.model)}, from Wayfind&apos;s checked tips</span> : null}
          </div>
          {cards.length ? (
            <div className={"it-grid" + (switching ? " dim" : "")}>
              {cards.map((c) => <TipCard key={c.id} c={c} saved={saves.has(c.id)} onSave={onSave} onBroken={onBroken} />)}
            </div>
          ) : (
            <p className="it-empty">No insider tips there yet. Try a Florida town or one of the picks above.</p>
          )}
        </section>

        {christmasRows.length ? (
          <section className="it-xmas" aria-labelledby="it-xmas-h" data-sell-christmas="">
            <div className="it-sellhead">
              <h2 id="it-xmas-h">Christmas events worth the ticket</h2>
              <a className="it-more" href="/christmas-in-florida">See all Christmas events{Icon.arrow}</a>
            </div>
            <ul className="it-xgrid">
              {christmasRows.map((row) => <li key={row.id}><TicketCard row={insiderTicketRow(row, ticketSurface)} commerceSurface={ticketSurface} chrome={(sell && sell.chrome) || { eventPage: "Full event page" }} idPrefix="it-x-" headingLevel={3} priority={false} /></li>)}
            </ul>
          </section>
        ) : null}

        <nav className="it-explore" aria-labelledby="it-explore-h">
          <h2 id="it-explore-h">Featured Florida guides, comparisons &amp; data reports</h2>
          <ul className="it-explore-links">
            <li><a href="/florida/this-weekend">This weekend in Florida</a></li>
            <li><a href="/florida/weekend">Florida weekend itineraries</a></li>
            <li><a href="/compare">Florida park &amp; beach comparisons</a></li>
            <li><a href="/reports/florida-holiday-lights-index-2026">Florida Holiday Lights Index 2026</a></li>
            <li><a href="/reports/florida-holiday-events-2026">Florida Holiday Events Report 2026</a></li>
            <li><a href="/plan-my-day">Plan a day in Florida</a></li>
            <li><a href="/places">Florida places directory</a></li>
          </ul>
        </nav>

        <aside className="it-join" aria-label="Free account">
          <div>
            <h3>Keep the good ones.</h3>
            <p>Tap the heart on anything you like. A free account keeps your saves on every device.</p>
          </div>
          <button type="button" onClick={openSignIn}>Create free account</button>
        </aside>

        <p className="it-note">Every place, event, tip and photo here is a real Wayfind pick. Prices come from the ticket seller. The friendly tip wording is written by AI from our checked tip, never from scratch.</p>
      </div>

      {nudge ? (
        <div className="it-nudge" role="dialog" aria-label="Keep your saves" ref={nudgeRef}>
          <p>Nice pick. <span>Want it on every device? It&apos;s free.</span></p>
          <button type="button" className="yes" onClick={() => { dismiss(); openSignIn(); }}>Keep my saves</button>
          <button type="button" className="no" onClick={dismiss}>Not now</button>
        </div>
      ) : null}
    </main>
  );
}
