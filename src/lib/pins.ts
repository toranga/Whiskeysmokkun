import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEYLEN = 32;

/** Store as scrypt$iterations$salt$hash (base64url). */
export function hashPin(pin: string): string {
  const salt = randomBytes(16).toString("base64url");
  const hash = scryptSync(pin, salt, KEYLEN).toString("base64url");
  return `scrypt$16384$${salt}$${hash}`;
}

export function verifyPin(pin: string, stored: string): boolean {
  if (!stored.startsWith("scrypt$")) {
    // Legacy plaintext rows (pre-hardening) — reject rather than compare.
    return false;
  }
  const parts = stored.split("$");
  if (parts.length !== 4) return false;
  const [, , salt, expected] = parts;
  if (!salt || !expected) return false;
  try {
    const actual = scryptSync(pin, salt, KEYLEN);
    const a = Buffer.from(expected, "base64url");
    if (a.length !== actual.length) return false;
    return timingSafeEqual(a, actual);
  } catch {
    return false;
  }
}