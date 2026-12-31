"use client";

import { useState } from "react";
import { creatorPostKind, embedSrc, ownedReelSrc } from "../../lib/videoEmbed";

// Used by both inline facades and the modal. Mount only after a reader's tap.
// Loading an iframe is not evidence of playback; providers own availability.
export default function CreatorVideoPlayer({ platform, url, label, onLoad, showRetry = true }) {
  const ownedSrc = ownedReelSrc(platform, url);
  const src = embedSrc(platform, url);
  const isPost = creatorPostKind(platform, url) === "post";
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  // Our own Reel: a plain video element with its own controls and sound.
  if (ownedSrc) return <div data-creator-player="owned" style={{ width: "100%", color: "#CBD5E1" }}>
    {!failed ? <video src={ownedSrc} aria-label={label} controls autoPlay playsInline preload="metadata" onLoadedMetadata={onLoad} onError={() => setFailed(true)} style={{ display: "block", width: "100%", aspectRatio: "9 / 16", maxHeight: "78dvh", background: "#000" }} />
      : <p role="status" style={{ padding: 20, lineHeight: 1.5 }}>This video did not load. You can close it and keep exploring Wayfind.</p>}
  </div>;
  const retry = () => { setFailed(false); setAttempt((n) => n + 1); };
  return <div data-creator-player="" style={{ width: "100%", color: "#CBD5E1" }}>
    {src && !failed ? <div style={{ position: "relative", width: platform === "youtube" ? "100%" : "min(100%, max(326px, calc(68dvh * 9 / 16)))", maxHeight: "68dvh", margin: "0 auto", aspectRatio: platform === "youtube" ? "16 / 9" : "9 / 16", overflow: "hidden", background: "#000" }}>
      <iframe key={attempt} src={src} title={label} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen onLoad={onLoad} onError={() => setFailed(true)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }} />
    </div> : <p role="status" style={{ padding: 20, lineHeight: 1.5 }}>This post is unavailable here. You can close it and keep exploring Wayfind.</p>}
    {src ? <div style={{ padding: "9px 12px", fontSize: 12, lineHeight: 1.5 }}>
      {isPost ? "Instagram may limit how this post is displayed." : platform === "instagram" ? "Tap the post’s video to play. Instagram may limit playback for some posts." : "Use the video controls to play."}
      {showRetry ? <button type="button" onClick={retry} style={{ display: "block", marginTop: 6, border: 0, background: "transparent", padding: "6px 0", color: "#FF9B50", font: "inherit", cursor: "pointer" }}>{isPost ? "Reload post" : "Reload player"}</button> : null}
    </div> : null}
  </div>;
}
