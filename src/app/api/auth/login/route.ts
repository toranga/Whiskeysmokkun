import { loginWithPin, needsSetup } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (await needsSetup()) {
    return Response.json(
      { error: "setup required", needs_setup: true },
      { status: 409, headers: { "cache-control": "private, no-store" } },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    username?: string;
    pin?: string;
  } | null;
  if (!body?.username || !body?.pin) {
    return Response.json(
      { error: "username and pin required" },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const clientKey = forwarded || "local";
  const user = await loginWithPin(body.username, body.pin, clientKey);
  if (!user) {
    return Response.json(
      { error: "invalid credentials" },
      { status: 401, headers: { "cache-control": "private, no-store" } },
    );
  }
  return Response.json(
    { user },
    { headers: { "cache-control": "private, no-store" } },
  );
}