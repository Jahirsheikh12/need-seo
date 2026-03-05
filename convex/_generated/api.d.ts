/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as aiResults from "../aiResults.js";
import type * as asyncJobs from "../asyncJobs.js";
import type * as authRecords from "../authRecords.js";
import type * as bulkJobs from "../bulkJobs.js";
import type * as compareJobs from "../compareJobs.js";
import type * as exports from "../exports.js";
import type * as idempotency from "../idempotency.js";
import type * as opsEvents from "../opsEvents.js";
import type * as rateLimits from "../rateLimits.js";
import type * as scanChecks from "../scanChecks.js";
import type * as scans from "../scans.js";
import type * as shares from "../shares.js";
import type * as subscriptions from "../subscriptions.js";
import type * as usage from "../usage.js";
import type * as users from "../users.js";
import type * as webhooks from "../webhooks.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  aiResults: typeof aiResults;
  asyncJobs: typeof asyncJobs;
  authRecords: typeof authRecords;
  bulkJobs: typeof bulkJobs;
  compareJobs: typeof compareJobs;
  exports: typeof exports;
  idempotency: typeof idempotency;
  opsEvents: typeof opsEvents;
  rateLimits: typeof rateLimits;
  scanChecks: typeof scanChecks;
  scans: typeof scans;
  shares: typeof shares;
  subscriptions: typeof subscriptions;
  usage: typeof usage;
  users: typeof users;
  webhooks: typeof webhooks;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
