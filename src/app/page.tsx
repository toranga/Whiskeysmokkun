import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { LoginForm } from "@/components/LoginForm";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getSessionUser();
  if (user) {
    redirect(user.role === "superuser" ? "/admin" : "/taste");
  }

  return (
    <main className="atmosphere relative min-h-screen px-5 pb-16 pt-10 sm:px-8">
      <div
        className="ember-glow"
        style={{ top: "8%", left: "50%", transform: "translateX(-50%)" }}
        aria-hidden
      />
      <div className="mx-auto flex min-h-[88vh] max-w-5xl flex-col items-center justify-center text-center">
        <p className="rise-in font-display text-sm uppercase tracking-[0.35em] text-amber/90">
          Christmas tasting night
        </p>
        <h1 className="rise-in font-display mt-4 text-5xl leading-none text-candle sm:text-7xl md:text-8xl">
          Whiskeysmokkun
        </h1>
        <p className="rise-in-delay mx-auto mt-6 max-w-xl text-base text-smoke sm:text-lg">
          Blind pours, honest notes, and a slow reveal by candlelight.
        </p>
        <div className="mt-10 w-full max-w-md text-left">
          <LoginForm />
        </div>
      </div>
    </main>
  );
}