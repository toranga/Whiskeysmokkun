import { requireUser } from "@/lib/auth";
import { buildLeaderboard, getNight } from "@/lib/rounds";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const night = await getNight();
  const isHost = user.role === "superuser";
  const board = await buildLeaderboard({
    includeUnrevealedPreview: isHost,
  });

  if (!board.scores_revealed && !isHost) {
    return Response.json(
      {
        scores_revealed: false,
        entries: null,
        message: "Leaderboard locked until the host reveals night scores.",
        night: {
          title: night.title,
          scores_revealed: false,
        },
      },
      { headers: { "cache-control": "private, no-store" } },
    );
  }

  return Response.json(
    {
      scores_revealed: board.scores_revealed,
      preview: isHost && !board.scores_revealed,
      entries: board.entries,
      night: {
        title: night.title,
        scores_revealed: board.scores_revealed,
      },
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}