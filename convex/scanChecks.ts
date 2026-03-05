import { mutationGeneric, queryGeneric } from "convex/server";

export const upsertMany = mutationGeneric(async (ctx, args: {
  scanId: string;
  userId: string;
  checks: Array<{
    key: string;
    category: string;
    severity: string;
    scoreImpact: number;
    title: string;
    recommendation: string;
    description: string;
    evidenceJson?: string;
    createdAt: number;
  }>;
}) => {
  for (const check of args.checks) {
    const existing = await ctx.db
      .query("scan_checks")
      .withIndex("by_scan_key", (q) => q.eq("scanId", args.scanId))
      .filter((q) => q.eq(q.field("key"), check.key))
      .first();

    const payload = {
      scanId: args.scanId,
      userId: args.userId,
      key: check.key,
      category: check.category,
      severity: check.severity,
      scoreImpact: check.scoreImpact,
      title: check.title,
      recommendation: check.recommendation,
      description: check.description,
      evidenceJson: check.evidenceJson,
      createdAt: check.createdAt,
    };

    if (!existing) {
      await ctx.db.insert("scan_checks", payload);
    } else {
      await ctx.db.patch(existing._id, payload);
    }
  }

  return args.checks.length;
});

export const listByScan = queryGeneric(async (ctx, args: { scanId: string }) => {
  const rows = await ctx.db
    .query("scan_checks")
    .withIndex("by_scan", (q) => q.eq("scanId", args.scanId))
    .collect();

  return rows.map((row) => ({
    scanId: row.scanId,
    userId: row.userId,
    key: row.key,
    category: row.category,
    severity: row.severity,
    scoreImpact: row.scoreImpact,
    title: row.title,
    recommendation: row.recommendation,
    description: row.description,
    evidenceJson: row.evidenceJson,
    createdAt: row.createdAt,
  }));
});
