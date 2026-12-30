export type UsageFeature = "scan" | "bulk" | "ai" | "site";

export const LIMIT_REACHED: Record<UsageFeature, string> = {
  scan: "Monthly scan limit reached",
  bulk: "Monthly bulk scan limit reached",
  ai: "Monthly AI credit limit reached",
  site: "Monthly site audit limit reached",
};
