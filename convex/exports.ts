import { mutationGeneric, queryGeneric } from "convex/server";

export const save = mutationGeneric(async (ctx, args: {
  exportId: string;
  userId: string;
  scanId: string;
  format: "md" | "json" | "pdf";
  r2Key?: string;
  body?: string;
  expiresAt: number;
  createdAt: number;
}) => {
  const row = await ctx.db
    .query("exports")
    .withIndex("by_export_id", (q) => q.eq("exportId", args.exportId))
    .first();

  if (!row) {
    await ctx.db.insert("exports", args);
    return true;
  }

  await ctx.db.patch(row._id, args);
  return true;
});

export const getByExportId = queryGeneric(async (ctx, args: { exportId: string }) => {
  const row = await ctx.db
    .query("exports")
    .withIndex("by_export_id", (q) => q.eq("exportId", args.exportId))
    .first();

  if (!row) return null;
  return {
    id: row.exportId,
    userId: row.userId,
    scanId: row.scanId,
    format: row.format,
    r2Key: row.r2Key,
    body: row.body,
    expiresAt: row.expiresAt,
    createdAt: row.createdAt,
  };
});
