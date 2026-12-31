/**
 * Vertalingen. De Nederlandse tekst is de sleutel: in het Nederlands verandert er dus niets.
 * Engels wordt gebruikt voor quizzen met settings.language = "en" (La Grande Notte, Bologna).
 * Variabelen staan tussen accolades: t("Vraag {n}", { n: 3 }).
 */
import { EN } from "./i18n-en";

export type Lang = "nl" | "en";

export function translate(lang: Lang | undefined, s: string, vars?: Record<string, string | number>) {
  let out = lang === "en" ? (EN[s] ?? s) : s;
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v));
  return out;
}

/** vertaalt een volledige servertekst met patronen (bijv. foutmeldingen met namen erin) */
export function translateMessage(lang: Lang | undefined, s: string) {
  if (lang !== "en" || !s) return s;
  if (EN[s]) return EN[s];
  for (const [nl, en] of PATTERNS) {
    const m = s.match(nl);
    if (m) return en.replace(/\$(\d)/g, (_, i) => m[Number(i)] ?? "");
  }
  return s;
}

/** server- en plantekst met variabele delen */
const PATTERNS: [RegExp, string][] = [
  [/^Ronde (\d+) starten$/, "Start round $1"],
  [/^Vraag (\d+) tonen$/, "Show question $1"],
  [/^Antwoord vraag (\d+) onthullen$/, "Reveal answer to question $1"],
  [/^Deze stap is nu niet mogelijk \((.+) → (.+)\)\.$/, "This step isn't possible right now ($1 → $2)."],
  [/^Er is nog 1 antwoord niet beoordeeld\.$/, "1 answer hasn't been judged yet."],
  [/^Er zijn nog (\d+) antwoorden niet beoordeeld\.$/, "$1 answers haven't been judged yet."],
  [/^Er is nog 1 onthuld antwoord niet beoordeeld\.$/, "1 revealed answer hasn't been judged yet."],
  [/^Er zijn nog (\d+) onthulde antwoorden niet beoordeeld\.$/, "$1 revealed answers haven't been judged yet."],
  [/^Vraag (\d+) heeft nog (\d+) onbeoordeelde antwoorden\.$/, "Question $1 still has $2 unjudged answers."],
  [/^(\d+) vragen zijn nog niet onthuld\.$/, "$1 questions haven't been revealed yet."],
  [/^Challenge geslaagd \(\+(\d+)\)$/, "Challenge succeeded (+$1)"],
  [/^Challenge mislukt \(−(\d+)\)$/, "Challenge failed (−$1)"],
  [/^Inzet gewonnen \(\+(\d+)\)$/, "Bet won (+$1)"],
  [/^Inzet verloren \(−(\d+)\)$/, "Bet lost (−$1)"],
  [/^Gedeeltelijk goed \((\d+)%\)$/, "Partly correct ($1%)"],
];
export function addPatterns(p: [RegExp, string][]) {
  PATTERNS.push(...p);
}
