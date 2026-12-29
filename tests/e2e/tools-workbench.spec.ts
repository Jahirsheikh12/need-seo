import { expect, test } from "@playwright/test";

test("generates word counter output from tools workbench", async ({ page }) => {
  await page.goto("/word-counter");

  await expect(page.getByRole("heading", { name: "Word counter" })).toBeVisible();
  await page.locator("textarea").first().fill("This is a test sentence.");
  await page.getByRole("button", { name: "Count words" }).click();

  const output = page.locator("pre");
  await expect(output).toContainText('"words": 5');
  await expect(output).toContainText('"sentences": 1');
});
