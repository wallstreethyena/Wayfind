// lib/videoEmbed.js — pure + shared (server AND client). Given a creator video,
// return the OFFICIAL embed iframe URL by id, or null when the platform has no
// tokenless embeddable-by-id surface. "Embeddable" means an official iframe is
// available; it does not promise that the provider will play media inline.
// Instagram can render only a native "Watch on Instagram" handoff for a post.
// Facebook /share/r/ reels return null on
// purpose: they carry no video id and have no clean tokenless embed, so they are
// treated as a normal external social link, never marked up or framed as a video.
// v6.95: X (Twitter) falls through to the same null for the same reason — no
// tokenless embeddable-by-id player, so an X find opens externally exactly
// like Facebook does. (X's real profile PHOTO is fetchable — see
// app/api/creator-avatar/route.js — this is specifically about video embeds.)
import { INSTAGRAM_INLINE } from "./instagramEmbedVerdicts.js";
import { ownedReelSrc } from "./ownedReelFiles.js";
export { ownedReelSrc };

// Owner 2026-11-20: "I want all of these to play inside gowayfind. Do not send
// the user to Instagram." Instagram's embed for some posts carries no video,
// only a "Watch on Instagram" link out. Only posts whose embed was verified to
// play here (scripts/classify-instagram-embeds.mjs) get a player; a handoff or
// unchecked post gets none, so every surface that asks isEmbeddable() hides its
// play button instead of offering a door to Instagram.
const IG_INLINE = new Set(INSTAGRAM_INLINE.split(" ").filter(Boolean));
export function instagramPlaysInWayfind(shortcode) {
  return IG_INLINE.has(String(shortcode || ""));
}

export function embedSrc(platform, url) {
  try {
    const u = String(url || "");
    if (platform === "tiktok") {
      const m = u.match(/\/video\/(\d+)/);
      return m ? `https://www.tiktok.com/player/v1/${m[1]}?autoplay=1&description=1&music_info=1` : null;
    }
    if (platform === "youtube") {
      const m = u.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/);
      return m ? `https://www.youtube-nocookie.com/embed/${m[1]}?autoplay=1` : null;
    }
    if (platform === "instagram") {
      const m = u.match(/instagram\.com\/(reel|reels|p|tv)\/([\w-]+)/);
      if (!m) return null;
      if (!instagramPlaysInWayfind(m[2])) return null;
      // Keep /p/ as /p/: those URLs may be stills or carousels, and rewriting
      // one to /reel/ creates a broken player for a perfectly valid post.
      const kind = m[1] === "reels" ? "reel" : m[1];
      return `https://www.instagram.com/${kind}/${m[2]}/embed/`;
    }
  } catch (e) {}
  return null;
}

export function isEmbeddable(platform, url) {
  return !!(embedSrc(platform, url) || ownedReelSrc(platform, url));
}

// Instagram /p/ may contain photos, a carousel, or video. Only a known video
// format gets a play affordance, and only if its official embed is available.
// A Reel Wayfind made plays from our own file when Instagram offers no player.
export function creatorPostKind(platform, url) {
  if (ownedReelSrc(platform, url)) return "video";
  const src = embedSrc(platform, url);
  if (!src) return null;
  return src.startsWith("https://www.instagram.com/p/") ? "post" : "video";
}

export function isCreatorVideoPost(platform, url) {
  return creatorPostKind(platform, url) === "video";
}

export function creatorPostActionLabel(platform, url) {
  const kind = creatorPostKind(platform, url);
  if (!kind) return null;
  return kind === "post" ? "View post" : "Watch in Wayfind";
}
