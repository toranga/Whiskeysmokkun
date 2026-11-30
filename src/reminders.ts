import type { Member, Night } from "./types";

/** Active tasting day: explicit activeDate, else first open day. */
export function tastingDate(night: Night): number | null {
  if (night.activeDate != null) return night.activeDate;
  return night.days.find((d) => d.open)?.date ?? null;
}

/** Non-host members who have not submitted a tasting for `date`. */
export function missingTasters(night: Night, date: number): Member[] {
  const byMember = night.reviews[String(date)] ?? {};
  return night.members.filter(
    (m) => !m.isSuperuser && !byMember[m.id],
  );
}

function siteFor(nightId: Night["id"]): string {
  return nightId === "prufa"
    ? "https://toranga.github.io/Whiskeysmokkun/test/"
    : "https://toranga.github.io/Whiskeysmokkun/";
}

/** Personal DM body the bot sends to one member. */
export function formatDiscordDm(
  nightId: Night["id"],
  date: number,
  name: string,
): string {
  return [
    `Halló ${name}!`,
    "",
    `🥃 Áminning — Drammglas dags ${date}`,
    "Þú hefur ekki skráð smakk enn.",
    `Opnaðu dagatalið: ${siteFor(nightId)}`,
  ].join("\n");
}

/** Clipboard preview of DMs that will go out. */
export function formatDiscordNudge(
  nightId: Night["id"],
  date: number,
  missing: Member[],
): string {
  if (missing.length === 0) return "";
  return missing
    .map((m) => {
      const header = m.discordId
        ? `→ DM til ${m.name} (${m.discordId})`
        : `→ ${m.name} (vantar Discord ID — bot getur ekki sent)`;
      return `${header}\n${formatDiscordDm(nightId, date, m.name)}`;
    })
    .join("\n\n---\n\n");
}
