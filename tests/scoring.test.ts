import { describe, expect, it } from "vitest";
import { autoJudge, computeScores, rankTeams, type AnswerRow, type Snapshot, type TeamRow } from "@/server/engine/scoring";
import { defaultSettings, makeQuestion, makeRound } from "@/shared/quiz";
import { canTransition, initialState } from "@/shared/game";

const mc = makeQuestion("mc", { text: "Hoofdstad van Australië?" });
mc.options = mc.options.map((o, i) => ({ ...o, text: ["Sydney", "Canberra", "Melbourne", "Perth"][i] }));
mc.solution.correct = [mc.options[1].id];

describe("autoJudge", () => {
  it("meerkeuze goed en fout", () => {
    expect(autoJudge(mc, { choice: [mc.options[1].id] }).result).toBe("correct");
    expect(autoJudge(mc, { choice: [mc.options[0].id] }).result).toBe("incorrect");
    expect(autoJudge(mc, {}).result).toBe("incorrect");
  });
  it("meerdere correcte opties: alles goed nodig, deels alleen als ingeschakeld", () => {
    const q = makeQuestion("mc");
    q.solution.correct = [q.options[0].id, q.options[1].id];
    expect(autoJudge(q, { choice: [q.options[1].id, q.options[0].id] }).result).toBe("correct");
    expect(autoJudge(q, { choice: [q.options[0].id] }).result).toBe("incorrect");
    q.partial = true;
    expect(autoJudge(q, { choice: [q.options[0].id] })).toMatchObject({ result: "partial", score: 0.5 });
    expect(autoJudge(q, { choice: [q.options[0].id, q.options[2].id] }).result).toBe("incorrect");
  });
  it("getal met tolerantie en komma", () => {
    const q = makeQuestion("number");
    q.solution.value = 12;
    q.solution.tolerance = 0;
    expect(autoJudge(q, { value: "12" }).result).toBe("correct");
    expect(autoJudge(q, { value: "12,0" }).result).toBe("correct");
    expect(autoJudge(q, { value: "13" }).result).toBe("incorrect");
    q.solution.tolerance = 1;
    expect(autoJudge(q, { value: "13" }).result).toBe("correct");
  });
  it("open vraag met typefout gaat naar de quizmaster", () => {
    const q = makeQuestion("open");
    q.solution.accepted = ["Washington"];
    expect(autoJudge(q, { text: "washington" }).result).toBe("correct");
    expect(autoJudge(q, { text: "Washingtn" }).result).toBe("review");
  });
  it("volgorde: alleen helemaal goed, tenzij deelpunten aan", () => {
    const q = makeQuestion("order");
    const ids = q.items.map((i) => i.id);
    expect(autoJudge(q, { order: ids }).result).toBe("correct");
    const swapped = [ids[1], ids[0], ids[2], ids[3]];
    expect(autoJudge(q, { order: swapped }).result).toBe("incorrect");
    q.partial = true;
    expect(autoJudge(q, { order: swapped })).toMatchObject({ result: "partial", score: 0.5 });
  });
  it("lijstvraag telt geen dubbele antwoorden", () => {
    const q = makeQuestion("list", { listCount: 3, partial: true });
    q.solution.accepted = ["rood", "wit", "blauw"];
    expect(autoJudge(q, { items: ["rood", "wit", "blauw"] }).result).toBe("correct");
    expect(autoJudge(q, { items: ["rood", "rood", "Rood"] })).toMatchObject({ result: "partial", score: 0.33 });
  });
  it("kaartvraag binnen de straal", () => {
    const q = makeQuestion("map");
    q.solution.point = { x: 50, y: 30, radius: 5 };
    expect(autoJudge(q, { x: 52, y: 31 }).result).toBe("correct");
    expect(autoJudge(q, { x: 70, y: 30 }).result).toBe("incorrect");
  });
});

/* ---------------- puntentelling ---------------- */

const team = (id: string, name: string, extra: Partial<TeamRow> = {}): TeamRow => ({ id, name, avatar: "rocket", joker_round_id: null, removed: false, created_at: 0, photo_media_id: null, ...extra });
let n = 0;
const answer = (team_id: string, question_id: string, auto_result: AnswerRow["auto_result"], extra: Partial<AnswerRow> = {}): AnswerRow => ({
  id: `a${++n}`,
  team_id,
  question_id,
  attempt: 1,
  payload: {},
  submitted_at: 0,
  response_ms: 1000,
  auto_result,
  auto_score: auto_result === "correct" ? 1 : 0,
  manual_result: null,
  manual_score: null,
  funny: false,
  ...extra,
});

function setup() {
  const q1 = makeQuestion("mc");
  const q2 = makeQuestion("open");
  const q3 = makeQuestion("estimate");
  q3.solution.value = 100;
  const r1 = makeRound({ title: "Ronde 1", questions: [q1, q2, q3] });
  const snapshot: Snapshot = { quiz: { id: "quiz", title: "T", description: "", settings: defaultSettings() }, rounds: [r1] };
  const state = initialState();
  state.revealed = [q1.id, q2.id, q3.id];
  return { q1, q2, q3, r1, snapshot, state };
}

describe("computeScores", () => {
  it("standaard 1 punt per goed antwoord, geen snelheidsbonus", () => {
    const { q1, snapshot, state } = setup();
    const teams = [team("t1", "Alfa"), team("t2", "Beta")];
    const answers = [answer("t1", q1.id, "correct", { response_ms: 500 }), answer("t2", q1.id, "correct", { response_ms: 19000 })];
    const t = computeScores({ snapshot, state, teams, answers, adjustments: [], publicOnly: true });
    expect(t.totals).toEqual({ t1: 1, t2: 1 });
  });

  it("handmatig beoordelen geeft nooit dubbele punten en alleen de huidige poging telt", () => {
    const { q2, snapshot, state } = setup();
    const teams = [team("t1", "Alfa")];
    const answers = [
      answer("t1", q2.id, "review", { manual_result: "correct" }),
      answer("t1", q2.id, "correct", { attempt: 2 }), // oude/andere poging
    ];
    const t = computeScores({ snapshot, state, teams, answers, adjustments: [], publicOnly: true });
    expect(t.totals.t1).toBe(1);
  });

  it("onbeoordeelde antwoorden staan als 'te beoordelen' en tellen niet", () => {
    const { q2, snapshot, state } = setup();
    const t = computeScores({ snapshot, state, teams: [team("t1", "A")], answers: [answer("t1", q2.id, "review")], adjustments: [], publicOnly: true });
    expect(t.totals.t1).toBe(0);
    expect(t.pending).toHaveLength(1);
  });

  it("niet-onthulde vragen tellen niet in de publieke stand", () => {
    const { q1, snapshot, state } = setup();
    state.revealed = [];
    const input = { snapshot, state, teams: [team("t1", "A")], answers: [answer("t1", q1.id, "correct")], adjustments: [] };
    expect(computeScores({ ...input, publicOnly: true }).totals.t1).toBe(0);
    expect(computeScores({ ...input, publicOnly: false }).totals.t1).toBe(1);
  });

  it("schatting: dichtstbijzijnde teams winnen, gelijke afstand delen", () => {
    const { q3, snapshot, state } = setup();
    const teams = [team("t1", "A"), team("t2", "B"), team("t3", "C")];
    const answers = [answer("t1", q3.id, "none", { payload: { value: "90" } }), answer("t2", q3.id, "none", { payload: { value: "110" } }), answer("t3", q3.id, "none", { payload: { value: "150" } })];
    const t = computeScores({ snapshot, state, teams, answers, adjustments: [], publicOnly: true });
    expect(t.totals).toEqual({ t1: 1, t2: 1, t3: 0 });
  });

  it("ongeldige vraag levert niemand punten op", () => {
    const { q1, snapshot, state } = setup();
    state.invalidated = [q1.id];
    const t = computeScores({ snapshot, state, teams: [team("t1", "A")], answers: [answer("t1", q1.id, "correct")], adjustments: [], publicOnly: true });
    expect(t.totals.t1).toBe(0);
  });

  it("joker en bomvraag stapelen niet: maximaal ×2", () => {
    const { q1, r1, snapshot, state } = setup();
    q1.special = "bomb";
    const t = computeScores({ snapshot, state, teams: [team("t1", "A", { joker_round_id: r1.id })], answers: [answer("t1", q1.id, "correct")], adjustments: [], publicOnly: true });
    expect(t.totals.t1).toBe(2);
  });

  it("correcties tellen mee, ingetrokken correcties niet", () => {
    const { snapshot, state } = setup();
    const adjustments = [
      { id: "c1", team_id: "t1", round_id: null, points: 2, reason: "Bonus", revoked: false, created_at: 0 },
      { id: "c2", team_id: "t1", round_id: null, points: -5, reason: "Fout", revoked: true, created_at: 0 },
    ];
    const t = computeScores({ snapshot, state, teams: [team("t1", "A")], answers: [], adjustments, publicOnly: true });
    expect(t.totals.t1).toBe(2);
  });

  it("verwijderde teams tellen niet mee", () => {
    const { q1, snapshot, state } = setup();
    const t = computeScores({ snapshot, state, teams: [team("t1", "A", { removed: true })], answers: [answer("t1", q1.id, "correct")], adjustments: [], publicOnly: true });
    expect(t.totals.t1).toBeUndefined();
  });
});

describe("rankTeams", () => {
  it("gelijke scores delen een plek (1, 1, 3) en snelheid beslist niet", () => {
    const { q1, snapshot, state } = setup();
    const teams = [team("t1", "Zeta"), team("t2", "Alfa"), team("t3", "Beta")];
    const answers = [answer("t1", q1.id, "correct", { response_ms: 100 }), answer("t2", q1.id, "correct", { response_ms: 9000 })];
    const table = computeScores({ snapshot, state, teams, answers, adjustments: [], publicOnly: true });
    const ranked = rankTeams(teams, table);
    expect(ranked.map((r) => [r.teamId, r.rank])).toEqual([
      ["t2", 1],
      ["t1", 1],
      ["t3", 3],
    ]);
  });
  it("een beslissingsvraag scheidt alleen de gelijke teams", () => {
    const table = { totals: { a: 5, b: 5, c: 3 }, perRound: {}, perQuestion: {}, pending: [], tiebreak: { a: [7], b: [2], c: [] }, order: [] };
    const ranked = rankTeams([team("a", "A"), team("b", "B"), team("c", "C")], table);
    expect(ranked.map((r) => [r.teamId, r.rank])).toEqual([
      ["b", 1],
      ["a", 2],
      ["c", 3],
    ]);
  });
});

describe("spelverloop", () => {
  it("staat geen onlogische overgangen toe", () => {
    expect(canTransition("LOBBY", "QUESTION_ACTIVE")).toBe(false); // nooit een vraag openen zonder voorbeeld
    expect(canTransition("WRAPPED", "QUESTION_ACTIVE")).toBe(false);
    expect(canTransition("COUNTDOWN", "ANSWER_REVEAL")).toBe(false); // niet onthullen voordat de vraag liep
    expect(canTransition("QUESTION_ACTIVE", "QUESTION_CLOSED")).toBe(true);
  });
});
