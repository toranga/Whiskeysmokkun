import { requireSuperuser } from "@/lib/auth";
import { buildLeaderboard, getNight } from "@/lib/rounds";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST() {
  const user = await requireSuperuser();
  if (user instanceof Response) return user;

  await sql(
    `insert into night_settings (id, title, scores_revealed_at)
     values (1, 'Whiskeysmokkun Christmas Night', now())
     on conflict (id) do update set
       scores_revealed_at = coalesce(night_settings.scores_revealed_at, now())`,
  );

  const night = await getNight();
  const board = await buildLeaderboard();

  return Response.json(
    {
      night: {
        title: night.title,
        scores_revealed: Boolean(night.scores_revealed_at),
      },
      leaderboard: board.entries,
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}