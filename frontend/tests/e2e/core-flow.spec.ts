import { test, expect } from "@playwright/test";

test("login and dashboard navigation", async ({ page }) => {
  await page.route("**/api/auth/login", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        token: "fake-token",
        user: {
          id: "u1",
          email: "admin@company.local",
          name: "System Admin",
          role: "ADMIN",
        },
      }),
    });
  });

  await page.goto("/login");
  await page.getByRole("button", { name: "登入" }).click();

  await expect(page.getByRole("heading", { name: "儀表板" })).toBeVisible();
  await page.getByRole("link", { name: "打卡" }).click();
  await expect(page.getByRole("heading", { name: "打卡", exact: true })).toBeVisible();
});

test("submit leave request happy path", async ({ page }) => {
  await page.route("**/api/leave-types", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([{ id: "lt1", code: "ANNUAL", name: "年假" }]),
    });
  });

  await page.route("**/api/leave", async (route) => {
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ id: "leave-1" }),
    });
  });

  await page.addInitScript(() => {
    localStorage.setItem("token", "fake-token");
    localStorage.setItem(
      "user",
      JSON.stringify({ id: "u1", email: "admin@company.local", name: "System Admin", role: "ADMIN" })
    );
  });

  await page.goto("/leave");
  await page.locator("input[type='datetime-local']").first().fill("2026-03-26T09:00");
  await page.locator("input[type='datetime-local']").nth(1).fill("2026-03-26T18:00");
  await page.locator("textarea").fill("Playwright leave request test");
  await page.getByRole("button", { name: "送出" }).click();

  await expect(page.getByText("請假申請已送出")).toBeVisible();
});
