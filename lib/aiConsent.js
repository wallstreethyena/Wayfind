// lib/aiConsent.js — ask once before anything a person types goes to an AI
// company (App Store guideline 5.1.2(i): "clearly disclose where personal data
// will be shared with third parties, including with third-party AI, and obtain
// explicit permission before doing so"). Owner go-ahead 2026-12-16.
//
// Every chat that sends typed text to OpenAI or Anthropic (the Wayfind
// planner, the Santa / Wayfind companion chat, the trip workspace's "Ask
// Wayfind", the table concierge) awaits ensureAiConsent() before its first
// request. The first time, app/components/AiConsentHost.js (mounted once in
// app/layout.js) shows a short sheet; Continue remembers the answer on this
// device, Not now sends nothing. Browser only.

export const AI_CONSENT_KEY = "wf_ai_consent_v1";
export const AI_CONSENT_EVENT = "wf:ai-consent-request";
export const AI_PROVIDERS = Object.freeze(["OpenAI", "Anthropic"]);

function store() {
  try {
    if (typeof localStorage !== "undefined" && localStorage) return localStorage;
    if (typeof window !== "undefined" && window && window.localStorage) return window.localStorage;
  } catch {}
  return null;
}

export function hasAiConsent() {
  try { const s = store(); return !!s && s.getItem(AI_CONSENT_KEY) === "yes"; } catch { return false; }
}

export function saveAiConsent(yes) {
  try {
    const s = store();
    if (!s) return;
    if (yes) s.setItem(AI_CONSENT_KEY, "yes");
    else s.removeItem(AI_CONSENT_KEY);
  } catch {}
}

/**
 * Resolves true when this person has agreed (now or before), false when they
 * chose Not now or nothing could ask them. Never sends anything itself.
 */
export function ensureAiConsent({ surface = "chat" } = {}) {
  if (hasAiConsent()) return Promise.resolve(true);
  if (typeof window === "undefined") return Promise.resolve(false);
  return new Promise((resolve) => {
    let answered = false;
    const done = (yes) => { if (answered) return; answered = true; resolve(!!yes); };
    const detail = { surface, resolve: done, handled: false };
    try { window.dispatchEvent(new CustomEvent(AI_CONSENT_EVENT, { detail })); } catch {}
    // No host on this page (it should always be mounted): never send unasked.
    if (!detail.handled) done(false);
  });
}
