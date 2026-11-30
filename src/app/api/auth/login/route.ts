import { loginWithPin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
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
  const user = await loginWithPin(body.username, body.pin);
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