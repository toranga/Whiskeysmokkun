import { createSession, needsSetup } from "@/lib/auth";
import { bootstrapConfigured, verifyBootstrapSecret } from "@/lib/bootstrap";
import { sql } from "@/lib/db";
import { hashPin } from "@/lib/pins";
import { allowAttemptPersistent } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET() {
  const needs = await needsSetup();
  return Response.json(
    {
      needs_setup: needs,
      bootstrap_configured: bootstrapConfigured(),
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  if (!(await needsSetup())) {
    return Response.json(
      { error: "setup already complete" },
      { status: 409, headers: { "cache-control": "private, no-store" } },
    );
  }

  if (!bootstrapConfigured()) {
    return Response.json(
      { error: "bootstrap not configured" },
      { status: 503, headers: { "cache-control": "private, no-store" } },
    );
  }

  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const clientKey = forwarded || "local";
  if (!(await allowAttemptPersistent(`setup:${clientKey}`, 3, 60 * 60 * 1000))) {
    return Response.json(
      { error: "too many attempts" },
      { status: 429, headers: { "cache-control": "private, no-store" } },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    username?: string;
    display_name?: string;
    pin?: string;
    bootstrap_secret?: string;
  } | null;

  if (!verifyBootstrapSecret(body?.bootstrap_secret?.trim() ?? "")) {
    return Response.json(
      { error: "invalid bootstrap secret" },
      { status: 403, headers: { "cache-control": "private, no-store" } },
    );
  }

  const username = body?.username?.trim() ?? "";
  const displayName = body?.display_name?.trim() || username;
  const pin = body?.pin?.trim() ?? "";

  if (!/^[a-zA-Z0-9_]{3,32}$/.test(username)) {
    return Response.json(
      { error: "username must be 3–32 letters, numbers, or _" },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }
  if (pin.length < 8) {
    return Response.json(
      { error: "host code must be at least 8 characters" },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  const rows = await sql<{
    id: number;
    username: string;
    display_name: string;
    role: "superuser";
  }>(
    `insert into users (username, display_name, pin, role)
     values ($1, $2, $3, 'superuser')
     returning id, username, display_name, role`,
    [username.toLowerCase(), displayName, hashPin(pin)],
  );
  const user = rows[0]!;
  await createSession(user.id);

  return Response.json(
    { user },
    { status: 201, headers: { "cache-control": "private, no-store" } },
  );
}