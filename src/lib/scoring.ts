export type FieldPoints = {
  distillery: number;
  age: number;
  strength: number;
  total: number;
};

function normalizeDistillery(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[’']/g, "")
    .replace(/\b(distillery|distilleries|whisky|whiskey)\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function parseAgeYears(value: string): number | null {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return null;
  if (/\bn\.?\s*a\.?\s*s\.?\b|\bnas\b|no age|unaged/.test(trimmed)) {
    return null;
  }
  const match = trimmed.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  return Number(match[1]);
}

function isNas(value: string): boolean {
  return /\bn\.?\s*a\.?\s*s\.?\b|\bnas\b|no age statement|no age|unaged/.test(
    value.trim().toLowerCase(),
  );
}

function parseAbv(value: string): number | null {
  const match = value.trim().toLowerCase().match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  return Math.round(Number(match[1]) * 10) / 10;
}

export function scoreDistillery(guess: string, truth: string): number {
  if (!guess.trim() || !truth.trim()) return 0;
  return normalizeDistillery(guess) === normalizeDistillery(truth) ? 5 : 0;
}

export function scoreAge(guess: string, truth: string): number {
  if (!guess.trim() || !truth.trim()) return 0;
  if (isNas(truth)) {
    return isNas(guess) ||
      normalizeDistillery(guess) === normalizeDistillery(truth)
      ? 3
      : 0;
  }
  const g = parseAgeYears(guess);
  const t = parseAgeYears(truth);
  if (g === null || t === null) {
    return guess.trim().toLowerCase() === truth.trim().toLowerCase() ? 3 : 0;
  }
  const delta = Math.abs(g - t);
  if (delta === 0) return 3;
  if (delta === 1) return 2;
  if (delta === 2) return 1;
  return 0;
}

export function scoreStrength(guess: string, truth: string): number {
  if (!guess.trim() || !truth.trim()) return 0;
  const g = parseAbv(guess);
  const t = parseAbv(truth);
  if (g === null || t === null) {
    return guess.trim().toLowerCase() === truth.trim().toLowerCase() ? 2 : 0;
  }
  const delta = Math.abs(g - t);
  if (delta < 0.05) return 2;
  if (delta <= 1.0) return 1;
  return 0;
}

export function scoreReview(
  guess: { distillery: string; age: string; strength: string },
  truth: { distillery: string; age: string; strength: string },
): FieldPoints {
  const distillery = scoreDistillery(guess.distillery, truth.distillery);
  const age = scoreAge(guess.age, truth.age);
  const strength = scoreStrength(guess.strength, truth.strength);
  return {
    distillery,
    age,
    strength,
    total: distillery + age + strength,
  };
}

export const ROUND_MAX_POINTS = 10;