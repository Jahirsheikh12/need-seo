import { expect, test } from "@playwright/test";

test("enqueues async scan, processes worker, and returns completed job", async ({ request }) => {
  const idempotencyKey = `e2e-async-${Date.now()}`;

  const enqueueResponse = await request.post("/api/scan", {
    data: {
      url: "https://example.com",
      async: true,
    },
    headers: {
      "Idempotency-Key": idempotencyKey,
    },
  });
  expect(enqueueResponse.status()).toBe(202);
  const enqueuePayload = (await enqueueResponse.json()) as {
    jobId: string;
    pollUrl: string;
    status: string;
  };
  expect(enqueuePayload.status).toBe("QUEUED");
  expect(enqueuePayload.pollUrl).toContain(`/api/jobs/${enqueuePayload.jobId}`);

  const processResponse = await request.get("/api/internal/jobs/process?limit=10", {
    headers: {
      Authorization: "Bearer e2e-cron-secret",
    },
  });
  expect(processResponse.ok()).toBeTruthy();
  const processPayload = (await processResponse.json()) as { processed?: number };
  expect((processPayload.processed ?? 0) >= 1).toBeTruthy();

  const pollResponse = await request.get(enqueuePayload.pollUrl);
  expect(pollResponse.ok()).toBeTruthy();
  const pollPayload = (await pollResponse.json()) as {
    job?: {
      status?: string;
      output?: { scanId?: string; status?: string };
    };
  };

  expect(pollPayload.job?.status).toBe("COMPLETED");
  expect(pollPayload.job?.output?.scanId).toBeTruthy();
});
