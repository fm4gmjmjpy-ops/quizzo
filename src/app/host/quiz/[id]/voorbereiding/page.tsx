import { notFound, redirect } from "next/navigation";
import { currentHost } from "@/server/http";
import { loadQuiz } from "@/server/quizzes";
import Prep from "./Prep";

export const metadata = { title: "Voorbereiding" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const host = await currentHost();
  const { id } = await params;
  if (!host) redirect(`/host/login?next=/host/quiz/${id}/voorbereiding`);
  const quiz = await loadQuiz(id, host.id);
  if (!quiz) notFound();
  return <Prep initial={JSON.parse(JSON.stringify(quiz))} />;
}
