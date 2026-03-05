import { describe, expect, it } from "bun:test";
import type { AsyncJobRecord, OpsEvent } from "../../lib/contracts";
import { evaluateOpsHealth } from "../../lib/ops-health";

function event(level: "info" | "warn" | "error", createdAt: number): OpsEvent {
  return {
    id: `${level}-${createdAt}`,
    route: "/api/test",
    event: `event_${level}`,
    level,
    createdAt,
  };
}

function job(status: AsyncJobRecord["status"]): AsyncJobRecord {
  const timestamp = Date.now();
  return {
    id: `job-${status}-${Math.random()}`,
    userId: "user_123",
    type: "SCAN",
    status,
    payloadJson: JSON.stringify({ url: "https://example.com" }),
    attempts: 0,
    maxAttempts: 3,
    nextRunAt: timestamp,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

describe("ops health contracts", () => {
  it("returns healthy when thresholds are not breached", () => {
    const now = Date.now();
    const snapshot = evaluateOpsHealth(
      [event("info", now - 1_000), event("warn", now - 500)],
      [job("COMPLETED"), job("RUNNING")],
      30,
      {
        minEventsForAlert: 20,
        errorRateThreshold: 0.05,
        queueBacklogThreshold: 50,
        failedJobsThreshold: 10,
      },
      now,
    );

    expect(snapshot.level).toBe("healthy");
    expect(snapshot.triggers.length).toBe(0);
  });

  it("returns critical on high error rate with enough volume", () => {
    const now = Date.now();
    const events: OpsEvent[] = [];
    for (let i = 0; i < 25; i += 1) {
      events.push(event(i < 3 ? "error" : "info", now - i * 1000));
    }

    const snapshot = evaluateOpsHealth(
      events,
      [job("COMPLETED")],
      30,
      {
        minEventsForAlert: 20,
        errorRateThreshold: 0.05,
        queueBacklogThreshold: 50,
        failedJobsThreshold: 10,
      },
      now,
    );

    expect(snapshot.level).toBe("critical");
    expect(snapshot.triggers.some((trigger) => trigger.startsWith("error_rate_exceeded"))).toBe(true);
  });

  it("returns warning for queue backlog threshold breach", () => {
    const now = Date.now();
    const jobs: AsyncJobRecord[] = [];
    for (let i = 0; i < 12; i += 1) {
      jobs.push(job("QUEUED"));
    }

    const snapshot = evaluateOpsHealth(
      [event("info", now - 1000)],
      jobs,
      30,
      {
        minEventsForAlert: 20,
        errorRateThreshold: 0.5,
        queueBacklogThreshold: 10,
        failedJobsThreshold: 10,
      },
      now,
    );

    expect(snapshot.level).toBe("warning");
    expect(snapshot.triggers.some((trigger) => trigger.startsWith("queue_backlog_exceeded"))).toBe(true);
  });
});
