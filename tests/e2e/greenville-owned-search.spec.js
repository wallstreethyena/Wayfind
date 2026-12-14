const { test, expect, devices } = require("@playwright/test");

test.use({ ...devices["iPhone 13"] });

test("signed-out Greenville typing, submit, and neighboring market isolation", async ({ page, context, baseURL }, testInfo) => {
  const origin = new URL(baseURL).origin;
  await context.addCookies([{ name: "wf_app", value: "1", url: origin }]);
  await page.addInitScript(() => {
    if (!localStorage.getItem("wf_center")) {
      localStorage.setItem("wf_center", JSON.stringify({ lat: 27.5859, lng: -82.4254, loc: "Parrish, FL", manual: true, ts: Date.now() }));
    }
    sessionStorage.setItem("wf_intro_seen", "1");
    sessionStorage.setItem("wf_value_seen", "1");
  });
  const attemptedProvider = [];
  const searchRequests = [];
  await page.route("**/*", async route => {
    const u = new URL(route.request().url());
    if (u.origin !== origin) {
      if (/^maps\.googleapis\.com$|^places\.googleapis\.com$/.test(u.hostname)) attemptedProvider.push(u.hostname);
      return route.abort();
    }
    if (u.pathname === "/api/search") {
      searchRequests.push(u.searchParams.get("q"));
      return route.continue(); // the real handler, not fixture search responses
    }
    if (/^\/api\/(?:places(?:\/|$)|geocode(?:\/|$)|city\/unlock(?:\/|$))/.test(u.pathname)) attemptedProvider.push(u.pathname);
    if (u.pathname.startsWith("/api/")) return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    return route.continue();
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const box = page.getByRole("combobox", { name: "Search a place or city" });
  const feed = page.locator('[data-search-feed="1"]');
  await expect(box).toBeVisible();
  await expect(page.getByRole("button", { name: /Location: Parrish/i })).toBeVisible();

  async function submit(q, name) {
    await box.fill(q);
    const pending = page.waitForResponse(r => {
      const u = new URL(r.url());
      return u.pathname === "/api/search" && u.searchParams.get("q") === q;
    });
    await box.press("Enter");
    const response = await pending;
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.source).toBe("owned-guide");
    expect(body.cards.map(card => card.name)).toContain(name);
    await expect(feed.getByText(name, { exact: true }).first()).toBeVisible();
    return body;
  }

  await submit("breakfast in Greenville", "Breakfast in Greenville, SC");
  await box.fill("Greenville, SC");
  await box.press("Enter");
  await expect(page.getByRole("button", { name: /Location: Greenville/i })).toBeVisible();
  await expect(page.locator('[data-greenville-home-picks="christmas"]')).toBeVisible();

  const submittedBeforeTyping = searchRequests.length;
  await box.fill("Bisc");
  const choice = page.getByRole("option", { name: /Biscuit Head/ });
  await expect(choice).toBeVisible();
  expect(searchRequests.length).toBe(submittedBeforeTyping);
  await page.screenshot({ path: testInfo.outputPath("greenville-mobile-typing.png"), animations: "disabled" });
  await submit("Bisc", "Biscuit Head");
  await submit("Biscuit Head", "Biscuit Head");
  const breakfast = await submit("breakfast", "Biscuit Head");
  expect(breakfast.cards.map(card => card.name)).toContain("Tandem Crêperie and Coffeehouse");
  await expect(feed.getByText("Tandem Crêperie and Coffeehouse", { exact: true }).first()).toBeVisible();
  await expect(feed.getByText("Methodical Coffee", { exact: true })).toHaveCount(0);
  await feed.scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath("greenville-mobile-breakfast.png"), animations: "disabled" });

  await box.fill("Tampa, FL");
  await box.press("Enter");
  await expect(page.getByRole("button", { name: /Location: Tampa/i })).toBeVisible();
  await box.fill("Bisc");
  await expect(page.getByRole("option", { name: /Biscuit Head/ })).toHaveCount(0);
  await box.fill("Greenville, SC");
  await box.press("Enter");
  await expect(page.getByRole("button", { name: /Location: Greenville/i })).toBeVisible();
  await box.fill("Greenville, NC");
  await expect(page.getByRole("option", { name: /Greenville, SC/ })).toHaveCount(0);
  await box.fill("Bisc");
  await expect(choice).toBeVisible();
  await box.press("ArrowDown");
  await expect(choice).toHaveAttribute("aria-selected", "true");
  await Promise.all([page.waitForURL(/\/greenville-sc#food-biscuit-head$/, { timeout: 15000 }), box.press("Enter")]);
  await expect(page.locator("#food-biscuit-head")).toBeVisible();

  expect(attemptedProvider).toEqual([]);
  expect(searchRequests).toEqual(["breakfast in Greenville", "Bisc", "Biscuit Head", "breakfast"]);
});
