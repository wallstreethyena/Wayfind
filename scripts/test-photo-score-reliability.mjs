#!/usr/bin/env node
// scripts/test-photo-score-reliability.mjs
//
// Regression guard for Wayfind Global Reliability Lane 3:
//   P01 — Explicit 4-state detail photo presentation contract (pending /
//         decoded / terminal-unavailable / removed) across lib/detailHero.js,
//         app/components/sheets/Detail.js, and PlaceDetailPhotoHeader.js:
//         no blank 96px terminal header hole, bounded same-place free recovery,
//         stale-sibling image/credit rejection, remount/place-switch cancel,
//         healthy T4 KartPlex / Morikami controls & AGENTS.md §15 credit.
//   P04 — #3935 email/weekend vault crop parity across /_next/image, plain
//         vault object, and legacy /render/image URLs with credit/order intact.
//   P05 — Shared Wayfind Score card === detail display parity across rails
//         (including city/locality/postalCity & locName creator-video parity),
//         IconicPlaceCard, PlaceScoreChip (Detail), and score receipts;
//         unrated Cap's Place stays null / Score pending; affinity never feeds
//         the displayed score (AGENTS.md §8).
//
// Uses namespace imports for newly added exports so running this script against
// unmodified base fails BEHAVIORALLY on the actual product defects (not a
// static ESM import SyntaxError).
//
// Deterministic, offline, zero paid calls, zero network, zero .env reads.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import * as detailHero from "../lib/detailHero.js";
import {
  acquireDetailPhoto,
  fetchLivePhoto,
  isLivePlaceId,
  detailGalleryPhotos,
  liveCreditFor,
} from "../lib/livePhoto.js";
import {
  getPlacePhoto,
  photoAnswerStatus,
  resetPhotoAnswers,
  RETRY_DELAY_MS,
} from "../lib/photoAnswers.js";
import { isGooglePlaceId, isPlaceOwnedPhotoUrl } from "../lib/placePhoto.js";
import { isRepresentativePlacePhotoUrl } from "../lib/imageHostPolicy.js";
import { PLACE_DETAIL_PHOTO_STANDARD } from "../lib/placeDetailPhotoStandard.js";
import { toDisplayScore, formatScore } from "../lib/score.js";
import { wayfindScore } from "../lib/wayfindScore.js";
import { railScoreOf } from "../lib/railRank.js";
import { attachOfficialScoreReceipt } from "../lib/lawfulOrder.js";
import * as creatorBoost from "../lib/creatorBoost.js";

const REPO = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const { detailHeroLayout, hasRealPlacePhoto } = detailHero;
const { displayedWfScore } = creatorBoost;

let checks = 0;
const failures = [];
const ok = (cond, msg) => {
  checks++;
  if (!cond) failures.push(msg);
};
const eq = (a, b, msg) => {
  checks++;
  try {
    assert.deepEqual(a, b);
  } catch {
    failures.push(`${msg} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  }
};

// ═════════════════════════════════════════════════════════════════════════════
// P01 — Behavioral terminal-state & 4-state detail photo contract
// ═════════════════════════════════════════════════════════════════════════════
{
  // Behavioral regression first: pending -> terminal miss must NOT leave
  // compact: true with expanded: false (the 96px blank terminal void).
  const pending = detailHeroLayout(null, "restore-boca", false, true);
  ok(pending.expanded === true && pending.compact === true, "P01: pending reserves compact 96px strip");
  const miss = detailHeroLayout(pending, "restore-boca", false, false);
  ok(miss.expanded === false && miss.compact === false, "P01: terminal-unavailable collapses cleanly with zero 96px blank hole");
  eq(miss.state, "terminal-unavailable", "P01: exhausted miss carries terminal-unavailable state");

  const removed = detailHeroLayout(pending, "restore-boca", false, false, "photo-removed");
  ok(removed.expanded === false && removed.compact === false, "P01: removed collapses cleanly with zero 96px blank hole");
  eq(removed.state, "removed", "P01: photo-removed carries removed state");

  const recovered = detailHeroLayout(pending, "restore-boca", true, false);
  ok(recovered.expanded === true && recovered.compact === false, "P01: decoded fills full 16:9 frame");
  eq(recovered.state, "decoded", "P01: recovered photo carries decoded state");

  eq(
    detailHero.DETAIL_HERO_STATES,
    {
      PENDING: "pending",
      DECODED: "decoded",
      TERMINAL_UNAVAILABLE: "terminal-unavailable",
      REMOVED: "removed",
    },
    "P01: DETAIL_HERO_STATES exposes the exact 4-state contract",
  );
  ok(typeof detailHero.detailHeroState === "function", "P01: detailHeroState exported");
  if (typeof detailHero.detailHeroState === "function") {
    eq(detailHero.detailHeroState({ hasGallery: false, pending: true }), "pending", "P01: detailHeroState pending");
    eq(detailHero.detailHeroState({ hasGallery: true, pending: false }), "decoded", "P01: detailHeroState decoded");
    eq(detailHero.detailHeroState({ hasGallery: false, pending: false }), "terminal-unavailable", "P01: detailHeroState terminal-unavailable");
    eq(detailHero.detailHeroState({ hasGallery: false, pending: false, reason: "photo-removed" }), "removed", "P01: detailHeroState removed");
    eq(detailHero.detailHeroState({ hasGallery: false, pending: false, reason: "removed" }), "removed", "P01: detailHeroState removed alias");
  }

  // Stale sibling guard in lib/livePhoto.js: mismatched _live.placeId never
  // enters detailGalleryPhotos or liveCreditFor.
  const RESTORE_ID = "ChIJRestoreBoca000000001";
  const SIBLING_ID = "ChIJSiblingPlace00000002";
  const poisoned = {
    id: RESTORE_ID,
    name: "Restore Hyper Wellness",
    _live: {
      placeId: SIBLING_ID,
      src: `/api/photo/stored/${SIBLING_ID}?v=abc`,
      source: "google",
      credit: { name: "Sibling Photographer", mapsUri: "https://maps.google.com/?cid=2" },
    },
  };
  eq(detailGalleryPhotos(poisoned), [], "P01: stale sibling _live image is rejected by detailGalleryPhotos");
  eq(liveCreditFor(poisoned, poisoned._live.src), null, "P01: stale sibling _live credit is rejected by liveCreditFor");
}

// Execute actual Detail.js acquisition effect + hero JSX across all 4 states.
{
  const detailSrc = readFileSync(path.join(REPO, "app/components/sheets/Detail.js"), "utf8");
  const ast = ts.createSourceFile("Detail.jsx", detailSrc, ts.ScriptTarget.Latest, true, ts.ScriptKind.JSX);
  let heroNode;
  const locate = (node) => {
    if (ts.isJsxElement(node) && node.openingElement.attributes.properties.some((p) => p.name?.text === "data-detail-hero")) {
      heroNode = node;
    }
    ts.forEachChild(node, locate);
  };
  locate(ast);
  ok(!!heroNode, "P01: located Detail.js data-detail-hero JSX");
  const start = detailSrc.indexOf("  const liveId = detail && !detail._event");
  const end = detailSrc.indexOf("\n\n  return (", start);
  ok(start > 0 && end > start, "P01: located Detail.js photo lifecycle");
  const renderSource = `function render() { ${detailSrc.slice(start, end)}; return <>${heroNode.getText(ast)}</>; }`;
  const compiled = ts.transpileModule(renderSource, {
    compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2020 },
  }).outputText;

  const walk = (node) => (!node || typeof node !== "object" ? [] : Array.isArray(node) ? node.flatMap(walk) : [node, ...(node.children || []).flatMap(walk)]);
  const RESTORE = "ChIJRestoreBoca000000001";
  const T4 = "ChIJT4KartPlex0000000002";
  const MORIKAMI = "ChIJMorikami000000000003";
  const makePlace = (id, name, extra = {}) => ({ id, name, photo: `/api/photo?place=${id}`, ...extra });
  const resp = (body, reason = "", status = 200) => ({
    ok: status < 400,
    status,
    headers: { get: (k) => (k === "x-wayfind-photo-result" ? reason : null) },
    json: async () => body,
  });
  const storedPhoto = (id, author = "Local Photographer") => ({
    src: `/api/photo/stored/${id}?v=${"ab".repeat(32)}`,
    source: "google",
    credit: { name: author, mapsUri: `https://maps.google.com/?cid=${id}`, authors: [{ name: author }] },
  });

  const orig = {
    fetch: globalThis.fetch,
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
    now: Date.now,
    sessionStorage: globalThis.sessionStorage,
  };
  let clock, timers, timerSeq, calls, responder, store;
  const resetEnv = (fn) => {
    resetPhotoAnswers();
    clock = 1000;
    timers = new Map();
    timerSeq = 0;
    calls = [];
    responder = fn;
    store = new Map();
    globalThis.sessionStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
    globalThis.fetch = async (url, init) => {
      calls.push({ url, init });
      return responder(url, calls.length);
    };
    globalThis.setTimeout = (cb, delay) => {
      timers.set(++timerSeq, { cb, at: clock + delay });
      return timerSeq;
    };
    globalThis.clearTimeout = (id) => timers.delete(id);
    Date.now = () => clock;
  };
  const mountDetail = (initial) => {
    let detail = initial;
    let hooks = [];
    let cursor = 0;
    let pending = [];
    let dirty = false;
    let tree;
    const useEffect = (fn, deps) => {
      const i = cursor++;
      const old = hooks[i];
      if (!old || deps.some((v, j) => !Object.is(v, old.deps[j]))) {
        pending.push(() => {
          old?.cleanup?.();
          hooks[i] = { deps, cleanup: fn() };
        });
      }
    };
    const useRef = (val) => {
      const i = cursor++;
      return (hooks[i] ||= { current: val });
    };
    const ctx = {
      React: { createElement: (type, props, ...children) => ({ type, props: props || {}, children }), Fragment: "fragment" },
      useEffect,
      useRef,
      acquireDetailPhoto,
      fetchLivePhoto,
      isLivePlaceId,
      detailGalleryPhotos,
      liveCreditFor,
      useDetailPhotoCredits() {},
      hasRealPlacePhoto,
      detailHeroLayout,
      PLACE_DETAIL_PHOTO_STANDARD,
      setDetail(update) {
        detail = update(detail);
        dirty = true;
      },
      C: {},
      FallbackImg: "fixture-image",
      PhotoCredit: "fixture-credit",
      creditCommission: null,
      FeedbackSlot: () => null,
      galleryIdx: 0,
      galleryRef: null,
      onGalleryScroll() {},
      scrollGallery() {},
      galleryBtn: () => ({}),
      setLightbox() {},
      primaryCategory: () => "Wellness",
    };
    const run = new Function(...Object.keys(ctx), "detail", compiled + ";return render();");
    const render = () => {
      let guard = 0;
      do {
        assert.ok(++guard < 15, "Detail render settles");
        dirty = false;
        cursor = 0;
        pending = [];
        tree = run(...Object.values(ctx), detail);
        for (const fn of pending) fn();
      } while (dirty);
    };
    render();
    return {
      render,
      detail: () => detail,
      nodes: () => walk(tree),
      update(next) {
        detail = next;
        render();
      },
      unmount() {
        hooks.forEach((h) => h?.cleanup?.());
      },
    };
  };
  const settle = async (h) => {
    for (let i = 0; i < 14; i++) await Promise.resolve();
    h.render();
  };
  const advance = async (h, ms = RETRY_DELAY_MS + 5) => {
    const target = clock + ms;
    while (true) {
      const next = [...timers.entries()].filter(([, t]) => t.at <= target).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      clock = next[1].at;
      timers.delete(next[0]);
      next[1].cb();
      await settle(h);
    }
    clock = target;
    await settle(h);
  };

  try {
    // 1. Restore Hyper Wellness blank terminal seam: 503 -> bounded free retries exhausted ->
    //    terminal-unavailable with NO blank 96px gallery div, NO Loading photo, NO Photo unavailable.
    resetEnv(() => resp({}, "", 503));
    const restore = mountDetail(makePlace(RESTORE, "Restore Hyper Wellness"));
    await settle(restore);
    const pendingHero = restore.nodes().find((n) => "data-detail-hero" in n.props);
    eq(pendingHero?.props["data-detail-hero-state"], "pending", "P01 Detail: starts in pending state");
    ok(restore.nodes().some((n) => "data-detail-photo-pending" in n.props), "P01 Detail: shows compact pending strip while recovering");

    await advance(restore, RETRY_DELAY_MS * 10);
    const terminalHero = restore.nodes().find((n) => "data-detail-hero" in n.props);
    eq(terminalHero?.props["data-detail-hero-state"], "terminal-unavailable", "P01 Detail: exhausted recovery settles to terminal-unavailable");
    ok(!restore.nodes().some((n) => "data-detail-photo-gallery" in n.props), "P01 Detail: terminal-unavailable has NO blank 96px gallery hole");
    ok(!restore.nodes().some((n) => "data-detail-photo-media" in n.props), "P01 Detail: terminal-unavailable has NO empty media container");
    ok(!restore.nodes().some((n) => "data-detail-photo-pending" in n.props), "P01 Detail: never stuck on Loading photo");
    ok(!restore.nodes().some((n) => n.children?.includes("Photo unavailable")), "P01 Detail: clean neutral compact header without broken 'Photo unavailable' text");
    ok(!restore.nodes().some((n) => n.type === "fixture-credit"), "P01 Detail: zero credit when unavailable");
    eq(timers.size, 0, "P01 Detail: zero leaked timers after exhaustion");
    restore.unmount();

    // 2. photo-removed -> explicit removed state, zero blank hole, zero credit, single request.
    resetEnv(() => resp({ src: null, source: "none" }, "photo-removed"));
    const removedHost = mountDetail(makePlace(RESTORE, "Restore Hyper Wellness"));
    await settle(removedHost);
    await advance(removedHost, RETRY_DELAY_MS * 5);
    eq(calls.length, 1, "P01 Detail: photo-removed never retries");
    eq(removedHost.nodes().find((n) => "data-detail-hero" in n.props)?.props["data-detail-hero-state"], "removed", "P01 Detail: photo-removed enters removed state");
    ok(!removedHost.nodes().some((n) => "data-detail-photo-gallery" in n.props), "P01 Detail: removed has NO blank 96px gallery hole");
    eq(photoAnswerStatus(RESTORE).removed, true, "P01 photoAnswers: status reports removed=true");
    removedHost.unmount();

    // 3. Miss -> same-ID bounded free recovery succeeds -> decoded full frame + AGENTS.md §15 credit.
    resetEnv((url, n) => (n === 1 ? resp({}, "", 503) : resp(storedPhoto(T4, "T4 KartPlex Track"))));
    const t4 = mountDetail(makePlace(T4, "T4 KartPlex"));
    await settle(t4);
    eq(t4.nodes().find((n) => "data-detail-hero" in n.props)?.props["data-detail-hero-state"], "pending", "P01 T4: pending before free retry");
    await advance(t4, RETRY_DELAY_MS + 5);
    eq(calls.length, 2, "P01 T4: exactly one bounded free retry");
    eq(new URL(calls[1].url, "https://fixture.test").searchParams.get("nospend"), "1", "P01 T4: recovery uses free lane only");
    eq(t4.nodes().find((n) => "data-detail-hero" in n.props)?.props["data-detail-hero-state"], "decoded", "P01 T4: transitions to decoded");
    const t4Media = t4.nodes().find((n) => "data-detail-photo-media" in n.props);
    eq(t4Media?.props.style.aspectRatio, PLACE_DETAIL_PHOTO_STANDARD.frame.aspectRatio, "P01 T4: healthy full 16:9 frame");
    const t4Credit = t4.nodes().find((n) => n.type === "fixture-credit");
    ok(t4Credit?.props.onPhoto === true && t4Credit?.props.credit?.name === "T4 KartPlex Track", "P01 T4: compact bottom-right onPhoto credit preserved");
    t4.unmount();

    // 4. Healthy Morikami control with existing gallery -> immediate decoded state.
    resetEnv(() => resp(storedPhoto(MORIKAMI, "Morikami Author")));
    const morikami = mountDetail({
      id: MORIKAMI,
      name: "Morikami Museum and Japanese Gardens",
      photos: ["https://cdn.wayfind.test/morikami-1.jpg", "https://cdn.wayfind.test/morikami-2.jpg"],
      _liveDone: true,
    });
    await settle(morikami);
    eq(morikami.nodes().find((n) => "data-detail-hero" in n.props)?.props["data-detail-hero-state"], "decoded", "P01 Morikami: healthy gallery starts decoded");
    eq(morikami.nodes().filter((n) => n.type === "fixture-image").length, 2, "P01 Morikami: keeps all gallery slides");
    morikami.unmount();

    // 5. PlaceDetailPhotoHeader: explicit 4 states + NO 96px paddingTop blank hole + bounded 503 free recovery.
    const headerSrc = readFileSync(path.join(REPO, "app/components/PlaceDetailPhotoHeader.js"), "utf8");
    const strip = (s) =>
      s.replace(/^import[^;]+;\n/gm, "").replace(/^export \{[^;]+;\n/gm, "").replace(/export default /g, "").replace(/export (?=(?:async )?function)/g, "");
    const compileJsx = (s) =>
      ts.transpileModule(s, { compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2020 } }).outputText;
    const mountHeader = (initialProps) => {
      let props = initialProps;
      let hooks = [];
      let cursor = 0;
      let pending = [];
      let dirty = false;
      let tree;
      let unmounted = false;
      const useState = (init) => {
        const i = cursor++;
        if (!(i in hooks)) hooks[i] = init;
        return [hooks[i], (next) => { hooks[i] = typeof next === "function" ? next(hooks[i]) : next; dirty = true; }];
      };
      const useRef = (init) => {
        const i = cursor++;
        return (hooks[i] ||= { current: init });
      };
      const useEffect = (fn, deps) => {
        const i = cursor++;
        const old = hooks[i];
        if (!old || deps.some((v, j) => !Object.is(v, old.deps[j]))) {
          pending.push(() => {
            old?.cleanup?.();
            hooks[i] = { deps, cleanup: fn() };
          });
        }
      };
      const ctx = {
        React: { createElement: (type, p, ...children) => ({ type, props: p || {}, children }), Fragment: "fragment" },
        useState, useEffect, useRef,
        getPlacePhoto, isGooglePlaceId, isPlaceOwnedPhotoUrl, isRepresentativePlacePhotoUrl,
        PLACE_DETAIL_PHOTO_STANDARD, PhotoCredit: "credit", PortraitAwareImg: "img",
        createPortal: (x) => x, PhotoLightbox: "lightbox", RailCount: "railcount", RailDots: "raildots",
        scrollRailTo: () => {}, track: () => {}, useRailIndex: () => ({ count: 0, index: 0 }),
      };
      const Comp = new Function(...Object.keys(ctx), compileJsx(strip(headerSrc)) + ";return PlaceDetailPhotoHeader;")(...Object.values(ctx));
      const render = () => {
        if (unmounted) return;
        let guard = 0;
        do {
          assert.ok(++guard < 12, "PlaceDetailPhotoHeader settles");
          cursor = 0;
          pending = [];
          dirty = false;
          tree = Comp(props);
          pending.forEach((fn) => fn());
        } while (dirty);
      };
      render();
      return {
        render,
        tree: () => tree,
        nodes: () => walk(tree),
        update(next) { props = next; render(); },
        unmount() { hooks.forEach((h) => h?.cleanup?.()); unmounted = true; },
      };
    };

    // 5a. Terminal unavailable on PlaceDetailPhotoHeader -> NO paddingTop: 96 blank hole!
    resetEnv(() => resp({ src: null, source: "none" }, "no-photo"));
    const hdrMiss = mountHeader({ placeId: RESTORE, name: "Restore Hyper Wellness" });
    eq(hdrMiss.tree().props["data-place-detail-photo-state"], "pending", "P01 Header: starts pending");
    await settle(hdrMiss);
    eq(hdrMiss.tree().props["data-place-detail-photo-state"], "terminal-unavailable", "P01 Header: settles to terminal-unavailable");
    eq(hdrMiss.tree().props.style?.paddingTop, undefined, "P01 Header: NO blank 96px paddingTop hole on terminal-unavailable");
    ok(!hdrMiss.nodes().some((n) => "data-place-detail-photo-media" in n.props), "P01 Header: no media frame on miss");
    hdrMiss.unmount();

    // 5b. photo-removed on PlaceDetailPhotoHeader -> explicit removed state, NO paddingTop hole.
    resetEnv(() => resp({ src: null, source: "none" }, "photo-removed"));
    const hdrRem = mountHeader({ placeId: RESTORE, name: "Restore Hyper Wellness" });
    await settle(hdrRem);
    eq(hdrRem.tree().props["data-place-detail-photo-state"], "removed", "P01 Header: settles to removed on photo-removed");
    eq(hdrRem.tree().props.style?.paddingTop, undefined, "P01 Header: NO blank 96px paddingTop hole on removed");
    hdrRem.unmount();

    // 5c. Transient 503 on PlaceDetailPhotoHeader -> bounded same-place free retry -> decoded + credit!
    resetEnv((url, n) => (n === 1 ? resp({}, "", 503) : resp(storedPhoto(T4, "T4 Track Photo"))));
    const hdrRec = mountHeader({ placeId: T4, name: "T4 KartPlex" });
    await settle(hdrRec);
    eq(hdrRec.tree().props["data-place-detail-photo-state"], "pending", "P01 Header: transient 503 stays pending for bounded free retry");
    await advance(hdrRec, RETRY_DELAY_MS + 5);
    eq(calls.length, 2, "P01 Header: bounded free retry executed");
    ok(calls.every((c) => new URL(c.url, "https://fixture.test").searchParams.get("nospend") === "1"), "P01 Header: every request stays nospend=1");
    const hdrImg = hdrRec.nodes().find((n) => n.type === "img");
    ok(!!hdrImg && hdrImg.props.src === storedPhoto(T4).src, "P01 Header: recovered exact same-place stored image");
    if (hdrImg) {
      hdrImg.props.onLoad();
      hdrRec.render();
    }
    eq(hdrRec.tree().props["data-place-detail-photo-state"], "decoded", "P01 Header: transitions to decoded on image load");
    eq(hdrRec.nodes().find((n) => n.type === "credit")?.props.credit?.name, "T4 Track Photo", "P01 Header: exact credit paired after decode");
    eq(timers.size, 0, "P01 Header: zero leaked timers after recovery");
    hdrRec.unmount();

    // 5d. Place switch / unmount during 503 retry cancels timer cleanly.
    resetEnv(() => resp({}, "", 503));
    const hdrCancel = mountHeader({ placeId: RESTORE, name: "Restore Hyper Wellness" });
    await settle(hdrCancel);
    ok(timers.size === 1, "P01 Header: retry timer armed on 503");
    hdrCancel.unmount();
    eq(timers.size, 0, "P01 Header: unmount cancels pending free retry timer");
  } finally {
    globalThis.fetch = orig.fetch;
    globalThis.setTimeout = orig.setTimeout;
    globalThis.clearTimeout = orig.clearTimeout;
    globalThis.sessionStorage = orig.sessionStorage;
    Date.now = orig.now;
    resetPhotoAnswers();
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// P04 — #3935 email/weekend vault crop parity & order/credit integrity
// ═════════════════════════════════════════════════════════════════════════════
{
  const NS = await loadComponent(path.join(REPO, "lib/newsletterServer.js"), REPO);
  const pathKey = "ChIJp04vault001/hero.jpg";
  const objUrl = `https://abc.supabase.co/storage/v1/object/public/place-photos/${pathKey}`;
  const nextUrl = `https://www.gowayfind.com/_next/image?url=${encodeURIComponent(objUrl)}&w=640&q=75`;
  const legacyUrl = `https://abc.supabase.co/storage/v1/render/image/public/place-photos/${pathKey}?width=640&resize=contain&quality=75`;

  const [fromNext, fromObj, fromLegacy] = await Promise.all(
    [nextUrl, objUrl, legacyUrl].map((url) =>
      NS.placeEmailPhoto("ChIJp04vault001", {
        findPhoto: async () => ({ url, license: "cc-by-sa-4.0", attributionText: "Jane Doe", attributionUrl: "https://commons.wikimedia.org/wiki/File:X.jpg" }),
      }),
    ),
  );
  eq(fromNext, fromObj, "P04: /_next/image and /object/public produce identical vault crop + credit");
  eq(fromNext, fromLegacy, "P04: legacy /render/image and /_next/image produce identical vault crop + credit");
  ok(
    fromNext.src === `https://www.gowayfind.com/api/vault-crop?p=${encodeURIComponent(pathKey)}&s=152x152` &&
    fromNext.wide === `https://www.gowayfind.com/api/vault-crop?p=${encodeURIComponent(pathKey)}&s=1120x560` &&
    !/render\/image|supabase\.co/.test(fromNext.src + fromNext.wide),
    "P04: crop URLs use /api/vault-crop on Wayfind origin, never Supabase /render/image",
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// P05 — Wayfind Score Card vs Detail Parity (global shared contract)
// ═════════════════════════════════════════════════════════════════════════════
{
  const kit = await loadComponent(path.join(REPO, "app/components/kit.js"), REPO);
  const { PlaceScoreChip } = kit;
  const chipText = (place) =>
    renderToStaticMarkup(createElement(PlaceScoreChip, { p: place, size: 13 })).replace(/<[^>]+>/g, "").trim();

  // Exact reported divergence cases (far >17mi & Cindy Selects featured creator).
  const cases = [
    {
      label: "TAIGA (>17mi nightclub)",
      place: { id: "ChIJtaiga00000000001", name: "TAIGA", wfScore: 81, distMi: 24 },
      want: 7.9,
    },
    {
      label: "Club Prana (>17mi nightclub)",
      place: { id: "ChIJclubprana0000002", name: "Club Prana", wfScore: 81, distMi: 23 },
      want: 7.9,
    },
    {
      label: "Amorama (>17mi nightclub)",
      place: { id: "ChIJamorama000000003", name: "Amorama", wfScore: 81, distMi: 21 },
      want: 7.9,
    },
    {
      label: "Siegfried's (>17mi birthday pick)",
      place: { id: "ChIJJZq0DJ1Bw4gRcuZ5y_XuNxM", name: "Siegfried's Restaurant and German Biergarten", wfScore: 96, distMi: 22 },
      want: 9.4,
    },
    {
      label: "Dracula's Legacy Tampa (Cindy Selects featured creator +3 and >17mi -2 => +1)",
      place: { id: "ChIJIZt3d7DFwogRQ5Lg2tPMXyk", name: "Dracula's Legacy Wine Bar & Bistro Tampa", wfScore: 98, distMi: 22 },
      want: 9.9,
    },
    {
      label: "City Oyster (Delray Beach rating/reviews raw row, near <=17mi)",
      place: { id: "ChIJcityoyster000005", name: "City Oyster & Sushi Bar", rating: 4.6, reviews: 1850, distMi: 6.4 },
      want: toDisplayScore(wayfindScore(4.6, 1850)),
    },
    {
      label: "City Oyster (Delray Beach rating/reviews raw row, far >17mi)",
      place: { id: "ChIJcityoyster000005", name: "City Oyster & Sushi Bar", rating: 4.6, reviews: 1850, distMi: 22.1 },
      want: toDisplayScore(wayfindScore(4.6, 1850) - 2),
    },
  ];

  for (const { label, place, want } of cases) {
    const railCardScore = toDisplayScore(railScoreOf({ ...place }));
    const receipted = attachOfficialScoreReceipt({ ...place });
    const detailScore = toDisplayScore(
      typeof creatorBoost.resolveDisplayedWayfindScore === "function"
        ? creatorBoost.resolveDisplayedWayfindScore(receipted)
        : displayedWfScore(receipted),
    );
    const detailChip = chipText(receipted);

    eq(railCardScore, want, `P05 ${label}: RailCard score matches expected ${want}`);
    eq(detailScore, want, `P05 ${label}: Detail receipt score matches expected ${want}`);
    eq(railCardScore, detailScore, `P05 ${label}: Card score === Detail score`);
    eq(detailChip, formatScore(want), `P05 ${label}: Detail PlaceScoreChip renders ${formatScore(want)}`);
  }

  // City / locality / postalCity & locName creator-video parity (#35/#38):
  // A non-Google/name-matched rail row without a pre-stamped `creator_video`
  // must match Detail's creator-video score term when it carries postalCity /
  // locality or when railScoreOf receives locName.
  const nameMatchedDracula = {
    id: "fsq:draculas-legacy-tampa",
    name: "Dracula's Legacy Wine Bar & Bistro",
    wfScore: 98,
    distMi: 22,
    postalCity: "Tampa",
  };
  const detailWithLoc = attachOfficialScoreReceipt({ ...nameMatchedDracula }, "Tampa");
  eq(
    toDisplayScore(railScoreOf({ ...nameMatchedDracula })),
    toDisplayScore(detailWithLoc.governed_score),
    "P05 locName parity: railScoreOf uses row.postalCity/locality to match Detail creator-video term",
  );
  const withoutRowCity = { id: "fsq:draculas-legacy-tampa", name: "Dracula's Legacy Wine Bar & Bistro", wfScore: 98, distMi: 22 };
  eq(
    toDisplayScore(railScoreOf(withoutRowCity, "Tampa")),
    9.9,
    "P05 locName parity: railScoreOf(row, locName) applies locName creator-video term",
  );

  // Cap's Place Island Restaurant (unrated intake) MUST remain score-pending (null -> never 0 or invented score).
  const capsPlace = {
    id: "ChIJM0j_i7Pi2IgRebYATSM6YQ8",
    name: "Cap's Place Island Restaurant",
    rating: null,
    reviews: 0,
    distMi: 12,
  };
  eq(railScoreOf(capsPlace), null, "P05 Cap's Place: railScoreOf stays null");
  ok(typeof creatorBoost.resolveDisplayedWayfindScore === "function", "P05: resolveDisplayedWayfindScore exported");
  if (typeof creatorBoost.resolveDisplayedWayfindScore === "function") {
    eq(creatorBoost.resolveDisplayedWayfindScore(capsPlace), null, "P05 Cap's Place: resolveDisplayedWayfindScore stays null");
  }
  eq(toDisplayScore(railScoreOf(capsPlace)), null, "P05 Cap's Place: display score stays null (never 0)");
  const capsReceipt = attachOfficialScoreReceipt({ ...capsPlace });
  eq(capsReceipt.governed_score, undefined, "P05 Cap's Place: receipt never invents governed_score");
  eq(chipText(capsReceipt), "Score pending", "P05 Cap's Place: PlaceScoreChip renders 'Score pending'");

  // AGENTS.md §8: Affinity may reorder results. It must NEVER feed a displayed Wayfind Score.
  const baseVenue = { id: "ChIJaffinitytest0001", name: "Affinity Control", rating: 4.5, reviews: 900, distMi: 8 };
  const withAffinity = { ...baseVenue, affinity: 99, tasteScore: 100, personalBoost: 25, affinityScore: 9.9 };
  eq(
    railScoreOf(baseVenue),
    railScoreOf(withAffinity),
    "P05 AGENTS.md §8: affinity fields never change railScoreOf",
  );
  if (typeof creatorBoost.resolveDisplayedWayfindScore === "function") {
    eq(
      creatorBoost.resolveDisplayedWayfindScore(baseVenue),
      creatorBoost.resolveDisplayedWayfindScore(withAffinity),
      "P05 AGENTS.md §8: affinity fields never change resolveDisplayedWayfindScore",
    );
  }

  // Numeric-string wfScore parity (Supabase numeric columns can serialize as strings).
  const stringScoreRow = { id: "ChIJstringscore0001", name: "String Score Control", rating: 4.5, reviews: 3000, wfScore: "92", distMi: 2.3 };
  eq(toDisplayScore(creatorBoost.resolveDisplayedWayfindScore(stringScoreRow)), 9.2, "P05 string wfScore: resolveDisplayedWayfindScore honors numeric string '92' over rating/reviews");
  eq(toDisplayScore(railScoreOf(stringScoreRow)), 9.2, "P05 string wfScore: railScoreOf honors numeric string '92'");
  eq(chipText(attachOfficialScoreReceipt({ ...stringScoreRow })), "9.2", "P05 string wfScore: Detail PlaceScoreChip honors numeric string '92'");

  // IconicPlaceCard source/contract parity: unstamped card uses resolveDisplayedWayfindScore,
  // matching PlaceScoreChip on Detail.
  const iconicSrc = readFileSync(path.join(REPO, "app/components/IconicPlaceCard.js"), "utf8");
  ok(
    /resolveDisplayedWayfindScore\s*\(\s*scoredPlace\s*\)/.test(iconicSrc),
    "P05: IconicPlaceCard delegates unstamped score display to shared resolveDisplayedWayfindScore",
  );
}

if (failures.length) {
  console.error(`test-photo-score-reliability: FAIL — ${failures.length} of ${checks} assertion(s) failed:`);
  for (const f of failures) console.error("  - " + f);
  process.exit(1);
}
console.log(`test-photo-score-reliability: OK — ${checks} assertions (P01 4-state hero/header + zero blank void + recovery/sibling/cancel, P04 vault-crop parity, P05 card===detail score parity + locName/postalCity + Cap's Place pending + affinity isolation)`);
