import { mutationGeneric, queryGeneric } from "convex/server";

export const save = mutationGeneric(
  async (
    ctx,
    args: {
      eventId: string;
      route: string;
      event: string;
      level: "info" | "warn" | "error";
      userId?: string;
      metadataJson?: string;
      createdAt: number;
    },
  ) => {
    const existing = await ctx.db
      .query("ops_events")
      .withIndex("by_event_id", (q) => q.eq("eventId", args.eventId))
      .first();

    if (!existing) {
      await ctx.db.insert("ops_events", args);
      return true;
    }

    await ctx.db.patch(existing._id, args);
    return true;
  },
);

export const listRecent = queryGeneric(
  async (ctx, args: { route?: string; level?: "info" | "warn" | "error"; limit?: number }) => {
    const limit = Math.min(Math.max(args.limit ?? 100, 1), 500);
    const rows = args.route
      ? await ctx.db
          .query("ops_events")
          .withIndex("by_route", (q) => q.eq("route", args.route!))
          .collect()
      : await ctx.db.query("ops_events").withIndex("by_created_at").collect();

    const levelFiltered = args.level ? rows.filter((row) => row.level === args.level) : rows;

    return levelFiltered
      .sort((left, right) => right.createdAt - left.createdAt)
      .slice(0, limit)
      .map((row) => ({
        id: row.eventId,
        route: row.route,
        event: row.event,
        level: row.level,
        userId: row.userId,
        metadataJson: row.metadataJson,
        createdAt: row.createdAt,
      }));
  },
);
