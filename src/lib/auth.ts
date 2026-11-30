import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { sql } from "./db";
import type { Role, SessionUser } from "./types";

const COOKIE = "ws_session";

function secret(): string {
  return (
    process.env.SESSION_SECRET?.trim() ||
    "whiskeysmokkun-local-dev-only-not-for-prod"
  );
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
  const expected = sign(payload);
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

export async function loginWithPin(
  username: string,
  pin: string,
): Promise<SessionUser | null> {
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
  if (!row || row.pin !== pin.trim()) return null;
  await createSession(row.id);
  return {
    id: row.id,
    username: row.username,
    display_name: row.display_name,
    role: row.role,
  };
}