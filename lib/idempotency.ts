import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { now } from "@/lib/core/time";
import { getIdempotencyRecord, saveIdempotencyRecord } from "@/lib/store";

const TTL_MS = 24 * 60 * 60 * 1000;

export type IdempotencyBeginResult = {
  key?: string;
  payloadHash?: string;
  replayResponse?: NextResponse;
  conflictResponse?: NextResponse;
};

type BeginOptions = {
  request: NextRequest;
  route: string;
  userId: string;
  payload: unknown;
};

type CommitOptions = {
  route: string;
  userId: string;
  key?: string;
  payloadHash?: string;
  statusCode: number;
  responseBody: unknown;
};

function hashPayload(payload: unknown): string {
  return createHash("sha256").update(JSON.stringify(payload ?? null)).digest("hex");
}

function sanitizeKey(value: string | null): string | undefined {
  const key = value?.trim();
  if (!key) return undefined;
  if (key.length > 128) return undefined;
  return key;
}

export async function beginIdempotentRequest(options: BeginOptions): Promise<IdempotencyBeginResult> {
  const key = sanitizeKey(options.request.headers.get("idempotency-key"));
  if (!key) return {};

  const payloadHash = hashPayload(options.payload);
  const existing = await getIdempotencyRecord(options.route, key, options.userId);

  if (!existing || existing.expiresAt < now()) {
    return { key, payloadHash };
  }

  if (existing.payloadHash !== payloadHash) {
    return {
      key,
      payloadHash,
      conflictResponse: NextResponse.json(
        {
          error: "Idempotency key was already used with a different payload.",
        },
        {
          status: 409,
          headers: {
            "x-idempotency-status": "conflict",
          },
        },
      ),
    };
  }

  return {
    key,
    payloadHash,
    replayResponse: NextResponse.json(JSON.parse(existing.responseJson), {
      status: existing.statusCode,
      headers: {
        "x-idempotency-status": "replayed",
      },
    }),
  };
}

export async function commitIdempotentRequest(options: CommitOptions): Promise<void> {
  if (!options.key || !options.payloadHash) return;
  if (options.statusCode < 200 || options.statusCode >= 300) return;

  await saveIdempotencyRecord({
    route: options.route,
    key: options.key,
    userId: options.userId,
    payloadHash: options.payloadHash,
    statusCode: options.statusCode,
    responseJson: JSON.stringify(options.responseBody),
    createdAt: now(),
    expiresAt: now() + TTL_MS,
  });
}
