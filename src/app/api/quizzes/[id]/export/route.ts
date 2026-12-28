import { loadQuiz } from "@/server/quizzes";
import { quizToCsv, quizToWorkbook } from "@/server/spreadsheet";
import { handle, HttpError, requireHost } from "@/server/http";

const safeName = (s: string) => s.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-").slice(0, 60) || "quiz";

export const GET = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const host = await requireHost();
  const { id } = await ctx.params;
  const quiz = await loadQuiz(id, host.id);
  if (!quiz) throw new HttpError(404, "Quiz niet gevonden.");
  const format = new URL(req.url).searchParams.get("format") ?? "xlsx";
  const base = safeName(quiz.title);
  if (format === "json") {
    return new Response(JSON.stringify({ quizzo: 1, exportedAt: new Date().toISOString(), quiz }, null, 2), {
      headers: { "content-type": "application/json", "content-disposition": `attachment; filename="${base}.quizzo.json"` },
    });
  }
  if (format === "csv") {
    return new Response(quizToCsv(quiz), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${base}.csv"` } });
  }
  const buf = await quizToWorkbook(quiz);
  return new Response(new Uint8Array(buf), {
    headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": `attachment; filename="${base}.xlsx"` },
  });
});
