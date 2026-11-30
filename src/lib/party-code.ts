import { randomInt } from "node:crypto";

/** Stutt, auðlesin jólaleg / viskíleg orð — stærra mengi fyrir meiri óreiðu. */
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
  "gledi",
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
  "birki",
  "mosi",
  "fjara",
  "vindur",
  "eldfjall",
  "hraun",
  "skjól",
  "tjorn",
  "foss",
  "brekka",
  "nes",
  "hofn",
  "baka",
  "reipi",
  "lantern",
  "ember",
  "clove",
  "nutmeg",
  "barrel",
  "velvet",
  "copper",
  "heather",
  "ridge",
  "candle",
  "wreath",
] as const;

function pick(): string {
  return WORDS[randomInt(WORDS.length)]!;
}

/**
 * Þrjú orð + tvítala, t.d. glod-eik-frost-47.
 * Enn auðvelt að lesa upphátt, en með mun meiri óreiðu en tvö orð.
 */
export function generatePartyCode(): string {
  const parts = new Set<string>();
  while (parts.size < 3) parts.add(pick());
  const digits = String(randomInt(10, 100));
  return `${[...parts].join("-")}-${digits}`;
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