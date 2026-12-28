import { notFound, redirect } from "next/navigation";
import { currentHost } from "@/server/http";
import { loadQuiz } from "@/server/quizzes";
import Editor from "./Editor";

export const metadata = { title: "Quiz bewerken" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const host = await currentHost();
  const { id } = await params;
  if (!host) redirect(`/host/login?next=/host/quiz/${id}`);
  const quiz = await loadQuiz(id, host.id);
  if (!quiz) notFound();
  return <Editor initial={JSON.parse(JSON.stringify(quiz))} />;
}
