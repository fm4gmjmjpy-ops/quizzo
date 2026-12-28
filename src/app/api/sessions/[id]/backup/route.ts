import { q } from "@/server/db";
import { handle, requireHost } from "@/server/http";
import { ownedEngine } from "@/server/session-access";

/** Volledige reservekopie: quizinhoud (snapshot), spelstatus, teams, antwoorden, beoordelingen en correcties */
export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const host = await requireHost();
  const { id } = await ctx.params;
  const e = await ownedEngine(id, host.id);
  await e.saveNow();
  const judgements = await q(`SELECT answer_id, prev_result, new_result, new_score, created_at FROM judgements WHERE session_id = $1 ORDER BY id`, [id]);
  const events = await q(`SELECT kind, data, created_at FROM session_events WHERE session_id = $1 ORDER BY id`, [id]);
  const body = {
    quizzo: 1,
    type: "session-backup",
    exportedAt: new Date().toISOString(),
    quiz: { title: e.snapshot.quiz.title, description: e.snapshot.quiz.description, settings: e.snapshot.quiz.settings, rounds: e.snapshot.rounds.filter((r) => !r.tiebreak), status: "draft" },
    session: { id: e.id, code: e.code, state: e.state },
    teams: [...e.teams.values()].map(({ token_hash, ...t }) => t),
    answers: e.answers,
    adjustments: e.adjustments,
    judgements,
    events,
  };
  return new Response(JSON.stringify(body, null, 2), {
    headers: { "content-type": "application/json", "content-disposition": `attachment; filename="quizzo-backup-${e.code}.json"` },
  });
});
