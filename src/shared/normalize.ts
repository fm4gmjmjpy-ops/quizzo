/**
 * Tekstnormalisatie voor het automatisch beoordelen van open antwoorden.
 *
 * Bewust voorzichtig: we negeren hoofdletters, accenten, extra spaties en veelvoorkomende
 * leestekens, maar we verwijderen GEEN woorden, doen geen stemming en geen synoniemen.
 * Kleine spelfouten worden alleen als "controleren" voorgesteld, nooit automatisch goedgekeurd.
 */

export function normalizeText(input: string): string {
  return (input ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // accenten
    .toLowerCase()
    .replace(/[‘’`´]/g, "'")
    .replace(/[“”„]/g, '"')
    .replace(/&/g, " en ")
    // punten en apostroffen tussen letters verdwijnen zonder spatie: D.C. -> dc, rock'n'roll -> rocknroll
    .replace(/[.'"]/g, "")
    // overige leestekens worden een spatie
    .replace(/[,;:!?¿¡()[\]{}\-–—_/\\*+=#@~^|<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Compacte vorm zonder spaties, voor 'Washington DC' == 'WashingtonDC' */
function compact(s: string) {
  return s.replace(/\s+/g, "");
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

/** Toegestane afstand voor een 'mogelijke overeenkomst' (nooit automatisch goed) */
function fuzzyThreshold(len: number) {
  if (len <= 3) return 0;
  if (len <= 6) return 1;
  if (len <= 12) return 2;
  return 3;
}

export type MatchResult = "correct" | "review" | "incorrect";

export interface TextMatch {
  result: MatchResult;
  /** het variant-antwoord waar het het meest op lijkt */
  closest?: string;
  reason?: "exact" | "spelling" | "partial" | "none" | "empty";
}

export function matchOpenAnswer(answer: string, accepted: string[]): TextMatch {
  const a = normalizeText(answer);
  if (!a) return { result: "incorrect", reason: "empty" };
  const variants = accepted.map((v) => v.trim()).filter(Boolean);
  const normVariants = variants.map(normalizeText).filter(Boolean);
  const ac = compact(a);

  for (let i = 0; i < normVariants.length; i++) {
    const v = normVariants[i];
    if (a === v || ac === compact(v)) return { result: "correct", closest: variants[i], reason: "exact" };
  }

  // Getallen: alleen exact gelijk is goed (geen fuzzy op jaartallen e.d.)
  const aNum = /^\d+([.,]\d+)?$/.test(ac);
  if (aNum) return { result: "incorrect", reason: "none" };

  let best: { d: number; v: string } | null = null;
  for (let i = 0; i < normVariants.length; i++) {
    const v = normVariants[i];
    if (/^\d+([.,]\d+)?$/.test(compact(v))) continue;
    const d = levenshtein(ac, compact(v));
    if (d <= fuzzyThreshold(compact(v).length) && (!best || d < best.d)) best = { d, v: variants[i] };
  }
  if (best) return { result: "review", closest: best.v, reason: "spelling" };

  // Gedeeltelijke overeenkomst op hele woorden (bijv. 'Ronaldo' bij 'Cristiano Ronaldo')
  const aWords = new Set(a.split(" ").filter((w) => w.length >= 3));
  for (let i = 0; i < normVariants.length; i++) {
    const vWords = normVariants[i].split(" ").filter((w) => w.length >= 3);
    if (vWords.length > 1 && vWords.some((w) => aWords.has(w))) {
      return { result: "review", closest: variants[i], reason: "partial" };
    }
  }
  return { result: "incorrect", reason: "none" };
}

/**
 * Getallen met komma of punt. Regels:
 * - Spaties en apostroffen (1 000, 1'000) worden genegeerd.
 * - Komen . én , beide voor: het laatste teken is het decimaalteken.
 * - Komt één scheidingsteken meerdere keren voor: duizendtallen (1.000.000).
 * - Komt één scheidingsteken één keer voor: decimaalteken (3,5 en 3.5 zijn beide 3,5),
 *   behalve een punt met precies drie cijfers erna (17.000 = 17000, zoals in het Nederlands).
 */
export function parseNumber(input: string | number | null | undefined): number | null {
  if (typeof input === "number") return Number.isFinite(input) ? input : null;
  if (input == null) return null;
  let s = String(input).trim().replace(/[\s'’_]/g, "").replace(/^\+/, "").replace(/^−/, "-");
  if (!s) return null;
  if (!/^-?[\d.,]+$/.test(s)) return null;
  const hasDot = s.includes(".");
  const hasComma = s.includes(",");
  if (hasDot && hasComma) {
    const dec = s.lastIndexOf(".") > s.lastIndexOf(",") ? "." : ",";
    const thou = dec === "." ? "," : ".";
    s = s.split(thou).join("").replace(dec, ".");
  } else if (hasDot || hasComma) {
    const sep = hasDot ? "." : ",";
    const count = s.split(sep).length - 1;
    if (count > 1) {
      // duizendtallen: groepen van precies drie cijfers (1.000.000), anders ongeldig
      const re = sep === "." ? /^-?\d{1,3}(\.\d{3})+$/ : /^-?\d{1,3}(,\d{3})+$/;
      if (!re.test(s)) return null;
      s = s.split(sep).join("");
    }
    // "17.000" is in het Nederlands zeventienduizend: een punt met precies drie cijfers erachter
    // en een voorgedeelte van 1–3 cijfers (niet 0) is een duizendtalscheiding.
    else if (sep === "." && /^-?[1-9]\d{0,2}\.\d{3}$/.test(s)) s = s.replace(".", "");
    else s = s.replace(sep, ".");
  }
  if (!/^-?\d*\.?\d+$/.test(s) && !/^-?\d+\.?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
