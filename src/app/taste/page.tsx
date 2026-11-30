import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { TasteClient } from "@/components/TasteClient";

export const dynamic = "force-dynamic";

export default async function TastePage() {
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (user.role === "superuser") redirect("/admin");
  return <TasteClient user={user} />;
}