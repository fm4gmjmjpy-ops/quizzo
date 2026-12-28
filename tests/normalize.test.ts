import { describe, expect, it } from "vitest";
import { levenshtein, matchOpenAnswer, normalizeText, parseNumber } from "@/shared/normalize";

describe("parseNumber", () => {
  it.each([
    ["3,5", 3.5],
    ["3.5", 3.5],
    ["12", 12],
    ["-4", -4],
    ["1 000", 1000],
    ["17.000", 17000],
    ["17.000.000", 17000000],
    ["1.234,56", 1234.56],
    ["1,234.56", 1234.56],
    ["0.125", 0.125],
    ["1,000", 1],
    ["  42  ", 42],
  ])("%s → %d", (input, out) => expect(parseNumber(input)).toBe(out));

  it.each(["", "abc", "12a", "1..2", null, undefined])("weigert %s", (input) => expect(parseNumber(input as string)).toBeNull());
});

describe("open antwoorden", () => {
  it("negeert hoofdletters, accenten en leestekens (woorden blijven staan)", () => {
    expect(normalizeText("  Dé Eiffeltoren! ")).toBe("de eiffeltoren");
    expect(normalizeText("Washington D.C.")).toBe("washington dc");
  });
  it("accepteert varianten", () => {
    expect(matchOpenAnswer("george washington", ["Washington", "George Washington"]).result).toBe("correct");
  });
  it("kleine typefout gaat naar beoordeling, niet automatisch goed", () => {
    const m = matchOpenAnswer("Washingtn", ["Washington"]);
    expect(m.result).toBe("review");
  });
  it("totaal ander antwoord is fout", () => {
    expect(matchOpenAnswer("Parijs", ["Washington"]).result).toBe("incorrect");
  });
  it("levenshtein", () => {
    expect(levenshtein("kitten", "sitting")).toBe(3);
  });
});
