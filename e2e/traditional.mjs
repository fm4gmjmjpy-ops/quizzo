// Traditionele pubquiz (onthullen per ronde) + herstel na een herstart van de server.
// Deze test herstart de server zelf: draai hem tegen een lokale server (npm start op poort 3100).
import assert from "node:assert/strict";
import { spawn, execSync } from "node:child_process";
import { ack, BASE, connect, hostCmd, hostLogin, http, joinPlayer, sleep, track } from "./lib.mjs";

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

async function restartServer() {
  try {
    execSync(`pkill -f "tsx server.ts"`);
  } catch {}
  await sleep(800);
  const port = new URL(BASE).port || "3100";
  const child = spawn("npm", ["start"], { env: { ...process.env, PORT: port }, detached: true, stdio: "ignore", cwd: new URL("..", import.meta.url).pathname });
  child.unref();
  for (let i = 0; i < 60; i++) {
    await sleep(500);
    try {
      if ((await fetch(BASE + "/healthz")).ok) return;
    } catch {}
  }
  throw new Error("Server kwam niet terug");
}

const cookie = await hostLogin();
for (const z of (await http("/api/quizzes", { cookie })).data.quizzes ?? []) if (z.title === "Pubquiz-test") await http(`/api/quizzes/${z.id}`, { method: "DELETE", cookie });
const sfx = Date.now().toString(36);
const id = (s) => s + sfx;
const quizId = (await http("/api/quizzes", { method: "POST", cookie, json: { title: "Pubquiz-test" } })).data.id;
const quiz = (await http(`/api/quizzes/${quizId}`, { cookie })).data.quiz;
quiz.settings = { ...quiz.settings, revealMode: "round", allowChangeUntilRoundClose: true, defaultTime: { mode: "custom", seconds: 30 }, countdownBeforeQuestion: false };
quiz.rounds = [
  {
    id: id("ra"),
    title: "Ronde A",
    questions: [
      { id: id("qa1"), type: "open", text: "Hoofdstad van Frankrijk?", solution: { accepted: ["Parijs", "Paris"] } },
      { id: id("qa2"), type: "mc", text: "2 + 2?", options: [{ id: "x1", text: "3" }, { id: "x2", text: "4" }], solution: { correct: ["x2"] } },
    ],
  },
  { id: id("rb"), title: "Ronde B", questions: [{ id: id("qb1"), type: "number", text: "Hoeveel poten heeft een spin?", solution: { value: 8 } }] },
];
assert.equal((await http(`/api/quizzes/${quizId}`, { method: "PUT", cookie, json: quiz })).status, 200);
const session = (await http("/api/sessions", { method: "POST", cookie, json: { quizId } })).data;

let host = await connect(cookie);
let hbox = track(host);
hbox.state = (await ack(host, "host:hello", { sessionId: session.id })).state;
let display = await connect();
let dbox = track(display);
dbox.state = (await ack(display, "display:hello", { code: session.code, key: session.displayKey })).state;
let players = [await joinPlayer(session.code, "Alfa"), await joinPlayer(session.code, "Bravo")];

console.log("QUIZZO end-to-end: traditionele pubquiz + serverherstart");

await step("Ronde A: antwoorden zonder onthulling na het sluiten", async () => {
  for (let i = 0; i < 3; i++) await hostCmd(host, { type: "next" });
  await hostCmd(host, { type: "next" });
  await hostCmd(host, { type: "startTimer" });
  await players[0].box.until((s) => s.phase === "QUESTION_ACTIVE");
  assert.ok((await ack(players[0].s, "player:answer", { questionId: id("qa1"), attempt: 1, payload: { text: "Lyon" } })).ok);
  assert.ok((await ack(players[1].s, "player:answer", { questionId: id("qa1"), attempt: 1, payload: { text: "parijs" } })).ok);
  await hostCmd(host, { type: "close" });
  const s = await dbox.until((x) => x.phase === "QUESTION_CLOSED");
  assert.equal(s.reveal, null, "geen onthulling in rondemodus");
  const next = (await hbox.until((x) => x.phase === "QUESTION_CLOSED")).host.next.label;
  assert.match(next, /Vraag 2/);
  const p = await players[1].box.until((x) => x.phase === "QUESTION_CLOSED");
  assert.equal(p.myResult, null, "speler ziet nog geen uitslag");
});

await step("Antwoordkaart: eerder antwoord aanpassen tijdens de volgende vraag", async () => {
  await hostCmd(host, { type: "next" });
  await hostCmd(host, { type: "startTimer" });
  await players[0].box.until((s) => s.phase === "QUESTION_ACTIVE" && s.question.id === id("qa2"));
  const card = players[0].box.state.answerCard;
  assert.ok(card.length >= 1);
  const item = card[0].items.find((x) => x.questionId === id("qa1"));
  assert.ok(item?.canEdit, "vraag 1 moet nog aanpasbaar zijn");
  const r = await ack(players[0].s, "player:answer", { questionId: id("qa1"), attempt: 1, payload: { text: "Parijs" } });
  assert.ok(r.ok, r.error);
  assert.ok((await ack(players[0].s, "player:answer", { questionId: id("qa2"), attempt: 1, payload: { choice: ["x2"] } })).ok);
});

await step("Quizmaster beoordeelt tijdens de ronde zonder iets te onthullen", async () => {
  const h = await hbox.until((x) => x.host.teams.find((t) => t.name === "Alfa").total >= 1);
  // in deze vraag is niets te beoordelen; controleer de publieke stand
  const pubTotals = h.host.teams.map((t) => t.publicTotal);
  assert.deepEqual(pubTotals, [0, 0], "publieke stand blijft 0 tot onthulling");
  assert.ok(h.host.teams.find((t) => t.name === "Alfa").total >= 1, "quizmaster ziet de echte stand");
});

await step("Server herstart midden in een vraag: status, timer en antwoorden blijven", async () => {
  const before = hbox.state;
  const endsAt = before.timer.endsAt;
  for (const p of players) p.s.close();
  host.close();
  display.close();
  await restartServer();
  host = await connect(cookie);
  hbox = track(host);
  const h = await ack(host, "host:hello", { sessionId: session.id });
  assert.ok(h.ok, h.error);
  hbox.state = h.state;
  assert.equal(h.state.phase, "QUESTION_ACTIVE");
  assert.equal(h.state.timer.endsAt, endsAt, "zelfde eindtijd na herstart");
  assert.equal(h.state.host.answers.length, 1);
  display = await connect();
  dbox = track(display);
  dbox.state = (await ack(display, "display:hello", { code: session.code, key: session.displayKey })).state;
  const re = [];
  for (const p of players) {
    const s = await connect();
    const r = await ack(s, "player:hello", { code: session.code, token: p.token });
    assert.ok(r.ok, r.error);
    const box = track(s);
    box.state = r.state;
    re.push({ ...p, s, box });
  }
  players = re;
  assert.ok((await ack(players[1].s, "player:answer", { questionId: id("qa2"), attempt: 1, payload: { choice: ["x1"] } })).ok);
});

await step("Ronde afsluiten → antwoorden per vraag onthullen", async () => {
  await hostCmd(host, { type: "close" });
  await hostCmd(host, { type: "next" }); // ronde afsluiten
  await dbox.until((x) => x.phase === "ROUND_END");
  assert.match((await hbox.until((x) => x.phase === "ROUND_END")).host.next.label, /onthul/i);
  await hostCmd(host, { type: "next" }); // eerste onthulling
  const a = await dbox.until((x) => x.phase === "ANSWER_REVEAL" && x.question.id === id("qa1"));
  assert.equal(a.reveal.correctCount, 2);
  const card = await players[0].box.until((x) => x.answerCard?.[0]?.items.find((i) => i.questionId === id("qa1"))?.result);
  assert.equal(card.answerCard[0].items.find((i) => i.questionId === id("qa1")).canEdit, false, "na sluiten niet meer aanpasbaar");
  await hostCmd(host, { type: "next" });
  const b = await dbox.until((x) => x.phase === "ANSWER_REVEAL" && x.question.id === id("qa2"));
  assert.equal(b.reveal.correctCount, 1);
  await hostCmd(host, { type: "next" }); // afronden
  await dbox.until((x) => x.phase === "ROUND_END" && !x.reviewing);
  const h = await hbox.until((x) => x.phase === "ROUND_END" && !x.reviewing);
  assert.deepEqual(Object.fromEntries(h.host.teams.map((t) => [t.name, t.publicTotal])), { Alfa: 2, Bravo: 1 });
});

await step("Na de afsluiting kan een oud antwoord niet meer veranderd worden", async () => {
  const r = await ack(players[1].s, "player:answer", { questionId: id("qa2"), attempt: 1, payload: { choice: ["x2"] } });
  assert.equal(r.ok, false);
});

for (const p of players) p.s.close();
host.close();
display.close();
await http(`/api/sessions/${session.id}`, { method: "DELETE", cookie });
await http(`/api/quizzes/${quizId}`, { method: "DELETE", cookie });
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} stappen geslaagd`);
process.exit(0);
