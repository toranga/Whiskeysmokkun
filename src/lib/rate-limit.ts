type Bucket = { count: number; resetAt: number };

const g = globalThis as typeof globalThis & {
  __whiskey_rate?: Map<string, Bucket>;
};

function store(): Map<string, Bucket> {
  g.__whiskey_rate ??= new Map();
  return g.__whiskey_rate;
}

/** Sliding fixed window. Returns true if the attempt is allowed. */
export function allowAttempt(
  key: string,
  limit: number,
  windowMs: number,
): boolean {
  const now = Date.now();
  const buckets = store();
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  return true;
}