// Browsertest voor De Grote Huize PSMR Oud & Nieuw Pubquiz 2026.
// Laadt de PSMR-quiz, speelt alle 62 onderdelen door met testteams en maakt screenshots
// van presentatiescherm, regiepaneel, telefoon en de pagina Voorbereiding.
// Gebruik: node e2e/psmr.mjs   (server moet draaien op E2E_BASE, standaard http://localhost:3100)
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium, devices } from "playwright";
import { BASE, ack, connect, hostCmd, hostLogin, http, joinPlayer, sleep, track } from "./lib.mjs";

const OUT = new URL("./screenshots/psmr/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const errors = [];
let passed = 0;
async function step(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    console.log(`  ✗ ${name}\n    ${e.message.split("\n").slice(0, 5).join("\n    ")}`);
    process.exitCode = 1;
    throw e;
  }
}
const watch = (page, label) => {
  page.on("pageerror", (e) => errors.push(`${label}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && !/favicon|Failed to load resource|404/.test(m.text()) && errors.push(`${label} console: ${m.text()}`));
};

console.log("PSMR-browsertest");
const cookie = await hostLogin();
const browser = await chromium.launch();
const shot = (page, name) => page.screenshot({ path: OUT + name + ".png" });

let quizId;
await step("PSMR-quiz laden via de API", async () => {
  const r = await http("/api/quizzes/psmr", { method: "POST", cookie });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  quizId = r.data.id;
  const q = await http(`/api/quizzes/${quizId}`, { cookie });
  const qs = q.data.quiz.rounds.flatMap((x) => x.questions);
  assert.equal(qs.length, 62);
  assert.equal(qs.reduce((s, x) => s + x.points, 0), 68);
});

const [name, value] = cookie.split("=");
const hostCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await hostCtx.addCookies([{ name, value, url: BASE }]);
const hostPage = await hostCtx.newPage();
watch(hostPage, "host");

await step("Voorbereiding toont readiness en statussen", async () => {
  await hostPage.goto(BASE + `/host/quiz/${quizId}/voorbereiding`);
  await hostPage.getByText(/\d+\/62/).first().waitFor();
  const txt = await hostPage.getByText(/\d+\/62/).first().innerText();
  console.log("    readiness:", txt.replace(/\s+/g, " "));
  await shot(hostPage, "01-voorbereiding");
  await hostPage.getByRole("button", { name: "Ontbreekt", exact: true }).click();
  await hostPage.waitForTimeout(300);
  await shot(hostPage, "02-voorbereiding-ontbreekt");
  // alle 14 AI-beelden staan erin: geen knop meer om ze toe te voegen
  assert.equal(await hostPage.getByRole("button", { name: "Beelden in de quiz zetten" }).count(), 0);
});

let sessionId, code, displayKey;
await step("Live sessie starten", async () => {
  const r = await http("/api/sessions", { method: "POST", cookie, json: { quizId } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  sessionId = r.data.id;
  const info = await http(`/api/sessions/${sessionId}`, { cookie });
  code = info.data.code;
  displayKey = info.data.displayKey;
});

const hs = await connect(cookie);
const hb = track(hs);
{
  const r = await ack(hs, "host:hello", { sessionId });
  assert.ok(r.ok, r.error);
  hb.state = r.state;
}

const dispCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const display = await dispCtx.newPage();
watch(display, "display");
await step("Presentatiescherm: lobby ‘Wachten op de deelnemers’", async () => {
  await display.goto(BASE + `/display/${code}?k=${displayKey}`);
  await display.getByRole("button", { name: /Presentatie starten/ }).click();
  await display.getByText(/Wachten op de deelnemers/i).waitFor();
  await sleep(600);
  await shot(display, "03-display-lobby-leeg");
});

const phoneCtx = await browser.newContext({ ...devices["iPhone 13"] });
const phone = await phoneCtx.newPage();
watch(phone, "phone");
await step("Telefoon doet mee met Eindhoven-avatar", async () => {
  await phone.goto(BASE + `/join/${code}`);
  await phone.getByPlaceholder("Bijv. De Kenners").fill("De Lichtstad Legends");
  await phone.getByRole("button", { name: "Lichttoren", exact: true }).click();
  await shot(phone, "04-phone-join");
  await phone.getByRole("button", { name: "Deelnemen", exact: true }).click();
  await phone.getByText("Je bent verbonden!").waitFor({ timeout: 8000 });
});

const bots = [];
await step("Testteams en bots doen mee", async () => {
  for (const [n, a] of [["Strijp-S Slimmeriken", "fatbike"], ["Team Frikandel", "frikandelbroodje"], ["Evoluon Eggheads", "discobal"]]) bots.push(await joinPlayer(code, n, a));
  await hostCmd(hs, { type: "addTestTeams", count: 4 });
  await hb.until((s) => s.teams.length === 8);
  await sleep(900);
  await shot(display, "05-display-lobby-teams");
  await hostPage.goto(BASE + `/host/live/${sessionId}`);
  await hostPage.getByText("Wachten op de deelnemers").or(hostPage.getByRole("button", { name: /Quiz starten/ })).first().waitFor();
  await shot(hostPage, "06-host-lobby");
});

// doelen voor screenshots: [ronde, vraag, fase, naam]
const targets = new Map(
  [
    [0, 0, "QUESTION_ACTIVE", "r1q1-vraag"],
    [0, 4, "ANSWER_REVEAL", "r1q5-rgb-onthulling"],
    [0, 5, "ANSWER_REVEAL", "r1q6-adidas-puma"],
    [1, 0, "QUESTION_PREVIEW", "r2q1-video-ontbreekt"],
    [2, 7, "ANSWER_REVEAL", "r3q8-tijdlijn"],
    [3, 0, "QUESTION_ACTIVE", "r4q1-cinema-beeld"],
    [3, 0, "ANSWER_REVEAL", "r4q1-premiere"],
    [3, 4, "QUESTION_ACTIVE", "r4q5-beeld"],
    [4, 0, "ANSWER_REVEAL", "r5q1-banaan-schaal"],
    [5, 0, "QUESTION_ACTIVE", "r6q1-review"],
    [5, 0, "ANSWER_REVEAL", "r6q1-review-onthulling"],
    [6, 2, "QUESTION_ACTIVE", "r7q3-mc"],
    [6, 3, "ANSWER_REVEAL", "r7q4-schatting"],
    [7, 0, "QUESTION_ACTIVE", "r8q1-challenge-keuze"],
    [7, 1, "QUESTION_CLOSED", "r8q2-stopwatch"],
    [7, 1, "ANSWER_REVEAL", "r8q2-challenge-uitslag"],
  ].map(([r, q, p, n]) => [`${r}:${q}:${p}`, n]),
);
const roundIntros = new Set();
const seen = new Set();

async function capture(label, withHost = false, withPhone = false) {
  await sleep(1300);
  await shot(display, "display-" + label);
  if (withHost) await shot(hostPage, "host-" + label);
  if (withPhone) await shot(phone, "phone-" + label);
}

await step("Volledige quiz doorspelen (62 onderdelen) met schermen", async () => {
  let guard = 0;
  let botTurn = -1;
  while (guard++ < 1500) {
    const s = hb.state;
    const p = s.phase;
    const { r, q } = s.host.cursor;
    const key = `${r}:${q}:${p}`;
    if (p === "FINISHED" || p === "WRAPPED") break;
    if (p === "QUIZ_INTRO" && !seen.has("intro")) {
      seen.add("intro");
      await sleep(900);
      await shot(display, "display-opening-begin");
      await sleep(3200);
      await shot(display, "display-opening");
    }
    if (p === "ROUND_INTRO" && !roundIntros.has(r)) {
      roundIntros.add(r);
      await sleep(2600);
      await shot(display, `display-ronde-${r + 1}-intro`);
    }
    if (p === "LEADERBOARD" && !seen.has("lb" + r)) {
      seen.add("lb" + r);
      if (r === 0 || r === 7) await capture(`klassement-na-ronde-${r + 1}`);
    }
    if (p === "FINAL_INTRO" && !seen.has("final")) {
      seen.add("final");
      await sleep(600);
      await shot(display, "display-finale-aftellen");
      await sleep(3600);
      await shot(display, "display-finale-titel");
    }
    if (p === "FINAL_PODIUM") {
      const k = "pod" + s.podiumStep;
      if (!seen.has(k)) {
        seen.add(k);
        await sleep(2200);
        await shot(display, `display-podium-stap-${s.podiumStep}`);
      }
    }
    if (targets.has(key) && !seen.has(key)) {
      seen.add(key);
      if (r === 3 || r === 7) {
        // beeldvragen: wachten tot de gordijnen open zijn en controleren dat het beeld echt geladen is
        await sleep(2600);
        const img = await display.evaluate(() => [...document.querySelectorAll('img[src*="/api/media/"]')].map((i) => ({ w: i.naturalWidth, alt: i.alt, rect: i.getBoundingClientRect().width })));
        if (s.host.question?.image || r === 3) assert.ok(img.some((i) => i.w >= 1600), `${key}: beeld niet geladen ${JSON.stringify(img)}`);
        for (const i of img) assert.equal(i.alt, "", "alt-tekst mag het antwoord niet verraden");
      }
      await capture(targets.get(key), /r8|r1q1|r6q1-review$/.test(targets.get(key)), /r1q1|r8q1|r6q1-review$/.test(targets.get(key)));
    }
    // antwoorden geven
    const qn = s.host.question;
    if ((p === "QUESTION_ACTIVE" || p === "QUESTION_PAUSED") && qn && botTurn !== guard && !seen.has("ans" + qn.id)) {
      seen.add("ans" + qn.id);
      if (qn.type === "challenge") {
        for (const [i, b] of bots.entries()) await ack(b.s, "player:answer", { questionId: qn.id, attempt: s.question.attempt, payload: { join: i !== 2 } });
        if (r === 7 && q === 0) {
          await phone.getByRole("button", { name: /Wij doen mee/ }).click();
          await sleep(500);
          await capture("r8q1-challenge-gekozen", true, true);
        }
      } else {
        await hostCmd(hs, { type: "fakeAnswers" });
      }
      await sleep(150);
    }
    // challenge: hulpmiddel en beoordelen na sluiten
    if (p === "QUESTION_CLOSED" && qn?.type === "challenge" && !seen.has("judge" + qn.id)) {
      seen.add("judge" + qn.id);
      const t0 = bots[0].teamId;
      if (qn.challenge.tool === "stopwatch") {
        await hostCmd(hs, { type: "tool", op: "team", teamId: t0 });
        await hostCmd(hs, { type: "tool", op: "start" });
        await sleep(1500);
        await capture("r8q2-stopwatch-loopt", true);
        await hostCmd(hs, { type: "tool", op: "stop" });
        await hostCmd(hs, { type: "tool", op: "reveal" });
      }
      if (qn.challenge.tool === "judges") {
        await hostCmd(hs, { type: "tool", op: "team", teamId: t0 });
        for (const i of [0, 1, 2, 3]) await hostCmd(hs, { type: "tool", op: "mark", index: i, value: i !== 1 });
        await capture("r8q3-chips-jury", true);
      }
      if (qn.challenge.tool === "counter") {
        await hostCmd(hs, { type: "tool", op: "team", teamId: t0 });
        for (let i = 0; i < 8; i++) await hostCmd(hs, { type: "tool", op: "inc" });
        await hostCmd(hs, { type: "tool", op: "reveal" });
        await capture("r8q4-landenteller", true);
      }
      if (qn.challenge.tool === "length") {
        await hostCmd(hs, { type: "tool", op: "team", teamId: t0 });
        await hostCmd(hs, { type: "tool", op: "set", value: 98.5 });
        await hostCmd(hs, { type: "tool", op: "reveal" });
        await capture("r8q6-meter", true);
      }
      await hostCmd(hs, { type: "challengeJudge", teamId: bots[0].teamId, result: "passed" });
      await hostCmd(hs, { type: "challengeJudge", teamId: bots[1].teamId, result: "failed" });
      // nieuw oordeel vervangt het oude
      await hostCmd(hs, { type: "challengeJudge", teamId: bots[1].teamId, result: "passed" });
      await hostCmd(hs, { type: "challengeJudge", teamId: bots[1].teamId, result: "failed" });
    }
    if (p === "REVIEW") {
      // open antwoorden: alles wat te beoordelen is goedkeuren of afkeuren
      for (const pend of s.host.pending.filter((x) => x.questionId === qn?.id)) await hostCmd(hs, { type: "judge", answerIds: pend.answerIds ?? [pend.answerId], result: "incorrect" }).catch(() => {});
    }
    const before = s.version;
    const res = await ack(hs, "host:cmd", { type: "next", force: true });
    if (!res.ok) {
      if (p === "REVIEW" || /beoordeel/i.test(res.error ?? "")) {
        await hostCmd(hs, { type: "reveal" }).catch(() => {});
      } else throw new Error(`next in ${p} (${r}:${q}): ${res.error}`);
    }
    await hb.until((x) => x.version > before, 8000).catch(() => {});
  }
  assert.ok(["FINISHED", "WRAPPED", "FINAL_PODIUM"].includes(hb.state.phase), "eindfase: " + hb.state.phase);
  await capture("einde", true, true);
});

await step("Challenge-score: geslaagd +2, mislukt −1 (nieuw oordeel vervangt oud)", async () => {
  const lb = hb.state.host.leaderboardFull;
  const a = lb.find((x) => x.teamId === bots[0].teamId);
  const b = lb.find((x) => x.teamId === bots[1].teamId);
  assert.ok(a && b);
  const c = lb.find((x) => x.teamId === bots[2].teamId);
  console.log(`    ${a.name}: ${a.total} pt · ${b.name}: ${b.total} pt · ${c.name}: ${c.total} pt`);
  // bots geven alleen challenge-keuzes: 6 × geslaagd = +12, 6 × mislukt = −6, overgeslagen = 0
  const pub = hb.state.leaderboard ?? [];
  const r8 = hb.state.host.outline[7].questions.map((x) => `${x.number}:${x.revealed ? "R" : "-"}${x.pending ? "p" + x.pending : ""}`).join(" ");
  console.log(`    publiek: ${pub.map((x) => x.name + "=" + x.total).join(", ")}\n    ronde 8: ${r8}`);
  // de publieke eindstand moet gelijk zijn aan de volledige stand
  for (const row of lb) assert.equal(pub.find((x) => x.teamId === row.teamId)?.total, row.total, "publiek ≠ volledig voor " + row.name);
  assert.equal(a.total, 12);
  assert.equal(b.total, -6);
  assert.equal(c.total, 0);
});

await step("Testgegevens wissen", async () => {
  await hostCmd(hs, { type: "clearTest" });
  await hb.until((s) => s.teams.every((t) => !t.test));
});

await browser.close();
hs.close();
for (const b of bots) b.s.close();
if (errors.length) console.log("Fouten in de browser:\n  " + [...new Set(errors)].slice(0, 15).join("\n  "));
console.log(`${passed} stappen geslaagd${errors.length ? `, ${errors.length} browserfouten` : ""}`);
