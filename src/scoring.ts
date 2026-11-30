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
    .replace(/\b(distillery|distilleries|whisky|whiskey|destillerí)\b/g, "")
    .replace(/[^a-z0-9áéíóúýþæðö]+/gi, " ")
    .trim();
}

function parseAgeYears(value: string): number | null {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return null;
  if (/\bn\.?\s*a\.?\s*s\.?\b|\bnas\b|no age|óaldursmerkt/.test(trimmed)) {
    return null;
  }
  const match = trimmed.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  return Number(match[1]);
}

function isNas(value: string): boolean {
  return /\bn\.?\s*a\.?\s*s\.?\b|\bnas\b|no age|óaldursmerkt/.test(
    value.trim().toLowerCase(),
  );
}

function parseAbv(value: string): number | null {
  const match = value.trim().toLowerCase().match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  return Math.round(Number(match[1]) * 10) / 10;
}

export function scoreReview(
  guess: { distillery: string; age: string; strength: string },
  truth: { distillery: string; age: string; strength: string },
): FieldPoints {
  const distillery =
    guess.distillery.trim() &&
    truth.distillery.trim() &&
    normalizeDistillery(guess.distillery) ===
      normalizeDistillery(truth.distillery)
      ? 5
      : 0;

  let age = 0;
  if (guess.age.trim() && truth.age.trim()) {
    if (isNas(truth.age)) {
      age =
        isNas(guess.age) ||
        normalizeDistillery(guess.age) === normalizeDistillery(truth.age)
          ? 3
          : 0;
    } else {
      const g = parseAgeYears(guess.age);
      const t = parseAgeYears(truth.age);
      if (g === null || t === null) {
        age =
          guess.age.trim().toLowerCase() === truth.age.trim().toLowerCase()
            ? 3
            : 0;
      } else {
        const delta = Math.abs(g - t);
        age = delta === 0 ? 3 : delta === 1 ? 2 : delta === 2 ? 1 : 0;
      }
    }
  }

  let strength = 0;
  if (guess.strength.trim() && truth.strength.trim()) {
    const g = parseAbv(guess.strength);
    const t = parseAbv(truth.strength);
    if (g === null || t === null) {
      strength =
        guess.strength.trim().toLowerCase() ===
        truth.strength.trim().toLowerCase()
          ? 2
          : 0;
    } else {
      const delta = Math.abs(g - t);
      strength = delta < 0.05 ? 2 : delta <= 1 ? 1 : 0;
    }
  }

  return { distillery, age, strength, total: distillery + age + strength };
}

export const ROUND_MAX = 10;