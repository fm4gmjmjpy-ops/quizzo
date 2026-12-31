import crypto from "node:crypto";
import { z } from "zod";
import type { Server as IOServer } from "socket.io";
import { q, q1 } from "../db";
import {
  canTransition,
  initialState,
  PHASE_LABELS,
  QUESTION_PHASES,
  type GameState,
  type LeaderRow,
  type Phase,
  type PlayerView,
  type PublicQuestion,
  type PublicRound,
  type PublicView,
  type RevealInfo,
  type PlayerResult,
  type AdjesState,
  ADJE_ALTERNATIVES,
} from "@/shared/game";
import { AVATARS, QuestionSchema, displayAnswerOf, effectiveTime, normalizeQuestion, REACTIONS, type Question } from "@/shared/quiz";
import { normalizeText, parseNumber } from "@/shared/normalize";
import {
  autoJudge,
  computeScores,
  effectiveFraction,
  estimateDistance,
  rankTeams,
  type AdjustmentRow,
  type AnswerRow,
  type ScoreTable,
  type Snapshot,
  type SnapshotRound,
  type TeamRow,
} from "./scoring";
import { describeAnswer, groupKey } from "./describe";
import { computeWrapped } from "./wrapped";

export const ANSWER_GRACE_MS = 350;
const UNDO_LIMIT = 30;
const COUNTDOWN_MS = 3200;

const newId = () => crypto.randomUUID().slice(0, 8);
export const mediaUrl = (id: string | null | undefined) => (id ? `/api/media/${id}` : null);

export class CommandError extends Error {
  constructor(message: string, public confirm?: string) {
    super(message);
  }
}

interface SessionRow {
  id: string;
  quiz_id: string | null;
  host_id: string;
  code: string;
  display_key: string;
  title: string;
  is_test: boolean;
  snapshot: Snapshot;
  state: GameState;
  status: string;
}

type UndoEntry =
  | { kind: "state"; label: string; state: GameState }
  | { kind: "judge"; label: string; items: { id: string; manual_result: AnswerRow["manual_result"]; manual_score: number | null }[] };

/** seeded shuffle zodat iedereen dezelfde volgorde ziet */
function seededShuffle<T>(arr: T[], seed: string): T[] {
  const out = [...arr];
  let h = crypto.createHash("sha256").update(seed).digest();
  let p = 0;
  const rnd = () => {
    if (p + 4 > h.length) {
      h = crypto.createHash("sha256").update(h).digest();
      p = 0;
    }
    const v = h.readUInt32BE(p);
    p += 4;
    return v / 2 ** 32;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  // voorkom dat de gehusselde volgorde toevallig de juiste is
  if (out.length > 1 && out.every((x, i) => x === arr[i])) out.push(out.shift()!);
  return out;
}

export function hashToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

const choicePayload = z.object({ choice: z.array(z.string().max(64)).min(1).max(4) });
const textPayload = z.object({ text: z.string().trim().min(1).max(200) });
const numberPayload = z.object({ value: z.union([z.string().max(40), z.number()]) });
const orderPayload = z.object({ order: z.array(z.string().max(64)).max(12) });
const listPayload = z.object({ items: z.array(z.string().max(120)).max(10) });
const matchPayload = z.object({ pairs: z.record(z.string().max(64), z.string().max(64)) });
const mapPayload = z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(200) });

export class GameEngine {
  id: string;
  code: string;
  hostId: string;
  quizId: string | null;
  displayKey: string;
  title: string;
  isTest: boolean;
  snapshot: Snapshot;
  state: GameState;
  status: string;
  teams = new Map<string, TeamRow & { recovery_code: string; token_hash: string }>();
  answers: AnswerRow[] = [];
  adjustments: AdjustmentRow[] = [];
  presence = new Map<string, number>(); // teamId -> verbonden sockets
  displays = new Map<string, { since: number; audio: boolean; fullscreen: boolean; w: number; h: number }>();
  displayEverConnected = false;
  hostSockets = new Set<string>();
  undo: UndoEntry[] = [];
  baseUrl = process.env.PUBLIC_BASE_URL || "";
  reactionLog = new Map<string, number[]>();
  rtt = new Map<string, number>(); // socketId -> rtt ms
  private timers: NodeJS.Timeout[] = [];
  private ticker: NodeJS.Timeout | null = null;
  private broadcastTimer: NodeJS.Timeout | null = null;
  private saveTimer: NodeJS.Timeout | null = null;
  private teamLocks = new Map<string, Promise<unknown>>();
  private scoreCache: { v: number; pub: ScoreTable; full: ScoreTable } | null = null;
  private dataVersion = 0;
  private wrappedCache: { v: number; data: any } | null = null;
  photoUrls = new Map<string, string | null>();

  constructor(row: SessionRow, private io: IOServer | null) {
    this.id = row.id;
    this.code = row.code;
    this.hostId = row.host_id;
    this.quizId = row.quiz_id;
    this.displayKey = row.display_key;
    this.title = row.title;
    this.isTest = row.is_test;
    this.snapshot = row.snapshot;
    this.state = { ...initialState(), ...row.state };
    this.status = row.status;
  }

  /* ================================================================ */
  /* Laden & opslaan                                                   */
  /* ================================================================ */

  static async load(sessionId: string, io: IOServer | null): Promise<GameEngine | null> {
    const row = await q1<SessionRow>(`SELECT * FROM sessions WHERE id = $1`, [sessionId]);
    if (!row) return null;
    const e = new GameEngine(row, io);
    await e.reloadData();
    e.resumeTimers();
    return e;
  }

  async reloadData() {
    const teams = await q(`SELECT * FROM teams WHERE session_id = $1 ORDER BY created_at`, [this.id]);
    this.teams.clear();
    for (const t of teams) {
      this.teams.set(t.id, { ...t, created_at: new Date(t.created_at).getTime() });
      this.photoUrls.set(t.id, mediaUrl(t.photo_media_id));
    }
    const answers = await q(`SELECT * FROM answers WHERE session_id = $1`, [this.id]);
    this.answers = answers.map((a) => ({ ...a, submitted_at: new Date(a.submitted_at).getTime() }));
    const adj = await q(`SELECT * FROM score_adjustments WHERE session_id = $1 ORDER BY created_at`, [this.id]);
    this.adjustments = adj.map((a) => ({ ...a, created_at: new Date(a.created_at).getTime() }));
    this.touchData();
  }

  private touchData() {
    this.dataVersion++;
    this.scoreCache = null;
  }

  private saveSoon() {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      void this.saveNow();
    }, 120);
  }

  async saveNow() {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    const finished = this.state.phase === "FINISHED" || this.state.phase === "WRAPPED";
    const status = finished ? "finished" : this.status === "archived" ? "archived" : "live";
    this.status = status;
    await q(
      `UPDATE sessions SET state = $2, snapshot = $3, status = $4, updated_at = now(),
         finished_at = CASE WHEN $4 = 'finished' AND finished_at IS NULL THEN now() ELSE finished_at END
       WHERE id = $1`,
      [this.id, JSON.stringify(this.state), JSON.stringify(this.snapshot), status],
    ).catch((e) => console.error("[engine] opslaan mislukt", e.message));
  }

  private logEvent(kind: string, data: Record<string, unknown> = {}) {
    void q(`INSERT INTO session_events(session_id, kind, data) VALUES ($1,$2,$3)`, [this.id, kind, JSON.stringify(data)]).catch(() => {});
  }

  dispose() {
    this.clearTimers();
    if (this.ticker) clearInterval(this.ticker);
    this.ticker = null;
  }

  /* ================================================================ */
  /* Afgeleide gegevens                                                */
  /* ================================================================ */

  get settings() {
    return this.snapshot.quiz.settings;
  }
  get round(): SnapshotRound | null {
    return this.snapshot.rounds[this.state.cursor.r] ?? null;
  }
  get question(): Question | null {
    const r = this.round;
    if (!r || this.state.cursor.q < 0) return null;
    return r.questions[this.state.cursor.q] ?? null;
  }
  findQuestion(id: string) {
    for (let ri = 0; ri < this.snapshot.rounds.length; ri++) {
      const r = this.snapshot.rounds[ri];
      const qi = r.questions.findIndex((x) => x.id === id);
      if (qi >= 0) return { round: r, question: r.questions[qi], ri, qi };
    }
    return null;
  }
  attemptOf(qid: string) {
    return this.state.attempts[qid] ?? 1;
  }
  activeTeams() {
    return [...this.teams.values()].filter((t) => !t.removed);
  }
  eligibleTeamIds(): string[] {
    const r = this.round;
    const ids = this.activeTeams().map((t) => t.id);
    const restrict = this.state.eligibleTeams ?? (r?.tiebreak ? r.eligible ?? null : null);
    return restrict ? ids.filter((id) => restrict.includes(id)) : ids;
  }
  currentAnswers(qid: string) {
    const att = this.attemptOf(qid);
    return this.answers.filter((a) => a.question_id === qid && a.attempt === att && this.teams.get(a.team_id) && !this.teams.get(a.team_id)!.removed);
  }
  scores(publicOnly: boolean): ScoreTable {
    if (!this.scoreCache || this.scoreCache.v !== this.dataVersion + this.state.version * 1e6) {
      const teams = [...this.teams.values()];
      const base = { snapshot: this.snapshot, state: this.state, teams, answers: this.answers, adjustments: this.adjustments };
      this.scoreCache = {
        v: this.dataVersion + this.state.version * 1e6,
        pub: computeScores({ ...base, publicOnly: true }),
        full: computeScores({ ...base, publicOnly: false }),
      };
    }
    return publicOnly ? this.scoreCache.pub : this.scoreCache.full;
  }
  ranking(publicOnly: boolean) {
    return rankTeams([...this.teams.values()], this.scores(publicOnly));
  }
  isLeaderboardSecret() {
    const s = this.settings.secretFromRound;
    if (!s) return false;
    const playedRound = this.state.cursor.r + 1;
    return playedRound >= s && !["FINAL_PODIUM", "FINISHED", "WRAPPED"].includes(this.state.phase);
  }
  private now() {
    return Date.now();
  }

  /* ================================================================ */
  /* Timers                                                            */
  /* ================================================================ */

  private clearTimers() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }
  private schedule(at: number, fn: () => void) {
    const t = setTimeout(() => {
      try {
        fn();
      } catch (e) {
        console.error("[engine] timer", e);
      }
    }, Math.max(0, at - this.now()));
    this.timers.push(t);
  }

  /** Na herstart van de server: lopende timers opnieuw inplannen */
  private resumeTimers() {
    const s = this.state;
    if (s.phase === "COUNTDOWN") {
      if (s.countdownEndsAt && s.countdownEndsAt > this.now()) this.schedule(s.countdownEndsAt, () => this.activate());
      else this.activate();
    }
    if (s.phase === "QUESTION_ACTIVE" && s.timer.endsAt) {
      if (s.timer.endsAt <= this.now()) this.closeAnswers("timer");
      else this.schedule(s.timer.endsAt, () => this.onTimeUp());
    }
    if (s.roundCloseAt) {
      if (s.roundCloseAt <= this.now()) this.closeRoundSubmissions();
      else this.schedule(s.roundCloseAt, () => this.closeRoundSubmissions());
    }
    this.ensureTicker();
  }

  private ensureTicker() {
    const needs = this.state.phase === "QUESTION_ACTIVE" && (this.question?.hints.length ?? 0) > 0;
    if (needs && !this.ticker) {
      this.ticker = setInterval(() => this.tick(), 500);
    } else if (!needs && this.ticker) {
      clearInterval(this.ticker);
      this.ticker = null;
    }
  }

  private activeElapsedMs() {
    const t = this.state.timer;
    if (!t.startedAt) return 0;
    if (t.durationMs !== null) {
      const remaining = t.running && t.endsAt ? t.endsAt - this.now() : t.remainingMs ?? 0;
      return Math.max(0, t.durationMs - remaining);
    }
    return this.now() - t.startedAt;
  }

  private tick() {
    const qn = this.question;
    if (!qn || this.state.phase !== "QUESTION_ACTIVE") return this.ensureTicker();
    if (qn.hints.length) {
      const due = Math.min(qn.hints.length, 1 + Math.floor(this.activeElapsedMs() / (qn.hintIntervalSeconds * 1000)));
      if (due > this.state.hintsShown) {
        this.state.hintsShown = due;
        this.bump();
      }
    }
  }

  private onTimeUp() {
    if (this.state.phase !== "QUESTION_ACTIVE") return;
    if (this.state.timer.endsAt && this.state.timer.endsAt > this.now() + 20) {
      this.schedule(this.state.timer.endsAt, () => this.onTimeUp());
      return;
    }
    this.closeAnswers("timer");
  }

  /* ================================================================ */
  /* Broadcast                                                         */
  /* ================================================================ */

  /** Markeer status gewijzigd: opslaan + alle schermen bijwerken */
  bump() {
    this.state.version++;
    this.scoreCache = null;
    this.saveSoon();
    this.broadcastSoon();
  }

  broadcastSoon() {
    if (this.broadcastTimer) return;
    this.broadcastTimer = setTimeout(() => {
      this.broadcastTimer = null;
      this.broadcast();
    }, 40);
  }

  broadcast() {
    if (!this.io) return;
    const pub = this.publicView();
    this.io.to(`s:${this.id}:display`).emit("state", pub);
    this.io.to(`s:${this.id}:host`).emit("state", this.hostView(pub));
    for (const t of this.teams.values()) {
      if ((this.presence.get(t.id) ?? 0) > 0) this.io.to(`s:${this.id}:team:${t.id}`).emit("state", this.playerView(t.id, pub));
    }
  }

  private pushState(label: string) {
    this.undo.push({ kind: "state", label, state: structuredClone(this.state) });
    if (this.undo.length > UNDO_LIMIT) this.undo.shift();
  }

  private go(to: Phase) {
    const from = this.state.phase;
    if (from !== to && !canTransition(from, to)) {
      throw new CommandError(`Deze stap is nu niet mogelijk (${PHASE_LABELS[from]} → ${PHASE_LABELS[to]}).`);
    }
    if (from === "LEADERBOARD" && to !== "LEADERBOARD") this.commitRanks();
    this.state.phase = to;
    this.logEvent("phase", { from, to, cursor: this.state.cursor });
  }

  /* ================================================================ */
  /* Projecties                                                        */
  /* ================================================================ */

  private publicRound(r: SnapshotRound, index: number): PublicRound {
    const reached = index < this.state.cursor.r || (index === this.state.cursor.r && this.state.phase !== "LOBBY" && this.state.phase !== "QUIZ_INTRO" && this.state.phase !== "TEAMS_PARADE");
    const hidden = r.mystery && !reached;
    return {
      id: r.id,
      title: hidden ? "Mystery round" : r.title,
      description: hidden ? "Je ontdekt het onderwerp zodra de ronde begint." : r.description,
      image: hidden ? null : mediaUrl(r.image),
      color: r.color,
      number: index + 1,
      questionCount: r.questions.length,
      mystery: r.mystery,
      tiebreak: !!r.tiebreak,
      theme: r.theme ?? "auto",
    };
  }

  private publicQuestion(qn: Question, r: SnapshotRound): PublicQuestion {
    const st = this.state;
    const wagerHidden = qn.special === "wager" && st.phase === "QUESTION_PREVIEW";
    const shuffledItems = qn.type === "order" ? seededShuffle(qn.items, qn.id) : qn.items;
    const rightItems = qn.type === "match" ? seededShuffle(qn.rightItems, qn.id + "r") : [];
    const hintsVisible = st.phase === "QUESTION_PREVIEW" || st.phase === "COUNTDOWN" ? 0 : ["ANSWER_REVEAL", "ANSWER_DISTRIBUTION", "QUESTION_CLOSED", "REVIEW"].includes(st.phase) ? qn.hints.length : st.hintsShown;
    const optionsVisible = qn.type === "mc" || qn.type === "truefalse" || qn.type === "higherlower";
    return {
      id: qn.id,
      type: qn.type,
      text: wagerHidden ? "" : qn.text,
      image: wagerHidden ? null : mediaUrl(qn.image),
      audio: wagerHidden ? null : mediaUrl(qn.audio),
      video: wagerHidden ? null : mediaUrl(qn.video),
      gallery: wagerHidden ? [] : qn.gallery.map((g) => mediaUrl(g)!),
      imageEffect: qn.imageEffect,
      imageEffectSeconds: qn.imageEffectSeconds,
      options: wagerHidden || !optionsVisible ? [] : qn.options.map((o) => ({ id: o.id, text: o.text, image: mediaUrl(o.image) })),
      items: wagerHidden ? [] : shuffledItems.map((i) => ({ id: i.id, text: i.text })),
      rightItems: wagerHidden ? [] : rightItems.map((i) => ({ id: i.id, text: i.text })),
      listCount: qn.listCount,
      unit: qn.unit,
      reference: wagerHidden ? "" : qn.reference,
      hints: qn.hints.slice(0, hintsVisible),
      hintCount: qn.hints.length,
      hintIntervalSeconds: qn.hintIntervalSeconds,
      mapImage: wagerHidden ? null : mediaUrl(qn.mapImage),
      points: qn.points,
      special: qn.special,
      partial: qn.partial,
      multi: qn.type === "mc" && qn.solution.correct.length > 1,
      startTimerAfterMedia: qn.startTimerAfterMedia,
      number: r.questions.indexOf(qn) + 1,
      total: r.questions.length,
      attempt: this.attemptOf(qn.id),
      format: qn.format ?? "standard",
      clip: qn.clip ?? null,
      review: qn.review ?? null,
      revealStyle: qn.revealStyle ?? "none",
      challenge: qn.challenge ?? null,
      penalty: qn.penalty ?? 0,
      globalNumber: this.globalNumber(qn.id),
    };
  }

  private globalNumber(qid: string) {
    let n = 0;
    for (const r of this.snapshot.rounds) {
      if (r.tiebreak) continue;
      for (const x of r.questions) {
        n++;
        if (x.id === qid) return n;
      }
    }
    return 0;
  }

  private challengeEntries(qn: Question) {
    return this.currentAnswers(qn.id)
      .filter((a) => this.teams.get(a.team_id) && !this.teams.get(a.team_id)!.removed)
      .map((a) => {
        const t = this.teams.get(a.team_id)!;
        return { teamId: t.id, name: t.name, avatar: t.avatar, join: !!a.payload?.join };
      })
      .sort((a, b) => Number(b.join) - Number(a.join) || a.name.localeCompare(b.name, "nl"));
  }

  /** media-urls van de volgende vraag, zodat het scherm ze vooraf kan laden */
  private preloadList(): string[] {
    const { r, q: qi } = this.state.cursor;
    const round = this.snapshot.rounds[r];
    let next: Question | undefined = round?.questions[qi + 1];
    if (!next) next = this.snapshot.rounds[r + 1]?.questions[0];
    if (!next) return [];
    return [next.image, next.video, next.audio, next.answerImage, ...next.options.map((o) => o.image)].filter(Boolean).map((m) => mediaUrl(m)!) as string[];
  }

  private revealInfo(qn: Question, r: SnapshotRound, forHost = false): RevealInfo {
    const answers = this.currentAnswers(qn.id);
    const table = this.scores(false).perQuestion[qn.id] ?? {};
    const eligible = this.eligibleTeamIds();
    const correctCount = Object.values(table).filter((s) => s.status === "correct").length;
    const dist: RevealInfo["distribution"] = [];
    if (["mc", "truefalse", "higherlower"].includes(qn.type)) {
      for (const o of qn.options) {
        dist.push({
          key: o.id,
          label: o.text,
          count: answers.filter((a) => (a.payload?.choice ?? []).includes(o.id)).length,
          correct: qn.solution.correct.includes(o.id),
        });
      }
    }
    let openAnswers: RevealInfo["openAnswers"] = null;
    if ((this.state.showOpenAnswers || forHost) && ["open", "number", "estimate", "list"].includes(qn.type)) {
      const groups = new Map<string, { text: string; count: number; correct: boolean }>();
      for (const a of answers) {
        const text = describeAnswer(qn, a.payload);
        const key = normalizeText(text) || text;
        const st = table[a.team_id]?.status;
        const g = groups.get(key) ?? { text, count: 0, correct: false };
        g.count++;
        g.correct = g.correct || st === "correct";
        groups.set(key, g);
      }
      openAnswers = [...groups.values()].sort((a, b) => b.count - a.count).slice(0, 24);
    }
    const closest = qn.type === "estimate" ? Object.values(table).filter((s) => s.status === "correct").map((s) => this.teams.get(s.teamId)?.name ?? "") : [];
    const mapPins = qn.type === "map" ? answers.map((a) => ({ x: Number(a.payload?.x), y: Number(a.payload?.y), correct: table[a.team_id]?.status === "correct" })) : [];
    return {
      questionId: qn.id,
      correctOptionIds: qn.solution.correct,
      answerText: displayAnswerOf(qn),
      explanation: qn.explanation,
      answerImage: mediaUrl(qn.answerImage),
      correctOrder: (qn.type === "order" ? qn.items : []).map((i) => ({ id: i.id, text: i.text, detail: i.detail })),
      pairs: qn.type === "match" ? qn.solution.pairs : {},
      point: qn.type === "map" ? qn.solution.point : null,
      value: qn.type === "number" || qn.type === "estimate" ? qn.solution.value : null,
      totalAnswers: answers.length,
      correctCount,
      eligibleCount: eligible.length,
      distribution: this.state.phase === "ANSWER_DISTRIBUTION" || this.state.showDistribution || forHost ? dist : dist.map((d) => ({ ...d, count: 0 })),
      openAnswers,
      invalidated: this.state.invalidated.includes(qn.id),
      closestTeams: closest,
      mapPins,
      revealStyle: qn.revealStyle ?? "none",
      revealExtra: qn.revealExtra ?? [],
      estimates:
        qn.type === "estimate"
          ? answers
              .map((a) => ({ teamId: a.team_id, name: this.teams.get(a.team_id)?.name ?? "", value: Number(a.payload?.value), closest: table[a.team_id]?.status === "correct" }))
              .filter((x) => Number.isFinite(x.value))
          : [],
      challengeResults:
        qn.type === "challenge"
          ? this.challengeEntries(qn).map((e) => {
              const st = table[e.teamId]?.status;
              return { ...e, result: !e.join ? "skipped" : st === "correct" ? "passed" : st === "incorrect" ? "failed" : "pending" } as RevealInfo["challengeResults"][number];
            })
          : [],
    };
  }

  private leaderRows(publicOnly: boolean): LeaderRow[] {
    const ranked = this.ranking(publicOnly);
    const table = this.scores(publicOnly);
    const roundId = this.round?.id;
    const prev = this.state.leaderboard.prevRanks;
    return ranked.map((r) => {
      const t = this.teams.get(r.teamId)!;
      return {
        teamId: r.teamId,
        name: t.name,
        avatar: t.avatar,
        photo: this.photoUrls.get(t.id) ?? null,
        rank: r.rank,
        total: r.total,
        roundPoints: roundId ? table.perRound[r.teamId]?.[roundId] ?? 0 : 0,
        prevRank: prev[r.teamId] ?? null,
        tiebreakDistance: r.tiebreak.length ? r.tiebreak[r.tiebreak.length - 1] : null,
      };
    });
  }

  private streaks(): { teamId: string; streak: number }[] {
    const order = this.scores(true).order.filter((id) => this.state.revealed.includes(id) && !this.state.invalidated.includes(id));
    const table = this.scores(true).perQuestion;
    const out: { teamId: string; streak: number }[] = [];
    for (const t of this.activeTeams()) {
      let s = 0;
      for (let i = order.length - 1; i >= 0; i--) {
        const st = table[order[i]]?.[t.id]?.status;
        if (st === "correct") s++;
        else break;
      }
      out.push({ teamId: t.id, streak: s });
    }
    return out;
  }

  publicView(): PublicView {
    const st = this.state;
    const r = this.round;
    const qn = this.question;
    const inQuestion = QUESTION_PHASES.includes(st.phase) && qn && r;
    const revealedNow = !!(qn && st.revealed.includes(qn.id) && (st.phase === "ANSWER_REVEAL" || st.phase === "ANSWER_DISTRIBUTION"));
    const showLb = ["LEADERBOARD", "FINAL_PODIUM", "FINISHED", "WRAPPED", "ROUND_END", "FINAL_INTRO"].includes(st.phase);
    const hidden = this.isLeaderboardSecret();
    const eligible = this.eligibleTeamIds();
    const answeredCount = qn ? this.currentAnswers(qn.id).filter((a) => eligible.includes(a.team_id)).length : 0;
    const highlightAnswer = st.highlightAnswerId ? this.answers.find((a) => a.id === st.highlightAnswerId) : null;
    const hq = highlightAnswer ? this.findQuestion(highlightAnswer.question_id)?.question : null;
    const wrong = qn ? qn.options.filter((o) => !qn.solution.correct.includes(o.id)).map((o) => o.id) : [];
    const streakRows = revealedNow && this.settings.mechanics.streakAnimation
      ? this.streaks().filter((s) => s.streak >= 5 && this.scores(true).perQuestion[qn!.id]?.[s.teamId]?.status === "correct")
      : [];
    let roundWinners: PublicView["roundWinners"] = null;
    if (st.phase === "ROUND_END" && r && !hidden) {
      const allRevealed = r.questions.every((x) => st.revealed.includes(x.id) || st.skipped.includes(x.id));
      if (allRevealed && r.questions.length && !r.tiebreak) {
        const per = this.scores(true).perRound;
        const best = Math.max(0, ...this.activeTeams().map((t) => per[t.id]?.[r.id] ?? 0));
        if (best > 0) roundWinners = this.activeTeams().filter((t) => (per[t.id]?.[r.id] ?? 0) === best).map((t) => ({ teamId: t.id, name: t.name, points: best }));
      }
    }
    let roundRanking: PublicView["roundRanking"] = null;
    if (st.phase === "ROUND_END" && r && !hidden && !r.tiebreak && r.questions.every((x) => st.revealed.includes(x.id) || st.skipped.includes(x.id))) {
      const per = this.scores(true).perRound;
      const rows = this.activeTeams().map((t) => ({ teamId: t.id, name: t.name, avatar: t.avatar, points: per[t.id]?.[r.id] ?? 0, rank: 0 }));
      rows.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, "nl"));
      rows.forEach((row, i) => (row.rank = i > 0 && rows[i - 1].points === row.points ? rows[i - 1].rank : i + 1));
      roundRanking = rows;
    }
    let wrapped = null;
    if (st.phase === "WRAPPED" || st.phase === "FINISHED") wrapped = this.wrapped();
    return {
      sessionId: this.id,
      code: this.code,
      title: this.snapshot.quiz.title,
      description: this.snapshot.quiz.description,
      logo: mediaUrl(this.settings.logo),
      background: mediaUrl(this.settings.background),
      phase: st.phase,
      version: st.version,
      serverNow: this.now(),
      settings: {
        playMode: this.settings.playMode,
        revealMode: this.settings.revealMode,
        showLeaderboards: this.settings.showLeaderboards,
        allowChange: this.settings.allowChange,
        sound: this.settings.sound,
        sounds: this.settings.sounds,
        breakMessage: this.settings.breakMessage,
        edition: this.settings.edition,
        language: this.settings.language,
        subtitle: this.settings.subtitle,
        mechanics: this.settings.mechanics,
      },
      rounds: this.snapshot.rounds.map((x, i) => this.publicRound(x, i)),
      round: r ? this.publicRound(r, st.cursor.r) : null,
      question: inQuestion ? this.publicQuestion(qn!, r!) : null,
      timer: st.timer,
      countdownEndsAt: st.countdownEndsAt,
      answeredCount,
      eligibleCount: eligible.length,
      teams: this.activeTeams().map((t) => ({
        id: t.id,
        name: t.name,
        avatar: t.avatar,
        photo: this.photoUrls.get(t.id) ?? null,
        online: (this.presence.get(t.id) ?? 0) > 0,
        joinedAt: t.created_at,
        test: !!(t as any).is_test,
      })),
      reveal: revealedNow && qn && r ? this.revealInfo(qn, r) : null,
      leaderboard: showLb && !(hidden && st.phase !== "LEADERBOARD") ? (hidden ? null : this.leaderRows(true)) : null,
      leaderboardMode: st.leaderboard,
      leaderboardHidden: hidden,
      podiumStep: st.podiumStep,
      breakInfo: st.breakInfo,
      media: st.media,
      buzzer: {
        open: st.buzzer.open,
        order: st.buzzer.order.map((b) => ({ teamId: b.teamId, name: this.teams.get(b.teamId)?.name ?? "?", result: b.result })),
      },
      eligibleTeams: st.eligibleTeams ?? (r?.tiebreak ? r.eligible ?? null : null),
      wheel: st.wheel,
      reviewing: st.reviewing,
      revealStep: st.revealStep,
      eliminated: wrong.slice(0, Math.min(st.revealStep, Math.max(0, wrong.length))),
      roundCloseAt: st.roundCloseAt,
      highlight: highlightAnswer && hq ? { teamName: this.teams.get(highlightAnswer.team_id)?.name ?? "", text: describeAnswer(hq, highlightAnswer.payload) } : null,
      joinUrl: `${this.baseUrl}/join/${this.code}`,
      wrapped,
      wrappedSlide: st.wrappedSlide,
      reactionsEnabled: st.reactionsEnabled && this.settings.mechanics.reactions,
      locked: st.locked,
      streaks: streakRows.map((s) => ({ ...s, name: this.teams.get(s.teamId)?.name ?? "" })),
      roundWinners,
      tool: qn && st.tool?.questionId === qn.id ? st.tool : null,
      challengeEntries: inQuestion && qn!.type === "challenge" ? this.challengeEntries(qn!) : [],
      preload: this.preloadList(),
      volume: this.state.av ? (this.state.av.muted ? 0 : this.state.av.volume) : this.settings.volume ?? 70,
      motion: this.state.av?.motion ?? this.settings.motion ?? "full",
      answeredIds: qn && ["QUESTION_ACTIVE", "QUESTION_PAUSED", "QUESTION_CLOSED"].includes(st.phase) ? this.currentAnswers(qn.id).filter((a) => eligible.includes(a.team_id)).map((a) => a.team_id) : [],
      midnight: st.midnight ?? null,
      midnightClock: st.midnightClock !== false,
      adjes: st.phase === "ADJES" && st.adjes ? { ...st.adjes, secret: hidden, points: hidden ? {} : st.adjes.points } : null,
      roundRanking,
    };
  }

  private resultFor(qn: Question, teamId: string): PlayerResult | null {
    if (!this.state.revealed.includes(qn.id)) return null;
    const a = this.currentAnswers(qn.id).find((x) => x.team_id === teamId);
    const sc = this.scores(true).perQuestion[qn.id]?.[teamId];
    return {
      questionId: qn.id,
      status: this.state.invalidated.includes(qn.id) ? "none" : sc?.status ?? "none",
      points: sc?.points ?? 0,
      correctText: displayAnswerOf(qn),
      ownText: a ? describeAnswer(qn, a.payload) : "",
    };
  }

  canAnswerNow(teamId: string, qn: Question | null): { ok: boolean; reason: string | null } {
    if (!qn) return { ok: false, reason: null };
    const t = this.teams.get(teamId);
    if (!t || t.removed) return { ok: false, reason: "Je team is verwijderd uit de quiz." };
    if (!this.eligibleTeamIds().includes(teamId)) return { ok: false, reason: "Deze vraag is alleen voor de geselecteerde teams." };
    if (qn.type === "buzzer") return { ok: this.state.phase === "QUESTION_ACTIVE" && this.state.buzzer.open, reason: null };
    if (this.state.phase === "QUESTION_PAUSED") return { ok: false, reason: "De tijd staat even stil." };
    if (this.state.phase !== "QUESTION_ACTIVE") return { ok: false, reason: null };
    const existing = this.currentAnswers(qn.id).find((a) => a.team_id === teamId);
    if (existing && !this.settings.allowChange) return { ok: false, reason: "Antwoord ontvangen!" };
    return { ok: true, reason: null };
  }

  playerView(teamId: string, pub = this.publicView()): PlayerView {
    const t = this.teams.get(teamId)!;
    const qn = this.question;
    const st = this.state;
    const ranked = this.ranking(true);
    const me = ranked.find((x) => x.teamId === teamId);
    const showScore = this.settings.showLeaderboards && !this.isLeaderboardSecret();
    const inQ = !!pub.question;
    const myA = inQ && qn ? this.currentAnswers(qn.id).find((a) => a.team_id === teamId) : null;
    const can = inQ ? this.canAnswerNow(teamId, qn) : { ok: false, reason: null };
    const fiftyUsed = Object.keys(st.fifty[teamId] ?? {}).length;
    const final = ["FINAL_PODIUM", "FINISHED", "WRAPPED"].includes(st.phase);
    const winner = final && me?.rank === 1 && (st.phase !== "FINAL_PODIUM" || st.podiumStep >= this.podiumSteps());
    // antwoordkaart (ronde/eind-modus)
    const card: PlayerView["answerCard"] = [];
    if (this.settings.revealMode !== "question") {
      const lastR = this.settings.revealMode === "end" ? st.cursor.r : st.cursor.r;
      const fromR = this.settings.revealMode === "end" ? 0 : st.cursor.r;
      for (let ri = fromR; ri <= lastR && ri < this.snapshot.rounds.length; ri++) {
        const r = this.snapshot.rounds[ri];
        if (r.tiebreak) continue;
        const items: PlayerView["answerCard"][number]["items"] = [];
        r.questions.forEach((x, qi) => {
          const played = st.closed.includes(x.id) || (ri === st.cursor.r && qi === st.cursor.q && QUESTION_PHASES.includes(st.phase));
          if (!played || x.type === "buzzer") return;
          const a = this.currentAnswers(x.id).find((y) => y.team_id === teamId);
          items.push({
            number: qi + 1,
            questionId: x.id,
            text: x.text,
            answer: a ? describeAnswer(x, a.payload) : "",
            result: this.resultFor(x, teamId),
            canEdit: this.canEditInCard(x.id, teamId),
          });
        });
        if (items.length) card.push({ roundTitle: this.publicRound(r, ri).title, items });
      }
    }
    return {
      ...pub,
      me: {
        teamId,
        name: t.name,
        avatar: t.avatar,
        photo: this.photoUrls.get(teamId) ?? null,
        recoveryCode: t.recovery_code,
        total: showScore || final ? me?.total ?? 0 : null,
        rank: showScore || final ? me?.rank ?? null : null,
        jokerRoundId: t.joker_round_id,
        fiftyLeft: Math.max(0, this.settings.mechanics.fiftyFifty - fiftyUsed),
        fiftyHidden: qn ? st.fifty[teamId]?.[qn.id] ?? [] : [],
        wager: qn ? st.wagers[teamId]?.[qn.id] ?? null : null,
        canAnswer: can.ok,
        eligible: this.eligibleTeamIds().includes(teamId),
        reason: can.reason,
        winner: !!winner,
        streak: this.settings.mechanics.streakAnimation ? this.streaks().find((s) => s.teamId === teamId)?.streak ?? 0 : 0,
      },
      myAnswer: myA && qn ? { questionId: qn.id, payload: myA.payload, display: describeAnswer(qn, myA.payload), submittedAt: myA.submitted_at } : null,
      myResult: qn && pub.reveal ? this.resultFor(qn, teamId) : null,
      answerCard: card,
    };
  }

  private canEditInCard(qid: string, teamId: string) {
    if (!this.settings.allowChangeUntilRoundClose || this.settings.revealMode === "question") return false;
    const f = this.findQuestion(qid);
    if (!f || f.question.type === "buzzer") return false;
    if (this.state.closedRounds.includes(f.round.id)) return false;
    if (this.state.revealed.includes(qid)) return false;
    if (f.ri !== this.state.cursor.r) return false;
    if (!this.eligibleTeamIds().includes(teamId)) return false;
    // de huidige vraag volgt de normale timerregels
    if (this.question?.id === qid && ["QUESTION_PREVIEW", "COUNTDOWN", "QUESTION_ACTIVE", "QUESTION_PAUSED"].includes(this.state.phase)) return false;
    return this.state.closed.includes(qid);
  }

  cardQuestion(teamId: string, qid: string) {
    if (!this.canEditInCard(qid, teamId)) throw new CommandError("Dit antwoord kan niet meer worden gewijzigd.");
    const f = this.findQuestion(qid)!;
    const a = this.currentAnswers(qid).find((x) => x.team_id === teamId);
    return { question: { ...this.publicQuestion(f.question, f.round), hints: f.question.hints, myPayload: a?.payload ?? null } };
  }

  hostView(pub = this.publicView()) {
    const st = this.state;
    const qn = this.question;
    const r = this.round;
    const full = this.scores(false);
    const rankedFull = this.ranking(false);
    const rankedPub = this.ranking(true);
    const answers = qn ? this.currentAnswers(qn.id) : [];
    const perQ = qn ? full.perQuestion[qn.id] ?? {} : {};
    const groups = new Map<string, { key: string; text: string; answerIds: string[]; teams: string[]; status: string; hint?: string; points: number }>();
    if (qn) {
      for (const a of answers) {
        const text = describeAnswer(qn, a.payload);
        const key = qn.type === "open" || qn.type === "list" ? normalizeText(text) || text : groupKey(qn, a.payload);
        const sc = perQ[a.team_id];
        const status = sc?.status ?? "none";
        const gk = key + "::" + status;
        const g = groups.get(gk) ?? { key: gk, text, answerIds: [], teams: [], status, points: sc?.points ?? 0, hint: undefined as string | undefined };
        g.answerIds.push(a.id);
        g.teams.push(this.teams.get(a.team_id)?.name ?? "?");
        if (a.auto_result === "review" && qn.type === "open") {
          const j = autoJudge(qn, a.payload);
          g.hint = j.hint;
        }
        groups.set(gk, g);
      }
    }
    const next = this.peekNext();
    const outline = this.snapshot.rounds.map((x, ri) => ({
      id: x.id,
      title: x.title,
      tiebreak: !!x.tiebreak,
      color: x.color,
      ended: st.endedRounds.includes(x.id),
      questions: x.questions.map((y, qi) => ({
        id: y.id,
        number: qi + 1,
        text: y.text,
        type: y.type,
        special: y.special,
        current: ri === st.cursor.r && qi === st.cursor.q,
        closed: st.closed.includes(y.id),
        revealed: st.revealed.includes(y.id),
        invalidated: st.invalidated.includes(y.id),
        skipped: st.skipped.includes(y.id),
        answers: this.currentAnswers(y.id).length,
        pending: full.pending.filter((p) => p.questionId === y.id).length,
      })),
    }));
    const displays = [...this.displays.values()];
    return {
      ...pub,
      host: {
        sessionId: this.id,
        code: this.code,
        displayKey: this.displayKey,
        isTest: this.isTest,
        status: this.status,
        cursor: st.cursor,
        state: {
          locked: st.locked,
          showOpenAnswers: st.showOpenAnswers,
          showDistribution: st.showDistribution,
          hintsShown: st.hintsShown,
          revealed: st.revealed,
          invalidated: st.invalidated,
          skipped: st.skipped,
          reactionsEnabled: st.reactionsEnabled,
          highlightAnswerId: st.highlightAnswerId,
          eligibleTeams: st.eligibleTeams,
          reviewing: st.reviewing,
          returnTo: st.returnTo,
          closedRounds: st.closedRounds,
          endedRounds: st.endedRounds,
          podiumSteps: this.podiumSteps(),
          wrappedConfig: st.wrappedConfig,
          startedAt: st.startedAt,
        },
        settings: this.settings,
        question: qn
          ? { ...qn, solutionText: displayAnswerOf(qn), effectiveTime: r ? effectiveTime(qn, r, this.settings) : null, roundTitle: r?.title ?? "" }
          : null,
        reveal: qn && r ? this.revealInfo(qn, r, true) : null,
        next,
        outline,
        teams: this.activeTeams().map((t) => {
          const a = qn ? answers.find((x) => x.team_id === t.id) : null;
          return {
            id: t.id,
            name: t.name,
            avatar: t.avatar,
            photo: this.photoUrls.get(t.id) ?? null,
            online: (this.presence.get(t.id) ?? 0) > 0,
            recoveryCode: t.recovery_code,
            total: full.totals[t.id] ?? 0,
            publicTotal: this.scores(true).totals[t.id] ?? 0,
            rank: rankedFull.find((x) => x.teamId === t.id)?.rank ?? null,
            publicRank: rankedPub.find((x) => x.teamId === t.id)?.rank ?? null,
            answered: !!a,
            eligible: this.eligibleTeamIds().includes(t.id),
            jokerRoundId: t.joker_round_id,
            perRound: full.perRound[t.id] ?? {},
          };
        }),
        removedTeams: [...this.teams.values()].filter((t) => t.removed).map((t) => ({ id: t.id, name: t.name })),
        answers: answers
          .map((a) => {
            const sc = perQ[a.team_id];
            return {
              id: a.id,
              teamId: a.team_id,
              teamName: this.teams.get(a.team_id)?.name ?? "?",
              text: qn ? describeAnswer(qn, a.payload) : "",
              payload: a.payload,
              status: sc?.status ?? "none",
              points: sc?.points ?? 0,
              fraction: sc?.fraction ?? 0,
              reasons: sc?.reasons ?? [],
              auto: a.auto_result,
              manual: a.manual_result,
              responseMs: a.response_ms,
              funny: a.funny,
              distance: qn?.type === "estimate" ? estimateDistance(qn, a.payload) : null,
              wager: qn ? st.wagers[a.team_id]?.[qn.id] ?? null : null,
            };
          })
          .sort((x, y) => (x.responseMs ?? 0) - (y.responseMs ?? 0)),
        groups: [...groups.values()].sort((a, b) => (a.status === "review" ? -1 : 0) - (b.status === "review" ? -1 : 0) || b.answerIds.length - a.answerIds.length),
        pending: full.pending.map((p) => {
          const f = this.findQuestion(p.questionId);
          const a = this.answers.find((x) => x.id === p.answerId);
          return {
            ...p,
            teamName: this.teams.get(p.teamId)?.name ?? "?",
            questionText: f?.question.text ?? "",
            answerText: f && a ? describeAnswer(f.question, a.payload) : "",
            solutionText: f ? displayAnswerOf(f.question) : "",
            hint: f && a && f.question.type === "open" ? autoJudge(f.question, a.payload).hint ?? null : null,
            partialAllowed: !!f?.question.partial,
          };
        }),
        adjustments: this.adjustments.map((a) => ({ ...a, teamName: this.teams.get(a.team_id)?.name ?? "?" })),
        leaderboardFull: this.leaderRows(false),
        leaderboardPublic: this.leaderRows(true),
        displays: { count: displays.length, everConnected: this.displayEverConnected, audio: displays.some((d) => d.audio), fullscreen: displays.some((d) => d.fullscreen), sizes: displays.map((d) => `${d.w}×${d.h}`) },
        undoLabel: this.undo.length ? this.undo[this.undo.length - 1].label : null,
        buzzer: st.buzzer.order.map((b) => ({ ...b, name: this.teams.get(b.teamId)?.name ?? "?" })),
        funny: this.answers
          .filter((a) => a.funny)
          .map((a) => {
            const f = this.findQuestion(a.question_id);
            return { id: a.id, team: this.teams.get(a.team_id)?.name ?? "", text: f ? describeAnswer(f.question, a.payload) : "", question: f?.question.text ?? "" };
          }),
        wager: qn?.special === "wager" ? this.activeTeams().map((t) => ({ teamId: t.id, name: t.name, wager: st.wagers[t.id]?.[qn.id] ?? null })) : null,
      },
    };
  }

  /* ================================================================ */
  /* Navigatie                                                         */
  /* ================================================================ */

  podiumSteps() {
    // derde, tweede, eerste plaats (per unieke positie) + volledige ranglijst
    const ranks = [...new Set(this.ranking(false).map((r) => r.rank))].filter((r) => r <= 3);
    return Math.min(3, ranks.length) + 1;
  }

  private nextPlayable(ri: number, qi: number): { r: number; q: number } | null {
    const r = this.snapshot.rounds[ri];
    if (!r) return null;
    for (let i = qi; i < r.questions.length; i++) {
      if (!this.state.skipped.includes(r.questions[i].id)) return { r: ri, q: i };
    }
    return null;
  }

  private isLastRound(ri: number) {
    for (let i = ri + 1; i < this.snapshot.rounds.length; i++) if (!this.snapshot.rounds[i].tiebreak) return false;
    return true;
  }

  private nextRoundIndex(ri: number) {
    for (let i = ri + 1; i < this.snapshot.rounds.length; i++) if (!this.snapshot.rounds[i].tiebreak) return i;
    return -1;
  }

  /** Beschrijving van wat 'Volgende' gaat doen */
  peekNext(): { label: string; action: string } {
    try {
      const plan = this.planNext();
      return { label: plan.label, action: plan.action };
    } catch {
      return { label: "—", action: "none" };
    }
  }

  private planNext(): { label: string; action: string; run: () => void } {
    const st = this.state;
    const r = this.round;
    const qn = this.question;
    switch (st.phase) {
      case "LOBBY":
        return { label: "Quiz starten", action: "start", run: () => this.startQuiz() };
      case "QUIZ_INTRO":
        return this.activeTeams().length
          ? { label: "Teams presenteren", action: "parade", run: () => this.teamsParade() }
          : { label: "Ronde 1 starten", action: "round", run: () => this.introRound(this.firstRound()) };
      case "TEAMS_PARADE":
        return { label: "Ronde 1 starten", action: "round", run: () => this.introRound(this.firstRound()) };
      case "ROUND_INTRO": {
        const n = this.nextPlayable(st.cursor.r, 0);
        if (!n) return { label: "Ronde afsluiten", action: "roundEnd", run: () => this.roundEnd() };
        return { label: `Vraag ${n.q + 1} tonen`, action: "show", run: () => this.showQuestion(n.r, n.q) };
      }
      case "QUESTION_PREVIEW":
        return { label: "Timer starten", action: "timer", run: () => this.startTimer() };
      case "COUNTDOWN":
        return { label: "Vraag direct starten", action: "activate", run: () => this.activate() };
      case "QUESTION_ACTIVE":
      case "QUESTION_PAUSED":
        return { label: "Antwoorden sluiten", action: "close", run: () => this.closeAnswers("host") };
      case "QUESTION_CLOSED":
      case "REVIEW":
        if (this.shouldRevealNow()) return { label: "Juiste antwoord tonen", action: "reveal", run: () => this.reveal() };
        return this.planAfterQuestion();
      case "ANSWER_REVEAL":
      case "ANSWER_DISTRIBUTION":
        if (st.reviewing) return this.planReviewNext();
        return this.planAfterQuestion();
      case "ROUND_END": {
        if (st.roundCloseAt) return { label: "Inleveren nu sluiten", action: "closeRound", run: () => this.closeRoundSubmissions() };
        if (r && !r.tiebreak && this.settings.revealMode === "round" && !st.reviewedRounds.includes(r.id) && r.questions.some((x) => !st.skipped.includes(x.id)))
          return { label: "Antwoorden van deze ronde onthullen", action: "review", run: () => this.startReview("round") };
        if (r && this.settings.revealMode === "end" && this.isLastRound(st.cursor.r) && !st.reviewing && !st.reviewedRounds.includes("__end"))
          return { label: "Alle antwoorden onthullen", action: "review", run: () => this.startReview("end") };
        return this.planAfterRound();
      }
      case "LEADERBOARD":
      case "BREAK":
      case "WHEEL": {
        const ret = st.returnTo;
        if (ret && st.phase !== "LEADERBOARD") return { label: "Terug naar de quiz", action: "return", run: () => this.returnFromOverlay() };
        if (ret && st.phase === "LEADERBOARD" && ret !== "ROUND_END" && ret !== "ADJES") return { label: "Terug naar de quiz", action: "return", run: () => this.returnFromOverlay() };
        return this.planAfterRound(true);
      }
      case "ADJES": {
        const step = st.adjes?.step ?? 3;
        if (step < 3) return { label: ["Rondeverliezers tonen", "Rondewinnaars laten kiezen", "Afrekening tonen"][step], action: "adjesStep", run: () => this.adjesCmd({ op: "step", delta: 1 }) };
        const after = this.planAfterRound(false, true);
        return { label: after.label, action: after.action, run: () => { this.finishAdjes(); after.run(); } };
      }
      case "FINAL_INTRO":
        return { label: "Derde plaats onthullen", action: "podium", run: () => this.podiumNext() };
      case "FINAL_PODIUM":
        return st.podiumStep >= this.podiumSteps()
          ? { label: "Quiz afronden", action: "finish", run: () => this.finish() }
          : { label: ["Derde plaats onthullen", "Tweede plaats onthullen", "Winnaar onthullen", "Volledige eindstand"][Math.min(3, st.podiumStep + (4 - this.podiumSteps()))] ?? "Volgende onthulling", action: "podium", run: () => this.podiumNext() };
      case "FINISHED":
        return { label: "Quiz Wrapped tonen", action: "wrapped", run: () => this.showWrapped(0) };
      case "WRAPPED":
        return { label: "Volgende terugblik", action: "wrappedNext", run: () => this.showWrapped(st.wrappedSlide + 1) };
    }
  }

  private firstRound() {
    const i = this.snapshot.rounds.findIndex((r) => !r.tiebreak);
    return i < 0 ? 0 : i;
  }

  private shouldRevealNow() {
    const r = this.round;
    const qn = this.question;
    if (!qn || !r) return false;
    if (this.state.revealed.includes(qn.id)) return false;
    return this.settings.revealMode === "question" || !!r.tiebreak || qn.type === "buzzer" || !!this.state.eligibleTeams;
  }

  private planAfterQuestion(): { label: string; action: string; run: () => void } {
    const st = this.state;
    const n = this.nextPlayable(st.cursor.r, st.cursor.q + 1);
    if (n) return { label: `Vraag ${n.q + 1} tonen`, action: "show", run: () => this.showQuestion(n.r, n.q) };
    return { label: "Ronde afsluiten", action: "roundEnd", run: () => this.roundEnd() };
  }

  private planReviewNext(): { label: string; action: string; run: () => void } {
    const st = this.state;
    const rv = st.reviewing!;
    let ri = st.cursor.r;
    let n = this.nextPlayable(ri, st.cursor.q + 1);
    if (!n && rv.scope === "end") {
      for (ri = st.cursor.r + 1; ri < this.snapshot.rounds.length && !n; ri++) {
        if (this.snapshot.rounds[ri].tiebreak) continue;
        n = this.nextPlayable(ri, 0);
      }
    }
    if (n) {
      const target = n;
      return { label: `Antwoord vraag ${target.q + 1} onthullen`, action: "reviewNext", run: () => this.reviewQuestion(target.r, target.q) };
    }
    return { label: "Onthulling afronden", action: "reviewDone", run: () => this.finishReview() };
  }

  private planAfterRound(fromOverlay = false, fromAdjes = false): { label: string; action: string; run: () => void } {
    const st = this.state;
    const r = this.round;
    const lbAllowed = this.settings.showLeaderboards && !this.isLeaderboardSecret();
    if (!fromOverlay && !fromAdjes && st.phase === "ROUND_END" && this.adjesPending())
      return { label: "De Adjes-afrekening", action: "adjes", run: () => this.startAdjes() };
    if (!fromOverlay && (st.phase === "ROUND_END" || fromAdjes) && lbAllowed && r && !r.tiebreak && !this.isLastRound(st.cursor.r))
      return { label: "Tussenstand tonen", action: "leaderboard", run: () => this.showLeaderboard({}) };
    const nr = this.nextRoundIndex(st.cursor.r);
    if (nr >= 0 && !r?.tiebreak) return { label: `Ronde ${nr + 1} starten`, action: "round", run: () => this.introRound(nr) };
    return { label: "Naar de finale", action: "final", run: () => this.finalIntro() };
  }

  /* ================================================================ */
  /* De Adjes-afrekening                                              */
  /* ================================================================ */

  private adjesPending() {
    const r = this.round;
    if (!this.settings.mechanics.adjes || !r || r.tiebreak || !r.questions.length) return false;
    if (this.state.adjesDone?.includes(r.id)) return false;
    return r.questions.every((x) => this.state.revealed.includes(x.id) || this.state.skipped.includes(x.id));
  }

  /** Bepaal rondewinnaars en -verliezers op basis van alleen de punten van deze ronde */
  startAdjes() {
    const r = this.round;
    if (!r) throw new CommandError("Er is geen actieve ronde.");
    this.pushState("Adjes-afrekening");
    this.clearTimers();
    this.go("ADJES");
    const per = this.scores(true).perRound;
    const teams = this.activeTeams();
    const points: Record<string, number> = {};
    for (const t of teams) points[t.id] = per[t.id]?.[r.id] ?? 0;
    const sorted = [...teams].sort((a, b) => points[b.id] - points[a.id] || a.name.localeCompare(b.name, "nl"));
    const n = sorted.length;
    const slots = n >= 4 ? 2 : n >= 2 ? 1 : 0;
    const winners = sorted.slice(0, slots).map((t) => t.id);
    const losers = sorted.slice(Math.max(slots, n - slots)).map((t) => t.id).reverse();
    const at = (i: number) => (sorted[i] ? points[sorted[i].id] : null);
    const tie = slots > 0 && ((n > slots && at(slots - 1) === at(slots)) || (n - slots - 1 >= 0 && at(n - slots) === at(n - slots - 1)));
    this.state.adjes = {
      roundId: r.id,
      roundNumber: this.state.cursor.r + 1,
      step: 0,
      winners,
      losers,
      points,
      assignments: losers.map((to) => ({ id: newId(), to, from: null, task: null, cancelled: false })),
      tie,
      few: n < 4,
      lastPick: null,
      spin: null,
    };
    this.bump();
  }

  finishAdjes() {
    const a = this.state.adjes;
    if (a && !this.state.adjesDone.includes(a.roundId)) this.state.adjesDone.push(a.roundId);
  }

  /** middernachtviering starten of afsluiten; fase, scores en timer blijven ongemoeid */
  midnightCmd(op: string) {
    if (op === "clock") this.state.midnightClock = this.state.midnightClock === false;
    else this.state.midnight = op === "start" ? { startedAt: this.now() } : null;
    this.bump();
  }

  /** quizmaster-bediening van de Adjes-afrekening */
  adjesCmd(msg: { op: string; delta?: number; winners?: string[]; losers?: string[]; from?: string; to?: string; id?: string; cancelled?: boolean; task?: number | null }) {
    const st = this.state;
    if (msg.op === "start") {
      if (!["ROUND_END", "LEADERBOARD", "ADJES"].includes(st.phase)) throw new CommandError("De Adjes-afrekening kan na het einde van een ronde.");
      if (st.phase === "LEADERBOARD") {
        st.returnTo = null;
        this.commitRanks();
      }
      return this.startAdjes();
    }
    if (msg.op === "skip") {
      const r = this.round;
      if (st.phase === "ADJES") {
        const after = this.planAfterRound(false, true);
        this.finishAdjes();
        return after.run();
      }
      if (r && !st.adjesDone.includes(r.id)) st.adjesDone.push(r.id);
      this.bump();
      return;
    }
    const a = st.adjes;
    if (st.phase !== "ADJES" || !a) throw new CommandError("De Adjes-afrekening is niet actief.");
    const active = new Set(this.activeTeams().map((t) => t.id));
    const find = (id?: string) => {
      const x = a.assignments.find((y) => y.id === id);
      if (!x) throw new CommandError("Deze opdracht bestaat niet.");
      return x;
    };
    switch (msg.op) {
      case "step":
        this.pushState("Adjes-stap");
        a.step = Math.max(0, Math.min(3, a.step + (msg.delta ?? 1)));
        break;
      case "set": {
        const winners = [...new Set(msg.winners ?? [])].filter((id) => active.has(id)).slice(0, 3);
        const losers = [...new Set(msg.losers ?? [])].filter((id) => active.has(id) && !winners.includes(id)).slice(0, 3);
        if ((msg.losers ?? []).some((id) => winners.includes(id))) throw new CommandError("Een team kan niet tegelijk winnaar en verliezer zijn.");
        this.pushState("Adjes-teams kiezen");
        const old = a.assignments;
        a.assignments = [
          ...losers.map((to) => old.find((x) => x.from === null && x.to === to) ?? { id: newId(), to, from: null, task: null, cancelled: false }),
          ...old.filter((x) => x.from !== null && winners.includes(x.from)),
        ];
        a.winners = winners;
        a.losers = losers;
        a.tie = false;
        break;
      }
      case "pick": {
        if (!msg.from || !a.winners.includes(msg.from)) throw new CommandError("Alleen een rondewinnaar kan een opdracht uitdelen.");
        if (!msg.to || !active.has(msg.to) || msg.to === msg.from) throw new CommandError("Kies een ander team.");
        this.pushState("Adje toewijzen");
        this.assignPick(a, msg.from, msg.to);
        break;
      }
      case "cancel":
        find(msg.id).cancelled = msg.cancelled ?? true;
        break;
      case "task": {
        const t = msg.task;
        find(msg.id).task = t === null || t === undefined ? null : Math.max(0, Math.min(ADJE_ALTERNATIVES.length - 1, Math.floor(t)));
        break;
      }
      case "spin": {
        const x = find(msg.id);
        const index = crypto.randomInt(ADJE_ALTERNATIVES.length);
        x.task = index;
        a.spin = { assignmentId: x.id, index, at: this.now() };
        break;
      }
      default:
        throw new CommandError("Onbekende Adjes-actie.");
    }
    this.bump();
  }

  private assignPick(a: AdjesState, from: string, to: string) {
    a.assignments = a.assignments.filter((x) => x.from !== from);
    a.assignments.push({ id: newId(), to, from, task: null, cancelled: false });
    a.lastPick = { from, to, at: this.now() };
  }

  /** een rondewinnaar kiest op de telefoon wie de feestopdracht krijgt */
  adjesPick(teamId: string, to: string) {
    const a = this.state.adjes;
    if (this.state.phase !== "ADJES" || !a || a.step < 2) throw new CommandError("Je kunt nu nog niet kiezen.");
    if (!a.winners.includes(teamId)) throw new CommandError("Alleen de rondewinnaars mogen een opdracht uitdelen.");
    if (a.assignments.some((x) => x.from === teamId)) throw new CommandError("Jullie hebben al gekozen.");
    if (to === teamId || !this.activeTeams().some((t) => t.id === to)) throw new CommandError("Kies een ander team.");
    this.assignPick(a, teamId, to);
    this.bump();
  }

  /* ================================================================ */
  /* Commando's                                                        */
  /* ================================================================ */

  /** wordt gezet als de quizmaster een waarschuwing bij 'Volgende' heeft bevestigd */
  private forceNext = false;

  next(force = false) {
    const plan = this.planNext();
    this.forceNext = force;
    try {
      plan.run();
    } finally {
      this.forceNext = false;
    }
  }

  startQuiz() {
    this.pushState("Quiz starten");
    this.state.startedAt = this.now();
    if (this.settings.mechanics.openingAnimation) this.go("QUIZ_INTRO");
    else return this.introRound(this.firstRound(), true);
    this.bump();
  }

  teamsParade() {
    this.pushState("Teampresentatie");
    this.go("TEAMS_PARADE");
    this.bump();
  }

  introRound(ri: number, skipPush = false) {
    const r = this.snapshot.rounds[ri];
    if (!r) throw new CommandError("Deze ronde bestaat niet.");
    if (!skipPush) this.pushState(`Ronde ${ri + 1} starten`);
    this.clearTimers();
    this.go("ROUND_INTRO");
    if (!this.state.startedAt) this.state.startedAt = this.now();
    this.state.cursor = { r: ri, q: -1 };
    this.state.reviewing = null;
    this.state.returnTo = null;
    this.state.eligibleTeams = null;
    this.state.roundCloseAt = null;
    this.state.leaderboard.page = 0;
    this.resetQuestionUi();
    this.bump();
  }

  private resetQuestionUi() {
    const st = this.state;
    st.timer = { durationMs: null, endsAt: null, remainingMs: null, startedAt: null, running: false };
    st.countdownEndsAt = null;
    st.revealStep = 0;
    st.showOpenAnswers = false;
    st.showDistribution = false;
    st.highlightAnswerId = null;
    st.hintsShown = 0;
    st.buzzer = { open: false, order: [] };
    st.media = { action: "idle", seq: st.media.seq + 1, at: this.now(), target: "audio" };
  }

  showQuestion(ri: number, qi: number, opts: { push?: boolean; eligible?: string[] | null } = {}) {
    const r = this.snapshot.rounds[ri];
    const qn = r?.questions[qi];
    if (!qn) throw new CommandError("Deze vraag bestaat niet.");
    if (opts.push !== false) this.pushState(`Vraag ${qi + 1} tonen`);
    this.clearTimers();
    this.go("QUESTION_PREVIEW");
    const changedRound = ri !== this.state.cursor.r;
    this.state.cursor = { r: ri, q: qi };
    if (changedRound) this.state.reviewing = null;
    this.state.eligibleTeams = opts.eligible ?? null;
    this.state.returnTo = null;
    this.resetQuestionUi();
    const secs = effectiveTime(qn, r, this.settings);
    this.state.timer.durationMs = secs === null ? null : secs * 1000;
    this.state.timer.remainingMs = this.state.timer.durationMs;
    const hasMedia = !!(qn.audio || qn.video);
    if (!this.settings.manualTimerStart && !(qn.startTimerAfterMedia && hasMedia) && qn.special !== "wager") {
      this.startTimer(false);
      return;
    }
    if (hasMedia) this.state.media = { action: "play", seq: this.state.media.seq + 1, at: this.now(), target: qn.video ? "video" : "audio" };
    this.bump();
  }

  startTimer(push = true) {
    if (this.state.phase !== "QUESTION_PREVIEW") throw new CommandError("Toon eerst een vraag.");
    if (push) this.pushState("Timer starten");
    if (this.settings.countdownBeforeQuestion) {
      this.go("COUNTDOWN");
      this.state.countdownEndsAt = this.now() + COUNTDOWN_MS;
      this.schedule(this.state.countdownEndsAt, () => this.activate());
      this.bump();
    } else this.activate();
  }

  activate() {
    if (this.state.phase !== "COUNTDOWN" && this.state.phase !== "QUESTION_PREVIEW") return;
    const qn = this.question;
    if (!qn) return;
    this.clearTimers();
    this.go("QUESTION_ACTIVE");
    const now = this.now();
    const t = this.state.timer;
    t.startedAt = now;
    t.running = true;
    t.remainingMs = t.durationMs;
    t.endsAt = t.durationMs === null ? null : now + t.durationMs;
    this.state.countdownEndsAt = null;
    this.state.hintsShown = qn.hints.length ? 1 : 0;
    if (qn.type === "buzzer") this.state.buzzer = { open: true, order: [] };
    if (t.endsAt) this.schedule(t.endsAt, () => this.onTimeUp());
    this.ensureTicker();
    this.bump();
  }

  pauseTimer() {
    if (this.state.phase !== "QUESTION_ACTIVE") throw new CommandError("Er loopt geen timer.");
    this.pushState("Timer pauzeren");
    this.clearTimers();
    const t = this.state.timer;
    t.remainingMs = t.endsAt ? Math.max(0, t.endsAt - this.now()) : null;
    t.endsAt = null;
    t.running = false;
    this.go("QUESTION_PAUSED");
    this.ensureTicker();
    this.bump();
  }

  resumeTimer() {
    if (this.state.phase !== "QUESTION_PAUSED") throw new CommandError("De timer is niet gepauzeerd.");
    this.pushState("Timer hervatten");
    const t = this.state.timer;
    t.running = true;
    if (t.durationMs !== null) {
      t.endsAt = this.now() + (t.remainingMs ?? 0);
      this.schedule(t.endsAt, () => this.onTimeUp());
    }
    this.go("QUESTION_ACTIVE");
    this.ensureTicker();
    this.bump();
  }

  toggleTimer() {
    if (this.state.phase === "QUESTION_PREVIEW") return this.startTimer();
    if (this.state.phase === "QUESTION_ACTIVE") return this.pauseTimer();
    if (this.state.phase === "QUESTION_PAUSED") return this.resumeTimer();
    throw new CommandError("Er is nu geen timer om te starten of pauzeren.");
  }

  addTime(seconds: number) {
    const ms = Math.max(1, Math.min(600, seconds)) * 1000;
    const t = this.state.timer;
    if (t.durationMs === null) throw new CommandError("Deze vraag heeft geen tijdslimiet.");
    if (!["QUESTION_ACTIVE", "QUESTION_PAUSED", "QUESTION_PREVIEW", "COUNTDOWN"].includes(this.state.phase)) throw new CommandError("Tijd toevoegen kan alleen tijdens een vraag.");
    t.durationMs += ms;
    if (t.running && t.endsAt) {
      t.endsAt += ms;
      this.clearTimers();
      this.schedule(t.endsAt, () => this.onTimeUp());
    } else t.remainingMs = (t.remainingMs ?? 0) + ms;
    this.bump();
  }

  closeAnswers(by: "host" | "timer" | "all") {
    if (!["QUESTION_ACTIVE", "QUESTION_PAUSED"].includes(this.state.phase)) {
      if (by === "host") throw new CommandError("Er zijn geen open antwoorden om te sluiten.");
      return;
    }
    if (by === "host") this.pushState("Antwoorden sluiten");
    this.clearTimers();
    const qn = this.question!;
    const t = this.state.timer;
    t.remainingMs = t.endsAt ? Math.max(0, t.endsAt - this.now()) : 0;
    t.endsAt = null;
    t.running = false;
    this.state.buzzer.open = false;
    if (!this.state.closed.includes(qn.id)) this.state.closed.push(qn.id);
    this.go("QUESTION_CLOSED");
    this.logEvent("close", { questionId: qn.id, by });
    this.ensureTicker();
    if (this.settings.autoReveal && this.shouldRevealNow()) {
      const pending = this.scores(false).pending.filter((p) => p.questionId === qn.id).length;
      if (!pending) {
        this.bump();
        const v = this.state.version;
        this.schedule(this.now() + 2200, () => {
          if (this.state.version === v && this.state.phase === "QUESTION_CLOSED") {
            try {
              this.reveal(true);
            } catch {}
          }
        });
        return;
      }
    }
    this.bump();
  }

  reopenAnswers(seconds: number) {
    const qn = this.question;
    if (!qn || !["QUESTION_CLOSED", "REVIEW"].includes(this.state.phase)) throw new CommandError("Alleen een gesloten vraag kan opnieuw worden opengesteld.");
    if (this.state.revealed.includes(qn.id)) throw new CommandError("Het antwoord is al onthuld. Speel de vraag opnieuw met een nieuwe poging.");
    this.pushState("Antwoorden opnieuw openstellen");
    this.state.closed = this.state.closed.filter((x) => x !== qn.id);
    const t = this.state.timer;
    const ms = Math.max(5, seconds) * 1000;
    t.durationMs = (t.durationMs ?? 0) + ms;
    t.running = true;
    t.endsAt = this.now() + ms;
    t.startedAt = t.startedAt ?? this.now();
    this.schedule(t.endsAt, () => this.onTimeUp());
    if (qn.type === "buzzer") this.state.buzzer.open = true;
    this.go("QUESTION_ACTIVE");
    this.bump();
  }

  openReview() {
    if (this.state.phase !== "QUESTION_CLOSED") throw new CommandError("Sluit eerst de antwoorden.");
    this.go("REVIEW");
    this.bump();
  }

  reveal(force = false) {
    force = force || this.forceNext;
    const qn = this.question;
    if (!qn) throw new CommandError("Er is geen vraag om te onthullen.");
    if (!["QUESTION_CLOSED", "REVIEW", "ANSWER_REVEAL", "ANSWER_DISTRIBUTION", "QUESTION_PREVIEW"].includes(this.state.phase))
      throw new CommandError("Sluit eerst de antwoorden voordat je het juiste antwoord toont.");
    const pending = this.scores(false).pending.filter((p) => p.questionId === qn.id).length;
    if (pending && !force) throw new CommandError(`Er ${pending === 1 ? "is nog 1 antwoord" : `zijn nog ${pending} antwoorden`} niet beoordeeld.`, "Toch onthullen? Onbeoordeelde antwoorden tellen als 0 punten tot je ze beoordeelt.");
    this.pushState("Antwoord onthullen");
    if (!this.state.closed.includes(qn.id)) this.state.closed.push(qn.id);
    this.revealQuestionInternal(qn.id);
    this.go("ANSWER_REVEAL");
    this.state.revealStep = 0;
    if (qn.video && qn.clip && qn.clip.revealStart !== null) {
      this.state.media = { action: "play", seq: this.state.media.seq + 1, at: this.now(), target: "video", segment: "reveal", restart: true };
    }
    if (this.state.tool?.questionId === qn.id) this.state.tool.revealed = true;
    this.bump();
  }

  private revealQuestionInternal(qid: string) {
    const before = Object.fromEntries(this.ranking(true).map((r) => [r.teamId, r.rank]));
    if (!this.state.revealed.includes(qid)) {
      this.state.revealed.push(qid);
      this.scoreCache = null;
      const after = this.ranking(true);
      const f = this.findQuestion(qid);
      this.state.rankHistory.push({
        label: f ? `R${f.ri + 1}V${f.qi + 1}` : qid,
        ranks: Object.fromEntries(after.map((r) => [r.teamId, r.rank])),
        scores: Object.fromEntries(after.map((r) => [r.teamId, r.total])),
      });
      if (!Object.keys(this.state.leaderboard.prevRanks).length) this.state.leaderboard.prevRanks = before;
    }
  }

  toggleDistribution() {
    if (this.state.phase === "ANSWER_REVEAL") this.go("ANSWER_DISTRIBUTION");
    else if (this.state.phase === "ANSWER_DISTRIBUTION") this.go("ANSWER_REVEAL");
    else throw new CommandError("Onthul eerst het juiste antwoord.");
    this.bump();
  }

  toggleOpenAnswers() {
    this.state.showOpenAnswers = !this.state.showOpenAnswers;
    this.bump();
  }

  revealStepNext() {
    const qn = this.question;
    if (!qn || qn.type !== "mc") throw new CommandError("Stapsgewijze onthulling werkt bij meerkeuzevragen.");
    if (!["QUESTION_CLOSED", "REVIEW"].includes(this.state.phase)) throw new CommandError("Sluit eerst de antwoorden.");
    const wrong = qn.options.filter((o) => !qn.solution.correct.includes(o.id)).length;
    if (this.state.revealStep >= wrong) return this.reveal();
    this.state.revealStep++;
    this.bump();
  }

  highlight(answerId: string | null) {
    if (answerId && !this.answers.some((a) => a.id === answerId)) throw new CommandError("Antwoord niet gevonden.");
    this.state.highlightAnswerId = answerId;
    this.bump();
  }

  async markFunny(answerId: string, funny: boolean) {
    const a = this.answers.find((x) => x.id === answerId);
    if (!a) throw new CommandError("Antwoord niet gevonden.");
    await q(`UPDATE answers SET funny = $2 WHERE id = $1`, [answerId, funny]);
    a.funny = funny;
    this.touchData();
    this.bump();
  }

  showLeaderboard(opts: { mode?: "top5" | "top10" | "all"; page?: number; force?: boolean }) {
    if (this.forceNext) opts = { ...opts, force: true };
    const st = this.state;
    const pending = this.scores(false).pending.filter((p) => st.revealed.includes(p.questionId)).length;
    if (pending && !opts.force && st.phase !== "LEADERBOARD")
      throw new CommandError(`Er ${pending === 1 ? "is nog 1 onthuld antwoord" : `zijn nog ${pending} onthulde antwoorden`} niet beoordeeld.`, "Tussenstand toch tonen?");
    if (st.phase !== "LEADERBOARD") {
      if (["QUESTION_ACTIVE", "QUESTION_PAUSED", "COUNTDOWN"].includes(st.phase)) throw new CommandError("Sluit eerst de vraag voordat je de tussenstand toont.");
      this.pushState("Tussenstand tonen");
      st.returnTo = st.phase;
      this.go("LEADERBOARD");
      st.leaderboard.page = 0;
      void this.storeResult(this.round ? `round:${this.round.id}` : "lobby");
    }
    if (opts.mode) {
      st.leaderboard.mode = opts.mode;
      st.leaderboard.page = 0;
    }
    if (opts.page !== undefined) st.leaderboard.page = Math.max(0, opts.page);
    this.bump();
  }

  /** na het tonen van de tussenstand worden de huidige posities de nieuwe referentie */
  private commitRanks() {
    this.state.leaderboard.prevRanks = Object.fromEntries(this.ranking(true).map((r) => [r.teamId, r.rank]));
  }

  returnFromOverlay() {
    const st = this.state;
    const ret = st.returnTo ?? "ROUND_INTRO";
    if (st.phase === "LEADERBOARD") this.commitRanks();
    this.pushState("Terug naar de quiz");
    st.returnTo = null;
    st.breakInfo = st.phase === "BREAK" ? null : st.breakInfo;
    // een actieve fase kan niet hersteld worden; ga terug naar de vraag zonder timer
    const target: Phase = ["QUESTION_ACTIVE", "QUESTION_PAUSED", "COUNTDOWN"].includes(ret) ? "QUESTION_CLOSED" : ret;
    st.phase = target; // overgang is gecontroleerd bij het openen van de overlay
    if (target === "QUESTION_CLOSED" && this.question && !st.closed.includes(this.question.id)) st.closed.push(this.question.id);
    this.bump();
  }

  roundEnd() {
    const r = this.round;
    if (!r) throw new CommandError("Er is geen actieve ronde.");
    this.pushState("Ronde afsluiten");
    this.clearTimers();
    this.go("ROUND_END");
    if (!this.state.endedRounds.includes(r.id)) this.state.endedRounds.push(r.id);
    if (this.settings.revealMode !== "question" && this.settings.allowChangeUntilRoundClose && r.submitSeconds > 0 && !this.state.closedRounds.includes(r.id)) {
      this.state.roundCloseAt = this.now() + r.submitSeconds * 1000;
      this.schedule(this.state.roundCloseAt, () => this.closeRoundSubmissions());
    } else if (!this.state.closedRounds.includes(r.id)) this.state.closedRounds.push(r.id);
    this.bump();
  }

  closeRoundSubmissions() {
    const r = this.round;
    this.state.roundCloseAt = null;
    if (r && !this.state.closedRounds.includes(r.id)) this.state.closedRounds.push(r.id);
    this.bump();
  }

  startReview(scope: "round" | "end") {
    const st = this.state;
    const startR = scope === "end" ? this.firstRound() : st.cursor.r;
    let n: { r: number; q: number } | null = null;
    for (let ri = startR; ri < this.snapshot.rounds.length && !n; ri++) {
      if (this.snapshot.rounds[ri].tiebreak) continue;
      n = this.nextPlayable(ri, 0);
      if (scope === "round") break;
    }
    if (!n) throw new CommandError("Er zijn geen vragen om te onthullen.");
    // alle betrokken rondes sluiten
    for (let ri = startR; ri <= (scope === "end" ? this.snapshot.rounds.length - 1 : st.cursor.r); ri++) {
      const id = this.snapshot.rounds[ri].id;
      if (!st.closedRounds.includes(id)) st.closedRounds.push(id);
    }
    st.roundCloseAt = null;
    st.reviewing = { scope, roundIndex: st.cursor.r };
    this.reviewQuestion(n.r, n.q, true);
  }

  reviewQuestion(ri: number, qi: number, first = false, force = false) {
    force = force || this.forceNext;
    const r = this.snapshot.rounds[ri];
    const qn = r?.questions[qi];
    if (!qn) throw new CommandError("Vraag niet gevonden.");
    const pending = this.scores(false).pending.filter((p) => p.questionId === qn.id).length;
    if (pending && !force) throw new CommandError(`Vraag ${qi + 1} heeft nog ${pending} onbeoordeelde antwoorden.`, "Toch onthullen?");
    const reviewing = this.state.reviewing;
    this.pushState(`Antwoord vraag ${qi + 1} onthullen`);
    this.clearTimers();
    this.state.phase = "ANSWER_REVEAL";
    this.state.cursor = { r: ri, q: qi };
    this.state.reviewing = reviewing;
    this.resetQuestionUi();
    if (!this.state.closed.includes(qn.id)) this.state.closed.push(qn.id);
    this.revealQuestionInternal(qn.id);
    this.bump();
    void first;
  }

  finishReview() {
    const st = this.state;
    const rv = st.reviewing;
    if (!rv) return;
    this.pushState("Onthulling afronden");
    if (rv.scope === "round") st.reviewedRounds.push(this.round!.id);
    else st.reviewedRounds.push("__end", ...this.snapshot.rounds.map((r) => r.id));
    st.reviewing = null;
    st.phase = "ROUND_END";
    this.bump();
  }

  startBreak(minutes: number | null, message: string | null, showQr: boolean) {
    const st = this.state;
    if (["QUESTION_ACTIVE", "QUESTION_PAUSED", "COUNTDOWN"].includes(st.phase)) throw new CommandError("Sluit eerst de vraag voordat je een pauze start.");
    this.pushState("Pauze starten");
    const returnTo = st.phase === "BREAK" ? st.breakInfo?.returnTo ?? "ROUND_INTRO" : st.phase;
    this.go("BREAK");
    st.returnTo = returnTo;
    st.breakInfo = {
      message: message?.trim() || this.settings.breakMessage,
      endsAt: minutes ? this.now() + minutes * 60_000 : null,
      showQr,
      returnTo,
    };
    this.bump();
  }

  spinWheel() {
    const items = this.settings.mechanics.wheelItems.filter((x) => x.trim());
    const list = items.length >= 2 ? items : this.activeTeams().map((t) => t.name);
    if (list.length < 2) throw new CommandError("Voeg minimaal twee items aan het rad toe (of laat teams deelnemen).");
    const st = this.state;
    if (["QUESTION_ACTIVE", "QUESTION_PAUSED", "COUNTDOWN"].includes(st.phase)) throw new CommandError("Sluit eerst de vraag.");
    if (st.phase !== "WHEEL") {
      this.pushState("Rad van fortuin");
      st.returnTo = st.phase;
      this.go("WHEEL");
    }
    st.wheel = { spinning: true, resultIndex: crypto.randomInt(list.length), seq: (st.wheel?.seq ?? 0) + 1, items: list };
    this.logEvent("wheel", { result: list[st.wheel.resultIndex!] });
    this.bump();
  }

  finalIntro(force = false) {
    force = force || this.forceNext;
    const pending = this.scores(false).pending.length;
    if (pending && !force) throw new CommandError(`Er ${pending === 1 ? "is nog 1 antwoord" : `zijn nog ${pending} antwoorden`} niet beoordeeld.`, "Toch door naar de einduitslag?");
    if (this.settings.revealMode !== "question") {
      const unrevealed = this.snapshot.rounds.flatMap((r) => r.questions).filter((x) => this.state.closed.includes(x.id) && !this.state.revealed.includes(x.id));
      if (unrevealed.length && !force) throw new CommandError(`${unrevealed.length} vragen zijn nog niet onthuld.`, "De einduitslag telt alle vragen mee. Toch doorgaan?");
    }
    this.pushState("Finale");
    this.clearTimers();
    // de einduitslag telt alles mee
    for (const r of this.snapshot.rounds) for (const x of r.questions) if (this.state.closed.includes(x.id)) this.revealQuestionInternal(x.id);
    this.go("FINAL_INTRO");
    this.state.podiumStep = 0;
    this.state.returnTo = null;
    this.bump();
  }

  podiumNext() {
    if (this.state.phase === "FINAL_INTRO") {
      this.go("FINAL_PODIUM");
      this.state.podiumStep = 0;
    }
    if (this.state.phase !== "FINAL_PODIUM") throw new CommandError("Start eerst de finale.");
    this.pushState("Podium");
    this.state.podiumStep = Math.min(this.podiumSteps(), this.state.podiumStep + 1);
    this.bump();
  }

  finish() {
    this.pushState("Quiz afronden");
    this.clearTimers();
    this.go("FINISHED");
    this.state.finishedAt = this.now();
    this.state.podiumStep = this.podiumSteps();
    void this.storeResult("final");
    this.bump();
  }

  endQuiz() {
    this.pushState("Quiz beëindigen");
    this.clearTimers();
    for (const r of this.snapshot.rounds) for (const x of r.questions) if (this.state.closed.includes(x.id)) this.revealQuestionInternal(x.id);
    this.state.phase = "FINISHED";
    this.state.finishedAt = this.now();
    this.state.podiumStep = this.podiumSteps();
    void this.storeResult("final");
    this.bump();
  }

  showWrapped(slide: number) {
    if (this.state.phase !== "WRAPPED") this.go("WRAPPED");
    const max = (this.wrapped()?.stats.length ?? 0) + 2;
    this.state.wrappedSlide = Math.max(0, Math.min(max, slide));
    this.bump();
  }

  setWrappedConfig(keys: string[] | null) {
    this.state.wrappedConfig = keys;
    this.wrappedCache = null;
    this.bump();
  }

  wrapped() {
    const v = this.dataVersion * 1e6 + this.state.revealed.length + (this.state.wrappedConfig?.join(",").length ?? 0);
    if (!this.wrappedCache || this.wrappedCache.v !== v) {
      this.wrappedCache = { v, data: computeWrapped(this) };
    }
    return this.wrappedCache.data;
  }

  private async storeResult(scope: string) {
    const data = { at: this.now(), leaderboard: this.leaderRows(false) };
    await q(`INSERT INTO results(session_id, scope, data) VALUES ($1,$2,$3) ON CONFLICT (session_id, scope) DO UPDATE SET data = EXCLUDED.data, created_at = now()`, [
      this.id,
      scope,
      JSON.stringify(data),
    ]).catch(() => {});
  }

  /* ---- vraagbeheer tijdens het spel ---- */

  skipQuestion() {
    const qn = this.question;
    if (!qn) throw new CommandError("Er is geen vraag om over te slaan.");
    this.pushState("Vraag overslaan");
    this.clearTimers();
    if (!this.state.skipped.includes(qn.id)) this.state.skipped.push(qn.id);
    this.state.closed = this.state.closed.filter((x) => x !== qn.id);
    this.state.revealed = this.state.revealed.filter((x) => x !== qn.id);
    const n = this.nextPlayable(this.state.cursor.r, this.state.cursor.q + 1);
    this.state.phase = "QUESTION_PREVIEW"; // tijdelijk, voor geldige overgang
    if (n) this.showQuestion(n.r, n.q, { push: false });
    else {
      this.state.phase = "QUESTION_CLOSED";
      this.go("ROUND_END");
      if (this.round && !this.state.endedRounds.includes(this.round.id)) this.state.endedRounds.push(this.round.id);
      if (this.round && !this.state.closedRounds.includes(this.round.id)) this.state.closedRounds.push(this.round.id);
      this.bump();
    }
  }

  invalidateQuestion(qid: string, invalid: boolean) {
    const f = this.findQuestion(qid);
    if (!f) throw new CommandError("Vraag niet gevonden.");
    this.pushState(invalid ? "Vraag ongeldig verklaren" : "Vraag weer geldig maken");
    this.state.invalidated = this.state.invalidated.filter((x) => x !== qid);
    if (invalid) this.state.invalidated.push(qid);
    this.logEvent("invalidate", { qid, invalid });
    this.bump();
  }

  replayQuestion() {
    const qn = this.question;
    if (!qn) throw new CommandError("Er is geen vraag om opnieuw te spelen.");
    this.pushState("Vraag opnieuw spelen");
    this.state.attempts[qn.id] = this.attemptOf(qn.id) + 1;
    this.state.closed = this.state.closed.filter((x) => x !== qn.id);
    this.state.revealed = this.state.revealed.filter((x) => x !== qn.id);
    for (const w of Object.values(this.state.wagers)) delete w[qn.id];
    this.state.phase = "QUESTION_PREVIEW";
    this.touchData();
    this.showQuestion(this.state.cursor.r, this.state.cursor.q, { push: false, eligible: this.state.eligibleTeams });
  }

  setEligible(teamIds: string[] | null) {
    if (!["QUESTION_PREVIEW", "ROUND_INTRO"].includes(this.state.phase)) throw new CommandError("Selecteer teams voordat de timer start.");
    if (teamIds && teamIds.length < 1) throw new CommandError("Kies minimaal één team.");
    this.state.eligibleTeams = teamIds ? teamIds.filter((id) => this.teams.has(id)) : null;
    this.bump();
  }

  /** Beslissingsvraag (schatting) voor teams die gelijk staan */
  createTiebreak(text: string, value: number, unit: string, teamIds: string[]) {
    if (teamIds.length < 2) throw new CommandError("Kies minimaal twee teams die gelijk staan.");
    if (!text.trim()) throw new CommandError("Vul de vraag in.");
    if (["QUESTION_ACTIVE", "QUESTION_PAUSED", "COUNTDOWN"].includes(this.state.phase)) throw new CommandError("Sluit eerst de huidige vraag.");
    this.pushState("Beslissingsvraag");
    const qn = normalizeQuestion(QuestionSchema.parse({
      id: "tb" + crypto.randomBytes(5).toString("hex"),
      type: "estimate",
      text: text.trim(),
      notes: "",
      explanation: "",
      image: null,
      audio: null,
      video: null,
      gallery: [],
      answerImage: null,
      imageEffect: "none",
      imageEffectSeconds: 20,
      startTimerAfterMedia: false,
      time: { mode: "custom", seconds: 30 },
      points: 0,
      special: "none",
      partial: false,
      options: [],
      items: [],
      rightItems: [],
      listCount: 3,
      unit: unit.trim(),
      reference: "",
      hints: [],
      hintIntervalSeconds: 8,
      mapImage: null,
      solution: { correct: [], accepted: [], value, tolerance: 0, order: [], pairs: {}, point: null, displayAnswer: "" },
    }));
    const count = this.snapshot.rounds.filter((r) => r.tiebreak).length + 1;
    const round: SnapshotRound = {
      id: "tbr" + crypto.randomBytes(5).toString("hex"),
      title: count > 1 ? `Beslissingsvraag ${count}` : "Beslissingsvraag",
      description: "Alleen de teams die gelijk staan spelen mee. Wie het dichtst bij zit, wint.",
      image: null,
      color: "#F5C542",
      time: { mode: "custom", seconds: 30 },
      theme: "auto",
      mystery: false,
      submitSeconds: 0,
      questions: [qn],
      tiebreak: true,
      eligible: teamIds,
    };
    this.snapshot.rounds.push(round);
    const ri = this.snapshot.rounds.length - 1;
    this.clearTimers();
    this.state.phase = "ROUND_INTRO";
    this.state.cursor = { r: ri, q: -1 };
    this.state.reviewing = null;
    this.state.returnTo = null;
    this.resetQuestionUi();
    this.bump();
  }

  /* ---- media ---- */

  media(action: "play" | "pause" | "restart", segment?: "question" | "reveal") {
    const qn = this.question;
    if (!qn || !(qn.audio || qn.video)) throw new CommandError("Deze vraag heeft geen audio of video.");
    const target = qn.video ? "video" : "audio";
    const seg = segment ?? this.state.media.segment ?? "question";
    this.state.media = { action: action === "pause" ? "pause" : "play", seq: this.state.media.seq + 1, at: this.now(), target, segment: seg, restart: action === "restart" };
    this.bump();
  }

  /** Ga terug naar de vorige vraag (antwoorden en beoordelingen blijven bewaard) */
  setAv(p: { volume?: number; muted?: boolean; motion?: string }) {
    const cur = this.state.av ?? { volume: this.settings.volume ?? 70, muted: false, motion: this.settings.motion ?? "full" };
    if (p.volume !== undefined && Number.isFinite(p.volume)) cur.volume = Math.max(0, Math.min(100, Math.round(p.volume)));
    if (p.muted !== undefined) cur.muted = !!p.muted;
    if (p.motion === "full" || p.motion === "reduced" || p.motion === "off") cur.motion = p.motion;
    this.state.av = cur;
    this.bump();
  }

  prevQuestion() {
    let { r: ri, q: qi } = this.state.cursor;
    let target = qi - 1;
    while (ri >= 0 && target < 0) {
      ri--;
      if (ri < 0) break;
      target = this.snapshot.rounds[ri].questions.length - 1;
    }
    if (ri < 0 || target < 0) throw new CommandError("Er is geen vorige vraag.");
    this.showQuestion(ri, target);
  }

  /* ---- challenge-hulpmiddelen ---- */

  tool(op: string, arg: { index?: number; value?: number | boolean | null; teamId?: string | null }) {
    const qn = this.question;
    if (!qn || qn.type !== "challenge") throw new CommandError("Dit hulpmiddel hoort bij een challenge.");
    const c = qn.challenge;
    const size = c?.tool === "attempts" ? c.count || 3 : c?.tool === "judges" ? c.count || 5 : 0;
    const fresh = (teamId: string | null): NonNullable<GameState["tool"]> => ({ questionId: qn.id, teamId, startedAt: null, elapsedMs: null, marks: Array(size).fill(null), count: 0, value: null, revealed: false, seq: (this.state.tool?.seq ?? 0) + 1 });
    let t = this.state.tool?.questionId === qn.id ? this.state.tool : fresh(null);
    const now = this.now();
    switch (op) {
      case "reset":
        t = fresh(arg.teamId === undefined ? t.teamId : arg.teamId ?? null);
        break;
      case "team":
        t = fresh(arg.teamId ?? null);
        break;
      case "start":
        t.startedAt = now;
        t.elapsedMs = null;
        t.revealed = false;
        break;
      case "stop":
        if (t.startedAt === null) throw new CommandError("De stopwatch loopt niet.");
        t.elapsedMs = now - t.startedAt;
        t.startedAt = null;
        break;
      case "mark": {
        const i = Number(arg.index);
        if (!Number.isInteger(i) || i < 0 || i >= t.marks.length) throw new CommandError("Ongeldige proef.");
        t.marks[i] = arg.value === null ? null : !!arg.value;
        break;
      }
      case "inc":
        t.count = Math.min(999, t.count + 1);
        break;
      case "dec":
        t.count = Math.max(0, t.count - 1);
        break;
      case "set": {
        const v = arg.value === null ? null : Number(arg.value);
        if (v !== null && !Number.isFinite(v)) throw new CommandError("Vul een geldig getal in.");
        if (c?.tool === "counter") t.count = Math.max(0, Math.round(v ?? 0));
        else t.value = v === null ? null : Math.round(v * 10) / 10;
        break;
      }
      case "reveal":
        t.revealed = true;
        break;
      case "hide":
        t.revealed = false;
        break;
      default:
        throw new CommandError("Onbekende actie voor het hulpmiddel.");
    }
    t.seq++;
    this.state.tool = t;
    this.bump();
  }

  /** Beoordeel een challenge: geslaagd (+punten), mislukt (−straf) of overgeslagen (0). Een nieuw oordeel vervangt het oude. */
  async challengeJudge(teamId: string, result: "passed" | "failed" | "skipped" | "reset") {
    const qn = this.question;
    if (!qn || qn.type !== "challenge") throw new CommandError("Er is geen challenge actief.");
    const t = this.teams.get(teamId);
    if (!t || t.removed) throw new CommandError("Team niet gevonden.");
    const join = result !== "skipped";
    const manual = result === "passed" ? "correct" : result === "failed" ? "incorrect" : null;
    const mscore = result === "passed" ? 1 : result === "failed" ? 0 : null;
    let a = this.currentAnswers(qn.id).find((x) => x.team_id === teamId);
    const payload = { join: result === "reset" ? !!a?.payload?.join : join };
    const auto = autoJudge(qn, payload);
    if (a) {
      this.undo.push({ kind: "judge", label: "Challenge-oordeel", items: [{ id: a.id, manual_result: a.manual_result, manual_score: a.manual_score }] });
      if (this.undo.length > UNDO_LIMIT) this.undo.shift();
      await q(`UPDATE answers SET payload = $2, auto_result = $3, auto_score = $4, manual_result = $5, manual_score = $6 WHERE id = $1`, [a.id, JSON.stringify(payload), auto.result, auto.score, manual, mscore]);
      Object.assign(a, { payload, auto_result: auto.result, auto_score: auto.score, manual_result: manual, manual_score: mscore });
    } else {
      const id = crypto.randomUUID();
      const attemptN = this.attemptOf(qn.id);
      await q(
        `INSERT INTO answers(id, session_id, team_id, question_id, attempt, payload, submitted_at, auto_result, auto_score, manual_result, manual_score)
         VALUES ($1,$2,$3,$4,$5,$6,now(),$7,$8,$9,$10) ON CONFLICT (session_id, team_id, question_id, attempt) DO NOTHING`,
        [id, this.id, teamId, qn.id, attemptN, JSON.stringify(payload), auto.result, auto.score, manual, mscore],
      );
      a = { id, team_id: teamId, question_id: qn.id, attempt: attemptN, payload, submitted_at: this.now(), response_ms: null, auto_result: auto.result, auto_score: auto.score, manual_result: manual, manual_score: mscore, funny: false };
      this.answers.push(a);
    }
    void q(`INSERT INTO judgements(answer_id, session_id, prev_result, new_result, new_score) VALUES ($1,$2,$3,$4,$5)`, [a.id, this.id, "challenge", manual ?? (join ? "auto" : "skipped"), mscore]).catch(() => {});
    this.touchData();
    this.bump();
  }

  /* ---- testmodus ---- */

  async addTestTeams(n: number) {
    const count = Math.max(1, Math.min(50, Math.floor(n) || 8));
    const names = ["Lichtstad Lampjes", "Strijp-S Strijders", "Team Frikandelbroodje", "De Fatbikers", "Huize Hooiberg", "Glow Getters", "Stratumseind Sprinters", "De Lichttorens", "Kwis Kwasten", "Team Worstenbroodje", "PSV-fans", "De Confettikanonnen"];
    const avatars = AVATARS;
    let made = 0;
    for (let i = 0; made < count && i < 200; i++) {
      const base = names[i % names.length];
      const name = i < names.length ? `${base} (test)` : `${base} ${Math.floor(i / names.length) + 1} (test)`;
      if (this.nameTaken(name)) continue;
      const id = crypto.randomUUID();
      const token = crypto.randomBytes(24).toString("base64url");
      const recovery = makeRecoveryCode();
      const avatar = avatars[(i * 7) % avatars.length];
      await q(`INSERT INTO teams(id, session_id, name, avatar, token_hash, recovery_code, is_test) VALUES ($1,$2,$3,$4,$5,$6,true)`, [id, this.id, name, avatar, hashToken(token), recovery]);
      this.teams.set(id, { id, name, avatar, joker_round_id: null, removed: false, created_at: this.now(), photo_media_id: null, recovery_code: recovery, token_hash: hashToken(token), is_test: true } as any);
      this.photoUrls.set(id, null);
      made++;
    }
    this.touchData();
    this.bump();
    return { added: made };
  }

  async fakeAnswers() {
    const qn = this.question;
    if (!qn || this.state.phase !== "QUESTION_ACTIVE") throw new CommandError("Start eerst de timer van een vraag.");
    if (qn.type === "buzzer") throw new CommandError("Bij een buzzervraag kun je geen nepantwoorden insturen.");
    const tests = this.activeTeams().filter((t) => (t as any).is_test && this.eligibleTeamIds().includes(t.id));
    if (!tests.length) throw new CommandError("Voeg eerst testteams toe.");
    const answered = new Set(this.currentAnswers(qn.id).map((a) => a.team_id));
    let n = 0;
    for (const t of tests) {
      if (answered.has(t.id)) continue;
      await this.submitAnswer(t.id, qn.id, this.attemptOf(qn.id), fakePayload(qn)).then(() => n++, () => {});
    }
    return { added: n };
  }

  /** Quiz opnieuw beginnen: terug naar de wachtkamer, teams blijven aangemeld, antwoorden/correcties/voortgang weg.
   *  Raakt alleen DEZE sessie (alles is op session_id of op teams van deze sessie). */
  async resetSession() {
    const ids = [...this.teams.keys()];
    if (ids.length) {
      await q(`DELETE FROM answers WHERE team_id = ANY($1::uuid[])`, [ids]);
      await q(`UPDATE teams SET joker_round_id = NULL WHERE session_id = $1`, [this.id]);
    }
    await q(`DELETE FROM score_adjustments WHERE session_id = $1`, [this.id]).catch(() => {});
    for (const t of this.teams.values()) t.joker_round_id = null;
    this.answers = [];
    this.adjustments = [];
    this.undo = [];
    const keep = { locked: this.state.locked, blockedNames: this.state.blockedNames, version: this.state.version };
    this.state = { ...initialState(), ...keep };
    this.touchData();
    this.bump();
    return { reset: true };
  }

  async clearTestData() {
    const ids = [...this.teams.values()].filter((t) => (t as any).is_test).map((t) => t.id);
    if (!ids.length) return { removed: 0 };
    await q(`DELETE FROM answers WHERE team_id = ANY($1::uuid[])`, [ids]);
    await q(`DELETE FROM score_adjustments WHERE team_id = ANY($1::uuid[])`, [ids]).catch(() => {});
    await q(`DELETE FROM participants WHERE team_id = ANY($1::uuid[])`, [ids]).catch(() => {});
    await q(`DELETE FROM teams WHERE id = ANY($1::uuid[])`, [ids]);
    for (const id of ids) {
      this.teams.delete(id);
      this.photoUrls.delete(id);
    }
    this.answers = this.answers.filter((a) => !ids.includes(a.team_id));
    this.adjustments = this.adjustments.filter((a) => !ids.includes(a.team_id));
    this.touchData();
    this.bump();
    return { removed: ids.length };
  }

  /** Quizmaster voegt zelf een team toe; het team kan inloggen met de herstelcode */
  async addTeam(name: string, avatar: string) {
    const clean = cleanTeamName(name);
    if (!clean) throw new CommandError("Vul een teamnaam in.");
    if (this.nameTaken(clean)) throw new CommandError("Deze teamnaam is al in gebruik.");
    const id = crypto.randomUUID();
    const token = crypto.randomBytes(24).toString("base64url");
    const recovery = makeRecoveryCode();
    const av = (AVATARS as readonly string[]).includes(avatar) ? avatar : AVATARS[0];
    await q(`INSERT INTO teams(id, session_id, name, avatar, token_hash, recovery_code) VALUES ($1,$2,$3,$4,$5,$6)`, [id, this.id, clean, av, hashToken(token), recovery]);
    this.teams.set(id, { id, name: clean, avatar: av, joker_round_id: null, removed: false, created_at: this.now(), photo_media_id: null, recovery_code: recovery, token_hash: hashToken(token) });
    this.photoUrls.set(id, null);
    this.touchData();
    this.io?.to(`s:${this.id}:display`).emit("fx", { type: "join", name: clean, avatar: av });
    this.bump();
    return { teamId: id, recoveryCode: recovery };
  }

  async blockTeam(teamId: string) {
    const t = this.teams.get(teamId);
    if (!t) throw new CommandError("Team niet gevonden.");
    const n = t.name.trim().toLocaleLowerCase("nl");
    if (!this.state.blockedNames.includes(n)) this.state.blockedNames.push(n);
    await this.removeTeam(teamId);
  }

  mediaEnded(questionId: string) {
    const qn = this.question;
    if (!qn || qn.id !== questionId) return;
    this.state.media = { ...this.state.media, action: "idle", seq: this.state.media.seq + 1 };
    if (qn.startTimerAfterMedia && this.state.phase === "QUESTION_PREVIEW" && qn.special !== "wager") {
      try {
        this.startTimer(false);
        return;
      } catch {}
    }
    this.bump();
  }

  nextHint() {
    const qn = this.question;
    if (!qn || !qn.hints.length) throw new CommandError("Deze vraag heeft geen hints.");
    this.state.hintsShown = Math.min(qn.hints.length, this.state.hintsShown + 1);
    this.bump();
  }

  /* ---- teams ---- */

  setLocked(locked: boolean) {
    this.state.locked = locked;
    this.bump();
  }

  async renameTeam(teamId: string, name: string) {
    const t = this.teams.get(teamId);
    if (!t) throw new CommandError("Team niet gevonden.");
    const clean = cleanTeamName(name);
    if (!clean) throw new CommandError("Vul een teamnaam in.");
    if (this.nameTaken(clean, teamId)) throw new CommandError("Deze teamnaam is al in gebruik.");
    await q(`UPDATE teams SET name = $2 WHERE id = $1`, [teamId, clean]);
    t.name = clean;
    this.touchData();
    this.bump();
  }

  async removeTeam(teamId: string) {
    const t = this.teams.get(teamId);
    if (!t) throw new CommandError("Team niet gevonden.");
    await q(`UPDATE teams SET removed = true WHERE id = $1`, [teamId]);
    t.removed = true;
    this.touchData();
    this.io?.to(`s:${this.id}:team:${teamId}`).emit("kicked", { message: "De quizmaster heeft je team uit de quiz verwijderd." });
    this.bump();
  }

  async restoreTeam(teamId: string) {
    const t = this.teams.get(teamId);
    if (!t) throw new CommandError("Team niet gevonden.");
    if (this.nameTaken(t.name, teamId)) throw new CommandError("Er is inmiddels een ander team met deze naam.");
    await q(`UPDATE teams SET removed = false WHERE id = $1`, [teamId]);
    t.removed = false;
    const bn = t.name.trim().toLocaleLowerCase("nl");
    this.state.blockedNames = (this.state.blockedNames ?? []).filter((x) => x !== bn);
    this.touchData();
    this.bump();
  }

  async removePhoto(teamId: string) {
    const t = this.teams.get(teamId);
    if (!t) throw new CommandError("Team niet gevonden.");
    const old = t.photo_media_id;
    await q(`UPDATE teams SET photo_media_id = NULL WHERE id = $1`, [teamId]);
    if (old) await q(`DELETE FROM media WHERE id = $1`, [old]);
    t.photo_media_id = null;
    this.photoUrls.set(teamId, null);
    this.bump();
  }

  nameTaken(name: string, exceptId?: string) {
    const n = name.trim().toLocaleLowerCase("nl");
    return this.activeTeams().some((t) => t.id !== exceptId && t.name.trim().toLocaleLowerCase("nl") === n);
  }

  /* ---- beoordelen ---- */

  async judge(answerIds: string[], result: "correct" | "incorrect" | "partial" | "reset", score?: number) {
    const items = this.answers.filter((a) => answerIds.includes(a.id));
    if (!items.length) throw new CommandError("Geen antwoorden geselecteerd.");
    this.undo.push({ kind: "judge", label: "Beoordeling", items: items.map((a) => ({ id: a.id, manual_result: a.manual_result, manual_score: a.manual_score })) });
    if (this.undo.length > UNDO_LIMIT) this.undo.shift();
    const manual = result === "reset" ? null : result;
    const mscore = result === "partial" ? Math.max(0, Math.min(1, Number(score ?? 0.5))) : result === "correct" ? 1 : result === "incorrect" ? 0 : null;
    await q(`UPDATE answers SET manual_result = $2, manual_score = $3 WHERE id = ANY($1::uuid[])`, [items.map((a) => a.id), manual, mscore]);
    for (const a of items) {
      void q(`INSERT INTO judgements(answer_id, session_id, prev_result, new_result, new_score) VALUES ($1,$2,$3,$4,$5)`, [
        a.id,
        this.id,
        a.manual_result ?? a.auto_result,
        manual ?? "auto",
        mscore,
      ]).catch(() => {});
      a.manual_result = manual;
      a.manual_score = mscore;
    }
    this.touchData();
    this.bump();
  }

  /** Voeg een antwoord toe als toegestane variant en beoordeel opnieuw automatisch */
  async addVariant(questionId: string, text: string) {
    const f = this.findQuestion(questionId);
    if (!f || f.question.type !== "open") throw new CommandError("Varianten kunnen alleen bij open vragen.");
    const clean = text.trim().slice(0, 200);
    if (!clean) throw new CommandError("Lege variant.");
    if (!f.question.solution.accepted.some((a) => normalizeText(a) === normalizeText(clean))) f.question.solution.accepted.push(clean);
    await this.rejudgeAuto(questionId);
    this.saveSoon();
  }

  private async rejudgeAuto(questionId: string) {
    const f = this.findQuestion(questionId);
    if (!f) return;
    for (const a of this.answers.filter((x) => x.question_id === questionId)) {
      const j = autoJudge(f.question, a.payload);
      if (j.result !== a.auto_result || j.score !== a.auto_score) {
        a.auto_result = j.result;
        a.auto_score = j.score;
        await q(`UPDATE answers SET auto_result = $2, auto_score = $3 WHERE id = $1`, [a.id, j.result, j.score]);
      }
    }
    this.touchData();
    this.bump();
  }

  async adjustScore(teamId: string, points: number, reason: string) {
    if (!this.teams.has(teamId)) throw new CommandError("Team niet gevonden.");
    if (!Number.isFinite(points) || points === 0) throw new CommandError("Vul een aantal punten in (bijv. 1 of -1).");
    if (!reason.trim()) throw new CommandError("Vul een reden in voor de correctie.");
    const id = crypto.randomUUID();
    const row: AdjustmentRow = { id, team_id: teamId, round_id: this.round?.id ?? null, points, reason: reason.trim().slice(0, 200), revoked: false, created_at: this.now() };
    await q(`INSERT INTO score_adjustments(id, session_id, team_id, round_id, points, reason) VALUES ($1,$2,$3,$4,$5,$6)`, [id, this.id, teamId, row.round_id, points, row.reason]);
    this.adjustments.push(row);
    this.touchData();
    this.bump();
  }

  async revokeAdjustment(id: string) {
    const a = this.adjustments.find((x) => x.id === id);
    if (!a) throw new CommandError("Correctie niet gevonden.");
    await q(`UPDATE score_adjustments SET revoked = true WHERE id = $1`, [id]);
    a.revoked = true;
    this.touchData();
    this.bump();
  }

  async buzzerJudge(teamId: string, correct: boolean) {
    const qn = this.question;
    if (!qn || qn.type !== "buzzer") throw new CommandError("Dit is geen buzzervraag.");
    const entry = this.state.buzzer.order.find((b) => b.teamId === teamId);
    if (!entry) throw new CommandError("Dit team heeft niet gebuzzerd.");
    const a = this.currentAnswers(qn.id).find((x) => x.team_id === teamId);
    if (a) await this.judge([a.id], correct ? "correct" : "incorrect");
    entry.result = correct ? "correct" : "incorrect";
    if (correct) {
      // andere teams krijgen geen punten
      const others = this.currentAnswers(qn.id).filter((x) => x.team_id !== teamId && !x.manual_result);
      if (others.length) await this.judge(others.map((x) => x.id), "incorrect");
      if (["QUESTION_ACTIVE", "QUESTION_PAUSED"].includes(this.state.phase)) this.closeAnswers("all");
    }
    this.bump();
  }

  buzzerReset() {
    this.state.buzzer.order = [];
    this.bump();
  }

  async undoLast() {
    const e = this.undo.pop();
    if (!e) throw new CommandError("Er is niets om ongedaan te maken.");
    if (e.kind === "state") {
      this.clearTimers();
      const restored = e.state;
      restored.version = this.state.version;
      // timers worden nooit 'lopend' hersteld: pauzeer in plaats daarvan
      if (restored.phase === "QUESTION_ACTIVE" || restored.phase === "COUNTDOWN") {
        restored.phase = restored.phase === "COUNTDOWN" ? "QUESTION_PREVIEW" : "QUESTION_PAUSED";
        if (restored.timer.endsAt) restored.timer.remainingMs = Math.max(1000, restored.timer.endsAt - this.now());
        restored.timer.endsAt = null;
        restored.timer.running = false;
        restored.countdownEndsAt = null;
      }
      this.state = restored;
    } else {
      for (const it of e.items) {
        const a = this.answers.find((x) => x.id === it.id);
        if (!a) continue;
        a.manual_result = it.manual_result;
        a.manual_score = it.manual_score;
        await q(`UPDATE answers SET manual_result = $2, manual_score = $3 WHERE id = $1`, [a.id, a.manual_result, a.manual_score]);
      }
      this.touchData();
    }
    this.logEvent("undo", { label: e.label });
    this.bump();
    return e.label;
  }

  setReactions(on: boolean) {
    this.state.reactionsEnabled = on;
    this.bump();
  }

  /* ================================================================ */
  /* Spelersacties                                                     */
  /* ================================================================ */

  private withTeamLock<T>(teamId: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.teamLocks.get(teamId) ?? Promise.resolve();
    const run = prev.then(fn, fn);
    this.teamLocks.set(
      teamId,
      run.catch(() => {}),
    );
    return run;
  }

  async join(name: string, avatar: string, userAgent: string) {
    if (this.state.phase === "FINISHED" || this.state.phase === "WRAPPED") throw new CommandError("Deze quiz is al afgelopen.");
    if (this.state.locked) throw new CommandError("Deelnemen is op dit moment gesloten door de quizmaster.");
    if (this.state.phase !== "LOBBY" && !this.settings.allowLateJoin) throw new CommandError("De quiz is al begonnen. Later instappen staat uit.");
    if (this.activeTeams().length >= this.settings.maxTeams) throw new CommandError("Het maximale aantal deelnemers is bereikt.");
    const clean = cleanTeamName(name);
    if (!clean) throw new CommandError("Vul een teamnaam in.");
    if (this.nameTaken(clean)) throw new CommandError("Deze naam is al gekozen door een ander team. Kies een andere naam.");
    if ((this.state.blockedNames ?? []).includes(clean.trim().toLocaleLowerCase("nl"))) throw new CommandError("Deze teamnaam is geblokkeerd door de quizmaster.");
    const id = crypto.randomUUID();
    const token = crypto.randomBytes(24).toString("base64url");
    const recovery = makeRecoveryCode();
    try {
      await q(`INSERT INTO teams(id, session_id, name, avatar, token_hash, recovery_code) VALUES ($1,$2,$3,$4,$5,$6)`, [id, this.id, clean, avatar, hashToken(token), recovery]);
      await q(`INSERT INTO participants(id, team_id, user_agent) VALUES ($1,$2,$3)`, [crypto.randomUUID(), id, userAgent.slice(0, 300)]);
    } catch (e: any) {
      if (String(e.message).includes("teams_unique_name_idx")) throw new CommandError("Deze naam is al gekozen door een ander team. Kies een andere naam.");
      throw e;
    }
    this.teams.set(id, { id, name: clean, avatar, joker_round_id: null, removed: false, created_at: this.now(), photo_media_id: null, recovery_code: recovery, token_hash: hashToken(token) });
    this.photoUrls.set(id, null);
    this.touchData();
    this.logEvent("join", { teamId: id, name: clean });
    this.io?.to(`s:${this.id}:display`).emit("fx", { type: "join", name: clean, avatar });
    this.bump();
    return { teamId: id, token, recoveryCode: recovery };
  }

  authTeam(token: string): string | null {
    const h = hashToken(token);
    for (const t of this.teams.values()) if (t.token_hash === h && !t.removed) return t.id;
    return null;
  }

  async recover(recoveryCode: string) {
    const code = recoveryCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const t = this.activeTeams().find((x) => x.recovery_code.replace(/[^A-Z0-9]/g, "") === code);
    if (!t) throw new CommandError("Onbekende herstelcode. Controleer de code of vraag de quizmaster.");
    const token = crypto.randomBytes(24).toString("base64url");
    // extra apparaat: we bewaren de nieuwe token als actieve token van het team
    await q(`UPDATE teams SET token_hash = $2 WHERE id = $1`, [t.id, hashToken(token)]);
    t.token_hash = hashToken(token);
    this.logEvent("recover", { teamId: t.id });
    return { teamId: t.id, token };
  }

  async submitAnswer(teamId: string, questionId: string, attempt: number, raw: unknown, wager?: number) {
    const receivedAt = this.now();
    return this.withTeamLock(teamId, async () => {
      const f = this.findQuestion(questionId);
      if (!f) throw new CommandError("Onbekende vraag.");
      const qn = f.question;
      if (qn.type === "buzzer") throw new CommandError("Gebruik de buzzer.");
      const t = this.teams.get(teamId);
      if (!t || t.removed) throw new CommandError("Je team doet niet (meer) mee.");
      if (attempt !== this.attemptOf(questionId)) throw new CommandError("Deze vraag is opnieuw gestart. Vernieuw je scherm.");
      const isCurrent = this.question?.id === questionId;
      const cardEdit = !isCurrent || this.state.phase !== "QUESTION_ACTIVE" ? this.canEditInCard(questionId, teamId) : false;
      if (!cardEdit) {
        if (!isCurrent) throw new CommandError("Deze vraag is niet meer actief.");
        if (!this.eligibleTeamIds().includes(teamId)) throw new CommandError("Deze vraag is alleen voor de geselecteerde teams.");
        if (this.state.phase === "QUESTION_PAUSED") throw new CommandError("De tijd staat stil. Wacht tot de quizmaster de timer hervat.");
        if (this.state.phase !== "QUESTION_ACTIVE") throw new CommandError("Tijd is om! Je antwoord is niet meer geaccepteerd.");
        const ends = this.state.timer.endsAt;
        if (ends && receivedAt > ends + ANSWER_GRACE_MS) throw new CommandError("Tijd is om! Je antwoord is niet meer geaccepteerd.");
      }
      const payload = validatePayload(qn, raw);
      const existing = this.currentAnswers(questionId).find((a) => a.team_id === teamId);
      if (existing && !cardEdit && !this.settings.allowChange) throw new CommandError("Je hebt deze vraag al beantwoord.");
      if (this.state.fifty[teamId]?.[questionId] && payload.choice?.some((c: string) => this.state.fifty[teamId][questionId].includes(c))) throw new CommandError("Deze optie is weggestreept.");
      if (qn.special === "wager" && wager !== undefined) this.setWagerInternal(teamId, questionId, wager);
      const j = autoJudge(qn, payload);
      const responseMs = this.state.timer.startedAt && isCurrent ? Math.max(0, receivedAt - this.state.timer.startedAt) : null;
      const attemptN = this.attemptOf(questionId);
      if (existing) {
        await q(
          `UPDATE answers SET payload = $2, submitted_at = to_timestamp($3/1000.0), response_ms = $4, auto_result = $5, auto_score = $6, manual_result = NULL, manual_score = NULL WHERE id = $1`,
          [existing.id, JSON.stringify(payload), receivedAt, responseMs, j.result, j.score],
        );
        Object.assign(existing, { payload, submitted_at: receivedAt, response_ms: responseMs, auto_result: j.result, auto_score: j.score, manual_result: null, manual_score: null });
      } else {
        const id = crypto.randomUUID();
        const rows = await q(
          `INSERT INTO answers(id, session_id, team_id, question_id, attempt, payload, submitted_at, response_ms, auto_result, auto_score)
           VALUES ($1,$2,$3,$4,$5,$6,to_timestamp($7/1000.0),$8,$9,$10)
           ON CONFLICT (session_id, team_id, question_id, attempt) DO NOTHING RETURNING id`,
          [id, this.id, teamId, questionId, attemptN, JSON.stringify(payload), receivedAt, responseMs, j.result, j.score],
        );
        if (!rows.length) throw new CommandError("Je hebt deze vraag al beantwoord.");
        this.answers.push({ id, team_id: teamId, question_id: questionId, attempt: attemptN, payload, submitted_at: receivedAt, response_ms: responseMs, auto_result: j.result, auto_score: j.score, manual_result: null, manual_score: null, funny: false });
      }
      this.touchData();
      if (this.settings.closeWhenAllAnswered && isCurrent && this.state.phase === "QUESTION_ACTIVE") {
        const elig = this.eligibleTeamIds();
        const answered = new Set(this.currentAnswers(questionId).map((a) => a.team_id));
        if (elig.length && elig.every((id) => answered.has(id))) {
          setTimeout(() => this.closeAnswers("all"), 600);
        }
      }
      this.broadcastSoon();
      return { ok: true };
    });
  }

  async buzz(teamId: string, socketId: string) {
    const receivedAt = this.now();
    return this.withTeamLock(teamId, async () => {
      const qn = this.question;
      if (!qn || qn.type !== "buzzer") throw new CommandError("Er is geen buzzervraag actief.");
      if (this.state.phase !== "QUESTION_ACTIVE" || !this.state.buzzer.open) throw new CommandError("De buzzer is gesloten.");
      if (!this.eligibleTeamIds().includes(teamId)) throw new CommandError("Deze vraag is niet voor jouw team.");
      if (this.state.buzzer.order.some((b) => b.teamId === teamId)) return { ok: true, position: this.state.buzzer.order.findIndex((b) => b.teamId === teamId) + 1 };
      const oneWay = Math.min(300, (this.rtt.get(socketId) ?? 0) / 2);
      const entry = { teamId, at: receivedAt, adjustedAt: receivedAt - oneWay };
      this.state.buzzer.order.push(entry);
      this.state.buzzer.order.sort((a, b) => a.adjustedAt - b.adjustedAt);
      const id = crypto.randomUUID();
      const att = this.attemptOf(qn.id);
      await q(
        `INSERT INTO answers(id, session_id, team_id, question_id, attempt, payload, response_ms, auto_result, auto_score) VALUES ($1,$2,$3,$4,$5,$6,$7,'review',0)
         ON CONFLICT (session_id, team_id, question_id, attempt) DO NOTHING`,
        [id, this.id, teamId, qn.id, att, JSON.stringify({ buzz: true }), this.state.timer.startedAt ? receivedAt - this.state.timer.startedAt : null],
      );
      this.answers.push({ id, team_id: teamId, question_id: qn.id, attempt: att, payload: { buzz: true }, submitted_at: receivedAt, response_ms: this.state.timer.startedAt ? receivedAt - this.state.timer.startedAt : null, auto_result: "review", auto_score: 0, manual_result: null, manual_score: null, funny: false });
      this.touchData();
      if (this.state.buzzer.order.length === 1) this.io?.to(`s:${this.id}:display`).emit("fx", { type: "buzz", name: this.teams.get(teamId)?.name });
      this.bump();
      return { ok: true, position: this.state.buzzer.order.findIndex((b) => b.teamId === teamId) + 1 };
    });
  }

  async setJoker(teamId: string, roundId: string) {
    if (!this.settings.mechanics.joker) throw new CommandError("De joker staat uit in deze quiz.");
    const t = this.teams.get(teamId);
    if (!t) throw new CommandError("Team niet gevonden.");
    if (t.joker_round_id) throw new CommandError("Je hebt je joker al ingezet.");
    const ri = this.snapshot.rounds.findIndex((r) => r.id === roundId);
    if (ri < 0 || this.snapshot.rounds[ri].tiebreak) throw new CommandError("Onbekende ronde.");
    const started = ri < this.state.cursor.r || (ri === this.state.cursor.r && this.state.phase !== "ROUND_INTRO" && this.state.phase !== "LOBBY" && this.state.phase !== "QUIZ_INTRO" && this.state.phase !== "TEAMS_PARADE");
    if (started) throw new CommandError("Deze ronde is al begonnen. Kies een latere ronde.");
    await q(`UPDATE teams SET joker_round_id = $2 WHERE id = $1`, [teamId, roundId]);
    t.joker_round_id = roundId;
    this.touchData();
    this.bump();
  }

  useFifty(teamId: string, questionId: string) {
    const n = this.settings.mechanics.fiftyFifty;
    if (!n) throw new CommandError("De 50/50-hulplijn staat uit.");
    const qn = this.question;
    if (!qn || qn.id !== questionId || qn.type !== "mc") throw new CommandError("50/50 kan alleen bij een actieve meerkeuzevraag.");
    if (!["QUESTION_ACTIVE", "QUESTION_PREVIEW"].includes(this.state.phase)) throw new CommandError("50/50 kan alleen tijdens de vraag.");
    if (qn.solution.correct.length !== 1 || qn.options.length < 3) throw new CommandError("50/50 is bij deze vraag niet beschikbaar.");
    const used = this.state.fifty[teamId] ?? {};
    if (used[questionId]) throw new CommandError("Al gebruikt bij deze vraag.");
    if (Object.keys(used).length >= n) throw new CommandError("Je hebt geen 50/50-hulplijnen meer.");
    const wrong = qn.options.filter((o) => !qn.solution.correct.includes(o.id)).map((o) => o.id);
    const removeCount = qn.options.length === 4 ? 2 : 1;
    const shuffled = [...wrong].sort(() => crypto.randomInt(3) - 1);
    used[questionId] = shuffled.slice(0, removeCount);
    this.state.fifty[teamId] = used;
    this.bump();
  }

  private setWagerInternal(teamId: string, questionId: string, amount: number) {
    const max = Math.max(0, this.scores(true).totals[teamId] ?? 0);
    // inzet in hele punten, nooit meer dan je hebt
    const v = Math.max(0, Math.floor(Math.min(max, Number(amount) || 0)));
    this.state.wagers[teamId] = { ...(this.state.wagers[teamId] ?? {}), [questionId]: v };
  }

  setWager(teamId: string, questionId: string, amount: number) {
    const qn = this.question;
    if (!qn || qn.id !== questionId || qn.special !== "wager") throw new CommandError("Er is geen inzetvraag actief.");
    if (!["QUESTION_PREVIEW", "COUNTDOWN", "QUESTION_ACTIVE"].includes(this.state.phase)) throw new CommandError("Inzetten is gesloten.");
    if (this.currentAnswers(questionId).some((a) => a.team_id === teamId) && this.state.phase === "QUESTION_ACTIVE" && !this.settings.allowChange) throw new CommandError("Je inzet staat vast.");
    this.setWagerInternal(teamId, questionId, amount);
    this.bump();
    return this.state.wagers[teamId][questionId];
  }

  react(teamId: string, emoji: string) {
    if (!this.state.reactionsEnabled || !this.settings.mechanics.reactions) throw new CommandError("Reacties staan uit.");
    if (!(REACTIONS as readonly string[]).includes(emoji)) throw new CommandError("Onbekende reactie.");
    const now = this.now();
    const log = (this.reactionLog.get(teamId) ?? []).filter((t) => now - t < 60_000);
    if (log.length >= this.settings.mechanics.reactionsPerMinute) throw new CommandError("Even rustig aan met reageren!");
    log.push(now);
    this.reactionLog.set(teamId, log);
    this.io?.to(`s:${this.id}:display`).emit("reaction", { emoji, name: this.teams.get(teamId)?.name ?? "" });
  }

  async setPhoto(teamId: string, mediaId: string | null) {
    const t = this.teams.get(teamId);
    if (!t) throw new CommandError("Team niet gevonden.");
    const old = t.photo_media_id;
    await q(`UPDATE teams SET photo_media_id = $2 WHERE id = $1`, [teamId, mediaId]);
    if (old && old !== mediaId) await q(`DELETE FROM media WHERE id = $1`, [old]).catch(() => {});
    t.photo_media_id = mediaId;
    this.photoUrls.set(teamId, mediaUrl(mediaId));
    this.bump();
  }

  /* ================================================================ */
  /* Verbindingen                                                      */
  /* ================================================================ */

  teamConnected(teamId: string) {
    this.presence.set(teamId, (this.presence.get(teamId) ?? 0) + 1);
    void q(`UPDATE teams SET last_seen_at = now() WHERE id = $1`, [teamId]).catch(() => {});
    this.broadcastSoon();
  }
  teamDisconnected(teamId: string) {
    this.presence.set(teamId, Math.max(0, (this.presence.get(teamId) ?? 1) - 1));
    this.broadcastSoon();
  }
  displayConnected(socketId: string) {
    this.displays.set(socketId, { since: this.now(), audio: false, fullscreen: false, w: 0, h: 0 });
    this.displayEverConnected = true;
    this.broadcastSoon();
  }
  displayStatus(socketId: string, s: { audio?: boolean; fullscreen?: boolean; w?: number; h?: number }) {
    const d = this.displays.get(socketId);
    if (!d) return;
    Object.assign(d, { audio: !!s.audio, fullscreen: !!s.fullscreen, w: Number(s.w) || 0, h: Number(s.h) || 0 });
    this.broadcastSoon();
  }
  displayDisconnected(socketId: string) {
    this.displays.delete(socketId);
    this.broadcastSoon();
  }
}

/* -------------------------------------------------------------------- */

export function cleanTeamName(name: string) {
  return String(name ?? "")
    .replace(/[\u0000-\u001f\u007f<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 28);
}

function makeRecoveryCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 6; i++) s += alphabet[crypto.randomInt(alphabet.length)];
  return s.slice(0, 3) + "-" + s.slice(3);
}

/** Willekeurig maar geldig antwoord voor testteams */
function fakePayload(qn: Question): any {
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(Math.random() * arr.length)];
  switch (qn.type) {
    case "mc":
    case "truefalse":
    case "higherlower":
      return { choice: [pick(qn.options).id] };
    case "open":
      return { text: Math.random() < 0.5 && qn.solution.accepted[0] ? qn.solution.accepted[0] : pick(["Geen idee", "Eindhoven", "Philips", "Frikandel", "Lichttoren"]) };
    case "number":
    case "estimate": {
      const v = qn.solution.value ?? 100;
      return { value: Math.max(0, Math.round(v * (0.3 + Math.random() * 1.6))) };
    }
    case "order":
      return { order: seededShuffle(qn.items, String(Math.random())).map((i) => i.id) };
    case "list":
      return { items: Array.from({ length: qn.listCount }, (_, i) => (qn.solution.accepted[i] ?? "").split("|")[0] || "?") };
    case "match": {
      const right = seededShuffle(qn.rightItems, String(Math.random()));
      return { pairs: Object.fromEntries(qn.items.map((l, i) => [l.id, right[i]?.id ?? right[0]?.id])) };
    }
    case "map":
      return { x: Math.random() * 100, y: Math.random() * 100 };
    case "challenge":
      return { join: Math.random() < 0.7 };
    default:
      return {};
  }
}

function validatePayload(qn: Question, raw: unknown): any {
  const fail = () => {
    throw new CommandError("Ongeldig antwoord.");
  };
  try {
    switch (qn.type) {
      case "mc":
      case "truefalse":
      case "higherlower": {
        const p = choicePayload.parse(raw);
        const ids = [...new Set(p.choice)];
        if (!ids.every((id) => qn.options.some((o) => o.id === id))) fail();
        if (qn.solution.correct.length <= 1 && ids.length > 1) fail();
        return { choice: ids };
      }
      case "open":
        return { text: textPayload.parse(raw).text };
      case "number":
      case "estimate": {
        const p = numberPayload.parse(raw);
        const n = parseNumber(p.value as any);
        if (n === null) throw new CommandError("Vul een geldig getal in.");
        return { value: n, raw: String(p.value).slice(0, 40) };
      }
      case "order": {
        const p = orderPayload.parse(raw);
        const ids = qn.items.map((i) => i.id);
        if (p.order.length !== ids.length || !p.order.every((x) => ids.includes(x)) || new Set(p.order).size !== ids.length) fail();
        return { order: p.order };
      }
      case "list": {
        const p = listPayload.parse(raw);
        const items = p.items.map((x) => x.trim()).slice(0, qn.listCount);
        if (!items.some(Boolean)) throw new CommandError("Vul minimaal één antwoord in.");
        return { items };
      }
      case "match": {
        const p = matchPayload.parse(raw);
        const left = new Set(qn.items.map((i) => i.id));
        const right = new Set(qn.rightItems.map((i) => i.id));
        const pairs: Record<string, string> = {};
        for (const [l, r] of Object.entries(p.pairs)) if (left.has(l) && right.has(r)) pairs[l] = r;
        if (!Object.keys(pairs).length) throw new CommandError("Maak minimaal één koppeling.");
        return { pairs };
      }
      case "map": {
        const p = mapPayload.parse(raw);
        return { x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 };
      }
      case "buzzer":
        return fail();
      case "challenge": {
        const p = z.object({ join: z.boolean() }).parse(raw);
        return { join: p.join };
      }
    }
  } catch (e) {
    if (e instanceof CommandError) throw e;
    fail();
  }
}

export type HostView = ReturnType<GameEngine["hostView"]>;
