// Twee quizzen tegelijk: Huize PSMR (NL) en La Grande Notte (Bologna, EN).
// Speelt het scenario uit de opdracht na en controleert dat de sessies elkaar niet beïnvloeden:
//   Quizmaster 1 draait de Nederlandse quiz, quizmaster 2 de Engelse; spelers doen mee aan beide;
//   QM1 start een vraag terwijl QM2 in de lobby blijft; QM2 start daarna een andere vraag;
//   spelers antwoorden los van elkaar; QM1 gaat een ronde verder; QM2 reset; middernacht alleen in Bologna.
// Daarna browsercontrole: scherm en telefoon van Bologna zijn Engels en in Bologna-stijl, PSMR blijft Nederlands.
// Gebruik: node e2e/dual.mjs   (server moet draaien op E2E_BASE, standaard http://localhost:3100)
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium, devices } from "playwright";
import { BASE, ack, connect, hostCmd, hostLogin, http, joinPlayer, sleep, track } from "./lib.mjs";

const OUT = new URL("./screenshots/dual/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
let passed = 0;
const results = [];
async function step(name, fn) {
  try {
    await fn();
    passed++;
    results.push(["✓", name]);
    console.log(`  ✓ ${name}`);
  } catch (e) {
    results.push(["✗", name]);
    console.log(`  ✗ ${name}\n    ${e.message.split("\n").slice(0, 6).join("\n    ")}`);
    process.exitCode = 1;
    throw e;
  }
}

console.log("Twee quizzen tegelijk (PSMR + Bologna)");
const cookie = await hostLogin();
const S = { nl: {}, bo: {} };

await step("Beide quizzen laden (PSMR 62 onderdelen, Bologna 64) met eigen editie en taal", async () => {
  const a = await http("/api/quizzes/psmr", { method: "POST", cookie });
  const b = await http("/api/quizzes/bologna", { method: "POST", cookie });
  assert.equal(a.status, 200, JSON.stringify(a.data));
  assert.equal(b.status, 200, JSON.stringify(b.data));
  S.nl.quizId = a.data.id;
  S.bo.quizId = b.data.id;
  const qa = (await http(`/api/quizzes/${S.nl.quizId}`, { cookie })).data.quiz;
  const qb = (await http(`/api/quizzes/${S.bo.quizId}`, { cookie })).data.quiz;
  assert.equal(qa.settings.edition, "psmr");
  assert.equal(qa.settings.language, "nl");
  assert.equal(qb.settings.edition, "bologna");
  assert.equal(qb.settings.language, "en");
  assert.equal(qa.rounds.flatMap((r) => r.questions).length, 62);
  assert.equal(qb.rounds.flatMap((r) => r.questions).length, 64);
  assert.equal(qb.rounds[1].title, "When in Bologna");
  const r2 = qb.rounds[1].questions;
  assert.equal(r2.length, 10);
  assert.ok(r2.every((q) => q.image), "alle 10 vragen van When in Bologna hebben een illustratie");
  S.nl.quiz = qa;
  S.bo.quiz = qb;
});

await step("Twee live sessies met elk een eigen code, QR-link en presentatiesleutel", async () => {
  for (const k of ["nl", "bo"]) {
    const r = await http("/api/sessions", { method: "POST", cookie, json: { quizId: S[k].quizId } });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    Object.assign(S[k], { session: r.data });
  }
  assert.notEqual(S.nl.session.id, S.bo.session.id);
  assert.notEqual(S.nl.session.code, S.bo.session.code);
  assert.notEqual(S.nl.session.displayKey, S.bo.session.displayKey);
  // de lijst toont beide als live, elk met de eigen editie
  const list = (await http("/api/sessions", { cookie })).data.sessions;
  const live = list.filter((s) => s.status === "live" && [S.nl.session.id, S.bo.session.id].includes(s.id));
  assert.equal(live.length, 2);
  assert.deepEqual(live.map((s) => s.edition).sort(), ["bologna", "psmr"]);
});

await step("Twee quizmasters (aparte verbindingen) en twee presentatieschermen verbinden", async () => {
  for (const k of ["nl", "bo"]) {
    const host = await connect(cookie);
    const hbox = track(host);
    const h = await ack(host, "host:hello", { sessionId: S[k].session.id });
    assert.ok(h.ok, h.error);
    hbox.state = h.state;
    const display = await connect();
    const dbox = track(display);
    const d = await ack(display, "display:hello", { code: S[k].session.code, key: S[k].session.displayKey });
    assert.ok(d.ok, d.error);
    dbox.state = d.state;
    Object.assign(S[k], { host, hbox, display, dbox, players: [] });
  }
  // een presentatiesleutel van de ene quiz werkt niet bij de andere
  const x = await connect();
  const r = await ack(x, "display:hello", { code: S.bo.session.code, key: S.nl.session.displayKey });
  assert.equal(r.ok, false);
  x.close();
  assert.equal(S.nl.dbox.state.settings.language, "nl");
  assert.equal(S.bo.dbox.state.settings.language, "en");
  assert.equal(S.bo.dbox.state.settings.edition, "bologna");
});

await step("Spelers doen mee aan beide quizzen (zelfde teamnaam mag in beide)", async () => {
  for (const n of ["Kroegtijgers", "De Slimmeriken", "Team Gezellig"]) S.nl.players.push(await joinPlayer(S.nl.session.code, n, "fatbike"));
  for (const n of ["Spritz Scholars", "Kroegtijgers", "Erasmus Legends"]) S.bo.players.push(await joinPlayer(S.bo.session.code, n, "vespa"));
  await S.nl.hbox.until((s) => s.teams.length === 3);
  await S.bo.hbox.until((s) => s.teams.length === 3);
  assert.deepEqual(S.nl.hbox.state.teams.map((t) => t.name).sort(), ["De Slimmeriken", "Kroegtijgers", "Team Gezellig"]);
  assert.deepEqual(S.bo.hbox.state.teams.map((t) => t.name).sort(), ["Erasmus Legends", "Kroegtijgers", "Spritz Scholars"]);
  // een herstelcode van de ene quiz werkt niet in de andere
  const s = await connect();
  const r = await ack(s, "player:recover", { code: S.bo.session.code, recoveryCode: S.nl.players[0].recovery });
  assert.equal(r.ok, false);
  s.close();
});

const versionOf = (k) => S[k].dbox.state.version;

await step("QM1 start een vraag terwijl QM2 in de lobby blijft", async () => {
  const boBefore = { phase: S.bo.dbox.state.phase, version: versionOf("bo") };
  await hostCmd(S.nl.host, { type: "startQuiz" });
  await hostCmd(S.nl.host, { type: "introRound", index: 0 });
  await hostCmd(S.nl.host, { type: "showQuestion", r: 0, q: 0 });
  await hostCmd(S.nl.host, { type: "startTimer" });
  await S.nl.dbox.until((x) => x.phase === "QUESTION_ACTIVE", 8000);
  for (const p of S.nl.players) await p.box.until((x) => x.phase === "QUESTION_ACTIVE");
  await sleep(400);
  assert.equal(S.bo.dbox.state.phase, "LOBBY");
  assert.equal(S.bo.hbox.state.phase, "LOBBY");
  assert.equal(versionOf("bo"), boBefore.version, "Bologna-scherm kreeg geen update door de Nederlandse quiz");
  for (const p of S.bo.players) assert.equal(p.box.state.phase, "LOBBY");
});

await step("QM2 start een andere vraag (ronde 2: When in Bologna) terwijl de Nederlandse vraag loopt", async () => {
  await hostCmd(S.bo.host, { type: "startQuiz" });
  await hostCmd(S.bo.host, { type: "introRound", index: 1 });
  await hostCmd(S.bo.host, { type: "showQuestion", r: 1, q: 2 });
  await hostCmd(S.bo.host, { type: "startTimer" });
  const d = await S.bo.dbox.until((x) => x.phase === "QUESTION_ACTIVE", 8000);
  assert.equal(d.question.text, S.bo.quiz.rounds[1].questions[2].text);
  assert.match(d.question.text, /Two Towers/);
  assert.equal(S.nl.dbox.state.phase, "QUESTION_ACTIVE");
  assert.equal(S.nl.dbox.state.question.text, S.nl.quiz.rounds[0].questions[0].text);
  // het antwoord staat niet vooraf in de publieke of spelersstatus
  assert.equal(JSON.stringify(d).includes("Asinelli is about 97"), false);
  assert.equal(d.reveal ?? null, null);
});

const answerFor = (q, i) => {
  if (q.type === "mc" || q.type === "truefalse") return { choice: [q.options[i % q.options.length].id] };
  if (q.type === "estimate" || q.type === "number") return { value: String(100 + i) };
  if (q.type === "list") return { items: ["a", "b"] };
  return { text: ["Adidas", "Puma", "Negroni"][i % 3] };
};

await step("Spelers antwoorden los van elkaar; antwoorden komen alleen bij de eigen quiz binnen", async () => {
  for (const k of ["nl", "bo"]) {
    for (const [i, p] of S[k].players.entries()) {
      const q = p.box.state.question;
      const r = await ack(p.s, "player:answer", { questionId: q.id, attempt: q.attempt, payload: answerFor(q, i) });
      assert.ok(r.ok, `${k} speler ${i}: ${r.error}`);
    }
  }
  await S.nl.hbox.until((s) => s.host.answers.length === 3);
  await S.bo.hbox.until((s) => s.host.answers.length === 3);
  const nlTeams = new Set(S.nl.hbox.state.teams.map((t) => t.id));
  const boTeams = new Set(S.bo.hbox.state.teams.map((t) => t.id));
  assert.ok(S.nl.hbox.state.host.answers.every((a) => nlTeams.has(a.teamId)));
  assert.ok(S.bo.hbox.state.host.answers.every((a) => boTeams.has(a.teamId)));
  // een speler van de ene quiz kan niet antwoorden op de vraag van de andere quiz
  const q = S.bo.players[0].box.state.question;
  const x = await ack(S.nl.players[0].s, "player:answer", { questionId: q.id, attempt: q.attempt, payload: { choice: [q.options[1].id] } });
  assert.equal(x.ok, false);
  await sleep(300);
  assert.equal(S.bo.hbox.state.host.answers.length, 3);
});

await step("Bologna: juiste antwoord oplichten, Engelse uitleg; Nederlandse quiz blijft onaangeroerd", async () => {
  const nlBefore = { phase: S.nl.dbox.state.phase, version: versionOf("nl") };
  await hostCmd(S.bo.host, { type: "close" });
  await hostCmd(S.bo.host, { type: "reveal" });
  const d = await S.bo.dbox.until((x) => x.phase === "ANSWER_REVEAL", 8000);
  assert.match(d.reveal.answerText, /Asinelli/);
  assert.equal(S.nl.dbox.state.phase, nlBefore.phase);
  assert.equal(versionOf("nl"), nlBefore.version);
});

await step("QM1 gaat een ronde verder (ronde 2: Internetgekkie) – Bologna blijft waar hij was", async () => {
  const boPhase = S.bo.dbox.state.phase;
  const boVersion = versionOf("bo");
  await hostCmd(S.nl.host, { type: "close" });
  await hostCmd(S.nl.host, { type: "introRound", index: 1 });
  const d = await S.nl.dbox.until((x) => x.phase === "ROUND_INTRO" && x.round?.number === 2, 8000);
  assert.equal(d.round.title, S.nl.quiz.rounds[1].title);
  assert.match(d.round.title, /Internetgekkie/);
  await sleep(300);
  assert.equal(S.bo.dbox.state.phase, boPhase);
  assert.equal(versionOf("bo"), boVersion);
});

await step("QM2 reset de Engelse quiz: terug naar de lobby, teams blijven, antwoorden weg; NL onveranderd", async () => {
  const nl = { phase: S.nl.dbox.state.phase, version: versionOf("nl"), answers: S.nl.hbox.state.host.answers.length, round: S.nl.dbox.state.round?.number };
  const nlAnswersDb = (await http(`/api/sessions/${S.nl.session.id}/backup`, { cookie })).data;
  await hostCmd(S.bo.host, { type: "resetSession" });
  const d = await S.bo.dbox.until((x) => x.phase === "LOBBY", 8000);
  assert.equal(d.teams.length, 3);
  const h = await S.bo.hbox.until((x) => x.phase === "LOBBY");
  assert.equal(h.host.answers.length, 0);
  for (const p of S.bo.players) await p.box.until((x) => x.phase === "LOBBY");
  await sleep(300);
  assert.equal(S.nl.dbox.state.phase, nl.phase);
  assert.equal(S.nl.dbox.state.round?.number, nl.round);
  assert.equal(versionOf("nl"), nl.version);
  const nlAfter = (await http(`/api/sessions/${S.nl.session.id}/backup`, { cookie })).data;
  assert.equal(JSON.stringify(nlAfter.answers ?? nlAfter).length, JSON.stringify(nlAnswersDb.answers ?? nlAnswersDb).length, "Nederlandse antwoorden in de database ongewijzigd");
});

await step("Middernacht alleen op het Bologna-scherm; de quiz loopt daarna gewoon door", async () => {
  await hostCmd(S.bo.host, { type: "startQuiz" });
  await hostCmd(S.bo.host, { type: "midnight", op: "start" });
  const d = await S.bo.dbox.until((x) => !!x.midnight, 5000);
  assert.ok(d.midnight.startedAt > 0);
  assert.equal(S.nl.dbox.state.midnight ?? null, null);
  await hostCmd(S.bo.host, { type: "midnight", op: "stop" });
  const e = await S.bo.dbox.until((x) => !x.midnight, 5000);
  assert.equal(e.phase, d.phase, "voortgang blijft bewaard");
});

/* ---------------- browser: taal, stijl en QR ---------------- */
const browser = await chromium.launch();
const pageErrors = [];
const watch = (page, label) => {
  page.on("pageerror", (e) => pageErrors.push(`${label}: ${e.message}`));
};
const DUTCH = /\b(Wacht|wachten|Je bent|Jullie|Deelnemen|spelers|Vraag \d|Ronde \d|Kijk naar|tussenstand|Antwoord ontvangen|Teamnaam|Kies een)\b/;

await step("Bologna-presentatiescherm: Engels, Bologna-stijl, eigen QR-code, geen Eindhoven/PSMR", async () => {
  await hostCmd(S.bo.host, { type: "back" }).catch(() => {});
  await hostCmd(S.bo.host, { type: "resetSession" });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  watch(page, "bologna-display");
  await page.goto(`${BASE}/display/${S.bo.session.code}?k=${S.bo.session.displayKey}`);
  await page.getByRole("button", { name: "Continue without sound" }).click();
  await page.waitForTimeout(2500);
  const html = await page.content();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.edition), "bologna");
  assert.equal(await page.evaluate(() => document.documentElement.lang), "en");
  const text = await page.innerText("body");
  assert.doesNotMatch(text, DUTCH, "geen Nederlandse tekst");
  assert.doesNotMatch(text, /Eindhoven|PSMR|Huize/i);
  assert.ok(html.includes(S.bo.session.code.slice(0, 3)), "code staat op het scherm");
  await page.screenshot({ path: OUT + "bologna-lobby.png" });
  await ctx.close();
});

await step("PSMR-presentatiescherm blijft Nederlands en in eigen stijl", async () => {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  watch(page, "psmr-display");
  await page.goto(`${BASE}/display/${S.nl.session.code}?k=${S.nl.session.displayKey}`);
  await page.getByRole("button", { name: "Doorgaan zonder geluid" }).click();
  await page.waitForTimeout(2500);
  assert.equal(await page.evaluate(() => document.documentElement.dataset.edition ?? null), null);
  assert.equal(await page.evaluate(() => document.documentElement.lang), "nl");
  await page.screenshot({ path: OUT + "psmr-round-intro.png" });
  await ctx.close();
});

await step("Bologna-telefoon: aanmelden en spelen in het Engels", async () => {
  const ctx = await browser.newContext({ ...devices["iPhone 13"] });
  const page = await ctx.newPage();
  watch(page, "bologna-phone");
  await page.goto(`${BASE}/join/${S.bo.session.code}`);
  await page.getByText("You're playing").waitFor({ timeout: 8000 });
  const t1 = await page.innerText("body");
  assert.doesNotMatch(t1, DUTCH);
  await page.getByPlaceholder(/Spritz Scholars/).fill("Phone Tester");
  await page.screenshot({ path: OUT + "bologna-phone-join.png" });
  await page.getByRole("button", { name: /^Join$/ }).click();
  await page.getByText("You're connected!").waitFor({ timeout: 8000 });
  await page.screenshot({ path: OUT + "bologna-phone-lobby.png" });
  // vraag starten en beantwoorden
  await hostCmd(S.bo.host, { type: "startQuiz" });
  await hostCmd(S.bo.host, { type: "introRound", index: 1 });
  await hostCmd(S.bo.host, { type: "showQuestion", r: 1, q: 8 });
  await hostCmd(S.bo.host, { type: "startTimer" });
  await page.getByText(/un caffè/).first().waitFor({ timeout: 10000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: OUT + "bologna-phone-question.png" });
  const t2 = await page.innerText("body");
  assert.doesNotMatch(t2, DUTCH);
  await page.getByRole("button", { name: /espresso/i }).click();
  await page.getByText(/Ricevuto|Answer received/).first().waitFor({ timeout: 5000 });
  await page.screenshot({ path: OUT + "bologna-phone-sent.png" });
  await ctx.close();
});

await step("Bologna-presentatiescherm tijdens een vraag en bij de onthulling: Engels", async () => {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  watch(page, "bologna-display-q");
  await page.goto(`${BASE}/display/${S.bo.session.code}?k=${S.bo.session.displayKey}`);
  await page.getByRole("button", { name: "Continue without sound" }).click();
  await page.waitForTimeout(2000);
  await page.screenshot({ path: OUT + "bologna-question.png" });
  assert.doesNotMatch(await page.innerText("body"), DUTCH);
  await hostCmd(S.bo.host, { type: "close" });
  await hostCmd(S.bo.host, { type: "reveal" });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: OUT + "bologna-reveal.png" });
  assert.doesNotMatch(await page.innerText("body"), DUTCH);
  await hostCmd(S.bo.host, { type: "midnight", op: "start" });
  await page.getByTestId("midnight").waitFor({ timeout: 5000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: OUT + "bologna-midnight-countdown.png" });
  await page.waitForTimeout(10000);
  await page.screenshot({ path: OUT + "bologna-midnight-buon-anno.png" });
  assert.match(await page.innerText("body"), /Buon Anno 2027/i);
  await hostCmd(S.bo.host, { type: "midnight", op: "stop" });
  await ctx.close();
});

await step("Bologna-scherm door alle fases (intro, ronde, stand, pauze, aperitivo, finale, podium): geen Nederlands", async () => {
  await hostCmd(S.bo.host, { type: "resetSession" });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  watch(page, "bologna-phases");
  await page.goto(`${BASE}/display/${S.bo.session.code}?k=${S.bo.session.displayKey}`);
  await page.getByRole("button", { name: "Continue without sound" }).click();
  const check = async (name, wait = 2200) => {
    await page.waitForTimeout(wait);
    const txt = await page.innerText("body");
    const m = txt.match(DUTCH);
    assert.equal(m, null, `${name}: Nederlandse tekst "${m?.[0]}"`);
    assert.doesNotMatch(txt, /Eindhoven|PSMR|Adje/i, name);
    await page.screenshot({ path: OUT + `phase-${name}.png` });
  };
  await hostCmd(S.bo.host, { type: "startQuiz" });
  await check("opening", 3500);
  await hostCmd(S.bo.host, { type: "introRound", index: 0 });
  await check("round-intro", 3000);
  await hostCmd(S.bo.host, { type: "showQuestion", r: 0, q: 0 });
  await hostCmd(S.bo.host, { type: "startTimer" });
  for (const [i, p] of S.bo.players.entries()) {
    const st = await p.box.until((x) => x.phase === "QUESTION_ACTIVE");
    await ack(p.s, "player:answer", { questionId: st.question.id, attempt: st.question.attempt, payload: answerFor(st.question, i) });
  }
  await hostCmd(S.bo.host, { type: "close" });
  await hostCmd(S.bo.host, { type: "reveal" });
  await check("reveal");
  await hostCmd(S.bo.host, { type: "distribution" }).catch(() => {});
  await check("distribution");
  await hostCmd(S.bo.host, { type: "roundEnd" });
  await check("round-end", 3000);
  const r = await ack(S.bo.host, "host:cmd", { type: "adjes", op: "start", force: true });
  if (r.ok) {
    await check("aperitivo-intro", 2500);
    for (let i = 0; i < 3; i++) {
      await ack(S.bo.host, "host:cmd", { type: "adjes", op: "step", delta: 1, force: true });
      await check(`aperitivo-${i + 1}`, 2500);
    }
    await ack(S.bo.host, "host:cmd", { type: "adjes", op: "skip", force: true });
  } else console.log("    (aperitivo niet gestart: " + r.error + ")");
  await hostCmd(S.bo.host, { type: "leaderboard" });
  await check("leaderboard", 3000);
  await hostCmd(S.bo.host, { type: "back" }).catch(() => {});
  await hostCmd(S.bo.host, { type: "break", message: S.bo.quiz.settings.breakMessage, minutes: 10 });
  await check("break");
  await hostCmd(S.bo.host, { type: "back" }).catch(() => {});
  await hostCmd(S.bo.host, { type: "final" });
  await check("final-intro", 3500);
  let seen = "";
  for (let i = 0; i < 4; i++) {
    const x = await ack(S.bo.host, "host:cmd", { type: "podiumNext", force: true });
    if (!x.ok) break;
    await check(`podium-${i + 1}`, 3500);
    seen += await page.innerText("body");
  }
  assert.match(seen, /UNDISPUTED CHAMPIONS OF BOLOGNA/i);
  assert.match(seen, /They came\. They saw\. They somehow won a pub quiz\./);
  await ctx.close();
});

await step("Regiepaneel van Bologna is Engels, dat van PSMR Nederlands", async () => {
  const [name, value] = cookie.split("=");
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addCookies([{ name, value, url: BASE }]);
  const page = await ctx.newPage();
  watch(page, "host");
  await page.goto(`${BASE}/host/live/${S.bo.session.id}`);
  await page.getByText("Undo", { exact: false }).first().waitFor({ timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const tb = await page.innerText("body");
  await page.screenshot({ path: OUT + "bologna-host.png" });
  assert.match(tb, /Midnight/);
  assert.doesNotMatch(tb, /\b(Antwoorden sluiten|Sneltoetsen|Aanmelden|Volgende|Tussenstand tonen|Pauze starten)\b/);
  await page.goto(`${BASE}/host/live/${S.nl.session.id}`);
  await page.waitForTimeout(2000);
  const tn = await page.innerText("body");
  await page.screenshot({ path: OUT + "psmr-host.png" });
  assert.match(tn, /Sneltoetsen|Aanmelden|Ronde/);
  assert.doesNotMatch(tn, /Midnight/);
  // keuzescherm met twee kaarten
  await page.goto(`${BASE}/host`);
  await page.getByTestId("edition-psmr").waitFor({ timeout: 8000 });
  await page.getByTestId("edition-bologna").waitFor();
  const cards = await page.innerText("main");
  assert.match(cards, /HUIZE PSMR/);
  assert.match(cards, /LA GRANDE NOTTE/);
  await page.waitForTimeout(800);
  await page.screenshot({ path: OUT + "dashboard.png" });
  await ctx.close();
});

await browser.close();
for (const k of ["nl", "bo"]) {
  S[k].host.close();
  S[k].display.close();
  for (const p of S[k].players) p.s.close();
}
if (pageErrors.length) {
  console.log("  Paginafouten:\n    " + pageErrors.join("\n    "));
  process.exitCode = 1;
}
console.log(`\n${passed} stappen geslaagd${process.exitCode ? " (met fouten)" : ""}.`);
process.exit(process.exitCode ?? 0);
