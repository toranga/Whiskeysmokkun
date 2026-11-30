"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type User = {
  id: number;
  username: string;
  display_name: string;
  role: string;
};

type Guest = {
  id: number;
  username: string;
  display_name: string;
  pin: string;
};

type Round = {
  id: number;
  title: string;
  true_distillery: string;
  true_age: string;
  true_strength: string;
  is_active: boolean;
  bottle_revealed_at: string | null;
  reveal_token: string;
};

type LeaderboardEntry = {
  user_id: number;
  display_name: string;
  total: number;
};

export function AdminClient({ user }: { user: User }) {
  const router = useRouter();
  const [guests, setGuests] = useState<Guest[]>([]);
  const [rounds, setRounds] = useState<Round[]>([]);
  const [guestNames, setGuestNames] = useState("");
  const [roundForm, setRoundForm] = useState({
    title: "",
    true_distillery: "",
    true_age: "",
    true_strength: "",
    activate: true,
  });
  const [scoresRevealed, setScoresRevealed] = useState(false);
  const [board, setBoard] = useState<LeaderboardEntry[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const origin = useMemo(
    () => (typeof window !== "undefined" ? window.location.origin : ""),
    [],
  );

  const load = useCallback(async () => {
    const [g, r, lb] = await Promise.all([
      fetch("/api/guests"),
      fetch("/api/rounds"),
      fetch("/api/leaderboard"),
    ]);
    if (g.status === 401 || r.status === 401) {
      router.push("/");
      return;
    }
    const guestsData = await g.json();
    const roundsData = await r.json();
    const lbData = await lb.json();
    setGuests(guestsData.guests ?? []);
    setRounds(roundsData.admin_rounds ?? []);
    setScoresRevealed(Boolean(roundsData.night?.scores_revealed));
    setBoard(lbData.entries ?? []);
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  async function copyText(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setMessage("Clipboard unavailable — select and copy manually.");
    }
  }

  async function createGuests(e: FormEvent) {
    e.preventDefault();
    const names = guestNames
      .split(/\n|,/)
      .map((n) => n.trim())
      .filter(Boolean);
    if (names.length === 0) return;
    setPending(true);
    setMessage(null);
    try {
      const res = await fetch("/api/guests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ names }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error || "Could not create guests");
        return;
      }
      setGuestNames("");
      setMessage(`Created ${data.guests.length} guest(s) with party codes.`);
      await load();
    } finally {
      setPending(false);
    }
  }

  async function regenerate(id: number) {
    setPending(true);
    try {
      await fetch(`/api/guests/${id}/regenerate`, { method: "POST" });
      await load();
    } finally {
      setPending(false);
    }
  }

  async function createRound(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setMessage(null);
    try {
      const res = await fetch("/api/rounds", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(roundForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error || "Could not create round");
        return;
      }
      setRoundForm({
        title: "",
        true_distillery: "",
        true_age: "",
        true_strength: "",
        activate: true,
      });
      const link = `${origin}/reveal/${data.round.reveal_token}`;
      setMessage(`Round created. Reveal link ready: ${link}`);
      await load();
    } finally {
      setPending(false);
    }
  }

  async function activateRound(id: number) {
    await fetch(`/api/rounds/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ is_active: true }),
    });
    await load();
  }

  async function revealFromAdmin(id: number) {
    await fetch(`/api/rounds/${id}/reveal`, { method: "POST" });
    await load();
  }

  async function revealScores() {
    setPending(true);
    try {
      await fetch("/api/night/reveal-scores", { method: "POST" });
      setMessage("Night scores revealed to everyone.");
      await load();
    } finally {
      setPending(false);
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  const guestSheet = guests
    .map((g) => `${g.display_name}\t${g.username}\t${g.pin}`)
    .join("\n");

  return (
    <main className="atmosphere min-h-screen px-4 pb-20 pt-8 sm:px-8">
      <div className="ember-glow" style={{ top: "5%", left: "-8%" }} aria-hidden />
      <header className="mx-auto flex max-w-5xl items-start justify-between gap-4">
        <div>
          <p className="font-display text-xs uppercase tracking-[0.3em] text-amber/80">
            Host desk
          </p>
          <h1 className="font-display mt-1 text-3xl text-candle sm:text-4xl">
            Whiskeysmokkun
          </h1>
          <p className="mt-1 text-sm text-smoke">{user.display_name}</p>
        </div>
        <button className="btn btn-ghost" type="button" onClick={logout}>
          Leave
        </button>
      </header>

      {message ? (
        <p className="mx-auto mt-6 max-w-5xl text-sm text-amber-soft">{message}</p>
      ) : null}
      {copied ? (
        <p className="mx-auto mt-2 max-w-5xl text-sm text-smoke">Copied {copied}</p>
      ) : null}

      <div className="mx-auto mt-8 grid max-w-5xl gap-8 lg:grid-cols-2">
        <section className="panel p-6 sm:p-8">
          <h2 className="font-display text-2xl">Guests & party codes</h2>
          <p className="mt-2 text-sm text-smoke">
            Add names (one per line). Each gets a short say-aloud code like{" "}
            <span className="text-amber-soft">ember-oak</span>.
          </p>
          <form className="mt-4" onSubmit={createGuests}>
            <textarea
              className="field min-h-28"
              placeholder={"Holly\nSvavar\nPine Smoke"}
              value={guestNames}
              onChange={(e) => setGuestNames(e.target.value)}
            />
            <button className="btn btn-primary mt-4" type="submit" disabled={pending}>
              Create guests
            </button>
          </form>

          {guests.length > 0 ? (
            <>
              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  className="btn btn-ghost"
                  type="button"
                  onClick={() =>
                    copyText(
                      "guest sheet",
                      `Name\tUsername\tCode\n${guestSheet}`,
                    )
                  }
                >
                  Copy handout sheet
                </button>
              </div>
              <ul className="mt-4 max-h-80 space-y-3 overflow-auto">
                {guests.map((g) => (
                  <li
                    key={g.id}
                    className="flex flex-wrap items-center justify-between gap-2 border-t border-amber/15 pt-3"
                  >
                    <div>
                      <p className="font-display text-lg">{g.display_name}</p>
                      <p className="text-sm text-smoke">
                        {g.username} ·{" "}
                        <span className="text-amber-soft">{g.pin}</span>
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        className="btn btn-ghost"
                        type="button"
                        onClick={() =>
                          copyText(
                            g.display_name,
                            `${g.username} / ${g.pin}`,
                          )
                        }
                      >
                        Copy
                      </button>
                      <button
                        className="btn btn-ghost"
                        type="button"
                        disabled={pending}
                        onClick={() => regenerate(g.id)}
                      >
                        New code
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mt-4 text-sm text-smoke">No guests yet.</p>
          )}
        </section>

        <section className="panel p-6 sm:p-8">
          <h2 className="font-display text-2xl">New bottle / round</h2>
          <p className="mt-2 text-sm text-smoke">
            Store the real bottle here. You get a direct reveal link for this pour
            alone.
          </p>
          <form className="mt-4 space-y-3" onSubmit={createRound}>
            <label className="block text-sm text-smoke">
              Round title
              <input
                className="field mt-2"
                value={roundForm.title}
                onChange={(e) =>
                  setRoundForm((f) => ({ ...f, title: e.target.value }))
                }
                required
                placeholder="Pour 1"
              />
            </label>
            <label className="block text-sm text-smoke">
              True distillery
              <input
                className="field mt-2"
                value={roundForm.true_distillery}
                onChange={(e) =>
                  setRoundForm((f) => ({ ...f, true_distillery: e.target.value }))
                }
                required
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm text-smoke">
                True age
                <input
                  className="field mt-2"
                  value={roundForm.true_age}
                  onChange={(e) =>
                    setRoundForm((f) => ({ ...f, true_age: e.target.value }))
                  }
                  required
                />
              </label>
              <label className="block text-sm text-smoke">
                True strength
                <input
                  className="field mt-2"
                  value={roundForm.true_strength}
                  onChange={(e) =>
                    setRoundForm((f) => ({
                      ...f,
                      true_strength: e.target.value,
                    }))
                  }
                  required
                />
              </label>
            </div>
            <label className="flex items-center gap-2 text-sm text-smoke">
              <input
                type="checkbox"
                checked={roundForm.activate}
                onChange={(e) =>
                  setRoundForm((f) => ({ ...f, activate: e.target.checked }))
                }
              />
              Make this the active pour
            </label>
            <button className="btn btn-primary" type="submit" disabled={pending}>
              Create round
            </button>
          </form>
        </section>
      </div>

      <section className="panel mx-auto mt-8 max-w-5xl p-6 sm:p-8">
        <h2 className="font-display text-2xl">Rounds & reveal links</h2>
        <p className="mt-2 text-sm text-smoke">
          Open or copy a bottle&apos;s link whenever you want to unveil that pour —
          not only at the end of the night.
        </p>
        {rounds.length === 0 ? (
          <p className="mt-4 text-sm text-smoke">No rounds yet.</p>
        ) : (
          <ul className="mt-5 space-y-4">
            {rounds.map((r) => {
              const link = `${origin}/reveal/${r.reveal_token}`;
              return (
                <li
                  key={r.id}
                  className="border-t border-amber/15 pt-4 first:border-0 first:pt-0"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-display text-xl">
                        {r.title}
                        {r.is_active ? (
                          <span className="ml-2 text-xs uppercase tracking-wider text-amber">
                            active
                          </span>
                        ) : null}
                        {r.bottle_revealed_at ? (
                          <span className="ml-2 text-xs uppercase tracking-wider text-amber-soft">
                            revealed
                          </span>
                        ) : null}
                      </p>
                      <p className="mt-1 text-sm text-smoke">
                        {r.true_distillery} · {r.true_age} · {r.true_strength}
                      </p>
                      <p className="mt-2 break-all text-xs text-amber/70">{link}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        className="btn btn-ghost"
                        type="button"
                        onClick={() => copyText(`reveal ${r.title}`, link)}
                      >
                        Copy reveal link
                      </button>
                      <a className="btn btn-ghost" href={link} target="_blank" rel="noreferrer">
                        Open reveal
                      </a>
                      {!r.is_active ? (
                        <button
                          className="btn btn-ghost"
                          type="button"
                          onClick={() => activateRound(r.id)}
                        >
                          Activate
                        </button>
                      ) : null}
                      {!r.bottle_revealed_at ? (
                        <button
                          className="btn btn-primary"
                          type="button"
                          onClick={() => revealFromAdmin(r.id)}
                        >
                          Reveal now
                        </button>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="panel mx-auto mt-8 max-w-5xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl">Night scores</h2>
            <p className="mt-2 text-sm text-smoke">
              Separate from bottle reveals. Guests only see the leaderboard after you
              unveil scores.
            </p>
          </div>
          {!scoresRevealed ? (
            <button
              className="btn btn-danger"
              type="button"
              disabled={pending}
              onClick={revealScores}
            >
              Reveal night leaderboard
            </button>
          ) : (
            <span className="text-sm text-amber-soft">Scores are public</span>
          )}
        </div>
        {board.length > 0 ? (
          <ol className="mt-5 space-y-2">
            {board.map((row, i) => (
              <li
                key={row.user_id}
                className="flex justify-between border-b border-amber/10 py-2"
              >
                <span>
                  {i + 1}. {row.display_name}
                  {!scoresRevealed ? (
                    <span className="ml-2 text-xs text-smoke">(host preview)</span>
                  ) : null}
                </span>
                <span className="font-display text-xl text-amber-soft">{row.total}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-4 text-sm text-smoke">
            Scores appear here once bottles are revealed and guests have submitted.
          </p>
        )}
      </section>
    </main>
  );
}