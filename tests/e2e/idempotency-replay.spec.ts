import { expect, test } from "@playwright/test";

test("replays deterministic response for same idempotency key and payload", async ({ request }) => {
  const key = `idempo-replay-${Date.now()}`;
  const payload = {
    primary: "This is a replay check sentence.",
    secondary: "",
  };

  const first = await request.post("/api/tools/word-counter", {
    data: payload,
    headers: {
      "Idempotency-Key": key,
    },
  });
  expect(first.ok()).toBeTruthy();

  const second = await request.post("/api/tools/word-counter", {
    data: payload,
    headers: {
      "Idempotency-Key": key,
    },
  });
  expect(second.ok()).toBeTruthy();
  expect(second.headers()["x-idempotency-status"]).toBe("replayed");
});
