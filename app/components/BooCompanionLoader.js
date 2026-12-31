"use client";
// next/dynamic with ssr:false is only legal in a Client Component, and
// app/layout.js is a Server Component, so the lazy boundary lives here.
// BooCompanion lands in its own chunk and never touches the route bundle.
// Route-gating + post-load idle deferral keep the ~110 KB companion chunk off
// initial hydration/TBT and off routes where the companion never mounts.
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation.js";
import { siteTodayStr } from "../../lib/siteTime.js";
import { safeSessionStorage } from "../../lib/safeStorage.js";
import { chatbotMounted, companionHidden, pickCharacter, wayfindHostsChat } from "./companionCharacter.js";
import { openWayfindPlanner } from "../../lib/plannerCompanionBridge.js";

const BooCompanion = dynamic(() => import("./BooCompanion"), { ssr: false });

const RESERVED_PATHS = ["/api", "/go", "/oauth", "/embed", "/share", "/group-plans", "/trips", "/partners", "/bell-estates"];
const DEFER_MS = 3200;
const INTERACT_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart"];
const OPEN_EVENTS = ["wf:boo-open", "wf:santa-open"];

function isReserved(p) {
  const path = String(p || "/").split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  return RESERVED_PATHS.some((r) => path === r || path.startsWith(r + "/"));
}

function previewSantaActive() {
  try {
    if (typeof window === "undefined") return false;
    if (new URLSearchParams(window.location.search).get("companion") === "santa") return true;
    return safeSessionStorage().getItem("wf_companion_preview") === "santa";
  } catch {
    return false;
  }
}

export default function BooCompanionLoader() {
  const pathname = usePathname() || "/";
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (mounted || typeof window === "undefined") return undefined;
    let cancelled = false;
    let timerId = null;
    let idleId = null;

    const cleanup = () => {
      if (timerId !== null) { clearTimeout(timerId); timerId = null; }
      if (idleId !== null && typeof window.cancelIdleCallback === "function") { window.cancelIdleCallback(idleId); idleId = null; }
      window.removeEventListener("load", arm);
      for (const ev of INTERACT_EVENTS) window.removeEventListener(ev, onInteract, true);
      for (const ev of OPEN_EVENTS) window.removeEventListener(ev, onOpenEvent);
    };

    const mountNow = () => {
      if (cancelled) return;
      cleanup();
      setMounted(true);
    };

    const preview = previewSantaActive();
    const onOpenEvent = (event) => {
      if (cancelled) return;
      const type = event && event.type;
      const detail = event && event.detail;
      // Wayfind's chat has no floating character: the same buttons open the planner chat, and the companion chunk
      // is never downloaded.
      if (!preview && wayfindHostsChat(siteTodayStr())) {
        const prompt = detail && typeof detail.prompt === "string" ? detail.prompt.slice(0, 300) : "";
        openWayfindPlanner({ surface: "page_button", voice: "wayfind", pathname, ...(prompt ? { prompt } : {}) });
        return;
      }
      mountNow();
      // Replay the explicit open event once the lazy companion chunk resolves and attaches.
      if (type) {
        import("./BooCompanion").then(() => {
          setTimeout(() => {
            try { window.dispatchEvent(new CustomEvent(type, { detail })); } catch {}
          }, 60);
        }, () => {});
      }
    };

    for (const ev of OPEN_EVENTS) window.addEventListener(ev, onOpenEvent);

    const today = siteTodayStr();
    const character = preview ? "santa" : pickCharacter(pathname, today);
    const eligible = chatbotMounted({
      siteDate: today,
      path: pathname,
      character,
      hidden: companionHidden(safeSessionStorage(), character),
      reserved: isReserved(pathname),
    });

    const onInteract = () => {
      if (cancelled) return;
      cleanup();
      if (typeof window.requestIdleCallback === "function") {
        idleId = window.requestIdleCallback(mountNow, { timeout: 1200 });
      } else {
        timerId = setTimeout(mountNow, 80);
      }
    };

    const arm = () => {
      if (cancelled || timerId !== null) return;
      timerId = setTimeout(() => {
        timerId = null;
        if (cancelled) return;
        if (typeof window.requestIdleCallback === "function") {
          idleId = window.requestIdleCallback(mountNow, { timeout: 1500 });
        } else {
          mountNow();
        }
      }, DEFER_MS);
    };

    if (eligible) {
      for (const ev of INTERACT_EVENTS) {
        window.addEventListener(ev, onInteract, { once: true, passive: true, capture: true });
      }
      if (document.readyState === "complete") arm();
      else window.addEventListener("load", arm, { once: true });
    }

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [pathname, mounted]);

  return mounted ? <BooCompanion /> : null;
}
