import { requireSuperuser } from "@/lib/auth";
import { createGuests, listGuests } from "@/lib/guests";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await requireSuperuser();
  if (user instanceof Response) return user;

  const guests = await listGuests();
  return Response.json(
    { guests },
    { headers: { "cache-control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  const user = await requireSuperuser();
  if (user instanceof Response) return user;

  const body = (await request.json().catch(() => null)) as {
    name?: string;
    names?: string[];
  } | null;

  const names =
    body?.names?.length
      ? body.names
      : body?.name
        ? [body.name]
        : [];

  if (names.length === 0) {
    return Response.json(
      { error: "name or names required" },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  const guests = await createGuests(names);
  return Response.json(
    { guests },
    { status: 201, headers: { "cache-control": "private, no-store" } },
  );
}