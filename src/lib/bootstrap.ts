import { timingSafeEqual } from "node:crypto";

/** True when a bootstrap secret is configured for first-host setup. */
export function bootstrapConfigured(): boolean {
  const value = process.env.BOOTSTRAP_SECRET?.trim() ?? "";
  return value.length >= 16;
}

export function verifyBootstrapSecret(provided: string): boolean {
  const expected = process.env.BOOTSTRAP_SECRET?.trim() ?? "";
  if (expected.length < 16) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  try {
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}