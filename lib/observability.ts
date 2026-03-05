import { randomUUID } from "node:crypto";
import { now } from "@/lib/core/time";
import { saveOpsEvent } from "@/lib/store";

type EventLevel = "info" | "warn" | "error";

type RecordEventInput = {
  route: string;
  event: string;
  level?: EventLevel;
  userId?: string;
  metadata?: Record<string, unknown>;
};

export async function recordOpsEvent(input: RecordEventInput): Promise<void> {
  try {
    await saveOpsEvent({
      id: randomUUID(),
      route: input.route,
      event: input.event,
      level: input.level ?? "info",
      userId: input.userId,
      metadataJson: input.metadata ? JSON.stringify(input.metadata) : undefined,
      createdAt: now(),
    });
  } catch {
    // Logging must never break request handling.
  }
}
