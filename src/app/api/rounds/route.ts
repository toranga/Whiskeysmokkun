import { requireSuperuser, requireUser } from "@/lib/auth";
import {
  getActiveRound,
  getNight,
  getOwnReview,
  listRounds,
  toPublicRound,
} from "@/lib/rounds";
import { sql } from "@/lib/db";
import { generateRevealToken } from "@/lib/tokens";
import type { TastingRound } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const night = await getNight();
  const rounds = await listRounds();
  const active = await getActiveRound();
  const isHost = user.role === "superuser";

  const publicRounds = rounds.map((r) =>
    toPublicRound(r, { revealTruth: isHost || Boolean(r.bottle_revealed_at) }),
  );

  let ownReview = null;
  if (active) {
    ownReview = await getOwnReview(active.id, user.id);
  }

  return Response.json(
    {
      night: {
        title: night.title,
        scores_revealed: Boolean(night.scores_revealed_at),
      },
      rounds: publicRounds,
      active_round_id: active?.id ?? null,
      own_review: ownReview,
      admin_rounds: isHost ? rounds : undefined,
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  const user = await requireSuperuser();
  if (user instanceof Response) return user;

  const body = (await request.json().catch(() => null)) as {
    title?: string;
    true_distillery?: string;
    true_age?: string;
    true_strength?: string;
    activate?: boolean;
  } | null;

  if (
    !body?.title?.trim() ||
    !body?.true_distillery?.trim() ||
    !body?.true_age?.trim() ||
    !body?.true_strength?.trim()
  ) {
    return Response.json(
      { error: "title and true bottle fields required" },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  const orderRows = await sql<{ max: string | null }>(
    "select max(sort_order)::text as max from tasting_rounds",
  );
  const nextOrder = Number(orderRows[0]?.max ?? 0) + 1;

  if (body.activate) {
    await sql("update tasting_rounds set is_active = false");
  }

  const rows = await sql<TastingRound>(
    `insert into tasting_rounds
      (title, true_distillery, true_age, true_strength, is_active, sort_order, reveal_token)
     values ($1, $2, $3, $4, $5, $6, $7)
     returning id, title, true_distillery, true_age, true_strength,
               is_active, bottle_revealed_at, reveal_token, sort_order, created_at`,
    [
      body.title.trim(),
      body.true_distillery.trim(),
      body.true_age.trim(),
      body.true_strength.trim(),
      Boolean(body.activate),
      nextOrder,
      generateRevealToken(),
    ],
  );

  return Response.json(
    { round: rows[0] },
    { status: 201, headers: { "cache-control": "private, no-store" } },
  );
}