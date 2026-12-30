import { expect, test } from "@playwright/test";

const email = () => `person-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;

test("a visitor's audit is on the dashboard after they create an account", async ({ page }) => {
  const scan = await page.request.post("/api/scan", { data: { url: "https://example.com" } });
  expect(scan.ok()).toBe(true);
  const { scanId } = (await scan.json()) as { scanId: string };

  await page.goto("/sign-up");
  await page.getByPlaceholder("Full name").fill("New Person");
  await page.getByPlaceholder("you@example.com").fill(email());
  await page.getByPlaceholder("••••••••").fill("password123");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(`a[href*="${scanId}"]`).first()).toBeVisible();
});

test("asking for a reset link says the same whether or not the account exists", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  // Both pages have an email field: wait for the new one
  await expect(page.getByRole("heading", { name: "Forgot your password?" })).toBeVisible();
  await page.getByPlaceholder("you@example.com").fill("nobody@example.com");
  await page.getByRole("button", { name: "Send reset link" }).click();
  // Not by role: the development server's own badge is a status too
  await expect(page.getByText("If nobody@example.com has an account")).toBeVisible();
});

test("a used or made-up reset link offers a new one", async ({ page }) => {
  await page.goto("/reset-password?token=made-up");
  await page.getByPlaceholder("••••••••").fill("password123");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("expired");
  await page.getByRole("link", { name: "Get a new link" }).click();
  await expect(page.getByRole("button", { name: "Send reset link" })).toBeVisible();
});

test("choosing a paid plan without an account leads to sign-up", async ({ page }) => {
  await page.goto("/pricing");
  await page.getByRole("button", { name: "Get Pro" }).click();
  await expect(page).toHaveURL(/\/sign-up\?next=\/pricing/);
});
