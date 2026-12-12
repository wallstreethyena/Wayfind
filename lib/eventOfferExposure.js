// A separate viewability denominator. Never forward a conversion, change an
// href or manufacture a click_id. Count a given visible button only once per
// page view and only its first subsequent tap. Compare event_offer_tapped
// with event_offer_seen grouped by admission, offer_role and seller_type.
const SELECTOR = [
  "[data-event-quick-action] a[data-event-primary-ticket]",
  "[data-event-quick-action] a[data-tampa-rnb-ticket]",
  "[data-event-nearby-picks] a.xm-buy[rel~=sponsored]",
].join(",");

export function watchEventOffers({ doc, Observer, admission, permitted, capture }) {
  if (typeof Observer !== "function") return;
  const seen = new Set();
  const tapped = new Set();
  const targets = new Map();
  const price = admission === "free" || admission === "paid" ? admission : "unknown";
  let observer;
  const cleanup = () => {
    observer?.disconnect();
    doc.removeEventListener("click", activate, true);
  };
  function record(name, link) {
    try {
      if (doc.visibilityState !== "visible" || !permitted()) return false;
      return !!capture(name, targets.get(link));
    } catch { return false; }
  }
  function activate(event) {
    const link = event.target?.closest?.("a");
    if (!seen.has(link) || tapped.has(link)) return;
    if (record("event_offer_tapped", link)) tapped.add(link);
  }
  function observe() {
    for (const link of targets.keys()) if (!seen.has(link)) observer.observe(link);
  }
  function onVisible() {
    if (doc.visibilityState === "visible") {
      observer.disconnect();
      observe();
    }
  }
  try {
    for (const link of doc.querySelectorAll(SELECTOR)) {
      targets.set(link, {
        admission: price,
        offer_role: link.closest("[data-event-nearby-picks]") ? "nearby" : "event",
        seller_type: link.getAttribute("data-event-primary-ticket") === "organizer" ? "organizer" : "partner",
      });
    }
    if (!targets.size) return;
    observer = new Observer(entries => {
      for (const { target, isIntersecting, intersectionRatio } of entries) {
        if (!isIntersecting || !(intersectionRatio >= 0.5) || seen.has(target) || !targets.has(target)) continue;
        if (record("event_offer_seen", target)) {
          seen.add(target);
          observer.unobserve(target);
        }
      }
    }, { threshold: 0.5 });
    observe();
    doc.addEventListener("click", activate, true);
    doc.addEventListener("visibilitychange", onVisible);
    return () => {
      cleanup();
      doc.removeEventListener("visibilitychange", onVisible);
    };
  } catch { cleanup(); }
}
