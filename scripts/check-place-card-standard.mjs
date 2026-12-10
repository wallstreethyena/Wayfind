#!/usr/bin/env node
// One enforceable place-card law: one source owns geometry, every raw renderer
// is discovered, and real components resolve to the same boxes in Chromium.
// Run with --require-browser in merge CI. A local machine without Chromium may
// run the structural half, but it must never describe that result as rendered.
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import {
  PLACE_CARD_GAP_PX,
  PLACE_CARD_HEIGHT_PX,
  PLACE_CARD_LIST_FILL_BELOW_PX,
  PLACE_CARD_MAX_WIDTH_PX,
  PLACE_CARD_MEDIA_PX,
  PLACE_CARD_PAGE_GUTTER_PX,
  PLACE_CARD_PHONE_PEEK,
} from "../lib/placeCardStandard.js";
import { partnerTicketLabel } from "../lib/partnerCopy.js";
import { hydrateSponsoredPlace, sponsoredPlaceById } from "../lib/sponsoredPlaces.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SELF = fileURLToPath(import.meta.url);
const REQUIRE_BROWSER = process.argv.includes("--require-browser");
const MUTATION = process.argv.includes("--mutation-control-child");
const ARTIFACT_DIR = path.join(ROOT, "artifacts/place-card-standard");
// Exact fixture inventory: the shared RailCard adapter includes its ordinary,
// creator-rich and Fall-rich states; every other adapter has two specimens.
const FIXTURE_CARD_COUNTS = Object.freeze({
  iconic: 2, "rail-card": 3, "event-nearby-place-rail": 2, "event-stay-place-rail": 2,
  "things-to-do": 2, skeleton: 2, "home-live-route": 2, sponsored: 2, "guide-list-slot": 2,
});
const LIVE_CARD_COUNT = Object.entries(FIXTURE_CARD_COUNTS).reduce((sum, [id, count]) => sum + (id === "skeleton" ? 0 : count), 0);

if (REQUIRE_BROWSER && !MUTATION) {
  rmSync(ARTIFACT_DIR, { recursive: true, force: true });
  mkdirSync(ARTIFACT_DIR, { recursive: true });
  writeFileSync(path.join(ARTIFACT_DIR, "run-status.json"), JSON.stringify({ status: "started", rendered: false }, null, 2));
}
let pass = 0;
const failures = [];
const ok = (condition, message) => { pass++; if (!condition) failures.push(message); };

// Same drawing as HeartIcon/HeartGlyph in app/components/{IconicPlaceCard,RailCard,ThingsToDoList}.js
// and the inline copy in app/home.js's PlaceCard — used only by the red-proof
// stress fixture below, which renders raw HTML rather than compiling JSX.
const HeartSvgMarkup = '<svg class="wf-save-heart" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.2c-.3 0-.6-.1-.8-.3-1.6-1.3-7.7-6.5-7.7-11 0-3 2.3-5.2 5.1-5.2 1.5 0 2.9.7 3.4 1.8.5-1.1 1.9-1.8 3.4-1.8 2.8 0 5.1 2.2 5.1 5.2 0 4.5-6.1 9.7-7.7 11-.2.2-.5.3-.8.3Z"/></svg>';

const walk = (dir) => readdirSync(dir).flatMap((name) => {
  const absolute = path.join(dir, name);
  const stat = statSync(absolute);
  if (stat.isDirectory()) return ["node_modules", ".next", ".vercel"].includes(name) ? [] : walk(absolute);
  return /\.(?:js|jsx|ts|tsx|css|scss)$/.test(name) ? [absolute] : [];
});

const sourceFiles = [path.join(ROOT, "app"), path.join(ROOT, "lib")].flatMap(walk);
ok(sourceFiles.length > 100, `PROBE: repository sweep found app/lib source files (${sourceFiles.length})`);

const classText = (initializer) => {
  if (!initializer) return "";
  if (ts.isStringLiteral(initializer)) return initializer.text;
  if (!ts.isJsxExpression(initializer) || !initializer.expression) return "";
  const expression = initializer.expression;
  if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression)) return expression.text;
  if (ts.isTemplateExpression(expression)) return expression.head.text + expression.templateSpans.map((span) => " " + span.literal.text).join("");
  const parts = [];
  const visit = (node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) parts.push(node.text);
    else if (ts.isTemplateExpression(node)) {
      parts.push(node.head.text, ...node.templateSpans.map((span) => span.literal.text));
    }
    ts.forEachChild(node, visit);
  };
  visit(expression);
  return parts.join(" ");
};
const exactClass = (text, token) => new RegExp(`(?:^|\\s)${token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:\\s|$)`).test(text);
const rootRenderers = new Set();
const inlineRootGeometry = [];
const inlineCriticalOverrides = [];
const DIMENSION_KEYS = new Set(["width", "minWidth", "maxWidth", "height", "minHeight", "maxHeight", "flex", "flexBasis", "gridTemplateColumns", "gridAutoColumns"]);
const INLINE_CRITICAL = {
  "wf-place-card-content": new Set(["padding", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "paddingInline"]),
  "wf-place-card-name": new Set(["fontSize", "fontFamily", "fontWeight", "lineHeight"]),
  "wf-place-card-media": DIMENSION_KEYS,
  "wf-place-card-actions": new Set([...DIMENSION_KEYS, "display", "gap", "padding", "paddingTop", "paddingInline"]),
};

for (const absolute of sourceFiles.filter((file) => /\.(?:js|jsx|ts|tsx)$/.test(file))) {
  const rel = path.relative(ROOT, absolute).replace(/\\/g, "/");
  const source = readFileSync(absolute, "utf8");
  const sf = ts.createSourceFile(absolute, source, ts.ScriptTarget.Latest, true,
    /\.tsx?$/.test(absolute) ? ts.ScriptKind.TSX : ts.ScriptKind.JSX);
  const visit = (node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const classAttr = node.attributes.properties.find((property) => ts.isJsxAttribute(property) && property.name.text === "className");
      const classes = classText(classAttr?.initializer).replace(/\$\{[^}]*\}/g, " ");
      const styleAttr = node.attributes.properties.find((property) => ts.isJsxAttribute(property) && property.name.text === "style");
      const expression = styleAttr?.initializer && ts.isJsxExpression(styleAttr.initializer) ? styleAttr.initializer.expression : null;
      const properties = expression && ts.isObjectLiteralExpression(expression) ? expression.properties : [];
      if (exactClass(classes, "wf-place-card")) {
        rootRenderers.add(rel);
        for (const property of properties) {
          const key = property.name && (property.name.text || property.name.getText(sf).replace(/["']/g, ""));
          if (DIMENSION_KEYS.has(key)) inlineRootGeometry.push(`${rel}:${sf.getLineAndCharacterOfPosition(property.getStart(sf)).line + 1} sets inline ${key}`);
        }
      }
      for (const [token, banned] of Object.entries(INLINE_CRITICAL)) {
        if (!exactClass(classes, token)) continue;
        for (const property of properties) {
          const key = property.name && (property.name.text || property.name.getText(sf).replace(/["']/g, ""));
          if (banned.has(key)) inlineCriticalOverrides.push({ rel, token, key, line: sf.getLineAndCharacterOfPosition(property.getStart(sf)).line + 1 });
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

// This is an adapter manifest, not an exclusion list. A new raw root fails
// until its author names how the real renderer is exercised. Remove entries
// when a renderer delegates to IconicPlaceCard and stops drawing the root.
const RENDERER_ADAPTERS = {
  "app/components/IconicPlaceCard.js": "iconic",
  "app/components/PlaceCardSkeleton.js": "skeleton",
  "app/components/RailCard.js": "rail-card",
  "app/components/ThingsToDoList.js": "things-to-do",
  "app/home.js": "home-live-route",
};
const discovered = [...rootRenderers].sort();
const registered = Object.keys(RENDERER_ADAPTERS).sort();
ok(discovered.length >= 4, `PROBE: raw place-card renderer census found ${discovered.length}: ${discovered.join(", ")}`);
ok(JSON.stringify(discovered) === JSON.stringify(registered),
  `raw renderer census changed. Discovered [${discovered.join(", ")}], adapter manifest [${registered.join(", ")}]. A new raw root must use the shared renderer or add a real adapter in this guard.`);
ok(inlineRootGeometry.length === 0, `place-card roots may not own inline dimensions: ${inlineRootGeometry.join("; ")}`);
const wrapperInlineOverrides = inlineCriticalOverrides.filter((item) => !Object.hasOwn(RENDERER_ADAPTERS, item.rel));
ok(wrapperInlineOverrides.length === 0, `route/wrapper code may not restyle canonical card descendants inline: ${wrapperInlineOverrides.map((item) => `${item.rel}:${item.line} ${item.token}.${item.key}`).join("; ")}`);

// CSS ownership scan. Only the canonical stylesheet (and its byte-for-byte
// static CSS mirror used by city landing pages) may size a card root or the
// two shared container primitives. Descendant controls are deliberately
// outside this test: their final selector compound is not a card root.
const CANONICAL_CSS_OWNER = "app/components/css.js";
const CANONICAL_CSS_MIRROR = "app/components/wfPlaceCard.css";
const { WF_PLACE_CARD_CSS } = await loadComponent(path.join(ROOT, CANONICAL_CSS_OWNER), ROOT);
const mirrorPath = path.join(ROOT, CANONICAL_CSS_MIRROR);
const mirrorMatchesCanonical = existsSync(mirrorPath)
  && readFileSync(mirrorPath, "utf8").trim() === String(WF_PLACE_CARD_CSS || "").trim();
ok(mirrorMatchesCanonical,
  `${CANONICAL_CSS_MIRROR} must stay byte-for-byte identical to WF_PLACE_CARD_CSS in ${CANONICAL_CSS_OWNER}`);
const ROOT_DECL = /^(?:--wf-card-h|--wf-place-card-width|width|min-width|max-width|height|min-height|max-height|flex|flex-basis|grid-template-columns|grid-auto-columns)$/i;
const DESCENDANT_DECLS = {
  "wf-place-card-content": /^(?:padding|padding-(?:top|right|bottom|left|inline|block))$/i,
  "wf-place-card-name": /^(?:font-size|font-family|font-weight|line-height)$/i,
  "wf-place-card-media": /^(?:width|min-width|max-width|height|min-height|max-height|flex|flex-basis)$/i,
  "wf-place-card-actions": /^(?:display|grid-template-columns|gap|height|min-height|max-height|padding|padding-(?:top|right|bottom|left|inline|block))$/i,
  "wf-sheet-card-actions": /^(?:display|grid-template-columns|gap|height|min-height|max-height|padding|padding-(?:top|right|bottom|left|inline|block))$/i,
};
const OWNED_ROOT = /(?:^|[.])wf-(?:place-card|rail-card|place-card-slot|place-card-list)(?=[:.#[\s>+~,{]|$)/;
const cssOffenders = [];
let structuralMutationApplied = false;
const finalOwnedToken = (selector) => {
  let found = null;
  selector.split(",").some((part) => {
  const compounds = part.trim().split(/\s+|>|\+|~/).filter(Boolean);
    const last = compounds.at(-1) || "";
    if (OWNED_ROOT.test(last)) { found = "root"; return true; }
    for (const token of Object.keys(DESCENDANT_DECLS)) if (new RegExp(`(?:^|\\.)${token}(?=[:.#[,]|$)`).test(last)) { found = token; return true; }
    return false;
  });
  return found;
};

for (const absolute of sourceFiles) {
  const rel = path.relative(ROOT, absolute).replace(/\\/g, "/");
  if (rel === CANONICAL_CSS_OWNER || (rel === CANONICAL_CSS_MIRROR && mirrorMatchesCanonical)) continue;
  let source = readFileSync(absolute, "utf8");
  if (MUTATION && rel === "app/components/EventPlaceRail.js") {
    const target = ".wf-event-place-rail{min-width:0}";
    const replacement = `${target}\n      .wf-event-place-rail .wf-place-card{--wf-card-h:340px}\n      .wf-event-place-rail .wf-place-card-name{font-size:22px}`;
    if (source.includes(target)) {
      source = source.replace(target, replacement);
      structuralMutationApplied = source.includes(".wf-event-place-rail .wf-place-card{--wf-card-h:340px}") && source.includes(".wf-event-place-rail .wf-place-card-name{font-size:22px}");
    }
  }
  const rule = /([^{}]+)\{([^{}]*)\}/g;
  let match;
  while ((match = rule.exec(source))) {
    const selector = match[1].replace(/^[^`]*`/, "").trim();
    const targetKind = finalOwnedToken(selector);
    if (!targetKind) continue;
    for (const declaration of match[2].split(";")) {
      const colon = declaration.indexOf(":");
      if (colon < 0) continue;
      const property = declaration.slice(0, colon).trim().replace(/^['"`+\s]+/, "");
      const prohibited = targetKind === "root" ? ROOT_DECL : DESCENDANT_DECLS[targetKind];
      if (prohibited.test(property)) cssOffenders.push(`${rel}: ${selector.slice(-100)} sets ${property}`);
    }
  }
}
if (MUTATION) ok(structuralMutationApplied, "MUTATION SETUP: the 340px EventPlaceRail override was inserted into the exact source text the scanner consumes");
ok(cssOffenders.length === 0,
  `card geometry is owned only by ${CANONICAL_CSS_OWNER}; bespoke overrides found:\n    ${cssOffenders.join("\n    ")}`);

const compactCss = String(WF_PLACE_CARD_CSS).replace(/\s+/g, "");
ok(compactCss.includes(`--wf-card-h:${PLACE_CARD_HEIGHT_PX}px`) && compactCss.includes(`height:var(--wf-card-h)`), "canonical CSS consumes the shared 268px height constant");
ok(compactCss.includes(`max-width:${PLACE_CARD_MAX_WIDTH_PX}px`) || compactCss.includes(`${PLACE_CARD_MAX_WIDTH_PX}px`), "canonical CSS consumes the shared 440px width cap");
ok(compactCss.includes(`${PLACE_CARD_PHONE_PEEK}`) && compactCss.includes(`${PLACE_CARD_PAGE_GUTTER_PX * 2}px`) && compactCss.includes(`${PLACE_CARD_GAP_PX}px`), "canonical CSS consumes the shared phone peek, page gutter, and gap constants");
ok(compactCss.includes(`--wf-place-card-media:${PLACE_CARD_MEDIA_PX}px`) && !/--wf-place-card-media:\d+%/.test(compactCss), "every card (stacked and rail) consumes the one photo-column constant; no percentage column");
ok(!/\.wf-place-card-list[^{]*\{[^}]*1\.08/.test(compactCss) && !/\.wf-place-card-list,\.wf-rail/.test(compactCss) && !/\.wf-place-card-list,\.wf8-pcrail/.test(compactCss),
  "1.08 phone peek is not declared on .wf-place-card-list — peek is rail-only");
ok(/\.wf-rail[^{]*\{[^}]*--wf-place-card-width:min\(100%,440px,calc\(\(100vw/.test(compactCss) || compactCss.includes(`.wf-rail,.wf8-pcrail,.wf-rail .wf-place-card`),
  "horizontal rails still own the 1.08 peek width formula");
{
  const rootRule = (compactCss.match(/\.wf-place-card\{[^}]*--wf-card-h:[^}]*\}/) || [""])[0];
  ok(/height:var\(--wf-card-h\)/.test(rootRule) && !/height:auto/.test(rootRule),
    "the .wf-place-card root declares height:var(--wf-card-h) — height:auto is the #1313 collapse");
}
ok(!/PLACE_CARD_LIST_RESERVE_PX/.test(readFileSync(path.join(ROOT, "lib/placeCardStandard.js"), "utf8"))
  && !compactCss.includes("--wf-place-card-list-reserve"),
  "no 235px stacked-list height ladder — list skeleton, hydrated list, and rail share 268px");

async function chromiumLaunchOptions() {
  let chromium = null;
  try { ({ chromium } = await import("playwright")); }
  catch { try { ({ chromium } = await import("@playwright/test")); } catch {} }
  if (!chromium) return null;
  try {
    const executable = chromium.executablePath();
    if (executable && existsSync(executable)) return { chromium, options: {} };
  } catch {}
  const cloud = "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";
  if (existsSync(cloud)) return { chromium, options: { executablePath: cloud } };
  if (existsSync("/usr/local/bin/google-chrome")) return { chromium, options: { executablePath: "/usr/local/bin/google-chrome" } };
  if (process.platform === "darwin") return { chromium, options: {} };
  return null;
}

// Export the real home function from its compiled test module. Never create
// a second application source file: later repository censuses must see only
// the shipped renderers, even when a test process is interrupted.
async function loadHomePlaceCard({ sourceOverrides, hydrateBooking = false } = {}) {
  const entry = path.join(ROOT, "app/home.js");
  const module = await loadComponent(entry, ROOT, { sourceOverrides, onGraph(graph) {
    const compiled = graph.get(entry);
    assert.ok(compiled, "home adapter compiled the actual app/home.js");
    let source = readFileSync(compiled, "utf8");
    assert.match(source, /function PlaceCard\(/, "actual PlaceCard declaration exists");
    if (hydrateBooking) {
      source = source
        .replace(
          "const cardProduct = usePlaceProduct(p && p.id);",
          "const cardProduct = (p && p._testCardProduct) || usePlaceProduct(p && p.id);"
        )
        .replace(
          /React\.createElement\(BookingCTA,/g,
          "React.createElement(globalThis.__WF_STD_BOOKING_CTA,"
        );
    }
    writeFileSync(compiled, source + "\nexport { PlaceCard };\n");
  } });
  assert.equal(typeof module.PlaceCard, "function");
  return module.PlaceCard;
}

let rendered = false;
const renderedMetrics = [];
const browserConfig = await chromiumLaunchOptions();
if (!browserConfig && !MUTATION) {
  // Browser-free machines still compile and server-render every adapter. This
  // is preparation evidence only; no geometry claim is made without Chromium.
  const load = async (name) => (await loadComponent(path.join(ROOT, "app/components", name), ROOT)).default;
  const Iconic = await load("IconicPlaceCard.js");
  const RailCard = await load("RailCard.js");
  const EventNearbyCards = await load("EventNearbyCards.js");
  const EventStayCards = await load("EventStayCards.js");
  const SponsoredPlaceCard = await load("SponsoredPlaceCard.js");
  const GuidePlaceCard = await load("GuidePlaceCard.js");
  const PlaceCardSkeleton = await load("PlaceCardSkeleton.js");
  const ThingsCard = (await loadComponent(path.join(ROOT, "app/components/ThingsToDoList.js"), ROOT)).Card;
  const noop = () => {};
  const probePlace = { id: "ssr-probe", name: "SSR Probe Place", rating: 4.8, reviews: 120, types: ["restaurant"], governed_score: 92, wfScore: 92, lat: 27.4, lng: -82.4, distMi: 2.1, href: "/places/ssr-probe", detailHref: "/p/ssr-probe" };
  const sponsorRow = sponsoredPlaceById("rio-body-wax-gastonia");
  const sponsorPick = sponsorRow && hydrateSponsoredPlace(sponsorRow, { lat: sponsorRow.lat, lng: sponsorRow.lng });
  const probes = [
    React.createElement(Iconic, { place: probePlace, href: probePlace.href, onSave: noop, onLike: noop, onDislike: noop, onShare: noop }),
    React.createElement(RailCard, { title: probePlace.name, place: probePlace, score: 9.2, href: "/places/ssr-probe", cta: { label: "View details", href: "/places/ssr-probe" } }),
    React.createElement(EventNearbyCards, { places: [probePlace] }),
    React.createElement(EventStayCards, { places: [probePlace] }),
    React.createElement(ThingsCard, { r: { ...probePlace, kind: "experience", title: probePlace.name }, rank: 1, city: "Sarasota" }),
    React.createElement(PlaceCardSkeleton, { count: 1 }),
    sponsorPick && React.createElement(SponsoredPlaceCard, { pick: sponsorPick }),
    React.createElement(GuidePlaceCard, { place: probePlace, rank: 1, editorial: "Verified." }),
  ].filter(Boolean);
  const HomePlaceCard = await loadHomePlaceCard();
  probes.push(React.createElement(HomePlaceCard, { p: probePlace, rank: 1, saved: false, liked: false, disliked: false, onDetail: noop, onSave: noop, onLike: noop, onDislike: noop, onShareCard: noop, line: null, onBadge: noop, city: "Sarasota" }));
  const markup = probes.map((probe) => renderToStaticMarkup(probe));
  ok(markup.length === 9 && markup.every((value) => value.includes("wf-place-card")) && markup[0].includes('href="/p/ssr-probe"') && !markup[0].includes('href="/places/ssr-probe"') && markup[1].includes('href="/p/ssr-probe"') && !markup[1].includes('href="/places/ssr-probe"'), `PROBE: all nine actual adapters compiled and stale /places card inputs normalized to /p before browser skip (got ${markup.length})`);
}
if (!browserConfig) {
  ok(!REQUIRE_BROWSER, "Chromium is REQUIRED for this invocation but no executable is available");
  if (!REQUIRE_BROWSER) console.log("  RENDERED CHECK NOT RUN — Chromium is unavailable; structural card-law assertions ran");
} else {
  const ReserveCtaSlot = !MUTATION ? (await loadComponent(path.join(ROOT, "app/components/ReserveCta.js"), ROOT)).default : null;
  const BookingCTA = !MUTATION ? (await loadComponent(path.join(ROOT, "app/components/BookingCTA.js"), ROOT)).default : null;
  globalThis.__WF_STD_RESERVE_SLOT = ReserveCtaSlot;
  globalThis.__WF_STD_BOOKING_CTA = BookingCTA;
  const reserveClientOverride = !MUTATION ? new Map([[
    path.join(ROOT, "lib/reserveClient.js"),
    `export function useReservePartner() { return false; }
export function useReserveEntry(place) {
  const lane = place && place._testReserveLane;
  return lane ? { lane, Slot: globalThis.__WF_STD_RESERVE_SLOT } : false;
}`,
  ]]) : undefined;
  const Iconic = (await loadComponent(path.join(ROOT, "app/components/IconicPlaceCard.js"), ROOT, { sourceOverrides: reserveClientOverride })).default;
  const RailCard = (await loadComponent(path.join(ROOT, "app/components/RailCard.js"), ROOT, { sourceOverrides: reserveClientOverride })).default;
  const EventPlaceRail = (await loadComponent(path.join(ROOT, "app/components/EventPlaceRail.js"), ROOT)).default;
  const EventNearbyCards = (await loadComponent(path.join(ROOT, "app/components/EventNearbyCards.js"), ROOT)).default;
  const EventStayCards = (await loadComponent(path.join(ROOT, "app/components/EventStayCards.js"), ROOT)).default;
  const ThingsCard = (await loadComponent(path.join(ROOT, "app/components/ThingsToDoList.js"), ROOT)).Card;
  const PlaceCardSkeleton = (await loadComponent(path.join(ROOT, "app/components/PlaceCardSkeleton.js"), ROOT)).default;
  const SponsoredPlaceCard = (await loadComponent(path.join(ROOT, "app/components/SponsoredPlaceCard.js"), ROOT)).default;
  const GuidePlaceCard = (await loadComponent(path.join(ROOT, "app/components/GuidePlaceCard.js"), ROOT)).default;
  const { EVENT_EXPERIENCE_CSS } = await loadComponent(path.join(ROOT, "app/components/EventExperienceStyles.js"), ROOT);
  const noop = () => {};
  const place = (id, name = "Sarasota Guided Mangrove Tunnel Kayak Tour") => ({
    id, name, rating: 4.8, reviews: 1141, priceLevel: "PRICE_LEVEL_MODERATE",
    types: ["amusement_park", "tourist_attraction"], distMi: 3.2,
    governed_score: 92, wfScore: 92, lat: 27.4, lng: -82.4,
  });
  const iconic = (id) => React.createElement(Iconic, { place: place(id), rank: 1, href: `/places/${id}`, onSave: noop, onLike: noop, onDislike: noop, onShare: noop });
  const rail = React.createElement(RailCard, { title: "Sarasota Guided Mangrove Tunnel Kayak Tour", score: 9.2, rank: 1, href: "/places/rail", photo: "", category: "Activities", distMi: 3.2, place: place("rail"), cta: { label: "See details", href: "/places/rail" }, onSave: noop, onLike: noop, onDislike: noop, onShare: noop });
  const richRail = React.createElement(RailCard, {
    title: "Sarasota Guided Mangrove Tunnel Kayak Tour", score: 9.2, rank: 1,
    href: "/places/rich-rail", eyebrow: "Activities", facts: ["Orlando", "6.9 mi"],
    take: "A verified local outing with a useful creator guide.",
    chips: [{ label: "Local favorite", icon: "★" }],
    creatorVideos: [{ creator: "horrornightsorl", platform: "instagram" }],
    cta: { label: "See details", href: "/places/rich-rail" },
    place: place("rich-rail"), onSave: noop, onLike: noop, onDislike: noop, onShare: noop,
  });
  const richFall = React.createElement(RailCard, {
    title: "Sweetfields Farm Corn Maze & Pumpkin Patch", rank: 1,
    href: "/florida-events/sweetfields-fall-2026",
    photo: "/guides/verified/hunsader-farms-goats.webp",
    photoAttr: "Robin Teng · Unsplash License", photoAttrHref: "https://unsplash.com/photos/i_sBNY7UoNQ",
    eyebrow: "Pumpkin Patches & Fall Farms", facts: ["Brooksville", "32.5 mi"],
    chips: [{ key: "schedule", label: "Select dates · daytime", icon: "🗓" }, { key: "age", label: "Ages 3+ need a ticket" }],
    visitFacts: { start_date: "2099-09-01", end_date: "2099-11-01", visit_cost: { currency: "USD", entry: 13.28, parking: 0, fees_note: "+ tax" }, visit_restrictions: ["Ages 3+ need a ticket"] },
    cta: { label: partnerTicketLabel("Undercover Tourist", { product: "park-admission", card: true }), href: "https://www.sweetfieldsfarm.com/", external: true, sponsored: true },
  });
  // 2026-10-14: the same partner-CTA card, re-rendered under every skin that restyles the CTA/Share
  // (Christmas, spooky, fall, award). Class strings come from the real selectors in css.js (XMAS_SCOPES,
  // .wf-spooky-card, .wf-fall-card, .is-award-winner); spooky is the real RailCard prop so the ghost span renders.
  const skinCardProps = {
    title: "Sweetfields Farm Corn Maze & Pumpkin Patch", rank: 1, href: "/florida-events/sweetfields-fall-2026",
    photo: "/guides/verified/hunsader-farms-goats.webp", eyebrow: "Pumpkin Patches & Fall Farms", facts: ["Brooksville", "32.5 mi"],
    cta: { label: partnerTicketLabel("Undercover Tourist", { product: "park-admission", card: true }), href: "https://www.sweetfieldsfarm.com/", external: true, sponsored: true },
    place: place("skin"), onSave: noop, onLike: noop, onDislike: noop, onShare: noop,
    // An upcoming event page card: every skin renders the five-control row with Remind me (2026-10-14).
    visitFacts: { event_name: "Sweetfields Farm Corn Maze & Pumpkin Patch", start_date: "2099-09-01", end_date: "2099-11-01", venue: "Sweetfields Farm" },
  };
  const skinBase = renderToStaticMarkup(React.createElement(RailCard, skinCardProps));
  const skinSpooky = renderToStaticMarkup(React.createElement(RailCard, { ...skinCardProps, spooky: true }));
  const addRootClass = (markup, cls) => markup.replace(/(<article[^>]*class="wf-place-card )/, `$1${cls} `);
  const SKIN_VARIANTS = Object.freeze({
    base: skinBase,
    christmas: addRootClass(skinBase, "wf-christmas-card"),
    spooky: skinSpooky,
    fall: addRootClass(skinBase, "wf-fall-card"),
    award: addRootClass(skinBase, "is-award-winner"),
  });
  const richFallMarkup = renderToStaticMarkup(richFall);
  ok(richFallMarkup.includes("Tickets at Undercover Tourist") && richFallMarkup.includes("wf-place-card-photo-attr") && !richFallMarkup.includes("Plan your visit") && !richFallMarkup.includes("Official details") && !richFallMarkup.includes("Venue photo") && !richFallMarkup.includes("wf-event-card-backdrop") && !richFallMarkup.includes("wf-rail-card-links") && richFallMarkup.includes(">Robin Teng · Unsplash License</a>") && !richFallMarkup.includes(">©<"), "PROBE: rich Fall fixture is the standard card: one CTA, credit line on the photo, no caption, backdrop, link grid or Official details");
  ok((richFallMarkup.match(/wf-rail-card-cta/g) || []).length === 1, "LOCK: a rail card never renders two .wf-rail-card-cta links");
  for (const file of ["app/components/RailCard.js", "app/components/FallIntentRails.js", "app/components/PosterEventCard.js"]) {
    const src = readFileSync(path.join(ROOT, file), "utf8");
    for (const banned of ["Official details", "Venue photo", "wf-event-card-backdrop", "wf-rail-card-links", "wf-event-card-cost", "Visit details"]) ok(!src.includes(banned), `LOCK: ${file} never contains "${banned}"`);
  }
  const eventPlaces = [place("event-a"), place("event-b")].map((item) => ({ ...item, href: `/p/${item.id}`, editorial: "A verified local favorite." }));
  const event = React.createElement(EventNearbyCards, { places: eventPlaces });
  const stayPlaces = [place("wfh-days-inn-bradenton-near-the-gulf-27469", "Sarasota Harbor Hotel"), place("wfh-hyatt-place-sarasota-lakewood-ranch-27392", "Carlisle Inn & Conference Center Sarasota Waterfront Suites")].map((item) => ({ ...item, types: ["hotel", "lodging"], address: "1 Hotel Way, Orlando, FL", city: "Orlando", detailHref: `/p/${item.id}`, blurb: "A practical stay near the venue.", mapsOnly: false, photo: "/guides/verified/hunsader-farms-goats.webp" }));
  const stays = React.createElement(EventStayCards, { places: stayPlaces });
  // SEO crawl 2026-12-04 (no blank photos): a stay with no usable photo
  // renders no image box at all, never the "Photo unavailable" monogram. The
  // geometry probe below measures the normal photo card above.
  const photoless = renderToStaticMarkup(React.createElement(EventStayCards, { places: [{ ...stayPlaces[0], photo: null, photoWithheld: true }] }));
  ok(photoless.includes("is-no-media") && !photoless.includes("wf-place-card-media") && !/Photo unavailable/i.test(photoless) && photoless.includes("Check rates"),
    "a stay with no usable photo shows no image box and keeps its text and Check rates");
  // 2026-09-23: stay cards carry "Check rates" INSIDE the fixed-height card.
  // A long hotel name plus the CTA must still leave every control inside the
  // card box (the controls-inside-card assertion below), so the probe must
  // actually render the CTA, and one name is deliberately three lines long.
  const staysMarkup = renderToStaticMarkup(stays);
  ok(staysMarkup.includes("wf-place-card-cta") && staysMarkup.includes("Check rates"), "PROBE: event stay fixture renders the in-card Check rates slot");
  const thing = React.createElement(ThingsCard, { r: { id: "tour", kind: "experience", title: "Sarasota Guided Mangrove Tunnel Kayak Tour", rating: 4.8, reviews: 240, price_from: 59, duration_min: 120 }, rank: 1, city: "Sarasota" });
  const sponsorRow = sponsoredPlaceById("rio-body-wax-gastonia");
  ok(!!sponsorRow, "PROBE: real sponsored registry row exists for the rendered sponsor adapter");
  const sponsorPick = sponsorRow ? hydrateSponsoredPlace(sponsorRow, { lat: sponsorRow.lat, lng: sponsorRow.lng }) : null;
  const sponsor = sponsorPick ? React.createElement(SponsoredPlaceCard, { pick: sponsorPick }) : null;
  const HomePlaceCard = await loadHomePlaceCard({ sourceOverrides: reserveClientOverride, hydrateBooking: !MUTATION });
  ok(typeof HomePlaceCard === "function", "PROBE: actual home PlaceCard compiled for its rendered adapter");
  const homeCard = HomePlaceCard ? React.createElement(HomePlaceCard, { p: place("home"), rank: 1, saved: false, liked: false, disliked: false, onDetail: noop, onSave: noop, onLike: noop, onDislike: noop, onShareCard: noop, line: null, onBadge: noop, city: "Sarasota" }) : null;
  // 2026-11-23: hydrated dense-card lock across HomePlaceCard, IconicPlaceCard,
  // and RailCard. Client-hydrated slots (ReserveCtaSlot via useReserveEntry,
  // home.js hotel BookingCTA, Viator cardProduct) used to return false during
  // SSR, letting stacked AwardBand + CreatorCardMark + 38px Reserve button push
  // the action row out of the locked 268px card while CI stayed green.
  const denseKekes = {
    id: "ChIJvdrqPr85w4gRA6C9TTnUdnY", name: "Keke's Breakfast Cafe",
    locality: "Lakewood Ranch", city: "Lakewood Ranch", state: "FL",
    address: "8205 Natures Way, Lakewood Ranch, FL 34202",
    rating: 4.8, reviews: 3845, priceNum: 1, priceLevel: "PRICE_LEVEL_INEXPENSIVE",
    types: ["breakfast_restaurant", "restaurant"], primaryType: "breakfast_restaurant",
    governed_score: 96, wfScore: 96, lat: 27.43396, lng: -82.42557, distMi: 12.9,
    tags: ["breakfast", "coffee", "value"], _testReserveLane: "handoff",
  };
  const denseCracker = {
    id: "ChIJs8X39n07w4gR0NEp6j5PNdc", name: "Cracker Barrel Old Country Store",
    locality: "Bradenton", city: "Bradenton", state: "FL",
    address: "636 67th Street Circle East, Bradenton, FL 34208",
    rating: 4.5, reviews: 5847, priceNum: 2, priceLevel: "PRICE_LEVEL_MODERATE",
    types: ["american_restaurant", "breakfast_restaurant", "restaurant"], primaryType: "american_restaurant",
    governed_score: 93, wfScore: 93, lat: 27.49, lng: -82.47, distMi: 9.5,
    tags: ["breakfast", "value"], _testReserveLane: "request",
  };
  const denseAtria = {
    id: "ChIJA-QkamE7w4gRfdzcxEHyPls", name: "ATRIA Cafe & Artisanal Sourdough Kitchen",
    locality: "Lakewood Ranch", city: "Lakewood Ranch", state: "FL",
    address: "4120 Lakewood Ranch Blvd, Bradenton, FL 34211",
    rating: 4.9, reviews: 1245, priceNum: 2, priceLevel: "PRICE_LEVEL_MODERATE",
    types: ["breakfast_restaurant", "restaurant"], primaryType: "breakfast_restaurant",
    governed_score: 97, wfScore: 97, lat: 27.41, lng: -82.44, distMi: 7.4,
    tags: ["breakfast", "coffee", "value"], _testReserveLane: "instant",
  };
  const denseAtriaNoCta = { ...denseAtria, types: ["cafe", "coffee_shop"], primaryType: "cafe", _testReserveLane: null };
  const denseHotel = {
    id: "wfh-days-inn-bradenton-near-the-gulf-27469", name: "Days Inn Bradenton - Near the Gulf Waterfront Suites",
    locality: "Bradenton", city: "Bradenton", state: "FL",
    address: "3506 1st Street West, Bradenton, FL 34205",
    rating: 4.4, reviews: 812, priceNum: 2, priceLevel: "PRICE_LEVEL_MODERATE",
    types: ["lodging", "hotel"], primaryType: "hotel",
    governed_score: 88, wfScore: 88, lat: 27.4989, lng: -82.5748, distMi: 6.2,
  };
  const denseViator = {
    ...place("dense-viator"), locality: "Sarasota", city: "Sarasota", state: "FL",
    // A real product-path shape: the card renders Book only for a viator.com
    // product URL with its own code (lib/placeProductHref.js, 2026-11-25).
    _testCardProduct: { url: "https://www.viator.com/tours/Sarasota/Clear-Kayak-Mangrove-Tour/d22408-12345P1", title: "Clear Kayak Mangrove Tour", code: "12345P1" },
  };
  const denseRingling = {
    id: "ChIJ6y2dx9g_w4gRWoZIRhLk-JI", name: "The John and Mable Ringling Museum of Art",
    locality: "Sarasota", city: "Sarasota", state: "FL",
    address: "5401 Bay Shore Rd, Sarasota, FL 34243",
    rating: 4.8, reviews: 9874, types: ["museum", "tourist_attraction"], primaryType: "museum",
    governed_score: 99, wfScore: 99, lat: 27.381, lng: -82.559, distMi: 16.6,
    trending: true, trend_reason: "Popular with locals",
    tags: ["museum", "crowd_favorite"],
  };
  const denseTrendingReserve = {
    ...denseKekes,
    trending: true, trend_reason: "Popular with locals",
  };
  const denseUnverifiedHotel = {
    id: "wfh-unverified-empty-cta-fixture", name: "Palmetto Riverside Bed & Breakfast",
    locality: "Palmetto", city: "Palmetto", state: "FL",
    address: "1102 Riverside Dr, Palmetto, FL 34221",
    rating: 4.8, reviews: 221, types: ["lodging", "hotel"], primaryType: "hotel",
    governed_score: 98, wfScore: 98, lat: 27.515, lng: -82.572, distMi: 10.7,
  };
  const DENSE_SPECIMENS = !MUTATION ? [
    { id: "home-award-where-reserve", cls: "wf-place-card-list", expectCta: true, expectAward: true, expectCredit: false, el: React.createElement(HomePlaceCard, { p: denseKekes, rank: 1, saved: false, liked: false, disliked: false, onDetail: noop, onSave: noop, onLike: noop, onDislike: noop, onShareCard: noop, line: "Big buttermilk pancakes and Belgian waffles", onBadge: noop, city: "Parrish" }) },
    { id: "home-creator-toppick-reserve", cls: "wf-place-card-list", expectCta: true, expectAward: true, expectCredit: true, el: React.createElement(HomePlaceCard, { p: denseCracker, rank: 2, saved: false, liked: false, disliked: false, onDetail: noop, onSave: noop, onLike: noop, onDislike: noop, onShareCard: noop, line: "Home-style country food and made-from-scratch biscuits served all day", onBadge: noop, city: "Parrish" }) },
    { id: "home-winner-creator-reserve", cls: "wf-place-card-list", expectCta: true, expectAward: true, expectCredit: true, el: React.createElement(HomePlaceCard, { p: denseAtria, rank: 1, saved: false, liked: false, disliked: false, onDetail: noop, onSave: noop, onLike: noop, onDislike: noop, onShareCard: noop, line: "Handcrafted sourdough loaves and creative breakfast tartines", onBadge: noop, city: "Parrish" }) },
    { id: "home-winner-creator-nocta", cls: "wf-place-card-list", expectCta: false, expectAward: true, expectCredit: true, el: React.createElement(HomePlaceCard, { p: denseAtriaNoCta, rank: 1, saved: false, liked: false, disliked: false, onDetail: noop, onSave: noop, onLike: noop, onDislike: noop, onShareCard: noop, line: "Handcrafted sourdough loaves and creative breakfast tartines", onBadge: noop, city: "Parrish" }) },
    { id: "home-hotel-check-rates", cls: "wf-place-card-list", expectCta: true, expectAward: false, expectCredit: false, el: React.createElement(HomePlaceCard, { p: denseHotel, rank: 1, saved: false, liked: false, disliked: false, onDetail: noop, onSave: noop, onLike: noop, onDislike: noop, onShareCard: noop, line: "Practical stay close to Bradenton beaches and downtown", onBadge: noop, city: "Parrish" }) },
    { id: "home-unverified-hotel-empty-cta", cls: "wf-place-card-list", expectCta: false, expectEmptyCta: true, expectAward: false, expectCredit: false, el: React.createElement(HomePlaceCard, { p: denseUnverifiedHotel, rank: 1, saved: false, liked: false, disliked: false, onDetail: noop, onSave: noop, onLike: noop, onDislike: noop, onShareCard: noop, line: "Historic bed and breakfast overlooking the Manatee River", onBadge: noop, city: "Parrish" }) },
    { id: "home-trending-deal-award", cls: "wf-place-card-list", expectCta: false, expectAward: true, expectCredit: false, el: React.createElement(HomePlaceCard, { p: denseRingling, rank: 2, saved: false, liked: false, disliked: false, onDetail: noop, onSave: noop, onLike: noop, onDislike: noop, onShareCard: noop, line: "Florida's official state art museum: a circus mogul's art collection, his mansion, and bayfront gardens", onBadge: noop, city: "Parrish" }) },
    { id: "home-trending-award-reserve", cls: "wf-place-card-list", expectCta: true, expectAward: true, expectCredit: false, el: React.createElement(HomePlaceCard, { p: denseTrendingReserve, rank: 1, saved: false, liked: false, disliked: false, onDetail: noop, onSave: noop, onLike: noop, onDislike: noop, onShareCard: noop, line: "Big buttermilk pancakes and Belgian waffles", onBadge: noop, city: "Parrish" }) },
    { id: "home-viator-book", cls: "wf-place-card-list", expectCta: false, expectBook: true, expectAward: false, expectCredit: false, el: React.createElement(HomePlaceCard, { p: denseViator, rank: 1, saved: false, liked: false, disliked: false, onDetail: noop, onSave: noop, onLike: noop, onDislike: noop, onShareCard: noop, line: "Guided kayak paddle through coastal mangrove tunnels", onBadge: noop, city: "Parrish" }) },
    { id: "iconic-award-reserve", cls: "wf-rail", expectCta: true, expectAward: true, expectCredit: false, el: React.createElement(Iconic, { place: denseKekes, rank: 1, href: `/p/${denseKekes.id}`, editorial: "Big buttermilk pancakes and Belgian waffles", onSave: noop, onLike: noop, onDislike: noop, onShare: noop }) },
    { id: "iconic-winner-creator-reserve", cls: "wf-rail", expectCta: true, expectAward: true, expectCredit: true, el: React.createElement(Iconic, { place: denseAtria, rank: 1, href: `/p/${denseAtria.id}`, editorial: "Handcrafted sourdough loaves and creative breakfast tartines", onSave: noop, onLike: noop, onDislike: noop, onShare: noop }) },
    { id: "rail-winner-creator-reserve", cls: "wf-rail", expectCta: true, expectAward: true, expectCredit: true, el: React.createElement(RailCard, { title: denseAtria.name, score: 9.7, rank: 1, href: `/p/${denseAtria.id}`, eyebrow: "Food", facts: ["4.9★ (1,245)", "$$", "7.4 mi"], take: "Handcrafted sourdough loaves and creative breakfast tartines", chips: [{ label: "Breakfast", icon: "🥞" }, { label: "Coffee", icon: "☕" }], creatorVideos: [{ creator: "cindy.selects", platform: "instagram" }], place: denseAtria, onSave: noop, onLike: noop, onDislike: noop, onShare: noop }) },
  ] : [];
  const section = (adapter, body, cls = "wf-rail") => `<section data-adapter="${adapter}"><div class="${cls}">${renderToStaticMarkup(body)}</div></section>`;
  const fixture = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{padding:0 13px;color:#fff;font:12px Inter,sans-serif}section[data-adapter]{display:block;margin:12px 0 24px}section[data-adapter]::before{content:attr(data-adapter);display:block;margin-bottom:6px;color:#86efac;font-weight:800}${WF_PLACE_CARD_CSS}</style></head><body style="margin:0;background:#040810">
  ${section("iconic", React.createElement(React.Fragment, null, iconic("iconic-a"), iconic("iconic-b")))}
  ${section("rail-card", React.createElement(React.Fragment, null, rail, richRail, richFall))}
  <section data-adapter="event-nearby-place-rail">${renderToStaticMarkup(event)}</section>
  <section data-adapter="event-stay-place-rail">${renderToStaticMarkup(stays)}</section>
  <div data-event-page style="margin:0 -13px"><style>${EVENT_EXPERIENCE_CSS}</style><main class="wf-event-experience"><div class="wf-event-wrap"><div style="padding:0 1px"><section style="margin:18px 14px 0">${renderToStaticMarkup(event)}</section><section style="margin:18px 14px 0">${renderToStaticMarkup(stays)}</section></div></div></main></div>
  ${section("things-to-do", React.createElement(React.Fragment, null, thing, thing))}
  ${section("skeleton", React.createElement(PlaceCardSkeleton, { count: 2, as: "div" }))}
  ${section("home-live-route", React.createElement(React.Fragment, null, homeCard, homeCard), "wf-place-card-list")}
  ${section("sponsored", React.createElement(React.Fragment, null, sponsor, sponsor))}
  <section data-adapter="guide-list-slot"><ol class="wf-place-card-list"><li class="wf-place-card-slot"><ul class="wf-place-card-slot-list">${renderToStaticMarkup(React.createElement(GuidePlaceCard, { place: place("guide-a"), rank: 1, editorial: "A verified local favorite." }))}</ul></li><li class="wf-place-card-slot"><ul class="wf-place-card-slot-list">${renderToStaticMarkup(React.createElement(GuidePlaceCard, { place: place("guide-b"), rank: 2, editorial: "A verified local favorite." }))}</ul></li></ol></section>
  ${Object.entries(SKIN_VARIANTS).map(([skin, markup]) => `<section data-skin="${skin}"><div class="wf-rail">${markup}</div></section>`).join("\n  ")}
  ${DENSE_SPECIMENS.map((s) => `<section data-dense-card="${s.id}"><div class="${s.cls}">${renderToStaticMarkup(s.el)}</div></section>`).join("\n  ")}
  ${MUTATION ? '<style>.wf-event-place-rail .wf-place-card{--wf-card-h:340px}.wf-event-place-rail .wf-place-card-name{font-size:22px}</style>' : ""}
  </body></html>`;
  const temp = mkdtempSync(path.join(ROOT, ".wf-card-standard-"));
  const fixturePath = path.join(temp, "fixture.html");
  writeFileSync(fixturePath, fixture);
  let browser;
  try {
    browser = await browserConfig.chromium.launch(browserConfig.options);
    rendered = true;
    for (const width of [320, 360, 390, 768, 900, 1440, 1920]) {
      const context = await browser.newContext({ viewport: { width, height: 1000 }, deviceScaleFactor: 1 });
      const page = await context.newPage();
      await page.goto("file://" + fixturePath, { waitUntil: "load" });
      // Readiness (2026-10-09): never measure before the font set is settled and two frames have run
      // at the requested viewport. The fixture loads no web fonts, so this is a no-op today; it keeps the
      // measurement deterministic if one is ever added, and an unsettled font set fails loudly.
      const ready = await page.evaluate(async () => { await document.fonts.ready; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return { status: document.fonts.status, iw: innerWidth }; });
      ok(ready.status === "loaded" && ready.iw === width, `PROBE ${width}px: fonts settled (status ${ready.status}) at the requested viewport (innerWidth ${ready.iw}) before measuring`);
      const measured = await page.evaluate(() => {
        const box = (node) => { const r = node.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom }; };
        const adapters = [...document.querySelectorAll("[data-adapter]")].map((host) => ({
          id: host.getAttribute("data-adapter"),
          cards: [...host.querySelectorAll(".wf-place-card")].map((card) => {
            const content = card.querySelector(".wf-place-card-content");
            const media = card.querySelector(".wf-place-card-media,.wf-place-card-sk-media");
            const score = card.querySelector(".wf-place-card-score");
            const name = card.querySelector(".wf-place-card-name,.wf-place-card-sk-line.is-title");
            const heading = card.querySelector(".wf-place-card-heading");
            const actions = card.querySelector(".wf-place-card-actions,.wf-place-card-sk-actions");
            const cs = getComputedStyle(card), contentCss = content ? getComputedStyle(content) : null, nameCss = name ? getComputedStyle(name) : null, actionCss = actions ? getComputedStyle(actions) : null;
            const headingCss = heading ? getComputedStyle(heading) : null;
            const headingTextWidth = name ? name.getBoundingClientRect().width - parseFloat(nameCss.paddingLeft || "0") - parseFloat(nameCss.paddingRight || "0") : null;
            return { box: box(card), scrollWidth: card.scrollWidth, hrefs: [...card.querySelectorAll("a[href]")].map((a) => a.getAttribute("href") || ""), root: [cs.height, cs.width, cs.borderRadius, cs.backgroundColor], content: contentCss ? [contentCss.paddingTop, contentCss.paddingRight, contentCss.paddingBottom, contentCss.paddingLeft] : null, name: nameCss ? [nameCss.fontSize, nameCss.lineHeight, nameCss.fontWeight] : null, headingTextWidth, extras: [...card.querySelectorAll(".wf-place-card-cta,.wf-rail-card-cta,.wf-place-card-credit,.wf-event-card-cost")].map(box), nameBox: name ? box(name) : null, labelFits: [...card.querySelectorAll(".wf-place-card-save,.wf-place-card-share,.wf-place-card-book,.wf-place-card-remind")].map(el => ({name:el.className, fits:el.scrollWidth <= el.clientWidth + 1, text:el.textContent, hasIcon:!!el.querySelector("svg")})), hasBooking: !!card.querySelector('.wf-place-card-book'), hasRemind: !!card.querySelector('.wf-place-card-remind'), actionStyles: Object.fromEntries(['save','like','dislike','share'].map(key => { const el = card.querySelector('.wf-place-card-' + key); if (!el) return [key,null]; const style = getComputedStyle(el); return [key,[style.height,style.fontSize,style.fontWeight,style.paddingLeft,style.paddingRight,style.borderRadius]]; })), actions: actionCss ? [actionCss.display, actionCss.gridTemplateColumns, actionCss.height, actionCss.columnGap] : null, media: media ? box(media) : null, score: score ? box(score) : null, controls: [...card.querySelectorAll(".wf-place-card-actions>*")].map(box) };
          }),
        }));
        const dense = [...document.querySelectorAll("[data-dense-card]")].map((host) => {
          const card = host.querySelector(".wf-place-card");
          if (!card) return { id: host.getAttribute("data-dense-card"), missing: true };
          const content = card.querySelector(".wf-place-card-content");
          const score = card.querySelector(".wf-place-card-score");
          const name = card.querySelector(".wf-place-card-name");
          const cta = card.querySelector(".wf-place-card-cta");
          const ctaInteractive = cta ? cta.querySelector("button,a") : null;
          const credit = card.querySelector(".wf-place-card-credit");
          const award = card.querySelector(".wf-place-card-award");
          const actions = card.querySelector(".wf-place-card-actions");
          const book = card.querySelector(".wf-place-card-actions > .wf-place-card-book");
          return {
            id: host.getAttribute("data-dense-card"),
            box: box(card),
            hasCtaClass: card.classList.contains("has-cta"),
            contentScrollH: content ? content.scrollHeight : 0,
            contentClientH: content ? content.clientHeight : 0,
            score: score ? box(score) : null,
            nameBox: name ? box(name) : null,
            cta: cta ? box(cta) : null,
            ctaEmpty: cta ? cta.children.length === 0 && !cta.textContent.trim() : false,
            ctaDisplay: cta ? getComputedStyle(cta).display : null,
            ctaPointerEvents: ctaInteractive ? getComputedStyle(ctaInteractive).pointerEvents : null,
            credit: credit ? box(credit) : null,
            award: award ? box(award) : null,
            actions: actions ? box(actions) : null,
            hasBook: !!book,
            controls: [...card.querySelectorAll(".wf-place-card-actions > *")].map(box),
          };
        });
        return { innerWidth, scrollWidth: document.documentElement.scrollWidth, adapters, dense };
      });
      renderedMetrics.push({ width, ...measured });
      if (REQUIRE_BROWSER && !MUTATION && [320, 390, 1440].includes(width)) {
        await page.screenshot({ path: path.join(ARTIFACT_DIR, `place-card-standard-${width}.png`), fullPage: true });
      }
      // The rich Fall card is the standard card: one CTA row, four action buttons inside the card box, plus the
      // Remind me bell an upcoming event page card always carries (lib/eventReminderFacts.js), also inside the box.
      if (width === 320 && !MUTATION) {
        const rich = await page.evaluate(() => {
          const card = [...document.querySelectorAll('[data-adapter="rail-card"] .wf-rail-card')].find((el) => el.textContent.includes("Sweetfields"));
          if (!card) return null;
          const body = card.getBoundingClientRect();
          return { ctas: card.querySelectorAll(".wf-rail-card-cta").length, buttons: card.querySelectorAll(".wf-place-card-actions>button").length, reminds: card.querySelectorAll(".wf-place-card-actions>.wf-place-card-remind").length, outside: [...card.querySelectorAll(".wf-place-card-actions>button")].filter((c) => { const r = c.getBoundingClientRect(); return r.bottom > body.bottom + 1 || r.right > body.right + 1; }).length };
        });
        // 2026-10-09 suspected cause of the 320px-only flake (reproduced by forcing an emoji fallback; CI's actual fallback font was never observed): the partner CTA "Tickets at Undercover Tourist ↗" is
        // ~143.2px of text; its U+2197 comes from a host-chosen FALLBACK font (143.2-145.4px in text fonts,
        // 147.7px when Noto Color Emoji wins), and the old 4px padding left a 143px content box. Assert (a) the
        // text box fits the content box with real slack, not only the rounded scrollWidth, and (b) no color
        // emoji font supplied any glyph in the label.
        const ctaFit = await page.evaluate(() => {
          const a = [...document.querySelectorAll('[data-adapter="rail-card"] .wf-rail-card')].find((el) => el.textContent.includes("Sweetfields"))?.querySelector(".wf-rail-card-cta");
          if (!a) return null;
          const cs = getComputedStyle(a), range = document.createRange(); range.selectNodeContents(a);
          return { inner: a.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), text: range.getBoundingClientRect().width };
        });
        ok(ctaFit && ctaFit.text <= ctaFit.inner, `PROBE 320px: partner CTA text box fits its content box without relying on padding (text ${ctaFit && ctaFit.text.toFixed(2)}px vs content ${ctaFit && ctaFit.inner.toFixed(2)}px)`);
        const cdp = await context.newCDPSession(page);
        await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
        const dom = await cdp.send("DOM.getDocument", { depth: -1 });
        const ctaNodes = (await cdp.send("DOM.querySelectorAll", { nodeId: dom.root.nodeId, selector: '[data-adapter="rail-card"] .wf-rail-card-cta' })).nodeIds;
        let nodeId = null;
        for (const id of ctaNodes) { const h = (await cdp.send("DOM.getOuterHTML", { nodeId: id })).outerHTML; if (/Undercover Tourist/.test(h)) { nodeId = id; break; } }
        const platform = nodeId ? (await cdp.send("CSS.getPlatformFontsForNode", { nodeId })).fonts.map((f) => f.familyName) : null;
        ok(platform && platform.length > 0 && !platform.some((name) => /emoji/i.test(name)), `PROBE 320px: partner CTA glyphs come from text fonts only, no color emoji font (got ${JSON.stringify(platform)})`);
        ok(rich && rich.ctas === 1 && rich.buttons === 5 && rich.reminds === 1 && rich.outside === 0, "PROBE 320px: rich Fall card has one CTA and all five action buttons (Save, like, dislike, Remind me, Share) inside the card");
        // 2026-10-06: the long partner label ("Park tickets at Undercover Tourist ↗") wrapped to
        // two lines because the nowrap/ellipsis rule only covered `.wf-place-card-cta>a`, not the
        // bare `<a class="wf-rail-card-cta">`. Assert ONE LINE BOX on the rendered anchor.
        const ctaLines = await page.evaluate(() => {
          const a = [...document.querySelectorAll('[data-adapter="rail-card"] .wf-rail-card')].find((el) => el.textContent.includes("Sweetfields"))?.querySelector(".wf-rail-card-cta");
          if (!a) return null;
          const lines = () => { const range = document.createRange(); range.selectNodeContents(a); return new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size; };
          const cs = getComputedStyle(a);
          const real = lines();
          const original = a.textContent;
          a.textContent = "Park tickets at Undercover Tourist and Friends of the Florida Theme Parks \u2197"; // stress: far too long for any box
          const stressed = lines(), stressedH = a.getBoundingClientRect().height;
          a.textContent = original;
          return { sw: a.scrollWidth, cw: a.clientWidth, lineTops: real, stressed, stressedH, whiteSpace: cs.whiteSpace, height: a.getBoundingClientRect().height, text: original, overflow: cs.textOverflow };
        });
        ok(ctaLines && ctaLines.lineTops === 1 && ctaLines.stressed === 1 && ctaLines.stressedH <= 34 && ctaLines.whiteSpace === "nowrap" && ctaLines.overflow === "ellipsis" && ctaLines.height <= 34, `PROBE 320px: long partner CTA label is ONE line box, nowrap + ellipsis (got ${JSON.stringify(ctaLines)})`);
      }
      await context.close();
      ok(measured.innerWidth === width, `PROBE ${width}px: achieved viewport equals requested viewport (got ${measured.innerWidth})`);
      ok(measured.adapters.length === Object.keys(FIXTURE_CARD_COUNTS).length && new Set(measured.adapters.map((adapter) => adapter.id)).size === Object.keys(FIXTURE_CARD_COUNTS).length && measured.adapters.every((adapter) => adapter.cards.length === FIXTURE_CARD_COUNTS[adapter.id]), `PROBE ${width}px: all nine real adapters match their exact fixture inventory (three RailCard states, two of each other adapter)`);
      const live = measured.adapters.filter((adapter) => adapter.id !== "skeleton").flatMap((adapter) => adapter.cards.map((card) => ({ ...card, adapter: adapter.id })));
      const routed = live.filter((card) => card.adapter === "iconic" || card.adapter === "rail-card").flatMap((card) => card.hrefs || []);
      ok(live.length === LIVE_CARD_COUNT && routed.some((href) => href.startsWith("/p/")) && routed.every((href) => !href.startsWith("/places/")), `PROBE ${width}px: ${LIVE_CARD_COUNT} live cards measured and stale /places inputs cannot escape the shared place-card renderers (got ${live.length})`);
      const STACKED = new Set(["home-live-route", "guide-list-slot"]);
      const expectedRailWidth = Math.min(PLACE_CARD_MAX_WIDTH_PX, (width - PLACE_CARD_PAGE_GUTTER_PX * 2 - (PLACE_CARD_PHONE_PEEK - 1) * PLACE_CARD_GAP_PX) / PLACE_CARD_PHONE_PEEK);
      const listFills = width < PLACE_CARD_LIST_FILL_BELOW_PX;
      const expectedListWidth = listFills ? width - PLACE_CARD_PAGE_GUTTER_PX * 2 : Math.min(PLACE_CARD_MAX_WIDTH_PX, width - PLACE_CARD_PAGE_GUTTER_PX * 2);
      for (const card of live) {
        const stacked = STACKED.has(card.adapter);
        const expectedWidth = stacked ? expectedListWidth : expectedRailWidth;
        if (stacked) {
          ok(Math.abs(card.box.h - PLACE_CARD_HEIGHT_PX) <= 1, `${width}px ${card.adapter}: stacked list is the shared ${PLACE_CARD_HEIGHT_PX}px height (got ${card.box.h})`);
          if (card.media && card.box.w > 0) {
            ok(Math.abs(card.media.h - card.box.h) <= 2.5, `${width}px ${card.adapter}: stacked photo column is the full card height minus the 1px border (got ${card.media.h})`);
          }
          if (listFills || expectedListWidth < PLACE_CARD_MAX_WIDTH_PX - 0.5) {
            ok(card.box.x <= PLACE_CARD_PAGE_GUTTER_PX + 1, `${width}px ${card.adapter}: stacked card shares the 13px left gutter (x=${card.box.x})`);
            ok(width - card.box.right <= PLACE_CARD_PAGE_GUTTER_PX + 2, `${width}px ${card.adapter}: no peek dead-strip on the right (right gutter ${(width - card.box.right).toFixed(1)}px)`);
          }
        } else {
          ok(Math.abs(card.box.h - PLACE_CARD_HEIGHT_PX) <= 0.5, `${width}px ${card.adapter}: computed height is ${PLACE_CARD_HEIGHT_PX}px (got ${card.box.h})${MUTATION && card.adapter.startsWith("event-") ? " — RENDER mutation caught" : ""}`);
        }
        ok(card.box.w > 0 && (card.box.w <= PLACE_CARD_MAX_WIDTH_PX + 0.5 || (stacked && listFills)) && card.box.w <= width + 0.5, `${width}px ${card.adapter}: width is positive, capped, and clamped to its viewport (got ${card.box.w})`);
        ok(Math.abs(card.box.w - expectedWidth) <= 1, `${width}px ${card.adapter}: computed width follows the ${stacked ? "stacked-list fill" : "rail peek"} formula (expected ${expectedWidth.toFixed(2)}, got ${card.box.w})`);
        ok(card.scrollWidth <= card.box.w + 1, `${width}px ${card.adapter}: card content does not overflow horizontally`);
        if ((width === 320 || width === 360) && card.headingTextWidth != null) ok(card.headingTextWidth >= 120, `${width}px ${card.adapter}: title keeps at least 120px of readable line width (got ${card.headingTextWidth})`);
        if (card.score) {
          ok(card.score.x >= card.box.x - 1 && card.score.right <= card.box.right + 1 && card.score.y >= card.box.y - 1 && card.score.bottom <= card.box.bottom + 1, `${width}px ${card.adapter}: score badge stays inside the card`);
          if (card.media) ok(card.score.x >= card.media.right - 1, `${width}px ${card.adapter}: score stays clear of the photo`);
          ok(card.score.y - card.box.y <= 24 && card.box.right - card.score.right <= 24, `${width}px ${card.adapter}: score preserves the owner’s top-right placement`);
          if (card.nameBox) ok(!(Math.min(card.score.right, card.nameBox.right) - Math.max(card.score.x, card.nameBox.x) > 1 && Math.min(card.score.bottom, card.nameBox.bottom) - Math.max(card.score.y, card.nameBox.y) > 1), `${width}px ${card.adapter}: score never overlaps the title`);
        }
        for (const label of card.labelFits) ok(label.fits, `${width}px ${card.adapter}: action label fits without clipping (${label.name})`);
        // 2026-09-23 — CI failed intermittently on EXACTLY the assertion above
        // (every surface, only wf-place-card-save, only sub-430px) with a
        // scrollWidth===clientWidth hairline fit, never locally. Root cause:
        // the label's text carried a literal "♡"/"♥" character outside every
        // common UI sans font, so the browser substituted a FALLBACK font for
        // just that glyph, and which fallback won was a font-cache race on a
        // freshly provisioned runner. The fix replaced the character with a
        // real <svg> (no glyph left for a font to disagree about). This
        // structurally re-closes that vector for every surface, every run —
        // if it ever regressed (the character came back, or a NEW surface
        // introduced it) the guard would catch it here, at the same
        // assertion that flaked, before it could flake again.
        const saveLabel = card.labelFits.find((l) => l.name.split(" ")[0] === "wf-place-card-save");
        if (saveLabel) {
          ok(!/[♡♥]/.test(saveLabel.text), `${width}px ${card.adapter}: Save label carries no raw heart glyph (U+2661/U+2665) that a fallback font could re-substitute (text was ${JSON.stringify(saveLabel.text)})`);
          ok(saveLabel.hasIcon, `${width}px ${card.adapter}: Save label's heart is a real <svg> (font-independent), not a text glyph`);
        }
        ok(card.controls.length >= 4, `${width}px ${card.adapter}: positive control found at least four action controls (got ${card.controls.length})`);
        for (const control of card.controls) ok(control.x >= card.box.x - 1 && control.right <= card.box.right + 1 && control.y >= card.box.y - 1 && control.bottom <= card.box.bottom + 1, `${width}px ${card.adapter}: action control stays inside card body`);
        for (const extra of card.extras) {
          ok(extra.h > 0 && extra.x >= card.box.x - 1 && extra.right <= card.box.right + 1 && extra.y >= card.box.y - 1 && extra.bottom <= card.box.bottom + 1, `${width}px ${card.adapter}: CTA and creator credit stay visible inside the card`);
          for (const control of card.controls) ok(!(Math.min(extra.right, control.right) - Math.max(extra.x, control.x) > 1 && Math.min(extra.bottom, control.bottom) - Math.max(extra.y, control.y) > 1), `${width}px ${card.adapter}: CTA/creator credit never overlaps reactions`);
        }
        for (let i = 0; i < card.controls.length; i++) for (let j = i + 1; j < card.controls.length; j++) {
          const a = card.controls[i], b = card.controls[j];
          const ox = Math.min(a.right, b.right) - Math.max(a.x, b.x), oy = Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y);
          ok(!(ox > 1 && oy > 1), `${width}px ${card.adapter}: action controls ${i + 1}/${j + 1} do not overlap`);
        }
      }
      const reference = live.find((card) => card.adapter === "iconic");
      for (const card of live.filter((candidate) => candidate.adapter !== "things-to-do" || candidate.name)) {
        const stacked = STACKED.has(card.adapter);
        ok(card.root[0] === reference.root[0] && card.root[2] === reference.root[2], `${width}px ${card.adapter}: critical root height/radius match IconicPlaceCard`);
        if (card.content && reference.content) ok(JSON.stringify(card.content) === JSON.stringify(reference.content), `${width}px ${card.adapter}: content padding matches IconicPlaceCard`);
        if (card.name && reference.name) ok(JSON.stringify(card.name) === JSON.stringify(reference.name), `${width}px ${card.adapter}: title typography matches IconicPlaceCard`);
        if (card.media && reference.media) ok(Math.abs(card.media.w - reference.media.w) <= 1.5, `${width}px ${card.adapter}: photo column matches the rail card (${card.media.w} vs ${reference.media.w}) — one photo size everywhere`);
        if (!stacked && card.actions && reference.actions) {
          ok(card.actions[0] === reference.actions[0] && card.actions[3] === reference.actions[3], `${width}px ${card.adapter}: action display and spacing match IconicPlaceCard`);
          if (card.controls.length === reference.controls.length) ok(card.actions[1] === reference.actions[1], `${width}px ${card.adapter}: equal control counts use equal action tracks`);
          else ok(card.controls.length === 5 && (card.hasBooking || card.hasRemind), `${width}px ${card.adapter}: the only extra actions are the existing booking control and the Remind me bell (event cards)`);
        }
      }
      for (const card of live.filter((candidate) => !STACKED.has(candidate.adapter))) for (const key of ['save','like','dislike','share']) {
        ok(card.actionStyles[key] && JSON.stringify(card.actionStyles[key]) === JSON.stringify(reference.actionStyles[key]), `${width}px ${card.adapter}: ${key} height, font, padding and radius match the shared action`);
      }
      const allStandardHeights = live.map((card) => card.box.h);
      ok(allStandardHeights.length >= 2, `PROBE ${width}px: at least two standard cards were measured for height equality`);
      const heightSpread = Math.max(...allStandardHeights) - Math.min(...allStandardHeights);
      ok(allStandardHeights.every((h) => Math.abs(h - PLACE_CARD_HEIGHT_PX) <= 1),
        `${width}px: every standard card is ${PLACE_CARD_HEIGHT_PX}±1px (got ${[...new Set(allStandardHeights.map((h) => h.toFixed(2)))].join(", ")})`);
      ok(heightSpread <= 1, `${width}px: two standard cards must not differ in outer height (spread ${heightSpread.toFixed(2)}px)`);
      const skeletons = measured.adapters.find((adapter) => adapter.id === "skeleton")?.cards || [];
      for (const card of skeletons) {
        ok(Math.abs(card.box.h - PLACE_CARD_HEIGHT_PX) <= 1, `${width}px skeleton: height matches the live 268px card`);
        ok(Math.abs(card.box.w - expectedRailWidth) <= 1, `${width}px skeleton: width matches the rail peek formula`);
      }
      const skeletonHeights = skeletons.map((card) => card.box.h);
      if (skeletonHeights.length && allStandardHeights.length) {
        const union = [...allStandardHeights, ...skeletonHeights];
        ok(Math.max(...union) - Math.min(...union) <= 1, `${width}px: list/rail skeleton and hydrated cards share one 268px height`);
      }
      ok(measured.scrollWidth <= width + 1, `${width}px: fixture has no horizontal page overflow (scrollWidth ${measured.scrollWidth})`);
      if (!MUTATION) {
        const denseById = new Map((measured.dense || []).map((item) => [item.id, item]));
        ok(denseById.size === DENSE_SPECIMENS.length, `PROBE ${width}px dense: all ${DENSE_SPECIMENS.length} hydrated dense place-card specimens rendered (got ${denseById.size})`);
        const overlaps = (a, b) => Math.min(a.right, b.right) - Math.max(a.x, b.x) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y) > 1;
        const insideCard = (el, card) => el.x >= card.x - 1 && el.right <= card.right + 1 && el.y >= card.y - 1 && el.bottom <= card.bottom + 1;
        for (const spec of DENSE_SPECIMENS) {
          const d = denseById.get(spec.id);
          ok(!!d && !d.missing && Math.abs(d.box.h - PLACE_CARD_HEIGHT_PX) <= 1, `${width}px dense ${spec.id}: keeps locked ${PLACE_CARD_HEIGHT_PX}px standard height (got ${d && d.box ? d.box.h : "missing"})`);
          if (!d || d.missing) continue;
          if (spec.expectCta) {
            ok(!!d.cta && d.cta.h >= 24, `PROBE ${width}px dense ${spec.id}: in-card CTA rendered with visible height (got ${d.cta ? d.cta.h.toFixed(1) : "none"})`);
            ok(d.ctaPointerEvents === "auto", `${width}px dense ${spec.id}: CTA is interactive (pointer-events:auto even inside home.js pointer-events:none layout, got ${d.ctaPointerEvents})`);
          }
          if (spec.expectEmptyCta) {
            ok(d.ctaEmpty && d.ctaDisplay === "none" && (!d.cta || d.cta.h === 0) && !d.hasCtaClass, `${width}px dense ${spec.id}: empty hotel CTA wrapper collapses cleanly (display:${d.ctaDisplay}, h:${d.cta ? d.cta.h : "none"}, hasCta:${d.hasCtaClass})`);
          }
          if (spec.expectBook) ok(d.hasBook, `PROBE ${width}px dense ${spec.id}: inline Book CTA rendered inside action row`);
          if (spec.expectAward) ok(!!d.award && d.award.h > 0, `PROBE ${width}px dense ${spec.id}: award band rendered inside dense card`);
          if (spec.expectCredit) ok(!!d.credit && d.credit.h > 0, `PROBE ${width}px dense ${spec.id}: creator credit rendered inside dense card`);
          ok(d.contentScrollH <= d.contentClientH + 2, `${width}px dense ${spec.id}: card content does not vertically overflow the 268px box (scrollH ${d.contentScrollH} vs clientH ${d.contentClientH})`);
          ok(d.controls.length >= 4 && d.controls.every((c) => c.h >= 24 && insideCard(c, d.box)), `${width}px dense ${spec.id}: all ${d.controls.length} action buttons stay completely inside the 268px card`);
          if (d.cta && !spec.expectEmptyCta) {
            ok(insideCard(d.cta, d.box) && d.controls.every((c) => !overlaps(d.cta, c)), `${width}px dense ${spec.id}: CTA stays inside the 268px card and clear of action controls`);
            if (d.actions) ok(d.cta.bottom <= d.actions.y + 1, `${width}px dense ${spec.id}: CTA sits above the bottom action row (cta.bottom ${d.cta.bottom.toFixed(1)} vs actions.top ${d.actions.y.toFixed(1)})`);
          }
          if (d.credit) {
            ok(insideCard(d.credit, d.box) && d.controls.every((c) => !overlaps(d.credit, c)), `${width}px dense ${spec.id}: creator credit stays inside the 268px card and clear of action controls`);
            if (d.cta) ok(d.credit.bottom <= d.cta.y + 1 && !overlaps(d.credit, d.cta), `${width}px dense ${spec.id}: creator credit sits cleanly above CTA without overlap`);
          }
          if (d.score && d.nameBox) ok(!overlaps(d.score, d.nameBox), `${width}px dense ${spec.id}: score badge never overlaps title`);
        }
      }
    }

    // ── RED-PROOF: the font-substitution flake, forced and re-checked ──────
    // 2026-09-23. The two real CI failures never reproduced locally, because
    // they depended on which font a freshly provisioned runner's font-cache
    // handed Chromium for a glyph outside the UA control font — not anything
    // this repo's fixture controls. That made the ORIGINAL bug untestable on
    // demand. It no longer needs to be: the fix removed the glyph, so a
    // fallback font has nothing left to substitute for the icon, and the
    // label text itself is now plain ASCII, which every font can render. This
    // block proves that by forcing a DELIBERATELY MISMATCHED font onto the
    // action row (one already measured to reproduce the original bug when it
    // still had the character — a `git stash` back to the raw-glyph version
    // and a run of this same block failed on exactly this assertion, at
    // exactly this width, before the fix) and asserting Save/Share still fit.
    // A silently-ignored font override would make this a no-op stress test,
    // which is exactly the trap CLAUDE.md's "the mutation must be proven to
    // apply" lesson warns about — so it first proves the override actually
    // changed rendering (a control string measurably widens) before trusting
    // a pass on the real labels.
    //
    // This block is also the ONLY place in this file that ever renders the
    // "Saved" (is-active) button state — the census loop above only ever
    // renders "Save" (unsaved) across all 8 adapters. Writing it surfaced a
    // second, genuinely deterministic bug that had nothing to do with font
    // fallback: "Saved" is one letter longer than "Save", and it clipped by a
    // real, reproducible 2px (scrollWidth 44 vs clientWidth 42, ordinary
    // unforced font, every run, every width) under the padding this fix
    // first gave Save. Fixed alongside the glyph removal — see the CSS
    // comment above `.wf-sheet-card-actions>.wf-place-card-save` in
    // app/components/css.js.
    if (browser && !MUTATION) {
      const page = await browser.newPage({ viewport: { width: 320, height: 700 }, deviceScaleFactor: 1 });
      // The stress font must be installed AND must actually differ from the font
      // the action buttons already get (a <button> uses the platform's control
      // font, which on Linux may itself be DejaVu Sans). So probe candidates on a
      // real <button> and use the first one that measurably changes "Saved".
      // FreeSans and Liberation come with `playwright install --with-deps`, so a
      // CI runner always has at least one; if none differs, the setup assertion
      // below fails loudly instead of running a stress test that proves nothing.
      const STRESS_CANDIDATES = ["DejaVu Sans", "FreeSans", "Liberation Serif", "FreeSerif"];
      await page.setContent(`<!doctype html><html><body style="margin:0">
        <button id="probe-normal">Saved</button>
        ${STRESS_CANDIDATES.map((f, i) => `<button id="probe-${i}" style="font-family:'${f}'!important">Saved</button>`).join("")}
      </body></html>`, { waitUntil: "load" });
      const probe = await page.evaluate((n) => {
        const w = (id) => { const r = document.createRange(); r.selectNodeContents(document.getElementById(id)); return r.getBoundingClientRect().width; };
        return { normal: w("probe-normal"), forced: Array.from({ length: n }, (_, i) => w(`probe-${i}`)) };
      }, STRESS_CANDIDATES.length);
      const pick = probe.forced.findIndex((width) => Math.abs(width - probe.normal) > 2);
      const STRESS_FONT = pick >= 0 ? STRESS_CANDIDATES[pick] : null;
      ok(STRESS_FONT !== null, `RED-PROOF SETUP: a mismatched font measurably changes a button's "Saved" (normal ${probe.normal.toFixed(1)}px; ${STRESS_CANDIDATES.map((f, i) => `${f} ${probe.forced[i].toFixed(1)}px`).join(", ")}) — without one the stress rows below would prove nothing`);
      // Each row below has exactly the 4 grid ITEMS the real card ever renders at
      // once (one save-state button + like + dislike + share) against the grid's 4
      // explicit `grid-template-columns` tracks (44px 26px 26px minmax(0,1fr)) — the
      // real product never puts both "Save" and "Saved" in the same row, and doing
      // so here would leave one row with 5 items against 4 tracks, which makes CSS
      // Grid auto-placement wrap the extra item into an implicit row and assign
      // column widths that do not match either real state.
      const stressRow = (saveButtonHtml) => `<div class="wf-place-card"><div class="wf-place-card-actions wf-sheet-card-actions">
      ${saveButtonHtml}
      <button class="wf-place-card-like">x</button><button class="wf-place-card-dislike">x</button>
      <button class="wf-place-card-share">&#8599; Share</button>
      </div></div>`;
      const stressHtml = `<!doctype html><html><head><style>*{box-sizing:border-box}${WF_PLACE_CARD_CSS}
      .wf-place-card-actions>a,.wf-place-card-actions>button,.wf-place-card-actions>span{font-family:'${STRESS_FONT || "none"}'!important}
      </style></head><body style="margin:0;padding:0 13px;background:#040810">
      ${stressRow(`<button class="wf-place-card-save">${HeartSvgMarkup}Save</button>`)}
      ${stressRow(`<button class="wf-place-card-save is-active">${HeartSvgMarkup}Saved</button>`)}
      </body></html>`;
      await page.setContent(stressHtml, { waitUntil: "load" });
      const labels = await page.evaluate(() => [...document.querySelectorAll(".wf-place-card-save,.wf-place-card-share")].map((el) => ({
        name: el.className, text: el.textContent, fits: el.scrollWidth <= el.clientWidth + 1,
      })));
      await page.close();
      for (const label of labels) {
        ok(label.fits, `RED-PROOF 320px: action label still fits under a forced mismatched font (${STRESS_FONT}; ${label.name}, text ${JSON.stringify(label.text)}) — the scenario (a different font rendering the label) that made the original guard flake in CI`);
      }
    }
    // 2026-10-14: every ACTION LABEL in a place card must fit its content box with >= 2px slack, in every skin.
    // Production 320px measurements found the Christmas and spooky partner CTAs ("Tickets at Undercover
    // Tourist ↗") and the event-page "↗ Share" truncated while this guard only ever measured the unskinned CTA.
    // Each variant carries a positive control (it rendered, the skin class really applied, and the skin's own
    // computed style differs from the base CTA) so a fixture that silently drops a skin cannot pass.
    if (browser && !MUTATION) {
      const SLACK_PX = 2;
      const skinNames = Object.keys(SKIN_VARIANTS);
      for (const width of [320, 360, 375, 390, 414, 430]) {
        const context = await browser.newContext({ viewport: { width, height: 1000 }, deviceScaleFactor: 1 });
        const page = await context.newPage();
        await page.goto("file://" + fixturePath, { waitUntil: "load" });
        await page.evaluate(async () => { await document.fonts.ready; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); });
        const fits = await page.evaluate(() => {
          const fit = (el) => {
            const cs = getComputedStyle(el), range = document.createRange(); range.selectNodeContents(el);
            return { label: el.textContent.trim(), inner: el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), text: range.getBoundingClientRect().width, font: cs.fontSize, bg: cs.backgroundImage, border: cs.borderTopColor };
          };
          // Production draws anchors in Inter (app/fonts.js) and buttons in the platform control face. A runner
          // without Inter would measure the CTA narrower than production did (143.2px vs the real 148.48px), so
          // the CTA text width is scaled by (Inter width / this runner's width) of one fixed reference string; the
          // scale is exactly 1 where Inter is installed and never below 1.
          const INTER_REF_100PX_800 = 1562.953125;
          const probeSpan = document.createElement("span");
          probeSpan.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;font-weight:800;font-size:100px;font-family:" + getComputedStyle(document.querySelector("[data-skin] .wf-rail-card-cta")).fontFamily;
          probeSpan.textContent = "Tickets at Undercover Tourist \u2197";
          document.body.appendChild(probeSpan);
          const ctaScale = Math.max(1, INTER_REF_100PX_800 / probeSpan.getBoundingClientRect().width);
          probeSpan.remove();
          const out = { iw: innerWidth, ctaScale, skins: {}, eventShares: [] };
          for (const host of document.querySelectorAll("[data-skin]")) {
            const card = host.querySelector(".wf-place-card");
            const cta = card && card.querySelector(".wf-rail-card-cta");
            const share = card && card.querySelector(".wf-place-card-share");
            const remindEl = card && card.querySelector(".wf-place-card-remind");
            const remind = remindEl ? (() => {
              const label = remindEl.querySelector(".wf-remind-label"), svg = remindEl.querySelector("svg");
              const rb = remindEl.getBoundingClientRect(), cb = card.getBoundingClientRect(), lb = label ? label.getBoundingClientRect() : null;
              const labelShown = !!label && getComputedStyle(label).display !== "none";
              const ctaEl = card.querySelector(".wf-rail-card-cta"), cta2 = ctaEl ? ctaEl.getBoundingClientRect() : null;
              const siblings = [...remindEl.parentElement.children].filter((n) => n !== remindEl).map((n) => n.getBoundingClientRect());
              const overlap = siblings.some((o) => Math.min(rb.right, o.right) - Math.max(rb.left, o.left) > 0.5 && Math.min(rb.bottom, o.bottom) - Math.max(rb.top, o.top) > 0.5);
              return {
                aria: remindEl.getAttribute("aria-label"), labelShown, svgShown: !!svg && getComputedStyle(svg).display !== "none", w: rb.width, h: rb.height,
                insideCard: rb.left >= cb.left - 0.5 && rb.right <= cb.right + 0.5 && rb.top >= cb.top - 0.5 && rb.bottom <= cb.bottom + 0.5,
                clipped: remindEl.scrollWidth > remindEl.clientWidth + 0.5,
                labelGapLeft: labelShown ? lb.left - rb.left : null, labelGapRight: labelShown ? rb.right - lb.right : null,
                overlapsControl: overlap, overlapsCta: !!cta2 && Math.min(rb.right, cta2.right) - Math.max(rb.left, cta2.left) > 0.5 && Math.min(rb.bottom, cta2.bottom) - Math.max(rb.top, cta2.top) > 0.5,
                rowH: remindEl.parentElement.getBoundingClientRect().height, text: remindEl.textContent.trim(),
              };
            })() : null;
            out.skins[host.getAttribute("data-skin")] = { remind, cardClass: card ? card.className : "", cta: cta ? (({ text, ...rest }) => ({ ...rest, text: text * ctaScale }))(fit(cta)) : null, ghost: !!(card && card.querySelector(".wf-spooky-ghost")), share: share ? fit(share) : null };
          }
          for (const share of document.querySelectorAll("[data-event-page] .wf-place-card-share")) out.eventShares.push(fit(share));
          return out;
        });
        await context.close();
        ok(fits.iw === width, `PROBE ${width}px skins: achieved viewport equals requested (got ${fits.iw})`);
        const baseBg = fits.skins.base && fits.skins.base.cta ? fits.skins.base.cta.bg : null;
        const skinClass = { christmas: "wf-christmas-card", spooky: "wf-spooky-card", fall: "wf-fall-card", award: "is-award-winner" };
        for (const skin of skinNames) {
          const v = fits.skins[skin];
          ok(!!v && !!v.cta && !!v.share, `PROBE ${width}px ${skin}: partner CTA and Share both rendered`);
          if (!v || !v.cta || !v.share) continue;
          if (skinClass[skin]) ok(v.cardClass.split(/\s+/).includes(skinClass[skin]), `PROBE ${width}px ${skin}: card root carries ${skinClass[skin]} (got "${v.cardClass}")`);
          if (skin === "spooky") ok(v.ghost, `PROBE ${width}px spooky: ghost glyph span rendered inside the CTA`);
          if (skin === "christmas" || skin === "spooky" || skin === "fall") ok(v.cta.bg !== baseBg || v.cta.border !== fits.skins.base.cta.border, `PROBE ${width}px ${skin}: skinned CTA computed style differs from the base CTA (skin CSS actually applied)`);
          ok(/Tickets at Undercover Tourist/.test(v.cta.label), `PROBE ${width}px ${skin}: CTA carries the full partner label (got ${JSON.stringify(v.cta.label)})`);
          // REMIND ME (2026-10-14): the bell is in every skin's row at every phone width. <=410px it is icon-only
          // (aria-label "Remind me", label hidden, 26px track); <=340px it is a full-width second line with its
          // label; 411px and wider it keeps its label. In every case it is whole, inside the card, clear of its
          // neighbours and the CTA, and a visible label keeps >=2px each side.
          const r = v.remind;
          ok(!!r, `PROBE ${width}px ${skin}: the Remind me button rendered in the action row`);
          if (r) {
            ok(r.aria === "Remind me" && r.svgShown, `${width}px ${skin}: Remind me has aria-label "Remind me" and a visible bell (got ${JSON.stringify(r.aria)}, bell ${r.svgShown})`);
            ok(r.insideCard && !r.clipped && !r.overlapsControl && !r.overlapsCta, `${width}px ${skin}: Remind me is inside the card, unclipped, and clear of its neighbours and the CTA (${JSON.stringify({ inside: r.insideCard, clipped: r.clipped, overlap: r.overlapsControl, cta: r.overlapsCta, w: r.w })})`);
            const wantLabel = width <= 340 || width > 410;
            ok(r.labelShown === wantLabel, `${width}px ${skin}: Remind me label is ${wantLabel ? "shown" : "hidden (icon-only)"} at this width (labelShown=${r.labelShown})`);
            if (r.labelShown) ok(r.labelGapLeft >= SLACK_PX && r.labelGapRight >= SLACK_PX, `${width}px ${skin}: Remind me label keeps >=${SLACK_PX}px each side (left ${r.labelGapLeft && r.labelGapLeft.toFixed(2)}, right ${r.labelGapRight && r.labelGapRight.toFixed(2)})`);
            else ok(r.w >= 24 && r.h >= 28, `${width}px ${skin}: icon-only Remind me keeps a tappable box (${r.w.toFixed(1)}x${r.h.toFixed(1)})`);
            if (width <= 340) ok(r.rowH >= 60 && r.w >= 140, `${width}px ${skin}: below 341px the bell is a full-width second line (row ${r.rowH.toFixed(1)}px tall, bell ${r.w.toFixed(1)}px wide)`);
            else ok(r.rowH <= 40, `${width}px ${skin}: at 341px and wider the five controls share ONE line (row ${r.rowH.toFixed(1)}px tall)`);
          }
          ok(v.cta.text <= v.cta.inner - SLACK_PX, `${width}px ${skin}: partner CTA text box fits content box with >=${SLACK_PX}px slack (text ${v.cta.text.toFixed(2)}px vs content ${v.cta.inner.toFixed(2)}px, font ${v.cta.font}, Inter-calibration x${fits.ctaScale.toFixed(3)})`);
          ok(v.share.text <= v.share.inner - SLACK_PX, `${width}px ${skin}: Share text box fits content box with >=${SLACK_PX}px slack (text ${v.share.text.toFixed(2)}px vs content ${v.share.inner.toFixed(2)}px, font ${v.share.font})`);
        }
        ok(fits.eventShares.length === 4, `PROBE ${width}px: event-page nearby + stay rails rendered four Share buttons (got ${fits.eventShares.length})`);
        fits.eventShares.forEach((v, i) => ok(v.text <= v.inner - SLACK_PX, `${width}px event-page Share #${i + 1}: text box fits content box with >=${SLACK_PX}px slack (text ${v.text.toFixed(2)}px vs content ${v.inner.toFixed(2)}px)`));
      }
    }
  } catch (error) {
    ok(false, `Chromium launch or rendered measurement failed: ${error.message}`);
  } finally {
    if (browser) await browser.close();
    rmSync(temp, { recursive: true, force: true });
  }
}

if (!MUTATION) {
  const args = [SELF, "--mutation-control-child"];
  if (REQUIRE_BROWSER) args.push("--require-browser");
  const child = spawnSync(process.execPath, args, { cwd: ROOT, encoding: "utf8", env: { ...process.env } });
  const childOutput = `${child.stdout || ""}\n${child.stderr || ""}`;
  ok(child.status !== 0, `MUTATION CONTROL: injected 340px wrapper override makes this same guard exit nonzero (got ${child.status})`);
  ok(childOutput.includes("EventPlaceRail.js") && childOutput.includes("sets --wf-card-h") && childOutput.includes("sets font-size"), "MUTATION CONTROL: the same structural scanner names both actual injected source overrides");
  if (REQUIRE_BROWSER) ok(childOutput.includes("RENDER mutation caught"), "MUTATION CONTROL: rendered evaluator also catches the computed 340px event card");
}

// The existing mandatory rendered UI gate also verifies the shared editorial
// headers above these cards. Forward explicit CLI strictness, never ambient
// configuration; browserless deployment builds keep the standalone image checks.
if (REQUIRE_BROWSER && !MUTATION) {
  const hero = spawnSync(process.execPath, [path.join(ROOT, "scripts/test-editorial-hero-layout.mjs"), "--require-browser"], { cwd: ROOT, encoding: "utf8", env: { ...process.env } });
  process.stdout.write(hero.stdout || "");
  process.stderr.write(hero.stderr || "");
  ok(hero.status === 0, "Required editorial header geometry and full image decoding pass");
  const heroEvidence = path.join(ROOT, "artifacts/editorial-hero-layout");
  if (existsSync(heroEvidence)) cpSync(heroEvidence, path.join(ARTIFACT_DIR, "editorial-hero-layout"), { recursive: true });
}

if (REQUIRE_BROWSER && !MUTATION) {
  writeFileSync(path.join(ARTIFACT_DIR, "metrics.json"), JSON.stringify({
    standard: { height: PLACE_CARD_HEIGHT_PX, maxWidth: PLACE_CARD_MAX_WIDTH_PX, pageGutter: PLACE_CARD_PAGE_GUTTER_PX, phonePeek: PLACE_CARD_PHONE_PEEK, gap: PLACE_CARD_GAP_PX },
    viewports: renderedMetrics,
    failures,
  }, null, 2));
  writeFileSync(path.join(ARTIFACT_DIR, "run-status.json"), JSON.stringify({ status: failures.length ? "failed" : "passed", rendered, viewports: renderedMetrics.map((item) => item.width) }, null, 2));
}

if (failures.length) {
  console.error("check-place-card-standard: FAIL");
  failures.forEach((failure) => console.error("  ✗ " + failure));
  process.exit(1);
}
console.log(rendered
  ? `check-place-card-standard: OK — ${pass} assertions; structural ownership and real cards measured at 320/360/390/768/900/1440/1920px; 340px mutation went red`
  : `check-place-card-standard: OK (STRUCTURAL ONLY) — ${pass} assertions; rendered checks were NOT RUN because Chromium is unavailable; 340px structural mutation went red`);
