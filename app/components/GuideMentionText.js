// Server-safe: no "use client", no hooks.
//
// Links the FIRST mention of each verified venue in guide prose to its place card.
// `mentions` is [[exactName, placeSlug], ...] (lib/guidePlaceMentions.js) and `used`
// is a Set shared across the whole page, so a venue links once per page, at its
// first occurrence in render order. Only plain prose strings are passed in here,
// never a string that is already an anchor's label, a heading or a button.

const WORD = /[\p{L}\p{N}_]/u;

function boundaryOk(text, start, end) {
  const before = start > 0 ? text[start - 1] : "";
  const after = end < text.length ? text[end] : "";
  return !(before && WORD.test(before)) && !(after && WORD.test(after));
}

// Earliest whole-word, case-sensitive occurrence of any unused mention at or
// after `from`. Ties on the start index go to the longer name.
function nextHit(text, mentions, used, from) {
  let best = null;
  for (const m of mentions || []) {
    const name = m && m[0];
    const slug = m && m[1];
    if (!name || !slug || used.has(name)) continue;
    let at = text.indexOf(name, from);
    while (at !== -1 && !boundaryOk(text, at, at + name.length)) at = text.indexOf(name, at + 1);
    if (at === -1) continue;
    if (!best || at < best.at || (at === best.at && name.length > best.name.length)) best = { at, name, slug };
  }
  return best;
}

// Pure splitter. Returns segments: { text } or { text, href, name }. Mutates `used`.
export function splitMentions(text, mentions, used) {
  if (typeof text !== "string" || !text) return [{ text }];
  const seen = used instanceof Set ? used : new Set();
  const out = [];
  let from = 0;
  for (;;) {
    const hit = nextHit(text, mentions, seen, from);
    if (!hit) break;
    if (hit.at > from) out.push({ text: text.slice(from, hit.at) });
    out.push({ text: hit.name, href: "/places/" + hit.slug, name: hit.name });
    seen.add(hit.name);
    from = hit.at + hit.name.length;
  }
  if (from < text.length) out.push({ text: text.slice(from) });
  return out.length ? out : [{ text }];
}

const LINK_STYLE = { color: "inherit", textDecoration: "underline", textUnderlineOffset: 3 };

export default function GuideMentionText({ text, mentions, used }) {
  if (typeof text !== "string" || !mentions || !mentions.length) return text == null ? null : text;
  const segs = splitMentions(text, mentions, used);
  if (segs.length === 1 && !segs[0].href) return text;
  return <>{segs.map((s, i) => s.href
    ? <a key={i} href={s.href} className="wf-guide-mention" style={LINK_STYLE}>{s.text}</a>
    : s.text)}</>;
}
