import { resultsCsv, resultsWorkbook } from "@/server/results";
import { handle, requireHost } from "@/server/http";
import { ownedEngine } from "@/server/session-access";

export const GET = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const host = await requireHost();
  const { id } = await ctx.params;
  const e = await ownedEngine(id, host.id);
  const base = `uitslag-${e.code}`;
  if (new URL(req.url).searchParams.get("format") === "csv") {
    return new Response(resultsCsv(e), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${base}.csv"` } });
  }
  const buf = await resultsWorkbook(e);
  return new Response(new Uint8Array(buf), {
    headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": `attachment; filename="${base}.xlsx"` },
  });
});
