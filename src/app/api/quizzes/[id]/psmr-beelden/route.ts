import { loadQuiz, saveQuiz } from "@/server/quizzes";
import { attachPsmrImages } from "@/server/psmr";
import { handle, HttpError, json, requireHost } from "@/server/http";

/** Zet de 14 meegeleverde PSMR-beelden in een bestaande quiz (alleen bij vragen zonder afbeelding) */
export const POST = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const host = await requireHost();
  const { id } = await ctx.params;
  const quiz = await loadQuiz(id, host.id);
  if (!quiz) throw new HttpError(404, "Quiz niet gevonden.");
  const attached = await attachPsmrImages(host.id, quiz.rounds);
  if (attached) await saveQuiz(host.id, quiz);
  return json({ attached });
});
