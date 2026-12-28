import { expect, test } from "@playwright/test";

test("redirects unauthenticated users from dashboard to sign-in", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/sign-in\?next=/);
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
});

test("creates account and shows authenticated header controls", async ({ page }) => {
  const uniqueEmail = `e2e-${Date.now()}@example.com`;
  await page.goto("/sign-up?next=/dashboard");

  await page.getByPlaceholder("Full name").fill("E2E User");
  await page.getByPlaceholder("you@example.com").fill(uniqueEmail);
  await page.getByPlaceholder("••••••••").fill("password123");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByRole("banner").getByText(uniqueEmail)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Settings" })).toBeVisible();
});
