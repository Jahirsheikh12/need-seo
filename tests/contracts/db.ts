import { sql } from "drizzle-orm";
import { getDb } from "../../lib/db";
import type { AuditReport } from "../../lib/contracts";

/** Empties every table, and refuses to do so on anything that isn't a test database. */
export async function resetDb(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (url && !new URL(url).pathname.endsWith("_test")) {
    throw new Error("Contract tests wipe the database, so its name must end in _test.");
  }
  const db = await getDb();
  await db.execute(sql`
    do $$ begin
      execute (select 'truncate ' || string_agg(format('%I', tablename), ', ') || ' cascade'
               from pg_tables where schemaname = 'public');
    end $$`);
}

export function auditReport(scanId: string, userId: string, completedAt = Date.now()): AuditReport {
  return {
    scanId,
    userId,
    url: "https://example.com",
    normalizedUrl: "https://example.com/",
    overallScore: 80,
    completedAt,
    status: "COMPLETED",
    checks: [],
    categoryScores: { meta: 80, content: 80, technical: 80, performance: 80, accessibility: 80, social: 80 },
    summary: { critical: 0, warnings: 0, passed: 0 },
    crawlMeta: { responseMs: 10, statusCode: 200, contentType: "text/html" },
  };
}
