// Server-safe: no "use client", no hooks.
//
// Links the FIRST mention of each verified venue in guide prose to its place card.
// `mentions` is [[exactName, placeSlug], ...] (lib/guidePlaceMentions.js) and `used`
// is a Set shared across the whole page, so a venue links once per page. Only plain
// prose strings are passed in here, never a string that is already an anchor's
// label, a heading or a button.
//
// Reading order, not render order: the server renderer may defer a subtree, so a
// Set filled while components render can let a later block claim a venue first.
// The guide page therefore decides links EAGERLY, calling splitMentions in
// reading order while it builds its tree, and hands each element its `segments`.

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

// Pre-link prose strings in the order given (eagerly, now) and return a
// renderText(text) lookup that hands back each string's pre-linked node, in the
// same order; a repeated string gets its own result each time, then plain text.
export function prelinkTexts(texts, link) {
  const queues = new Map();
  for (const t of Array.isArray(texts) ? texts : []) {
    if (typeof t !== "string") continue;
    if (!queues.has(t)) queues.set(t, []);
    queues.get(t).push(link(t));
  }
  return (t) => {
    const q = queues.get(t);
    return q && q.length ? q.shift() : t;
  };
}

export default function GuideMentionText({ text, mentions, used, segments }) {
  if (typeof text !== "string") return text == null ? null : text;
  // `segments` was decided eagerly by the caller (reading order); without it, split now.
  const segs = Array.isArray(segments) ? segments : (mentions && mentions.length ? splitMentions(text, mentions, used) : null);
  if (!segs || (segs.length === 1 && !segs[0].href)) return text;
  return <>{segs.map((s, i) => s.href
    ? <a key={i} href={s.href} className="wf-guide-mention" style={LINK_STYLE}>{s.text}</a>
    : s.text)}</>;
}
