#!/usr/bin/env node
// scripts/test-instagram-plays-in-wayfind.mjs — creator posts never send a visitor to Instagram.
//
// Owner 2026-11-20 (on an event page's creator post that opened Instagram):
// "I want all of these to play inside gowayfind. Do not send the user to
// Instagram. I need this fixed globally."
//
// Root cause: Instagram's official embed for some reels carries no video, only
// a "Watch on Instagram" link out, but lib/videoEmbed.js treated every reel URL
// as playable, so every surface showed a play button whose player was a door
// to Instagram. Now only posts verified to play (scripts/classify-instagram-embeds.mjs)
// get a player. This guard locks:
//   1. the classifier reads Instagram's embed page correctly (fixtures, with a
//      login-wall control that must record nothing);
//   2. every Instagram post in the source has a verdict, so a new post cannot
//      ship unchecked (run the classifier when this fails);
//   3. embedSrc() gives a player to exactly the verified posts (calls, not greps);
//   4. playback surfaces gate their controls using the shared eligibility rule,
//      and the Disney food posts carry no link out to Instagram.
import { existsSync, readFileSync, statSync } from "node:fs";
import { collectShortcodes, verdictFromEmbedHtml } from "./classify-instagram-embeds.mjs";
import { creatorPostActionLabel, creatorPostKind, embedSrc, isCreatorVideoPost, isEmbeddable, instagramPlaysInWayfind } from "../lib/videoEmbed.js";
import { INSTAGRAM_INLINE, INSTAGRAM_HANDOFF } from "../lib/instagramEmbedVerdicts.js";
import { OWNED_REEL_FILES, ownedReelSrc } from "../lib/ownedReelFiles.js";
import { __CURATED_FOR_CODEGEN__ } from "../lib/creatorVideos.js";

let pass = 0;
const fails = [];
const ok = (c, m) => { if (c) pass++; else fails.push(m); };
const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
const read = (p) => strip(readFileSync(new URL("../" + p, import.meta.url), "utf8"));

// 1. Classifier on fixtures shaped like Instagram's two embed pages.
const shell = (code, body) => `<html><div class="EmbeddedMedia" data-code="${code}">${body}</div></html>`;
ok(verdictFromEmbedHtml(shell("AAA111", '"video_url":"https://x/v.mp4"'), "AAA111") === "inline", "an embed carrying the video is inline");
ok(verdictFromEmbedHtml(shell("BBB222", "<a>Play</a><span>Watch on Instagram</span>"), "BBB222") === "handoff", "an embed with only Watch on Instagram is a handoff");
ok(verdictFromEmbedHtml(shell("CCC333", '<img class="EmbeddedMediaImage">'), "CCC333") === "inline", "a photo post is viewable inline");
ok(verdictFromEmbedHtml("<html>Log in to Instagram Watch on Instagram</html>", "DDD444") === null, "a login wall or other page records nothing (control)");
ok(verdictFromEmbedHtml(shell("EEE555", "Watch on Instagram"), "FFF666") === null, "another post's embed records nothing (control)");

// 2. Every Instagram post in the source has exactly one verdict.
const inline = new Set(INSTAGRAM_INLINE.split(" ").filter(Boolean));
const handoff = new Set(INSTAGRAM_HANDOFF.split(" ").filter(Boolean));
const codes = [...collectShortcodes().keys()];
const missing = codes.filter((c) => !inline.has(c) && !handoff.has(c));
ok(codes.length > 400, `the source was actually scanned (${codes.length} Instagram posts)`);
ok(missing.length === 0, `every Instagram post has a verdict; run node scripts/classify-instagram-embeds.mjs for: ${missing.slice(0, 10).join(" ")}`);
ok(![...inline].some((c) => handoff.has(c)), "no post is recorded both ways");

// 3. Players exactly where Instagram plays the post (calls the real function).
const wrong = [];
for (const c of inline) {
  const reel = `https://www.instagram.com/reel/${c}/`;
  const post = `https://www.instagram.com/p/${c}/`;
  if (embedSrc("instagram", reel) !== reel + "embed/" || embedSrc("instagram", post) !== post + "embed/" ||
      !isCreatorVideoPost("instagram", reel) || creatorPostKind("instagram", post) !== "post" ||
      creatorPostActionLabel("instagram", reel) !== "Watch in Wayfind" ||
      creatorPostActionLabel("instagram", post) !== "View post") wrong.push(c);
}
for (const c of handoff) {
  if (ownedReelSrc("instagram", `https://www.instagram.com/reel/${c}/`)) continue; // 3b below
  for (const type of ["reel", "p"]) {
    const url = `https://www.instagram.com/${type}/${c}/`;
    if (embedSrc("instagram", url) !== null || isEmbeddable("instagram", url) ||
        isCreatorVideoPost("instagram", url) || creatorPostActionLabel("instagram", url) !== null) wrong.push(c);
  }
}
ok(wrong.length === 0, `embed and action kind match every verdict (${inline.size} play here, ${handoff.size} Instagram only links out): ${wrong.slice(0, 8).join(" ")}`);
ok(!instagramPlaysInWayfind("NOTCHECKED1") && embedSrc("instagram", "https://www.instagram.com/reel/NOTCHECKED1/") === null, "an unchecked post gets no player (fail closed)");
ok(handoff.has("DfN3Hxph0jD") && embedSrc("instagram", "https://www.instagram.com/reel/DfN3Hxph0jD/") === null, "the owner's reported Robert's Christmas Wonderland reel gets no player");
ok(Boolean(embedSrc("tiktok", "https://www.tiktok.com/@a/video/6718335390845095173")), "TikTok still plays (control)");

// 3b. A Reel Wayfind made may play from our own file, and only one we made.
const ownedCodes = Object.keys(OWNED_REEL_FILES);
for (const c of ownedCodes) {
  const url = `https://www.instagram.com/reel/${c}/`;
  const file = new URL("../public" + OWNED_REEL_FILES[c], import.meta.url);
  const posts = __CURATED_FOR_CODEGEN__.flatMap((e) => e.videos || []).filter((v) => String(v.url).includes(c));
  ok(/^\/videos\/[\w-]+\.mp4$/.test(OWNED_REEL_FILES[c]) && existsSync(file) && statSync(file).size > 100000, `${c}: its own file is in public/videos`);
  ok(posts.length > 0 && posts.every((v) => v.creator === "gowayfind.app"), `${c}: only a @gowayfind.app Reel may play from our file`);
  ok(isEmbeddable("instagram", url) && creatorPostKind("instagram", url) === "video" && creatorPostActionLabel("instagram", url) === "Watch in Wayfind" && embedSrc("instagram", url) === null, `${c}: offers Watch in Wayfind without Instagram's embed`);
}
ok(ownedCodes.length > 0 && ownedReelSrc("instagram", "https://www.instagram.com/reel/DfN3Hxph0jD/") === null && ownedReelSrc("tiktok", `https://x/reel/${ownedCodes[0]}/`) === null, "a creator's handoff Reel gets no copied file (control)");
ok(/<video src=\{ownedSrc\}[^>]*controls[^>]*playsInline/.test(read("app/components/CreatorVideoPlayer.js")), "the player shows our file in a video element with controls");

// 4. Playback surfaces filter, and the Disney guide never links out.
const surfaces = {
  "app/florida-events/[slug]/page.js": /eventSocialPosts\(e\.event_id\)\s*\|\|\s*\[\]\)\.filter\(\(post\) => isEmbeddable\(post\.platform, post\.url\)\)/,
  "app/christmas-in-florida/page.js": /\(allPosts \|\| \[\]\)\.filter\(\(post\) => isEmbeddable\(post\.platform, post\.url\)\)/,
  // Guides show creator posts only through the shared rail (check-guide-standard rule 4).
  "app/components/CreatorPostRail.js": /posts\.filter\(\(post\) => isEmbeddable\("instagram", post\.url\)\)/,
  "app/components/sheets/Detail.js": /const posts = creatorVideosFor\(detail, locName\)\.map\(\(post\) => \(\{ post, actionLabel: creatorPostActionLabel\(post\.platform, post\.url\) \}\)\);\s*const cvs = posts\.filter\(\(\{ actionLabel \}\) => actionLabel\);[\s\S]*?\{cvs\.map\(/,
  "app/components/CreatorVideoAction.js": /const actionLabel = creatorPostActionLabel\(platform, safeUrl\(url\)\);\s*if \(!actionLabel\) return null;/,
  "app/components/VideoFacade.js": /const kind = creatorPostKind\(platform, url\);\s*if \(!kind\) return null;/,
};
for (const [file, re] of Object.entries(surfaces)) ok(re.test(read(file)), `${file} only offers media actions for posts that open inside Wayfind`);
const foodPost = read("app/components/CreatorPostRail.js") + read("app/components/CheckedCreatorPost.js") + read("app/guides/disney-world-holiday-food-guide-2026/FoodStop.js");
ok(!/<a\b[^>]*post\.url/.test(foodPost) && !/<a\b/.test(read("app/components/CreatorPostRail.js") + read("app/components/CheckedCreatorPost.js")), "guide creator posts (Disney food guide) carry no link out to Instagram");
ok(/<a\b/.test('<a href="x">'), "anchor probe detects a link (positive control)");

if (fails.length) { console.error("test-instagram-plays-in-wayfind: FAIL\n  - " + fails.join("\n  - ")); process.exit(1); }
console.log(`test-instagram-plays-in-wayfind: OK — ${pass} assertions; ${codes.length} Instagram posts in source, ${inline.size} play in Wayfind, ${handoff.size} Instagram handoffs offer no playback, ${Object.keys(surfaces).length} surfaces gated`);
