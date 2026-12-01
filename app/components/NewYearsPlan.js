"use client";
// "My New Year's plan", the New Year's twin of ChristmasPlan (owner 2026-12-01:
// the New Year's page should work like the Christmas page). It lists the New
// Year's Eve plans the visitor saved with the heart on any card, with a
// "Share my plan" button that makes /new-years-in-florida?plan=id,id. Opening
// such a link shows that plan for a friend to vote on ("I'm in") without
// signing in. Every listing is already on the page, so the plan is built from
// the page's own rows: an id that is not a current listing is simply dropped.
// Votes go through /api/new-years/plan-votes, which fails closed: when votes
// are unavailable the buttons are not shown and sharing keeps working.
import { useEffect, useMemo, useState } from "react";
import { openShareFlow } from "../../lib/shareFlow.js";
import { removeSavedContent, useSavedContentIds } from "../../lib/contentCardActions.js";
import { rewardMoment } from "../../lib/heartRewards.js";
import styles from "./NewYearsPlan.module.css";

const VOTER_KEY = "wf_christmas_voter_v1";
const MAX_ITEMS = 12;
const ID_RX = /^[A-Za-z0-9][A-Za-z0-9:_.\-]{0,119}$/;

function voterToken() {
  try {
    let v = localStorage.getItem(VOTER_KEY) || "";
    if (!/^[a-f0-9]{32}$/.test(v)) {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      v = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
      localStorage.setItem(VOTER_KEY, v);
    }
    return v;
  } catch { return ""; }
}

export function nyePlanIds(value) {
  const out = [];
  for (const part of String(value == null ? "" : value).split(",")) {
    const id = part.trim();
    if (ID_RX.test(id) && !out.includes(id)) out.push(id);
    if (out.length >= MAX_ITEMS) break;
  }
  return out;
}

export function nyePlanLink(origin, ids) {
  return origin + "/new-years-in-florida?plan=" + ids.map(encodeURIComponent).join(",");
}

function Thumb({ src }) {
  const [dead, setDead] = useState(false);
  // No photo, no tile: an empty box never stands in for a picture.
  if (!src || dead) return null;
  return <img className={styles.thumb} src={src} alt="" loading="lazy" decoding="async" onError={() => setDead(true)} />;
}

export default function NewYearsPlan({ rows }) {
  const saved = useSavedContentIds("event");
  const [urlIds, setUrlIds] = useState(null);
  const [votes, setVotes] = useState(null);
  const [voter, setVoter] = useState("");
  useEffect(() => {
    try { setUrlIds(new URLSearchParams(window.location.search).get("plan") || ""); } catch { setUrlIds(""); }
    setVoter(voterToken());
  }, []);
  const byId = useMemo(() => new Map((rows || []).map((row) => [String(row.id), row])), [rows]);
  const shared = !!urlIds;
  const ready = urlIds !== null && (shared || saved.hydrated);
  const items = useMemo(() => {
    if (!ready) return [];
    const ids = shared ? nyePlanIds(urlIds) : saved.ids.map(String);
    return ids.map((id) => byId.get(id)).filter(Boolean).slice(0, MAX_ITEMS);
  }, [ready, shared, urlIds, saved.ids, byId]);
  const idsKey = items.map((row) => row.id).join(",");

  useEffect(() => {
    if (!idsKey || !voter) { setVotes(null); return undefined; }
    const controller = new AbortController();
    fetch("/api/new-years/plan-votes?plan=" + encodeURIComponent(idsKey) + "&voter=" + voter, { signal: controller.signal })
      .then((r) => r.json())
      .then((json) => setVotes(json && json.available === true ? { counts: json.counts || {}, mine: json.mine || [] } : null))
      .catch(() => setVotes(null));
    return () => controller.abort();
  }, [idsKey, voter]);

  if (!ready) return null;
  if (!items.length) {
    if (!shared) return null;
    return (
      <section className={styles.plan} data-nye-plan="shared">
        <h2 className={styles.title}>A New Year&rsquo;s plan</h2>
        <p className={styles.sub}>None of the plans in this link are listed right now. Browse below to build your own.</p>
      </section>
    );
  }

  const share = () => {
    try {
      openShareFlow({
        title: "My New Year's Eve plan",
        text: "Here is my New Year's Eve plan in Florida. Tell me which ones you are in for.",
        url: nyePlanLink(window.location.origin, items.map((row) => row.id)),
      });
    } catch {}
  };
  const toggleVote = (id) => {
    if (!votes) return;
    const on = !votes.mine.includes(id);
    if (on) rewardMoment("vote");
    setVotes((v) => v && ({ counts: { ...v.counts, [id]: Math.max(0, (v.counts[id] || 0) + (on ? 1 : -1)) }, mine: on ? [...v.mine, id] : v.mine.filter((x) => x !== id) }));
    fetch("/api/new-years/plan-votes", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ plan: idsKey, item: id, voter, on }) })
      .then((r) => r.json()).then((json) => { if (!json || json.available !== true) setVotes(null); }).catch(() => setVotes(null));
  };

  return (
    <section className={styles.plan} aria-labelledby="nye-plan-heading" data-boo-clear="" data-nye-plan={shared ? "shared" : "mine"} data-plan-votes={votes ? "on" : "off"}>
      <h2 id="nye-plan-heading" className={styles.title}>{shared ? "A New Year’s plan to vote on" : "My New Year’s plan"}</h2>
      <p className={styles.sub}>{shared ? (votes ? "Tap I’m in on the ones you want to do." : "Here is the plan a friend shared with you.") : "The plans you saved with the heart, all in one place. Share it and your group can vote."}</p>
      <ul className={styles.list}>
        {items.map((row) => {
          const id = String(row.id);
          const href = row.eventHref && String(row.eventHref).startsWith("/") ? row.eventHref : (row.sourceHref || row.cta?.href || null);
          const external = href && !href.startsWith("/");
          const mine = votes ? votes.mine.includes(id) : false;
          const count = votes ? votes.counts[id] || 0 : 0;
          const photo = Array.isArray(row.photos) && row.photos[0] ? row.photos[0].src : "";
          return (
            <li className={styles.item} key={id}>
              <Thumb src={photo} />
              <div className={styles.main}>
                {href ? <a className={styles.name} href={href} {...(external ? { target: "_blank", rel: "noopener nofollow" } : {})}>{row.name}</a> : <span className={styles.name}>{row.name}</span>}
                <span className={styles.meta}>{[row.when, row.city].filter(Boolean).join(" · ")}</span>
                <div className={styles.acts}>
                  {votes ? <button type="button" className={styles.btn} aria-pressed={mine} onClick={() => toggleVote(id)}>{mine ? "You are in" : "I’m in"}{count ? " · " + count : ""}</button> : null}
                  {!shared ? <button type="button" className={`${styles.btn} ${styles.quiet}`} onClick={() => removeSavedContent("event", id)}>Remove</button> : null}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <button type="button" className={styles.share} onClick={share}>{shared ? "Share this plan" : "Share my plan"}</button>
    </section>
  );
}
