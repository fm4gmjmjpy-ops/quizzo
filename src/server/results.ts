import ExcelJS from "exceljs";
import type { GameEngine } from "./engine/engine";
import { describeAnswer } from "./engine/describe";
import { displayAnswerOf, QUESTION_TYPE_LABELS } from "@/shared/quiz";
import { toCsv } from "./spreadsheet";

export function buildResults(e: GameEngine) {
  const full = e.scores(false);
  const ranked = e.ranking(false);
  const teams = e.activeTeams();
  const name = (id: string) => e.teams.get(id)?.name ?? "?";
  const rounds = e.snapshot.rounds.map((r, ri) => {
    const best = Math.max(0, ...teams.map((t) => full.perRound[t.id]?.[r.id] ?? 0));
    const questions = r.questions.map((x, qi) => {
      const answers = e.currentAnswers(x.id);
      const scored = full.perQuestion[x.id] ?? {};
      const correct = Object.values(scored).filter((s) => s.status === "correct").length;
      return {
        id: x.id,
        number: qi + 1,
        text: x.text,
        type: QUESTION_TYPE_LABELS[x.type],
        answer: displayAnswerOf(x),
        answers: answers.length,
        correct,
        pct: answers.length ? Math.round((correct / answers.length) * 100) : null,
        invalidated: e.state.invalidated.includes(x.id),
        skipped: e.state.skipped.includes(x.id),
        played: e.state.closed.includes(x.id),
        rows: answers.map((a) => ({
          team: name(a.team_id),
          text: describeAnswer(x, a.payload),
          status: scored[a.team_id]?.status ?? "none",
          points: scored[a.team_id]?.points ?? 0,
          responseMs: a.response_ms,
          funny: a.funny,
        })),
      };
    });
    const played = questions.filter((x) => x.answers > 0 && !x.invalidated);
    return {
      id: r.id,
      number: ri + 1,
      title: r.title,
      tiebreak: !!r.tiebreak,
      bestTeams: best > 0 ? teams.filter((t) => (full.perRound[t.id]?.[r.id] ?? 0) === best).map((t) => t.name) : [],
      bestPoints: best,
      pct: played.length ? Math.round(played.reduce((n, x) => n + (x.pct ?? 0), 0) / played.length) : null,
      questions,
    };
  });
  const allQ = rounds.flatMap((r) => (r.tiebreak ? [] : r.questions.filter((x) => x.answers > 0 && !x.invalidated)));
  const hardest = [...allQ].sort((a, b) => (a.pct ?? 0) - (b.pct ?? 0))[0] ?? null;
  const easiest = [...allQ].sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0))[0] ?? null;
  return {
    session: { id: e.id, code: e.code, title: e.snapshot.quiz.title, phase: e.state.phase, startedAt: e.state.startedAt, finishedAt: e.state.finishedAt, isTest: e.isTest, quizId: e.quizId },
    leaderboard: ranked.map((r) => ({
      rank: r.rank,
      team: name(r.teamId),
      avatar: e.teams.get(r.teamId)?.avatar,
      total: r.total,
      perRound: e.snapshot.rounds.map((x) => full.perRound[r.teamId]?.[x.id] ?? 0),
    })),
    rounds,
    adjustments: e.adjustments.filter((a) => !a.revoked).map((a) => ({ team: name(a.team_id), points: a.points, reason: a.reason, at: a.created_at })),
    hardest,
    easiest,
    totals: {
      teams: teams.length,
      answers: allQ.reduce((n, x) => n + x.answers, 0),
      pct: allQ.length ? Math.round(allQ.reduce((n, x) => n + (x.pct ?? 0), 0) / allQ.length) : null,
    },
    wrapped: e.wrapped(),
  };
}

export async function resultsWorkbook(e: GameEngine) {
  const r = buildResults(e);
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Eindstand");
  ws.columns = [
    { header: "Positie", key: "rank", width: 8 },
    { header: "Team", key: "team", width: 28 },
    { header: "Totaal", key: "total", width: 10 },
    ...e.snapshot.rounds.map((x, i) => ({ header: x.title || `Ronde ${i + 1}`, key: "r" + i, width: 16 })),
  ];
  ws.getRow(1).font = { bold: true };
  for (const row of r.leaderboard) ws.addRow({ rank: row.rank, team: row.team, total: row.total, ...Object.fromEntries(row.perRound.map((p, i) => ["r" + i, p])) });
  const qs = wb.addWorksheet("Vragen");
  qs.columns = [
    { header: "Ronde", key: "round", width: 22 },
    { header: "Nr", key: "n", width: 5 },
    { header: "Vraag", key: "text", width: 50 },
    { header: "Juiste antwoord", key: "answer", width: 30 },
    { header: "Antwoorden", key: "answers", width: 11 },
    { header: "Goed", key: "correct", width: 8 },
    { header: "% goed", key: "pct", width: 8 },
  ];
  qs.getRow(1).font = { bold: true };
  for (const rd of r.rounds) for (const x of rd.questions) qs.addRow({ round: rd.title, n: x.number, text: x.text, answer: x.answer, answers: x.answers, correct: x.correct, pct: x.pct ?? "" });
  const as = wb.addWorksheet("Alle antwoorden");
  as.columns = [
    { header: "Ronde", key: "round", width: 22 },
    { header: "Nr", key: "n", width: 5 },
    { header: "Vraag", key: "q", width: 40 },
    { header: "Team", key: "team", width: 24 },
    { header: "Antwoord", key: "text", width: 36 },
    { header: "Beoordeling", key: "status", width: 12 },
    { header: "Punten", key: "points", width: 8 },
    { header: "Antwoordtijd (s)", key: "t", width: 14 },
  ];
  as.getRow(1).font = { bold: true };
  const nl: Record<string, string> = { correct: "goed", incorrect: "fout", partial: "deels", review: "controleren", none: "—" };
  for (const rd of r.rounds) for (const x of rd.questions) for (const a of x.rows)
    as.addRow({ round: rd.title, n: x.number, q: x.text, team: a.team, text: a.text, status: nl[a.status] ?? a.status, points: a.points, t: a.responseMs == null ? "" : Math.round(a.responseMs / 100) / 10 });
  if (r.adjustments.length) {
    const adj = wb.addWorksheet("Correcties");
    adj.columns = [
      { header: "Team", key: "team", width: 24 },
      { header: "Punten", key: "points", width: 8 },
      { header: "Reden", key: "reason", width: 50 },
    ];
    for (const a of r.adjustments) adj.addRow(a);
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export function resultsCsv(e: GameEngine) {
  const r = buildResults(e);
  const rows = [["Positie", "Team", "Totaal", ...e.snapshot.rounds.map((x) => x.title)]];
  for (const row of r.leaderboard) rows.push([String(row.rank), row.team, String(row.total), ...row.perRound.map(String)]);
  return toCsv(rows);
}
