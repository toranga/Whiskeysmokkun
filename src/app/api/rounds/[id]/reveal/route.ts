import { requireSuperuser } from "@/lib/auth";
import { getRound } from "@/lib/rounds";
import { sql } from "@/lib/db";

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

  const existing = await getRound(id);
  if (!existing) {
    return Response.json(
      { error: "not found" },
      { status: 404, headers: { "cache-control": "private, no-store" } },
    );
  }

  const rows = await sql(
    `update tasting_rounds
     set bottle_revealed_at = coalesce(bottle_revealed_at, now())
     where id = $1
     returning id, title, true_distillery, true_age, true_strength,
               is_active, bottle_revealed_at, reveal_token, sort_order, created_at`,
    [id],
  );

  return Response.json(
    { round: rows[0] },
    { headers: { "cache-control": "private, no-store" } },
  );
}