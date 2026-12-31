// lib/searchRecovery.js — tiny, zero-import, client-safe deterministic search
// recovery state classifier. Safe for app/home.js without pulling city tables
// or server search helpers into the "/" first-load bundle.

/**
 * Distinguishes deterministic empty / unsupported-location misses from
 * transient unavailable errors:
 *   - Deterministic empty ("zzzxqnotaplace123"): NO "Try again" loop,
 *     suppress unrelated below-fold tours, keep Recommend + Maps escape hatch.
 *   - Unsupported city ("Gastonia, NC"): NO "Try again", suppress unrelated
 *     below-fold tours, keep Maps escape hatch.
 *   - Transient unavailable / network error: keep "Try again" + Maps.
 */
export function searchRecoveryState(result, query = "") {
  const q = String(query || "").trim();
  if (!result || result.status === "unavailable") {
    return {
      kind: "unavailable",
      showRetry: Boolean(q),
      showMapsFallback: Boolean(q),
      showRecommend: false,
      suppressBelowFoldTours: false,
      message: "Search hit a snag. Give it another go, or try Maps.",
    };
  }
  if (result.reason === "unsupported_location") {
    return {
      kind: "unsupported_location",
      showRetry: false,
      showMapsFallback: Boolean(q),
      showRecommend: false,
      suppressBelowFoldTours: true,
      message: "We’re not in that city yet. Try another, or take a look in Maps.",
    };
  }
  if (result.status === "empty") {
    return {
      kind: "empty",
      showRetry: false,
      showMapsFallback: Boolean(q),
      showRecommend: Boolean(q),
      suppressBelowFoldTours: true,
      message: "Not on our curated list. Yet. Know something we should? Recommend it.",
    };
  }
  return {
    kind: "ok",
    showRetry: false,
    showMapsFallback: false,
    showRecommend: false,
    suppressBelowFoldTours: false,
    message: "",
  };
}
