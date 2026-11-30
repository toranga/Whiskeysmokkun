import { requireUser } from "@/lib/auth";
import { getOwnReview, getPeerReviews, getRound } from "@/lib/rounds";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, ctx: Ctx) {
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
  if (!round.is_active && user.role !== "superuser") {
    return Response.json(
      { error: "round not active" },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }
  if (round.bottle_revealed_at && user.role !== "superuser") {
    return Response.json(
      { error: "bottle already revealed; reviews locked" },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    distillery?: string;
    age?: string;
    strength?: string;
    tasting_notes?: string;
  } | null;

  if (
    !body?.distillery?.trim() ||
    !body?.age?.trim() ||
    !body?.strength?.trim()
  ) {
    return Response.json(
      { error: "distillery, age, and strength required" },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  const rows = await sql(
    `insert into reviews (round_id, user_id, distillery, age, strength, tasting_notes)
     values ($1, $2, $3, $4, $5, $6)
     on conflict (round_id, user_id) do update set
       distillery = excluded.distillery,
       age = excluded.age,
       strength = excluded.strength,
       tasting_notes = excluded.tasting_notes,
       updated_at = now()
     returning id, round_id, user_id, distillery, age, strength, tasting_notes,
               created_at, updated_at`,
    [
      id,
      user.id,
      body.distillery.trim(),
      body.age.trim(),
      body.strength.trim(),
      (body.tasting_notes ?? "").trim(),
    ],
  );

  const peers = await getPeerReviews(id, user);

  return Response.json(
    {
      review: rows[0],
      peers: peers.peers,
      peers_locked: false,
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}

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

  const own = await getOwnReview(id, user.id);
  const peers = await getPeerReviews(id, user);

  return Response.json(
    {
      own_review: own,
      peers: peers.allowed ? peers.peers : null,
      peers_locked: !peers.allowed,
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}