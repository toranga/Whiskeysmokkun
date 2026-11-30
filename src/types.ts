export type NightId = "prufa" | "live";

export type Member = {
  id: string;
  name: string;
  password: string;
  isSuperuser: boolean;
  /** Discord snowflake user id — used for @mentions / DMs */
  discordId?: string;
};

/** Automatic Discord reminder settings (per night). */
export type DiscordReminderSettings = {
  enabled: boolean;
  /** Hour 0–23 in Iceland time (UTC year-round). */
  hour: number;
  /** Last automatic send key `${date}:${yyyy-mm-dd}`. */
  lastAutoKey?: string;
};

/** Host-requested one-shot Discord nudge. */
export type DiscordNudgeRequest = {
  requestedAt: string;
  date: number;
};

export type DayPour = {
  date: number;
  open: boolean;
  contributorId: string;
  bottleUrl: string;
  trueDistillery: string;
  trueAge: string;
  trueStrength: string;
};

export type Review = {
  distillery: string;
  age: string;
  strength: string;
  notes: string;
  contributorId: string;
  submittedAt: string;
};

export type Night = {
  id: NightId;
  members: Member[];
  days: DayPour[];
  /** date -> memberId -> review */
  reviews: Record<string, Record<string, Review>>;
  /** memberId -> date -> notes claimed correct */
  notesSelfScore: Record<string, Record<string, boolean>>;
  finaleRevealed: boolean;
  activeDate: number | null;
  discordReminders?: DiscordReminderSettings;
  /** Cleared by the reminder worker after send. */
  discordNudge?: DiscordNudgeRequest | null;
  /** Host asked the bot to import Discord server members. */
  discordMemberSync?: { requestedAt: string } | null;
};
export type Bundle = {
  version: 1;
  nights: Record<NightId, Night>;
  currentNight: NightId;
};

export type Session = {
  memberId: string;
  nightId: NightId;
};
