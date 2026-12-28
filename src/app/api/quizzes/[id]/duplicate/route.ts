import { duplicateQuiz } from "@/server/quizzes";
import { handle, HttpError, json, requireHost } from "@/server/http";

export const POST = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const host = await requireHost();
  const { id } = await ctx.params;
  const newId = await duplicateQuiz(host.id, id);
  if (!newId) throw new HttpError(404, "Quiz niet gevonden.");
  return json({ id: newId });
});
