import { z } from "zod";

/* ------------------------------------------------------------------ */
/* Vraagtypen                                                          */
/* ------------------------------------------------------------------ */

export const QUESTION_TYPES = [
  "mc",
  "open",
  "number",
  "truefalse",
  "estimate",
  "order",
  "list",
  "match",
  "map",
  "higherlower",
  "buzzer",
  "challenge",
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  mc: "Meerkeuze",
  open: "Open vraag",
  number: "Getal",
  truefalse: "Waar of niet waar",
  estimate: "Schatting",
  order: "Volgorde / tijdlijn",
  list: "Top-lijst",
  match: "Combineren",
  map: "Aanwijzen op kaart",
  higherlower: "Hoger of lager",
  buzzer: "Buzzer",
  challenge: "Fysieke challenge",
};

export const QUESTION_TYPE_HELP: Record<QuestionType, string> = {
  mc: "Twee tot vier opties (tekst of afbeelding). Eén of meerdere correcte opties.",
  open: "Spelers typen een antwoord. Automatische controle op varianten, twijfelgevallen beoordeel je zelf.",
  number: "Spelers voeren een getal in. Optioneel met toegestane afwijking.",
  truefalse: "Spelers kiezen waar of niet waar.",
  estimate: "Het team dat het dichtst bij het juiste getal zit, krijgt de punten. Ook bruikbaar als beslissingsvraag.",
  order: "Spelers zetten items in de juiste volgorde (bijv. een tijdlijn).",
  list: "Spelers vullen meerdere antwoorden in (top 3, top 5, top 10).",
  match: "Spelers koppelen items uit twee kolommen aan elkaar.",
  map: "Spelers tikken een locatie aan op een kaart of afbeelding.",
  higherlower: "Is het antwoord hoger of lager dan de genoemde waarde?",
  buzzer: "Het eerste team dat drukt mag antwoorden. Jij beoordeelt mondeling.",
  challenge: "Teams kiezen op hun telefoon ‘Wij doen mee’ of ‘Wij slaan over’. Jij beoordeelt: geslaagd, mislukt of overgeslagen.",
};

/** Hoe een vraag op het presentatiescherm wordt opgemaakt */
export const QUESTION_FORMATS = ["standard", "image", "video", "review"] as const;
export const QUESTION_FORMAT_LABELS: Record<(typeof QUESTION_FORMATS)[number], string> = {
  standard: "Standaard",
  image: "Grote afbeelding (beeldherkenning)",
  video: "Videofragment (afmaken)",
  review: "Reviewkaart",
};

/** Speciale onthulanimaties */
export const REVEAL_STYLES = ["none", "timeline", "rgb", "price", "scale"] as const;
export const REVEAL_STYLE_LABELS: Record<(typeof REVEAL_STYLES)[number], string> = {
  none: "Standaard",
  timeline: "Tijdlijn",
  rgb: "Lichtmenging (RGB)",
  price: "Prijs die optelt",
  scale: "Schattingsschaal",
};

/** Hulpmiddelen voor fysieke challenges */
export const CHALLENGE_TOOLS = ["none", "stopwatch", "judges", "counter", "attempts", "length"] as const;
export type ChallengeTool = (typeof CHALLENGE_TOOLS)[number];
export const CHALLENGE_TOOL_LABELS: Record<ChallengeTool, string> = {
  none: "Geen hulpmiddel",
  stopwatch: "Blinde stopwatch",
  judges: "Jury (goed/fout per proef)",
  counter: "Teller met lijst",
  attempts: "Pogingen",
  length: "Lengte meten",
};

export const VERIFICATION_STATUSES = ["verified", "check", "unverified"] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];
export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  verified: "Geverifieerd",
  check: "Controle vereist",
  unverified: "Niet geverifieerd",
};

/* ------------------------------------------------------------------ */
/* Tijd                                                                */
/* ------------------------------------------------------------------ */

export const TIME_PRESETS = [5, 10, 15, 20, 30, 45, 60, 90, 120] as const;

/** "inherit" = erf van ronde/quiz, "none" = geen tijdslimiet, "custom" = seconds */
export const TimeSetting = z.object({
  mode: z.enum(["inherit", "custom", "none"]).default("inherit"),
  seconds: z.number().int().min(3).max(3600).default(30),
});
export type TimeSetting = z.infer<typeof TimeSetting>;

/* ------------------------------------------------------------------ */
/* Vraag                                                               */
/* ------------------------------------------------------------------ */

const id = z.string().min(1).max(64);
const mediaRef = z.string().uuid().nullable().default(null);

export const OptionSchema = z.object({
  id,
  text: z.string().max(300).default(""),
  image: mediaRef,
});
export type QuizOption = z.infer<typeof OptionSchema>;

export const ItemSchema = z.object({ id, text: z.string().max(200).default(""), detail: z.string().max(80).default("") });

export const QuestionSolution = z.object({
  /** mc / truefalse / higherlower: ids van correcte opties */
  correct: z.array(z.string()).default([]),
  /** open / list: toegestane antwoorden. Bij list: per vak de varianten gescheiden door "|" */
  accepted: z.array(z.string().max(300)).default([]),
  /** number / estimate */
  value: z.number().nullable().default(null),
  tolerance: z.number().min(0).default(0),
  /** order: item-ids in juiste volgorde */
  order: z.array(z.string()).default([]),
  /** match: linker-id -> rechter-id */
  pairs: z.record(z.string(), z.string()).default({}),
  /** map: punt in procenten (0-100) en straal in procenten van de breedte */
  point: z.object({ x: z.number(), y: z.number(), radius: z.number().min(0.5).max(50) }).nullable().default(null),
  /** tekst die bij onthulling als correct antwoord getoond wordt (optioneel, anders automatisch) */
  displayAnswer: z.string().max(300).default(""),
});
export type QuestionSolution = z.infer<typeof QuestionSolution>;

export const ClipSchema = z.object({
  start: z.number().min(0).max(36000).default(0),
  stop: z.number().min(0).max(36000).nullable().default(null),
  revealStart: z.number().min(0).max(36000).nullable().default(null),
  revealStop: z.number().min(0).max(36000).nullable().default(null),
  /** bronlink van de originele video (ter controle) */
  sourceUrl: z.string().max(500).default(""),
});
export type Clip = z.infer<typeof ClipSchema>;

export const ReviewSchema = z.object({
  title: z.string().max(80).default("Recensie"),
  stars: z.number().int().min(1).max(5).default(1),
  author: z.string().max(60).default(""),
  date: z.string().max(40).default(""),
  text: z.string().max(800).default(""),
  /** label onderaan de kaart */
  disclaimer: z.string().max(120).default("Satirische, zelfgeschreven review"),
});
export type Review = z.infer<typeof ReviewSchema>;

export const ChallengeSchema = z.object({
  criteria: z.string().max(400).default(""),
  materials: z.string().max(300).default(""),
  tool: z.enum(CHALLENGE_TOOLS).default("none"),
  /** stopwatch: doeltijd (s); judges: aantal proeven en minimum goed; length: doel in cm; attempts: aantal pogingen */
  target: z.number().nullable().default(null),
  min: z.number().nullable().default(null),
  max: z.number().nullable().default(null),
  count: z.number().int().min(1).max(20).default(5),
  needed: z.number().int().min(0).max(20).default(4),
  /** counter: lijst (bijv. landen), getoond na afloop */
  list: z.array(z.string().max(60)).max(60).default([]),
  unit: z.string().max(20).default(""),
});
export type Challenge = z.infer<typeof ChallengeSchema>;

export const MetaSchema = z.object({
  sourceUrl: z.string().max(500).default(""),
  sourceNote: z.string().max(600).default(""),
  verification: z.enum(VERIFICATION_STATUSES).default("unverified"),
  /** welke media nodig is om de vraag te kunnen spelen */
  needs: z.enum(["none", "image", "video", "image_optional"]).default("none"),
  prompt: z.string().max(3000).default(""),
  searchTerm: z.string().max(200).default(""),
  mediaNote: z.string().max(400).default(""),
  /** uitgeschakelde vragen worden overgeslagen bij het starten van een sessie */
  disabled: z.boolean().default(false),
});
export type QuestionMeta = z.infer<typeof MetaSchema>;

export const QuestionSchema = z.object({
  id,
  type: z.enum(QUESTION_TYPES),
  text: z.string().max(600).default(""),
  /** privénotities voor de quizmaster (nooit naar spelers of scherm) */
  notes: z.string().max(2000).default(""),
  explanation: z.string().max(800).default(""),
  image: mediaRef,
  audio: mediaRef,
  video: mediaRef,
  /** extra afbeeldingen (verbindingsvraag) */
  gallery: z.array(z.string().uuid()).max(6).default([]),
  /** afbeelding die pas bij het antwoord verschijnt */
  answerImage: mediaRef,
  imageEffect: z.enum(["none", "zoom", "blur", "tiles"]).default("none"),
  imageEffectSeconds: z.number().int().min(3).max(300).default(20),
  startTimerAfterMedia: z.boolean().default(false),
  time: TimeSetting.default({ mode: "inherit", seconds: 30 }),
  points: z.number().min(0).max(100).default(1),
  /** bonus: extra vraag (punten zoals ingesteld); bomb: dubbele punten; wager: alles-of-niets inzet */
  special: z.enum(["none", "bonus", "bomb", "wager"]).default("none"),
  /** gedeeltelijke punten bij vragen met meerdere onderdelen */
  partial: z.boolean().default(false),
  /** typ-specifieke publieke gegevens */
  options: z.array(OptionSchema).max(4).default([]),
  items: z.array(ItemSchema).max(12).default([]),
  rightItems: z.array(ItemSchema).max(10).default([]),
  listCount: z.number().int().min(2).max(10).default(3),
  unit: z.string().max(30).default(""),
  reference: z.string().max(120).default(""),
  hints: z.array(z.string().max(200)).max(8).default([]),
  hintIntervalSeconds: z.number().int().min(2).max(120).default(8),
  mapImage: mediaRef,
  /** challenge: punten bij mislukken (wordt afgetrokken) */
  penalty: z.number().min(0).max(100).default(0),
  /** opmaak op het presentatiescherm */
  format: z.enum(QUESTION_FORMATS).default("standard"),
  /** videofragment: start/stop van het vraagdeel en het onthuldeel (seconden) */
  clip: ClipSchema.nullable().default(null),
  /** reviewkaart */
  review: ReviewSchema.nullable().default(null),
  revealStyle: z.enum(REVEAL_STYLES).default("none"),
  /** extra onthulgegevens (bijv. tijdlijn), pas zichtbaar bij de onthulling */
  revealExtra: z.array(z.object({ label: z.string().max(120), value: z.string().max(60) })).max(12).default([]),
  challenge: ChallengeSchema.nullable().default(null),
  /** voorbereiding: bronnen, verificatie en benodigde media */
  meta: MetaSchema.default(MetaSchema.parse({})),
  solution: QuestionSolution.default(QuestionSolution.parse({})),
});
export type Question = z.infer<typeof QuestionSchema>;

/* ------------------------------------------------------------------ */
/* Ronde                                                               */
/* ------------------------------------------------------------------ */

export const ROUND_COLORS = ["#E60026", "#F7F5F0", "#FF3D5A", "#F5C542", "#2BD16B", "#FF7A1A"] as const;

export const ROUND_THEMES = ["auto", "kennis", "internet", "nutteloos", "hollywood", "markt", "review", "jaar", "challenge", "bologna"] as const;
export const ROUND_THEME_LABELS: Record<(typeof ROUND_THEMES)[number], string> = {
  auto: "Automatisch",
  kennis: "Algemene kennis (lampen)",
  internet: "Internet (videospeler)",
  nutteloos: "Nutteloze kennis (vraagtekens)",
  hollywood: "Hollywood (filmstrip)",
  markt: "Marktplaats (prijskaartjes)",
  review: "Reviews (sterren)",
  jaar: "Jaaroverzicht (kalender)",
  challenge: "Challenges (stopwatch)",
  bologna: "Bologna (torens en portici)",
};

export const RoundSchema = z.object({
  id,
  title: z.string().max(120).default("Nieuwe ronde"),
  description: z.string().max(400).default(""),
  image: mediaRef,
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#E60026"),
  time: TimeSetting.default({ mode: "inherit", seconds: 30 }),
  /** visueel thema van de rondeïntroductie */
  theme: z.enum(ROUND_THEMES).default("auto"),
  /** mystery round: titel blijft verborgen tot de introductie */
  mystery: z.boolean().default(false),
  /** ronde/eind-modus: algemene inlevertijd na de laatste vraag (0 = direct sluiten) */
  submitSeconds: z.number().int().min(0).max(1800).default(0),
  questions: z.array(QuestionSchema).default([]),
});
export type Round = z.infer<typeof RoundSchema>;

/* ------------------------------------------------------------------ */
/* Quizinstellingen                                                    */
/* ------------------------------------------------------------------ */

export const SOUND_KEYS = [
  "join",
  "quizStart",
  "roundStart",
  "countdown",
  "lastSeconds",
  "timeUp",
  "reveal",
  "leaderboard",
  "winner",
] as const;
export type SoundKey = (typeof SOUND_KEYS)[number];
export const SOUND_LABELS: Record<SoundKey, string> = {
  join: "Nieuwe deelnemer",
  quizStart: "Start van de quiz",
  roundStart: "Start van een ronde",
  countdown: "Aftellen",
  lastSeconds: "Laatste vijf seconden",
  timeUp: "Tijd verstreken",
  reveal: "Onthulling correct antwoord",
  leaderboard: "Tussenstand",
  winner: "Winnaar",
};

export const QuizSettings = z.object({
  defaultTime: TimeSetting.default({ mode: "custom", seconds: 30 }),
  playMode: z.enum(["teams", "individual"]).default("teams"),
  maxTeams: z.number().int().min(2).max(200).default(60),
  sound: z.boolean().default(true),
  sounds: z.record(z.string(), z.boolean()).default({}),
  /** wanneer worden correcte antwoorden onthuld */
  revealMode: z.enum(["question", "round", "end"]).default("question"),
  /** na sluiten direct onthullen (alleen bij revealMode=question) */
  autoReveal: z.boolean().default(false),
  showLeaderboards: z.boolean().default(true),
  /** geheime tussenstanden vanaf deze ronde (1-based), null = nooit */
  secretFromRound: z.number().int().min(1).nullable().default(null),
  allowChange: z.boolean().default(true),
  /** in ronde/eind-modus: eerdere antwoorden wijzigen tot de ronde gesloten is */
  allowChangeUntilRoundClose: z.boolean().default(false),
  closeWhenAllAnswered: z.boolean().default(false),
  /** vraag eerst tonen zonder timer, zodat de quizmaster kan voorlezen */
  manualTimerStart: z.boolean().default(true),
  countdownBeforeQuestion: z.boolean().default(true),
  allowLateJoin: z.boolean().default(true),
  background: mediaRef,
  logo: mediaRef,
  breakMessage: z.string().max(200).default("Even pauze! We gaan zo verder."),
  breakMinutes: z.number().int().min(1).max(120).default(10),
  plannedStart: z.string().max(5).default(""),
  /** geluidsvolume presentatiescherm (0-100) */
  volume: z.number().int().min(0).max(100).default(70),
  /** animaties: volledig, beperkt of uit */
  motion: z.enum(["full", "reduced", "off"]).default("full"),
  /** ondertitel en datum op het openingsscherm */
  subtitle: z.string().max(120).default(""),
  /** editie (huisstijl van scherm en telefoons): Huize PSMR (Eindhoven) of La Grande Notte (Bologna) */
  edition: z.enum(["psmr", "bologna"]).default("psmr"),
  /** taal van presentatiescherm, telefoons en regiepaneel */
  language: z.enum(["nl", "en"]).default("nl"),
  /** vooraf ingestelde beslissingsvragen */
  tiebreakers: z.array(z.object({ text: z.string().max(600), value: z.number(), unit: z.string().max(30).default("") })).max(10).default([]),
  /** extra speelmechanieken (allemaal standaard uit) */
  mechanics: z
    .object({
      joker: z.boolean().default(false),
      fiftyFifty: z.number().int().min(0).max(5).default(0),
      reactions: z.boolean().default(true),
      reactionsPerMinute: z.number().int().min(1).max(60).default(10),
      streakAnimation: z.boolean().default(true),
      teamPhotos: z.boolean().default(false),
      photoRetentionHours: z.number().int().min(1).max(720).default(48),
      wheel: z.boolean().default(false),
      wheelItems: z.array(z.string().max(60)).max(12).default([]),
      openingAnimation: z.boolean().default(true),
      /** De Adjes-afrekening na iedere ronde (feestopdrachten, los van de punten) */
      adjes: z.boolean().default(false),
      openingTagline: z.string().max(120).default(""),
    })
    .default({} as any),
});
export type QuizSettings = z.infer<typeof QuizSettings>;

export const QuizSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(120),
  description: z.string().max(600).default(""),
  status: z.enum(["draft", "ready"]).default("draft"),
  settings: QuizSettings,
  rounds: z.array(RoundSchema),
});
export type Quiz = z.infer<typeof QuizSchema>;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

export function newId(prefix = "") {
  const rnd =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return prefix + rnd;
}

export function defaultSettings(): QuizSettings {
  return QuizSettings.parse({});
}

export function makeQuestion(type: QuestionType, overrides: Partial<Question> = {}): Question {
  const base: any = { id: newId("q"), type };
  if (type === "mc") {
    base.options = ["A", "B", "C", "D"].map(() => ({ id: newId("o"), text: "", image: null }));
  }
  if (type === "truefalse") {
    base.options = [
      { id: "true", text: "Waar", image: null },
      { id: "false", text: "Niet waar", image: null },
    ];
  }
  if (type === "higherlower") {
    base.options = [
      { id: "higher", text: "Hoger", image: null },
      { id: "lower", text: "Lager", image: null },
    ];
  }
  if (type === "order") {
    base.items = [1, 2, 3, 4].map(() => ({ id: newId("i"), text: "", detail: "" }));
  }
  if (type === "match") {
    base.items = [1, 2, 3].map(() => ({ id: newId("l"), text: "", detail: "" }));
    base.rightItems = [1, 2, 3].map(() => ({ id: newId("r"), text: "", detail: "" }));
  }
  if (type === "list") base.partial = true;
  if (type === "estimate") base.points = 1;
  if (type === "challenge") {
    base.points = 2;
    base.penalty = 1;
    base.challenge = { criteria: "", tool: "none" };
    base.time = { mode: "custom", seconds: 30 };
  }
  return QuestionSchema.parse({ ...base, ...overrides });
}

export function makeRound(overrides: Partial<Round> = {}): Round {
  return RoundSchema.parse({ id: newId("r"), ...overrides });
}

/** Effectieve antwoordtijd in seconden; null = geen tijdslimiet. Vraag > ronde > quiz. */
export function effectiveTime(q: Pick<Question, "time">, r: Pick<Round, "time">, s: Pick<QuizSettings, "defaultTime">): number | null {
  for (const t of [q.time, r.time, s.defaultTime]) {
    if (!t || t.mode === "inherit") continue;
    if (t.mode === "none") return null;
    return t.seconds;
  }
  return 30;
}

export function isSoundOn(s: QuizSettings, key: SoundKey) {
  return s.sound && s.sounds[key] !== false;
}

/** Vragen waar spelers niets in hoeven te vullen op hun telefoon */
export function isBuzzer(q: Question) {
  return q.type === "buzzer";
}

/** Is de benodigde media voor deze vraag aanwezig? */
export function assetStatus(q: Question): "ready" | "missing" | "check" | "optional" {
  const needs = q.meta.needs;
  const has = needs === "video" ? !!q.video : !!(q.image || q.options.some((o) => o.image));
  if (needs === "image" || needs === "video") {
    if (!has) return "missing";
  }
  if (q.meta.verification !== "verified") return "check";
  if (needs === "image_optional" && !has) return "optional";
  return "ready";
}

/** Leidt afgeleide oplossingsgegevens af: volgorde = invoervolgorde, paren = rijen. */
export function normalizeQuestion(q: Question): Question {
  const out = { ...q, solution: { ...q.solution } };
  if (q.type === "order") out.solution.order = q.items.map((i) => i.id);
  if (q.type === "match") {
    const pairs: Record<string, string> = {};
    q.items.forEach((l, i) => {
      const r = q.rightItems[i];
      if (r) pairs[l.id] = r.id;
    });
    out.solution.pairs = pairs;
  }
  if (q.type === "list") out.listCount = Math.max(2, Math.min(10, out.listCount));
  if (["mc", "truefalse", "higherlower"].includes(q.type)) {
    out.solution.correct = q.solution.correct.filter((c) => q.options.some((o) => o.id === c));
  }
  return out;
}

/** Controleer een vraag op onvolledigheid. Geeft Nederlandse foutmeldingen terug. */
export function validateQuestion(q: Question): string[] {
  const errs: string[] = [];
  if (!q.text.trim() && !q.image && !q.video && !q.audio) errs.push("Vul een vraagtekst in of voeg media toe.");
  const s = q.solution;
  switch (q.type) {
    case "mc": {
      if (q.options.length < 2) errs.push("Gebruik minimaal twee antwoordopties.");
      q.options.forEach((o, i) => {
        if (!o.text.trim() && !o.image) errs.push(`Antwoord ${"ABCD"[i]} is leeg.`);
      });
      const valid = s.correct.filter((c) => q.options.some((o) => o.id === c));
      if (valid.length === 0) errs.push("Selecteer welk antwoord correct is.");
      break;
    }
    case "truefalse":
    case "higherlower":
      if (!s.correct.length) errs.push("Selecteer het correcte antwoord.");
      if (q.type === "higherlower" && !q.reference.trim()) errs.push("Vul de referentiewaarde in (bijv. ‘1.000 meter’).");
      break;
    case "open":
      if (!s.accepted.some((a) => a.trim())) errs.push("Vul minimaal één correct antwoord in.");
      break;
    case "number":
    case "estimate":
      if (s.value === null || Number.isNaN(s.value)) errs.push("Vul het correcte getal in.");
      break;
    case "order":
      if (q.items.length < 2) errs.push("Voeg minimaal twee items toe.");
      if (q.items.some((i) => !i.text.trim())) errs.push("Er zijn lege items.");
      break;
    case "list":
      if (s.accepted.filter((a) => a.trim()).length < 1) errs.push("Vul de correcte antwoorden voor de lijst in.");
      break;
    case "match":
      if (q.items.length < 2) errs.push("Voeg minimaal twee paren toe.");
      if (q.items.some((i) => !i.text.trim()) || q.rightItems.some((i) => !i.text.trim())) errs.push("Er zijn lege items.");
      if (q.items.length !== q.rightItems.length) errs.push("Iedere rij heeft een linker en rechter item nodig.");
      break;
    case "map":
      if (!q.mapImage) errs.push("Upload een kaart of afbeelding.");
      if (!s.point) errs.push("Klik op de kaart om de juiste locatie te markeren.");
      break;
    case "buzzer":
      if (!s.displayAnswer.trim() && !s.accepted.some((a) => a.trim())) errs.push("Vul het correcte antwoord in.");
      break;
    case "challenge":
      if (!q.challenge?.criteria.trim()) errs.push("Beschrijf wanneer de challenge geslaagd is.");
      break;
  }
  if (q.format === "video" && q.video && q.clip && q.clip.stop !== null && q.clip.stop <= q.clip.start) errs.push("Het stoppunt van het videofragment ligt vóór het startpunt.");
  if (q.special === "wager" && q.type === "buzzer") errs.push("Een alles-of-niets-vraag kan geen buzzervraag zijn.");
  return errs;
}

/** Leesbare weergave van het correcte antwoord */
export function displayAnswerOf(q: Question): string {
  const s = q.solution;
  if (s.displayAnswer.trim()) return s.displayAnswer.trim();
  switch (q.type) {
    case "mc":
    case "truefalse":
    case "higherlower":
      return q.options
        .filter((o) => s.correct.includes(o.id))
        .map((o) => o.text || "Afbeelding " + "ABCD"[q.options.indexOf(o)])
        .join(" & ");
    case "open":
    case "buzzer":
      return s.accepted[0] ?? "";
    case "number":
    case "estimate":
      return s.value === null ? "" : formatNumber(s.value) + (q.unit ? " " + q.unit : "");
    case "order":
      return s.order.map((id) => q.items.find((i) => i.id === id)?.text ?? "").join(" → ");
    case "list":
      return s.accepted.map((a) => a.split("|")[0]).join(", ");
    case "match":
      return q.items.map((l) => `${l.text} = ${q.rightItems.find((r) => r.id === s.pairs[l.id])?.text ?? "?"}`).join(", ");
    case "map":
      return "Zie de kaart";
    case "challenge":
      return q.challenge?.criteria ?? "";
  }
}

export function formatNumber(n: number) {
  return new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 6 }).format(n);
}

export const AVATARS = [
  "fatbike", "frikandelbroodje", "lichttoren", "fiets", "discobal", "worstenbroodje", "confettikanon", "studentenhuis", "bierglas", "verkeerskegel",
  "crown", "flame", "zap", "star", "rocket", "music", "trophy", "pizza", "ghost", "gem",
  "vespa", "spritz", "torri", "pasta", "espresso", "gelato", "mandolino", "colosseo", "limone", "fuoco",
] as const;
export type Avatar = (typeof AVATARS)[number];
/** de keuze per editie (de Nederlandse quiz houdt exact de oude 20) */
export const AVATARS_PSMR = AVATARS.slice(0, 20);
export const AVATARS_BOLOGNA = ["vespa", "spritz", "torri", "pasta", "espresso", "gelato", "mandolino", "limone", "fuoco", "colosseo", "pizza", "crown", "star", "music", "trophy", "gem", "ghost", "rocket", "flame", "zap"] as const satisfies readonly Avatar[];

export const REACTIONS = ["👏", "😂", "🔥", "😮", "😱", "❤️"] as const;
