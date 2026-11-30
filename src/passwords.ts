const WORDS = [
  "eik",
  "glod",
  "reyk",
  "mosi",
  "frost",
  "birk",
  "torf",
  "kola",
  "ambra",
  "tinna",
  "logi",
  "hrafn",
  "fura",
  "skagi",
  "dalur",
  "fjara",
  "stein",
  "vindur",
  "aska",
  "dimma",
];

function pick(n: number): string {
  return WORDS[n % WORDS.length]!;
}

/** Easy say-aloud party codes, e.g. glod-eik */
export function generatePassword(seed = Date.now()): string {
  const a = pick(Math.floor(seed / 7) + Math.floor(Math.random() * 1000));
  let b = pick(Math.floor(seed / 3) + Math.floor(Math.random() * 1000));
  if (b === a) b = pick(WORDS.indexOf(a) + 3);
  return `${a}-${b}`;
}

export function newId(): string {
  return crypto.randomUUID();
}
