// Visible credit for a photo from /api/photo?fmt=json (Google, permitted, licensed).
// Google: "Photo: <author> · Google Maps". Licensed/permitted: "Photo: <name> · <license>".
//
// Match Holidays at UTC (9.5px / 12px medium, muted white with soft shadow, no
// pill/badge/background). Cards, galleries and place detail headers draw the
// compact credit ON the photo at bottom right (`onPhoto`, owner rule 2026-12-10); `inline` keeps the
// bare compact text for inline callers. The full-size viewers, right-aligned, keep
// the readable static line (no pill there either). Layout keys a caller passes
// cannot pin or box that line.
// Locked by scripts/check-photo-credit-under-headline.mjs.

import { publicPhotoLicense } from "../../lib/publicPhotoLicense.js";
const line = {
  display: "block", maxWidth: "100%", fontSize: 11.5, fontWeight: 600, lineHeight: 1.45,
  opacity: 0.78, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
};
const compactCredit = {
  fontSize: 9.5, fontWeight: 500, lineHeight: "12px",
  color: "var(--wf-photo-credit-color, rgba(255,255,255,.6))",
};
const onPhotoLine = {
  ...compactCredit, display: "block", maxWidth: "100%",
  textShadow: "0 1px 2px rgba(0,0,0,.85), 0 0 6px rgba(0,0,0,.6)",
  whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
};
const link = { color: "inherit", textDecoration: "underline", textUnderlineOffset: 2 };
const quietLink = { color: "inherit", textDecoration: "none" };

function safeHref(u) { return typeof u === "string" && /^https?:\/\//i.test(u) ? u : null; }

function normLicenseTokens(text) {
  return String(text || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function creditAlreadyIncludesLicense(name, licenseLabel) {
  const n = normLicenseTokens(name);
  const l = normLicenseTokens(licenseLabel);
  if (!n || !l) return false;
  return (` ${n} `).includes(` ${l} `);
}

function L({ href, children, quiet }) {
  const h = safeHref(href);
  return h
    ? <a href={h} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} style={quiet ? quietLink : link}>{children}</a>
    : <>{children}</>;
}

export default function PhotoCredit({ credit, style, onPhoto = false, inline = false }) {
  if (!credit) return null;
  const isGoogle = credit.source === "google" || (!credit.license && credit.mapsUri !== undefined);
  // A stored Google caption may already include its prefix and source.
  // Keep the author and source as separate links in the one visible credit.
  const author = isGoogle && onPhoto ? String(credit.name || "")
    .replace(/^Photo(?:\s+by)?\s*:\s*|^Photo\s+by\s+/i, "")
    .replace(/(?:^|\s+(?:on\s+)?|\s*[·•]\s*)Google Maps\s*$/i, "").trim() : credit.name;
  const name = author || (isGoogle ? "a Google Maps contributor" : "");
  if (!name && !isGoogle) return null;
  const lic = !isGoogle ? publicPhotoLicense(credit.license) : "";
  const showLicense = !!lic && !creditAlreadyIncludesLicense(name, lic);
  const body = (
    <>
      Photo: <L href={credit.uri} quiet={onPhoto}>{name}</L>
      {isGoogle
        ? <> · <L href={credit.mapsUri} quiet={onPhoto}>Google Maps</L></>
        : (showLicense ? <> · {lic}</> : null)}
    </>
  );
  // Size the words independently of any adjacent booking disclosure.
  if (inline) return <span data-photo-credit style={compactCredit}>{body}</span>;
  if (onPhoto) {
    return (
      <div data-photo-credit style={{ position: "absolute", left: 8, right: 6, bottom: 6, zIndex: 2, textAlign: "right", margin: 0, padding: 0, border: 0, background: "transparent", pointerEvents: "auto", maxWidth: "calc(100% - 14px)" }}>
        <span style={onPhotoLine}>{body}</span>
      </div>
    );
  }
  // Viewer caption. Layout keys cannot pin this line or put a box behind it.
  const rest = { ...(style || {}) };
  for (const k of ["position", "top", "right", "bottom", "left", "inset", "zIndex", "background", "backgroundColor"]) delete rest[k];
  return (
    <div data-photo-credit style={{ ...rest, position: "static" }}>
      <span style={line}>{body}</span>
    </div>
  );
}
