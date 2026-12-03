"use client";
// The host button on the New Year's Eve hub, the twin of "Ask Santa" on the
// Christmas page (owner 2026-12-01). It opens the same companion chat through
// the same event. On this page Santa is the finder grounded in Wayfind's own
// search (companionCharacter.js SANTA_FINDER_API). The page decides on the
// server whether Santa's season is open (through Jan 1) and renders this only
// then, so the button never opens nothing and the hero does not shift.
export default function NewYearsAskSanta({ className }) {
  return (
    <button type="button" className={className} data-santa-ask="" onClick={() => {
      try { window.dispatchEvent(new CustomEvent("wf:boo-open")); } catch {}
    }}>Ask Santa</button>
  );
}
