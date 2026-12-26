// lib/socialAutopost.js: the rules the social posting agent must pass before anything is posted.
//
// STATUS: SWITCHED OFF. DEFAULT_SETTINGS.mode is "off", no cron or scheduled task calls this
// file, and nothing here can reach the network. It only answers two questions: "may this item
// be posted to this account at this time?" and "did the post really go live?".
//
// PURE: no I/O, no env, no clock (pass `now`). scripts/test-social-autopost.mjs executes it.
// Plan, queue table and task text: docs/social-autopost/README.md.

import { siteHourFloat } from "./nowContext.js";

export const TZ = "America/New_York";
export const MODES = Object.freeze(["off", "draft", "live"]);
/** DRAFT ONLY. While this is false no setting can post publicly; changing it takes a reviewed code change. */
export const LIVE_UNLOCKED = false;

/** The only accounts the agent may ever touch. A different connected handle stops everything. */
export const ACCOUNTS = Object.freeze({
  instagram: { handle: "gowayfind.app", brandField: "instagramData", expected: "gowayfind.app", captionMax: 2200, maxHashtags: 5,
    live: /^https:\/\/(?:www\.)?instagram\.com\/(?:[\w.]+\/)?(?:reel|p)\/[\w-]{5,40}\/?(?:\?.*)?$/ },
  facebook: { handle: "GoWayfind page", brandField: "facebookData", expected: "478918782165084", captionMax: 5000, maxHashtags: 5,
    live: /^https:\/\/(?:www\.|m\.)?facebook\.com\/(?!tr\b)\S*\d{6,}\S*$/ },
  tiktok: { handle: "wayfind.app", brandField: "tiktokData", expected: "wayfind.app", captionMax: 2200, maxHashtags: 5,
    live: /^https:\/\/(?:www\.)?tiktok\.com\/@wayfind\.app\/(?:video|photo)\/\d{8,}(?:\?.*)?$/ },
});
export const METRICOOL_BRAND_ID = "6668336";

/** Content scope. Anything else (ads, partner offers, business pitches, politics, replies, DMs) is out. */
export const CATEGORIES = Object.freeze(["florida_story_reel", "florida_event_reel"]);

export const DEFAULT_SETTINGS = Object.freeze({
  mode: "off",
  accounts: Object.freeze({ instagram: "off", facebook: "off", tiktok: "off" }),
  windows: Object.freeze({ startHour: 9, endHour: 21 }),
  dailyCapPerNetwork: 1,
  weeklyItemCap: 1,
  minGapHours: 3,
  // Metricool stopped publishing after 20 posts in November 2026 ("account limit").
  monthlyPostCap: 20,
  // Slots left for the daily blog post job, so this agent can never starve it.
  reservedForBlogJob: 16,
  factMaxAgeHours: 48,
  subjectCooldownDays: 30,
  maxAttempts: 2,
  breakerFailures: 2,
});

const RELATIVE_DAY = /\b(?:today|tonight|tomorrow|this (?:mon|tues|wednes|thurs|fri|satur|sun)day|this week(?:end)?|next week(?:end)?)\b/i;
const DASHES = /[\u2012-\u2015]|\s-\s/;
const PRIVATE = /\b(?:sk-[A-Za-z0-9]{8,}|eyJ[A-Za-z0-9_-]{20,})|[\w.+-]+@[\w-]+\.[a-z]{2,}/i;
const HOUR = 3600e3;
const isHttps = (u) => { try { return new URL(String(u)).protocol === "https:"; } catch { return false; } };
const ms = (d) => { const t = Date.parse(d); return Number.isFinite(t) ? t : null; };
// The hour comes from lib/nowContext.js, the repo's one clock. Only the calendar day is read here.
const local = (t) => {
  const d = new Date(t);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  return { day, month: day.slice(0, 7), hour: Math.floor(siteHourFloat(d, TZ)) % 24 };
};

/** Same words with different emoji, spacing or hashtags still count as the same caption. */
export function captionFingerprint(text) {
  return String(text || "").toLowerCase().replace(/#[\w]+/g, " ").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
}
export const postKey = (item, network) => `${item.id}:${network}`;

/**
 * May this item go to this network? Returns { ok, reasons }. Every failed rule is listed,
 * and anything missing or unreadable is a "no".
 *
 * ctx = { now, settings, brand, history }
 *   brand    Metricool networksData read in the same run
 *   history  every known post on every network, whoever made it:
 *            { network, at, status: queued|submitted|live|failed|unknown, key?, assetSha?, caption?, subject? }
 */
export function evaluate(item, network, ctx = {}) {
  const no = [];
  const s = { ...DEFAULT_SETTINGS, ...(ctx.settings || {}) };
  const acct = Object.hasOwn(ACCOUNTS, network) ? ACCOUNTS[network] : null;
  const now = ms(ctx.now);
  const at = ms(item?.publish_at);
  if (!item || !item.id) return { ok: false, reasons: ["item_missing"] };
  if (!acct) return { ok: false, reasons: ["account_not_in_scope"] };
  if (now === null) return { ok: false, reasons: ["clock_missing"] };

  // 1. Switches
  if (!MODES.includes(s.mode) || s.mode === "off") no.push("agent_off");
  if (!["draft", "live"].includes(s.accounts?.[network])) no.push("account_off");
  if (!LIVE_UNLOCKED && (s.mode === "live" || s.accounts?.[network] === "live")) no.push("live_posting_locked");
  if (item.hold) no.push("item_on_hold");

  // 2. Right account, right kind of content
  if (!ctx.brand || String(ctx.brand[acct.brandField] || "") !== acct.expected) no.push("connected_account_mismatch");
  if (!CATEGORIES.includes(item.category)) no.push("category_not_in_scope");
  if (item.state !== "Florida") no.push("not_florida");

  // 3. Finished files
  const a = item.assets?.[network];
  if (!a || !isHttps(a.url)) no.push("video_missing");
  else {
    if (!/^[a-f0-9]{64}$/.test(String(a.sha256 || ""))) no.push("video_fingerprint_missing");
    if (a.width !== 1080 || a.height !== 1920) no.push("video_not_1080x1920");
    if (!(a.seconds >= 5 && a.seconds <= 90)) no.push("video_length");
    if (!(a.bytes > 0 && a.bytes <= 100e6)) no.push("video_size");
    if (a.verified_live_url !== true) no.push("video_url_not_checked");
  }
  if (!isHttps(item.cover_url)) no.push("cover_missing");
  if (!item.voice_checked_at) no.push("voice_not_transcribed");

  // 4. Caption
  const cap = String(item.captions?.[network] || "").trim();
  if (!cap) no.push("caption_missing");
  else {
    if (cap.length > acct.captionMax) no.push("caption_too_long");
    if (DASHES.test(cap)) no.push("caption_has_dash");
    if (PRIVATE.test(cap)) no.push("caption_has_private_data");
    const tags = cap.match(/#\w+/g) || [];
    if (tags.length > acct.maxHashtags) no.push("too_many_hashtags");
    if (!tags.includes("#GoWayFindit")) no.push("brand_hashtag_missing");
    if (/WHO TO TAG/i.test(cap)) no.push("caption_has_internal_notes");
  }
  if (item.ai_voice && item.ai_label !== true) no.push("ai_label_missing");
  if ((item.collaborators || []).some((c) => c.approved !== true)) no.push("collaborator_not_approved");

  // 5. Time
  if (at === null) no.push("publish_time_missing");
  else {
    if (at < now + 5 * 60e3) no.push("publish_time_passed");
    if (at > now + 14 * 24 * HOUR) no.push("publish_time_too_far");
    const h = local(at).hour;
    if (h < s.windows.startHour || h >= s.windows.endHour) no.push("outside_posting_hours");
    const exp = item.expires_at ? ms(item.expires_at) : null;
    if (item.expires_at && exp === null) no.push("expiry_unreadable");
    if (exp !== null && at >= exp) no.push("content_expired");
    const dated = item.category === "florida_event_reel" || RELATIVE_DAY.test(`${cap} ${item.script || ""}`);
    if (dated && !item.expires_at) no.push("dated_content_without_expiry");
  }

  // 6. Facts: each claim needs a source page, read recently
  if (!Array.isArray(item.facts) || !item.facts.length) no.push("facts_missing");
  else for (const f of item.facts) {
    const c = ms(f.checked_at);
    if (!f.claim || !isHttps(f.source_url) || f.verdict !== "confirmed") { no.push("fact_not_confirmed"); break; }
    if (c === null || c > now || (at ?? now) - c > s.factMaxAgeHours * HOUR) { no.push("fact_check_stale"); break; }
  }

  // 7. Rights: every picture, clip, voice and song, for this network by name
  const covers = (r) => Array.isArray(r?.networks) && r.networks.includes(network) && r.commercial_ok === true && !!r.basis && !!r.proof;
  if (!Array.isArray(item.media_rights) || !item.media_rights.length || !item.media_rights.every(covers)) no.push("media_rights_not_cleared");
  if (!item.music) no.push("music_record_missing");
  else if (item.music.track !== "none" && !(item.music.track && item.music.source && covers(item.music))) no.push("music_not_cleared_for_network");
  if (item.ai_voice && !covers(item.voice_rights)) no.push("voice_rights_not_cleared");

  // 8. Duplicates and limits
  if (!Array.isArray(ctx.history)) no.push("history_unavailable");
  else {
    const active = ctx.history.filter((p) => p.status !== "failed");
    const here = active.filter((p) => p.network === network);
    const key = postKey(item, network);
    if (here.some((p) => p.key === key)) no.push("already_posted_or_queued");
    if (a?.sha256 && here.some((p) => p.assetSha === a.sha256)) no.push("same_video_already_used");
    const fp = captionFingerprint(cap);
    if (fp && here.some((p) => captionFingerprint(p.caption) === fp)) no.push("same_caption_already_used");
    if (at !== null) {
      const near = (p, h) => Math.abs(ms(p.at) - at) < h * HOUR;
      if (here.some((p) => item.subject && p.subject === item.subject && near(p, s.subjectCooldownDays * 24))) no.push("subject_posted_recently");
      if (here.some((p) => near(p, s.minGapHours))) no.push("too_close_to_another_post");
      const d = local(at);
      if (here.filter((p) => p.agent && local(ms(p.at)).day === d.day).length >= s.dailyCapPerNetwork) no.push("daily_cap");
      const others = new Set(active.filter((p) => p.agent && p.key && Math.abs(ms(p.at) - at) < 7 * 24 * HOUR).map((p) => p.key.split(":")[0]).filter((id) => id !== item.id));
      if (others.size >= s.weeklyItemCap) no.push("weekly_cap");
      if (!quota(item, ctx.history, at, s).fits) no.push("monthly_limit_reached");
    }
    if (here.some((p) => p.key === key && p.status === "unknown")) no.push("earlier_attempt_unresolved");
    const last = ctx.history.filter((p) => p.network === network && p.agent).sort((x, y) => ms(y.at) - ms(x.at)).slice(0, s.breakerFailures);
    if (last.length === s.breakerFailures && last.every((p) => p.status === "failed")) no.push("paused_after_repeated_failures");
  }
  return { ok: no.length === 0, reasons: [...new Set(no)] };
}

/**
 * Room left under Metricool's shared monthly limit. Counts every account the item still needs, so
 * an item goes out everywhere or nowhere, and always leaves the blog job its slots.
 */
export function quota(item, history, at, settings = DEFAULT_SETTINGS) {
  const active = history.filter((p) => p.status !== "failed");
  const month = active.filter((p) => local(ms(p.at)).month === local(at).month);
  const needed = Object.keys(ACCOUNTS).filter((n) => item.assets?.[n] && !active.some((p) => p.key === postKey(item, n))).length;
  const reserved = Math.max(0, settings.reservedForBlogJob - month.filter((p) => p.blogJob).length);
  return { used: month.length, needed, reserved, cap: settings.monthlyPostCap, fits: month.length + needed + reserved <= settings.monthlyPostCap };
}

/** The exact Metricool request. Throws unless evaluate() said yes, so a caller cannot skip the rules. */
export function buildMetricoolPost(item, network, ctx) {
  const v = evaluate(item, network, ctx);
  if (!v.ok) throw new Error(`refused ${postKey(item, network)}: ${v.reasons.join(", ")}`);
  const mode = LIVE_UNLOCKED && ctx.settings.mode === "live" && ctx.settings.accounts[network] === "live" ? "live" : "draft";
  const data = {
    instagram: { instagramData: { type: "REEL", showReelOnFeed: true, isAiGenerated: !!item.ai_voice, collaborators: (item.collaborators || []).map((c) => ({ username: c.username, deleted: false })) } },
    facebook: { facebookData: { type: "REEL" } },
    tiktok: { tiktokData: { title: item.title, privacyOption: "PUBLIC_TO_EVERYONE", autoAddMusic: false, isAigc: !!item.ai_voice } },
  }[network];
  return {
    key: postKey(item, network), blogId: METRICOOL_BRAND_ID, date: item.publish_at,
    // Two locks on a draft: it is a draft, and it would not publish by itself if someone undrafted it.
    info: { autoPublish: mode === "live", draft: mode === "draft", providers: [{ network }], text: item.captions[network].trim(), media: [item.assets[network].url], videoThumbnailUrl: item.cover_url, firstCommentText: item.first_comments?.[network] || "", shortener: false, ...data },
  };
}

/** "live" needs the platform's own link on our own account. A scheduler saying "published" is not enough. */
export function confirmLive(network, provider) {
  const url = String(provider?.publicUrl || "");
  if (provider?.status === "ERROR") return { status: "failed", url: null, reason: provider.detailedStatus || "error" };
  if (provider?.status === "PUBLISHED" && ACCOUNTS[network]?.live.test(url)) return { status: "live", url };
  if (provider?.status === "PUBLISHED") return { status: "unknown", url: null, reason: "published_without_platform_link" };
  return { status: "submitted", url: null };
}

/** After a failed or silent call: look first, never resend blind. */
export function nextStep({ attempts = 0, outcome, foundInScheduler, errorText = "" }, settings = DEFAULT_SETTINGS) {
  if (foundInScheduler === null || foundInScheduler === undefined) return { action: "hold", reason: "cannot_read_scheduler" };
  if (foundInScheduler) return { action: "adopt", reason: "already_there" };
  if (outcome === "timeout" || outcome === "transient") {
    return attempts < settings.maxAttempts ? { action: "retry", reason: outcome } : { action: "hold", reason: "attempts_used" };
  }
  if (/limit/i.test(errorText)) return { action: "pause_network", reason: "account_limit" };
  if (/auth|token|permission|reconnect|expired/i.test(errorText)) return { action: "pause_network", reason: "login_or_permission" };
  return { action: "hold", reason: "rejected" };
}
