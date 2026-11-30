import { requireSuperuser } from "@/lib/auth";
import { getRoundByRevealToken } from "@/lib/rounds";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ token: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  const user = await requireSuperuser();
  if (user instanceof Response) return user;

  const { token } = await ctx.params;
  const round = await getRoundByRevealToken(token);
  if (!round) {
    return Response.json(
      { error: "not found" },
      { status: 404, headers: { "cache-control": "private, no-store" } },
    );
  }

  return Response.json(
    {
      round: {
        id: round.id,
        title: round.title,
        bottle_revealed: Boolean(round.bottle_revealed_at),
        true_distillery: round.true_distillery,
        true_age: round.true_age,
        true_strength: round.true_strength,
      },
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}

export async function POST(_request: Request, ctx: Ctx) {
  const user = await requireSuperuser();
  if (user instanceof Response) return user;

  const { token } = await ctx.params;
  const round = await getRoundByRevealToken(token);
  if (!round) {
    return Response.json(
      { error: "not found" },
      { status: 404, headers: { "cache-control": "private, no-store" } },
    );
  }

  const rows = await sql(
    `update tasting_rounds
     set bottle_revealed_at = coalesce(bottle_revealed_at, now())
     where reveal_token = $1
     returning id, title, true_distillery, true_age, true_strength,
               is_active, bottle_revealed_at, reveal_token, sort_order, created_at`,
    [token],
  );

  return Response.json(
    {
      round: rows[0],
      revealed: true,
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}