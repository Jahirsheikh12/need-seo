import { expect, test } from "@playwright/test";

test("returns internal ops preflight snapshot with ops token", async ({ request }) => {
  const response = await request.get("/api/internal/ops/preflight?target=production", {
    headers: {
      Authorization: "Bearer e2e-ops-token",
    },
  });
  expect(response.ok()).toBeTruthy();

  const payload = (await response.json()) as {
    ok?: boolean;
    snapshot?: {
      ok?: boolean;
      target?: string;
      summary?: { pass?: number; warn?: number; fail?: number };
      checks?: Array<{ key?: string; status?: string }>;
    };
  };

  expect(payload.ok).toBe(true);
  expect(payload.snapshot?.target).toBe("production");
  expect(typeof payload.snapshot?.summary?.fail).toBe("number");
  expect(Array.isArray(payload.snapshot?.checks)).toBe(true);
  expect(payload.snapshot?.checks?.some((check) => check.key === "billing_mode")).toBe(true);
});
