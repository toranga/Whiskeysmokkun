import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

type GlobalDb = {
  __whiskey_pg_pool?: pg.Pool;
  __whiskey_pglite?: Promise<PGlite>;
  __whiskey_db_ready?: Promise<void>;
};

const g = globalThis as typeof globalThis & GlobalDb;
const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";

async function queryRaw<T>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    g.__whiskey_pg_pool ??= new pg.Pool({
      connectionString: databaseUrl,
      max: 5,
    });
    return (await g.__whiskey_pg_pool.query(text, params)).rows as T[];
  }
  g.__whiskey_pglite ??= startLocal().catch((error: unknown) => {
    g.__whiskey_pglite = undefined;
    throw error;
  });
  return (await (await g.__whiskey_pglite).query<T>(text, params)).rows;
}

async function startLocal(): Promise<PGlite> {
  const db = new PGlite();
  const files = (await readdir("migrations").catch(() => []))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    await db.exec(await readFile(`migrations/${file}`, "utf8"));
  }
  return db;
}

async function seedIfNeeded(): Promise<void> {
  const existing = await queryRaw<{ count: string }>(
    "select count(*)::text as count from users",
  );
  if (Number(existing[0]?.count ?? 0) > 0) return;

  await queryRaw(
    `insert into users (username, display_name, pin, role)
     values ($1, $2, $3, $4)`,
    ["host", "The Host", "2024", "superuser"],
  );

  await queryRaw(
    `insert into night_settings (id, title, scores_revealed_at)
     values (1, $1, null)
     on conflict (id) do nothing`,
    ["Whiskeysmokkun Christmas Night"],
  );
}

async function ensureReady(): Promise<void> {
  g.__whiskey_db_ready ??= seedIfNeeded().catch((error: unknown) => {
    g.__whiskey_db_ready = undefined;
    throw error;
  });
  await g.__whiskey_db_ready;
}

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  await ensureReady();
  return queryRaw<T>(text, params);
}