"use client";

import { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation.js";
import CommunityFooter from "./CommunityFooter";
import { styleHtml } from "../../lib/styleHtml.js";
import { SITE_FEEDBACK_CSS as CSS, feedbackPathname, feedbackReservesSpace } from "./siteFeedbackDock.js";

// The route allowlist, the reserve-space rule and the dock CSS live in
// ./siteFeedbackDock.js so the layout can server-render the dock shell (and
// with it the phone column layout) without loading this module.
export { feedbackPathname };

// Exported separately so a guard renders the real shared form in its open
// state. It is a nonmodal panel: no backdrop, scroll lock, or focus trap.
export function SiteFeedbackPanel({ pathname, onClose, panelId = "wf-site-feedback-panel" }) {
  const path = feedbackPathname(pathname);
  if (!path) return null;
  return (
    <section id={panelId} role="region" aria-labelledby={panelId + "-title"} className="wf-site-feedback-panel" data-feedback-path={path}>
      <div className="wf-site-feedback-panel-head">
        <h2 id={panelId + "-title"}>Share feedback</h2>
        <button type="button" className="wf-site-feedback-close" aria-label="Close feedback" onClick={onClose}>×</button>
      </div>
      <CommunityFooter compact initialOpen hideTrigger path={path} onClose={onClose} />
    </section>
  );
}

function FeedbackControl({ pathname }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const panelId = useId();
  const reservesSpace = feedbackReservesSpace(pathname);
  function closeFeedback() {
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  }
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event) => {
      if (event.key === "Escape") { event.preventDefault(); closeFeedback(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);
  return <>
    <style dangerouslySetInnerHTML={styleHtml(CSS)} />
    <div className="wf-site-feedback-dock">
      <button ref={triggerRef} type="button" className={"wf-site-feedback-trigger" + (reservesSpace ? " wf-site-feedback-doc" : "")} aria-expanded={open} aria-controls={panelId} onClick={() => open ? closeFeedback() : setOpen(true)} style={open ? { visibility: "hidden" } : undefined}>Feedback</button>
    </div>
    {open && <SiteFeedbackPanel pathname={pathname} panelId={panelId} onClose={closeFeedback} />}
  </>;
}

export default function SiteFeedback() {
  const pathname = feedbackPathname(usePathname());
  // The key discards the prior page's open panel/draft on navigation. The
  // form aborts its request on unmount; no old path leaks into a new page.
  return pathname ? <FeedbackControl key={pathname} pathname={pathname} /> : null;
}
