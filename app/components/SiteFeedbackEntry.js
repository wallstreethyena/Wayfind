"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation.js";
import { FeedbackDockShell, feedbackPathname } from "./siteFeedbackDock.js";

// While the control's code loads, the inert shell keeps the dock (and the phone
// column layout it switches on) exactly where the control will be.
function LoadingShell() {
  return <FeedbackDockShell path={feedbackPathname(usePathname())} />;
}

// Home owns its in-flow feedback controls. Keep the separate public-page
// widget and form outside its initial JavaScript budget.
const SiteFeedback = dynamic(() => import("./SiteFeedback"), { ssr: false, loading: LoadingShell });

export function shouldMountSiteFeedback(pathname) {
  if (typeof pathname !== "string" || !pathname) return false;
  const clean = pathname.split(/[?#]/, 1)[0].replace(/\/+$/, "") || "/";
  return clean !== "/" && clean !== "/index" && clean !== "/start";
}

export default function SiteFeedbackEntry() {
  const pathname = usePathname();
  // Vercel ISR prerenders force-static "/" with internal pathname "/index"
  // while the browser hydrates at "/", and middleware rewrites "/" -> "/start".
  // Every one of those reads as "no control" here, on the server and in the
  // browser alike, so SSR and the first client render stay byte-identical (no
  // React Error #418).
  //
  // On the public document routes the server renders the dock SHELL (2026-12-26,
  // ./siteFeedbackDock.js): the phone column layout is in the first paint, not
  // switched on ~5 s later when the control loads. That late switch re-laid out
  // the whole page, re-timed LCP and could jump a scrolling reader to the top.
  // The real control still loads only after mount, outside the first JS.
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  if (!shouldMountSiteFeedback(pathname)) return null;
  if (!mounted) return <FeedbackDockShell path={feedbackPathname(pathname)} />;
  return <SiteFeedback />;
}
