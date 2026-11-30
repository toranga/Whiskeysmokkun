import { getSessionUser } from "@/lib/auth";
import { getNight } from "@/lib/rounds";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  const night = await getNight();
  return Response.json(
    {
      user,
      night: {
        title: night.title,
        scores_revealed: Boolean(night.scores_revealed_at),
      },
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}