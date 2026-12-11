"use client";
import { encodeInvite, decodeInvite, invitePath, inviteShareText, activityForPlace } from "../../lib/dateInvite";
// v8.46 — the pairing law. wf_center is shared state; every reader validates.
import { centerAgreesWithLabel } from "../../lib/locationHonesty";
import { shareOut } from "../../lib/shareOut.js";
// Re-exported so pages that need the share chooser only on tap (Live Trips'
// Invite friends) can load it through this module's existing lazy chunk.
// A separate import("lib/shareOut.js") from another route makes the bundler
// regroup the shared share/attribution code and copy ~3KB into the homepage's
// first-load bundle (measured 2026-11-27); this chunk is already async.
export { shareOut };
import { beginShareFlow } from "../../lib/shareAttribution.js";
import { concreteSharePlaceId, groupPlanHref, placeSharePreview, runShareChoice } from "../../lib/shareContext.js";
import { captureOrQueue } from "../../lib/browserAnalytics";

const trackSheet = (event, props) => {
  try { if (typeof window !== "undefined") captureOrQueue(window, event, props || {}); } catch (e) {}
};


// app/components/shareIntentSheet.js — the question, callable from anywhere (v7.28).
//
// Owner: the ask has to be on EVERY share, not just the place sheet.
//
// WHY THIS IS IMPERATIVE AND NOT A REACT COMPONENT. The share buttons are
// scattered across a 10,700-line shell, two intent clients and half a dozen
// rails, most of them inline arrow functions inside deep JSX with no state of
// their own. Making each one stateful means seven copies of the same sheet and
// seven chances for them to drift — which is exactly the failure the one share
// card was built to end. One function, called from a click handler, mounts one
// overlay, and every share button on the site asks the same question.
//
// THE ACTIVATION CHAIN IS THE WHOLE RISK. On iOS navigator.share() is refused
// unless it runs inside a user gesture, and the gesture that opened this sheet
// is spent by the time the sheet is on screen. That is fine and deliberate: the
// share fires from the tap on OUR button inside the sheet, which is itself a
// fresh gesture. What must never appear between that tap and the share is
// anything async — no await, no setTimeout, no fetch. check-date-invite guards
// it.
//
// It is also plain DOM rather than a portal because it has to be callable from
// module-scope helpers in home.js that are not components and have no tree.

const ID = "wf-share-intent";
let activeIntentClose = null;

function el(tag, style, text) {
  const n = document.createElement(tag);
  // The sheet mounts outside page-scoped resets; padding belongs inside widths.
  if (style) n.setAttribute("style", "box-sizing:border-box;" + style);
  if (text != null) n.textContent = text;
  return n;
}

/**
 * Ask who the share is for, then run the caller's own handler.
 *
 * @param {object}   o
 * @param {string}   o.name      the place being shared
 * @param {string}   o.city      so the ranking at the end points at the right city
 * @param {string}   o.id        place id, carried through the invite
 * @param {string}   o.kind      which of the six the place IS, so the plan the
 *                               recipient builds cannot contradict it later
 * @param {Function} o.onPlain   share exactly as before
 * @param {Function} o.onInvite  (absoluteUrl, text, {to, key}) => share the invite.
 *                               MUST RETURN TRUTHY IF VISIBLE SHARE UI OPENED.
 *                               That return value is the only way this
 *                               sheet can know whether anything visible happened
 *                               — see showReady() below for why guessing fails.
 */
export function askShareIntent(o) {
  const opt = o || {};
  // Server, or a browser too old for this: never swallow the share.
  if (typeof document === "undefined") { try { opt.onPlain && opt.onPlain(); } catch (e) {} return; }

  if (activeIntentClose) activeIntentClose();
  // Share attribution v2: the sheet opening IS the deliberate share_opened.
  try { beginShareFlow(window, { surface: "intent_sheet", kind: opt.kind || (opt.id ? "place" : "") }); } catch (e) {}
  const returnFocus = document.activeElement;
  const prior = document.getElementById(ID);
  if (prior) { try { prior.remove(); } catch (e) {} }

  const name = String(opt.name || "").slice(0, 60);
  const wrap = el("div", "position:fixed;inset:0;z-index:100000;display:flex;align-items:flex-end;justify-content:center");
  wrap.id = ID;
  wrap.setAttribute("role", "dialog");
  wrap.setAttribute("aria-modal", "true");
  wrap.setAttribute("aria-label", "How do you want to share this?");

  // IT HAS TO LOOK LIKE SOMETHING HAPPENED. Owner: "when you click share the
  // screen does not automatically centre to the place where you need to write
  // the name — for someone who does not know, it is as if the share button did
  // nothing." A panel that appears with no motion, at the bottom edge of a long
  // scrolled page, on a phone whose thumb is halfway up the screen, reads as no
  // response at all. One 220ms slide is the whole difference.
  // Wrapped, because a share must never fail over a decoration.
  const anim = "wf-share-intent-anim";
  try {
    if (!document.getElementById(anim)) {
      const st = document.createElement("style");
      st.id = anim;
      st.textContent = "@keyframes wfSiUp{from{transform:translateY(18px);opacity:0}to{transform:translateY(0);opacity:1}}"
        + "@keyframes wfSiFade{from{opacity:0}to{opacity:1}}"
        + "@media (prefers-reduced-motion: reduce){#" + ID + " *{animation:none!important}}"
        + "@media (min-width:720px){#" + ID + "{align-items:center!important;padding:24px}#" + ID + ">div:nth-child(2){border-radius:16px;border:1px solid #30363D}}";
      (document.head || document.body).appendChild(st);
    }
  } catch (e) {}

  const scrim = el("div", "position:absolute;inset:0;background:rgba(3,6,10,.62);animation:wfSiFade .18s ease-out");
  const card = el("div",
    "position:relative;width:100%;min-width:0;max-width:520px;background:#0D1218;border-top:1px solid #30363D;" +
    "border-radius:16px 16px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom));" +
    "box-shadow:0 -18px 48px rgba(0,0,0,.55);animation:wfSiUp .22s cubic-bezier(.22,.61,.36,1);max-height:min(90dvh,100%);overflow-y:auto;overscroll-behavior:contain;overflow-wrap:anywhere");

  // Follow the visible window during keyboard resizing and Safari panning.
  // Bounding the overlay also keeps tall content scrollable above the keyboard.
  const viewport = typeof window !== "undefined" ? window.visualViewport : null;
  const fitViewport = () => {
    if (!viewport) return;
    Object.assign(wrap.style, {
      top: viewport.offsetTop + "px", left: viewport.offsetLeft + "px",
      width: viewport.width + "px", height: viewport.height + "px",
      right: "auto", bottom: "auto",
    });
  };

  // groupId is a Group Vote-only subject (a tour's "vx_" key). It never feeds
  // the invite or preview, which only understand inventory place ids.
  // A card that is one place (it has place kinds, or says so) but sent no id
  // still opens the vote searching that name, never a blank picker. Events
  // without a venue id keep the plain picker: their title is not a place.
  // An event card (it has a date) is one subject too: its venue is the place
  // the group would go, so the picker searches the venue first, near the card,
  // and the event's day becomes the vote's first day (owner bug 2026-12-11).
  const eventDay = String(opt.eventDate || "").slice(0, 10);
  const singleSubject = Boolean(opt.kind || opt.groupSearch || eventDay);
  const venue = typeof opt.venue === "string" ? opt.venue.trim() : "";
  const geoText = Array.isArray(opt.geo) ? opt.geo.join(",") : String(opt.geo || "");
  const groupHref = groupPlanHref(concreteSharePlaceId(opt.groupId) || opt.id, name, undefined,
    singleSubject ? (eventDay && venue ? venue : name) : "",
    { when: eventDay, event: eventDay ? name : "", near: geoText, city: opt.city || "" });

  const preview = placeSharePreview(opt.id, name, opt.city);
  // /api/og/hero owns licensed real-photo resolution and honest typography.
  // A failed preview never blocks the share or substitutes invented imagery.
  const previewImage = (style) => {
    const img = el("img", style);
    img.src = preview;
    img.alt = name ? "Share preview for " + name : "Wayfind place share preview";
    img.addEventListener("error", () => { try { img.remove(); } catch {} });
    return img;
  };
  if (!groupHref) {
    if (preview) card.appendChild(previewImage("display:block;width:100%;aspect-ratio:1200/630;object-fit:cover;border-radius:12px;margin-bottom:14px"));
    card.appendChild(el("div", "font-size:16px;font-weight:800;color:#E6EDF3;margin-bottom:3px",
      name ? "Share " + name : "Share this"));
    card.appendChild(el("div", "font-size:13px;color:#8B98A9;margin-bottom:14px", "Who is this for?"));
  }

  const close = () => {
    viewport?.removeEventListener("resize", fitViewport);
    viewport?.removeEventListener("scroll", fitViewport);
    try { wrap.dispatchEvent(new Event("wf-si-close")); } catch (e) {}
    try { wrap.remove(); } catch (e) {}
    document.removeEventListener("keydown", onKey);
    if (activeIntentClose === close) activeIntentClose = null;
    try { returnFocus?.focus?.({ preventScroll: true }); } catch {}
  };
  const onKey = (e) => {
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    if (e.key !== "Tab") return;
    const items = Array.from(card.querySelectorAll?.("button,input") || []);
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
  };

  // NOTHING ASYNC BETWEEN THE TAP AND THE SHARE.
  const act = (fn) => (e) => {
    e.preventDefault(); e.stopPropagation();
    close();
    try { runShareChoice(fn); } catch (err) {}
  };

  const button = (primary, title, sub, onTap, keepOpen) => {
    const b = el("button",
      "display:block;width:100%;text-align:left;cursor:pointer;padding:13px 15px;margin-bottom:9px;" +
      "border-radius:12px;font-size:14.5px;font-weight:800;line-height:1.25;" +
      (primary
        ? "background:#F97316;border:none;color:#0B0F14"
        : "background:rgba(255,255,255,.045);border:1px solid #30363D;color:#E6EDF3"));
    const label = el("span", "display:block", title);
    b.appendChild(label);
    b._wfLabel = label; // so a button can rewrite its own word without a re-render
    if (sub) b.appendChild(el("span", "display:block;font-size:12.5px;font-weight:600;color:#8B98A9;margin-top:2px", sub));
    // `keepOpen` REPLACES the sheet's contents rather than closing it, so the
    // second step is not a second dialog stacked on the first.
    b.addEventListener("click", keepOpen ? (e) => {
      e.preventDefault(); e.stopPropagation();
      try { onTap(); } catch (err) {}
    } : act(onTap));
    return b;
  };

  // A caller reporting no visible handoff gets the same explicit choices.
  // Never silently copy, claim delivery, or open a second composer underneath
  // a native sheet. More share options owns its own fresh user gesture.
  const showReady = (url, who, text) => {
    const how = shareOut({ title: who ? "Invite for " + who : "Your invite", url, text });
    if (how !== "failed") { close(); return; }
    card.textContent = "";
    card.appendChild(el("div", "color:#E6EDF3;font-size:14px", "Couldn’t open share options. You can select this invite link:"));
    card.appendChild(el("div", "color:#8B98A9;overflow-wrap:anywhere;user-select:all", url));
    card.appendChild(button(false, "Done", "", () => {}));
  };

  // The plain share is FIRST and primary. Sharing already worked in one tap, and
  // a question in front of it makes the common case worse to serve the rare one.
  const plainShare = () => { opt.onPlain && opt.onPlain(); };
  if (!groupHref) card.appendChild(button(true, "Just share it", "", plainShare));

  // A ONE-FIELD SECOND STEP, and it had to earn its place. A form in front of a
  // share is how a share stops happening — but the owner hit the reason it is
  // worth it: send one link to three people and he cannot tell who accepted.
  // The name is what makes the reply legible, and it also puts their name on the
  // first screen they see, which is the difference between an invitation and a
  // link that could have gone to anyone.
  //
  // It is skippable in one tap, it never blocks, and pressing Enter sends.
  const askWho = () => {
    const surface = opt.surface || (opt.directInvite ? "direct" : "share_sheet");
    trackSheet("ask_invite_started", {
      surface,
      has_place: Boolean(name),
      has_when: Boolean(opt.when || opt.eventDate),
      city: opt.city || "",
    });
    card.textContent = "";
    card.appendChild(el("div", "font-size:16px;font-weight:800;color:#E6EDF3;margin-bottom:3px", "Who are you asking?"));
    const contextBits = [name, opt.when || opt.eventDate || "", opt.city || ""].filter(Boolean);
    if (contextBits.length) {
      card.appendChild(el("div", "font-size:12px;font-weight:700;color:#F97316;margin-bottom:4px", contextBits.join(" · ")));
    }
    card.appendChild(el("div", "font-size:13px;color:#8B98A9;margin-bottom:14px",
      "Just a first name. It goes on their invite, and it comes back with their answer."));

    const input = el("input",
      "display:block;width:100%;min-width:0;max-width:100%;padding:13px 15px;margin-bottom:10px;border-radius:12px;" +
      "background:rgba(255,255,255,.045);border:1px solid #30363D;color:#E6EDF3;" +
      "font-size:16px;font-weight:700;outline:none");
    input.setAttribute("type", "text");
    input.setAttribute("autocomplete", "given-name");
    input.setAttribute("enterkeyhint", "send");
    input.setAttribute("maxlength", "24");
    // A format hint, not a guess at who they know. The first draft used "Sam",
    // which reads as though we had picked somebody out of their contacts.
    input.setAttribute("placeholder", "Their first name");
    input.setAttribute("aria-label", "Their first name, optional");
    card.appendChild(input);

    // send() OWNS THE CLOSE. It used to be wrapped in act(), which closed
    // unconditionally — fine when a native sheet takes over the screen, and the
    // whole bug when nothing does. Nothing async still sits between the tap and
    // onInvite; the branch below happens strictly after it returns.
    const send = (who) => {
      // Classified HERE, where the full place object still exists — Google's
      // type array never reaches the /ask page, which only gets a name.
      // WHERE THEY ARE, READ HERE. The sender's own app has already resolved a
      // centre and persisted it; the recipient never has one, because they have
      // never been to Wayfind. Reading it at share time is what makes the last
      // tap of the whole flow land on real places instead of "Nothing near you
      // clears the bar" — and it costs the callers nothing, so a share button
      // added later cannot forget it.
      let geo = opt.geo || "";
      if (!geo) {
        try {
          const c = JSON.parse(window.localStorage.getItem("wf_center") || "null");
          // v8.46 — THE PAIRING LAW, and it matters MORE here than anywhere else:
          // these coordinates are baked into a link a friend opens, permanently,
          // with no session of their own to self-correct from. A stored pair whose
          // label and point contradict each other would ship the recipient a
          // ranking origin in the wrong state under this invite's city name.
          // Sending no geo at all is honest — the recipient's own location
          // resolves on arrival — and a lie is not.
          if (c && isFinite(c.lat) && isFinite(c.lng) && centerAgreesWithLabel({ lat: c.lat, lng: c.lng }, c.loc)) {
            geo = c.lat + "," + c.lng;
          }
        } catch (e) {}
      }
      const code = encodeInvite({ place: name, city: opt.city, id: opt.id, to: who, kind: opt.kind, when: opt.when, eventDate: opt.eventDate, surface, geo });
      if (!code) { opt.onPlain && opt.onPlain(); close(); return; }
      try {
        const decodedKey = (decodeInvite(code) || {}).key;
        if (decodedKey && typeof window !== "undefined" && window.localStorage) {
          const prev = JSON.parse(window.localStorage.getItem("wf_invite_sent_v1") || "[]");
          const list = (Array.isArray(prev) ? prev : []).filter((x) => x && x.k && x.k !== decodedKey).slice(-49);
          list.push({ k: decodedKey, ts: Date.now() });
          window.localStorage.setItem("wf_invite_sent_v1", JSON.stringify(list));
        }
      } catch (e) {}
      // The LIVE origin, not a constant: a preview deployment then shares a link
      // that opens on the preview instead of bouncing to production.
      const origin = (typeof window !== "undefined" && window.location && window.location.origin)
        || "https://www.gowayfind.com";
      const url = origin + invitePath(code);
      // Seeded off THIS invite, so the same link always carries the same line —
      // and never "Open this", which is not a sentence a person types.
      const text = inviteShareText({ place: name, city: opt.city, from: who }, who);
      close();
      let opened = false;
      try { opened = !!runShareChoice(() => opt.onInvite && opt.onInvite(url, text, { to: who, key: code })); } catch (err) {}
      trackSheet("ask_invite_created", {
        surface,
        has_place: Boolean(name),
        has_to: Boolean(who),
        has_when: Boolean(opt.when || opt.eventDate),
        city: opt.city || "",
      });
      trackSheet("ask_invite_shared", {
        surface,
        transport: opened ? "native" : "chooser",
        has_to: Boolean(who),
      });
      if (opened) { close(); return; } // the chosen transport has visible UI
      showReady(url, who, text);
    };

    card.appendChild(button(true, "Send the invite", "", () => send(input.value), true));
    const skip = el("button",
      "display:block;width:100%;padding:11px;background:transparent;border:none;color:#8B98A9;" +
      "font-size:13px;font-weight:700;cursor:pointer", "Skip — I’ll keep it a mystery");
    skip.addEventListener("click", (e) => {
      e.preventDefault(); e.stopPropagation();
      try { send(""); } catch (err) {}
    });
    card.appendChild(skip);

    input.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      try { send(input.value); } catch (err) {}
    });
    // Keep keyboard focus in the user gesture; viewport events contain the panel.
    try {
      input.focus();
      window.requestAnimationFrame(() => { if (activeIntentClose === close) fitViewport(); });
    } catch (e) {}
  };

  let firstFocus = null;
  if (!groupHref) {
    card.appendChild(button(false, "I’m asking someone out",
      "Write a little invite they can answer", askWho, true));
    const cancel = el("button",
      "display:block;width:100%;padding:11px;background:transparent;border:none;color:#8B98A9;" +
      "font-size:13px;font-weight:700;cursor:pointer", "Cancel");
    cancel.addEventListener("click", act(() => {}));
    card.appendChild(cancel);
  } else {
    // THE DECK (owner, 2026-12-09: "make the cards the actual options ... an
    // animation of the cards where it stacks but the user can slide from one to
    // the other ... the cards should be for these choices"). His "Less chat.
    // More plans." poster, with its three cards now the three real choices:
    // Group Vote, the plain share, the date invite. They open stacked and fan
    // out only a little, so they read as one deck (owner, same day: "more
    // stacked together, it is very apart right now"). A swipe, the arrow keys
    // or a tap on a tucked card brings that card to the front, and the front
    // card and the big button do what it says.
    // The wordmark is the canonical brand file, never redrawn.
    // Card positions are CSS keyed on data-slot, set with setAttribute only:
    // the build's page model has no element.style (the #3375 deploy failure).
    const ORANGE = "#FF7A1A", CREAM = "#F6F3EC", GREY = "#A8A8A8";
    try {
      const deckCss = "wf-share-deck-css";
      if (!document.getElementById(deckCss)) {
        const st = document.createElement("style");
        st.id = deckCss;
        const C = "#" + ID + " [data-deck-card]";
        st.textContent =
          "#" + ID + " [data-deck]{position:relative;height:198px;margin:20px 0 10px;touch-action:pan-y;-webkit-user-select:none;user-select:none;outline:none}" +
          C + "{position:absolute;top:0;left:50%;width:48%;height:198px;margin:0 0 0 -24%;box-sizing:border-box;padding:13px;border-radius:17px;" +
            "border:1px solid #333;background:#151515;color:" + CREAM + ";display:flex;flex-direction:column;align-items:flex-start;text-align:left;" +
            "font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;will-change:transform;" +
            "transition:transform .45s cubic-bezier(.2,.8,.2,1),background-color .3s ease,border-color .3s ease,color .3s ease,opacity .3s ease}" +
          C + '[data-slot="stack"]{transform:translateX(0) rotate(0deg) scale(.9);z-index:1;opacity:.35}' +
          C + '[data-slot="left"]{transform:translateX(-34%) translateY(8px) rotate(-7deg) scale(.9);z-index:2;box-shadow:0 8px 20px rgba(0,0,0,.5)}' +
          C + '[data-slot="right"]{transform:translateX(34%) translateY(8px) rotate(7deg) scale(.9);z-index:2;align-items:flex-end;text-align:right;box-shadow:0 8px 20px rgba(0,0,0,.5)}' +
          C + '[data-slot="front"]{transform:translateX(0) rotate(0deg) scale(1);z-index:3;background:' + ORANGE + ";border-color:" + ORANGE +
            ";color:#0A0A0A;box-shadow:0 14px 30px rgba(0,0,0,.55)}" +
          C + " [data-deck-icon]{order:-1;display:flex;align-items:center;justify-content:center;flex:none;width:32px;height:32px;border-radius:9px;" +
            "background:#232323;color:" + CREAM + ";transition:background-color .3s ease,color .3s ease}" +
          C + '[data-slot="front"] [data-deck-icon]{background:#0A0A0A;color:' + ORANGE + "}" +
          C + " [data-deck-title]{display:none;margin-top:12px;font-size:clamp(19px,5.6vw,23px);font-weight:900;letter-spacing:-.7px;line-height:1.04}" +
          C + '[data-slot="front"] [data-deck-title],' + C + '[data-slot="stack"] [data-deck-title]{display:block}' +
          C + '[data-slot="left"] [data-deck-icon]{margin-left:-4px}' + C + '[data-slot="right"] [data-deck-icon]{margin-right:-4px}' +
          C + " [data-deck-line]{display:none;margin-top:6px;font-size:11px;font-weight:600;line-height:1.25;color:#5A2600}" +
          C + " [data-deck-foot]{display:none;margin-top:auto;padding-top:8px;border-top:1px solid rgba(10,10,10,.4);align-self:stretch;justify-content:space-between;" +
            "font-size:9px;font-weight:900;letter-spacing:1.2px;white-space:nowrap}" +
          C + '[data-slot="front"] [data-deck-line]{display:block}' + C + '[data-slot="front"] [data-deck-foot]{display:flex}' +
          "#" + ID + " [data-deck-dot]{display:block;width:6px;height:6px;border-radius:50%;background:#3A3A3A;transition:background-color .3s ease,width .3s ease}" +
          "#" + ID + ' [data-deck-dot][data-on="1"]{background:' + ORANGE + ";width:18px;border-radius:99px}" +
          "@media (prefers-reduced-motion: reduce){" + C + ",#" + ID + " [data-deck-dot]{transition:none!important}}";
        (document.head || document.body).appendChild(st);
      }
    } catch (e) {}

    const top = el("div", "display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px");
    const logo = el("img", "display:block;height:24px;width:auto");
    logo.src = "/brand/wayfind/derived/wayfind-logo-white-og.png";
    logo.alt = "Wayfind";
    logo.addEventListener("error", () => { try { logo.remove(); } catch {} });
    top.appendChild(logo);
    const pill = el("div", "display:flex;align-items:center;gap:7px;margin-left:auto;padding:6px 12px;border:1px solid #4A3320;border-radius:999px;" +
      "color:" + ORANGE + ";font-size:11px;font-weight:800;letter-spacing:1.6px;text-transform:uppercase;white-space:nowrap");
    const dot = el("span", "display:block;width:6px;height:6px;border-radius:50%;background:" + ORANGE);
    dot.setAttribute("aria-hidden", "true");
    pill.appendChild(dot);
    const pillText = el("span", "", "");
    pill.appendChild(pillText);
    pill.setAttribute("aria-hidden", "true");
    top.appendChild(pill);
    card.appendChild(top);
    const headline = "font-size:clamp(34px,11.5vw,46px);font-weight:800;letter-spacing:-1.6px;line-height:1;";
    card.appendChild(el("div", headline + "color:" + CREAM, "Less chat."));
    card.appendChild(el("div", headline + "color:" + ORANGE, "More plans."));
    card.appendChild(el("div", "font-size:15px;font-weight:500;color:" + GREY + ";margin:10px 0 0", "Three ways to send it. Swipe to pick."));

    const svg = (paths) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" ' +
      'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + "</svg>";
    const photoId = concreteSharePlaceId(opt.id);
    const choices = [
      { key: "group", title: "Group Vote", line: "Friends vote on the spot and the day.", foot: "ONE LINK", tag: "Group Vote", cta: "Start a group vote",
        icon: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14.8c2 .7 3.2 2.4 3.2 5.2"/>',
        run: act(() => {
          trackSheet("group_vote_start_clicked", { surface: opt.surface || "share_sheet", has_place: Boolean(photoId), city: opt.city || "" });
          window.location.href = groupHref;
        }) },
      { key: "share", title: "Just share it", line: "Send it to anyone, in any app.", foot: "ONE TAP", tag: "Quick share", cta: "Share it now",
        icon: '<path d="M12 15V4M8 7.5 12 3.5l4 4M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12"/>',
        run: act(plainShare) },
      { key: "date", title: "I’m asking someone out", line: "Write a little invite they can answer.", foot: "YES OR NO", tag: "Date invite", cta: "Write the invite",
        icon: '<path d="M12 20.5s-7.5-4.6-7.5-10A4 4 0 0 1 12 8a4 4 0 0 1 7.5 2.5c0 5.4-7.5 10-7.5 10z"/>',
        run: (e) => { try { e.preventDefault(); e.stopPropagation(); } catch (err) {} try { askWho(); } catch (err) {} } },
    ];
    const stage = el("div", "");
    stage.setAttribute("data-deck", "");
    stage.setAttribute("role", "group");
    stage.setAttribute("aria-label", "Ways to send this. Swipe or use the arrow keys to switch.");
    stage.setAttribute("tabindex", "-1");
    // A drag that turned the deck must not also press the card under the finger.
    let front = 0, swiped = false, downX = null;
    const cards = choices.map((choice, index) => {
      const c = el("button", "");
      c.setAttribute("data-deck-card", choice.key);
      c.setAttribute("data-slot", "stack");
      c.setAttribute("aria-label", choice.title);
      // Title first in the DOM so the button reads by its name; the icon is
      // drawn above it by CSS order.
      const t = el("span", "", choice.title);
      t.setAttribute("data-deck-title", "");
      c.appendChild(t);
      const icon = el("span", "");
      icon.setAttribute("data-deck-icon", "");
      icon.setAttribute("aria-hidden", "true");
      icon.innerHTML = svg(choice.icon);
      c.appendChild(icon);
      const line = el("span", "", choice.line);
      line.setAttribute("data-deck-line", "");
      c.appendChild(line);
      const foot = el("span", "");
      foot.setAttribute("data-deck-foot", "");
      foot.setAttribute("aria-hidden", "true");
      foot.appendChild(el("span", "", choice.foot));
      foot.appendChild(el("span", "", "→︎"));
      c.appendChild(foot);
      c.addEventListener("click", (e) => {
        if (swiped) { swiped = false; try { e.preventDefault(); e.stopPropagation(); } catch (err) {} return; }
        // A card tucked behind shows only its corner: tapping it brings it to
        // the front. Only the front card, with its name showing, acts.
        if (index !== front) { try { e.preventDefault(); e.stopPropagation(); } catch (err) {} turn(index - front); return; }
        choice.run(e);
      });
      stage.appendChild(c);
      return c;
    });
    card.appendChild(stage);
    const dots = el("div", "display:flex;align-items:center;justify-content:center;gap:6px;margin:0 0 14px");
    dots.setAttribute("aria-hidden", "true");
    const dotEls = choices.map(() => { const d = el("span", ""); d.setAttribute("data-deck-dot", ""); dots.appendChild(d); return d; });
    card.appendChild(dots);

    const go = el("button",
      "display:flex;align-items:center;justify-content:center;gap:12px;width:100%;min-height:58px;margin:0 0 6px;" +
      "padding:14px 20px;border:none;border-radius:999px;background:" + ORANGE + ";color:#0A0A0A;font-size:18px;font-weight:800;cursor:pointer");
    const goLabel = el("span", "", "");
    go.appendChild(goLabel);
    const arrow = el("span", "font-size:20px;line-height:1", "→︎");
    arrow.setAttribute("aria-hidden", "true");
    go.appendChild(arrow);
    go.setAttribute("data-share-deck-go", "");
    go.addEventListener("click", (e) => choices[front].run(e));
    card.appendChild(go);

    // front in the middle, the next choice on the right, the one before on the left.
    const paint = () => {
      cards.forEach((c, i) => c.setAttribute("data-slot", i === front ? "front" : i === (front + 1) % cards.length ? "right" : "left"));
      dotEls.forEach((d, i) => d.setAttribute("data-on", i === front ? "1" : "0"));
      pillText.textContent = choices[front].tag;
      goLabel.textContent = choices[front].cta;
      go.setAttribute("data-share-deck-go", choices[front].key);
    };
    const turn = (step) => {
      front = (front + step + cards.length) % cards.length;
      paint();
      trackSheet("share_deck_turned", { surface: opt.surface || "share_sheet", to: choices[front].key });
    };
    stage.addEventListener("pointerdown", (e) => { downX = e.clientX; swiped = false; });
    stage.addEventListener("pointerup", (e) => {
      if (downX === null) return;
      const dx = e.clientX - downX;
      downX = null;
      if (Math.abs(dx) < 36) return;
      swiped = true;
      turn(dx < 0 ? 1 : -1);
      // a touch swipe sends no click to clear the flag, so it clears itself
      try { setTimeout(() => { swiped = false; }, 350); } catch (err) { swiped = false; }
    });
    stage.addEventListener("pointercancel", () => { downX = null; });
    stage.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); turn(1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); turn(-1); }
    });
    // Open stacked, then fan out on the next frame. Without a frame clock (the
    // build's page model) the deck is simply laid out at once.
    pillText.textContent = choices[front].tag;
    goLabel.textContent = choices[front].cta;
    go.setAttribute("data-share-deck-go", choices[front].key);
    dotEls.forEach((d, i) => d.setAttribute("data-on", i === front ? "1" : "0"));
    let laidOut = false;
    const layOut = () => { if (!laidOut) { laidOut = true; paint(); } };
    try {
      if (typeof requestAnimationFrame === "function") { requestAnimationFrame(() => requestAnimationFrame(layOut)); setTimeout(layOut, 220); }
      else layOut();
    } catch (e) { layOut(); }

    firstFocus = go;
    const cancel = el("button",
      "display:block;width:100%;padding:11px;background:transparent;border:none;color:#8B98A9;" +
      "font-size:13px;font-weight:700;cursor:pointer", "Cancel");
    cancel.addEventListener("click", act(() => {}));
    card.appendChild(cancel);
  }

  scrim.addEventListener("click", act(() => {}));
  wrap.appendChild(scrim);
  wrap.appendChild(card);
  document.body.appendChild(wrap);
  document.addEventListener("keydown", onKey);
  activeIntentClose = close;
  viewport?.addEventListener("resize", fitViewport);
  viewport?.addEventListener("scroll", fitViewport);
  fitViewport();
  if (opt.directInvite || opt.startInInvite) {
    trackSheet("ask_invite_cta_clicked", {
      surface: opt.surface || "direct",
      has_place: Boolean(name),
      has_when: Boolean(opt.when || opt.eventDate),
      city: opt.city || "",
    });
    askWho();
    return;
  }
  try { (firstFocus || card.querySelector("button")).focus({ preventScroll: true }); } catch (e) {}
}
