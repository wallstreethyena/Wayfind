// lib/ownedReelFiles.js: Wayfind's own Reels that play from our own file.
//
// Instagram's embed gives no player for a Reel that carries a licensed song
// (lib/instagramEmbedVerdicts.js records it as a handoff). For a creator's Reel
// that means no player on Wayfind. A Reel that Wayfind made is ours, so the
// finished file (without the Instagram song) ships in public/videos and plays
// here. Only @gowayfind.app posts belong in this list: never copy a creator's
// video. Guard: scripts/test-instagram-plays-in-wayfind.mjs.
export const OWNED_REEL_FILES = Object.freeze({
  // Bern's Steak House story, posted 2026-12-25.
  DhZTi6quv4Z: "/videos/berns-steak-house-story.mp4",
});

export function ownedReelSrc(platform, url) {
  if (platform !== "instagram") return null;
  const m = String(url || "").match(/instagram\.com\/(?:reel|reels|p|tv)\/([\w-]+)/);
  return m && Object.hasOwn(OWNED_REEL_FILES, m[1]) ? OWNED_REEL_FILES[m[1]] : null;
}
