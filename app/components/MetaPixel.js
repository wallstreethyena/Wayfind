"use client";
// app/components/MetaPixel.js — loads the Meta (Facebook / Instagram) pixel
// once, site-wide, the same way GoogleTags.js loads gtag.js.
//
// Jobs, in order:
//   1. Load fbevents.js and init the pixel (dataset "Wayfind Website"; the id
//      and its default live in lib/metaPixel.js).
//   2. Send PageView on App Router client navigations — the init snippet only
//      covers the first, hard-loaded page.
// Product events (Lead / ViewContent / AddToWishlist / CompleteRegistration)
// are forwarded from home.js's logEvent through lib/metaPixel.forwardToMeta.
//
// HOST GATE (2026-11-20): the init snippet runs only on gowayfind.com and its
// subdomains, so previews and localhost never send events; the no-JS pixel
// image renders only on the production deployment.
//
// NATIVE SHELL: no pixel at all. Same reasoning as GoogleTags: a third-party
// advertising pixel inside the iOS app is "tracking" under Apple's definition,
// and the app ships no ATT prompt. The gate sits BELOW every hook (hooks must
// never be conditional) and ABOVE the <Script> render.
import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { metaPixelId, trackMetaPageView, isMetaAllowedHost } from "../../lib/metaPixel";
import { isNative } from "../../lib/isNativeQuick";
import { isGroupPlanPath } from "../../lib/groupPlanPrivacy.js";

const INTERACTION_EVENTS = ["pointerdown", "keydown", "scroll", "touchstart"];
const PAID_CLICK_RE = /[?&](?:fbclid|gclid|gbraid|wbraid)=|[?&]utm_medium=(?:cpc|ppc|paid)(?:&|$)/i;
const POST_LOAD_FALLBACK_MS = 8500;

function isInnerElementScroll(ev) {
  if (!ev || ev.type !== "scroll" || !ev.target) return false;
  const t = ev.target;
  if (t === window) return false;
  if (typeof document === "undefined") return true;
  if (t !== document && t !== document.documentElement && t !== document.body) return true;
  const se = document.scrollingElement || document.documentElement;
  return ((window.pageYOffset || 0) || (se ? se.scrollTop || 0 : 0) || (document.body ? document.body.scrollTop || 0 : 0)) <= 8;
}

export default function MetaPixel() {
  const pathname = usePathname();
  const firstRun = useRef(true);
  const [loadRemote, setLoadRemote] = useState(false);
  const id = metaPixelId();

  // Keep the fbq queue stub immediate and lossless on production hosts, while
  // deferring the remote fbevents.js download past initial paint/TTI unless
  // paid-ad params are present, the visitor interacts, or the post-load quiet
  // fallback elapses.
  useEffect(() => {
    if (isNative() || isGroupPlanPath(pathname) || !id || typeof window === "undefined") return;
    if (!isMetaAllowedHost(window.location && window.location.hostname)) return;
    try {
      if (!window.fbq) {
        const stub = function () {
          if (stub.callMethod) stub.callMethod.apply(stub, arguments);
          else stub.queue.push(arguments);
        };
        if (!window._fbq) window._fbq = stub;
        stub.push = stub;
        stub.loaded = true;
        stub.version = "2.0";
        stub.queue = [];
        stub._wfStub = 1;
        stub._wfInited = 1;
        window.fbq = stub;
        stub("init", id);
        stub("track", "PageView");
      }
    } catch (e) {}

    if (loadRemote) return;
    if (PAID_CLICK_RE.test(window.location && window.location.search ? window.location.search : "")) {
      setLoadRemote(true);
      return;
    }
    let fired = false;
    let timerId = null;
    const cleanup = () => {
      if (timerId !== null) { clearTimeout(timerId); timerId = null; }
      window.removeEventListener("load", armTimer);
      window.removeEventListener("wheel", trigger, true);
      for (const ev of INTERACTION_EVENTS) window.removeEventListener(ev, trigger, true);
    };
    const trigger = (ev) => {
      if (fired) return;
      if (isInnerElementScroll(ev)) {
        window.addEventListener("scroll", trigger, { once: true, passive: true, capture: true });
        return;
      }
      fired = true;
      cleanup();
      setLoadRemote(true);
    };
    const armTimer = () => {
      if (fired || timerId !== null) return;
      timerId = setTimeout(trigger, POST_LOAD_FALLBACK_MS);
    };
    window.addEventListener("wheel", trigger, { once: true, passive: true, capture: true });
    for (const ev of INTERACTION_EVENTS) {
      window.addEventListener(ev, trigger, { once: true, passive: true, capture: true });
    }
    if (typeof document !== "undefined" && document.readyState === "complete") {
      armTimer();
    } else {
      window.addEventListener("load", armTimer, { once: true });
    }
    return cleanup;
  }, [loadRemote, pathname, id]);

  useEffect(() => {
    if (isGroupPlanPath(pathname)) return;
    if (firstRun.current) { firstRun.current = false; return; }
    setLoadRemote(true);
    try { trackMetaPageView(pathname); } catch (e) {}
  }, [pathname]);

  if (isNative()) return null;
  if (isGroupPlanPath(pathname)) return null;
  if (!id) return null;

  return (
    <>
      {loadRemote ? (
        <Script id="meta-pixel-init" strategy="lazyOnload">
          {`
            try { (function(){
            if (!/(^|\.)gowayfind\.com$/i.test(String(location.hostname || ""))) return;
            !function(f,b,e,v,n,t,s){if(f.fbq&&!f.fbq._wfStub)return;n=f.fbq||(f.fbq=function(){n.callMethod?
            n.callMethod.apply(n,arguments):n.queue.push(arguments)});
            if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
            n.queue=n.queue||[];n._wfStub=0;t=b.createElement(e);t.async=!0;
            t.src=v;t.onerror=function(){};
            (b.head||b.documentElement).appendChild(t)}(window, document,'script',
            'https://connect.facebook.net/en_US/fbevents.js');
            if(!window.fbq||!window.fbq._wfInited){fbq('init', '${id}');fbq('track', 'PageView');if(window.fbq)window.fbq._wfInited=1;}
            })(); } catch(e) {}
          `}
        </Script>
      ) : null}
      {process.env.NEXT_PUBLIC_VERCEL_ENV === "production" ? (
      <noscript>
        <img
          height="1"
          width="1"
          style={{ display: "none" }}
          alt=""
          src={`https://www.facebook.com/tr?id=${id}&ev=PageView&noscript=1`}
        />
      </noscript>
      ) : null}
    </>
  );
}
