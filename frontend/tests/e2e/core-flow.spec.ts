import { test, expect, type Page } from "@playwright/test";

async function mockAuthProfile(page: Page) {
  await page.route("**/api/account/profile", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "u1",
        email: "admin@company.local",
        name: "System Admin",
        role: "ADMIN",
        mustChangePassword: false,
      }),
    });
  });

  await page.route("**/api/admin/settings/work-hours", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ id: "default", workStart: "09:00", workEnd: "18:00" }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ id: "default", workStart: "09:00", workEnd: "18:00" }),
    });
  });
}

test("login and dashboard navigation", async ({ page }) => {
  await mockAuthProfile(page);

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
          mustChangePassword: false,
        },
      }),
    });
  });

  await page.goto("/login");
  await page.getByRole("button", { name: "登入" }).click();

  await expect(page.getByRole("heading", { name: "儀表板" })).toBeVisible();
  await page.getByRole("link", { name: "打卡", exact: true }).click();
  await expect(page.getByRole("heading", { name: "打卡", exact: true })).toBeVisible();
});

test("submit leave request happy path", async ({ page }) => {
  await mockAuthProfile(page);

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

  await page.route("**/api/leave/mine", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([]),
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

test("submit missed attendance request and complete approval flow", async ({ page }) => {
  await mockAuthProfile(page);

  const pendingRequests: Array<{ id: string; dateKey: string; missingType: "CLOCK_IN" | "CLOCK_OUT"; reason: string; status: string; user?: { name: string; email: string } }> = [];
  const myRequests: Array<{ id: string; dateKey: string; missingType: "CLOCK_IN" | "CLOCK_OUT"; reason: string; status: string; createdAt: string; auditEvents: Array<{ id: string; action: string; createdAt: string }> }> = [];

  await page.route("**/api/attendance/history", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        {
          id: "a1",
          dateKey: "2026-03-27",
          clockInAt: "2026-03-27T09:10:00.000Z",
          clockOutAt: null,
          adjustmentEligible: true,
          adjustmentStatus: null,
        },
      ]),
    });
  });

  await page.route("**/api/attendance/missed-requests", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(myRequests),
      });
      return;
    }

    const payload = route.request().postDataJSON() as {
      dateKey: string;
      missingType: "CLOCK_IN" | "CLOCK_OUT";
      reason: string;
    };

    const request = {
      id: "mr-1",
      dateKey: payload.dateKey,
      missingType: payload.missingType,
      reason: payload.reason,
      status: "PENDING_APPROVAL",
      createdAt: new Date().toISOString(),
      auditEvents: [
        {
          id: "ev-1",
          action: "submitted",
          createdAt: new Date().toISOString(),
        },
      ],
    };

    myRequests.unshift(request);
    pendingRequests.unshift({
      id: request.id,
      dateKey: request.dateKey,
      missingType: request.missingType,
      reason: request.reason,
      status: request.status,
      user: { name: "System Admin", email: "admin@company.local" },
    });

    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify(request),
    });
  });

  await page.route("**/api/attendance/missed-requests/pending", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(pendingRequests),
    });
  });

  await page.route("**/api/attendance/missed-requests/*/decision", async (route) => {
    const payload = route.request().postDataJSON() as { approve: boolean; decisionNote: string };
    const target = pendingRequests.find((item) => route.request().url().includes(item.id));
    if (target) {
      target.status = payload.approve ? "APPROVED" : "REJECTED";
    }
    const mine = myRequests.find((item) => target && item.id === target.id);
    if (mine) {
      mine.status = payload.approve ? "APPROVED" : "REJECTED";
      mine.auditEvents.push({ id: "ev-2", action: payload.approve ? "approved" : "rejected", createdAt: new Date().toISOString() });
    }

    for (let i = pendingRequests.length - 1; i >= 0; i -= 1) {
      if (target && pendingRequests[i].id === target.id) {
        pendingRequests.splice(i, 1);
      }
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: target?.id ?? "mr-1",
        status: payload.approve ? "APPROVED" : "REJECTED",
      }),
    });
  });

  await page.route("**/api/leave/pending", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([]) });
  });
  await page.route("**/api/overtime/pending", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([]) });
  });

  await page.addInitScript(() => {
    localStorage.setItem("token", "fake-token");
    localStorage.setItem(
      "user",
      JSON.stringify({ id: "u1", email: "admin@company.local", name: "System Admin", role: "ADMIN" })
    );
  });

  await page.goto("/attendance/missed");
  await page.locator("input[type='date']").fill("2026-03-27");
  await page.locator("textarea").fill("E2E forgot clock out");
  await page.locator("input[type='datetime-local']").nth(1).fill("2026-03-27T18:30");
  await page.getByRole("button", { name: "送出補登申請" }).click();

  await expect(page.getByText("補登申請已送出。若符合規則會自動核准，否則進入待簽核。")).toBeVisible();

  page.once("dialog", async (dialog) => {
    await dialog.accept("同意補登");
  });

  await page.goto("/approvals");
  await page.getByRole("button", { name: "核准" }).last().click();
  await expect(page.getByText("忘記打卡補登已核准")).toBeVisible();
});
