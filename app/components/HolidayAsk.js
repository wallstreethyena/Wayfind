"use client";
// The AI chat button in the opening of every holiday page, in the spot where
// Christmas has "Ask Santa" (owner 2026-12-24: "no ai chat function"). It opens
// the same Wayfind chat, told which page the visitor is on. The Halloween page
// asked Boo until Wayfind took over the chat for good (Dec 26, 2026).
import { openWayfindPlanner } from "../../lib/plannerCompanionBridge.js";
import { siteTodayStr } from "../../lib/siteTime.js";
import { wayfindHostsChat } from "./companionCharacter.js";

export default function HolidayAsk({ surface, pathname, startDate = "", boo: seasonal = false }) {
  const boo = seasonal && !wayfindHostsChat(siteTodayStr());
  return (
    <button type="button" className="xm-ask" data-holiday-ask={surface} aria-label={boo ? "Ask Boo" : "Ask Wayfind AI"} aria-haspopup="dialog" onClick={() => {
      if (boo) window.dispatchEvent(new CustomEvent("wf:boo-open"));
      else openWayfindPlanner({ surface, voice: "wayfind", pathname, ...(startDate ? { startDate } : {}) });
    }}>{boo ? <><span className="wf-hp-ask-verb">Ask </span>Boo</> : <><span className="wf-hp-ask-full">Ask Wayfind</span><span className="wf-hp-ask-short"><span className="wf-hp-ask-verb">Ask </span>AI</span></>}</button>
  );
}
