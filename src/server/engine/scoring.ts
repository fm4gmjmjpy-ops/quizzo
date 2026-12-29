import { matchOpenAnswer, normalizeText, parseNumber } from "@/shared/normalize";
import type { Question, Round, QuizSettings } from "@/shared/quiz";
import type { GameState } from "@/shared/game";

export interface SnapshotRound extends Round {
  tiebreak?: boolean;
  /** beslissingsvraag: alleen deze teams */
  eligible?: string[];
}

export interface Snapshot {
  quiz: { id: string | null; title: string; description: string; settings: QuizSettings };
  rounds: SnapshotRound[];
}

export interface AnswerRow {
  id: string;
  team_id: string;
  question_id: string;
  attempt: number;
  payload: any;
  submitted_at: number; // epoch ms
  response_ms: number | null;
  auto_result: "correct" | "incorrect" | "review" | "partial" | "none";
  auto_score: number;
  manual_result: "correct" | "incorrect" | "partial" | null;
  manual_score: number | null;
  funny: boolean;
}

export interface TeamRow {
  id: string;
  name: string;
  avatar: string;
  joker_round_id: string | null;
  removed: boolean;
  created_at: number;
  photo_media_id: string | null;
}

export interface AdjustmentRow {
  id: string;
  team_id: string;
  round_id: string | null;
  points: number;
  reason: string;
  revoked: boolean;
  created_at: number;
}

/* ------------------------------------------------------------------ */
/* Automatisch beoordelen                                              */
/* ------------------------------------------------------------------ */

export interface AutoJudgement {
  result: AnswerRow["auto_result"];
  score: number; // 0..1
  hint?: string;
}

function sameSet(a: string[], b: string[]) {
  if (a.length !== b.length) return false;
  const sb = new Set(b);
  return a.every((x) => sb.has(x));
}

export function autoJudge(q: Question, payload: any): AutoJudgement {
  const s = q.solution;
  switch (q.type) {
    case "mc":
    case "truefalse":
    case "higherlower": {
      const choice: string[] = Array.isArray(payload?.choice) ? payload.choice : [];
      if (!choice.length) return { result: "incorrect", score: 0 };
      if (sameSet(choice, s.correct)) return { result: "correct", score: 1 };
      if (q.partial && s.correct.length > 1) {
        const good = choice.filter((c) => s.correct.includes(c)).length;
        const bad = choice.length - good;
        const frac = Math.max(0, (good - bad) / s.correct.length);
        if (frac > 0) return { result: "partial", score: round2(frac) };
      }
      return { result: "incorrect", score: 0 };
    }
    case "open": {
      const m = matchOpenAnswer(String(payload?.text ?? ""), s.accepted);
      if (m.result === "correct") return { result: "correct", score: 1 };
      if (m.result === "review") return { result: "review", score: 0, hint: m.closest };
      return { result: "incorrect", score: 0 };
    }
    case "number": {
      const v = parseNumber(payload?.value);
      if (v === null || s.value === null) return { result: "incorrect", score: 0 };
      return Math.abs(v - s.value) <= s.tolerance + 1e-9 ? { result: "correct", score: 1 } : { result: "incorrect", score: 0 };
    }
    case "estimate":
      return { result: "none", score: 0 };
    case "order": {
      const order: string[] = Array.isArray(payload?.order) ? payload.order : [];
      const correct = s.order.length ? s.order : q.items.map((i) => i.id);
      if (order.length === correct.length && order.every((id, i) => id === correct[i])) return { result: "correct", score: 1 };
      if (q.partial) {
        const hits = order.filter((id, i) => id === correct[i]).length;
        if (hits > 0) return { result: "partial", score: round2(hits / correct.length) };
      }
      return { result: "incorrect", score: 0 };
    }
    case "list": {
      const items: string[] = Array.isArray(payload?.items) ? payload.items.map((x: unknown) => String(x ?? "")) : [];
      const slots = s.accepted.filter((a) => a.trim()).map((a) => a.split("|").map((v) => v.trim()).filter(Boolean));
      const needed = Math.min(q.listCount, slots.length) || q.listCount;
      const used = new Set<number>();
      const seen = new Set<string>();
      let exact = 0;
      let fuzzy = 0;
      for (const it of items) {
        const norm = normalizeText(it);
        if (!norm || seen.has(norm)) continue;
        seen.add(norm);
        let matched = false;
        for (let i = 0; i < slots.length && !matched; i++) {
          if (used.has(i)) continue;
          const m = matchOpenAnswer(it, slots[i]);
          if (m.result === "correct") {
            used.add(i);
            exact++;
            matched = true;
          }
        }
        if (!matched) {
          for (let i = 0; i < slots.length; i++) {
            if (used.has(i)) continue;
            if (matchOpenAnswer(it, slots[i]).result === "review") {
              fuzzy++;
              break;
            }
          }
        }
      }
      const frac = Math.min(1, exact / needed);
      if (fuzzy > 0 && frac < 1) return { result: "review", score: q.partial ? round2(frac) : 0, hint: `${exact} goed, ${fuzzy} twijfel` };
      if (frac >= 1) return { result: "correct", score: 1 };
      if (q.partial && frac > 0) return { result: "partial", score: round2(frac) };
      return { result: "incorrect", score: 0 };
    }
    case "match": {
      const pairs: Record<string, string> = payload?.pairs && typeof payload.pairs === "object" ? payload.pairs : {};
      const total = q.items.length || 1;
      const hits = q.items.filter((l) => pairs[l.id] && pairs[l.id] === s.pairs[l.id]).length;
      if (hits === total) return { result: "correct", score: 1 };
      if (q.partial && hits > 0) return { result: "partial", score: round2(hits / total) };
      return { result: "incorrect", score: 0 };
    }
    case "map": {
      const x = Number(payload?.x);
      const y = Number(payload?.y);
      if (!s.point || !Number.isFinite(x) || !Number.isFinite(y)) return { result: "incorrect", score: 0 };
      const d = Math.hypot(x - s.point.x, y - s.point.y);
      return d <= s.point.radius ? { result: "correct", score: 1 } : { result: "incorrect", score: 0 };
    }
    case "buzzer":
      return { result: "review", score: 0 };
    case "challenge":
      return payload?.join ? { result: "review", score: 0 } : { result: "none", score: 0 };
  }
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

/** Afstand tot het correcte getal (schattingsvragen) */
export function estimateDistance(q: Question, payload: any): number | null {
  const v = parseNumber(payload?.value);
  if (v === null || q.solution.value === null) return null;
  return Math.abs(v - q.solution.value);
}

/* ------------------------------------------------------------------ */
/* Puntentelling                                                       */
/* ------------------------------------------------------------------ */

export type AnswerStatus = "correct" | "incorrect" | "partial" | "review" | "none";

export interface ScoredAnswer {
  answerId: string;
  teamId: string;
  questionId: string;
  roundId: string;
  status: AnswerStatus;
  fraction: number;
  points: number;
  reasons: string[];
}

export interface ScoreTable {
  totals: Record<string, number>;
  perRound: Record<string, Record<string, number>>; // team -> round -> points
  perQuestion: Record<string, Record<string, ScoredAnswer>>; // question -> team -> scored
  pending: { questionId: string; answerId: string; teamId: string }[];
  /** beslissingsvragen: per team een lijst afstanden in volgorde */
  tiebreak: Record<string, number[]>;
  /** volgorde van gespeelde vragen */
  order: string[];
}

export interface ScoreInput {
  snapshot: Snapshot;
  state: GameState;
  teams: TeamRow[];
  answers: AnswerRow[];
  adjustments: AdjustmentRow[];
  /** true = alleen onthulde vragen meetellen (publieke stand) */
  publicOnly: boolean;
}

export function questionIndex(snapshot: Snapshot) {
  const map = new Map<string, { q: Question; r: SnapshotRound; ri: number; qi: number }>();
  snapshot.rounds.forEach((r, ri) => r.questions.forEach((q, qi) => map.set(q.id, { q, r, ri, qi })));
  return map;
}

export function effectiveFraction(a: AnswerRow): { status: AnswerStatus; fraction: number } {
  if (a.manual_result) {
    const f = a.manual_score ?? (a.manual_result === "correct" ? 1 : 0);
    return { status: a.manual_result, fraction: clamp01(f) };
  }
  if (a.auto_result === "review") return { status: "review", fraction: 0 };
  if (a.auto_result === "none") return { status: "none", fraction: 0 };
  return { status: a.auto_result, fraction: clamp01(a.auto_score) };
}

function clamp01(n: number) {
  return Math.max(0, Math.min(1, Number(n) || 0));
}

export function computeScores(input: ScoreInput): ScoreTable {
  const { snapshot, state, teams, answers, adjustments, publicOnly } = input;
  const idx = questionIndex(snapshot);
  const active = teams.filter((t) => !t.removed);
  const teamById = new Map(active.map((t) => [t.id, t]));
  const revealed = new Set(state.revealed);
  const invalid = new Set(state.invalidated);
  const table: ScoreTable = { totals: {}, perRound: {}, perQuestion: {}, pending: [], tiebreak: {}, order: [] };
  for (const t of active) {
    table.totals[t.id] = 0;
    table.perRound[t.id] = {};
    table.tiebreak[t.id] = [];
  }

  // Groepeer antwoorden per vraag, alleen de huidige poging telt.
  const byQ = new Map<string, AnswerRow[]>();
  for (const a of answers) {
    if (!teamById.has(a.team_id)) continue;
    const meta = idx.get(a.question_id);
    if (!meta) continue;
    const attempt = state.attempts[a.question_id] ?? 1;
    if (a.attempt !== attempt) continue;
    if (!byQ.has(a.question_id)) byQ.set(a.question_id, []);
    byQ.get(a.question_id)!.push(a);
  }

  for (const r of snapshot.rounds) {
    for (const q of r.questions) {
      const list = byQ.get(q.id) ?? [];
      if (!list.length) continue;
      table.order.push(q.id);
      const counts = !publicOnly || revealed.has(q.id);
      const perTeam: Record<string, ScoredAnswer> = {};

      // Schattingsvraag: dichtstbijzijnde team(s) winnen
      let closest = new Set<string>();
      if (q.type === "estimate") {
        let best = Infinity;
        for (const a of list) {
          const d = estimateDistance(q, a.payload);
          if (d === null) continue;
          if (d < best - 1e-9) {
            best = d;
            closest = new Set([a.team_id]);
          } else if (Math.abs(d - best) <= 1e-9) closest.add(a.team_id);
        }
        if (r.tiebreak) {
          for (const a of list) {
            const d = estimateDistance(q, a.payload);
            table.tiebreak[a.team_id]?.push(d ?? Number.MAX_SAFE_INTEGER);
          }
        }
      }

      for (const a of list) {
        let { status, fraction } = effectiveFraction(a);
        const reasons: string[] = [];
        if (q.type === "estimate" && !a.manual_result) {
          status = closest.has(a.team_id) ? "correct" : "incorrect";
          fraction = closest.has(a.team_id) ? 1 : 0;
          if (closest.has(a.team_id)) reasons.push("Dichtst bij het juiste antwoord");
        }
        if (status === "review") table.pending.push({ questionId: q.id, answerId: a.id, teamId: a.team_id });

        let points = 0;
        if (invalid.has(q.id)) {
          reasons.push("Vraag ongeldig verklaard");
        } else if (r.tiebreak) {
          reasons.push("Beslissingsvraag (geen punten)");
        } else if (q.type === "challenge") {
          // geslaagd +punten, mislukt −straf, overgeslagen/niet beoordeeld 0
          if (status === "correct") {
            points = q.points;
            reasons.push(`Challenge geslaagd (+${q.points})`);
          } else if (status === "incorrect" && a.payload?.join) {
            points = -q.penalty;
            if (q.penalty) reasons.push(`Challenge mislukt (−${q.penalty})`);
          } else if (!a.payload?.join) reasons.push("Overgeslagen");
        } else if (q.special === "wager") {
          const wager = Math.max(0, Number(state.wagers[a.team_id]?.[q.id] ?? 0));
          if (status === "review") points = 0;
          else if (fraction >= 1) {
            points = wager;
            reasons.push(`Inzet gewonnen (+${wager})`);
          } else {
            points = -wager;
            if (wager) reasons.push(`Inzet verloren (−${wager})`);
          }
        } else {
          points = fraction * q.points;
          if (points > 0) {
            reasons.push(status === "partial" ? `Gedeeltelijk goed (${Math.round(fraction * 100)}%)` : "Goed antwoord");
            // Vermenigvuldigers stapelen niet: maximaal ×2
            const team = teamById.get(a.team_id);
            const joker = team?.joker_round_id === r.id;
            const bomb = q.special === "bomb";
            if (joker || bomb) {
              points *= 2;
              reasons.push(bomb && joker ? "Bomvraag ×2 (joker stapelt niet)" : bomb ? "Bomvraag ×2" : "Joker ×2");
            }
            if (q.special === "bonus") reasons.push("Bonusvraag");
          }
        }
        points = Math.round(points * 100) / 100;
        const scored: ScoredAnswer = { answerId: a.id, teamId: a.team_id, questionId: q.id, roundId: r.id, status, fraction, points, reasons };
        perTeam[a.team_id] = scored;
        if (counts) {
          table.totals[a.team_id] = round2((table.totals[a.team_id] ?? 0) + points);
          table.perRound[a.team_id][r.id] = round2((table.perRound[a.team_id][r.id] ?? 0) + points);
        }
      }
      table.perQuestion[q.id] = perTeam;
    }
  }

  for (const adj of adjustments) {
    if (adj.revoked || !teamById.has(adj.team_id)) continue;
    table.totals[adj.team_id] = round2((table.totals[adj.team_id] ?? 0) + adj.points);
    const rid = adj.round_id ?? "_adj";
    table.perRound[adj.team_id][rid] = round2((table.perRound[adj.team_id][rid] ?? 0) + adj.points);
  }
  return table;
}

export interface RankedTeam {
  teamId: string;
  total: number;
  rank: number;
  tiebreak: number[];
}

/**
 * Ranglijst: gelijke scores = gelijke positie (1, 1, 3). Snelheid telt nooit mee.
 * Alleen een gespeelde beslissingsvraag kan gelijke teams scheiden.
 */
export function rankTeams(teams: TeamRow[], table: ScoreTable): RankedTeam[] {
  const rows = teams
    .filter((t) => !t.removed)
    .map((t) => ({ teamId: t.id, total: table.totals[t.id] ?? 0, tiebreak: table.tiebreak[t.id] ?? [], rank: 0, name: t.name }));
  const cmpTb = (a: number[], b: number[]) => {
    const n = Math.max(a.length, b.length);
    for (let i = 0; i < n; i++) {
      const x = a[i] ?? Number.MAX_SAFE_INTEGER;
      const y = b[i] ?? Number.MAX_SAFE_INTEGER;
      if (x !== y) return x - y;
    }
    return 0;
  };
  rows.sort((a, b) => b.total - a.total || cmpTb(a.tiebreak, b.tiebreak) || a.name.localeCompare(b.name, "nl"));
  rows.forEach((r, i) => {
    if (i > 0 && rows[i - 1].total === r.total && cmpTb(rows[i - 1].tiebreak, r.tiebreak) === 0) r.rank = rows[i - 1].rank;
    else r.rank = i + 1;
  });
  return rows.map(({ name, ...r }) => r);
}
