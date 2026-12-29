import { describe, expect, it } from "vitest";
import { computeScores, type AnswerRow, type Snapshot, type TeamRow } from "@/server/engine/scoring";
import { psmrRounds, psmrSettings } from "@/server/psmr";
import { assetStatus, makeQuestion, makeRound, QuizSchema, validateQuestion, defaultSettings } from "@/shared/quiz";
import { initialState } from "@/shared/game";

const team = (id: string): TeamRow => ({ id, name: id, avatar: "fatbike", joker_round_id: null, removed: false, created_at: 0 }) as any;
let n = 0;
const ans = (team_id: string, question_id: string, payload: any, extra: Partial<AnswerRow> = {}): AnswerRow => ({
  id: `a${n++}`, team_id, question_id, attempt: 1, payload, submitted_at: 0, response_ms: 1000, auto_result: "review", auto_score: 0, manual_result: null, manual_score: null, funny: false, ...extra,
});

describe("PSMR-quizinhoud", () => {
  const rounds = psmrRounds();
  it("heeft 8 rondes, 62 onderdelen en maximaal 68 punten", () => {
    expect(rounds).toHaveLength(8);
    const qs = rounds.flatMap((r) => r.questions);
    expect(qs).toHaveLength(62);
    expect(rounds.slice(0, 7).every((r) => r.questions.length === 8)).toBe(true);
    expect(rounds[7].questions).toHaveLength(6);
    expect(qs.reduce((s, q) => s + q.points, 0)).toBe(68);
  });
  it("is een geldige quiz zonder validatiefouten en zonder inzetvragen", () => {
    const quiz = QuizSchema.parse({ id: crypto.randomUUID(), title: "T", description: "", settings: psmrSettings(), rounds, status: "draft" });
    for (const r of quiz.rounds) for (const q of r.questions) {
      expect(validateQuestion(q).filter((e) => !/video/i.test(e)), q.text).toEqual([]);
      expect(q.special).not.toBe("wager");
    }
  });
  it("video- en AI-beeldvragen staan op ‘ontbreekt’ zolang er geen media is", () => {
    expect(rounds[1].questions.every((q) => assetStatus(q) === "missing" || assetStatus(q) === "check")).toBe(true);
    expect(rounds[3].questions.every((q) => assetStatus(q) === "missing" && q.meta.prompt.length > 50)).toBe(true);
  });
  it("beslissingsvraag: seconden in een jaar", () => {
    expect(psmrSettings().tiebreakers[0].value).toBe(31536000);
    expect(psmrSettings().secretFromRound).toBe(8);
  });
});

describe("challenge-score", () => {
  const ch = makeQuestion("challenge", { text: "Test" });
  const r = makeRound({ title: "R", questions: [ch] });
  const snapshot: Snapshot = { quiz: { id: "q", title: "T", description: "", settings: defaultSettings() }, rounds: [r] };
  const state = initialState();
  state.revealed = [ch.id];
  it("+2 geslaagd, −1 mislukt, 0 overgeslagen, open oordeel telt niet", () => {
    const answers = [
      ans("t1", ch.id, { join: true }, { manual_result: "correct", manual_score: 1 }),
      ans("t2", ch.id, { join: true }, { manual_result: "incorrect", manual_score: 0 }),
      ans("t3", ch.id, { join: false }, { auto_result: "none" }),
      ans("t4", ch.id, { join: true }),
    ];
    const t = computeScores({ snapshot, state, teams: ["t1", "t2", "t3", "t4"].map(team), answers, adjustments: [], publicOnly: true });
    expect(t.totals).toEqual({ t1: 2, t2: -1, t3: 0, t4: 0 });
  });
});
