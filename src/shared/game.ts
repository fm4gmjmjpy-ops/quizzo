import type { QuizOption, QuestionType, QuizSettings, Question } from "./quiz";

export const PHASES = [
  "LOBBY",
  "QUIZ_INTRO",
  "TEAMS_PARADE",
  "ROUND_INTRO",
  "QUESTION_PREVIEW",
  "COUNTDOWN",
  "QUESTION_ACTIVE",
  "QUESTION_PAUSED",
  "QUESTION_CLOSED",
  "REVIEW",
  "ANSWER_REVEAL",
  "ANSWER_DISTRIBUTION",
  "ROUND_END",
  "ADJES",
  "LEADERBOARD",
  "BREAK",
  "WHEEL",
  "FINAL_INTRO",
  "FINAL_PODIUM",
  "FINISHED",
  "WRAPPED",
] as const;
export type Phase = (typeof PHASES)[number];

export const PHASE_LABELS: Record<Phase, string> = {
  LOBBY: "Wachtkamer",
  QUIZ_INTRO: "Introductie",
  TEAMS_PARADE: "Teampresentatie",
  ROUND_INTRO: "Ronde-introductie",
  QUESTION_PREVIEW: "Vraag getoond (timer staat stil)",
  COUNTDOWN: "Aftellen",
  QUESTION_ACTIVE: "Vraag actief",
  QUESTION_PAUSED: "Timer gepauzeerd",
  QUESTION_CLOSED: "Antwoorden gesloten",
  REVIEW: "Nakijken",
  ANSWER_REVEAL: "Antwoord onthuld",
  ANSWER_DISTRIBUTION: "Antwoordverdeling",
  ROUND_END: "Rondeklassement",
  ADJES: "De Adjes-afrekening",
  LEADERBOARD: "Tussenstand",
  BREAK: "Pauze",
  WHEEL: "Rad van fortuin",
  FINAL_INTRO: "Finale",
  FINAL_PODIUM: "Winnaarspodium",
  FINISHED: "Afgelopen",
  WRAPPED: "Terugblik",
};

const ANY_CALM: Phase[] = ["LEADERBOARD", "ADJES", "BREAK", "WHEEL", "FINAL_INTRO", "FINISHED", "ROUND_INTRO", "QUESTION_PREVIEW", "ROUND_END", "ANSWER_REVEAL"];

/** Toegestane overgangen tussen spelstatussen */
export const TRANSITIONS: Record<Phase, Phase[]> = {
  LOBBY: ["QUIZ_INTRO", "TEAMS_PARADE", "ROUND_INTRO", "BREAK", "FINISHED"],
  QUIZ_INTRO: ["TEAMS_PARADE", "ROUND_INTRO", "LOBBY", "BREAK", "FINISHED"],
  TEAMS_PARADE: ["ROUND_INTRO", "QUIZ_INTRO", "LOBBY", "BREAK", "FINISHED"],
  ROUND_INTRO: ["QUESTION_PREVIEW", "COUNTDOWN", "LEADERBOARD", "BREAK", "WHEEL", "ROUND_END", "FINAL_INTRO", "FINISHED", "ROUND_INTRO"],
  QUESTION_PREVIEW: ["COUNTDOWN", "QUESTION_ACTIVE", "QUESTION_PREVIEW", "ROUND_INTRO", "ROUND_END", "LEADERBOARD", "BREAK", "FINISHED", "QUESTION_CLOSED", "ANSWER_REVEAL"],
  COUNTDOWN: ["QUESTION_ACTIVE", "QUESTION_PREVIEW", "FINISHED"],
  QUESTION_ACTIVE: ["QUESTION_PAUSED", "QUESTION_CLOSED", "QUESTION_PREVIEW", "FINISHED"],
  QUESTION_PAUSED: ["QUESTION_ACTIVE", "QUESTION_CLOSED", "QUESTION_PREVIEW", "FINISHED"],
  QUESTION_CLOSED: ["REVIEW", "ANSWER_REVEAL", "QUESTION_PREVIEW", "QUESTION_ACTIVE", "ROUND_END", "LEADERBOARD", "BREAK", "COUNTDOWN", "FINAL_INTRO", "FINISHED", "ROUND_INTRO"],
  REVIEW: ["ANSWER_REVEAL", "QUESTION_CLOSED", "QUESTION_PREVIEW", "QUESTION_ACTIVE", "ROUND_END", "LEADERBOARD", "FINISHED", "COUNTDOWN", "ROUND_INTRO", "FINAL_INTRO"],
  ANSWER_REVEAL: ["ANSWER_DISTRIBUTION", "ANSWER_REVEAL", "QUESTION_PREVIEW", "ROUND_END", "LEADERBOARD", "BREAK", "ROUND_INTRO", "FINAL_INTRO", "FINISHED", "QUESTION_ACTIVE", "COUNTDOWN", "WHEEL"],
  ANSWER_DISTRIBUTION: ["ANSWER_REVEAL", "QUESTION_PREVIEW", "ROUND_END", "LEADERBOARD", "BREAK", "ROUND_INTRO", "FINAL_INTRO", "FINISHED", "WHEEL"],
  ROUND_END: ["ANSWER_REVEAL", "ADJES", "LEADERBOARD", "ROUND_INTRO", "BREAK", "WHEEL", "FINAL_INTRO", "FINISHED", "QUESTION_PREVIEW"],
  ADJES: ["LEADERBOARD", "ROUND_INTRO", "ROUND_END", "BREAK", "FINAL_INTRO", "FINISHED", "ADJES", "QUESTION_PREVIEW"],
  LEADERBOARD: ["ADJES", "ROUND_INTRO", "QUESTION_PREVIEW", "BREAK", "WHEEL", "FINAL_INTRO", "FINISHED", "ROUND_END", "ANSWER_REVEAL", "LEADERBOARD"],
  BREAK: [...ANY_CALM, "QUIZ_INTRO", "LOBBY", "TEAMS_PARADE", "QUESTION_CLOSED", "ANSWER_DISTRIBUTION", "REVIEW"],
  WHEEL: [...ANY_CALM, "QUESTION_CLOSED"],
  FINAL_INTRO: ["FINAL_PODIUM", "LEADERBOARD", "ROUND_INTRO", "QUESTION_PREVIEW", "FINISHED"],
  FINAL_PODIUM: ["FINISHED", "FINAL_INTRO", "QUESTION_PREVIEW"],
  FINISHED: ["WRAPPED", "FINAL_PODIUM", "QUESTION_PREVIEW", "LEADERBOARD"],
  WRAPPED: ["FINISHED"],
};

export function canTransition(from: Phase, to: Phase) {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

export type QuestionPhase = "QUESTION_PREVIEW" | "COUNTDOWN" | "QUESTION_ACTIVE" | "QUESTION_PAUSED" | "QUESTION_CLOSED" | "REVIEW" | "ANSWER_REVEAL" | "ANSWER_DISTRIBUTION";
export const QUESTION_PHASES: Phase[] = ["QUESTION_PREVIEW", "COUNTDOWN", "QUESTION_ACTIVE", "QUESTION_PAUSED", "QUESTION_CLOSED", "REVIEW", "ANSWER_REVEAL", "ANSWER_DISTRIBUTION"];

/* ------------------------------------------------------------------ */
/* Centrale spelstatus (opgeslagen in sessions.state)                   */
/* ------------------------------------------------------------------ */

export interface Cursor {
  r: number;
  q: number;
}

export interface TimerState {
  /** totale duur in ms (null = geen limiet) */
  durationMs: number | null;
  /** servertijd waarop de vraag sluit (alleen als hij loopt) */
  endsAt: number | null;
  /** resterende ms tijdens pauze */
  remainingMs: number | null;
  startedAt: number | null;
  running: boolean;
}

export interface BuzzEntry {
  teamId: string;
  at: number;
  /** server-ontvangsttijd minus geschatte enkele reistijd */
  adjustedAt: number;
  result?: "correct" | "incorrect";
}

export interface ToolState {
  questionId: string;
  teamId: string | null;
  /** stopwatch */
  startedAt: number | null;
  elapsedMs: number | null;
  /** jury / pogingen: null = nog niet beoordeeld */
  marks: (boolean | null)[];
  /** teller */
  count: number;
  /** lengte (cm) */
  value: number | null;
  /** uitkomst zichtbaar op het scherm */
  revealed: boolean;
  seq: number;
}

/** De Adjes-afrekening: ludieke, vrijwillige feestopdrachten na een ronde (los van de punten) */
export interface AdjesAssignment {
  id: string;
  to: string;
  /** null = opdracht omdat het team laagst scoorde in de ronde */
  from: string | null;
  /** null = vrije keuze (slok, alcoholvrij of alternatief); anders index in ADJE_ALTERNATIVES */
  task: number | null;
  cancelled: boolean;
}

export interface AdjesState {
  roundId: string;
  roundNumber: number;
  /** 0 intro · 1 verliezers · 2 winners kiezen · 3 eindscherm */
  step: number;
  winners: string[];
  losers: string[];
  /** rondepunten per team (alleen tonen als de stand niet geheim is) */
  points: Record<string, number>;
  assignments: AdjesAssignment[];
  /** gelijke stand op een grens: de quizmaster moet kiezen */
  tie: boolean;
  /** minder dan vier teams: de quizmaster bepaalt zelf */
  few: boolean;
  lastPick: { from: string; to: string; at: number } | null;
  spin: { assignmentId: string; index: number; at: number } | null;
}

export const ADJE_ALTERNATIVES = [
  "Zing het refrein van een Brabants feestnummer",
  "Doe een polonaise rond de tafel",
  "Imiteer tien seconden de quizmaster",
  "Breng een toost uit op Huize PSMR",
  "Deel je slechtste goede voornemen voor 2027",
  "Tien squats voor de eer van het team",
  "Geef het team dat jullie koos een overdreven compliment",
  "Houd een dramatische dankspeech alsof je een prijs wint",
] as const;

export const ADJE_FREE_CHOICE = "Een slok naar keuze, iets alcoholvrijs of een alternatieve opdracht";

/** The Aperitivo Ceremony (Bologna): dezelfde 8 plekken, Engels en Italiaans getint */
export const ADJE_ALTERNATIVES_EN = [
  "Sing the chorus of an Italian classic (Volare counts)",
  "Lead a conga line around the table",
  "Impersonate the quizmaster for ten seconds",
  "Raise a toast to Bologna",
  "Share your worst New Year's resolution for 2027",
  "Ten squats for the honour of the team",
  "Give the team that chose you an over-the-top Italian compliment",
  "Deliver a dramatic acceptance speech, Oscar-style",
] as const;
export const ADJE_FREE_CHOICE_EN = "A sip of your choice, something alcohol-free or an alternative task";

export function adjeTasks(lang: "nl" | "en" | undefined): readonly string[] {
  return lang === "en" ? ADJE_ALTERNATIVES_EN : ADJE_ALTERNATIVES;
}
export function adjeFree(lang: "nl" | "en" | undefined) {
  return lang === "en" ? ADJE_FREE_CHOICE_EN : ADJE_FREE_CHOICE;
}

export interface GameState {
  phase: Phase;
  cursor: Cursor;
  /** poging per vraag-id (opnieuw spelen verhoogt dit) */
  attempts: Record<string, number>;
  timer: TimerState;
  countdownEndsAt: number | null;
  /** vragen waarvan de uitslag publiek is (telt mee in publieke tussenstand) */
  revealed: string[];
  /** vragen die gesloten zijn (geen antwoorden meer) */
  closed: string[];
  invalidated: string[];
  skipped: string[];
  /** rondes die gesloten zijn voor wijzigingen (ronde/eind-modus) */
  closedRounds: string[];
  locked: boolean;
  /** onthul-opties */
  showOpenAnswers: boolean;
  showDistribution: boolean;
  revealStep: number;
  highlightAnswerId: string | null;
  hintsShown: number;
  hintTimerStart: number | null;
  /** ronde/eind-modus: we lopen de vragen opnieuw door voor de onthulling */
  reviewing: { scope: "round" | "end"; roundIndex: number } | null;
  leaderboard: { mode: "top5" | "top10" | "all"; page: number; scope: "public" | "final"; prevRanks: Record<string, number> };
  podiumStep: number;
  breakInfo: { message: string; endsAt: number | null; showQr: boolean; returnTo: Phase } | null;
  media: { action: "idle" | "play" | "pause"; seq: number; at: number; target: "audio" | "video"; restart?: boolean; segment?: "question" | "reveal" };
  buzzer: { open: boolean; order: BuzzEntry[] };
  /** hulpmiddel van de huidige challenge (stopwatch, jury, teller, pogingen, lengte) */
  tool: ToolState | null;
  /** geblokkeerde teamnamen (kunnen niet opnieuw deelnemen) */
  blockedNames: string[];
  /** live overschrijving van volume/animaties vanuit het regiepaneel */
  av?: { volume: number; muted: boolean; motion: "full" | "reduced" | "off" };
  /** alleen deze teams mogen antwoorden (head-to-head / beslissingsvraag) */
  eligibleTeams: string[] | null;
  wheel: { spinning: boolean; resultIndex: number | null; seq: number; items: string[] } | null;
  wrappedSlide: number;
  wrappedConfig: string[] | null;
  reactionsEnabled: boolean;
  /** leaderboard-snapshots voor de lijngrafiek: na iedere onthulde vraag */
  rankHistory: { label: string; ranks: Record<string, number>; scores: Record<string, number> }[];
  /** extra rondes die live zijn toegevoegd (beslissingsvragen) staan in snapshot */
  startedAt: number | null;
  finishedAt: number | null;
  /** volgnummer van iedere statuswijziging */
  version: number;
  presentationNotice: string | null;
  endedRounds: string[];
  reviewedRounds: string[];
  /** fase waarnaar teruggekeerd wordt na een tussenstand/pauze/rad */
  returnTo: Phase | null;
  /** ronde/eind-modus: algemene inlevertijd van de ronde */
  roundCloseAt: number | null;
  /** 50/50: per team per vraag de verborgen opties */
  fifty: Record<string, Record<string, string[]>>;
  /** alles-of-niets inzet per team per vraag */
  wagers: Record<string, Record<string, number>>;
  adjes: AdjesState | null;
  /** rondes waarvoor de Adjes-afrekening al is gedaan of overgeslagen */
  adjesDone: string[];
  /** middernachtviering (overlay; de quiz zelf blijft staan waar hij was) */
  midnight: { startedAt: number } | null;
  /** klok ‘middernacht in Bologna’ in wachtkamer/pauze tonen */
  midnightClock: boolean;
}

export function initialState(): GameState {
  return {
    phase: "LOBBY",
    cursor: { r: 0, q: -1 },
    attempts: {},
    timer: { durationMs: null, endsAt: null, remainingMs: null, startedAt: null, running: false },
    countdownEndsAt: null,
    revealed: [],
    closed: [],
    invalidated: [],
    skipped: [],
    closedRounds: [],
    locked: false,
    showOpenAnswers: false,
    showDistribution: false,
    revealStep: 0,
    highlightAnswerId: null,
    hintsShown: 0,
    hintTimerStart: null,
    reviewing: null,
    leaderboard: { mode: "top10", page: 0, scope: "public", prevRanks: {} },
    podiumStep: 0,
    breakInfo: null,
    media: { action: "idle", seq: 0, at: 0, target: "audio" },
    buzzer: { open: false, order: [] },
    tool: null,
    blockedNames: [],
    eligibleTeams: null,
    wheel: null,
    wrappedSlide: 0,
    wrappedConfig: null,
    reactionsEnabled: true,
    rankHistory: [],
    startedAt: null,
    finishedAt: null,
    version: 0,
    presentationNotice: null,
    endedRounds: [],
    reviewedRounds: [],
    returnTo: null,
    roundCloseAt: null,
    fifty: {},
    wagers: {},
    adjes: null,
    adjesDone: [],
    midnight: null,
    midnightClock: true,
  };
}

/* ------------------------------------------------------------------ */
/* Projecties (wat ieder scherm te zien krijgt)                         */
/* ------------------------------------------------------------------ */

export interface PublicTeam {
  id: string;
  name: string;
  avatar: string;
  photo: string | null;
  online: boolean;
  joinedAt: number;
  test: boolean;
}

export interface PublicQuestion {
  id: string;
  type: QuestionType;
  text: string;
  image: string | null;
  audio: string | null;
  video: string | null;
  gallery: string[];
  imageEffect: "none" | "zoom" | "blur" | "tiles";
  imageEffectSeconds: number;
  options: QuizOption[];
  /** gehusselde items (order/match-links) */
  items: { id: string; text: string }[];
  rightItems: { id: string; text: string }[];
  listCount: number;
  unit: string;
  reference: string;
  /** reeds zichtbare hints */
  hints: string[];
  hintCount: number;
  hintIntervalSeconds: number;
  mapImage: string | null;
  points: number;
  special: "none" | "bonus" | "bomb" | "wager";
  partial: boolean;
  /** meerdere opties kiesbaar (meerkeuze met meerdere correcte antwoorden) */
  multi: boolean;
  startTimerAfterMedia: boolean;
  number: number; // 1-based binnen ronde
  total: number; // aantal vragen in ronde
  attempt: number;
  format: Question["format"];
  clip: Question["clip"];
  review: Question["review"];
  revealStyle: Question["revealStyle"];
  challenge: Question["challenge"];
  penalty: number;
  /** quiznummer over alle rondes heen (1-based) */
  globalNumber: number;
}

export interface RevealInfo {
  questionId: string;
  correctOptionIds: string[];
  answerText: string;
  explanation: string;
  answerImage: string | null;
  correctOrder: { id: string; text: string; detail: string }[];
  pairs: Record<string, string>;
  point: { x: number; y: number; radius: number } | null;
  value: number | null;
  totalAnswers: number;
  correctCount: number;
  eligibleCount: number;
  distribution: { key: string; label: string; count: number; correct: boolean }[];
  openAnswers: { text: string; count: number; correct: boolean }[] | null;
  invalidated: boolean;
  /** schatting: winnende teams */
  closestTeams: string[];
  mapPins: { x: number; y: number; correct: boolean }[];
  revealStyle: Question["revealStyle"];
  revealExtra: Question["revealExtra"];
  /** schatting: alle ingestuurde getallen (voor de schaal) */
  estimates: { teamId: string; name: string; value: number; closest: boolean }[];
  /** challenge: uitslag per deelnemend team */
  challengeResults: { teamId: string; name: string; avatar: string; join: boolean; result: "passed" | "failed" | "pending" | "skipped" }[];
}

export interface PublicRound {
  id: string;
  title: string;
  description: string;
  image: string | null;
  color: string;
  number: number;
  questionCount: number;
  mystery: boolean;
  tiebreak: boolean;
  theme: string;
}

export interface LeaderRow {
  teamId: string;
  name: string;
  avatar: string;
  photo: string | null;
  rank: number;
  total: number;
  roundPoints: number;
  prevRank: number | null;
  /** bij beslissingsvraag */
  tiebreakDistance: number | null;
}

export interface PublicView {
  sessionId: string;
  code: string;
  title: string;
  description: string;
  logo: string | null;
  background: string | null;
  phase: Phase;
  version: number;
  serverNow: number;
  settings: Pick<QuizSettings, "playMode" | "revealMode" | "showLeaderboards" | "allowChange" | "sound" | "sounds" | "breakMessage" | "edition" | "language" | "subtitle"> & {
    mechanics: QuizSettings["mechanics"];
  };
  rounds: PublicRound[];
  round: PublicRound | null;
  question: PublicQuestion | null;
  timer: TimerState;
  countdownEndsAt: number | null;
  answeredCount: number;
  eligibleCount: number;
  teams: PublicTeam[];
  reveal: RevealInfo | null;
  leaderboard: LeaderRow[] | null;
  leaderboardMode: GameState["leaderboard"];
  leaderboardHidden: boolean;
  podiumStep: number;
  breakInfo: GameState["breakInfo"];
  media: GameState["media"];
  buzzer: { open: boolean; order: { teamId: string; name: string; result?: string }[] };
  eligibleTeams: string[] | null;
  wheel: GameState["wheel"];
  reviewing: GameState["reviewing"];
  revealStep: number;
  eliminated: string[];
  roundCloseAt: number | null;
  highlight: { teamName: string; text: string } | null;
  joinUrl: string;
  wrapped: WrappedData | null;
  wrappedSlide: number;
  reactionsEnabled: boolean;
  locked: boolean;
  streaks: { teamId: string; name: string; streak: number }[];
  roundWinners: { teamId: string; name: string; points: number }[] | null;
  tool: ToolState | null;
  /** challenge: wie doet er mee (live) */
  challengeEntries: { teamId: string; name: string; avatar: string; join: boolean }[];
  /** media van de volgende vraag (vooraf laden) */
  preload: string[];
  volume: number;
  motion: "full" | "reduced" | "off";
  /** teams die bij de huidige vraag al hebben geantwoord (alleen wie, nooit wat) */
  answeredIds: string[];
  adjes: (AdjesState & { secret: boolean }) | null;
  midnight: { startedAt: number } | null;
  midnightClock: boolean;
  /** rondepunten van de huidige ronde (voor het rondeklassement) */
  roundRanking: { teamId: string; name: string; avatar: string; points: number; rank: number }[] | null;
}

export interface PlayerAnswerInfo {
  questionId: string;
  payload: unknown;
  display: string;
  submittedAt: number;
}

export interface PlayerResult {
  questionId: string;
  status: "correct" | "incorrect" | "partial" | "review" | "none";
  points: number;
  correctText: string;
  ownText: string;
}

export interface PlayerView extends PublicView {
  me: {
    teamId: string;
    name: string;
    avatar: string;
    photo: string | null;
    recoveryCode: string;
    total: number | null;
    rank: number | null;
    jokerRoundId: string | null;
    fiftyLeft: number;
    fiftyHidden: string[];
    wager: number | null;
    canAnswer: boolean;
    eligible: boolean;
    reason: string | null;
    winner: boolean;
    streak: number;
  };
  myAnswer: PlayerAnswerInfo | null;
  myResult: PlayerResult | null;
  answerCard: { roundTitle: string; items: { number: number; questionId: string; text: string; answer: string; result: PlayerResult | null; canEdit: boolean }[] }[];
}

export interface WrappedData {
  stats: { key: string; title: string; value: string; detail: string; teamId?: string }[];
  chart: { labels: string[]; series: { teamId: string; name: string; color: string; ranks: number[]; scores: number[] }[] };
  summary: { title: string; date: string; teams: number; questions: number; answers: number; pctCorrect: number; podium: { name: string; total: number; rank: number; avatar: string }[] };
}

/** Statistieken voor Quiz Wrapped (de quizmaster kiest welke getoond worden) */
export const WRAPPED_KEYS: { key: string; title: string }[] = [
  { key: "highest", title: "Hoogste score" },
  { key: "lowest", title: "Laagste score" },
  { key: "roundBest", title: "Beste team per ronde" },
  { key: "fastest", title: "Snelste gemiddelde goede antwoord" },
  { key: "slowest", title: "Langzaamste gemiddelde antwoord" },
  { key: "comeback", title: "Grootste comeback" },
  { key: "drop", title: "Grootste daling" },
  { key: "streak", title: "Langste reeks goede antwoorden" },
  { key: "estimator", title: "Beste schatter" },
  { key: "unique", title: "Meeste unieke goede antwoorden" },
  { key: "herd", title: "Meest met de massa mee" },
  { key: "hardest", title: "Moeilijkste vraag" },
  { key: "easiest", title: "Makkelijkste vraag" },
  { key: "divided", title: "Meest verdeelde vraag" },
  { key: "nobody", title: "Niemand had het goed" },
  { key: "total", title: "Totaal ingestuurde antwoorden" },
  { key: "pct", title: "Percentage goede antwoorden" },
  { key: "funny", title: "Grappigste antwoord" },
];
