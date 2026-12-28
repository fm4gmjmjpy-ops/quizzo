import { z } from "zod";
import { createQuiz, loadQuiz, reId, saveQuiz } from "@/server/quizzes";
import { parseSpreadsheet, rowsToRounds } from "@/server/spreadsheet";
import { handle, HttpError, json, requireHost } from "@/server/http";
import { QuizSchema } from "@/shared/quiz";

/**
 * Importeer vragen uit Excel/CSV, of een volledige QUIZZO-reservekopie (JSON).
 * - zonder quizId: maakt een nieuwe quiz aan
 * - met quizId: voegt rondes toe aan een bestaande quiz (mode=append)
 */
export const POST = handle(async (req: Request) => {
  const host = await requireHost();
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Kies een bestand om te importeren.");
  if (file.size > 10 * 1024 * 1024) throw new HttpError(400, "Het bestand is te groot (maximaal 10 MB).");
  const quizId = form.get("quizId") ? String(form.get("quizId")) : null;
  const dryRun = form.get("dryRun") === "1";
  const buf = Buffer.from(await file.arrayBuffer());

  if (/\.json$/i.test(file.name)) {
    let parsed: any;
    try {
      parsed = JSON.parse(buf.toString("utf8"));
    } catch {
      throw new HttpError(400, "Dit is geen geldig QUIZZO-bestand.");
    }
    const quiz = QuizSchema.omit({ id: true }).extend({ id: z.string().optional() }).safeParse(parsed?.quiz ?? parsed);
    if (!quiz.success) throw new HttpError(400, "Dit bestand bevat geen geldige quiz.");
    if (dryRun) return json({ ok: true, count: quiz.data.rounds.reduce((n, r) => n + r.questions.length, 0), errors: [] });
    const id = await createQuiz(host.id, quiz.data.title, quiz.data.description);
    await saveQuiz(host.id, reId(quiz.data, id));
    return json({ ok: true, id, count: quiz.data.rounds.reduce((n, r) => n + r.questions.length, 0), errors: [] });
  }

  let rows;
  try {
    rows = await parseSpreadsheet(buf, file.name);
  } catch {
    throw new HttpError(400, "Het bestand kon niet worden gelezen. Gebruik het importsjabloon (.xlsx of .csv).");
  }
  const { rounds, errors, count } = rowsToRounds(rows);
  if (!count) throw new HttpError(400, errors[0] ?? "Er zijn geen vragen gevonden in het bestand.");
  if (dryRun) return json({ ok: true, count, errors, rounds: rounds.map((r) => ({ title: r.title, questions: r.questions.length })) });

  if (quizId) {
    const quiz = await loadQuiz(quizId, host.id);
    if (!quiz) throw new HttpError(404, "Quiz niet gevonden.");
    for (const r of rounds) {
      const existing = quiz.rounds.find((x) => x.title === r.title);
      if (existing) existing.questions.push(...r.questions);
      else quiz.rounds.push(r);
    }
    await saveQuiz(host.id, quiz);
    return json({ ok: true, id: quiz.id, count, errors });
  }
  const title = String(form.get("title") ?? "").trim() || file.name.replace(/\.(xlsx|csv)$/i, "") || "Geïmporteerde quiz";
  const id = await createQuiz(host.id, title.slice(0, 120));
  const quiz = await loadQuiz(id, host.id);
  await saveQuiz(host.id, { ...quiz!, rounds });
  return json({ ok: true, id, count, errors });
});
