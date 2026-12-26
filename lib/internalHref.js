// lib/internalHref.js — resolve an internal href to its FINAL address.
//
// Every internal link the site emits must point at the page that answers, never
// at an address that 308-redirects (crawl 2026-12-26: hundreds of internal links
// went through a hop). This is the ONE resolver the href producers route
// through. It follows the SEO consolidation map (lib/seoRedirects.js) with a
// cycle guard, and turns /places/<Google place id> into placePath(id) when the
// id has a clean slug (the same source of truth next.config.js uses to emit the
// ChIJ -> slug redirects, lib/placePaths.js placeRedirects()).
//
// Pure: no fs, no env, no network. Server or edge safe. NOT for client
// components: it pulls in the place slug table.
//
// It never invents a URL. Every output is either the input, a destination from
// the redirect map, or placePath(id).

import { seoRedirectDestination } from "./seoRedirects.js";
import { hasCleanPlaceSlug, placePath } from "./placePaths.js";

const MAX_HOPS = 8;

function splitHref(href) {
  const hashAt = href.indexOf("#");
  const hash = hashAt >= 0 ? href.slice(hashAt) : "";
  const noHash = hashAt >= 0 ? href.slice(0, hashAt) : href;
  const qAt = noHash.indexOf("?");
  const search = qAt >= 0 ? noHash.slice(qAt) : "";
  const path = qAt >= 0 ? noHash.slice(0, qAt) : noHash;
  return { path, search, hash };
}

function placeIdFromPath(path) {
  const m = /^\/places\/([^/]+)$/.exec(path);
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return null; }
}

/** One hop: the next path for `path`, or null when `path` is final. */
function nextPath(path) {
  const dest = seoRedirectDestination(path);
  if (dest && dest !== path) return dest;
  const id = placeIdFromPath(path);
  if (id && hasCleanPlaceSlug(id)) {
    const slugPath = placePath(id);
    if (slugPath !== path) return slugPath;
  }
  return null;
}

/**
 * The final path of an internal root-relative href ("/..."), keeping any query
 * and hash. Anything that is not a root-relative path (external URL, "#frag",
 * "mailto:", empty, protocol-relative) comes back unchanged.
 */
export function resolveInternalHref(href) {
  if (typeof href !== "string" || !href.startsWith("/") || href.startsWith("//")) return href;
  const { path, search, hash } = splitHref(href);
  let current = path;
  const seen = new Set([current]);
  for (let i = 0; i < MAX_HOPS; i++) {
    const next = nextPath(current);
    if (!next || seen.has(next)) break; // final address, or a cycle (the map has none; a cycle has no final address, so stop where it closes)
    seen.add(next);
    current = next;
  }
  if (current === path) return href;
  return current + search + hash;
}

/** True when `href` is an internal address that would redirect. */
export function isRedirectedInternalHref(href) {
  return resolveInternalHref(href) !== href;
}

/**
 * Resolve a list of { href, ... } links: each href goes through
 * resolveInternalHref; a link is dropped when its final address is the page's
 * own path or repeats an earlier link in the same list. Order is kept.
 */
export function resolveInternalLinks(links, { selfPath = null, hrefKey = "href" } = {}) {
  const self = selfPath ? splitHref(resolveInternalHref(selfPath)).path : null;
  const seen = new Set();
  const out = [];
  for (const link of Array.isArray(links) ? links : []) {
    if (!link || typeof link[hrefKey] !== "string") { out.push(link); continue; }
    const href = resolveInternalHref(link[hrefKey]);
    const path = splitHref(href).path;
    if (self && path === self) continue;
    if (seen.has(href)) continue;
    seen.add(href);
    out.push(href === link[hrefKey] ? link : { ...link, [hrefKey]: href });
  }
  return out;
}
