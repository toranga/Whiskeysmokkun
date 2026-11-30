import { requireSuperuser } from "@/lib/auth";
import { regenerateGuestCode } from "@/lib/guests";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_request: Request, ctx: Ctx) {
  const user = await requireSuperuser();
  if (user instanceof Response) return user;

  const { id: raw } = await ctx.params;
  const id = Number(raw);
  if (!Number.isInteger(id)) {
    return Response.json(
      { error: "invalid id" },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  const guest = await regenerateGuestCode(id);
  if (!guest) {
    return Response.json(
      { error: "not found" },
      { status: 404, headers: { "cache-control": "private, no-store" } },
    );
  }

  return Response.json(
    { guest },
    { headers: { "cache-control": "private, no-store" } },
  );
}