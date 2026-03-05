import { expect, test } from "@playwright/test";

test("supports dry-run entitlement reconciliation", async ({ request }) => {
  test.slow();

  const response = await request.post("/api/internal/billing/reconcile", {
    headers: {
      Authorization: "Bearer e2e-ops-token",
      "Content-Type": "application/json",
    },
    data: {
      dryRun: true,
      refreshProvider: false,
    },
  });

  expect(response.ok()).toBeTruthy();
  const payload = (await response.json()) as {
    ok?: boolean;
    scope?: string;
    dryRun?: boolean;
    refreshProvider?: boolean;
  };
  expect(payload.ok).toBe(true);
  expect(payload.scope).toBe("all");
  expect(payload.dryRun).toBe(true);
  expect(payload.refreshProvider).toBe(false);
});

test("ignores dodo webhook traffic when billing mode is not live", async ({ request }) => {
  const response = await request.post("/api/webhooks/dodo", {
    data: { id: "evt_test", type: "subscription.active" },
  });

  expect(response.ok()).toBeTruthy();
  const payload = (await response.json()) as { ok?: boolean; ignored?: boolean; reason?: string };
  expect(payload.ok).toBe(true);
  expect(payload.ignored).toBe(true);
});
