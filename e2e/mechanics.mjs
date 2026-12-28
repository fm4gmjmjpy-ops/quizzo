// Extra vraagtypen en spelmechanieken via de echte server.
// Volgorde, lijst, koppelen, kaart, buzzer, joker, 50/50, inzetvraag, bomvraag, rad, beslissingsvraag.
import assert from "node:assert/strict";
import { ack, connect, hostCmd, hostLogin, http, joinPlayer, sleep, track } from "./lib.mjs";

const results = [];
async function step(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`  ✓ ${name}`);
  } catch (e) {
    results.push({ name, ok: false });
    console.log(`  ✗ ${name}\n    ${e.stack?.split("\n").slice(0, 3).join("\n    ")}`);
    throw e;
  }
}

const TITLE = "E2E-mechanieken";
const cookie = await hostLogin();
for (const z of (await http("/api/quizzes", { cookie })).data.quizzes ?? []) if (z.title === TITLE) await http(`/api/quizzes/${z.id}`, { method: "DELETE", cookie });

const mcq = (id, text, special = "none", extra = {}) => ({
  id,
  type: "mc",
  text,
  special,
  options: [
    { id: `${id}a`, text: "Fout 1" },
    { id: `${id}b`, text: "Goed" },
    { id: `${id}c`, text: "Fout 2" },
    { id: `${id}d`, text: "Fout 3" },
  ],
  solution: { correct: [`${id}b`] },
  ...extra,
});

console.log("QUIZZO end-to-end: vraagtypen en spelmechanieken");
let quizId, session, host, hbox;
const P = {};

await step("Quiz met alle extra vraagtypen en mechanieken opslaan", async () => {
  quizId = (await http("/api/quizzes", { method: "POST", cookie, json: { title: TITLE } })).data.id;
  const quiz = (await http(`/api/quizzes/${quizId}`, { cookie })).data.quiz;
  Object.assign(quiz.settings, { defaultTime: { mode: "custom", seconds: 30 }, countdownBeforeQuestion: false });
  Object.assign(quiz.settings.mechanics, { joker: true, fiftyFifty: 1, wheel: true, wheelItems: ["Extra punt", "Liedje zingen", "Niets"] });
  quiz.rounds = [
    {
      id: "mr1",
      title: "Speciale vragen",
      questions: [
        { id: "mord", type: "order", text: "Zet op volgorde van oud naar nieuw", items: [{ id: "i1", text: "Romeinen" }, { id: "i2", text: "Middeleeuwen" }, { id: "i3", text: "Gouden Eeuw" }, { id: "i4", text: "Nu" }], solution: { order: ["i1", "i2", "i3", "i4"] } },
        { id: "mlist", type: "list", text: "Noem de kleuren van de vlag", listCount: 3, partial: true, solution: { accepted: ["rood", "wit", "blauw"] } },
        { id: "mmatch", type: "match", text: "Koppel land aan hoofdstad", items: [{ id: "l1", text: "Frankrijk" }, { id: "l2", text: "Duitsland" }, { id: "l3", text: "Spanje" }], rightItems: [{ id: "r1", text: "Parijs" }, { id: "r2", text: "Berlijn" }, { id: "r3", text: "Madrid" }], solution: { pairs: { l1: "r1", l2: "r2", l3: "r3" } } },
        { id: "mmap", type: "map", text: "Waar ligt Amsterdam?", solution: { point: { x: 40, y: 30, radius: 6 } } },
        mcq("mfifty", "50/50-vraag"),
        mcq("mbomb", "Bomvraag", "bomb"),
        mcq("mwager", "Inzetvraag", "wager"),
      ],
    },
    { id: "mr2", title: "Buzzerronde", questions: [{ id: "mbuzz", type: "buzzer", text: "Wie zong ‘Zij gelooft in mij’?", solution: { accepted: ["André Hazes"] } }] },
  ];
  const r = await http(`/api/quizzes/${quizId}`, { method: "PUT", cookie, json: quiz });
  assert.equal(r.status, 200, JSON.stringify(r.data));
});

await step("Sessie, drie teams; joker kiezen vóór de ronde en maar één keer", async () => {
  session = (await http("/api/sessions", { method: "POST", cookie, json: { quizId } })).data;
  host = await connect(cookie);
  hbox = track(host);
  hbox.state = (await ack(host, "host:hello", { sessionId: session.id })).state;
  for (const n of ["Alfa", "Bravo", "Charlie"]) P[n] = await joinPlayer(session.code, n);
  assert.equal((await ack(P.Alfa.s, "player:joker", { roundId: "mr1" })).ok, true);
  const again = await ack(P.Alfa.s, "player:joker", { roundId: "mr2" });
  assert.equal(again.ok, false);
  assert.match(again.error, /al ingezet/);
  await P.Alfa.box.until((s) => s.me.jokerRoundId === "mr1");
});

/** Ga met 'volgende' naar het voorbeeld van een vraag, start de timer en wacht tot de spelers hem zien */
async function open(qid) {
  for (let i = 0; i < 8 && !(hbox.state.phase === "QUESTION_PREVIEW" && hbox.state.question?.id === qid); i++) {
    const r = await hostCmd(host, { type: "next" });
    assert.equal(r.ok, true, r.error);
    await sleep(60);
  }
  assert.equal(hbox.state.question?.id, qid, `vraag ${qid} niet bereikt (fase ${hbox.state.phase})`);
}
async function start(qid) {
  assert.equal((await hostCmd(host, { type: "startTimer" })).ok, true);
  for (const p of Object.values(P)) await p.box.until((s) => s.phase === "QUESTION_ACTIVE" && s.question?.id === qid);
}
async function answer(name, qid, payload) {
  const r = await ack(P[name].s, "player:answer", { questionId: qid, attempt: 1, payload });
  assert.equal(r.ok, true, `${name}: ${r.error}`);
}
async function closeReveal() {
  assert.equal((await hostCmd(host, { type: "close" })).ok, true);
  const r = await hostCmd(host, { type: "reveal" });
  assert.equal(r.ok, true, r.error);
}
const total = async (name, value) => {
  await P[name].box.until((s) => s.me.total === value, 4000).catch(() => {
    throw new Error(`${name} heeft ${P[name].box.state.me.total} punten, verwacht ${value}`);
  });
};
function noSolution(st, where) {
  const j = JSON.stringify(st.question ?? {});
  assert.ok(!j.includes('"solution"') && !j.includes('"pairs"') && !j.includes('"point"'), `oplossing zichtbaar in ${where}`);
}

await step("Volgordevraag: items geschud, alleen exact goed telt; joker verdubbelt", async () => {
  await open("mord");
  await start("mord");
  const st = P.Bravo.box.state;
  noSolution(st, "spelersweergave (volgorde)");
  assert.equal(st.question.items.length, 4);
  await answer("Alfa", "mord", { order: ["i1", "i2", "i3", "i4"] });
  await answer("Bravo", "mord", { order: ["i2", "i1", "i3", "i4"] });
  await closeReveal();
  await total("Alfa", 2); // joker ×2
  await total("Bravo", 0);
});

await step("Lijstvraag: deelpunten, dubbele antwoorden tellen niet", async () => {
  await open("mlist");
  await start("mlist");
  await answer("Alfa", "mlist", { items: ["Blauw", "rood", "WIT"] });
  await answer("Bravo", "mlist", { items: ["rood", "wit", "groen"] });
  await answer("Charlie", "mlist", { items: ["rood", "Rood", "rood"] });
  await closeReveal();
  await total("Alfa", 4);
  await total("Bravo", 0.67);
  await total("Charlie", 0.33);
});

await step("Koppelvraag en kaartvraag", async () => {
  await open("mmatch");
  await start("mmatch");
  noSolution(P.Charlie.box.state, "spelersweergave (koppelen)");
  await answer("Alfa", "mmatch", { pairs: { l1: "r1", l2: "r2", l3: "r3" } });
  await answer("Bravo", "mmatch", { pairs: { l1: "r2", l2: "r1", l3: "r3" } });
  await closeReveal();
  await total("Alfa", 6);
  await open("mmap");
  await start("mmap");
  noSolution(P.Charlie.box.state, "spelersweergave (kaart)");
  await answer("Alfa", "mmap", { x: 42, y: 31 });
  await answer("Charlie", "mmap", { x: 80, y: 80 });
  await closeReveal();
  await total("Alfa", 8);
  await total("Charlie", 0.33);
});

await step("50/50 verbergt twee foute opties, maximaal één keer", async () => {
  await open("mfifty");
  await start("mfifty");
  const r = await ack(P.Bravo.s, "player:fifty", { questionId: "mfifty" });
  assert.equal(r.ok, true, r.error);
  const st = await P.Bravo.box.until((s) => s.me.fiftyHidden.length === 2);
  assert.ok(!st.me.fiftyHidden.includes("mfiftyb"), "het goede antwoord mag niet verborgen worden");
  assert.equal(st.me.fiftyLeft, 0);
  const again = await ack(P.Bravo.s, "player:fifty", { questionId: "mfifty" });
  assert.equal(again.ok, false);
  assert.equal(P.Alfa.box.state.me.fiftyHidden.length, 0, "andere teams zien de 50/50 van Bravo niet");
  await answer("Bravo", "mfifty", { choice: ["mfiftyb"] });
  await closeReveal();
  await total("Bravo", 1.67);
});

await step("Bomvraag ×2 stapelt niet met de joker", async () => {
  await open("mbomb");
  await start("mbomb");
  await answer("Alfa", "mbomb", { choice: ["mbombb"] });
  await answer("Charlie", "mbomb", { choice: ["mbombb"] });
  await closeReveal();
  await total("Alfa", 10); // 8 + 2 (niet 4)
  await total("Charlie", 2.33);
});

await step("Inzetvraag: vraag pas zichtbaar na de start, inzet begrensd door eigen score", async () => {
  await open("mwager");
  const prev = await P.Bravo.box.until((s) => s.question?.id === "mwager");
  assert.equal(prev.question.text, "", "de vraag is nog verborgen tijdens het inzetten");
  assert.equal(prev.question.options.length, 0);
  assert.equal((await ack(P.Alfa.s, "player:wager", { questionId: "mwager", amount: 5 })).wager, 5);
  assert.equal((await ack(P.Bravo.s, "player:wager", { questionId: "mwager", amount: 50 })).wager, 1, "inzet hoger dan de eigen score wordt begrensd");
  await start("mwager");
  await answer("Alfa", "mwager", { choice: ["mwagerb"] });
  await answer("Bravo", "mwager", { choice: ["mwagera"] });
  await closeReveal();
  await total("Alfa", 15);
  await total("Bravo", 0.67);
});

await step("Rad van fortuin draait alleen buiten een actieve vraag", async () => {
  const r = await hostCmd(host, { type: "wheel" });
  assert.equal(r.ok, true, r.error);
  const st = await hbox.until((s) => s.phase === "WHEEL");
  assert.ok(["Extra punt", "Liedje zingen", "Niets"].includes(st.wheel.items[st.wheel.resultIndex]));
  assert.equal((await hostCmd(host, { type: "back" })).ok, true);
});

await step("Buzzer: volgorde vastgelegd, quizmaster keurt; maar één team scoort", async () => {
  await open("mbuzz");
  await start("mbuzz");
  assert.equal((await ack(P.Charlie.s, "player:buzz", {})).position, 1);
  assert.equal((await ack(P.Bravo.s, "player:buzz", {})).position, 2);
  assert.equal((await ack(P.Charlie.s, "player:buzz", {})).position, 1, "nogmaals buzzen verandert niets");
  let h = await hbox.until((s) => s.buzzer?.order?.length === 2);
  assert.deepEqual(h.buzzer.order.map((b) => b.name), ["Charlie", "Bravo"]);
  assert.equal((await hostCmd(host, { type: "buzzerJudge", teamId: P.Charlie.teamId, correct: false })).ok, true);
  assert.equal((await hostCmd(host, { type: "buzzerJudge", teamId: P.Bravo.teamId, correct: true })).ok, true);
  await hbox.until((s) => s.phase === "QUESTION_CLOSED");
  const r = await hostCmd(host, { type: "reveal" });
  assert.equal(r.ok, true, r.error);
  await total("Bravo", 1.67);
  await total("Charlie", 2.33);
});

await step("Beslissingsvraag alleen voor gelijk staande teams scheidt hen", async () => {
  // maak Bravo en Charlie gelijk met een correctie, met reden
  assert.equal((await hostCmd(host, { type: "adjust", teamId: P.Bravo.teamId, points: 0.66, reason: "Test: gelijk zetten" })).ok, true);
  await total("Bravo", 2.33);
  const r = await hostCmd(host, { type: "tiebreak", text: "Hoeveel treden heeft de Domtoren?", value: 465, unit: "treden", teamIds: [P.Bravo.teamId, P.Charlie.teamId] });
  assert.equal(r.ok, true, r.error);
  await hbox.until((s) => s.phase === "ROUND_INTRO" || s.phase === "QUESTION_PREVIEW");
  if (hbox.state.phase === "ROUND_INTRO") assert.equal((await hostCmd(host, { type: "next" })).ok, true);
  await hbox.until((s) => s.phase === "QUESTION_PREVIEW" && s.question?.id?.startsWith("tb"));
  const qid = hbox.state.question.id;
  assert.equal((await hostCmd(host, { type: "startTimer" })).ok, true);
  await P.Bravo.box.until((s) => s.phase === "QUESTION_ACTIVE");
  const alfaTry = await ack(P.Alfa.s, "player:answer", { questionId: qid, attempt: 1, payload: { value: "465" } });
  assert.equal(alfaTry.ok, false, "Alfa staat niet gelijk en mag niet meedoen");
  await answer("Bravo", qid, { value: "400" });
  await answer("Charlie", qid, { value: "470" });
  await closeReveal();
  await hbox.until((s) => s.phase === "ANSWER_REVEAL");
  const lb = await hostCmd(host, { type: "leaderboard", mode: "all" });
  assert.equal(lb.ok, true, lb.error);
  const st = await P.Charlie.box.until((s) => s.me.rank === 2);
  assert.equal(st.me.total, 2.33, "een beslissingsvraag geeft geen punten");
  await P.Bravo.box.until((s) => s.me.rank === 3);
  await P.Alfa.box.until((s) => s.me.rank === 1);
});

await step("Eindstand in de uitslag klopt met de puntentelling", async () => {
  await hostCmd(host, { type: "endQuiz" });
  const res = await http(`/api/sessions/${session.id}/results`, { cookie });
  assert.equal(res.status, 200);
  const rows = res.data.ranking ?? res.data.teams;
  const byName = Object.fromEntries(res.data.leaderboard.map((t) => [t.team, t]));
  assert.equal(byName.Alfa.total, 15);
  assert.equal(byName.Charlie.rank, 2);
});

for (const p of Object.values(P)) p.s.close();
host.close();
await http(`/api/quizzes/${quizId}`, { method: "DELETE", cookie });
const ok = results.filter((r) => r.ok).length;
console.log(`\n${ok}/${results.length} stappen geslaagd`);
process.exit(ok === results.length ? 0 : 1);
