import { Suspense } from "react";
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
    <main className="atmosphere site-shell relative min-h-screen px-5 pt-8 sm:px-8 sm:pt-10">
      <div
        className="ember-glow"
        style={{ top: "8%", left: "50%", transform: "translateX(-50%)" }}
        aria-hidden
      />
      <div className="mx-auto flex min-h-[88vh] max-w-5xl flex-col items-center justify-center text-center">
        <p className="rise-in font-display text-sm uppercase tracking-[0.35em] text-amber/90">
          Jólasmökkun
        </p>
        <h1 className="rise-in font-display mt-4 text-5xl leading-none text-candle sm:text-7xl md:text-8xl">
          Viskímenn
        </h1>
        <p className="rise-in-delay mx-auto mt-6 max-w-xl text-base text-smoke sm:text-lg">
          Blindar hellingar, heiðarlegar athugasemdir og hægfara afhjúpun í kertaljósi.
        </p>
        <div className="mt-10 w-full max-w-md text-left">
          <Suspense
            fallback={
              <div className="panel p-6 text-sm text-smoke sm:p-8">Hleð…</div>
            }
          >
            <LoginForm />
          </Suspense>
        </div>
      </div>
    </main>
  );
}