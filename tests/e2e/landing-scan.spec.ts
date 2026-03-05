import { expect, test } from "@playwright/test";

test("runs a scan from landing page and opens results report", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Audit websites, prioritize fixes, and optimize for search and AI engines." })).toBeVisible();

  await page.getByPlaceholder("https://example.com").fill("https://example.com");
  await page.getByRole("button", { name: "Scan" }).click();

  await expect(page).toHaveURL(/\/results\//, { timeout: 60_000 });
  await expect(page.getByText("SEO Checks")).toBeVisible();
  await expect(page.getByText("Report actions")).toBeVisible();
});
