import { makeQuestion, makeRound, QuizSettings, type Question } from "@/shared/quiz";
import { createQuiz, loadQuiz, saveQuiz } from "./quizzes";
import { q } from "./db";

function mc(text: string, options: string[], correct: number, extra: Partial<Question> = {}) {
  const x = makeQuestion("mc", { text, ...extra });
  x.options = x.options.slice(0, options.length).map((o, i) => ({ ...o, text: options[i] }));
  x.solution.correct = [x.options[correct].id];
  return x;
}

export function demoRounds() {
  const r1 = makeRound({ title: "Algemene kennis", description: "Een warming-up met van alles wat.", color: "#7847FF" });
  r1.questions = [
    mc("Wat is de hoofdstad van Australië?", ["Sydney", "Canberra", "Melbourne", "Perth"], 1, {
      explanation: "Canberra werd in 1908 gekozen als compromis tussen rivalen Sydney en Melbourne.",
      notes: "Veel mensen denken Sydney. Even laten gissen!",
    }),
    makeQuestion("open", {
      text: "Wat is de hoofdstad van de Verenigde Staten?",
      solution: { accepted: ["Washington", "Washington DC", "Washington D.C.", "Washington, D.C."] } as any,
      explanation: "D.C. staat voor District of Columbia.",
    }),
    makeQuestion("truefalse", { text: "Een octopus heeft drie harten.", solution: { correct: ["true"] } as any, explanation: "Twee pompen bloed langs de kieuwen, één door de rest van het lichaam." }),
    makeQuestion("number", { text: "Hoeveel provincies heeft Nederland?", solution: { value: 12, tolerance: 0 } as any }),
    makeQuestion("estimate", { text: "Hoeveel inwoners heeft Nederland ongeveer (in miljoenen)?", unit: "miljoen", solution: { value: 18, tolerance: 0 } as any, explanation: "Begin 2025 telde Nederland ruim 18 miljoen inwoners." }),
  ];
  const r2 = makeRound({ title: "Sport", description: "Van voetbal tot Formule 1.", color: "#20DBFF" });
  r2.questions = [
    mc("Hoeveel spelers staan er per team op het veld bij voetbal?", ["9", "10", "11", "12"], 2),
    makeQuestion("open", {
      text: "Wie scoorde de meeste doelpunten ooit in de Champions League?",
      solution: { accepted: ["Cristiano Ronaldo"] } as any,
      notes: "Ronaldo, Christiano Ronaldo en CR7 komen vaak voor: beoordeel die zelf.",
    }),
    (() => {
      const x = makeQuestion("order", { text: "Zet deze Olympische Spelen op volgorde, van oud naar nieuw." });
      x.items = [
        { id: "i1", text: "Barcelona", detail: "1992" },
        { id: "i2", text: "Sydney", detail: "2000" },
        { id: "i3", text: "Londen", detail: "2012" },
        { id: "i4", text: "Parijs", detail: "2024" },
      ].map((i) => ({ ...i, id: i.id + Math.random().toString(36).slice(2, 7) }));
      return x;
    })(),
    makeQuestion("higherlower", { text: "Is een marathon langer of korter dan 40 kilometer?", reference: "40 kilometer", solution: { correct: ["higher"] } as any, explanation: "Een marathon is 42,195 km." }),
    makeQuestion("number", { text: "In welk jaar won Nederland het EK voetbal?", unit: "", solution: { value: 1988, tolerance: 0 } as any }),
  ];
  const r3 = makeRound({ title: "De finaleronde", description: "Nu telt alles. Inclusief een bomvraag!", color: "#FF4081" });
  r3.questions = [
    (() => {
      const x = mc("Welke planeet staat het dichtst bij de zon?", ["Venus", "Mercurius", "Mars", "Aarde"], 1);
      x.special = "bomb";
      return x;
    })(),
    (() => {
      const x = makeQuestion("list", { text: "Noem de drie kleuren van de Nederlandse vlag.", listCount: 3 });
      x.solution.accepted = ["rood", "wit", "blauw"];
      return x;
    })(),
    (() => {
      const x = makeQuestion("match", { text: "Koppel het land aan de hoofdstad." });
      x.items = ["Noorwegen", "Portugal", "Hongarije"].map((t, i) => ({ id: "l" + i + Math.random().toString(36).slice(2, 7), text: t, detail: "" }));
      x.rightItems = ["Oslo", "Lissabon", "Boedapest"].map((t, i) => ({ id: "r" + i + Math.random().toString(36).slice(2, 7), text: t, detail: "" }));
      return x;
    })(),
    makeQuestion("open", {
      text: "Wie ben ik?",
      hints: ["Ik ben geboren in 1853 in Zundert.", "Ik verkocht tijdens mijn leven bijna niets.", "Ik schilderde zonnebloemen.", "Ik sneed een stuk van mijn oor af."],
      hintIntervalSeconds: 8,
      time: { mode: "custom", seconds: 40 },
      solution: { accepted: ["Vincent van Gogh", "Van Gogh"] } as any,
    }),
    makeQuestion("estimate", { text: "Hoe hoog is de Eiffeltoren (in meters, inclusief antennes)?", unit: "meter", solution: { value: 330, tolerance: 0 } as any }),
  ];
  return [r1, r2, r3];
}

export async function createDemoQuiz(hostId: string) {
  const id = await createQuiz(hostId, "Voorbeeldquiz", "Een bewerkbare demo met drie rondes en verschillende vraagtypen. Verwijder hem gerust.", { demo: true });
  const quiz = await loadQuiz(id, hostId);
  const settings = QuizSettings.parse({ defaultTime: { mode: "custom", seconds: 20 } });
  await saveQuiz(hostId, { ...quiz!, settings, rounds: demoRounds() });
  return id;
}

export async function ensureDemo(hostId: string) {
  const rows = await q(`SELECT id FROM quizzes WHERE host_id = $1 AND is_demo`, [hostId]);
  if (!rows.length) return createDemoQuiz(hostId);
  return rows[0].id;
}
