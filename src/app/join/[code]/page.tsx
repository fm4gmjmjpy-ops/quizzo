import PlayerApp from "./PlayerApp";
import { notFound } from "next/navigation";
import { sessionLocale } from "@/server/quizzes";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const loc = /^\d{6}$/.test(code) ? await sessionLocale(code) : null;
  return { title: loc?.lang === "en" ? "Play along" : "Meespelen" };
}

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^\d{6}$/.test(code)) notFound();
  const initial = await sessionLocale(code);
  return <PlayerApp code={code} initial={initial} />;
}
