"use client";
// "Send this guide to your group": the guest shares the guide with the people
// they are travelling with, through the sitewide share flow (openShareFlow ->
// shareOut), which canonicalizes the link to the production origin.
import { useCallback, useEffect, useRef, useState } from "react";
import { openShareFlow } from "../../../lib/shareFlow.js";

export default function ShareStay({ title }) {
  const [state, setState] = useState("idle");
  const timer = useRef(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const flash = useCallback((s) => {
    setState(s);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 2400);
  }, []);
  const onClick = useCallback(() => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    if (!url) return;
    const how = openShareFlow({ title, text: title, url }, () => flash("copied"));
    if (how === "failed") flash("manual");
  }, [title, flash]);
  return (
    <button type="button" className="wf-stay-share" onClick={onClick}>
      {state === "copied" ? "Link copied" : state === "manual" ? "Copy the link from the address bar" : "Send this guide to your group"}
    </button>
  );
}
