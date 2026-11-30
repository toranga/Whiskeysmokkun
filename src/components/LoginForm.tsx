"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";

export function LoginForm() {
  const router = useRouter();
  const search = useSearchParams();
  const next = search.get("next");

  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  const [bootstrapConfigured, setBootstrapConfigured] = useState(false);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [pin, setPin] = useState("");
  const [bootstrapSecret, setBootstrapSecret] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    void fetch("/api/setup")
      .then((r) => r.json())
      .then((d) => {
        setNeedsSetup(Boolean(d.needs_setup));
        setBootstrapConfigured(Boolean(d.bootstrap_configured));
      })
      .catch(() => setNeedsSetup(false));
  }, []);

  function goAfterAuth(role: string) {
    if (next && next.startsWith("/") && !next.startsWith("//")) {
      router.push(next);
    } else if (role === "superuser") {
      router.push("/admin");
    } else {
      router.push("/taste");
    }
    router.refresh();
  }

  async function onLogin(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username, pin }),
      });
      const data = await res.json();
      if (res.status === 409 && data.needs_setup) {
        setNeedsSetup(true);
        return;
      }
      if (!res.ok) {
        setError(
          data.error === "invalid credentials"
            ? "Rangur aðgangur"
            : data.error || "Innskráning mistókst",
        );
        return;
      }
      goAfterAuth(data.user?.role);
    } catch {
      setError("Netvilla");
    } finally {
      setPending(false);
    }
  }

  async function onSetup(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/setup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          username,
          display_name: displayName || username,
          pin,
          bootstrap_secret: bootstrapSecret,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const map: Record<string, string> = {
          "host code must be at least 8 characters":
            "Aðgangskóði gestgjafa þarf að vera a.m.k. 8 stafir",
          "invalid bootstrap secret": "Rangur uppsetningarlykill",
          "bootstrap not configured":
            "Uppsetningarlykill er ekki stilltur á þjóninum",
          "too many attempts": "Of margar tilraunir — reyndu síðar",
        };
        setError(map[data.error] || data.error || "Uppsetning mistókst");
        return;
      }
      goAfterAuth("superuser");
    } catch {
      setError("Netvilla");
    } finally {
      setPending(false);
    }
  }

  if (needsSetup === null) {
    return (
      <div className="panel rise-in-delay-2 w-full max-w-md p-6 text-sm text-smoke sm:p-8">
        Hleð…
      </div>
    );
  }

  if (needsSetup) {
    if (!bootstrapConfigured) {
      return (
        <div className="panel rise-in-delay-2 w-full max-w-md p-6 sm:p-8">
          <p className="mb-2 text-sm uppercase tracking-[0.2em] text-amber-soft/80">
            Fyrsta uppsetning
          </p>
          <p className="text-sm text-smoke">
            Gestgjafi er ekki til enn, og uppsetningarlykill er ekki stilltur.
            Stilltu BOOTSTRAP_SECRET á þjóninum áður en fyrsti gestgjafi er stofnaður.
          </p>
        </div>
      );
    }

    return (
      <form onSubmit={onSetup} className="panel rise-in-delay-2 w-full max-w-md p-6 sm:p-8">
        <p className="mb-2 text-sm uppercase tracking-[0.2em] text-amber-soft/80">
          Fyrsta uppsetning
        </p>
        <p className="mb-5 text-sm text-smoke">
          Stofnaðu gestgjafa með uppsetningarlykli. Án hans getur enginn tekið borðið.
        </p>
        <label className="mb-4 block text-sm text-smoke">
          Uppsetningarlykill
          <input
            className="field mt-2"
            type="password"
            autoComplete="off"
            value={bootstrapSecret}
            onChange={(e) => setBootstrapSecret(e.target.value)}
            required
          />
        </label>
        <label className="mb-4 block text-sm text-smoke">
          Notandanafn
          <input
            className="field mt-2"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            minLength={3}
            pattern="[A-Za-z0-9_]{3,32}"
          />
        </label>
        <label className="mb-4 block text-sm text-smoke">
          Birtingarnafn
          <input
            className="field mt-2"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Gestgjafi"
          />
        </label>
        <label className="mb-6 block text-sm text-smoke">
          Aðgangskóði (a.m.k. 8 stafir)
          <input
            className="field mt-2"
            type="password"
            autoComplete="new-password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            required
            minLength={8}
          />
        </label>
        {error ? (
          <p className="mb-4 text-sm text-cranberry" role="alert">
            {error}
          </p>
        ) : null}
        <button className="btn btn-primary w-full" type="submit" disabled={pending}>
          {pending ? "Stofna…" : "Stofna gestgjafa"}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={onLogin} className="panel rise-in-delay-2 w-full max-w-md p-6 sm:p-8">
      <p className="mb-5 text-sm uppercase tracking-[0.2em] text-amber-soft/80">
        Komdu inn í smökkunina
      </p>
      <label className="mb-4 block text-sm text-smoke">
        Notandanafn
        <input
          className="field mt-2"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
        />
      </label>
      <label className="mb-6 block text-sm text-smoke">
        Aðgangskóði
        <input
          className="field mt-2"
          autoComplete="current-password"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          required
        />
      </label>
      {error ? (
        <p className="mb-4 text-sm text-cranberry" role="alert">
          {error}
        </p>
      ) : null}
      <button className="btn btn-primary w-full" type="submit" disabled={pending}>
        {pending ? "Opna tunnuna…" : "Taka þátt í kvöldinu"}
      </button>
    </form>
  );
}