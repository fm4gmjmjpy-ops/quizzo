import DisplayApp from "./DisplayApp";
import { notFound } from "next/navigation";
import { sessionLocale } from "@/server/quizzes";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const loc = /^\d{6}$/.test(code) ? await sessionLocale(code) : null;
  return { title: loc?.lang === "en" ? "Presentation screen" : "Presentatiescherm", robots: { index: false } };
}

export default async function Page({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ k?: string }> }) {
  const { code } = await params;
  const { k } = await searchParams;
  if (!/^\d{6}$/.test(code)) notFound();
  const initial = await sessionLocale(code);
  return <DisplayApp code={code} displayKey={k ?? ""} initial={initial} />;
}
