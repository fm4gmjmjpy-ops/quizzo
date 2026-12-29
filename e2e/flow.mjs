// Volledige quizflow via de echte server: quizmaster + presentatiescherm + spelers.
// Gebruik: node e2e/flow.mjs   (server moet draaien op E2E_BASE, standaard http://localhost:3100)
import assert from "node:assert/strict";
import { ack, connect, hostCmd, hostLogin, http, joinPlayer, sleep, track } from "./lib.mjs";

const results = [];
async function step(name, fn) {
  const t0 = Date.now();
  try {
    await fn();
    results.push({ name, ok: true, ms: Date.now() - t0 });
    console.log(`  ✓ ${name}`);
  } catch (e) {
    results.push({ name, ok: false, error: e.message });
    console.log(`  ✗ ${name}\n    ${e.stack?.split("\n").slice(0, 3).join("\n    ")}`);
    throw e;
  }
}

/** Zoekt in een object naar verboden tekst (lekken van antwoorden) */
function assertNoLeak(obj, needles, where) {
  const json = JSON.stringify(obj).toLowerCase();
  for (const n of needles) if (n && json.includes(String(n).toLowerCase())) throw new Error(`Lek: “${n}” zichtbaar in ${where}`);
}

const cookie = await hostLogin();
// restanten van een eerdere, afgebroken testrun opruimen
for (const z of (await http("/api/quizzes", { cookie })).data.quizzes ?? []) if (z.title === "E2E-testquiz") await http(`/api/quizzes/${z.id}`, { method: "DELETE", cookie });
let quizId, session, host, hbox, display, dbox;
const players = [];

console.log("QUIZZO end-to-end: volledige quizflow");

await step("Quiz aanmaken, ronde en vragen toevoegen, opslaan", async () => {
  const r = await http("/api/quizzes", { method: "POST", cookie, json: { title: "E2E-testquiz" } });
  assert.equal(r.status, 200);
  quizId = r.data.id;
  const g = await http(`/api/quizzes/${quizId}`, { cookie });
  const quiz = g.data.quiz;
  const mk = (id, extra) => ({ id, type: "mc", text: "", ...extra });
  quiz.settings.defaultTime = { mode: "custom", seconds: 8 };
  quiz.rounds = [
    {
      id: "r1e2e",
      title: "Testronde",
      color: "#7847FF",
      questions: [
        mk("q1e2e", {
          text: "Wat is de hoofdstad van Australië?",
          options: [
            { id: "oa", text: "Sydney", image: null },
            { id: "ob", text: "Canberra", image: null },
            { id: "oc", text: "Melbourne", image: null },
            { id: "od", text: "Perth", image: null },
          ],
          solution: { correct: ["ob"] },
          notes: "GEHEIME-NOTITIE",
          explanation: "GEHEIME-UITLEG",
        }),
        { id: "q2e2e", type: "open", text: "Wie was de eerste president van de VS?", solution: { accepted: ["George Washington", "Washington"] } },
        { id: "q3e2e", type: "number", text: "Hoeveel provincies heeft Nederland?", solution: { value: 12, tolerance: 0 } },
        { id: "q4e2e", type: "estimate", text: "Hoe hoog is de Eiffeltoren in meters?", solution: { value: 330 } },
      ],
    },
    { id: "r2e2e", title: "Tweede ronde", color: "#20DBFF", questions: [{ id: "q5e2e", type: "truefalse", text: "Een octopus heeft drie harten.", options: [{ id: "true", text: "Waar" }, { id: "false", text: "Niet waar" }], solution: { correct: ["true"] } }] },
  ];
  const p = await http(`/api/quizzes/${quizId}`, { method: "PUT", cookie, json: quiz });
  assert.equal(p.status, 200, JSON.stringify(p.data));
  const back = await http(`/api/quizzes/${quizId}`, { cookie });
  assert.equal(back.data.quiz.rounds.length, 2);
  assert.equal(back.data.quiz.rounds[0].questions.length, 4);
  assert.equal(back.data.quiz.rounds[0].questions[0].notes, "GEHEIME-NOTITIE");
});

await step("Vraag verplaatsen tussen rondes blijft bewaard", async () => {
  const quiz = (await http(`/api/quizzes/${quizId}`, { cookie })).data.quiz;
  const q4 = quiz.rounds[0].questions.pop();
  quiz.rounds[1].questions.unshift(q4);
  await http(`/api/quizzes/${quizId}`, { method: "PUT", cookie, json: quiz });
  let back = (await http(`/api/quizzes/${quizId}`, { cookie })).data.quiz;
  assert.equal(back.rounds[1].questions[0].id, "q4e2e");
  // terugzetten
  const q = back.rounds[1].questions.shift();
  back.rounds[0].questions.push(q);
  await http(`/api/quizzes/${quizId}`, { method: "PUT", cookie, json: back });
  back = (await http(`/api/quizzes/${quizId}`, { cookie })).data.quiz;
  assert.deepEqual(back.rounds[0].questions.map((x) => x.id), ["q1e2e", "q2e2e", "q3e2e", "q4e2e"]);
});

await step("Spelsessie starten met unieke 6-cijferige code", async () => {
  const r = await http("/api/sessions", { method: "POST", cookie, json: { quizId } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  session = r.data;
  assert.match(session.code, /^\d{6}$/);
  host = await connect(cookie);
  hbox = track(host);
  const h = await ack(host, "host:hello", { sessionId: session.id });
  assert.ok(h.ok, h.error);
  hbox.state = h.state;
  assert.equal(h.state.phase, "LOBBY");
});

await step("Regiepaneel zonder login wordt geweigerd", async () => {
  const s = await connect();
  const r = await ack(s, "host:hello", { sessionId: session.id });
  assert.equal(r.ok, false);
  const c = await ack(s, "host:cmd", { type: "startQuiz" });
  assert.equal(c.ok, false);
  s.close();
});

await step("Presentatiescherm opent (en weigert een verkeerde sleutel)", async () => {
  const bad = await connect();
  const b = await ack(bad, "display:hello", { code: session.code, key: "fout" });
  assert.equal(b.ok, false);
  bad.close();
  display = await connect();
  dbox = track(display);
  const r = await ack(display, "display:hello", { code: session.code, key: session.displayKey });
  assert.ok(r.ok, r.error);
  dbox.state = r.state;
  await hbox.until((s) => s.host.displays.count === 1);
});

await step("Spelers doen mee; dubbele teamnaam wordt geweigerd", async () => {
  for (const name of ["De Slimmeriken", "Quizkoningen", "Team Laat"]) players.push(await joinPlayer(session.code, name));
  const dup = await connect();
  const r = await ack(dup, "player:join", { code: session.code, name: "de slimmeriken ", avatar: "fatbike" });
  assert.equal(r.ok, false);
  assert.match(r.error, /naam/i);
  dup.close();
  await hbox.until((s) => s.teams.length === 3);
  await dbox.until((s) => s.teams.length === 3);
});

const [A, B, C] = [0, 1, 2];
const P = (i) => players[i];

await step("Quiz starten → ronde-intro → vraag 1 (meerkeuze) zonder timer", async () => {
  await hostCmd(host, { type: "next" }); // start
  await hostCmd(host, { type: "next" }); // teams
  await hostCmd(host, { type: "next" }); // ronde 1
  await hbox.until((s) => s.phase === "ROUND_INTRO");
  await hostCmd(host, { type: "next" }); // vraag 1
  const s = await dbox.until((x) => x.phase === "QUESTION_PREVIEW");
  assert.equal(s.question.options.length, 4);
  assert.equal(s.timer.running, false);
});

await step("Correcte antwoord is niet zichtbaar voor scherm en spelers vóór onthulling", async () => {
  const needles = ["GEHEIME-NOTITIE", "GEHEIME-UITLEG", '"correct":["ob"]', "correctOptionIds", "solution"];
  assertNoLeak(dbox.state, needles, "presentatiescherm");
  for (const p of players) assertNoLeak(p.box.state, needles, "speler " + p.box.state.me.name);
  assert.equal(dbox.state.reveal, null);
});

await step("Antwoorden vóór de start van de timer worden geweigerd", async () => {
  const r = await ack(P(A).s, "player:answer", { questionId: "q1e2e", attempt: 1, payload: { choice: ["ob"] } });
  assert.equal(r.ok, false);
});

let endsAt;
await step("Timer start (server bepaalt de eindtijd) en loopt synchroon", async () => {
  await hostCmd(host, { type: "startTimer" });
  const s = await dbox.until((x) => x.phase === "QUESTION_ACTIVE", 6000);
  endsAt = s.timer.endsAt;
  assert.ok(endsAt > Date.now());
  for (const p of players) {
    const ps = await p.box.until((x) => x.phase === "QUESTION_ACTIVE");
    assert.equal(ps.timer.endsAt, endsAt, "zelfde eindtijd voor iedereen");
  }
});

await step("Antwoorden worden opgeslagen; wijzigen binnen de tijd mag", async () => {
  let r = await ack(P(A).s, "player:answer", { questionId: "q1e2e", attempt: 1, payload: { choice: ["oa"] } });
  assert.ok(r.ok, r.error);
  r = await ack(P(A).s, "player:answer", { questionId: "q1e2e", attempt: 1, payload: { choice: ["ob"] } });
  assert.ok(r.ok, r.error);
  r = await ack(P(B).s, "player:answer", { questionId: "q1e2e", attempt: 1, payload: { choice: ["oc"] } });
  assert.ok(r.ok, r.error);
  const ps = await P(A).box.until((x) => x.myAnswer?.questionId === "q1e2e");
  assert.ok(ps.myAnswer);
  await dbox.until((x) => x.answeredCount === 2);
  // speler kan geen antwoord van een ander team zien
  const pb = await P(B).box.until((x) => x.myAnswer?.questionId === "q1e2e");
  assert.deepEqual(pb.myAnswer.payload.choice, ["oc"]);
  assert.equal(pb.host, undefined);
  assert.equal(pb.answers, undefined, "geen antwoorden van andere teams");
  assertNoLeak(dbox.state, ['"choice"'], "presentatiescherm (individuele antwoorden)");
});

await step("Ongeldige invoer wordt geweigerd (niet-bestaande optie)", async () => {
  const r = await ack(P(B).s, "player:answer", { questionId: "q1e2e", attempt: 1, payload: { choice: ["zz"] } });
  assert.equal(r.ok, false);
});

await step("Pauzeren blokkeert antwoorden; hervatten gaat door", async () => {
  await hostCmd(host, { type: "pauseTimer" });
  await dbox.until((x) => x.phase === "QUESTION_PAUSED");
  const r = await ack(P(C).s, "player:answer", { questionId: "q1e2e", attempt: 1, payload: { choice: ["ob"] } });
  assert.equal(r.ok, false, "antwoord tijdens pauze moet geweigerd worden");
  await sleep(500);
  await hostCmd(host, { type: "resumeTimer" });
  const s = await dbox.until((x) => x.phase === "QUESTION_ACTIVE");
  assert.ok(s.timer.endsAt >= endsAt + 400, "eindtijd schuift op met de pauze");
});

await step("+5 seconden verlengt de eindtijd", async () => {
  const before = dbox.state.timer.endsAt;
  await hostCmd(host, { type: "addTime", seconds: 5 });
  const s = await dbox.until((x) => x.timer.endsAt >= before + 4900);
  assert.ok(s.timer.endsAt - before >= 4900);
});

await step("Tijd is om: server sluit automatisch, te late antwoorden worden geweigerd", async () => {
  const s = await dbox.until((x) => x.phase === "QUESTION_CLOSED", 20000);
  assert.equal(s.phase, "QUESTION_CLOSED");
  await sleep(450); // na de korte coulance
  const r = await ack(P(C).s, "player:answer", { questionId: "q1e2e", attempt: 1, payload: { choice: ["ob"] } });
  assert.equal(r.ok, false);
});

await step("Onthullen: juiste antwoord, verdeling en punten kloppen", async () => {
  await hostCmd(host, { type: "reveal" });
  const s = await dbox.until((x) => x.phase === "ANSWER_REVEAL");
  assert.deepEqual(s.reveal.correctOptionIds, ["ob"]);
  assert.equal(s.reveal.correctCount, 1);
  const a = await P(A).box.until((x) => x.myResult?.questionId === "q1e2e");
  assert.equal(a.myResult.status, "correct");
  assert.equal(a.myResult.points, 1);
  const b = await P(B).box.until((x) => x.myResult?.questionId === "q1e2e");
  assert.equal(b.myResult.status, "incorrect");
  assert.equal(b.myResult.points, 0);
  await hostCmd(host, { type: "distribution" });
  const d = await dbox.until((x) => x.phase === "ANSWER_DISTRIBUTION");
  assert.ok(d.reveal.distribution.length >= 2);
});

await step("Open vraag: varianten automatisch goed, typfout ter beoordeling", async () => {
  await hostCmd(host, { type: "next" }); // vraag 2
  await dbox.until((x) => x.phase === "QUESTION_PREVIEW" && x.question.id === "q2e2e");
  await hostCmd(host, { type: "startTimer" });
  await P(A).box.until((x) => x.phase === "QUESTION_ACTIVE", 6000);
  assert.ok((await ack(P(A).s, "player:answer", { questionId: "q2e2e", attempt: 1, payload: { text: "  george WASHINGTON! " } })).ok);
  assert.ok((await ack(P(B).s, "player:answer", { questionId: "q2e2e", attempt: 1, payload: { text: "Washingtn" } })).ok);
  assert.ok((await ack(P(C).s, "player:answer", { questionId: "q2e2e", attempt: 1, payload: { text: "Lincoln" } })).ok);
  await hostCmd(host, { type: "close" });
  const h = await hbox.until((x) => x.phase === "QUESTION_CLOSED" && x.host.answers.length === 3);
  const byTeam = Object.fromEntries(h.host.answers.map((a) => [a.teamName, a.status]));
  assert.equal(byTeam["De Slimmeriken"], "correct");
  assert.equal(byTeam["Quizkoningen"], "review");
  assert.equal(byTeam["Team Laat"], "incorrect");
  const pb = await P(B).box.until((x) => x.phase === "QUESTION_CLOSED");
  assert.equal(pb.myResult?.status ?? "review", "review", "speler ziet nog geen uitslag");
});

await step("Onthullen met onbeoordeelde antwoorden vraagt om bevestiging", async () => {
  const r = await ack(host, "host:cmd", { type: "reveal" });
  assert.equal(r.ok, false);
  assert.ok(r.confirm);
});

await step("Quizmaster keurt typfout goed; score wordt direct herberekend en nooit dubbel", async () => {
  const pending = hbox.state.host.answers.find((a) => a.status === "review");
  await hostCmd(host, { type: "judge", answerIds: [pending.id], result: "correct" });
  await hostCmd(host, { type: "judge", answerIds: [pending.id], result: "correct" }); // twee keer: geen dubbele punten
  const h = await hbox.until((x) => x.host.answers.find((a) => a.id === pending.id)?.status === "correct");
  const team = h.host.teams.find((t) => t.name === "Quizkoningen");
  assert.equal(team.total, 1);
  await hostCmd(host, { type: "reveal" });
  const pb = await P(B).box.until((x) => x.myResult?.questionId === "q2e2e");
  assert.equal(pb.myResult.status, "correct");
});

await step("Speler ververst de pagina (nieuwe verbinding met token) en behoudt alles", async () => {
  const old = P(C);
  old.s.close();
  await hbox.until((x) => x.host.teams.find((t) => t.name === "Team Laat")?.online === false);
  const s = await connect();
  const r = await ack(s, "player:hello", { code: session.code, token: old.token });
  assert.ok(r.ok, r.error);
  assert.equal(r.state.me.name, "Team Laat");
  players[C] = { ...old, s, box: track(s) };
  players[C].box.state = r.state;
  await hbox.until((x) => x.host.teams.find((t) => t.name === "Team Laat")?.online === true);
});

await step("Herstelcode koppelt een nieuw apparaat aan hetzelfde team", async () => {
  const s = await connect();
  const r = await ack(s, "player:recover", { code: session.code, recoveryCode: P(B).recovery });
  assert.ok(r.ok, r.error);
  assert.equal(r.state.me.name, "Quizkoningen");
  s.close();
});

await step("Getalvraag met komma/punt en schattingsvraag (dichtstbij wint)", async () => {
  await hostCmd(host, { type: "next" });
  await dbox.until((x) => x.question?.id === "q3e2e");
  await hostCmd(host, { type: "startTimer" });
  await P(A).box.until((x) => x.phase === "QUESTION_ACTIVE", 6000);
  assert.ok((await ack(P(A).s, "player:answer", { questionId: "q3e2e", attempt: 1, payload: { value: "12" } })).ok);
  assert.ok((await ack(P(B).s, "player:answer", { questionId: "q3e2e", attempt: 1, payload: { value: "12,0" } })).ok);
  assert.ok((await ack(players[C].s, "player:answer", { questionId: "q3e2e", attempt: 1, payload: { value: "11" } })).ok);
  await hostCmd(host, { type: "close" });
  await hostCmd(host, { type: "reveal" });
  const h = await hbox.until((x) => x.phase === "ANSWER_REVEAL" && x.question.id === "q3e2e");
  const st = Object.fromEntries(h.host.answers.map((a) => [a.teamName, a.status]));
  assert.deepEqual(st, { "De Slimmeriken": "correct", Quizkoningen: "correct", "Team Laat": "incorrect" });

  await hostCmd(host, { type: "next" });
  await dbox.until((x) => x.question?.id === "q4e2e");
  await hostCmd(host, { type: "startTimer" });
  await P(A).box.until((x) => x.phase === "QUESTION_ACTIVE", 6000);
  await ack(P(A).s, "player:answer", { questionId: "q4e2e", attempt: 1, payload: { value: "300" } });
  await ack(P(B).s, "player:answer", { questionId: "q4e2e", attempt: 1, payload: { value: "325" } });
  await ack(players[C].s, "player:answer", { questionId: "q4e2e", attempt: 1, payload: { value: "335" } });
  await hostCmd(host, { type: "close" });
  await hostCmd(host, { type: "reveal" });
  const d = await dbox.until((x) => x.phase === "ANSWER_REVEAL" && x.question.id === "q4e2e");
  assert.deepEqual([...d.reveal.closestTeams].sort(), ["Quizkoningen", "Team Laat"], "gelijke afstand → beide winnen");
});

await step("Quizmaster ververst (nieuwe verbinding) en krijgt de volledige status terug", async () => {
  host.close();
  host = await connect(cookie);
  hbox = track(host);
  const h = await ack(host, "host:hello", { sessionId: session.id });
  assert.ok(h.ok);
  hbox.state = h.state;
  assert.equal(h.state.phase, "ANSWER_REVEAL");
  assert.equal(h.state.host.question.id, "q4e2e");
});

await step("Ronde afsluiten → tussenstand met juiste volgorde en gedeelde posities", async () => {
  await hostCmd(host, { type: "next" }); // ronde afsluiten
  await dbox.until((x) => x.phase === "ROUND_END");
  await hostCmd(host, { type: "next" }); // tussenstand
  const s = await dbox.until((x) => x.phase === "LEADERBOARD");
  const rows = s.leaderboard;
  // A: q1 + q2 + q3 = 3, B: q2 + q3 + q4 = 3, C: q4 = 1
  const totals = Object.fromEntries(rows.map((r) => [r.name, [r.rank, r.total]]));
  assert.deepEqual(totals["De Slimmeriken"], [1, 3]);
  assert.deepEqual(totals["Quizkoningen"], [1, 3]);
  assert.deepEqual(totals["Team Laat"], [3, 1]);
});

await step("Scorecorrectie met reden wordt meegeteld en kan worden ingetrokken", async () => {
  const team = hbox.state.host.teams.find((t) => t.name === "Team Laat");
  await hostCmd(host, { type: "adjust", teamId: team.id, points: "2", reason: "Beste teamnaam" });
  let h = await hbox.until((x) => x.host.teams.find((t) => t.id === team.id).total === 3);
  const adj = h.host.adjustments[0];
  assert.equal(adj.reason, "Beste teamnaam");
  await hostCmd(host, { type: "revokeAdjust", id: adj.id });
  h = await hbox.until((x) => x.host.teams.find((t) => t.id === team.id).total === 1);
});

await step("Volgende ronde, laatkomer doet nog mee, waar/niet waar", async () => {
  await hostCmd(host, { type: "next" }); // naar ronde 2 (vanaf tussenstand)
  await dbox.until((x) => x.phase === "ROUND_INTRO" && x.round.number === 2);
  players.push(await joinPlayer(session.code, "Laatkomers"));
  await hostCmd(host, { type: "next" });
  await dbox.until((x) => x.question?.id === "q5e2e");
  await hostCmd(host, { type: "startTimer" });
  await P(3).box.until((x) => x.phase === "QUESTION_ACTIVE", 6000);
  assert.ok((await ack(P(3).s, "player:answer", { questionId: "q5e2e", attempt: 1, payload: { choice: ["true"] } })).ok);
  await hostCmd(host, { type: "close" });
  await hostCmd(host, { type: "reveal" });
  const r = await P(3).box.until((x) => x.myResult?.questionId === "q5e2e");
  assert.equal(r.myResult.status, "correct");
});

await step("Ongedaan maken van de laatste actie", async () => {
  const label = hbox.state.host.undoLabel;
  assert.ok(label);
  await hostCmd(host, { type: "undo" });
  await hbox.until((x) => x.phase !== "ANSWER_REVEAL");
  await hostCmd(host, { type: "reveal" });
  await hbox.until((x) => x.phase === "ANSWER_REVEAL");
});

await step("Finale: podium stap voor stap, winnaar krijgt winnaarsscherm", async () => {
  await hostCmd(host, { type: "next" }); // ronde afsluiten
  await hostCmd(host, { type: "next" }); // naar finale
  await dbox.until((x) => x.phase === "FINAL_INTRO");
  const steps = hbox.state.host.state.podiumSteps;
  for (let i = 0; i < steps; i++) await hostCmd(host, { type: "podiumNext" });
  const s = await dbox.until((x) => x.phase === "FINAL_PODIUM" && x.podiumStep === steps);
  assert.ok(s.leaderboard.length >= 4);
  const winner = s.leaderboard.filter((r) => r.rank === 1).map((r) => r.name);
  for (const p of players) {
    const st = await p.box.until((x) => x.phase === "FINAL_PODIUM");
    assert.equal(st.me.winner, winner.includes(st.me.name), `winnaarsvlag voor ${st.me.name}`);
  }
  await hostCmd(host, { type: "finish" });
  await dbox.until((x) => x.phase === "FINISHED");
});

await step("Quiz Wrapped en uitslag (statistieken + Excel-export)", async () => {
  await hostCmd(host, { type: "wrapped", slide: 0 });
  const s = await dbox.until((x) => x.phase === "WRAPPED" && x.wrapped);
  assert.ok(s.wrapped.stats.length > 3);
  const r = await http(`/api/sessions/${session.id}/results`, { cookie });
  assert.equal(r.status, 200);
  assert.equal(r.data.leaderboard.length, 4);
  const x = await fetch(`${process.env.E2E_BASE ?? "http://localhost:3100"}/api/sessions/${session.id}/export?format=xlsx`, { headers: { cookie } });
  assert.equal(x.status, 200);
  assert.ok((await x.arrayBuffer()).byteLength > 4000);
  // anderen kunnen de uitslag niet ophalen
  const anon = await http(`/api/sessions/${session.id}/results`);
  assert.equal(anon.status, 401);
});

await step("Opnieuw spelen met een nieuwe groep: nieuwe code, schone lei", async () => {
  const r = await http("/api/sessions", { method: "POST", cookie, json: { quizId } });
  assert.equal(r.status, 200);
  assert.notEqual(r.data.code, session.code);
  const h = await connect(cookie);
  const hello = await ack(h, "host:hello", { sessionId: r.data.id });
  assert.equal(hello.state.teams.length, 0);
  assert.equal(hello.state.phase, "LOBBY");
  await http(`/api/sessions/${r.data.id}`, { method: "DELETE", cookie });
  h.close();
});

for (const p of players) p.s.close();
host.close();
display.close();
await http(`/api/sessions/${session.id}`, { method: "DELETE", cookie });
await http(`/api/quizzes/${quizId}`, { method: "DELETE", cookie });
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} stappen geslaagd`);
process.exit(failed.length ? 1 : 0);
