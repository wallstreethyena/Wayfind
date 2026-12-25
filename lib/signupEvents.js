// lib/signupEvents.js: one server side analytics event per accepted signup
// (owner "FIX IT", 2026-12-24).
//
// WHY. wf_newsletter_subscribers keeps ONE row per address and a repeat signup
// overwrites its consent_source and consented_at, so counting rows by source
// measures the latest consent, never how many people signed up where. The forms
// are plain HTML with no JavaScript, so the browser never recorded a signup
// either. Moving the signups to the end of event pages (#3778) could not be
// judged. This records every accepted signup when it happens, as PostHog events
// "newsletter_signup" and "event_alert_signup".
//
// PRIVACY. Never the email address, never a token, never anything typed by the
// visitor except which area they picked. Where the form was (source, page) and
// whether the address was new. Bots (honeypot), synthetic checks and refused
// addresses never reach this. Same suppression and visitor id rules as every
// partner redirect event (lib/serverEvents.js). Never throws, never awaited: it
// can not slow down or break a signup.
import { randomUUID } from "node:crypto";
import { captureServerInBackground, distinctIdFromCookies } from "./serverEvents.js";

export const SIGNUP_EVENTS = Object.freeze({ newsletter: "newsletter_signup", eventAlert: "event_alert_signup" });

const slug = (v) => String(v || "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40) || null;
// The path only: a query string can carry anything, so it never goes along.
const pagePath = (v) => {
  const p = String(v || "").split(/[?#]/)[0];
  return p.startsWith("/") && !p.startsWith("//") && !p.includes("@") ? p.slice(0, 200) : null;
};

/** Pure: the properties sent for one accepted signup. */
export function signupProperties({ source, region, page, created, weekly } = {}) {
  const path = pagePath(page);
  return {
    source: slug(source) || "site",
    region: slug(region),
    page_path: path,
    page_kind: /^\/(?:florida-events|events)\/./.test(path || "") ? "event" : "other",
    // true = an address we did not have; false = a repeat; null = not known.
    is_new: typeof created === "boolean" ? created : null,
    ...(typeof weekly === "boolean" ? { weekly_joined: weekly } : {}),
    witnessed_by: "server_signup_route",
  };
}

export function recordSignup(event, req, facts, { capture = captureServerInBackground } = {}) {
  try {
    if (!Object.values(SIGNUP_EVENTS).includes(event)) return;
    const headers = req && req.headers;
    const known = distinctIdFromCookies(headers && headers.get ? headers.get("cookie") : "");
    capture(event, { distinctId: known || randomUUID(), personless: !known, properties: signupProperties(facts), headers });
  } catch (e) { /* measurement never breaks a signup */ }
}
