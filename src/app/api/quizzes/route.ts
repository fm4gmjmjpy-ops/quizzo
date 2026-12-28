import { z } from "zod";
import { createQuiz, listQuizzes } from "@/server/quizzes";
import { handle, json, requireHost } from "@/server/http";

export const GET = handle(async () => {
  const host = await requireHost();
  return json({ quizzes: await listQuizzes(host.id) });
});

export const POST = handle(async (req: Request) => {
  const host = await requireHost();
  const body = z.object({ title: z.string().trim().min(1).max(120).default("Nieuwe quiz") }).parse(await req.json().catch(() => ({})));
  const id = await createQuiz(host.id, body.title);
  return json({ id });
});
