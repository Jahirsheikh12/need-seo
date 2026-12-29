import { expect, test, type Page } from "@playwright/test";

/** Opens a page but holds its scripts back, like a slow phone, until the returned function runs. */
async function openWithoutScripts(page: Page, path: string) {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/_next\/.*\.js/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto(path, { waitUntil: "commit" });
  return async () => {
    release();
    await page.waitForLoadState("networkidle");
  };
}

test("keeps sign-up details typed before the page is interactive", async ({ page }) => {
  const loadScripts = await openWithoutScripts(page, "/sign-up?next=/dashboard");
  await page.getByPlaceholder("Full name").fill("Early Typer");
  await page.getByPlaceholder("you@example.com").fill(`early-${Date.now()}@example.com`);
  await page.getByPlaceholder("••••••••").fill("password123");
  await loadScripts();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible({ timeout: 20_000 });
});

test("keeps a page address typed before the page is interactive", async ({ page }) => {
  const loadScripts = await openWithoutScripts(page, "/");
  await page.getByPlaceholder("yoursite.com/page").fill("https://example.com");
  await loadScripts();
  await page.locator("form").getByRole("button", { name: "Audit a page" }).click();
  await expect(page).toHaveURL(/\/results\//, { timeout: 30_000 });
});
