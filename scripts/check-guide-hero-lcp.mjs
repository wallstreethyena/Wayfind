// The guide <img> preloads whatever URL it names. A reviewed original over
// 160KB must not be that URL: on a phone the photo is below the headline, and
// the preload was starving the CSS the headline needs (lab LCP 11–14s with
// a 15–35ms TTFB). Derivatives are committed files, not an image optimizer.
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { GUIDE_HERO_ART } from "../lib/guideHero.js";
import { GUIDE_HERO_LCP } from "../lib/guideHeroLcpManifest.js";
import { GUIDE_HERO_LCP_MAX_BYTES, GUIDE_HERO_LCP_WIDTH, guideHeroDisplaySrc, guideHeroLcpPath } from "../lib/guideHeroLcp.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let checks = 0;
const ok = (value, message) => { assert.ok(value, message); checks++; };

const heroes = [...new Set(Object.values(GUIDE_HERO_ART).map((art) => art && art.src).filter((src) => typeof src === "string" && src.startsWith("/")))];
ok(heroes.length > 40, "the hero census is large enough that an empty manifest cannot pass");

for (const src of heroes) {
  const abs = path.join(root, "public", src);
  const sourceBytes = statSync(abs).size;
  const shown = guideHeroDisplaySrc(src);
  const hit = GUIDE_HERO_LCP[src];
  if (!hit) {
    ok(shown === src && sourceBytes <= GUIDE_HERO_LCP_MAX_BYTES, `${src}: no derivative, so the reviewed file itself must be within ${GUIDE_HERO_LCP_MAX_BYTES} bytes (is ${sourceBytes})`);
    continue;
  }
  ok(hit.src === guideHeroLcpPath(src) && shown === hit.src, `${src}: heavy hero must render its generated derivative`);
  const deriv = statSync(path.join(root, "public", hit.src));
  ok(deriv.size === hit.bytes && deriv.size <= GUIDE_HERO_LCP_MAX_BYTES && deriv.size < sourceBytes, `${src}: derivative is ${deriv.size} bytes (budget ${GUIDE_HERO_LCP_MAX_BYTES}, source ${sourceBytes})`);
  const meta = await sharp(path.join(root, "public", hit.src)).metadata();
  ok(meta.width > 0 && meta.width <= GUIDE_HERO_LCP_WIDTH && meta.format === "webp", `${src}: derivative is a webp at most ${GUIDE_HERO_LCP_WIDTH}px wide`);
}

ok(guideHeroDisplaySrc("/guides/not-a-hero.webp") === "/guides/not-a-hero.webp", "an unlisted photo is not rewritten");
ok(guideHeroLcpPath("../etc/passwd") === null && guideHeroLcpPath("https://evil.example/a.webp") === null, "unsafe sources are not given a derivative path");
const sample = heroes.find((src) => GUIDE_HERO_LCP[src]);
ok(sample && guideHeroDisplaySrc(sample) !== sample, "positive control: at least one heavy hero is rewritten");

const media = readFileSync(path.join(root, "app/components/EditorialStandard.js"), "utf8");
ok(media.includes("guideHeroDisplaySrc(media.src)") && media.includes('decoding="sync"') && media.includes('fetchpriority="high"'), "the shared hero renders the derivative, eager, and synchronous");
ok(media.includes("mark.webp || mark.png") && media.includes('fetchpriority="low"'), "the wordmark ships its small derivative at low priority");

console.log(`check-guide-hero-lcp: OK — ${checks} assertions (${Object.keys(GUIDE_HERO_LCP).length} derivatives, ${heroes.length} reviewed heroes)`);
