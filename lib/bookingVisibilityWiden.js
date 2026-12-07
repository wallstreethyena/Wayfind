// Places already carrying a reservation platform URL in repo data. Widening
// the booking agent allowlist is a separate decision: this list does not
// change who the agent may book. The committed platform link table is still
// the only restaurant the agent can reach.

export const RESERVE_PLATFORM_HOSTS = ["opentable.com", "resy.com", "exploretock.com", "sevenrooms.com"];

export function reservePlatformHost(url) {
  try {
    return new URL(String(url || "")).hostname.replace(/^www\./, "").toLowerCase();
  } catch (e) {
    return "";
  }
}

export function isReservePlatformUrl(url) {
  const host = reservePlatformHost(url);
  if (!host) return false;
  return RESERVE_PLATFORM_HOSTS.some((known) => host === known || host.endsWith("." + known));
}

/** Unique places with a reservation platform URL, excluding the current allowlist. */
export function widenCandidates(records, allowlist = []) {
  const skip = new Set((allowlist || []).map((id) => String(id || "").trim()).filter(Boolean));
  const seen = new Set();
  const out = [];
  for (const row of records || []) {
    const id = String((row && (row.id || row.place_id || row.placeId)) || "").trim();
    const url = String((row && (row.url || row.booking_url)) || "").trim();
    if (!id || skip.has(id) || seen.has(id) || !isReservePlatformUrl(url)) continue;
    seen.add(id);
    out.push({
      id,
      name: String((row && row.name) || "").trim(),
      url,
      host: reservePlatformHost(url),
    });
  }
  return out;
}
