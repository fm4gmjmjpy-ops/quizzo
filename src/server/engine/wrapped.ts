import { WRAPPED_KEYS } from "@/shared/game";
import type { WrappedData } from "@/shared/game";
import { describeAnswer } from "./describe";
import { estimateDistance } from "./scoring";
import type { GameEngine } from "./engine";

export { WRAPPED_KEYS };

const SERIES_COLORS = ["#FFD344", "#20DBFF", "#FF4081", "#7847FF", "#2EE59D", "#FF8A3D", "#B892FF", "#7CF3FF", "#FF9EC0", "#FFE58A"];

export function computeWrapped(e: GameEngine): WrappedData {
  const st = e.state;
  const teams = e.activeTeams();
  const name = (id: string) => e.teams.get(id)?.name ?? "?";
  const full = e.scores(false);
  const ranked = e.ranking(false);
  const played = full.order.filter((id) => !st.invalidated.includes(id));
  const stats: WrappedData["stats"] = [];
  const add = (key: string, value: string, detail: string, teamId?: string) => {
    if (st.wrappedConfig && !st.wrappedConfig.includes(key)) return;
    const title = WRAPPED_KEYS.find((k) => k.key === key)?.title ?? key;
    stats.push({ key, title, value, detail, teamId });
  };
  const fmt = (n: number) => new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 1 }).format(n);

  if (ranked.length) {
    const top = ranked[0];
    add("highest", name(top.teamId), `${fmt(top.total)} punten`, top.teamId);
    const low = ranked[ranked.length - 1];
    if (ranked.length > 1) add("lowest", name(low.teamId), `${fmt(low.total)} punten — volgende keer beter!`, low.teamId);
  }

  // beste per ronde
  const roundLines: string[] = [];
  for (const r of e.snapshot.rounds) {
    if (r.tiebreak) continue;
    const best = Math.max(0, ...teams.map((t) => full.perRound[t.id]?.[r.id] ?? 0));
    if (best <= 0) continue;
    const winners = teams.filter((t) => (full.perRound[t.id]?.[r.id] ?? 0) === best).map((t) => t.name);
    roundLines.push(`${r.title}: ${winners.join(" & ")} (${fmt(best)})`);
  }
  if (roundLines.length) add("roundBest", `${roundLines.length} rondes`, roundLines.join("\n"));

  // snelheid (alleen statistiek, nooit punten)
  const correctTimes = new Map<string, number[]>();
  const allTimes = new Map<string, number[]>();
  for (const qid of played) {
    for (const s of Object.values(full.perQuestion[qid] ?? {})) {
      const a = e.answers.find((x) => x.id === s.answerId);
      if (!a || a.response_ms == null) continue;
      allTimes.set(s.teamId, [...(allTimes.get(s.teamId) ?? []), a.response_ms]);
      if (s.status === "correct") correctTimes.set(s.teamId, [...(correctTimes.get(s.teamId) ?? []), a.response_ms]);
    }
  }
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const fastest = [...correctTimes.entries()].filter(([, v]) => v.length >= 2).sort((a, b) => avg(a[1]) - avg(b[1]))[0];
  if (fastest) add("fastest", name(fastest[0]), `Gemiddeld ${fmt(avg(fastest[1]) / 1000)} seconden per goed antwoord`, fastest[0]);
  const slowest = [...allTimes.entries()].filter(([, v]) => v.length >= 2).sort((a, b) => avg(b[1]) - avg(a[1]))[0];
  if (slowest && slowest[0] !== fastest?.[0]) add("slowest", name(slowest[0]), `Gemiddeld ${fmt(avg(slowest[1]) / 1000)} seconden bedenktijd`, slowest[0]);

  // comeback / daling op basis van rankHistory
  const hist = st.rankHistory;
  if (hist.length >= 3 && teams.length >= 3) {
    let bestUp: { id: string; d: number; from: number; to: number } | null = null;
    let bestDown: { id: string; d: number; from: number; to: number } | null = null;
    const finalRank = Object.fromEntries(ranked.map((r) => [r.teamId, r.rank]));
    for (const t of teams) {
      const ranks = hist.map((h) => h.ranks[t.id]).filter((x) => x != null);
      if (ranks.length < 2) continue;
      const worst = Math.max(...ranks.slice(0, -1));
      const bestR = Math.min(...ranks.slice(0, -1));
      const end = finalRank[t.id] ?? ranks[ranks.length - 1];
      if (worst - end > (bestUp?.d ?? 0)) bestUp = { id: t.id, d: worst - end, from: worst, to: end };
      if (end - bestR > (bestDown?.d ?? 0)) bestDown = { id: t.id, d: end - bestR, from: bestR, to: end };
    }
    if (bestUp) add("comeback", name(bestUp.id), `Van plek ${bestUp.from} naar plek ${bestUp.to}`, bestUp.id);
    if (bestDown) add("drop", name(bestDown.id), `Van plek ${bestDown.from} naar plek ${bestDown.to}`, bestDown.id);
  }

  // langste reeks
  let streak: { id: string; n: number } | null = null;
  for (const t of teams) {
    let cur = 0;
    let max = 0;
    for (const qid of played) {
      if (full.perQuestion[qid]?.[t.id]?.status === "correct") max = Math.max(max, ++cur);
      else cur = 0;
    }
    if (max > (streak?.n ?? 1)) streak = { id: t.id, n: max };
  }
  if (streak) add("streak", name(streak.id), `${streak.n} goede antwoorden op rij`, streak.id);

  // schatter
  const estQs = played.map((id) => e.findQuestion(id)).filter((f) => f && f.question.type === "estimate" && !f.round.tiebreak);
  if (estQs.length) {
    const err = new Map<string, number[]>();
    for (const f of estQs) {
      const qn = f!.question;
      for (const a of e.currentAnswers(qn.id)) {
        const d = estimateDistance(qn, a.payload);
        if (d === null || !qn.solution.value) continue;
        err.set(a.team_id, [...(err.get(a.team_id) ?? []), d / Math.abs(qn.solution.value)]);
      }
    }
    const best = [...err.entries()].sort((a, b) => avg(a[1]) - avg(b[1]))[0];
    if (best) add("estimator", name(best[0]), `Gemiddeld ${fmt(avg(best[1]) * 100)}% naast het juiste antwoord`, best[0]);
  }

  // unieke goede antwoorden
  const uniq = new Map<string, number>();
  for (const qid of played) {
    const correct = Object.values(full.perQuestion[qid] ?? {}).filter((s) => s.status === "correct");
    if (correct.length === 1 && teams.length > 2) uniq.set(correct[0].teamId, (uniq.get(correct[0].teamId) ?? 0) + 1);
  }
  const u = [...uniq.entries()].sort((a, b) => b[1] - a[1])[0];
  if (u) add("unique", name(u[0]), `${u[1]}× als enige het goede antwoord`, u[0]);

  // populairste antwoord
  const herd = new Map<string, number>();
  const qStats: { id: string; text: string; pct: number; n: number; entropy: number }[] = [];
  let totalAnswers = 0;
  let totalCorrect = 0;
  for (const qid of played) {
    const f = e.findQuestion(qid);
    if (!f || f.round.tiebreak) continue;
    const answers = e.currentAnswers(qid);
    totalAnswers += answers.length;
    const scored = Object.values(full.perQuestion[qid] ?? {});
    const correct = scored.filter((s) => s.status === "correct").length;
    totalCorrect += correct;
    const counts = new Map<string, string[]>();
    for (const a of answers) {
      const k = describeAnswer(f.question, a.payload).toLowerCase().trim();
      counts.set(k, [...(counts.get(k) ?? []), a.team_id]);
    }
    const sorted = [...counts.values()].sort((a, b) => b.length - a.length);
    if (sorted[0] && sorted[0].length > 1) for (const id of sorted[0]) herd.set(id, (herd.get(id) ?? 0) + 1);
    const n = answers.length;
    let entropy = 0;
    if (["mc", "truefalse", "higherlower"].includes(f.question.type) && n > 1) {
      for (const v of counts.values()) {
        const p = v.length / n;
        entropy -= p * Math.log2(p);
      }
    }
    if (n) qStats.push({ id: qid, text: `R${f.ri + 1}V${f.qi + 1}: ${f.question.text}`, pct: correct / n, n, entropy });
  }
  const h = [...herd.entries()].sort((a, b) => b[1] - a[1])[0];
  if (h) add("herd", name(h[0]), `${h[1]}× hetzelfde antwoord als de meeste teams`, h[0]);
  const withAnswers = qStats.filter((x) => x.n > 0);
  if (withAnswers.length) {
    const hardest = [...withAnswers].sort((a, b) => a.pct - b.pct)[0];
    const easiest = [...withAnswers].sort((a, b) => b.pct - a.pct)[0];
    add("hardest", `${Math.round(hardest.pct * 100)}% goed`, hardest.text);
    if (easiest.id !== hardest.id) add("easiest", `${Math.round(easiest.pct * 100)}% goed`, easiest.text);
    const divided = [...withAnswers].filter((x) => x.entropy > 0).sort((a, b) => b.entropy - a.entropy)[0];
    if (divided) add("divided", "Verdeeld", divided.text);
    const nobody = withAnswers.filter((x) => x.pct === 0);
    if (nobody.length) add("nobody", `${nobody.length} ${nobody.length === 1 ? "vraag" : "vragen"}`, nobody.slice(0, 4).map((x) => x.text).join("\n"));
  }
  add("total", fmt(totalAnswers), `antwoorden ingestuurd door ${teams.length} teams`);
  if (totalAnswers) add("pct", `${Math.round((totalCorrect / totalAnswers) * 100)}%`, "van alle antwoorden was goed");
  const funny = e.answers.filter((a) => a.funny);
  if (funny.length) {
    const a = funny[funny.length - 1];
    const f = e.findQuestion(a.question_id);
    if (f) add("funny", `“${describeAnswer(f.question, a.payload)}”`, `${name(a.team_id)} — bij: ${f.question.text}`, a.team_id);
  }

  const topIds = ranked.slice(0, 10).map((r) => r.teamId);
  const chart: WrappedData["chart"] = {
    labels: hist.map((x) => x.label),
    series: topIds.map((id, i) => ({
      teamId: id,
      name: name(id),
      color: SERIES_COLORS[i % SERIES_COLORS.length],
      ranks: hist.map((x) => x.ranks[id] ?? teams.length),
      scores: hist.map((x) => x.scores[id] ?? 0),
    })),
  };
  return {
    stats,
    chart,
    summary: {
      title: e.snapshot.quiz.title,
      date: new Intl.DateTimeFormat("nl-NL", { dateStyle: "long" }).format(new Date(st.startedAt ?? Date.now())),
      teams: teams.length,
      questions: played.length,
      answers: totalAnswers,
      pctCorrect: totalAnswers ? Math.round((totalCorrect / totalAnswers) * 100) : 0,
      podium: ranked.slice(0, 3).map((r) => ({ name: name(r.teamId), total: r.total, rank: r.rank, avatar: e.teams.get(r.teamId)?.avatar ?? "star" })),
    },
  };
}
