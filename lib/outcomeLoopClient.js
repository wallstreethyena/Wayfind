// Browser half of the outcome loop. Impressions only, and only when
// outcome_loop is exactly true. The network call is fire-and-forget
// (sendBeacon, then fetch keepalive). It never throws, never retries, and
// never calls PostHog. Existing events keep their one capture; this file
// does not emit another one.
//
// If public.wf_recommendations is missing, /api/recs answers 204 and this
// caller ignores the response. The page does not wait on it.

import { deviceId } from "./deviceId.js";
import { REC_ID_RX, outcomeLoopOn, readOutcomeLoopVariant } from "./outcomeLoopFlags.js";

const TOP_N = 12;

function readDistinctId() {
  try {
    const ph = typeof window !== "undefined" ? window.posthog : null;
    const id = ph && typeof ph.get_distinct_id === "function" ? ph.get_distinct_id() : "";
    const s = String(id || "");
    if (!s || s.length > 200 || s.indexOf("@") >= 0) return null;
    return s;
  } catch (e) {
    return null;
  }
}

function readDevice() {
  try { return deviceId() || null; } catch (e) { return null; }
}

function partnerFromHref(href) {
  const s = String(href || "");
  if (s.indexOf("/api/") !== 0) return null;
  const m = /(?:^|[?&])provider=([a-z0-9_]{2,40})(?:&|$)/.exec(s);
  return m ? m[1] : null;
}

export function santaItems(data, itemType) {
  const cards = data && Array.isArray(data.cards) ? data.cards : [];
  const ids = data && Array.isArray(data.recommendedIds) ? data.recommendedIds : [];
  const rows = cards.length ? cards : ids.map((id) => ({ id }));
  const kind = itemType === "place" ? "place" : "event";
  const items = [];
  for (let i = 0; i < rows.length && items.length < TOP_N; i++) {
    const row = rows[i];
    const id = row && (row.id || row.sourceId);
    if (!id) continue;
    const partner = partnerFromHref(row && row.cta && row.cta.href);
    items.push({
      item_type: kind,
      item_id: String(id),
      rank: i + 1,
      cta_partner: partner,
    });
  }
  return items;
}

export function santaProvider(data) {
  const p = data && (data.provider || data.source);
  if (p === "claude" || p === "openai_failover" || p === "catalog") return p;
  if (data && data.source === "claude") return "claude";
  return "catalog";
}

function browserSend(body) {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon("/api/recs", blob)) return;
    }
  } catch (e) {}
  try {
    fetch("/api/recs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch (e) {}
}

// enabled: true forces a send (the caller already checked the flag).
// enabled: false never sends. Omitted uses the live flag, which is off
// unless PostHog says outcome_loop is exactly true.
export function sendImpressions(input, deps = {}) {
  try {
    if (deps.enabled === false) return { sent: false };
    if (deps.enabled !== true && !outcomeLoopOn()) return { sent: false };
    const recId = String(input && input.recId || "");
    if (!REC_ID_RX.test(recId)) return { sent: false };
    const list = Array.isArray(input && input.items) ? input.items : [];
    const events = [];
    for (let i = 0; i < list.length && events.length < TOP_N; i++) {
      const item = list[i];
      if (!item || item.item_id == null || item.item_id === "") continue;
      events.push({
        rec_id: recId,
        surface: input.surface,
        distinct_id: deps.distinctId !== undefined ? deps.distinctId : readDistinctId(),
        device_id: deps.deviceId !== undefined ? deps.deviceId : readDevice(),
        item_type: item.item_type,
        item_id: String(item.item_id),
        rank: item.rank,
        context: input.context || null,
        cta_partner: item.cta_partner || null,
        flag_variant: deps.variant !== undefined ? deps.variant : readOutcomeLoopVariant({
          posthog: typeof window !== "undefined" ? window.posthog : null,
          search: typeof window !== "undefined" ? window.location.search : "",
          hostname: typeof window !== "undefined" ? window.location.hostname : "",
        }),
      });
    }
    if (!events.length) return { sent: false };
    const body = JSON.stringify({ events });
    const send = typeof deps.send === "function" ? deps.send : browserSend;
    try { send(body); } catch (e) { return { sent: false }; }
    return { sent: true, count: events.length };
  } catch (e) {
    return { sent: false };
  }
}
