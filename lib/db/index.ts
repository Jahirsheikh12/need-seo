import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { cloudflare } from "@/lib/cloudflare";
import * as schema from "@/lib/db/schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

declare global {
  var __db: Promise<Db> | undefined;
}

async function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const [{ drizzle }, { Pool }] = await Promise.all([import("drizzle-orm/node-postgres"), import("pg")]);
    const pool = new Pool({ connectionString: url, max: 5 });
    // Without a listener, a dropped idle connection would crash the process
    pool.on("error", (error) => console.error("Postgres connection lost:", error.message));
    return drizzle({ client: pool, schema });
  }

  // Development and tests without a DATABASE_URL: real Postgres, in memory, gone on restart.
  // This check also keeps PGlite out of the production build.
  if (process.env.NODE_ENV !== "production") {
    const [{ PGlite }, { drizzle }, { migrate }] = await Promise.all([
      import("@electric-sql/pglite"),
      import("drizzle-orm/pglite"),
      import("drizzle-orm/pglite/migrator"),
    ]);
    const db = drizzle({ client: new PGlite(), schema });
    await migrate(db, { migrationsFolder: "drizzle" });
    return db;
  }

  throw new Error("DATABASE_URL is required in production.");
}

// A Cloudflare Worker can't use a connection that another request opened
const perRequest = new WeakMap<object, Promise<Db>>();

export function getDb(): Promise<Db> {
  const request = process.env.NODE_ENV === "production" ? cloudflare()?.ctx : undefined;
  if (request) {
    const db = perRequest.get(request) ?? connect();
    perRequest.set(request, db);
    return db;
  }

  global.__db ??= connect().catch((error) => {
    global.__db = undefined; // let the next request try again
    throw error;
  });
  return global.__db;
}
