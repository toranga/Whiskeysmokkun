import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { sql } from "./db";
import { verifyPin } from "./pins";
import { allowAttemptPersistent } from "./rate-limit";
import type { Role, SessionUser } from "./types";

const COOKIE = "ws_session";

type GlobalSecret = { __whiskey_session_secret?: string };

function secret(): string {
  const fromEnv = process.env.SESSION_SECRET?.trim() ?? "";
  if (fromEnv.length >= 16) return fromEnv;

  // Published / hosted runtimes must inject SESSION_SECRET — never ship a fixed fallback.
  if (process.env.CURSOR_APP_ID || process.env.VERCEL || process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET is required (min 16 characters)");
  }

  // Local-only: ephemeral random secret for this process (not a shipped constant).
  const g = globalThis as typeof globalThis & GlobalSecret;
  g.__whiskey_session_secret ??= randomBytes(32).toString("base64url");
  return g.__whiskey_session_secret;
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

function encodeSession(userId: number): string {
  const payload = `${userId}.${Date.now()}`;
  return `${payload}.${sign(payload)}`;
}

function decodeSession(token: string): number | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [userIdRaw, ts, sig] = parts;
  const payload = `${userIdRaw}.${ts}`;
  let expected: string;
  try {
    expected = sign(payload);
  } catch {
    return null;
  }
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }
  const userId = Number(userIdRaw);
  if (!Number.isInteger(userId) || userId < 1) return null;
  return userId;
}

export async function createSession(userId: number): Promise<void> {
  const jar = await cookies();
  jar.set(COOKIE, encodeSession(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const userId = decodeSession(token);
  if (!userId) return null;
  const rows = await sql<{
    id: number;
    username: string;
    display_name: string;
    role: Role;
  }>("select id, username, display_name, role from users where id = $1", [
    userId,
  ]);
  return rows[0] ?? null;
}

export async function requireUser(): Promise<SessionUser | Response> {
  const user = await getSessionUser();
  if (!user) {
    return Response.json(
      { error: "unauthorized" },
      { status: 401, headers: { "cache-control": "private, no-store" } },
    );
  }
  return user;
}

export async function requireSuperuser(): Promise<SessionUser | Response> {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (user.role !== "superuser") {
    return Response.json(
      { error: "forbidden" },
      { status: 403, headers: { "cache-control": "private, no-store" } },
    );
  }
  return user;
}

export async function needsSetup(): Promise<boolean> {
  const rows = await sql<{ count: string }>(
    "select count(*)::text as count from users",
  );
  return Number(rows[0]?.count ?? 0) === 0;
}

export async function loginWithPin(
  username: string,
  pin: string,
  clientKey = "anon",
): Promise<SessionUser | null> {
  const userKey = `login:${clientKey}:${username.trim().toLowerCase()}`;
  const ipKey = `login-ip:${clientKey}`;
  const windowMs = 15 * 60 * 1000;
  if (!(await allowAttemptPersistent(userKey, 5, windowMs))) return null;
  if (!(await allowAttemptPersistent(ipKey, 30, windowMs))) return null;

  const rows = await sql<{
    id: number;
    username: string;
    display_name: string;
    role: Role;
    pin: string;
  }>(
    "select id, username, display_name, role, pin from users where lower(username) = lower($1)",
    [username.trim()],
  );
  const row = rows[0];
  if (!row || !verifyPin(pin.trim(), row.pin)) return null;
  await createSession(row.id);
  return {
    id: row.id,
    username: row.username,
    display_name: row.display_name,
    role: row.role,
  };
}