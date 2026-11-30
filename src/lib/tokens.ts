import { randomBytes } from "node:crypto";

/** Unguessable-enough token for party reveal links (not bank-grade). */
export function generateRevealToken(): string {
  return randomBytes(12).toString("base64url");
}