import { quizToCsv, quizToWorkbook, templateRounds } from "@/server/spreadsheet";

export async function GET(req: Request) {
  const rounds = templateRounds();
  if (new URL(req.url).searchParams.get("format") === "csv") {
    return new Response(quizToCsv({ rounds }), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="quizzo-importsjabloon.csv"` } });
  }
  const buf = await quizToWorkbook({ title: "Sjabloon", rounds });
  return new Response(new Uint8Array(buf), {
    headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": `attachment; filename="quizzo-importsjabloon.xlsx"` },
  });
}
