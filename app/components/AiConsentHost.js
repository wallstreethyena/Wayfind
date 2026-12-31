"use client";
// The one-time "before the AI answers" sheet (App Store guideline 5.1.2(i)).
// Mounted once in app/layout.js; renders nothing until a chat asks through
// ensureAiConsent() in lib/aiConsent.js. Short on purpose: one line on what is
// sent and to whom, one line on what is not, and two buttons.
import { useEffect, useRef, useState } from "react";
import { AI_CONSENT_EVENT, saveAiConsent } from "../../lib/aiConsent.js";
import { captureOrQueue } from "../../lib/browserAnalytics.js";

export default function AiConsentHost() {
  const [ask, setAsk] = useState(null);
  const okRef = useRef(null);
  useEffect(() => {
    const on = (e) => {
      const d = e && e.detail;
      if (!d || typeof d.resolve !== "function") return;
      d.handled = true;
      setAsk((prev) => { if (prev) prev.resolve(false); return d; });
    };
    window.addEventListener(AI_CONSENT_EVENT, on);
    return () => window.removeEventListener(AI_CONSENT_EVENT, on);
  }, []);
  useEffect(() => { if (ask && okRef.current) { try { okRef.current.focus({ preventScroll: true }); } catch {} } }, [ask]);
  // Back closed the chat that asked, so the question goes with it. Nothing is sent and nothing is remembered.
  useEffect(() => {
    if (!ask) return undefined;
    const onPop = () => { ask.resolve(false); setAsk(null); };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [ask]);
  if (!ask) return null;
  const answer = (yes) => {
    saveAiConsent(yes);
    try { captureOrQueue(window, "ai_consent_answer", { yes: !!yes, surface: String(ask.surface || "chat").slice(0, 40) }); } catch {}
    const r = ask.resolve; setAsk(null); r(yes);
  };
  return (
    <div role="presentation" onClick={() => answer(false)} style={{ position: "fixed", inset: 0, zIndex: 2147483000, background: "rgba(5,8,12,.62)", display: "flex", alignItems: "flex-end", justifyContent: "center", padding: "0 0 env(safe-area-inset-bottom)" }}>
      <div role="dialog" aria-modal="true" aria-labelledby="wf-ai-consent-title" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === "Escape") answer(false); }}
        style={{ width: "100%", maxWidth: 440, margin: "0 10px 12px", background: "#121821", border: "1px solid rgba(148,163,184,.22)", borderRadius: 22, padding: "20px 20px 16px", boxShadow: "0 18px 50px rgba(0,0,0,.55)", color: "#E6EDF3", fontFamily: "inherit" }}>
        <div aria-hidden="true" style={{ width: 38, height: 38, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg,#F97316,#EC4899)", fontSize: 19, marginBottom: 12 }}>✦</div>
        <div id="wf-ai-consent-title" style={{ fontSize: 17, fontWeight: 800, letterSpacing: "-0.2px", marginBottom: 8 }}>Before our AI answers</div>
        <p style={{ fontSize: 13.5, lineHeight: 1.5, color: "#C9D3DD", margin: "0 0 8px" }}>
          To write your answer, what you type here and the trip or place you're asking about are sent to OpenAI and Anthropic, the AI companies behind Wayfind's planner.
        </p>
        <p style={{ fontSize: 12.5, lineHeight: 1.5, color: "#8B98A5", margin: "0 0 16px" }}>
          Please don't type anything private, like card numbers or passwords. <a href="/privacy#ai" style={{ color: "#8B98A5", textDecoration: "underline" }}>Privacy policy</a>
        </p>
        <button ref={okRef} type="button" onClick={() => answer(true)} style={{ width: "100%", minHeight: 46, border: "none", borderRadius: 14, background: "linear-gradient(135deg,#F97316,#EC4899)", color: "#fff", fontSize: 15, fontWeight: 800, cursor: "pointer" }}>Continue</button>
        <button type="button" onClick={() => answer(false)} style={{ width: "100%", minHeight: 40, marginTop: 6, border: "none", background: "transparent", color: "#8B98A5", fontSize: 13.5, fontWeight: 700, cursor: "pointer" }}>Not now</button>
      </div>
    </div>
  );
}
