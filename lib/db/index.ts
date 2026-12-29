import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "@/lib/db/schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

declare global {
  var __db: Promise<Db> | undefined;
}

async function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const [{ drizzle }, { Pool }] = await Promise.all([import("drizzle-orm/node-postgres"), import("pg")]);
    const pool = new Pool({ connectionString: url });
    // Without a listener, a dropped idle connection would crash the process
    pool.on("error", (error) => console.error("Postgres connection lost:", error.message));
    return drizzle({ client: pool, schema });
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("DATABASE_URL is required in production.");
  }

  // Development and tests without a DATABASE_URL: real Postgres, in memory, gone on restart
  const [{ PGlite }, { drizzle }, { migrate }] = await Promise.all([
    import("@electric-sql/pglite"),
    import("drizzle-orm/pglite"),
    import("drizzle-orm/pglite/migrator"),
  ]);
  const db = drizzle({ client: new PGlite(), schema });
  await migrate(db, { migrationsFolder: "drizzle" });
  return db;
}

export function getDb(): Promise<Db> {
  global.__db ??= connect().catch((error) => {
    global.__db = undefined; // let the next request try again
    throw error;
  });
  return global.__db;
}
