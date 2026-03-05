import { expect, test } from "@playwright/test";

test("returns internal ops health snapshot with ops token", async ({ request }) => {
  const response = await request.get("/api/internal/ops/health", {
    headers: {
      Authorization: "Bearer e2e-ops-token",
    },
  });
  expect(response.ok()).toBeTruthy();
  const payload = (await response.json()) as {
    ok?: boolean;
    snapshot?: { level?: string; totals?: { events?: number } };
  };

  expect(payload.ok).toBe(true);
  expect(payload.snapshot?.level).toBeTruthy();
  expect(payload.snapshot?.totals?.events).not.toBeUndefined();
});
