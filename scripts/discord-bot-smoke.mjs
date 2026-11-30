#!/usr/bin/env node
/**
 * Smoke-test Discord bot credentials (no DMs, no bundle writes).
 * Prints only ok/fail — never the token.
 */

const BOT = process.env.DISCORD_BOT_TOKEN || "";
const GUILD =
  process.env.DISCORD_GUILD_ID || process.env.VITE_DISCORD_GUILD_ID || "";

if (!BOT) {
  console.error("FAIL: DISCORD_BOT_TOKEN missing");
  process.exit(1);
}

async function api(path) {
  const res = await fetch(`https://discord.com/api/v10${path}`, {
    headers: { Authorization: `Bot ${BOT}` },
  });
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  return { ok: res.ok, status: res.status, body };
}

const me = await api("/users/@me");
if (!me.ok) {
  console.error("FAIL: bot token rejected", me.status, me.body);
  process.exit(1);
}
console.log("OK: bot identity", me.body.username, me.body.id);

const app = await api("/oauth2/applications/@me");
if (app.ok) {
  const clientId = app.body.id;
  const invite = `https://discord.com/oauth2/authorize?client_id=${clientId}&permissions=0&scope=bot%20applications.commands`;
  console.log("OK: application id", clientId);
  console.log("INVITE:", invite);
} else {
  console.warn("WARN: could not read application id", app.status);
}


if (!GUILD) {
  console.warn("WARN: no guild id — skipping guild checks");
  process.exit(0);
}

const guild = await api(`/guilds/${GUILD}`);
if (!guild.ok) {
  console.error(
    "FAIL: bot cannot see guild (invite bot to server?)",
    guild.status,
    typeof guild.body === "object" ? guild.body.message || guild.body : guild.body,
  );
  process.exit(1);
}
console.log("OK: guild visible", guild.body.name, guild.body.id);

const members = await api(`/guilds/${GUILD}/members?limit=5`);
if (!members.ok) {
  console.error(
    "FAIL: cannot list members — enable Server Members Intent on the bot",
    members.status,
    typeof members.body === "object"
      ? members.body.message || members.body
      : members.body,
  );
  process.exit(1);
}
const people = (members.body || []).filter((m) => m.user && !m.user.bot);
console.log(
  "OK: member list works, sample:",
  people.map((m) => m.user.global_name || m.user.username).join(", ") ||
    "(only bots in first page)",
);
console.log("SMOKE PASS");
// retest after guild invite + Server Members Intent
