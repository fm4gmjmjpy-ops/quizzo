import type { PublicQuestion, PublicRound, RevealInfo, TimerState } from "@/shared/game";
import { displayAnswerOf, effectiveTime, normalizeQuestion, type Question, type QuizSettings, type Round } from "@/shared/quiz";

export const mediaSrc = (id: string | null | undefined) => (id ? `/api/media/${id}` : null);

/** Zet een vraag uit de editor om naar wat het presentatiescherm te zien krijgt */
export function toPublicQuestion(q: Question, index: number, total: number): PublicQuestion {
  return {
    id: q.id,
    type: q.type,
    text: q.text,
    image: mediaSrc(q.image),
    audio: mediaSrc(q.audio),
    video: mediaSrc(q.video),
    gallery: q.gallery.map((g) => `/api/media/${g}`),
    imageEffect: q.imageEffect,
    imageEffectSeconds: q.imageEffectSeconds,
    options: q.options.map((o) => ({ ...o, image: mediaSrc(o.image) })),
    items: q.items.map((i) => ({ id: i.id, text: i.text })),
    rightItems: q.rightItems.map((i) => ({ id: i.id, text: i.text })),
    listCount: q.listCount,
    unit: q.unit,
    reference: q.reference,
    hints: q.hints.filter((h) => h.trim()),
    hintCount: q.hints.filter((h) => h.trim()).length,
    hintIntervalSeconds: q.hintIntervalSeconds,
    mapImage: mediaSrc(q.mapImage),
    points: q.points,
    special: q.special,
    partial: q.partial,
    multi: q.type === "mc" && q.solution.correct.length > 1,
    startTimerAfterMedia: q.startTimerAfterMedia,
    number: index + 1,
    total,
    attempt: 1,
    format: q.format,
    clip: q.clip,
    review: q.review,
    revealStyle: q.revealStyle,
    challenge: q.challenge,
    penalty: q.penalty,
    globalNumber: index + 1,
  };
}

export function toPublicRound(r: Round, index: number): PublicRound {
  return { id: r.id, title: r.title, description: r.description, image: mediaSrc(r.image), color: r.color, number: index + 1, questionCount: r.questions.length, mystery: r.mystery, tiebreak: false, theme: r.theme };
}

export function previewTimer(q: Question, r: Round, s: QuizSettings): TimerState {
  const t = effectiveTime(q, r, s);
  return { durationMs: t === null ? null : t * 1000, endsAt: null, remainingMs: t === null ? null : t * 1000, startedAt: null, running: false };
}

export function previewReveal(raw: Question): RevealInfo {
  const q = normalizeQuestion(raw);
  const s = q.solution;
  return {
    questionId: q.id,
    correctOptionIds: s.correct,
    answerText: displayAnswerOf(q),
    explanation: q.explanation,
    answerImage: mediaSrc(q.answerImage),
    correctOrder: s.order.map((id) => q.items.find((i) => i.id === id)).filter(Boolean).map((i) => ({ id: i!.id, text: i!.text, detail: i!.detail })),
    pairs: s.pairs,
    point: s.point,
    value: s.value,
    totalAnswers: 0,
    correctCount: 0,
    eligibleCount: 0,
    distribution: [],
    openAnswers: null,
    invalidated: false,
    closestTeams: [],
    mapPins: [],
    revealStyle: q.revealStyle,
    revealExtra: q.revealExtra,
    estimates: [],
    challengeResults: [],
  };
}

/** Geschatte duur van een quiz in seconden */
export function estimateDuration(rounds: Round[], s: QuizSettings) {
  let sec = 90; // opening + teams
  for (const r of rounds) {
    sec += 40; // ronde-intro
    for (const q of r.questions) {
      const t = effectiveTime(q, r, s);
      sec += (t ?? 45) + 30; // voorlezen, aftellen, onthullen
      if (q.audio || q.video) sec += 20;
    }
    if (s.revealMode === "round") sec += r.questions.length * 20 + r.submitSeconds;
    if (s.showLeaderboards) sec += 45;
  }
  if (s.revealMode === "end") sec += rounds.reduce((n, r) => n + r.questions.length * 20, 0);
  sec += 180; // finale en podium
  return sec;
}

export function fmtDuration(sec: number) {
  const m = Math.round(sec / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} u ${String(m % 60).padStart(2, "0")} min`;
}

export function addMinutes(hhmm: string, minutes: number) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m) return null;
  const total = (Number(m[1]) * 60 + Number(m[2]) + Math.round(minutes)) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}
