import crypto from "node:crypto";
import { q, q1, tx } from "./db";
import { QuizSchema, QuizSettings, normalizeQuestion, newId, type Quiz, type Question, type Round } from "@/shared/quiz";
import { initialState } from "@/shared/game";
import type { Snapshot } from "./engine/scoring";

export async function listQuizzes(hostId: string) {
  return q(
    `SELECT z.id, z.title, z.description, z.status, z.is_demo, z.updated_at, z.created_at, z.settings->>'edition' AS edition,
            (SELECT count(*) FROM rounds r WHERE r.quiz_id = z.id)::int AS rounds,
            (SELECT count(*) FROM questions x JOIN rounds r ON r.id = x.round_id WHERE r.quiz_id = z.id)::int AS questions,
            (SELECT count(*) FROM sessions s WHERE s.quiz_id = z.id AND NOT s.is_test)::int AS plays
       FROM quizzes z WHERE z.host_id = $1 ORDER BY z.updated_at DESC`,
    [hostId],
  );
}

export async function loadQuiz(id: string, hostId: string): Promise<Quiz | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const z = await q1(`SELECT * FROM quizzes WHERE id = $1 AND host_id = $2`, [id, hostId]);
  if (!z) return null;
  const rounds = await q(`SELECT * FROM rounds WHERE quiz_id = $1 ORDER BY position`, [id]);
  const questions = await q(`SELECT x.* FROM questions x JOIN rounds r ON r.id = x.round_id WHERE r.quiz_id = $1 ORDER BY x.position`, [id]);
  const quiz = {
    id: z.id,
    title: z.title,
    description: z.description,
    status: z.status,
    settings: z.settings,
    rounds: rounds.map((r) => ({
      ...r.settings,
      id: r.id,
      title: r.title,
      description: r.description,
      questions: questions
        .filter((x) => x.round_id === r.id)
        .map((x) => ({ ...x.content, id: x.id, type: x.type, notes: x.host_notes, solution: x.solution })),
    })),
  };
  return QuizSchema.parse(quiz);
}

export async function createQuiz(hostId: string, title: string, description = "", opts: { demo?: boolean } = {}) {
  const id = crypto.randomUUID();
  await q(`INSERT INTO quizzes(id, host_id, title, description, settings, is_demo) VALUES ($1,$2,$3,$4,$5,$6)`, [
    id,
    hostId,
    title,
    description,
    JSON.stringify(QuizSettings.parse({})),
    !!opts.demo,
  ]);
  return id;
}

function splitQuestion(x: Question) {
  const n = normalizeQuestion(x);
  const { id, type, notes, solution, ...content } = n;
  return { id, type, notes, solution, content };
}

export async function saveQuiz(hostId: string, input: unknown) {
  const quiz = QuizSchema.parse(input);
  return tx(async (c) => {
    const own = await c.query(`SELECT id FROM quizzes WHERE id = $1 AND host_id = $2 FOR UPDATE`, [quiz.id, hostId]);
    if (!own.rowCount) throw new Error("NOT_FOUND");
    await c.query(`UPDATE quizzes SET title = $2, description = $3, settings = $4, status = $5, updated_at = now() WHERE id = $1`, [
      quiz.id,
      quiz.title,
      quiz.description,
      JSON.stringify(quiz.settings),
      quiz.status,
    ]);
    const roundIds = quiz.rounds.map((r) => r.id);
    const qIds = quiz.rounds.flatMap((r) => r.questions.map((x) => x.id));
    // ids die bij een andere quiz horen weigeren
    const clash = await c.query(
      `SELECT id FROM rounds WHERE id = ANY($1) AND quiz_id <> $2 UNION ALL SELECT x.id FROM questions x JOIN rounds r ON r.id = x.round_id WHERE x.id = ANY($3) AND r.quiz_id <> $2`,
      [roundIds, quiz.id, qIds],
    );
    if (clash.rowCount) throw new Error("ID_CLASH");
    await c.query(`DELETE FROM questions WHERE round_id IN (SELECT id FROM rounds WHERE quiz_id = $1) AND NOT (id = ANY($2))`, [quiz.id, qIds]);
    for (let ri = 0; ri < quiz.rounds.length; ri++) {
      const r = quiz.rounds[ri];
      const { id, title, description, questions, ...settings } = r;
      await c.query(
        `INSERT INTO rounds(id, quiz_id, position, title, description, settings) VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (id) DO UPDATE SET position = EXCLUDED.position, title = EXCLUDED.title, description = EXCLUDED.description, settings = EXCLUDED.settings`,
        [id, quiz.id, ri, title, description, JSON.stringify(settings)],
      );
    }
    for (let ri = 0; ri < quiz.rounds.length; ri++) {
      const r = quiz.rounds[ri];
      for (let qi = 0; qi < r.questions.length; qi++) {
        const s = splitQuestion(r.questions[qi]);
        await c.query(
          `INSERT INTO questions(id, round_id, position, type, content, solution, host_notes) VALUES ($1,$2,$3,$4,$5,$6,$7)
           ON CONFLICT (id) DO UPDATE SET round_id = EXCLUDED.round_id, position = EXCLUDED.position, type = EXCLUDED.type,
             content = EXCLUDED.content, solution = EXCLUDED.solution, host_notes = EXCLUDED.host_notes`,
          [s.id, r.id, qi, s.type, JSON.stringify(s.content), JSON.stringify(s.solution), s.notes],
        );
      }
    }
    await c.query(`DELETE FROM rounds WHERE quiz_id = $1 AND NOT (id = ANY($2))`, [quiz.id, roundIds]);
    return { ok: true, updatedAt: new Date().toISOString() };
  });
}

/** Nieuwe ids voor alle rondes en vragen (dupliceren / importeren) */
export function reId(quiz: Omit<Quiz, "id"> & { id?: string }, newQuizId: string): Quiz {
  return QuizSchema.parse({
    ...quiz,
    id: newQuizId,
    rounds: quiz.rounds.map((r: Round) => ({
      ...r,
      id: newId("r"),
      questions: r.questions.map((x: Question) => ({ ...x, id: newId("q") })),
    })),
  });
}

export async function duplicateQuiz(hostId: string, id: string) {
  const quiz = await loadQuiz(id, hostId);
  if (!quiz) return null;
  const newIdv = await createQuiz(hostId, `${quiz.title} (kopie)`, quiz.description);
  await saveQuiz(hostId, reId({ ...quiz, title: `${quiz.title} (kopie)`, status: "draft" }, newIdv));
  return newIdv;
}

export async function deleteQuiz(hostId: string, id: string) {
  const rows = await q(`DELETE FROM quizzes WHERE id = $1 AND host_id = $2 RETURNING id`, [id, hostId]);
  return rows.length > 0;
}

async function uniqueCode(): Promise<string> {
  for (let i = 0; i < 50; i++) {
    const code = String(crypto.randomInt(100000, 1000000));
    const exists = await q1(`SELECT 1 FROM sessions WHERE code = $1 AND (status = 'live' OR finished_at > now() - interval '12 hours')`, [code]);
    if (!exists) return code;
  }
  throw new Error("Kon geen unieke spelcode maken.");
}

/** Start een live spelsessie met een vaste kopie van de quizinhoud */
export async function createSession(hostId: string, quizId: string, opts: { test?: boolean } = {}) {
  const quiz = await loadQuiz(quizId, hostId);
  if (!quiz) return null;
  const snapshot: Snapshot = {
    quiz: { id: quiz.id, title: quiz.title, description: quiz.description, settings: quiz.settings },
    rounds: quiz.rounds
      .map((r) => ({ ...r, questions: r.questions.filter((x) => !x.meta?.disabled).map(normalizeQuestion) }))
      .filter((r) => r.questions.length > 0),
  };
  const id = crypto.randomUUID();
  const code = await uniqueCode();
  const displayKey = crypto.randomBytes(12).toString("base64url");
  await q(`INSERT INTO sessions(id, quiz_id, host_id, code, display_key, title, is_test, snapshot, state) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`, [
    id,
    quiz.id,
    hostId,
    code,
    displayKey,
    quiz.title,
    !!opts.test,
    JSON.stringify(snapshot),
    JSON.stringify(initialState()),
  ]);
  return { id, code, displayKey };
}

export async function listSessions(hostId: string) {
  return q(
    `SELECT s.id, s.code, s.title, s.status, s.is_test, s.created_at, s.finished_at, s.quiz_id, s.display_key, s.snapshot->'quiz'->'settings'->>'edition' AS edition,
            s.state->>'phase' AS phase,
            (SELECT count(*) FROM teams t WHERE t.session_id = s.id AND NOT t.removed)::int AS teams
       FROM sessions s WHERE s.host_id = $1 AND s.status <> 'archived' ORDER BY s.created_at DESC LIMIT 100`,
    [hostId],
  );
}

/** taal en editie van een (lopende) sessie op spelcode, voor de eerste weergave van scherm en telefoon */
export async function sessionLocale(code: string): Promise<{ lang: "nl" | "en"; edition: "psmr" | "bologna" }> {
  const row = await q1<{ lang: string | null; edition: string | null }>(
    `SELECT snapshot->'quiz'->'settings'->>'language' AS lang, snapshot->'quiz'->'settings'->>'edition' AS edition
       FROM sessions WHERE code = $1 AND status <> 'archived' ORDER BY created_at DESC LIMIT 1`,
    [code],
  ).catch(() => null);
  return { lang: row?.lang === "en" ? "en" : "nl", edition: row?.edition === "bologna" ? "bologna" : "psmr" };
}
