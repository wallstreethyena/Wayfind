"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { styleHtml } from "../../lib/styleHtml.js";
import { safeLocalStorage, safeSessionStorage } from "../../lib/safeStorage.js";
import { deviceId } from "../../lib/deviceId.js";
import { recordTasteSignal } from "../../lib/likeSignal.js";
import {
  DISMISS_LABEL,
  FEEDBACK_BUTTONS,
  OPT_OUT_LABEL,
  bumpDismissals,
  claimFeedbackShow,
  feedbackAnswerRow,
  feedbackCardOn,
  feedbackSnapshot,
  feedbackTrackingBlocked,
  notePageView,
  pickFeedback,
  readFeedbackState,
  rememberOutcome,
  setFeedbackOptOut,
  subscribeFeedback,
  tasteAnswer,
} from "../../lib/feedbackQueue.js";

const REDUCED_MOTION_CSS = "@media (prefers-reduced-motion: reduce){.wf-feedback-card,.wf-feedback-card *{animation:none !important;transition:none !important;}}";

const buttonStyle = {
  minHeight: 44,
  minWidth: 44,
  padding: "10px 14px",
  borderRadius: 12,
  border: "1px solid #30363D",
  background: "#161B22",
  color: "#F1F5F9",
  fontWeight: 800,
  fontSize: 15,
  lineHeight: 1.2,
  cursor: "pointer",
  boxSizing: "border-box",
};

export function FeedbackCard({ prompt, offerOptOut, onAnswer, onDismiss, onOptOut }) {
  if (!prompt) return null;
  return (
    <section
      role="group"
      aria-label={prompt}
      data-feedback-card="1"
      className="wf-feedback-card"
      style={{ width: "100%", maxWidth: "100%", boxSizing: "border-box", margin: "8px 0 0", position: "static" }}
    >
      <style dangerouslySetInnerHTML={styleHtml(REDUCED_MOTION_CSS)} />
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8, width: "100%", maxWidth: "100%" }}>
        <p style={{ margin: 0, flex: "1 1 auto", minWidth: 0, fontSize: 15, fontWeight: 750, lineHeight: 1.35, color: "#F1F5F9", overflowWrap: "anywhere" }}>{prompt}</p>
        <button type="button" onClick={onDismiss} aria-label={DISMISS_LABEL} style={{ ...buttonStyle, flex: "0 0 auto", width: 44, height: 44, padding: 0 }}>x</button>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, width: "100%", maxWidth: "100%", marginTop: 8 }}>
        {FEEDBACK_BUTTONS.map((button) => (
          <button key={button.id} type="button" onClick={() => onAnswer(button.id)} style={buttonStyle}>{button.label}</button>
        ))}
      </div>
      {offerOptOut ? (
        <button type="button" onClick={onOptOut} style={{ ...buttonStyle, marginTop: 8, width: "100%" }}>{OPT_OUT_LABEL}</button>
      ) : null}
    </section>
  );
}

export function FeedbackBeside({ itemId, name, kind = "place", eventEnd = null, aliases = null, as = "div", enabled }) {
  const snap = useSyncExternalStore(subscribeFeedback, feedbackSnapshot, () => "0");
  const [visible, setVisible] = useState(false);
  const [entry, setEntry] = useState(null);
  const [offerOptOut, setOfferOptOut] = useState(false);
  const [prompt, setPrompt] = useState("");
  const flag = typeof enabled === "boolean" ? enabled : feedbackCardOn();
  const aliasKey = Array.isArray(aliases) ? aliases.map((alias) => String(alias)).join("|") : "";

  useEffect(() => {
    if (!flag || typeof window === "undefined") return undefined;
    const session = safeSessionStorage();
    if (!session) return undefined;
    try { notePageView(session, window.location.pathname); } catch (e) {}
    return undefined;
  }, [flag]);

  useEffect(() => {
    if (!flag || typeof window === "undefined" || itemId == null || itemId === "") {
      setVisible(false);
      return undefined;
    }
    const local = safeLocalStorage();
    const session = safeSessionStorage();
    if (!local || !session) {
      setVisible(false);
      return undefined;
    }
    let blocked = true;
    try { blocked = feedbackTrackingBlocked(window); } catch (e) { blocked = true; }
    const state = readFeedbackState(local, session, { enabled: true, blocked, now: Date.now() });
    const decision = pickFeedback(state, { itemId, name, kind, eventEnd, aliases }, Date.now());
    if (!decision) {
      setVisible(false);
      setEntry(null);
      return undefined;
    }
    const claimed = claimFeedbackShow(session, decision.entry.itemId);
    setEntry(decision.entry);
    setOfferOptOut(decision.offerOptOut);
    setPrompt(decision.prompt);
    setVisible(claimed);
    return undefined;
  }, [flag, snap, itemId, name, kind, eventEnd, aliasKey]);

  if (!flag || !visible || !entry || !prompt) return null;

  function close(answer, how) {
    setVisible(false);
    const local = safeLocalStorage();
    if (local) { try { rememberOutcome(local, entry.itemId, how); } catch (e) {} }
    if (how !== "answered" || !answer) return;
    import("../../lib/supabase.js").then(({ supabase }) => {
      try {
        if (supabase && !feedbackTrackingBlocked(window)) {
          supabase.from("events").insert(feedbackAnswerRow(entry, answer, deviceId())).then(() => {}, () => {});
        }
      } catch (e) {}
      if (tasteAnswer(answer) === "like") {
        try { recordTasteSignal("like", { id: entry.itemId, name: entry.name, category: entry.category || null }, { supabase, user: null }); } catch (e) {}
      }
    }, () => {});
  }

  const Tag = as === "li" ? "li" : "div";
  return (
    <Tag data-wf-feedback="1" style={{ listStyle: "none", width: "100%", maxWidth: "100%", boxSizing: "border-box", position: "static", margin: 0, padding: 0 }}>
      <FeedbackCard
        prompt={prompt}
        offerOptOut={offerOptOut}
        onAnswer={(answer) => close(answer, "answered")}
        onDismiss={() => { const local = safeLocalStorage(); if (local) { try { bumpDismissals(local); } catch (e) {} } close(null, "dismissed"); }}
        onOptOut={() => { const local = safeLocalStorage(); if (local) { try { setFeedbackOptOut(local); } catch (e) {} } close(null, "dismissed"); }}
      />
    </Tag>
  );
}
