import { expect, test } from "@playwright/test";

const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

test("audits a site as a project, and puts the owner's brand on a printed report", async ({ page }) => {
  test.setTimeout(75_000);
  page.setDefaultTimeout(15_000);
  await page.goto("/sign-up?next=/projects");
  await page.getByPlaceholder("Full name").fill("Site Owner");
  await page.getByPlaceholder("you@example.com").fill(`owner-${Date.now()}@example.com`);
  await page.getByPlaceholder("••••••••").fill("password123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Projects", exact: true })).toBeVisible({ timeout: 20_000 });

  await page.getByLabel("Site address").fill("example.com");
  await page.getByRole("button", { name: "Add site" }).click();
  await expect(page.getByRole("heading", { name: "example.com" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Pages, lowest score first" })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("Pages without a description")).toBeVisible();
  await expect(page.getByRole("switch")).toBeDisabled();

  // Test billing: a paid plan opens weekly checks and the brand
  await page.request.post("/api/billing/checkout", { data: { tier: "PRO" } });
  await page.reload();
  await page.getByRole("switch").click();
  await expect(page.getByRole("switch")).toBeChecked();

  await page.goto("/settings/brand");
  await page.getByLabel("Name").fill("Acme Agency");
  await page.getByLabel("Logo").setInputFiles({ name: "logo.svg", mimeType: "image/png", buffer: Buffer.from("<svg onload=alert(1)>") });
  await page.getByRole("button", { name: "Save brand" }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("PNG or JPEG");
  await page.getByLabel("Logo").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: PIXEL });
  await page.getByRole("button", { name: "Save brand" }).click();
  await expect(page.getByAltText("Your logo now")).toBeVisible();

  const { scanId } = (await (await page.request.post("/api/scan", { data: { url: "https://example.com" } })).json()) as { scanId: string };
  await page.goto(`/results/${scanId}`);
  await page.getByRole("button", { name: "Check again" }).click();
  await expect(page).not.toHaveURL(new RegExp(scanId), { timeout: 60_000 });
  await expect(page.getByRole("heading", { name: "Score over time" })).toBeVisible();

  await page.goto(`/print/${scanId}`);
  await expect(page.getByText("Acme Agency")).toBeVisible();
  await expect(page.getByRole("heading", { name: "SEO report for example.com" })).toBeVisible();
  expect((await page.pdf()).subarray(0, 4).toString()).toBe("%PDF");
});

test("publishes robots.txt and a sitemap", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /projects");
  expect(robots).toContain("/sitemap.xml");
  expect(await (await request.get("/sitemap.xml")).text()).toContain("/pricing</loc>");
});
