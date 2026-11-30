/** Advent vial dates for the live calendar */
export const LIVE_DATES = [
  1, 2, 4, 5, 7, 10, 11, 12, 15, 17, 18, 19, 21, 22, 23, 24,
] as const;

/** Smaller set for prufa seed */
export const PRUFA_DATES = [1, 2, 4, 5] as const;

/** Prufa host password (seed only — not shown on login) */
export const PRUFA_HOST_PASSWORD = "eik-glod";

/** Live host password — different from prufa (not shown on login) */
export const LIVE_HOST_PASSWORD = "torf-logi";

export const STORAGE_KEY = "viskimen-advent-v1";
export const SESSION_KEY = "viskimen-session-v1";
export const CHANNEL_NAME = "viskimen-advent-sync";

/** Discord server (guild) snowflake — members must belong to this server. */
export const DISCORD_GUILD_ID = String(
  import.meta.env.VITE_DISCORD_GUILD_ID ?? "",
).trim();
