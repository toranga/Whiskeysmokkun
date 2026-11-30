import type { DayPour, Review } from "./types";

function norm(s: string): string {
  return s.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

export function scoreDistillery(guess: string, truth: string): number {
  if (!guess.trim() || !truth.trim()) return 0;
  return norm(guess) === norm(truth) ? 5 : 0;
}

export function scoreAge(guess: string, truth: string): number {
  const g = guess.trim();
  const t = truth.trim();
  if (!g || !t) return 0;
  if (norm(g) === "nas" || norm(t) === "nas") {
    return norm(g) === norm(t) ? 3 : 0;
  }
  const gn = Number(g.replace(",", "."));
  const tn = Number(t.replace(",", "."));
  if (!Number.isFinite(gn) || !Number.isFinite(tn)) {
    return norm(g) === norm(t) ? 3 : 0;
  }
  const d = Math.abs(gn - tn);
  if (d === 0) return 3;
  if (d === 1) return 2;
  if (d === 2) return 1;
  return 0;
}

export function scoreStrength(guess: string, truth: string): number {
  const g = Number(guess.trim().replace(",", ".").replace("%", ""));
  const t = Number(truth.trim().replace(",", ".").replace("%", ""));
  if (!Number.isFinite(g) || !Number.isFinite(t)) return 0;
  const d = Math.abs(g - t);
  if (d < 0.05) return 2;
  if (d <= 1) return 1;
  return 0;
}

export function scoreContributor(guessId: string, truthId: string): number {
  if (!guessId || !truthId) return 0;
  return guessId === truthId ? 3 : 0;
}

export type DayScore = {
  distillery: number;
  age: number;
  strength: number;
  contributor: number;
  notes: number;
  total: number;
};

export function scoreReview(
  review: Review,
  day: DayPour,
  notesCorrect: boolean,
): DayScore {
  const distillery = scoreDistillery(review.distillery, day.trueDistillery);
  const age = scoreAge(review.age, day.trueAge);
  const strength = scoreStrength(review.strength, day.trueStrength);
  const contributor = scoreContributor(review.contributorId, day.contributorId);
  const notes = notesCorrect ? 1 : 0;
  return {
    distillery,
    age,
    strength,
    contributor,
    notes,
    total: distillery + age + strength + contributor + notes,
  };
}
