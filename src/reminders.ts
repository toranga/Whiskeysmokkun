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

export function formatDiscordNudge(
  nightId: Night["id"],
  date: number,
  missing: Member[],
): string {
  const site =
    nightId === "prufa"
      ? "https://toranga.github.io/Whiskeysmokkun/test/"
      : "https://toranga.github.io/Whiskeysmokkun/";
  const mentions = missing
    .map((m) => (m.discordId ? `<@${m.discordId}>` : `**${m.name}**`))
    .join(" ");
  const names = missing.map((m) => m.name).join(", ");
  return [
    `🥃 Áminning — Drammglas dags ${date}`,
    mentions || names,
    `Þið hafið ekki skráð smakk enn. Opnaðu dagatalið: ${site}`,
  ]
    .filter(Boolean)
    .join("\n");
}
