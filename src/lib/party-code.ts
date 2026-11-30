import { randomInt } from "node:crypto";

/** Short, say-aloud Christmas / whiskey words for party login codes. */
const WORDS = [
  "holly",
  "pine",
  "fir",
  "peat",
  "cask",
  "dram",
  "malt",
  "ember",
  "frost",
  "yule",
  "oak",
  "smoke",
  "copper",
  "spice",
  "clove",
  "nutmeg",
  "berry",
  "velvet",
  "amber",
  "night",
  "star",
  "bell",
  "snow",
  "glow",
  "barrel",
  "flame",
  "cork",
  "golden",
  "merry",
  "noel",
  "cinnamon",
  "toffee",
  "heather",
  "glen",
  "brook",
  "ridge",
  "candle",
  "wreath",
  "tinsel",
  "plum",
] as const;

function pick(): string {
  return WORDS[randomInt(WORDS.length)]!;
}

/** e.g. ember-oak — easy to read out at a Christmas tasting. */
export function generatePartyCode(): string {
  const a = pick();
  let b = pick();
  // Prefer two different words.
  for (let i = 0; i < 5 && a === b; i++) b = pick();
  return `${a}-${b}`;
}

export function slugUsername(displayName: string, attempt = 0): string {
  const base = displayName
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 16);
  const stem = base.length >= 2 ? base : `guest${randomInt(10, 99)}`;
  if (attempt === 0) return stem;
  return `${stem}${attempt}`;
}