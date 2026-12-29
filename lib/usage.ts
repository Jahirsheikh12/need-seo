export type UsageFeature = "scan" | "bulk" | "ai";

export const LIMIT_REACHED: Record<UsageFeature, string> = {
  scan: "Monthly scan limit reached",
  bulk: "Monthly bulk scan limit reached",
  ai: "Monthly AI credit limit reached",
};
