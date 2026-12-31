// Is the CSS in the BUILT pages still whole? (2026-12-31, docs/agents/LESSONS.md)
// The production minifier folded `${WF_DESKTOP_BP - 1}` in a chain of joined templates and dropped the text between two of
// them: "@media(min-width:900@media(max-width:899px){". The source was fine, every source check was green, the browser threw
// away the rest of the home stylesheet, and gowayfind.com's home page went live unstyled for a few minutes. Only the built
// page can show that, so this reads it.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const strip = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, "''").replace(/url\([^)'"]*\)/g, "url()");

/** The first break in a stylesheet, or null. Quotes, comments and data URLs are ignored. PURE. */
export function brokenCss(css) {
  const text = strip(String(css || ""));
  let depth = 0, from = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c !== "{" && c !== "}" && c !== ";") continue;
    const part = text.slice(from, i).trim();
    from = i + 1;
    if (c === "{") {
      if (part.lastIndexOf("@") > 0) return { why: "one rule starts inside another", near: part.slice(-90) };
      if (part.split("(").length !== part.split(")").length) return { why: "a rule's brackets do not close", near: part.slice(-90) };
      depth++;
    } else if (c === "}" && --depth < 0) return { why: "a rule closes that never opened", near: text.slice(Math.max(0, i - 90), i + 1) };
  }
  return depth ? { why: `${depth} rule(s) never close`, near: text.slice(-90) } : null;
}

/** Every inline stylesheet in the prerendered pages under a build's app folder. */
export function scanBuiltPages(dir) {
  const out = { pages: 0, sheets: 0, issues: [], home: "" };
  const seen = new Set();
  const walk = (at, rel) => {
    for (const entry of readdirSync(at, { withFileTypes: true })) {
      const next = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) { walk(join(at, entry.name), next); continue; }
      if (!entry.name.endsWith(".html")) continue;
      const html = readFileSync(join(at, entry.name), "utf8");
      out.pages++;
      for (const [, css] of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
        if (next === "index.html") out.home += css;
        if (seen.has(css)) continue;
        seen.add(css);
        out.sheets++;
        const broken = brokenCss(css);
        if (broken) out.issues.push({ page: next, ...broken });
      }
    }
  };
  walk(dir, "");
  return out;
}
