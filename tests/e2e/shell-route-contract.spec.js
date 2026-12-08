// shell-route-contract — WHAT THE USER SEES, not what the source says.
//
// WHY THIS FILE EXISTS (2026-08-20). On the day this was written the owner hit
// three severe bugs in a row. The guard suite was 382/382 GREEN through all of
// them, because 343 of 420 guards read source code as TEXT and only 2 render the
// app in a browser before a deploy. A regex cannot see:
//
//   1. a Like control that navigates instead of liking,
//   2. a route that renders the app shell with its entire card surface missing,
//   3. an in-app "Home" tab that cannot get back to a populated homepage.
//
// Those are not code-shape facts. They are render facts, and they need a render.
//
// This spec is the runtime contract for every route that serves the app shell.
// It runs against the production BUILD locally (npm run test:e2e) and against
// the deployed site when E2E_BASE_URL is set — so the same assertions gate a
// deploy AND act as the production canary.
const { test, expect } = require("@playwright/test");
test.use({ screenshot: "only-on-failure", trace: "retain-on-failure" });

// HOME ROUTING NOTE (2026-12-07). Since #3314 a fresh arrival at "/" is
// rewritten to the selling page (/start, lib/homeRouting.js). This contract is
// about the full app, so every context holds the same choice cookie a reader
// gets from "Explore the full map" (HOME_APP_COOKIE = "wf_app"). Without it the
// canary measured /start, failed every app check while the app was healthy,
// and could no longer see a real app failure.
const HOME_APP_COOKIE = "wf_app";
const appCookie = (baseURL) => [{ name: HOME_APP_COOKIE, value: "1", url: baseURL }];
test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies(appCookie(baseURL));
});

// A stable, real place: Siesta Beach, 27,786 reviews, the most-reviewed row in
// the inventory. Used as the /p/<id> deep-link fixture.
const PLACE_ID = "ChIJh8tXh-FBw4gR9kFzfZN_g60";

// Every route that renders app/home.js. lib/homeShellData.js is what feeds them;
// scripts/check-shell-routes.mjs proves the prop is PASSED, this proves the band
// actually PAINTS. Both halves are needed: the prop was present and the band
// still rendered nothing would be a different bug with the same symptom.
//
// PLACE LANDING NOTE (2026-11-11). Since #2360 a direct /p/<id> landing does not
// mount the home feed while the place sheet is open (lib/feedDeferral.js: the
// feed re-rendering under the sheet cost p75 mobile INP 430ms). The sheet covers
// the page, so what the visitor sees first is the PLACE; the card surface is
// what they get the moment they leave it. This spec demanded tiles under the
// open sheet, so the canary went red on every run from #2360's deploy while
// production was healthy. A place route (`place: true`) now proves both halves
// in the order a visitor meets them: the place rendered, then Back lands on a
// populated card surface. Do NOT drop the second half: "the shell came back
// with no cards" is the bug this file exists for.
const PLACE_NAME = "Siesta Beach";
const SHELL_ROUTES = [
  { name: "homepage", url: "/" },
  { name: "place deep link", url: `/p/${PLACE_ID}`, place: true },
  { name: "place deep link with action", url: `/p/${PLACE_ID}?action=like`, place: true },
];

for (const route of SHELL_ROUTES) {
  test(`${route.name} renders a populated card surface`, async ({ page }) => {
    await page.goto(route.url, { waitUntil: "domcontentloaded" });
    if (route.place) {
      // The place itself must paint: a sheet that never opens leaves the
      // visitor on a placeholder until the 8s fail-safe releases the feed.
      await expect(page.getByText(PLACE_NAME, { exact: true }).first(),
        `${route.url} never showed the place it links to`).toBeVisible({ timeout: 20_000 });
      // Leaving the place is what releases the deferred feed.
      await page.getByRole("button", { name: "Back", exact: true }).click();
    }
    // The rail band is server-data-gated (railMenu ? <DaypartRail/> : null), so
    // if the route forgot the prop this is zero and the page is a promo card and
    // a footer — exactly the screenshot the owner sent.
    const tiles = page.locator(".wf8-tile");
    await expect(tiles.first()).toBeVisible({ timeout: 20_000 });
    expect(await tiles.count()).toBeGreaterThan(0);

    // A shell with chrome and no content still "loads". Assert there is a real
    // page under it, not just a header and a promo.
    const text = await page.locator("body").innerText();
    expect(text.length).toBeGreaterThan(400);
  });
}

// What a guide's body looks like since #1510: numbered <section class="wf-guide-pick">
// blocks, each with one GuideFigure photo. Shared by the assertions below so the
// guide contract lives in one place.
async function guidePickStats(page) {
  return await page.evaluate(() => {
    const picks = Array.from(document.querySelectorAll("section.wf-guide-pick"));
    return {
      picks: picks.length,
      withPhoto: picks.filter((s) => s.querySelector("figure img")).length,
      placeLinks: picks.filter((s) => s.querySelector('a[href^="/p/"]')).length,
      // The contract the redesign KEPT: a guide never ships a place card's
      // action controls (Like / Not-for-me / Save) inside a pick.
      cardControls: document.querySelectorAll("section.wf-guide-pick button.wf-place-card-like").length,
    };
  });
}

test("a guide shows editorial photos per pick, not place cards (#1510 contract)", async ({ page }) => {
  await page.goto("/guides/things-to-do-sarasota", { waitUntil: "domcontentloaded" });
  await expect(page.locator("section.wf-guide-pick").first()).toBeVisible({ timeout: 20_000 });
  const stats = await guidePickStats(page);
  expect(stats.picks, "guide rendered no numbered picks").toBeGreaterThanOrEqual(5);
  // Nearly every pick has a photo; a couple of picks may be photo-less
  // (typographic block, GVS-5), but the guide must not go text-only.
  expect(stats.withPhoto, "most picks must carry their editorial photo").toBeGreaterThanOrEqual(Math.ceil(stats.picks / 2));
  expect(stats.placeLinks, "picks must keep their real place links").toBeGreaterThan(0);
  expect(stats.cardControls, "a guide pick regrew embedded place-card controls — the owner replaced them with photos on 2026-09-24").toBe(0);
});

test("no place-card action is a navigation", async ({ page }) => {
  // The v8.28/v8.29 bug: IconicPlaceCard falls back to
  // <a href="/p/<id>?action=like"> when no handler is wired, so tapping Like
  // NAVIGATED. After hydration that anchor must not exist on any surface.
  for (const url of ["/", `/p/${PLACE_ID}`, "/guides/things-to-do-sarasota"]) {
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2500); // let hydration swap <a> for <button>
    const actionAnchors = await page.locator('a[href*="?action="]').count();
    expect(actionAnchors, `${url} still ships a ?action= anchor behind a control`).toBe(0);
    // Zero anchors is meaningless if the surface never rendered anything to
    // check (an empty page trivially has zero action anchors). #1405 made every
    // legacy guide pick card-less on 2026-09-22 and this check kept passing on
    // an empty page until #1452 restored the cards. So each surface proves its
    // own positive control, and the control is the surface's CURRENT contract:
    //
    //   guides  — since #1510 (owner directive 2026-09-24, docs/design/
    //             guide-visual-standard.md) a guide shows one editorial photo
    //             per numbered pick INSTEAD OF an embedded place card. The
    //             control is therefore "the picks and their photos rendered",
    //             not "a Like button exists" (guides ship no Like buttons now).
    //   home    — its cards are client-rendered, so Like buttons exist only
    //             once they work; the control is that at least one is there.
    if (url.startsWith("/guides/")) {
      const picks = await guidePickStats(page);
      expect(picks.picks, `${url} rendered no numbered picks — the ?action= check above proved nothing`).toBeGreaterThan(0);
      expect(picks.withPhoto, `${url} rendered picks but none carries its editorial photo (GVS: one GuideFigure per pick)`).toBeGreaterThan(0);
    } else if (url === "/") {
      // The home rail paints after the fixed hydration sleep above on a cold
      // load, so wait for it rather than sampling once.
      await expect(page.locator("button.wf-place-card-like").first(),
        `${url} rendered no place cards at all — the ?action= check above proved nothing`)
        .toBeVisible({ timeout: 20_000 });
    }
  }
});

// SURFACE NOTE (2026-09-29). These Like tests ran on
// /guides/things-to-do-sarasota because guide cards were prerendered, which is
// where the pre-hydration tap window lived. #1510 replaced guide cards with
// editorial photos on purpose (owner directive 2026-09-24), so the guide has no
// Like button to tap and both tests went red on the canary from 2026-09-25 while
// production was healthy. They now run on the homepage, the surface that still
// carries Like buttons (client-rendered: the button exists once it can work).
// If a prerendered card surface ships again, add it here; do NOT point these
// back at a route that has no Like button.
//
// STORE NOTE (2026-11-10). The homepage's first thumb is often an event or a
// bookable tour (Lights, then Best bookable activities). Those cards must not
// write wf_liked: that map ranks places. They persist in
// wf_content_card_actions_v1. A canary that clicks button.wf-place-card-like
// .first() and then demands wf_liked fails on a recorded content like. Measured
// on production: "Holidays at UTC" flipped aria-pressed and wrote
// event:utc-holiday-2026, and a pinned "Clear Kayak" tour wrote
// experience:173028P1 and restored after reload, while wf_liked stayed empty.
// The same session's Universal Studios place thumb (data-wf-act="like") wrote
// wf_liked and was still pressed after reload. The place assertion below stays
// on that control. The leading-thumb assertion checks the store that control
// owns, then reloads. .first() is not a stable target: another rail can insert
// a card in front of it before the assertion reads it.

function likeTitle(label) {
  return String(label || "").replace(/^(Like |Remove like: )/, "");
}

function titledLike(page, title) {
  const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return page.getByRole("button", { name: new RegExp(`^(Like |Remove like: )${escaped}$`) });
}

async function readLikeStores(page) {
  return page.evaluate(() => {
    const parse = (key) => {
      try { return JSON.parse(localStorage.getItem(key) || "null"); } catch (e) { return null; }
    };
    const liked = parse("wf_liked") || {};
    const content = parse("wf_content_card_actions_v1") || {};
    const contentLiked = content.liked || {};
    return {
      placeIds: Object.keys(liked).filter((id) => liked[id] === true).sort(),
      contentKeys: Object.keys(contentLiked).filter((id) => contentLiked[id] === true).sort(),
    };
  });
}

function addedKeys(before, after) {
  const prior = new Set(before);
  return after.filter((key) => !prior.has(key));
}

test("Like registers in place and does not leave the page", async ({ page }) => {
  // The place contract, not whichever thumb paints first. data-wf-act="like"
  // is the control whose handler writes wf_liked (IconicPlaceCard). A changed
  // thumb is not the proof: the id has to be in wf_liked, still be there after
  // a reload, and be gone after Unlike.
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const like = page.locator('button[data-wf-act="like"]').first();
  await expect(like, "the homepage rendered no place Like").toBeVisible({ timeout: 20_000 });
  const placeId = await like.getAttribute("data-wf-act-place");
  expect(placeId, "a place Like has no place id to record").toBeTruthy();
  const pinned = page.locator(`button[data-wf-act="like"][data-wf-act-place="${placeId}"]`);

  const beforeUrl = page.url();
  const before = await readLikeStores(page);
  expect(before.placeIds, "the fixture started already liked").not.toContain(placeId);
  await pinned.first().click();

  await expect(pinned.first(), "the place thumb did not respond to the tap").toHaveAttribute("aria-pressed", "true", { timeout: 5_000 });
  expect(page.url(), "clicking Like navigated. It must toggle in place").toBe(beforeUrl);
  await expect.poll(async () => (await readLikeStores(page)).placeIds.includes(placeId), {
    timeout: 15_000,
    message: "wf_liked never recorded this place id",
  }).toBe(true);
  const once = await readLikeStores(page);
  expect(addedKeys(before.placeIds, once.placeIds), "one tap wrote more than one place like").toEqual([placeId]);

  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(pinned.first(), "the liked place thumb did not come back after reload").toBeVisible({ timeout: 20_000 });
  await expect(pinned.first(), "reload dropped the liked thumb").toHaveAttribute("aria-pressed", "true", { timeout: 5_000 });
  expect((await readLikeStores(page)).placeIds, "reload dropped wf_liked").toContain(placeId);

  await pinned.first().click();
  await expect(pinned.first(), "Unlike did not release the thumb").toHaveAttribute("aria-pressed", "false", { timeout: 5_000 });
  await expect.poll(async () => (await readLikeStores(page)).placeIds.includes(placeId), {
    timeout: 15_000,
    message: "Unlike left the place id in wf_liked",
  }).toBe(false);

  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(pinned.first()).toBeVisible({ timeout: 20_000 });
  await expect(pinned.first(), "reload restored a like that was removed").toHaveAttribute("aria-pressed", "false");
  expect((await readLikeStores(page)).placeIds, "a removed like came back from storage").not.toContain(placeId);
});

test("the leading homepage Like persists in the store that card owns", async ({ page }) => {
  // This is the control the old canary clicked. An event or tour thumb records
  // a content like and must leave wf_liked alone. A place thumb, if it leads,
  // still has to write wf_liked. Either way the proof is a reload, not the paint.
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const first = page.locator("button.wf-place-card-like").first();
  await expect(first).toBeVisible({ timeout: 20_000 });
  const placeId = await first.getAttribute("data-wf-act-place");
  const title = likeTitle(await first.getAttribute("aria-label"));
  expect(title, "the leading Like has no name to pin").toBeTruthy();
  const pinned = placeId
    ? page.locator(`button[data-wf-act="like"][data-wf-act-place="${placeId}"]`)
    : titledLike(page, title);
  const beforeUrl = page.url();
  const before = await readLikeStores(page);
  await pinned.first().click();
  await expect(pinned.first(), "the leading thumb did not respond").toHaveAttribute("aria-pressed", "true", { timeout: 5_000 });
  expect(page.url(), "clicking the leading Like navigated").toBe(beforeUrl);

  if (placeId) {
    await expect.poll(async () => (await readLikeStores(page)).placeIds.includes(placeId), {
      timeout: 15_000,
      message: "the leading place Like never wrote wf_liked",
    }).toBe(true);
  } else {
    await expect.poll(async () => addedKeys(before.contentKeys, (await readLikeStores(page)).contentKeys).length, {
      timeout: 15_000,
      message: "the leading event or tour Like never wrote wf_content_card_actions_v1",
    }).toBe(1);
    expect((await readLikeStores(page)).placeIds, "an event or tour Like wrote wf_liked").toEqual(before.placeIds);
  }

  const saved = await readLikeStores(page);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(pinned.first(), "the leading Like did not return after reload").toBeVisible({ timeout: 20_000 });
  await expect(pinned.first(), "reload lost the leading Like").toHaveAttribute("aria-pressed", "true", { timeout: 5_000 });
  const restored = await readLikeStores(page);
  if (placeId) expect(restored.placeIds).toContain(placeId);
  else expect(restored.contentKeys).toEqual(saved.contentKeys);
  expect(restored.placeIds, "reload changed place likes").toEqual(saved.placeIds);

  await pinned.first().click();
  await expect(pinned.first()).toHaveAttribute("aria-pressed", "false", { timeout: 5_000 });
  await expect.poll(async () => {
    const now = await readLikeStores(page);
    return placeId ? now.placeIds.includes(placeId) : addedKeys(before.contentKeys, now.contentKeys).length;
  }, { timeout: 15_000, message: "Unlike left the leading Like stored" }).toBe(placeId ? false : 0);
});

test("a tap on a card that has not hydrated yet is never lost", async ({ browser, baseURL }) => {
  test.setTimeout(150_000);
  // Phone-speed regression for the pre-hydration window. Its own context so
  // no earlier test's localStorage can make this pass. The button is pinned
  // by place id or title at the moment it becomes visible. Re-reading .first()
  // after the click follows a different card when a later rail inserts itself
  // in front, and that card was never tapped.
  const context = await browser.newContext();
  await context.addCookies(appCookie(baseURL));
  const page = await context.newPage();
  try {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false, latency: 150,
      downloadThroughput: (1.5 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
    });
  } catch (e) {
    await context.close();
    test.skip(true, "CDP throttling unavailable on this browser");
  }
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const like = page.locator("button.wf-place-card-like").first();
  await like.waitFor({ state: "visible", timeout: 75_000 });
  const placeId = await like.getAttribute("data-wf-act-place");
  const title = likeTitle(await like.getAttribute("aria-label"));
  const pinned = placeId
    ? page.locator(`button[data-wf-act="like"][data-wf-act-place="${placeId}"]`)
    : titledLike(page, title);
  const before = await readLikeStores(page);
  await pinned.first().click();
  await expect(pinned.first(), "throttled: the tap was not acknowledged")
    .toHaveAttribute("aria-pressed", "true", { timeout: 5_000 });
  await expect.poll(async () => {
    const now = await readLikeStores(page);
    if (placeId) return now.placeIds.includes(placeId);
    return addedKeys(before.contentKeys, now.contentKeys).length === 1 && now.placeIds.join() === before.placeIds.join();
  }, {
    timeout: 45_000,
    message: "throttled: the tap was acknowledged and then dropped on the floor",
  }).toBe(true);

  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(pinned.first(), "throttled: the liked card did not return").toBeVisible({ timeout: 75_000 });
  await expect(pinned.first(), "throttled: reload lost the like").toHaveAttribute("aria-pressed", "true", { timeout: 5_000 });
  const restored = await readLikeStores(page);
  if (placeId) expect(restored.placeIds).toContain(placeId);
  else expect(addedKeys(before.contentKeys, restored.contentKeys)).toHaveLength(1);
  await context.close();
});


// Live Apple parking is part of the existing production route canary.
test.describe("Live venue maps", () => {
test("live venue map returns parking and venue-local nearby pins", async ({ page }) => {
  test.skip(!process.env.E2E_BASE_URL, "Live provider canary requires a deployed origin; offline fixture coverage runs in the guard suite.");
  test.setTimeout(90000);
  // Both endpoints read owned inventory; the park feed opens the control venue.
  const ownedInventory = new Set(["/api/places/map", "/api/theme-parks"]);
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (/googleapis\.com$|google-analytics\.com$|posthog\.com$/.test(url.hostname)) return route.abort();
    if (url.pathname.startsWith("/api/") && !ownedInventory.has(url.pathname)) {
      return route.fulfill({ status: 503, contentType: "application/json", body: '{"error":"Unrelated enrichment disabled in live map canary"}' });
    }
    return route.continue();
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const control = page.getByRole("link", { name: "Universal Studios Florida", exact: true }).first();
  await expect(control, "The owned theme-park feed must render the control venue").toBeVisible({ timeout: 20000 });
  await control.click();
  const map = page.getByRole("region", { name: "Map and parking near Universal Studios Florida", exact: true });
  await expect(map).toBeVisible({ timeout: 20000 });
  await map.scrollIntoViewIfNeeded();
  const all = map.getByRole("button", { name: /^All places/ });
  await expect(all).toHaveText(/All places\s*[1-9]\d*/, { timeout: 25000 });
  await expect(page.locator("[data-where-to-go-next]")).toBeVisible({ timeout: 25000 });
  await map.getByRole("button", { name: "Parking", exact: true }).click();
  await expect(map.locator(".wfev-parking-select").first()).toBeVisible({ timeout: 25000 });
  expect(await map.locator(".wfev-parking-select").count()).toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(() => {
    const region = window.mapkit?.maps?.find(m => m.element?.closest('[aria-label="Map and parking near Universal Studios Florida"]'))?.region;
    return !!region && region.span.latitudeDelta > 0 && region.span.latitudeDelta < 0.08
      && region.span.longitudeDelta > 0 && region.span.longitudeDelta < 0.08;
  }), { timeout: 10000, message: "Parking results must also frame the nearby lots, not the whole city" }).toBe(true);
  await expect(map.getByText(/Parking could not be loaded|No parking found/)).toHaveCount(0);
  const drive = new URL(await map.getByRole("link", { name: /^Drive to / }).first().getAttribute("href"));
  const walk = new URL(await map.getByRole("link", { name: /^Walk from / }).first().getAttribute("href"));
  expect(drive.hostname).toBe("maps.apple.com");
  expect(walk.hostname).toBe("maps.apple.com");
  expect(drive.searchParams.get("daddr")).toBe(walk.searchParams.get("saddr"));
  expect(walk.searchParams.get("daddr")).not.toBe(walk.searchParams.get("saddr"));
  await all.click();
  await expect(map.locator(".wfev-parking")).toHaveCount(0);
});

});
