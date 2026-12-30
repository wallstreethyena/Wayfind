const { test, expect } = require("@playwright/test");

test("Greenville switches the signed-out homepage to local Christmas and breakfast", async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL).origin;
  await context.addCookies([{ name: "wf_app", value: "1", url: origin }]);
  await page.clock.setFixedTime(new Date("2026-12-14T00:30:00Z"));
  await page.addInitScript(() => {
    localStorage.setItem("wf_center", JSON.stringify({ lat: 27.5859, lng: -82.4254, loc: "Parrish, FL", manual: true, ts: Date.now() }));
    sessionStorage.setItem("wf_intro_seen", "1");
    sessionStorage.setItem("wf_value_seen", "1");
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const paid = [];
  let localSelected = false;
  await page.route("**/*", async (route) => {
    const target = new URL(route.request().url());
    if (target.origin !== origin) return route.abort();
    if (!target.pathname.startsWith("/api/")) return route.continue();
    if (localSelected && /^\/api\/(?:city\/unlock|places\/(?:search|details|autocomplete)|events\/christmas|rails|photo)(?:\/|$)/.test(target.pathname)) paid.push(target.pathname);
    return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });
  await page.goto("/", { waitUntil: "load" });
  const box = page.locator(".wf-searchbox input, input[role=combobox]").first();
  await expect(box).toBeVisible({ timeout: 20000 });
  await expect(page.getByRole("button", { name: /Location: Parrish/i })).toBeVisible({ timeout: 20000 });
  await box.fill("greenvilel");
  await expect(page.getByRole("option", { name: /Greenville, SC/ })).toBeVisible({ timeout: 15000 });
  localSelected = true;
  await box.press("Enter");
  await expect(page).toHaveURL(/\/$/);
  const holiday = page.locator('[data-greenville-home-picks="christmas"]');
  await expect(holiday.getByLabel("Greenville Christmas Market", { exact: true }).getByRole("link", { name: "Market details", exact: true })).toBeVisible();
  await expect(page.locator('.wf8-tile.is-sel[data-id="christmas"] img')).toHaveAttribute("src", "/cards-v8/greenville-christmas.webp");
  await expect(holiday.getByText("Greenville Christmas Market", { exact: true })).toBeInViewport({ timeout: 10000 });
  await expect(page.getByText(/Busch Gardens Christmas Town/)).toHaveCount(0);
  await page.getByRole("button", { name: /^Breakfast Picks/ }).click();
  await expect(page.locator('[data-greenville-home-picks="breakfast"]').getByText("Biscuit Head", { exact: true })).toBeVisible();

  await box.fill("Greenville, SC");
  await page.getByRole("option", { name: /Greenville, SC/ }).click();
  await expect(holiday.getByText("Greenville Christmas Market", { exact: true })).toBeVisible();
  expect(paid).toEqual([]);
  expect(errors).toEqual([]);
  localSelected = false;
  await box.fill("Tampa, FL");
  await box.press("Enter");
  await expect(holiday).toHaveCount(0);
  await expect(page.locator('.wf8-tile[data-id="christmas"] img')).not.toHaveAttribute("src", "/cards-v8/greenville-christmas.webp");
});
