import { ConvexHttpClient } from "convex/browser";
import { randomUUID } from "node:crypto";
import { createAdapterFactory } from "@better-auth/core/db/adapter";
import type { CleanedWhere } from "@better-auth/core/db/adapter";
import { api } from "@/convex/_generated/api";
import { env } from "@/lib/env";

type StoredAuthRecord = {
  _id: string;
  model: string;
  entityId: string;
  payload: unknown;
  createdAt: number;
  updatedAt: number;
};

type LoadedAuthRecord = {
  docId: string;
  data: Record<string, unknown>;
};

type SortBy = {
  field: string;
  direction: "asc" | "desc";
};

type JoinConfig = Record<
  string,
  {
    on: { from: string; to: string };
    limit?: number;
    relation?: "one-to-one" | "one-to-many" | "many-to-many";
  }
>;

declare global {
  var __convexAuthAdapterClient: ConvexHttpClient | undefined;
}

const DATE_MARKER = "__better_auth_date_ms";

function getConvexClient(): ConvexHttpClient {
  if (!env.convexUrl) {
    throw new Error("CONVEX_URL or NEXT_PUBLIC_CONVEX_URL must be set for Convex-backed Better Auth persistence.");
  }

  if (!global.__convexAuthAdapterClient) {
    global.__convexAuthAdapterClient = new ConvexHttpClient(env.convexUrl);
    if (env.convexAdminKey) {
      (global.__convexAuthAdapterClient as unknown as { setAdminAuth?: (token: string) => void }).setAdminAuth?.(
        env.convexAdminKey,
      );
    }
  }

  return global.__convexAuthAdapterClient;
}

type AuthRecordFunctionPath =
  | "authRecords:listByModel"
  | "authRecords:insert"
  | "authRecords:patch"
  | "authRecords:deleteByDocIds";

async function convexCall<T>(path: AuthRecordFunctionPath, args: Record<string, unknown>): Promise<T> {
  const client = getConvexClient();
  switch (path) {
    case "authRecords:listByModel":
      return (await client.query(api.authRecords.listByModel, args as never)) as T;
    case "authRecords:insert":
      return (await client.mutation(api.authRecords.insert, args as never)) as T;
    case "authRecords:patch":
      return (await client.mutation(api.authRecords.patch, args as never)) as T;
    case "authRecords:deleteByDocIds":
      return (await client.mutation(api.authRecords.deleteByDocIds, args as never)) as T;
    default:
      throw new Error(`Unsupported auth records function path: ${String(path)}`);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toRecord(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

function encodeValue(value: unknown): unknown {
  if (value === undefined) {
    return undefined;
  }

  if (value instanceof Date) {
    return { [DATE_MARKER]: value.getTime() };
  }

  if (Array.isArray(value)) {
    return value.map((item) => {
      const encoded = encodeValue(item);
      return encoded === undefined ? null : encoded;
    });
  }

  if (isRecord(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      const encoded = encodeValue(item);
      if (encoded !== undefined) {
        out[key] = encoded;
      }
    }
    return out;
  }

  return value;
}

function decodeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => decodeValue(item));
  }

  if (isRecord(value)) {
    const dateToken = value[DATE_MARKER];
    if (Object.keys(value).length === 1 && typeof dateToken === "number") {
      return new Date(dateToken);
    }

    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      out[key] = decodeValue(item);
    }
    return out;
  }

  return value;
}

function ensureObject(value: unknown, entityId: string): Record<string, unknown> {
  const decoded = decodeValue(value);
  const base = isRecord(decoded) ? { ...decoded } : {};
  if (typeof base.id !== "string") {
    base.id = entityId;
  }
  return base;
}

function toComparable(value: unknown): unknown {
  if (value instanceof Date) {
    return value.getTime();
  }
  return value;
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (a instanceof Date || b instanceof Date) {
    return Number(toComparable(a)) === Number(toComparable(b));
  }
  return JSON.stringify(a) === JSON.stringify(b);
}

function evaluateWhereCondition(row: Record<string, unknown>, condition: CleanedWhere): boolean {
  const actual = row[condition.field];
  const expected = condition.value;
  const operator = condition.operator;

  switch (operator) {
    case "eq":
      return deepEqual(actual, expected);
    case "ne":
      return !deepEqual(actual, expected);
    case "lt":
      return Number(toComparable(actual)) < Number(toComparable(expected));
    case "lte":
      return Number(toComparable(actual)) <= Number(toComparable(expected));
    case "gt":
      return Number(toComparable(actual)) > Number(toComparable(expected));
    case "gte":
      return Number(toComparable(actual)) >= Number(toComparable(expected));
    case "in": {
      if (!Array.isArray(expected)) return false;
      return expected.some((candidate) => deepEqual(actual, candidate));
    }
    case "not_in": {
      if (!Array.isArray(expected)) return true;
      return !expected.some((candidate) => deepEqual(actual, candidate));
    }
    case "contains": {
      if (typeof actual !== "string") return false;
      return actual.includes(String(expected));
    }
    case "starts_with": {
      if (typeof actual !== "string") return false;
      return actual.startsWith(String(expected));
    }
    case "ends_with": {
      if (typeof actual !== "string") return false;
      return actual.endsWith(String(expected));
    }
    default:
      return false;
  }
}

function matchesWhere(row: Record<string, unknown>, where: CleanedWhere[] | undefined): boolean {
  if (!where || where.length === 0) {
    return true;
  }

  let result = evaluateWhereCondition(row, where[0]);
  for (let index = 1; index < where.length; index += 1) {
    const next = evaluateWhereCondition(row, where[index]);
    if (where[index].connector === "OR") {
      result = result || next;
    } else {
      result = result && next;
    }
  }

  return result;
}

function sortRecords(rows: LoadedAuthRecord[], sortBy?: SortBy): LoadedAuthRecord[] {
  if (!sortBy) {
    return rows;
  }

  const direction = sortBy.direction === "asc" ? 1 : -1;
  return [...rows].sort((left, right) => {
    const a = toComparable(left.data[sortBy.field]);
    const b = toComparable(right.data[sortBy.field]);

    if (deepEqual(a, b)) {
      return 0;
    }

    if (typeof a === "number" && typeof b === "number") {
      return a < b ? -1 * direction : 1 * direction;
    }

    const as = String(a ?? "");
    const bs = String(b ?? "");
    return as.localeCompare(bs) * direction;
  });
}

function pickSelectedFields(data: Record<string, unknown>, select?: string[]): Record<string, unknown> {
  if (!select || select.length === 0) {
    return { ...data };
  }

  const out: Record<string, unknown> = {};
  for (const field of select) {
    out[field] = data[field];
  }

  if (!Object.prototype.hasOwnProperty.call(out, "id") && typeof data.id === "string") {
    out.id = data.id;
  }

  return out;
}

function patchUpdatedAt(data: Record<string, unknown>, update: Record<string, unknown>): Record<string, unknown> {
  if (Object.prototype.hasOwnProperty.call(update, "updatedAt")) {
    return data;
  }

  if (Object.prototype.hasOwnProperty.call(data, "updatedAt")) {
    return {
      ...data,
      updatedAt: new Date(),
    };
  }

  return data;
}

async function loadRecordsByModel(model: string): Promise<LoadedAuthRecord[]> {
  const rows = await convexCall<StoredAuthRecord[]>("authRecords:listByModel", { model });
  return rows.map((row) => ({
    docId: row._id,
    data: ensureObject(row.payload, row.entityId),
  }));
}

async function persistRecord(docId: string, data: Record<string, unknown>): Promise<void> {
  const entityId = typeof data.id === "string" && data.id.length > 0 ? data.id : randomUUID();
  data.id = entityId;

  await convexCall<boolean>("authRecords:patch", {
    docId,
    entityId,
    payload: encodeValue(data),
    updatedAt: Date.now(),
  });
}

async function attachJoinData(
  rows: Record<string, unknown>[],
  join: JoinConfig | undefined,
): Promise<Record<string, unknown>[]> {
  if (!join || Object.keys(join).length === 0) {
    return rows;
  }

  const modelCache = new Map<string, Record<string, unknown>[]>();

  const loadJoinModel = async (model: string) => {
    if (modelCache.has(model)) {
      return modelCache.get(model)!;
    }

    const joinedRows = (await loadRecordsByModel(model)).map((record) => record.data);
    modelCache.set(model, joinedRows);
    return joinedRows;
  };

  const joinedResults: Record<string, unknown>[] = [];
  for (const row of rows) {
    const enriched: Record<string, unknown> = { ...row };

    for (const [joinModel, config] of Object.entries(join)) {
      const foreignRows = await loadJoinModel(joinModel);
      const sourceValue = row[config.on.from];
      const matches = foreignRows.filter((candidate) => deepEqual(candidate[config.on.to], sourceValue));
      const limit = config.limit ?? matches.length;

      if (config.relation === "one-to-one") {
        enriched[joinModel] = matches[0] ?? null;
      } else {
        enriched[joinModel] = matches.slice(0, Math.max(limit, 0));
      }
    }

    joinedResults.push(enriched);
  }

  return joinedResults;
}

export const convexAuthAdapter = createAdapterFactory({
  config: {
    adapterId: "convex-auth-adapter",
    adapterName: "Convex Auth Adapter",
    supportsJSON: true,
    supportsDates: true,
    supportsBooleans: true,
    supportsArrays: true,
    supportsUUIDs: true,
    supportsNumericIds: false,
    transaction: false,
  },
  adapter: () => {
    return {
      create: async <T extends Record<string, unknown>>({
        model,
        data,
      }: {
        model: string;
        data: T;
      }): Promise<T> => {
        const entityId = typeof data.id === "string" && data.id.length > 0 ? data.id : randomUUID();
        const now = Date.now();
        const payload = { ...data, id: entityId };

        await convexCall<string>("authRecords:insert", {
          model,
          entityId,
          payload: encodeValue(payload),
          createdAt: now,
          updatedAt: now,
        });

        return payload as T;
      },

      update: async <T>({
        model,
        where,
        update,
      }: {
        model: string;
        where: CleanedWhere[];
        update: T;
      }): Promise<T | null> => {
        const rows = await loadRecordsByModel(model);
        const target = rows.find((row) => matchesWhere(row.data, where));
        if (!target) {
          return null;
        }

        const updateData = toRecord(update);
        const merged = patchUpdatedAt({ ...target.data, ...updateData }, updateData);
        await persistRecord(target.docId, merged);
        return merged as T;
      },

      updateMany: async ({
        model,
        where,
        update,
      }: {
        model: string;
        where: CleanedWhere[];
        update: Record<string, unknown>;
      }): Promise<number> => {
        const rows = await loadRecordsByModel(model);
        const targets = rows.filter((row) => matchesWhere(row.data, where));

        await Promise.all(
          targets.map(async (row) => {
            const merged = patchUpdatedAt({ ...row.data, ...update }, update);
            await persistRecord(row.docId, merged);
          }),
        );

        return targets.length;
      },

      findOne: async <T>({
        model,
        where,
        select,
        join,
      }: {
        model: string;
        where: CleanedWhere[];
        select?: string[];
        join?: JoinConfig;
      }): Promise<T | null> => {
        const rows = await loadRecordsByModel(model);
        const target = rows.find((row) => matchesWhere(row.data, where));
        if (!target) {
          return null;
        }

        const joined = await attachJoinData([target.data], join);
        return pickSelectedFields(joined[0], select) as T;
      },

      findMany: async <T>({
        model,
        where,
        limit,
        select,
        sortBy,
        offset,
        join,
      }: {
        model: string;
        where?: CleanedWhere[];
        limit: number;
        select?: string[];
        sortBy?: SortBy;
        offset?: number;
        join?: JoinConfig;
      }): Promise<T[]> => {
        const rows = await loadRecordsByModel(model);
        const filtered = rows.filter((row) => matchesWhere(row.data, where));
        const sorted = sortRecords(filtered, sortBy);
        const skipped = sorted.slice(offset ?? 0);
        const limited = skipped.slice(0, limit);

        const joined = await attachJoinData(
          limited.map((row) => row.data),
          join,
        );

        return joined.map((row) => pickSelectedFields(row, select) as T);
      },

      delete: async ({
        model,
        where,
      }: {
        model: string;
        where: CleanedWhere[];
      }): Promise<void> => {
        const rows = await loadRecordsByModel(model);
        const target = rows.find((row) => matchesWhere(row.data, where));
        if (!target) {
          return;
        }

        await convexCall<number>("authRecords:deleteByDocIds", {
          docIds: [target.docId],
        });
      },

      deleteMany: async ({
        model,
        where,
      }: {
        model: string;
        where: CleanedWhere[];
      }): Promise<number> => {
        const rows = await loadRecordsByModel(model);
        const targets = rows.filter((row) => matchesWhere(row.data, where));
        if (targets.length === 0) {
          return 0;
        }

        await convexCall<number>("authRecords:deleteByDocIds", {
          docIds: targets.map((target) => target.docId),
        });
        return targets.length;
      },

      count: async ({
        model,
        where,
      }: {
        model: string;
        where?: CleanedWhere[];
      }): Promise<number> => {
        const rows = await loadRecordsByModel(model);
        return rows.filter((row) => matchesWhere(row.data, where)).length;
      },
    };
  },
});
