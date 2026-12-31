import { describe, expect, it } from "vitest";
import { bolognaRounds, bolognaSettings } from "@/server/bologna";
import { psmrRounds, psmrSettings } from "@/server/psmr";
import { QuizSchema, validateQuestion } from "@/shared/quiz";

/** alles wat het spel bepaalt, zonder de tekst zelf */
function shape(q: ReturnType<typeof psmrRounds>[number]["questions"][number]) {
  const correctIndex = (q.solution.correct ?? []).map((id) => q.options.findIndex((o) => o.id === id));
  return {
    type: q.type,
    format: q.format,
    points: q.points,
    penalty: q.penalty,
    time: q.time,
    special: q.special,
    revealStyle: q.revealStyle,
    options: q.options.length,
    correctIndex,
    value: q.solution.value ?? null,
    tolerance: q.solution.tolerance ?? null,
    acceptedCount: (q.solution.accepted ?? []).length > 0,
    listCount: q.listCount,
    revealExtra: q.revealExtra.map((x) => x.value.replace(/\s*(v\.Chr\.|BC)/, "")),
    prompt: q.meta.prompt,
    needs: q.meta.needs,
    challenge: q.challenge ? { ...q.challenge, criteria: undefined, materials: undefined, list: q.challenge.list?.length } : null,
    clip: q.clip,
    startTimerAfterMedia: q.startTimerAfterMedia,
    reviewStars: q.review?.stars ?? null,
  };
}

describe("Bologna-editie: zelfde quiz, alleen ronde 2 vervangen", () => {
  const nl = psmrRounds();
  const en = bolognaRounds();

  it("heeft dezelfde 8 rondes in dezelfde volgorde", () => {
    expect(en).toHaveLength(8);
    expect(en.map((r) => r.theme)).toEqual(nl.map((r, i) => (i === 1 ? "bologna" : r.theme)));
    for (let i = 0; i < 8; i++) if (i !== 1) expect(en[i].time).toEqual(nl[i].time);
  });

  it("elke vraag buiten ronde 2 is identiek qua type, opties, antwoorden, punten, timers en media", () => {
    let compared = 0;
    for (let r = 0; r < 8; r++) {
      if (r === 1) continue;
      expect(en[r].questions.length, `ronde ${r + 1}`).toBe(nl[r].questions.length);
      en[r].questions.forEach((q, i) => {
        expect(shape(q), `ronde ${r + 1} vraag ${i + 1}`).toEqual(shape(nl[r].questions[i]));
        compared++;
      });
    }
    expect(compared).toBe(54);
  });

  it("vertalingen zijn Engels en verschillen van het Nederlands (behalve eigennamen)", () => {
    const dutchWords = /\b(welke|welk|hoeveel|het|een|de|niet|bij|voor|naar|wat|deze|wordt|werd)\b/i;
    for (let r = 0; r < 8; r++) {
      if (r === 1) continue;
      en[r].questions.forEach((q) => {
        if (q.type !== "challenge") expect(q.text, q.text).not.toMatch(dutchWords);
        for (const o of q.options) expect(o.text).not.toMatch(/\b(een|het|controleren|of er)\b/i);
      });
    }
  });

  it("ronde 2 is ‘When in Bologna’ met exact de 10 opgegeven vragen en antwoorden", () => {
    const r2 = en[1];
    expect(r2.title).toBe("When in Bologna");
    expect(r2.description).toBe("How Italian have you actually become?");
    expect(r2.questions).toHaveLength(10);
    const q = r2.questions;
    const right = (i: number) => q[i].options.find((o) => o.id === q[i].solution.correct![0])!.text;
    expect(right(0)).toBe("The Beautiful");
    expect(q[1].type).toBe("estimate");
    expect(q[1].solution.value).toBe(666);
    expect(right(2)).toBe("Asinelli");
    expect(q[3].solution.accepted).toContain("Negroni");
    expect(q[4].type).toBe("estimate");
    expect(q[4].solution.value).toBe(1088);
    expect(right(5)).toBe("Lentils");
    expect(q[6].solution.accepted).toEqual(expect.arrayContaining(["Via Piella", "Piella"]));
    expect(right(7)).toBe("Red");
    expect(right(8)).toBe("An espresso");
    expect(right(9)).toBe("A giant effigy representing the old year");
    expect(q[9].explanation).toBe("The burning of the Vecchione symbolises saying goodbye to the old year. Buon anno!");
    expect(q.map((x) => x.options.length)).toEqual([4, 0, 4, 0, 0, 4, 0, 4, 4, 4].map((n, i) => (q[i].type === "mc" ? 4 : q[i].options.length)));
  });

  it("totaal: 64 onderdelen, 70 punten, geldige quiz, Engels, Bologna-editie", () => {
    const s = bolognaSettings();
    expect(s.edition).toBe("bologna");
    expect(s.language).toBe("en");
    expect(s.mechanics.adjes).toBe(true);
    const all = en.flatMap((r) => r.questions);
    expect(all).toHaveLength(64);
    expect(all.reduce((t, x) => t + x.points, 0)).toBe(70);
    const quiz = QuizSchema.parse({ id: crypto.randomUUID(), title: "T", description: "", settings: s, rounds: en, status: "draft" });
    for (const r of quiz.rounds) for (const x of r.questions) expect(validateQuestion(x), x.text).toEqual([]);
  });

  it("de Nederlandse quiz blijft Nederlands met de PSMR-huisstijl", () => {
    const s = psmrSettings();
    expect(s.edition).toBe("psmr");
    expect(s.language).toBe("nl");
    expect(nl[1].title).toBe("Finish the Internetgekkie");
    expect(nl.flatMap((r) => r.questions)).toHaveLength(62);
  });
});
