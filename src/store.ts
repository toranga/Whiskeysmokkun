export type Review = {
  distillery: string;
  age: string;
  strength: string;
  notes: string;
};

export type Round = {
  id: string;
  title: string;
  trueDistillery: string;
  trueAge: string;
  trueStrength: string;
  revealed: boolean;
  /** friend name → review */
  reviews: Record<string, Review>;
};

export type Night = {
  friends: string[];
  rounds: Round[];
  activeRoundId: string | null;
  scoresRevealed: boolean;
  you: string | null;
};

const KEY = "viskimen-night-v1";

export const DEFAULT_FRIENDS = [
  "Andi",
  "Birna",
  "Danni",
  "Elín",
  "Frosti",
  "Guðrún",
  "Helgi",
  "Inga",
  "Jón",
  "Katla",
  "Lára",
  "Magnús",
  "Nína",
  "Óli",
  "Pétur",
  "Sigrún",
];

export function emptyNight(): Night {
  return {
    friends: [...DEFAULT_FRIENDS],
    rounds: [],
    activeRoundId: null,
    scoresRevealed: false,
    you: null,
  };
}

export function loadNight(): Night {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyNight();
    const parsed = JSON.parse(raw) as Night;
    if (!Array.isArray(parsed.friends) || parsed.friends.length === 0) {
      parsed.friends = [...DEFAULT_FRIENDS];
    }
    parsed.rounds ??= [];
    parsed.you ??= null;
    parsed.scoresRevealed ??= false;
    return parsed;
  } catch {
    return emptyNight();
  }
}

export function saveNight(night: Night): void {
  localStorage.setItem(KEY, JSON.stringify(night));
}

export function newId(): string {
  return crypto.randomUUID();
}