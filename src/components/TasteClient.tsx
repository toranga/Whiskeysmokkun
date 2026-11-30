"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type User = {
  id: number;
  username: string;
  display_name: string;
  role: string;
};

type PublicRound = {
  id: number;
  title: string;
  is_active: boolean;
  bottle_revealed: boolean;
  true_distillery?: string;
  true_age?: string;
  true_strength?: string;
};

type Review = {
  distillery: string;
  age: string;
  strength: string;
  tasting_notes: string;
};

type Peer = Review & { display_name: string; is_self: boolean };

type LeaderboardEntry = {
  user_id: number;
  display_name: string;
  total: number;
  distillery_hits: number;
};

export function TasteClient({ user }: { user: User }) {
  const router = useRouter();
  const [rounds, setRounds] = useState<PublicRound[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [form, setForm] = useState<Review>({
    distillery: "",
    age: "",
    strength: "",
    tasting_notes: "",
  });
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [peers, setPeers] = useState<Peer[] | null>(null);
  const [peersLocked, setPeersLocked] = useState(true);
  const [scoresRevealed, setScoresRevealed] = useState(false);
  const [board, setBoard] = useState<LeaderboardEntry[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [nightTitle, setNightTitle] = useState("Jólanótt Viskímanna");

  const load = useCallback(async () => {
    const roundsRes = await fetch("/api/rounds");
    if (roundsRes.status === 401) {
      router.push("/");
      return;
    }
    const data = await roundsRes.json();
    setNightTitle(data.night?.title ?? "Jólanótt Viskímanna");
    setScoresRevealed(Boolean(data.night?.scores_revealed));
    setRounds(data.rounds ?? []);
    const aid = data.active_round_id as number | null;
    setActiveId(aid);
    if (data.own_review) {
      setForm({
        distillery: data.own_review.distillery,
        age: data.own_review.age,
        strength: data.own_review.strength,
        tasting_notes: data.own_review.tasting_notes,
      });
      setHasSubmitted(true);
    } else {
      setHasSubmitted(false);
      setForm({ distillery: "", age: "", strength: "", tasting_notes: "" });
    }

    if (aid) {
      const detail = await fetch(`/api/rounds/${aid}`);
      const d = await detail.json();
      setPeers(d.peers);
      setPeersLocked(Boolean(d.peers_locked));
      if (d.own_review) {
        setForm({
          distillery: d.own_review.distillery,
          age: d.own_review.age,
          strength: d.own_review.strength,
          tasting_notes: d.own_review.tasting_notes,
        });
        setHasSubmitted(true);
      }
    } else {
      setPeers(null);
      setPeersLocked(true);
    }

    const lb = await fetch("/api/leaderboard");
    const lbData = await lb.json();
    if (lbData.scores_revealed) setBoard(lbData.entries);
    else setBoard(null);
    setScoresRevealed(Boolean(lbData.scores_revealed));
  }, [router]);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 8000);
    return () => clearInterval(t);
  }, [load]);

  const active = rounds.find((r) => r.id === activeId) ?? null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!activeId) return;
    setPending(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/rounds/${activeId}/reviews`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error || "Gat ekki vistað");
        return;
      }
      setHasSubmitted(true);
      setPeers(data.peers);
      setPeersLocked(false);
      setMessage("Vistað. Athugasemdir félaga opnaðar fyrir þessa umferð.");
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

  return (
    <main className="atmosphere site-shell min-h-screen px-4 pt-6 sm:px-8 sm:pt-8">
      <div className="ember-glow" style={{ top: "-5%", right: "-10%" }} aria-hidden />
      <header className="mx-auto flex max-w-4xl items-start justify-between gap-4">
        <div>
          <p className="font-display text-xs uppercase tracking-[0.3em] text-amber/80">
            {nightTitle}
          </p>
          <h1 className="font-display mt-1 text-3xl text-candle sm:text-4xl">Viskímenn</h1>
          <p className="mt-1 text-sm text-smoke">Skráð(ur) inn sem {user.display_name}</p>
        </div>
        <button className="btn btn-ghost" type="button" onClick={logout}>
          Fara
        </button>
      </header>

      <section className="mx-auto mt-10 max-w-4xl">
        {!active ? (
          <div className="panel p-8">
            <h2 className="font-display text-2xl">Bíður eftir næstu hellingu</h2>
            <p className="mt-2 text-smoke">
              Gestgjafi hefur ekki opnað virka umferð enn.
            </p>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
            <form className="panel p-6 sm:p-8" onSubmit={onSubmit}>
              <p className="text-xs uppercase tracking-[0.2em] text-amber/75">
                {active.is_active ? "Virk umferð" : "Umferð"}
              </p>
              <h2 className="font-display mt-2 text-3xl">{active.title}</h2>
              {active.bottle_revealed ? (
                <div className="mt-4 border border-amber/30 bg-amber/10 p-4 text-sm">
                  <p className="uppercase tracking-wider text-amber-soft">Afhjúpað</p>
                  <p className="mt-2 font-display text-xl">
                    {active.true_distillery} · {active.true_age} · {active.true_strength}
                  </p>
                </div>
              ) : (
                <p className="mt-3 text-sm text-smoke">
                  Blind helling — giskaðu á destillerí, aldur og styrk. Athugasemdir opna
                  samanburð við aðra eftir að þú sendir inn.
                </p>
              )}

              <div className="mt-6 grid gap-4 sm:grid-cols-3">
                <label className="text-sm text-smoke sm:col-span-1">
                  Destillerí
                  <input
                    className="field mt-2"
                    value={form.distillery}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, distillery: e.target.value }))
                    }
                    required
                    disabled={Boolean(active.bottle_revealed)}
                  />
                </label>
                <label className="text-sm text-smoke">
                  Aldur
                  <input
                    className="field mt-2"
                    value={form.age}
                    onChange={(e) => setForm((f) => ({ ...f, age: e.target.value }))}
                    required
                    disabled={Boolean(active.bottle_revealed)}
                  />
                </label>
                <label className="text-sm text-smoke">
                  Styrkur
                  <input
                    className="field mt-2"
                    value={form.strength}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, strength: e.target.value }))
                    }
                    required
                    disabled={Boolean(active.bottle_revealed)}
                  />
                </label>
              </div>
              <label className="mt-4 block text-sm text-smoke">
                Bragðnótur
                <textarea
                  className="field mt-2 min-h-28"
                  value={form.tasting_notes}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, tasting_notes: e.target.value }))
                  }
                  disabled={Boolean(active.bottle_revealed)}
                />
              </label>
              {!active.bottle_revealed ? (
                <div className="sticky-actions">
                  <button className="btn btn-primary w-full" type="submit" disabled={pending}>
                    {pending
                      ? "Vista…"
                      : hasSubmitted
                        ? "Uppfæra smökkun"
                        : "Senda smökkun"}
                  </button>
                </div>
              ) : null}
              {message ? <p className="mt-3 text-sm text-amber-soft">{message}</p> : null}
            </form>

            <aside className="panel p-6 sm:p-8">
              <h3 className="font-display text-2xl">Salurinn</h3>
              {peersLocked ? (
                <p className="mt-3 text-sm text-smoke">
                  Sendu inn þína eigin smökkun til að sjá hvað aðrir skrifuðu fyrir þessa
                  umferð.
                </p>
              ) : (
                <ul className="mt-4 space-y-4">
                  {(peers ?? []).map((p) => (
                    <li
                      key={`${p.display_name}-${p.distillery}`}
                      className="border-t border-amber/15 pt-3 first:border-0 first:pt-0"
                    >
                      <p className="font-display text-lg">
                        {p.display_name}
                        {p.is_self ? (
                          <span className="ml-2 text-xs uppercase tracking-wider text-amber">
                            þú
                          </span>
                        ) : null}
                      </p>
                      <p className="mt-1 text-sm text-candle/90">
                        {p.distillery} · {p.age} · {p.strength}
                      </p>
                      {p.tasting_notes ? (
                        <p className="mt-1 text-sm text-smoke">{p.tasting_notes}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </aside>
          </div>
        )}

        <section className="panel mt-8 p-6 sm:p-8">
          <h3 className="font-display text-2xl">Stigatafla næturinnar</h3>
          {!scoresRevealed || !board ? (
            <p className="mt-3 text-sm text-smoke">
              Stigin eru innsigluð þar til gestgjafi afhjúpar þau í lok næturinnar.
            </p>
          ) : (
            <ol className="mt-4 space-y-2">
              {board.map((row, i) => (
                <li
                  key={row.user_id}
                  className="flex items-baseline justify-between gap-3 border-b border-amber/10 py-2"
                >
                  <span>
                    <span className="mr-3 text-amber/70">{i + 1}.</span>
                    {row.display_name}
                  </span>
                  <span className="font-display text-xl text-amber-soft">{row.total}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        {rounds.length > 0 ? (
          <section className="mt-8">
            <h3 className="font-display text-xl text-smoke">Allar umferðir</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {rounds.map((r) => (
                <li key={r.id} className="flex flex-wrap gap-2 text-candle/85">
                  <span>{r.title}</span>
                  {r.is_active ? <span className="text-amber">· í hellingu</span> : null}
                  {r.bottle_revealed ? (
                    <span className="text-amber-soft">
                      · {r.true_distillery} / {r.true_age} / {r.true_strength}
                    </span>
                  ) : (
                    <span className="text-smoke">· enn blind</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </section>
    </main>
  );
}