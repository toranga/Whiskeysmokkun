import { DISCORD_GUILD_ID } from "./constants";
import { generatePassword, newId } from "./passwords";
import { updateNight } from "./store";
import { getSupabase, supabaseConfigured } from "./supabaseClient";
import type { Bundle, Member, NightId } from "./types";

export type DiscordIdentity = {
  id: string;
  username: string;
  globalName: string;
};

export function discordLoginEnabled(): boolean {
  return supabaseConfigured() && Boolean(DISCORD_GUILD_ID);
}

export function discordRedirectTo(nightId: NightId): string {
  const base = `${window.location.origin}${import.meta.env.BASE_URL}`;
  const path = nightId === "prufa" ? "test/" : "";
  return `${base}${path}`;
}

/** Start Discord OAuth (Supabase Auth). Token exchange stays on Supabase. */
export async function startDiscordLogin(nightId: NightId): Promise<void> {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase er ekki stillt.");
  if (!DISCORD_GUILD_ID) {
    throw new Error("VITE_DISCORD_GUILD_ID vantar (Discord server ID).");
  }
  const { error } = await sb.auth.signInWithOAuth({
    provider: "discord",
    options: {
      redirectTo: discordRedirectTo(nightId),
      scopes: "identify guilds",
    },
  });
  if (error) throw error;
}

async function discordFetch<T>(
  path: string,
  providerToken: string,
): Promise<T> {
  const res = await fetch(`https://discord.com/api/v10${path}`, {
    headers: { Authorization: `Bearer ${providerToken}` },
  });
  if (!res.ok) {
    throw new Error(`Discord API ${res.status}: ${await res.text()}`);
  }
  return (await res.json()) as T;
}

export async function loadDiscordIdentity(
  providerToken: string,
): Promise<DiscordIdentity> {
  const me = await discordFetch<{
    id: string;
    username: string;
    global_name?: string | null;
  }>("/users/@me", providerToken);
  return {
    id: me.id,
    username: me.username,
    globalName: me.global_name || me.username,
  };
}

export async function userInGuild(providerToken: string): Promise<boolean> {
  if (!DISCORD_GUILD_ID) return false;
  const guilds = await discordFetch<{ id: string }[]>(
    "/users/@me/guilds",
    providerToken,
  );
  return guilds.some((g) => g.id === DISCORD_GUILD_ID);
}

function identityFromSession(user: {
  identities?: { provider?: string; id?: string }[] | null;
  user_metadata?: Record<string, unknown>;
}): DiscordIdentity | null {
  const fromIdentity = user.identities?.find((i) => i.provider === "discord");
  const id =
    fromIdentity?.id ||
    (typeof user.user_metadata?.provider_id === "string"
      ? user.user_metadata.provider_id
      : typeof user.user_metadata?.sub === "string"
        ? user.user_metadata.sub
        : "");
  if (!id) return null;
  const globalName =
    (typeof user.user_metadata?.custom_claims === "object" &&
    user.user_metadata.custom_claims &&
    typeof (user.user_metadata.custom_claims as { global_name?: string })
      .global_name === "string"
      ? (user.user_metadata.custom_claims as { global_name: string })
          .global_name
      : null) ||
    (typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : null) ||
    (typeof user.user_metadata?.name === "string"
      ? user.user_metadata.name
      : null) ||
    (typeof user.user_metadata?.preferred_username === "string"
      ? user.user_metadata.preferred_username
      : null) ||
    "Discord";
  const username =
    (typeof user.user_metadata?.preferred_username === "string"
      ? user.user_metadata.preferred_username
      : null) || globalName;
  return { id, username, globalName };
}

/**
 * After OAuth redirect (or existing Supabase Discord session): verify guild when
 * possible, link/create member, return it. Returns null if no Discord session.
 */
export async function tryCompleteDiscordLogin(
  bundle: Bundle,
  nightId: NightId,
  onSave: (next: Bundle) => Promise<void>,
): Promise<Member | null> {
  const sb = getSupabase();
  if (!sb) return null;

  const { data, error } = await sb.auth.getSession();
  if (error) throw error;
  const session = data.session;
  if (!session?.user) return null;

  let identity: DiscordIdentity | null = null;

  if (session.provider_token) {
    const inGuild = await userInGuild(session.provider_token);
    if (!inGuild) {
      await sb.auth.signOut();
      throw new Error(
        "Þú ert ekki á Discord-server Viskímanna. Biddu um boð á serverinn.",
      );
    }
    identity = await loadDiscordIdentity(session.provider_token);
  } else {
    identity = identityFromSession(session.user);
  }

  if (!identity) return null;

  // DagatalsMeðlimur / member list show Member.name — prefer Discord username.
  const displayName = (identity.username || identity.globalName).trim();

  const night = bundle.nights[nightId];
  let member = night.members.find((m) => m.discordId === identity!.id);

  if (!member) {
    const names = new Set(
      [identity.username, identity.globalName]
        .filter(Boolean)
        .map((s) => s.toLowerCase()),
    );
    member = night.members.find(
      (m) => !m.isSuperuser && names.has(m.name.toLowerCase()),
    );
  }

  if (member) {
    const needsId = member.discordId !== identity.id;
    const needsName = member.name !== displayName;
    if (needsId || needsName) {
      const next = updateNight(bundle, nightId, (n) => ({
        ...n,
        members: n.members.map((m) =>
          m.id === member!.id
            ? {
                ...m,
                discordId: identity!.id,
                name: displayName,
              }
            : m,
        ),
      }));
      await onSave(next);
      member = {
        ...member,
        discordId: identity.id,
        name: displayName,
      };
    }
    return member;
  }

  const created: Member = {
    id: newId(),
    name: displayName,
    password: generatePassword(),
    isSuperuser: false,
    discordId: identity.id,
  };
  const next = updateNight(bundle, nightId, (n) => ({
    ...n,
    members: [...n.members, created],
  }));
  await onSave(next);
  return created;
}

export async function signOutDiscord(): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  await sb.auth.signOut();
}
