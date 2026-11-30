import { sql } from "./db";
import { ROUND_MAX_POINTS, scoreReview } from "./scoring";
import type {
  LeaderboardEntry,
  PeerReview,
  PublicRound,
  RoundScore,
  SessionUser,
  TastingRound,
} from "./types";

export async function getNight() {
  const rows = await sql<{
    id: number;
    title: string;
    scores_revealed_at: string | null;
  }>("select id, title, scores_revealed_at from night_settings where id = 1");
  return (
    rows[0] ?? {
      id: 1,
      title: "Whiskeysmokkun Christmas Night",
      scores_revealed_at: null,
    }
  );
}

export function toPublicRound(
  round: TastingRound,
  opts: { revealTruth: boolean },
): PublicRound {
  const base: PublicRound = {
    id: round.id,
    title: round.title,
    is_active: round.is_active,
    bottle_revealed: Boolean(round.bottle_revealed_at),
    sort_order: round.sort_order,
  };
  if (opts.revealTruth && round.bottle_revealed_at) {
    base.true_distillery = round.true_distillery;
    base.true_age = round.true_age;
    base.true_strength = round.true_strength;
  }
  return base;
}

const ROUND_COLS = `id, title, true_distillery, true_age, true_strength,
            is_active, bottle_revealed_at, reveal_token, sort_order, created_at`;

export async function listRounds(): Promise<TastingRound[]> {
  return sql<TastingRound>(
    `select ${ROUND_COLS}
     from tasting_rounds
     order by sort_order asc, id asc`,
  );
}

export async function getRound(id: number): Promise<TastingRound | null> {
  const rows = await sql<TastingRound>(
    `select ${ROUND_COLS} from tasting_rounds where id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function getRoundByRevealToken(
  token: string,
): Promise<TastingRound | null> {
  const rows = await sql<TastingRound>(
    `select ${ROUND_COLS} from tasting_rounds where reveal_token = $1`,
    [token],
  );
  return rows[0] ?? null;
}

export async function getActiveRound(): Promise<TastingRound | null> {
  const rows = await sql<TastingRound>(
    `select ${ROUND_COLS}
     from tasting_rounds where is_active = true
     order by id desc limit 1`,
  );
  return rows[0] ?? null;
}

export async function getOwnReview(roundId: number, userId: number) {
  const rows = await sql<{
    id: number;
    round_id: number;
    user_id: number;
    distillery: string;
    age: string;
    strength: string;
    tasting_notes: string;
    created_at: string;
    updated_at: string;
  }>(
    `select id, round_id, user_id, distillery, age, strength, tasting_notes,
            created_at, updated_at
     from reviews where round_id = $1 and user_id = $2`,
    [roundId, userId],
  );
  return rows[0] ?? null;
}

export async function getPeerReviews(
  roundId: number,
  user: SessionUser,
): Promise<{ allowed: boolean; peers: PeerReview[] }> {
  const own = await getOwnReview(roundId, user.id);
  if (!own && user.role !== "superuser") {
    return { allowed: false, peers: [] };
  }

  const rows = await sql<{
    display_name: string;
    user_id: number;
    distillery: string;
    age: string;
    strength: string;
    tasting_notes: string;
  }>(
    `select u.display_name, r.user_id, r.distillery, r.age, r.strength, r.tasting_notes
     from reviews r
     join users u on u.id = r.user_id
     where r.round_id = $1
     order by u.display_name asc`,
    [roundId],
  );

  return {
    allowed: true,
    peers: rows.map((r) => ({
      display_name: r.display_name,
      distillery: r.distillery,
      age: r.age,
      strength: r.strength,
      tasting_notes: r.tasting_notes,
      is_self: r.user_id === user.id,
    })),
  };
}

export async function buildLeaderboard(opts?: {
  includeUnrevealedPreview?: boolean;
}): Promise<{
  scores_revealed: boolean;
  entries: LeaderboardEntry[];
}> {
  const night = await getNight();
  const revealed = Boolean(night.scores_revealed_at);
  if (!revealed && !opts?.includeUnrevealedPreview) {
    return { scores_revealed: false, entries: [] };
  }

  const rounds = await listRounds();
  const users = await sql<{ id: number; display_name: string }>(
    `select id, display_name from users where role = 'taster' order by display_name`,
  );
  const reviews = await sql<{
    round_id: number;
    user_id: number;
    distillery: string;
    age: string;
    strength: string;
  }>(`select round_id, user_id, distillery, age, strength from reviews`);

  const byUserRound = new Map<string, (typeof reviews)[number]>();
  for (const r of reviews) {
    byUserRound.set(`${r.user_id}:${r.round_id}`, r);
  }

  const entries: LeaderboardEntry[] = users.map((u) => {
    const roundScores: RoundScore[] = [];
    let total = 0;
    let distilleryHits = 0;
    for (const round of rounds) {
      if (!round.bottle_revealed_at) continue;
      const review = byUserRound.get(`${u.id}:${round.id}`);
      const points = review
        ? scoreReview(
            {
              distillery: review.distillery,
              age: review.age,
              strength: review.strength,
            },
            {
              distillery: round.true_distillery,
              age: round.true_age,
              strength: round.true_strength,
            },
          )
        : { distillery: 0, age: 0, strength: 0, total: 0 };
      if (points.distillery === 5) distilleryHits += 1;
      total += points.total;
      roundScores.push({
        round_id: round.id,
        title: round.title,
        distillery_points: points.distillery,
        age_points: points.age,
        strength_points: points.strength,
        total: points.total,
        max: ROUND_MAX_POINTS,
      });
    }
    return {
      user_id: u.id,
      display_name: u.display_name,
      total,
      distillery_hits: distilleryHits,
      rounds: roundScores,
    };
  });

  entries.sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    if (b.distillery_hits !== a.distillery_hits)
      return b.distillery_hits - a.distillery_hits;
    return a.display_name.localeCompare(b.display_name);
  });

  return { scores_revealed: revealed, entries };
}