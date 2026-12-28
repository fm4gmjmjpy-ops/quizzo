import { deleteQuiz, loadQuiz, saveQuiz } from "@/server/quizzes";
import { handle, HttpError, json, requireHost } from "@/server/http";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const host = await requireHost();
  const { id } = await ctx.params;
  const quiz = await loadQuiz(id, host.id);
  if (!quiz) throw new HttpError(404, "Quiz niet gevonden.");
  return json({ quiz });
});

export const PUT = handle(async (req: Request, ctx: Ctx) => {
  const host = await requireHost();
  const { id } = await ctx.params;
  const body = await req.json();
  if (body?.id !== id) throw new HttpError(400, "Ongeldige quiz.");
  try {
    return json(await saveQuiz(host.id, body));
  } catch (e: any) {
    if (e.message === "NOT_FOUND") throw new HttpError(404, "Quiz niet gevonden.");
    if (e.message === "ID_CLASH") throw new HttpError(409, "Deze quiz bevat rondes of vragen van een andere quiz. Laad de pagina opnieuw.");
    throw e;
  }
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const host = await requireHost();
  const { id } = await ctx.params;
  if (!(await deleteQuiz(host.id, id))) throw new HttpError(404, "Quiz niet gevonden.");
  return json({ ok: true });
});
