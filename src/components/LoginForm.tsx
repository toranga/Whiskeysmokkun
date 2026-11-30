"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

export function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent) {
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
      if (!res.ok) {
        setError(data.error || "Could not sign in");
        return;
      }
      if (data.user?.role === "superuser") router.push("/admin");
      else router.push("/taste");
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="panel rise-in-delay-2 w-full max-w-md p-6 sm:p-8">
      <p className="mb-5 text-sm uppercase tracking-[0.2em] text-amber-soft/80">
        Enter the tasting
      </p>
      <label className="mb-4 block text-sm text-smoke">
        Username
        <input
          className="field mt-2"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
        />
      </label>
      <label className="mb-6 block text-sm text-smoke">
        Party code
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
        {pending ? "Opening the cask…" : "Join the night"}
      </button>
    </form>
  );
}