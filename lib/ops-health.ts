import type { AsyncJobRecord, OpsEvent } from "@/lib/contracts";

export type OpsHealthLevel = "healthy" | "warning" | "critical";

export interface OpsHealthSnapshot {
  windowMinutes: number;
  periodStart: number;
  periodEnd: number;
  totals: {
    events: number;
    errors: number;
    warnings: number;
  };
  rates: {
    errorRate: number;
  };
  jobs: {
    queued: number;
    retry: number;
    running: number;
    failed: number;
    completed: number;
  };
  level: OpsHealthLevel;
  triggers: string[];
}

export interface OpsHealthThresholds {
  minEventsForAlert: number;
  errorRateThreshold: number;
  queueBacklogThreshold: number;
  failedJobsThreshold: number;
}

export function evaluateOpsHealth(
  events: OpsEvent[],
  jobs: AsyncJobRecord[],
  windowMinutes: number,
  thresholds: OpsHealthThresholds,
  currentTime = Date.now(),
): OpsHealthSnapshot {
  const boundedWindowMinutes = Math.min(Math.max(windowMinutes, 5), 24 * 60);
  const periodStart = currentTime - boundedWindowMinutes * 60_000;
  const periodEnd = currentTime;

  const inWindowEvents = events.filter((event) => event.createdAt >= periodStart);
  const eventCount = inWindowEvents.length;
  const errorCount = inWindowEvents.filter((event) => event.level === "error").length;
  const warningCount = inWindowEvents.filter((event) => event.level === "warn").length;
  const errorRate = eventCount === 0 ? 0 : errorCount / eventCount;

  const queued = jobs.filter((job) => job.status === "QUEUED").length;
  const retry = jobs.filter((job) => job.status === "RETRY").length;
  const running = jobs.filter((job) => job.status === "RUNNING").length;
  const failed = jobs.filter((job) => job.status === "FAILED" && job.updatedAt >= periodStart).length;
  const completed = jobs.filter((job) => job.status === "COMPLETED").length;

  const triggers: string[] = [];

  const enoughTraffic = eventCount >= Math.max(thresholds.minEventsForAlert, 1);
  if (enoughTraffic && errorRate >= thresholds.errorRateThreshold) {
    triggers.push(`error_rate_exceeded:${errorRate.toFixed(4)}`);
  }

  const queueBacklog = queued + retry + running;
  if (queueBacklog >= thresholds.queueBacklogThreshold) {
    triggers.push(`queue_backlog_exceeded:${queueBacklog}`);
  }

  if (failed >= thresholds.failedJobsThreshold) {
    triggers.push(`failed_jobs_exceeded:${failed}`);
  }

  let level: OpsHealthLevel = "healthy";
  if (triggers.some((trigger) => trigger.startsWith("error_rate_exceeded") || trigger.startsWith("failed_jobs_exceeded"))) {
    level = "critical";
  } else if (triggers.length > 0) {
    level = "warning";
  }

  return {
    windowMinutes: boundedWindowMinutes,
    periodStart,
    periodEnd,
    totals: {
      events: eventCount,
      errors: errorCount,
      warnings: warningCount,
    },
    rates: {
      errorRate,
    },
    jobs: {
      queued,
      retry,
      running,
      failed,
      completed,
    },
    level,
    triggers,
  };
}
