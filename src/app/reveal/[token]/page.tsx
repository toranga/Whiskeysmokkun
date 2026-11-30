import { redirect, notFound } from "next/navigation";
import { RevealClient } from "@/components/RevealClient";
import { getSessionUser } from "@/lib/auth";
import { getRoundByRevealToken } from "@/lib/rounds";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }> };

export default async function RevealPage({ params }: Props) {
  const user = await getSessionUser();
  if (!user) {
    const { token } = await params;
    redirect(`/?next=/reveal/${encodeURIComponent(token)}`);
  }
  if (user.role !== "superuser") {
    redirect("/taste");
  }

  const { token } = await params;
  const round = await getRoundByRevealToken(token);
  if (!round) notFound();

  return (
    <RevealClient
      token={token}
      title={round.title}
      alreadyRevealed={Boolean(round.bottle_revealed_at)}
      truth={{
        distillery: round.true_distillery,
        age: round.true_age,
        strength: round.true_strength,
      }}
    />
  );
}