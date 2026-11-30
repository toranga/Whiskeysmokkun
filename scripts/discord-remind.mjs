#!/usr/bin/env node
/**
 * Sends Discord tasting reminders as bot DMs to missing reviewers.
 *
 * Env (required):
 *   VITE_SUPABASE_URL or SUPABASE_URL
 *   VITE_SUPABASE_ANON_KEY or SUPABASE_ANON_KEY
 *   DISCORD_BOT_TOKEN — Discord application bot token
 *
 * Modes (DISCORD_REMIND_MODE):
 *   auto   — send if enabled hour matches Iceland time
 *   nudge  — only process host-requested discordNudge flags
 *   all    — both (default)
 *
 * Members need a discordId (snowflake). The bot must share a server with
 * each user, and they must allow DMs from server members.
 */

const URL =
  process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const KEY =
  process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "";
const BOT = process.env.DISCORD_BOT_TOKEN || "";
const MODE = (process.env.DISCORD_REMIND_MODE || "all").toLowerCase();

if (!URL || !KEY) {
  console.error("Missing Supabase URL/key");
  process.exit(1);
}
if (!BOT) {
  console.error("Missing DISCORD_BOT_TOKEN (required for DMs)");
  process.exit(1);
}

function icelandHour() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Atlantic/Reykjavik",
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(new Date());
  return Number(parts.find((p) => p.type === "hour")?.value ?? "0");
}

function icelandDay() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Atlantic/Reykjavik",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function tastingDate(night) {
  if (night.activeDate != null) return night.activeDate;
  return night.days?.find((d) => d.open)?.date ?? null;
}

function missingTasters(night, date) {
  const byMember = night.reviews?.[String(date)] ?? {};
  return (night.members ?? []).filter(
    (m) => !m.isSuperuser && !byMember[m.id],
  );
}

function siteFor(nightId) {
  return nightId === "prufa"
    ? "https://toranga.github.io/Whiskeysmokkun/test/"
    : "https://toranga.github.io/Whiskeysmokkun/";
}

function formatDm(nightId, date, name) {
  return [
    `Halló ${name}!`,
    "",
    `🥃 Áminning — Drammglas dags ${date}`,
    "Þú hefur ekki skráð smakk enn.",
    `Opnaðu dagatalið: ${siteFor(nightId)}`,
  ].join("\n");
}

async function fetchBundle() {
  const res = await fetch(
    `${URL}/rest/v1/viskimen_bundle?id=eq.main&select=payload`,
    {
      headers: {
        apikey: KEY,
        Authorization: `Bearer ${KEY}`,
      },
    },
  );
  if (!res.ok) throw new Error(`Supabase read ${res.status}: ${await res.text()}`);
  const rows = await res.json();
  const payload = rows?.[0]?.payload;
  if (!payload || payload.version !== 1) throw new Error("No bundle payload");
  return payload;
}

async function saveBundle(bundle) {
  const res = await fetch(`${URL}/rest/v1/viskimen_bundle?id=eq.main`, {
    method: "PATCH",
    headers: {
      apikey: KEY,
      Authorization: `Bearer ${KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify({
      payload: bundle,
      updated_at: new Date().toISOString(),
    }),
  });
  if (!res.ok) throw new Error(`Supabase write ${res.status}: ${await res.text()}`);
}

async function dmUser(discordId, content) {
  const create = await fetch("https://discord.com/api/v10/users/@me/channels", {
    method: "POST",
    headers: {
      Authorization: `Bot ${BOT}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ recipient_id: discordId }),
  });
  if (!create.ok) {
    throw new Error(
      `DM channel ${discordId}: ${create.status} ${await create.text()}`,
    );
  }
  const channel = await create.json();
  const msg = await fetch(
    `https://discord.com/api/v10/channels/${channel.id}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bot ${BOT}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ content }),
    },
  );
  if (!msg.ok) {
    throw new Error(`DM send ${discordId}: ${msg.status} ${await msg.text()}`);
  }
}

async function deliver(nightId, date, missing) {
  if (missing.length === 0) {
    console.log(`[${nightId}] nobody missing for day ${date}`);
    return { attempted: false, sent: 0, skipped: 0, failed: 0 };
  }

  console.log(`[${nightId}] DM reminders for ${missing.map((m) => m.name).join(", ")}`);
  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const m of missing) {
    if (!m.discordId) {
      console.warn(`  skip ${m.name}: no discordId`);
      skipped += 1;
      continue;
    }
    try {
      await dmUser(m.discordId, formatDm(nightId, date, m.name));
      console.log(`  DM ok → ${m.name} (${m.discordId})`);
      sent += 1;
      // gentle rate limit
      await new Promise((r) => setTimeout(r, 350));
    } catch (err) {
      failed += 1;
      console.error(`  DM fail → ${m.name}:`, err.message || err);
    }
  }

  return { attempted: true, sent, skipped, failed };
}

async function main() {
  const bundle = await fetchBundle();
  const hour = icelandHour();
  const dayKey = icelandDay();
  let changed = false;
  const doAuto = MODE === "auto" || MODE === "all";
  const doNudge = MODE === "nudge" || MODE === "all";

  for (const nightId of ["prufa", "live"]) {
    const night = bundle.nights?.[nightId];
    if (!night) continue;

    if (doNudge && night.discordNudge?.date != null) {
      const date = night.discordNudge.date;
      const missing = missingTasters(night, date);
      const result = await deliver(nightId, date, missing);
      console.log(`[${nightId}] nudge result`, result);
      night.discordNudge = null;
      changed = true;
    }

    if (doAuto) {
      const settings = night.discordReminders;
      if (!settings?.enabled) continue;
      const date = tastingDate(night);
      if (date == null) continue;
      if (Number(settings.hour) !== hour) continue;
      const key = `${date}:${dayKey}`;
      if (settings.lastAutoKey === key) {
        console.log(`[${nightId}] already sent auto ${key}`);
        continue;
      }
      const missing = missingTasters(night, date);
      const result = await deliver(nightId, date, missing);
      console.log(`[${nightId}] auto result`, result);
      night.discordReminders = { ...settings, lastAutoKey: key };
      changed = true;
    }
  }

  if (changed) {
    bundle.nights = { ...bundle.nights };
    await saveBundle(bundle);
    console.log("bundle updated");
  } else {
    console.log("nothing to do");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
