import ExcelJS from "exceljs";
import { makeQuestion, makeRound, newId, type Question, type QuestionType, type Quiz, type Round } from "@/shared/quiz";
import { parseNumber } from "@/shared/normalize";

export const COLUMNS = [
  { key: "ronde", header: "ronde", width: 22, help: "Naam van de ronde. Vragen met dezelfde rondenaam komen in dezelfde ronde." },
  { key: "type", header: "type", width: 12, help: "meerkeuze, open, getal, waarniet, schatting, volgorde, lijst, combineren, hogerlager, buzzer" },
  { key: "vraag", header: "vraag", width: 48, help: "De vraagtekst." },
  { key: "a", header: "antwoord_a", width: 18, help: "Meerkeuze: optie A" },
  { key: "b", header: "antwoord_b", width: 18, help: "Meerkeuze: optie B" },
  { key: "c", header: "antwoord_c", width: 18, help: "Meerkeuze: optie C (optioneel)" },
  { key: "d", header: "antwoord_d", width: 18, help: "Meerkeuze: optie D (optioneel)" },
  { key: "correct", header: "correct", width: 14, help: "Meerkeuze: letter(s), bijv. B of A,C. Waarniet: waar / niet waar. Hogerlager: hoger / lager." },
  { key: "varianten", header: "varianten", width: 36, help: "Open/buzzer: toegestane antwoorden gescheiden door ;  Lijst: antwoorden gescheiden door ; varianten met |" },
  { key: "getal", header: "getal", width: 10, help: "Getal/schatting: het juiste getal" },
  { key: "afwijking", header: "afwijking", width: 10, help: "Getal: toegestane afwijking (optioneel)" },
  { key: "eenheid", header: "eenheid", width: 10, help: "Optionele eenheid, bijv. km of jaar" },
  { key: "referentie", header: "referentie", width: 16, help: "Hogerlager: de waarde waarmee vergeleken wordt" },
  { key: "items", header: "items", width: 40, help: "Volgorde: items in de juiste volgorde gescheiden door ; (tekst=detail mag). Combineren: links=rechts;links=rechts" },
  { key: "aantal", header: "aantal", width: 8, help: "Lijst: aantal invulvakken (3, 5 of 10)" },
  { key: "hints", header: "hints", width: 30, help: "Hints gescheiden door ; (wie-ben-ik)" },
  { key: "tijd", header: "tijd", width: 8, help: "Antwoordtijd in seconden. Leeg = ronde/quiz-standaard. 0 = geen tijdslimiet." },
  { key: "punten", header: "punten", width: 8, help: "Punten voor een goed antwoord (standaard 1)" },
  { key: "speciaal", header: "speciaal", width: 10, help: "leeg, bonus, bom of inzet" },
  { key: "toelichting", header: "toelichting", width: 30, help: "Wordt getoond bij het juiste antwoord" },
  { key: "notities", header: "notities", width: 30, help: "Privénotities voor de quizmaster" },
] as const;

const TYPE_NAMES: Record<string, QuestionType> = {
  meerkeuze: "mc",
  mc: "mc",
  open: "open",
  getal: "number",
  getallen: "number",
  waarniet: "truefalse",
  "waar/niet waar": "truefalse",
  waaronwaar: "truefalse",
  schatting: "estimate",
  schatten: "estimate",
  volgorde: "order",
  tijdlijn: "order",
  lijst: "list",
  toplijst: "list",
  combineren: "match",
  koppelen: "match",
  hogerlager: "higherlower",
  "hoger of lager": "higherlower",
  buzzer: "buzzer",
};
const TYPE_OUT: Partial<Record<QuestionType, string>> = {
  mc: "meerkeuze",
  open: "open",
  number: "getal",
  truefalse: "waarniet",
  estimate: "schatting",
  order: "volgorde",
  list: "lijst",
  match: "combineren",
  higherlower: "hogerlager",
  buzzer: "buzzer",
};

type Row = Record<(typeof COLUMNS)[number]["key"], string>;

const split = (s: string) =>
  s
    .split(";")
    .map((x) => x.trim())
    .filter(Boolean);

export function questionToRow(roundTitle: string, x: Question): Row | null {
  const t = TYPE_OUT[x.type];
  if (!t) return null;
  const s = x.solution;
  const row: Row = Object.fromEntries(COLUMNS.map((c) => [c.key, ""])) as Row;
  row.ronde = roundTitle;
  row.type = t;
  row.vraag = x.text;
  row.toelichting = x.explanation;
  row.notities = x.notes;
  row.punten = String(x.points);
  row.speciaal = x.special === "bomb" ? "bom" : x.special === "wager" ? "inzet" : x.special === "bonus" ? "bonus" : "";
  row.tijd = x.time.mode === "custom" ? String(x.time.seconds) : x.time.mode === "none" ? "0" : "";
  row.eenheid = x.unit;
  row.hints = x.hints.join("; ");
  if (x.type === "mc") {
    x.options.forEach((o, i) => ((row as any)["abcd"[i]] = o.text));
    row.correct = x.options.map((o, i) => (s.correct.includes(o.id) ? "ABCD"[i] : "")).filter(Boolean).join(",");
  }
  if (x.type === "truefalse") row.correct = s.correct.includes("true") ? "waar" : "niet waar";
  if (x.type === "higherlower") {
    row.correct = s.correct.includes("higher") ? "hoger" : "lager";
    row.referentie = x.reference;
  }
  if (x.type === "open" || x.type === "buzzer" || x.type === "list") row.varianten = s.accepted.join("; ");
  if (x.type === "list") row.aantal = String(x.listCount);
  if (x.type === "number" || x.type === "estimate") {
    row.getal = s.value === null ? "" : String(s.value).replace(".", ",");
    row.afwijking = s.tolerance ? String(s.tolerance).replace(".", ",") : "";
  }
  if (x.type === "order") row.items = x.items.map((i) => (i.detail ? `${i.text}=${i.detail}` : i.text)).join("; ");
  if (x.type === "match") row.items = x.items.map((l, i) => `${l.text}=${x.rightItems[i]?.text ?? ""}`).join("; ");
  return row;
}

export function rowToQuestion(row: Partial<Row>, line: number): { question?: Question; errors: string[] } {
  const errors: string[] = [];
  const get = (k: keyof Row) => String(row[k] ?? "").trim();
  const typeName = get("type").toLowerCase();
  const type = TYPE_NAMES[typeName];
  if (!type) return { errors: [`Regel ${line}: onbekend type "${get("type")}". Gebruik bijv. meerkeuze, open of getal.`] };
  const x = makeQuestion(type);
  x.text = get("vraag");
  x.explanation = get("toelichting");
  x.notes = get("notities");
  x.unit = get("eenheid");
  x.hints = split(get("hints"));
  const pts = parseNumber(get("punten"));
  if (pts !== null) x.points = Math.max(0, Math.min(100, pts));
  const sp = get("speciaal").toLowerCase();
  x.special = sp === "bom" || sp === "bomb" ? "bomb" : sp === "inzet" || sp === "wager" ? "wager" : sp === "bonus" ? "bonus" : "none";
  const t = get("tijd");
  if (t) {
    const n = parseNumber(t);
    if (n === null) errors.push(`Regel ${line}: tijd "${t}" is geen getal.`);
    else if (n === 0) x.time = { mode: "none", seconds: 30 };
    else x.time = { mode: "custom", seconds: Math.max(3, Math.min(3600, Math.round(n))) };
  }
  if (!x.text) errors.push(`Regel ${line}: de vraagtekst ontbreekt.`);
  switch (type) {
    case "mc": {
      const texts = ["a", "b", "c", "d"].map((k) => get(k as keyof Row)).filter((v, i, arr) => v || arr.slice(i).some(Boolean));
      const opts = texts.filter(Boolean);
      if (opts.length < 2) errors.push(`Regel ${line}: een meerkeuzevraag heeft minimaal antwoord_a en antwoord_b nodig.`);
      x.options = opts.slice(0, 4).map((text) => ({ id: newId("o"), text, image: null }));
      const letters = get("correct").toUpperCase().replace(/[^ABCD]/g, "").split("");
      x.solution.correct = letters.map((l) => x.options["ABCD".indexOf(l)]?.id).filter(Boolean) as string[];
      if (!x.solution.correct.length) errors.push(`Regel ${line}: vul in de kolom correct de letter van het juiste antwoord in.`);
      break;
    }
    case "truefalse": {
      const c = get("correct").toLowerCase();
      if (["waar", "w", "true", "ja", "juist"].includes(c)) x.solution.correct = ["true"];
      else if (["niet waar", "nietwaar", "onwaar", "false", "nee", "n"].includes(c)) x.solution.correct = ["false"];
      else errors.push(`Regel ${line}: vul bij correct "waar" of "niet waar" in.`);
      break;
    }
    case "higherlower": {
      const c = get("correct").toLowerCase();
      if (c.startsWith("h")) x.solution.correct = ["higher"];
      else if (c.startsWith("l")) x.solution.correct = ["lower"];
      else errors.push(`Regel ${line}: vul bij correct "hoger" of "lager" in.`);
      x.reference = get("referentie");
      break;
    }
    case "open":
    case "buzzer":
      x.solution.accepted = split(get("varianten"));
      if (!x.solution.accepted.length) errors.push(`Regel ${line}: vul minimaal één correct antwoord in bij varianten.`);
      break;
    case "list": {
      x.solution.accepted = split(get("varianten"));
      const n = parseNumber(get("aantal"));
      x.listCount = Math.max(2, Math.min(10, n ?? (x.solution.accepted.length || 3)));
      if (!x.solution.accepted.length) errors.push(`Regel ${line}: vul de antwoorden van de lijst in bij varianten.`);
      break;
    }
    case "number":
    case "estimate": {
      const v = parseNumber(get("getal"));
      if (v === null) errors.push(`Regel ${line}: vul het juiste getal in.`);
      x.solution.value = v;
      x.solution.tolerance = Math.max(0, parseNumber(get("afwijking")) ?? 0);
      break;
    }
    case "order": {
      const items = split(get("items"));
      if (items.length < 2) errors.push(`Regel ${line}: vul minimaal twee items in, gescheiden door ;`);
      x.items = items.slice(0, 12).map((it) => {
        const [text, detail] = it.split("=").map((s) => s.trim());
        return { id: newId("i"), text, detail: detail ?? "" };
      });
      break;
    }
    case "match": {
      const pairs = split(get("items")).map((p) => p.split("=").map((s) => s.trim()));
      if (pairs.length < 2 || pairs.some((p) => p.length < 2 || !p[0] || !p[1])) errors.push(`Regel ${line}: vul paren in als links=rechts; links=rechts`);
      x.items = pairs.slice(0, 10).map((p) => ({ id: newId("l"), text: p[0] ?? "", detail: "" }));
      x.rightItems = pairs.slice(0, 10).map((p) => ({ id: newId("r"), text: p[1] ?? "", detail: "" }));
      break;
    }
  }
  return { question: x, errors };
}

export function rowsToRounds(rows: Partial<Row>[]): { rounds: Round[]; errors: string[]; count: number } {
  const rounds: Round[] = [];
  const errors: string[] = [];
  let count = 0;
  rows.forEach((row, i) => {
    const line = i + 2;
    const values = Object.values(row).map((v) => String(v ?? "").trim());
    if (!values.some(Boolean)) return;
    const { question, errors: errs } = rowToQuestion(row, line);
    errors.push(...errs);
    if (!question) return;
    const title = String(row.ronde ?? "").trim() || "Ronde 1";
    let r = rounds.find((x) => x.title === title);
    if (!r) {
      r = makeRound({ title, color: ["#7847FF", "#20DBFF", "#FF4081", "#FFD344", "#2EE59D", "#FF8A3D"][rounds.length % 6] });
      rounds.push(r);
    }
    r.questions.push(question);
    count++;
  });
  return { rounds, errors, count };
}

function cellText(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((t) => t.text).join("");
    if ("text" in v) return String((v as any).text);
    if ("result" in v) return String((v as any).result ?? "");
    if (v instanceof Date) return v.toISOString();
  }
  return String(v);
}

export async function parseSpreadsheet(buf: Buffer, filename: string): Promise<Partial<Row>[]> {
  const isCsv = /\.csv$/i.test(filename) || !(buf[0] === 0x50 && buf[1] === 0x4b);
  if (isCsv) return parseCsv(buf.toString("utf8").replace(/^\uFEFF/, ""));
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as any);
  const ws = wb.worksheets.find((w) => w.name.toLowerCase() === "vragen") ?? wb.worksheets[0];
  if (!ws) return [];
  const header: string[] = [];
  ws.getRow(1).eachCell({ includeEmpty: true }, (c, col) => (header[col] = cellText(c.value).trim().toLowerCase()));
  const keyFor = (h: string) => COLUMNS.find((c) => c.header === h || c.key === h)?.key;
  const out: Partial<Row>[] = [];
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const r: Partial<Row> = {};
    row.eachCell({ includeEmpty: true }, (c, col) => {
      const k = keyFor(header[col] ?? "");
      if (k) (r as any)[k] = cellText(c.value);
    });
    out.push(r);
  });
  return out;
}

export function parseCsv(text: string): Partial<Row>[] {
  const firstLine = text.split(/\r?\n/)[0] ?? "";
  const delim = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let cur: string[] = [];
  let field = "";
  let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else inQ = false;
      } else field += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === delim) {
      cur.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      cur.push(field);
      rows.push(cur);
      cur = [];
      field = "";
    } else field += ch;
  }
  if (field || cur.length) {
    cur.push(field);
    rows.push(cur);
  }
  const header = (rows.shift() ?? []).map((h) => h.trim().toLowerCase());
  return rows.map((r) => {
    const o: Partial<Row> = {};
    header.forEach((h, i) => {
      const k = COLUMNS.find((c) => c.header === h || c.key === h)?.key;
      if (k) (o as any)[k] = r[i] ?? "";
    });
    return o;
  });
}

export function toCsv(rows: string[][], delim = ";") {
  const esc = (v: string) => (/[";\n\r,]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return "\uFEFF" + rows.map((r) => r.map((v) => esc(String(v ?? ""))).join(delim)).join("\r\n");
}

export async function quizToWorkbook(quiz: Pick<Quiz, "title" | "rounds">, withHelp = true) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "QUIZZO";
  const ws = wb.addWorksheet("Vragen", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = COLUMNS.map((c) => ({ header: c.header, key: c.key, width: c.width }));
  ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF21134D" } };
  for (const r of quiz.rounds) for (const x of r.questions) {
    const row = questionToRow(r.title, x);
    if (row) ws.addRow(row);
  }
  if (withHelp) {
    const help = wb.addWorksheet("Uitleg");
    help.columns = [
      { header: "kolom", key: "k", width: 16 },
      { header: "uitleg", key: "h", width: 110 },
    ];
    help.getRow(1).font = { bold: true };
    for (const c of COLUMNS) help.addRow({ k: c.header, h: c.help });
    help.addRow({});
    help.addRow({ k: "Tip", h: "Afbeeldingen, audio en video voeg je na het importeren toe in de vrageneditor." });
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export function quizToCsv(quiz: Pick<Quiz, "rounds">) {
  const rows: string[][] = [COLUMNS.map((c) => c.header)];
  for (const r of quiz.rounds) for (const x of r.questions) {
    const row = questionToRow(r.title, x);
    if (row) rows.push(COLUMNS.map((c) => row[c.key]));
  }
  return toCsv(rows);
}

/** Voorbeeldvragen voor het importsjabloon */
export function templateRounds(): Round[] {
  const rows: Partial<Row>[] = [
    { ronde: "Algemene kennis", type: "meerkeuze", vraag: "Wat is de hoofdstad van Australië?", a: "Sydney", b: "Canberra", c: "Melbourne", d: "Perth", correct: "B", toelichting: "Canberra werd gekozen als compromis tussen Sydney en Melbourne." },
    { ronde: "Algemene kennis", type: "open", vraag: "Wat is de hoofdstad van de Verenigde Staten?", varianten: "Washington; Washington DC; Washington D.C.; Washington, D.C." },
    { ronde: "Algemene kennis", type: "waarniet", vraag: "Een octopus heeft drie harten.", correct: "waar" },
    { ronde: "Algemene kennis", type: "getal", vraag: "Hoeveel provincies heeft Nederland?", getal: "12" },
    { ronde: "Sport", type: "schatting", vraag: "Hoe lang is een marathon in meters?", getal: "42195", eenheid: "meter" },
    { ronde: "Sport", type: "volgorde", vraag: "Zet deze Olympische Spelen op volgorde, van oud naar nieuw.", items: "Barcelona=1992; Sydney=2000; Londen=2012; Parijs=2024" },
    { ronde: "Sport", type: "lijst", vraag: "Noem de drie kleuren van de Nederlandse vlag.", varianten: "rood; wit; blauw", aantal: "3" },
    { ronde: "Sport", type: "combineren", vraag: "Koppel de sporter aan de sport.", items: "Max Verstappen=Formule 1; Sifan Hassan=Atletiek; Dafne Schippers=Sprint" },
    { ronde: "Sport", type: "hogerlager", vraag: "Is de Mount Everest hoger of lager dan 9.000 meter?", referentie: "9.000 meter", correct: "lager" },
    { ronde: "Sport", type: "buzzer", vraag: "Welk land won het WK voetbal in 2010?", varianten: "Spanje" },
  ];
  return rowsToRounds(rows).rounds;
}
