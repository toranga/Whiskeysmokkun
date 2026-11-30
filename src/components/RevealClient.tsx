"use client";

import { useState } from "react";

type Props = {
  token: string;
  title: string;
  alreadyRevealed: boolean;
  truth: {
    distillery: string;
    age: string;
    strength: string;
  };
};

export function RevealClient({ token, title, alreadyRevealed, truth }: Props) {
  const [revealed, setRevealed] = useState(alreadyRevealed);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function reveal() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(`/api/reveal/${encodeURIComponent(token)}`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Reveal failed");
        return;
      }
      setRevealed(true);
    } catch {
      setError("Network error");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="atmosphere relative mx-auto flex min-h-screen max-w-xl flex-col justify-center px-5 py-12">
      <div
        className="ember-glow"
        style={{ top: "20%", left: "40%" }}
        aria-hidden
      />
      <p className="font-display text-sm uppercase tracking-[0.25em] text-amber/80">
        Bottle reveal
      </p>
      <h1 className="font-display mt-3 text-4xl text-candle sm:text-5xl">{title}</h1>
      <div className="panel mt-8 p-6">
        <p className="text-sm text-smoke">True bottle</p>
        <dl className="mt-4 space-y-3">
          <div>
            <dt className="text-xs uppercase tracking-wider text-amber/70">Distillery</dt>
            <dd className="font-display text-2xl">{truth.distillery}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-amber/70">Age</dt>
            <dd className="font-display text-2xl">{truth.age}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-amber/70">Strength</dt>
            <dd className="font-display text-2xl">{truth.strength}</dd>
          </div>
        </dl>
        {revealed ? (
          <p className="mt-6 border-t border-amber/20 pt-4 text-amber-soft">
            Revealed to the room. Guests can now compare guesses to truth.
          </p>
        ) : (
          <>
            <p className="mt-6 text-sm text-smoke">
              Confirm when you are ready to unveil this bottle to everyone.
            </p>
            <button
              className="btn btn-primary mt-5 w-full"
              type="button"
              disabled={pending}
              onClick={reveal}
            >
              {pending ? "Revealing…" : "Reveal this bottle now"}
            </button>
          </>
        )}
        {error ? (
          <p className="mt-3 text-sm text-cranberry" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </main>
  );
}