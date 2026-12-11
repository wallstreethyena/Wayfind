"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation.js";

// Home owns its in-flow feedback controls. Keep the separate public-page
// widget and form outside its initial JavaScript budget.
const SiteFeedback = dynamic(() => import("./SiteFeedback"), { ssr: false });

export function shouldMountSiteFeedback(pathname) {
  if (typeof pathname !== "string" || !pathname) return false;
  const clean = pathname.split(/[?#]/, 1)[0].replace(/\/+$/, "") || "/";
  return clean !== "/" && clean !== "/index" && clean !== "/start";
}

export default function SiteFeedbackEntry() {
  const pathname = usePathname();
  // Vercel ISR prerenders force-static "/" with internal pathname "/index"
  // while the browser hydrates at "/", and middleware rewrites "/" -> "/start".
  // SiteFeedback is ssr:false anyway; gating on mount + excluding /index keeps
  // SSR and initial hydration byte-identical (null) across every route and
  // eliminates live React Error #418 on /?app=1 without loading the chunk on "/".
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  return mounted && shouldMountSiteFeedback(pathname) ? <SiteFeedback /> : null;
}
