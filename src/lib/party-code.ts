import { randomInt } from "node:crypto";

/** Stutt, auðlesin jólaleg / viskíleg orð fyrir aðgangskóða. */
const WORDS = [
  "eik",
  "torf",
  "malt",
  "glod",
  "frost",
  "jol",
  "reyk",
  "kopar",
  "krydd",
  "nelik",
  "ber",
  "silki",
  "raf",
  "nott",
  "stjarna",
  "bjalla",
  "snjor",
  "logi",
  "tunna",
  "kork",
  "gull",
  "gleði",
  "kanill",
  "tof",
  "lyng",
  "dalur",
  "haed",
  "kerti",
  "krans",
  "plumma",
  "dram",
  "cask",
  "peat",
  "holly",
  "amber",
] as const;

function pick(): string {
  return WORDS[randomInt(WORDS.length)]!;
}

/** t.d. glod-eik — auðvelt að lesa upphátt. */
export function generatePartyCode(): string {
  const a = pick();
  let b = pick();
  for (let i = 0; i < 5 && a === b; i++) b = pick();
  return `${a}-${b}`;
}

export function slugUsername(displayName: string, attempt = 0): string {
  const base = displayName
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ð/g, "d")
    .replace(/þ/g, "th")
    .replace(/æ/g, "ae")
    .replace(/ö/g, "o")
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 16);
  const stem = base.length >= 2 ? base : `gestur${randomInt(10, 99)}`;
  if (attempt === 0) return stem;
  return `${stem}${attempt}`;
}