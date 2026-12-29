// Belastingstest: N teams tegelijk (standaard 60) die gelijktijdig antwoorden.
// Gebruik: TEAMS=60 node e2e/load.mjs
import assert from "node:assert/strict";
import { ack, connect, hostCmd, hostLogin, http, joinPlayer, sleep, track } from "./lib.mjs";

const N = Number(process.env.TEAMS ?? 60);
const cookie = await hostLogin();
for (const z of (await http("/api/quizzes", { cookie })).data.quizzes ?? []) if (z.title === "Belastingstest") await http(`/api/quizzes/${z.id}`, { method: "DELETE", cookie });

const quizId = (await http("/api/quizzes", { method: "POST", cookie, json: { title: "Belastingstest" } })).data.id;
const quiz = (await http(`/api/quizzes/${quizId}`, { cookie })).data.quiz;
quiz.settings.defaultTime = { mode: "custom", seconds: 10 };
quiz.settings.maxTeams = 200;
quiz.settings.closeWhenAllAnswered = true;
quiz.rounds = [
  {
    id: "rload" + Date.now(),
    title: "Belasting",
    questions: [1, 2, 3].map((n) => ({
      id: `ql${n}${Date.now()}`,
      type: n === 2 ? "open" : "mc",
      text: `Vraag ${n}`,
      options: n === 2 ? [] : ["A", "B", "C", "D"].map((t) => ({ id: "o" + t, text: t })),
      solution: n === 2 ? { accepted: ["Amsterdam"] } : { correct: ["oB"] },
    })),
  },
];
await http(`/api/quizzes/${quizId}`, { method: "PUT", cookie, json: quiz });
const session = (await http("/api/sessions", { method: "POST", cookie, json: { quizId } })).data;
const host = await connect(cookie);
const hbox = track(host);
hbox.state = (await ack(host, "host:hello", { sessionId: session.id })).state;
const display = await connect();
const dbox = track(display);
dbox.state = (await ack(display, "display:hello", { code: session.code, key: session.displayKey })).state;

console.log(`Belastingstest met ${N} teams`);
let t0 = Date.now();
const players = await Promise.all(Array.from({ length: N }, (_, i) => joinPlayer(session.code, `Team ${String(i + 1).padStart(2, "0")}`, ["rocket", "lichttoren", "star", "fatbike"][i % 4])));
console.log(`  ✓ ${N} teams aangemeld in ${Date.now() - t0} ms`);
await dbox.until((s) => s.teams.length === N, 10000);
console.log(`  ✓ presentatiescherm ziet ${N} teams`);

await hostCmd(host, { type: "next" });
await hostCmd(host, { type: "next" });
await hostCmd(host, { type: "next" });
const latencies = [];
const qids = quiz.rounds[0].questions.map((q) => q.id);
for (const [qi, qid] of qids.entries()) {
  await hostCmd(host, { type: "next" });
  await dbox.until((s) => s.question?.id === qid && s.phase === "QUESTION_PREVIEW");
  await hostCmd(host, { type: "startTimer" });
  await Promise.all(players.map((p) => p.box.until((s) => s.phase === "QUESTION_ACTIVE" && s.question?.id === qid, 8000)));
  t0 = Date.now();
  const res = await Promise.all(
    players.map(async (p, i) => {
      const a = Date.now();
      const payload = qi === 1 ? { text: i % 3 === 0 ? "amsterdam" : "Rotterdam" } : { choice: [i % 2 ? "oB" : "oA"] };
      const r = await ack(p.s, "player:answer", { questionId: qid, attempt: 1, payload });
      latencies.push(Date.now() - a);
      return r;
    }),
  );
  const failed = res.filter((r) => !r.ok);
  assert.equal(failed.length, 0, "mislukte antwoorden: " + JSON.stringify(failed.slice(0, 3)));
  // sluiten zodra iedereen antwoordde
  const closed = await dbox.until((s) => s.phase === "QUESTION_CLOSED", 5000);
  assert.equal(closed.answeredCount, N);
  console.log(`  ✓ vraag ${qi + 1}: ${N} antwoorden in ${Date.now() - t0} ms, automatisch gesloten`);
  await hostCmd(host, { type: "reveal" });
  const rev = await dbox.until((s) => s.phase === "ANSWER_REVEAL");
  const expected = qi === 1 ? players.filter((_, i) => i % 3 === 0).length : Math.floor(N / 2);
  assert.equal(rev.reveal.correctCount, expected);
  await Promise.all(players.map((p) => p.box.until((s) => s.myResult?.questionId === qid, 8000)));
  console.log(`  ✓ vraag ${qi + 1}: ${rev.reveal.correctCount} goed, alle ${N} telefoons kregen hun uitslag`);
}

latencies.sort((a, b) => a - b);
const pct = (p) => latencies[Math.min(latencies.length - 1, Math.floor((p / 100) * latencies.length))];
console.log(`  Antwoordbevestiging: mediaan ${pct(50)} ms, p95 ${pct(95)} ms, max ${latencies.at(-1)} ms`);
const mem = await http("/healthz");
assert.equal(mem.status, 200);

// totaalscore controleren
const h = await hbox.until((s) => s.phase === "ANSWER_REVEAL");
const sum = h.host.teams.reduce((n, t) => n + t.total, 0);
const expectedSum = Math.floor(N / 2) * 2 + players.filter((_, i) => i % 3 === 0).length;
assert.equal(sum, expectedSum);
console.log(`  ✓ totaal aantal punten klopt (${sum})`);

for (const p of players) p.s.close();
host.close();
display.close();
await http(`/api/sessions/${session.id}`, { method: "DELETE", cookie });
await http(`/api/quizzes/${quizId}`, { method: "DELETE", cookie });
console.log("Belastingstest geslaagd");
process.exit(0);
