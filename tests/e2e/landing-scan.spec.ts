import { expect, test } from "@playwright/test";

test("runs a scan from landing page and opens results report", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "SEO audits that tell you what to fix" })).toBeVisible();

  await page.getByPlaceholder("yoursite.com/page").fill("https://example.com");
  await page.locator("form").getByRole("button", { name: "Audit a page" }).click();

  await expect(page).toHaveURL(/\/results\//, { timeout: 60_000 });
  await expect(page.getByRole("heading", { name: "What to fix" })).toBeVisible();
  await expect(page.getByRole("button", { name: /share/i })).toBeVisible();
});
