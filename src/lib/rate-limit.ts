import { sql } from "./db";

type Bucket = { count: number; resetAt: number };

const g = globalThis as typeof globalThis & {
  __whiskey_rate?: Map<string, Bucket>;
};

function memoryStore(): Map<string, Bucket> {
  g.__whiskey_rate ??= new Map();
  return g.__whiskey_rate;
}

/** In-process fallback (local / before DB ready). */
export function allowAttempt(
  key: string,
  limit: number,
  windowMs: number,
): boolean {
  const now = Date.now();
  const buckets = memoryStore();
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  return true;
}

/**
 * DB-backed throttle so limits hold across instances.
 * Returns true if the attempt is allowed (and increments the counter).
 */
export async function allowAttemptPersistent(
  key: string,
  limit: number,
  windowMs: number,
): Promise<boolean> {
  const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));
  try {
    const rows = await sql<{ fail_count: number; window_start: string }>(
      `select fail_count, window_start from auth_throttle where bucket_key = $1`,
      [key],
    );
    const row = rows[0];
    const now = Date.now();
    if (!row) {
      await sql(
        `insert into auth_throttle (bucket_key, fail_count, window_start)
         values ($1, 1, now())
         on conflict (bucket_key) do update set
           fail_count = 1,
           window_start = now()`,
        [key],
      );
      return true;
    }
    const started = new Date(row.window_start).getTime();
    if (now - started > windowMs) {
      await sql(
        `update auth_throttle set fail_count = 1, window_start = now()
         where bucket_key = $1`,
        [key],
      );
      return true;
    }
    if (row.fail_count >= limit) return false;
    await sql(
      `update auth_throttle set fail_count = fail_count + 1
       where bucket_key = $1`,
      [key],
    );
    return true;
  } catch {
    // Table may be missing on first local boot before migrate; fall back.
    return allowAttempt(key, limit, windowMs || windowSeconds * 1000);
  }
}