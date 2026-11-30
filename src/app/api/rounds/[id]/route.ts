import { requireSuperuser, requireUser } from "@/lib/auth";
import {
  getOwnReview,
  getPeerReviews,
  getRound,
  toPublicRound,
} from "@/lib/rounds";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id: raw } = await ctx.params;
  const id = Number(raw);
  if (!Number.isInteger(id)) {
    return Response.json(
      { error: "invalid id" },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  const round = await getRound(id);
  if (!round) {
    return Response.json(
      { error: "not found" },
      { status: 404, headers: { "cache-control": "private, no-store" } },
    );
  }

  const isHost = user.role === "superuser";
  const own = await getOwnReview(id, user.id);
  const peers = await getPeerReviews(id, user);

  return Response.json(
    {
      round: toPublicRound(round, {
        revealTruth: isHost || Boolean(round.bottle_revealed_at),
      }),
      admin_round: isHost ? round : undefined,
      own_review: own,
      peers: peers.allowed ? peers.peers : null,
      peers_locked: !peers.allowed,
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}

export async function PATCH(request: Request, ctx: Ctx) {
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

  const body = (await request.json().catch(() => null)) as {
    title?: string;
    true_distillery?: string;
    true_age?: string;
    true_strength?: string;
    is_active?: boolean;
  } | null;

  const existing = await getRound(id);
  if (!existing) {
    return Response.json(
      { error: "not found" },
      { status: 404, headers: { "cache-control": "private, no-store" } },
    );
  }

  if (body?.is_active === true) {
    await sql("update tasting_rounds set is_active = false");
  }

  const rows = await sql(
    `update tasting_rounds set
       title = coalesce($2, title),
       true_distillery = coalesce($3, true_distillery),
       true_age = coalesce($4, true_age),
       true_strength = coalesce($5, true_strength),
       is_active = coalesce($6, is_active)
     where id = $1
     returning id, title, true_distillery, true_age, true_strength,
               is_active, bottle_revealed_at, reveal_token, sort_order, created_at`,
    [
      id,
      body?.title?.trim() ?? null,
      body?.true_distillery?.trim() ?? null,
      body?.true_age?.trim() ?? null,
      body?.true_strength?.trim() ?? null,
      typeof body?.is_active === "boolean" ? body.is_active : null,
    ],
  );

  return Response.json(
    { round: rows[0] },
    { headers: { "cache-control": "private, no-store" } },
  );
}