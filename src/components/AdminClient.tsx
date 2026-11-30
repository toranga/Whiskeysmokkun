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
  pin?: string;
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
  const [knownPins, setKnownPins] = useState<Record<number, string>>({});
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
      setMessage("Klemmuspjaldið er ekki tiltækt — afritaðu handvirkt.");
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
        setMessage(data.error || "Gat ekki stofnað gesti");
        return;
      }
      const created = (data.guests ?? []) as Guest[];
      setKnownPins((prev) => {
        const next = { ...prev };
        for (const g of created) {
          if (g.pin) next[g.id] = g.pin;
        }
        return next;
      });
      setGuestNames("");
      setMessage(
        `Stofnaði ${created.length} gest(i). Afritaðu kóðana núna — þeir birtast aðeins við stofnun/endurnýjun.`,
      );
      await load();
    } finally {
      setPending(false);
    }
  }

  async function regenerate(id: number) {
    setPending(true);
    try {
      const res = await fetch(`/api/guests/${id}/regenerate`, { method: "POST" });
      const data = await res.json();
      if (res.ok && data.guest?.pin) {
        setKnownPins((prev) => ({ ...prev, [id]: data.guest.pin }));
        setMessage(`Nýr kóði fyrir ${data.guest.display_name}: ${data.guest.pin}`);
      }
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
        setMessage(data.error || "Gat ekki stofnað umferð");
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
      setMessage(`Umferð stofnuð. Afhjúpunartengill (krefst innskráningar gestgjafa): ${link}`);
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
      setMessage("Stigatafla næturinnar afhjúpuð fyrir alla.");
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
    .map((g) => {
      const pin = knownPins[g.id] ?? "(endurnýjaðu kóða)";
      return `${g.display_name}\t${g.username}\t${pin}`;
    })
    .join("\n");

  return (
    <main className="atmosphere site-shell min-h-screen px-4 pt-6 sm:px-8 sm:pt-8">
      <div className="ember-glow" style={{ top: "5%", left: "-8%" }} aria-hidden />
      <header className="mx-auto flex max-w-5xl items-start justify-between gap-4">
        <div>
          <p className="font-display text-xs uppercase tracking-[0.3em] text-amber/80">
            Borð gestgjafa
          </p>
          <h1 className="font-display mt-1 text-3xl text-candle sm:text-4xl">Viskímenn</h1>
          <p className="mt-1 text-sm text-smoke">{user.display_name}</p>
        </div>
        <button className="btn btn-ghost" type="button" onClick={logout}>
          Fara
        </button>
      </header>

      {message ? (
        <p className="mx-auto mt-6 max-w-5xl text-sm text-amber-soft">{message}</p>
      ) : null}
      {copied ? (
        <p className="mx-auto mt-2 max-w-5xl text-sm text-smoke">Afritað: {copied}</p>
      ) : null}

      <div className="mx-auto mt-8 grid max-w-5xl gap-8 lg:grid-cols-2">
        <section className="panel p-6 sm:p-8">
          <h2 className="font-display text-2xl">Gestir og aðgangskóðar</h2>
          <p className="mt-2 text-sm text-smoke">
            Bættu við nöfnum (eitt í línu). Hver fær stuttan kóða eins og{" "}
            <span className="text-amber-soft">glod-eik-frost-47</span>. Kóðar eru aðeins
            sýndir við stofnun eða endurnýjun.
          </p>
          <form className="mt-4" onSubmit={createGuests}>
            <textarea
              className="field min-h-28"
              placeholder={"Holly\nSvavar\nJóhanna"}
              value={guestNames}
              onChange={(e) => setGuestNames(e.target.value)}
            />
            <button className="btn btn-primary mt-4" type="submit" disabled={pending}>
              Stofna gesti
            </button>
          </form>

          {guests.length > 0 ? (
            <>
              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  className="btn btn-ghost"
                  type="button"
                  onClick={() =>
                    copyText("gestalista", `Nafn\tNotandanafn\tKóði\n${guestSheet}`)
                  }
                >
                  Afrita handútlista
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
                        <span className="text-amber-soft">
                          {knownPins[g.id] ?? "kóði falinn — endurnýjaðu"}
                        </span>
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {knownPins[g.id] ? (
                        <button
                          className="btn btn-ghost"
                          type="button"
                          onClick={() =>
                            copyText(g.display_name, `${g.username} / ${knownPins[g.id]}`)
                          }
                        >
                          Afrita
                        </button>
                      ) : null}
                      <button
                        className="btn btn-ghost"
                        type="button"
                        disabled={pending}
                        onClick={() => regenerate(g.id)}
                      >
                        Nýr kóði
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mt-4 text-sm text-smoke">Engir gestir enn.</p>
          )}
        </section>

        <section className="panel p-6 sm:p-8">
          <h2 className="font-display text-2xl">Ný flaska / umferð</h2>
          <p className="mt-2 text-sm text-smoke">
            Vistaðu raunverulegu flöskuna hér. Þú færð beinan afhjúpunartengil fyrir þessa
            hellingu — aðeins þú sem gestgjafi getur opnað hann.
          </p>
          <form className="mt-4 space-y-3" onSubmit={createRound}>
            <label className="block text-sm text-smoke">
              Titill umferðar
              <input
                className="field mt-2"
                value={roundForm.title}
                onChange={(e) => setRoundForm((f) => ({ ...f, title: e.target.value }))}
                required
                placeholder="Helling 1"
              />
            </label>
            <label className="block text-sm text-smoke">
              Raunverulegt destillerí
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
                Raunverulegur aldur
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
                Raunverulegur styrkur
                <input
                  className="field mt-2"
                  value={roundForm.true_strength}
                  onChange={(e) =>
                    setRoundForm((f) => ({ ...f, true_strength: e.target.value }))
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
              Gera þetta að virkri hellingu
            </label>
            <button className="btn btn-primary" type="submit" disabled={pending}>
              Stofna umferð
            </button>
          </form>
        </section>
      </div>

      <section className="panel mx-auto mt-8 max-w-5xl p-6 sm:p-8">
        <h2 className="font-display text-2xl">Umferðir og afhjúpunartenglar</h2>
        <p className="mt-2 text-sm text-smoke">
          Opnaðu eða afritaðu tengil flösku hvenær sem er — ekki aðeins í lok næturinnar.
          Tengillinn krefst innskráningar gestgjafa.
        </p>
        {rounds.length === 0 ? (
          <p className="mt-4 text-sm text-smoke">Engar umferðir enn.</p>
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
                            virk
                          </span>
                        ) : null}
                        {r.bottle_revealed_at ? (
                          <span className="ml-2 text-xs uppercase tracking-wider text-amber-soft">
                            afhjúpað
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
                        onClick={() => copyText(`afhjúpun ${r.title}`, link)}
                      >
                        Afrita afhjúpunartengil
                      </button>
                      <a
                        className="btn btn-ghost"
                        href={link}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Opna afhjúpun
                      </a>
                      {!r.is_active ? (
                        <button
                          className="btn btn-ghost"
                          type="button"
                          onClick={() => activateRound(r.id)}
                        >
                          Virkja
                        </button>
                      ) : null}
                      {!r.bottle_revealed_at ? (
                        <button
                          className="btn btn-primary"
                          type="button"
                          onClick={() => revealFromAdmin(r.id)}
                        >
                          Afhjúpa núna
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
            <h2 className="font-display text-2xl">Stig næturinnar</h2>
            <p className="mt-2 text-sm text-smoke">
              Aðskilið frá afhjúpun flösku. Gestir sjá stigatöfluna aðeins eftir að þú
              afhjúpar stig.
            </p>
          </div>
          {!scoresRevealed ? (
            <button
              className="btn btn-danger"
              type="button"
              disabled={pending}
              onClick={revealScores}
            >
              Afhjúpa stigatöflu næturinnar
            </button>
          ) : (
            <span className="text-sm text-amber-soft">Stig eru opin</span>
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
                    <span className="ml-2 text-xs text-smoke">(forsýn gestgjafa)</span>
                  ) : null}
                </span>
                <span className="font-display text-xl text-amber-soft">{row.total}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-4 text-sm text-smoke">
            Stig birtast hér þegar flöskur hafa verið afhjúpaðar og gestir hafa sent inn.
          </p>
        )}
      </section>
    </main>
  );
}