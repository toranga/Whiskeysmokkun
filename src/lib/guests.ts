import { sql } from "./db";
import { generatePartyCode, slugUsername } from "./party-code";
import type { GuestWithCode } from "./types";

export async function listGuests(): Promise<GuestWithCode[]> {
  return sql<GuestWithCode>(
    `select id, username, display_name, pin, role
     from users
     where role = 'taster'
     order by display_name asc, id asc`,
  );
}

async function uniqueUsername(displayName: string): Promise<string> {
  for (let attempt = 0; attempt < 40; attempt++) {
    const candidate = slugUsername(displayName, attempt);
    const rows = await sql<{ id: number }>(
      "select id from users where lower(username) = lower($1)",
      [candidate],
    );
    if (rows.length === 0) return candidate;
  }
  return `guest${Date.now().toString(36)}`;
}

export async function createGuest(displayName: string): Promise<GuestWithCode> {
  const name = displayName.trim();
  if (!name) throw new Error("display name required");
  const username = await uniqueUsername(name);
  const pin = generatePartyCode();
  const rows = await sql<GuestWithCode>(
    `insert into users (username, display_name, pin, role)
     values ($1, $2, $3, 'taster')
     returning id, username, display_name, pin, role`,
    [username, name, pin],
  );
  return rows[0]!;
}

export async function createGuests(
  names: string[],
): Promise<GuestWithCode[]> {
  const created: GuestWithCode[] = [];
  for (const name of names) {
    const trimmed = name.trim();
    if (!trimmed) continue;
    created.push(await createGuest(trimmed));
  }
  return created;
}

export async function regenerateGuestCode(
  id: number,
): Promise<GuestWithCode | null> {
  const pin = generatePartyCode();
  const rows = await sql<GuestWithCode>(
    `update users set pin = $2
     where id = $1 and role = 'taster'
     returning id, username, display_name, pin, role`,
    [id, pin],
  );
  return rows[0] ?? null;
}