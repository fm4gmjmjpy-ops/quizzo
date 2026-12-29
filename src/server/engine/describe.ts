import type { Question } from "@/shared/quiz";
import { formatNumber } from "@/shared/quiz";
import { parseNumber } from "@/shared/normalize";

/** Leesbare weergave van een ingestuurd antwoord */
export function describeAnswer(q: Question, payload: any): string {
  if (!payload) return "";
  switch (q.type) {
    case "mc":
    case "truefalse":
    case "higherlower": {
      const ids: string[] = payload.choice ?? [];
      return ids
        .map((id) => {
          const i = q.options.findIndex((o) => o.id === id);
          if (i < 0) return "?";
          const o = q.options[i];
          return q.type === "mc" ? `${"ABCD"[i]}${o.text ? " – " + o.text : ""}` : o.text;
        })
        .join(", ");
    }
    case "open":
      return String(payload.text ?? "");
    case "number":
    case "estimate": {
      const n = parseNumber(payload.value);
      return n === null ? String(payload.value ?? "") : formatNumber(n) + (q.unit ? " " + q.unit : "");
    }
    case "order":
      return (payload.order ?? []).map((id: string) => q.items.find((i) => i.id === id)?.text ?? "?").join(" → ");
    case "list":
      return (payload.items ?? []).filter((x: string) => String(x).trim()).join(", ");
    case "match":
      return q.items
        .map((l) => `${l.text} = ${q.rightItems.find((r) => r.id === payload.pairs?.[l.id])?.text ?? "–"}`)
        .join(", ");
    case "map":
      return payload.x != null ? "Locatie aangewezen" : "";
    case "buzzer":
      return "Buzzer";
    case "challenge":
      return payload.join ? "Wij doen mee" : "Wij slaan over";
  }
}

/** Sleutel voor de antwoordverdeling / groepering */
export function groupKey(q: Question, payload: any): string {
  switch (q.type) {
    case "mc":
    case "truefalse":
    case "higherlower":
      return [...(payload?.choice ?? [])].sort().join("+");
    default:
      return describeAnswer(q, payload);
  }
}
