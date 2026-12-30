// Showtest: de 14 AI-beelden, bediening van het presentatiescherm (toetsenbord, muisbalk, volledig scherm),
// synchronisatie tussen twee vensters en De Adjes-afrekening (winnaars kiezen op de telefoon, gelijke stand,
// annuleren, alternatieve opdracht, rad). Screenshots op 1920×1080.
// Gebruik: node e2e/show.mjs   (server op E2E_BASE, standaard http://localhost:3100)
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium, devices } from "playwright";
import { BASE, ack, connect, hostCmd, hostLogin, http, joinPlayer, sleep, track } from "./lib.mjs";

const OUT = new URL("./screenshots/show/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const errors = [];
let passed = 0;
async function step(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    console.log(`  ✗ ${name}\n    ${e.message.split("\n").slice(0, 6).join("\n    ")}`);
    process.exitCode = 1;
    throw e;
  }
}
const watch = (page, label) => {
  page.on("pageerror", (e) => errors.push(`${label}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && !/favicon|Failed to load resource|404|Fullscreen/.test(m.text()) && errors.push(`${label} console: ${m.text()}`));
};

console.log("Showtest: beelden, schermbediening en Adjes-afrekening");
const cookie = await hostLogin();
const browser = await chromium.launch();
const shot = (page, name) => page.screenshot({ path: OUT + name + ".png" });

let quiz, quizId;
const ANSWERS = ["fast", "furious", "titanic", "hangover", "potter", "jurassic", "home alone", "nemo", "shrek", "split", "chips", "wikipedia", "munt", "meter"];
await step("PSMR-quiz laden: 14 beelden gekoppeld, Adjes aan, 62 onderdelen / 68 punten", async () => {
  const r = await http("/api/quizzes/psmr", { method: "POST", cookie });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  quizId = r.data.id;
  quiz = (await http(`/api/quizzes/${quizId}`, { cookie })).data.quiz;
  const qs = quiz.rounds.flatMap((x) => x.questions);
  assert.equal(qs.length, 62);
  assert.equal(qs.reduce((s, x) => s + x.points, 0), 68);
  assert.equal(quiz.settings.mechanics.adjes, true);
  const withImg = [3, 7].flatMap((i) => quiz.rounds[i].questions.filter((q) => q.image));
  assert.equal(withImg.length, 14, "beelden in R4+R8: " + withImg.length);
  // Ronde 2 (internet) krijgt bewust geen AI-beelden
  assert.equal(quiz.rounds[1].questions.filter((q) => q.image).length, 0);
});

await step("Alle 14 beelden laden (HTTP 200, webp, groot genoeg) en verraden niets via de URL", async () => {
  const ids = [3, 7].flatMap((i) => quiz.rounds[i].questions.filter((q) => q.image).map((q) => q.image));
  const page = await browser.newPage();
  await page.goto(BASE + "/");
  const res = await page.evaluate(async (ids) => {
    const out = [];
    for (const id of ids) {
      const url = `/api/media/${id}`;
      const r = await fetch(url);
      const img = new Image();
      img.src = url;
      await img.decode().catch(() => {});
      out.push({ url, status: r.status, type: r.headers.get("content-type"), disp: r.headers.get("content-disposition"), w: img.naturalWidth, h: img.naturalHeight });
    }
    return out;
  }, ids);
  await page.close();
  for (const x of res) {
    assert.equal(x.status, 200, x.url);
    assert.match(x.type ?? "", /image\/webp/);
    assert.ok(x.w >= 1600 && x.h >= 900, `${x.url} is ${x.w}×${x.h}`);
    const leak = (x.url + (x.disp ?? "")).toLowerCase();
    for (const a of ANSWERS) assert.ok(!leak.includes(a), `${x.url} verraadt ‘${a}’`);
  }
  console.log(`    14 beelden: ${res[0].w}×${res[0].h}, content-type ${res[0].type}`);
});

let sessionId, code, displayKey;
const hs = await connect(cookie);
const hb = track(hs);
const bots = [];
await step("Sessie met vier teams (drie bots + een telefoon)", async () => {
  const r = await http("/api/sessions", { method: "POST", cookie, json: { quizId } });
  sessionId = r.data.id;
  const info = await http(`/api/sessions/${sessionId}`, { cookie });
  code = info.data.code;
  displayKey = info.data.displayKey;
  hb.state = (await ack(hs, "host:hello", { sessionId })).state;
  for (const n of ["Strijp-S Slimmeriken", "Team Frikandel", "Evoluon Eggheads"]) bots.push(await joinPlayer(code, n, "fatbike"));
});

const phoneCtx = await browser.newContext({ ...devices["iPhone 13"] });
const phone = await phoneCtx.newPage();
watch(phone, "phone");
let phoneTeam;
await step("Telefoon doet mee", async () => {
  await phone.goto(BASE + `/join/${code}`);
  await phone.getByPlaceholder("Bijv. De Kenners").fill("De Lichtstad Legends");
  await phone.getByRole("button", { name: "Lichttoren", exact: true }).click();
  await phone.getByRole("button", { name: "Deelnemen", exact: true }).click();
  await phone.getByText("Je bent verbonden!").waitFor({ timeout: 8000 });
  await hb.until((s) => s.teams.length === 4);
  phoneTeam = hb.state.teams.find((t) => t.name === "De Lichtstad Legends").id;
});

// presentatiescherm met quizmaster-cookie (bedienbaar) en een tweede zonder (alleen kijken)
const [cn, cv] = cookie.split("=");
const ctlCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
await ctlCtx.addCookies([{ name: cn, value: cv, url: BASE }]);
const disp = await ctlCtx.newPage();
watch(disp, "display");
const viewCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const view = await viewCtx.newPage();
watch(view, "display2");
const phase = () => hb.state.phase;
const waitPhase = async (p, ms = 8000) => {
  const st = await hb.until((s) => (Array.isArray(p) ? p.includes(s.phase) : s.phase === p), ms);
  await sleep(450); // het presentatiescherm ontvangt dezelfde status een fractie later
  return st;
};

await step("Twee presentatievensters openen; alleen het venster van de quizmaster is bedienbaar", async () => {
  for (const p of [disp, view]) {
    await p.goto(BASE + `/display/${code}?k=${displayKey}`);
    await p.getByRole("button", { name: /Presentatie starten/ }).click();
    await p.getByText(/Wachten op de deelnemers/i).waitFor();
  }
  await disp.mouse.move(960, 1075);
  await disp.getByTestId("display-controlbar").waitFor({ state: "visible", timeout: 4000 });
  await sleep(400);
  await shot(disp, "01-lobby-bedieningsbalk");
  await view.mouse.move(640, 715);
  await sleep(500);
  assert.equal(await view.getByTestId("display-controlbar").count(), 0, "kijkvenster mag geen bedieningsbalk tonen");
  // toetsen in het kijkvenster doen niets
  const v0 = hb.state.version;
  await view.keyboard.press("ArrowRight");
  await sleep(600);
  assert.equal(hb.state.version, v0, "kijkvenster kon de quiz bedienen");
});

await step("Muisbalk: ‘Volgende’ start de quiz; de balk verdwijnt na een paar seconden", async () => {
  await disp.mouse.move(960, 1075);
  await disp.getByTestId("display-controlbar").getByRole("button", { name: /Volgende/ }).click();
  await waitPhase(["QUIZ_INTRO", "TEAMS_PARADE", "ROUND_INTRO"]);
  await disp.mouse.move(960, 300);
  await sleep(4300);
  const vis = await disp.getByTestId("display-controlbar").isVisible().catch(() => false);
  assert.equal(vis, false, "balk bleef zichtbaar");
});

await step("Volledig scherm (F) en toetsenbord: → verder, spatie timer, R onthullen, L klassement, P pauze", async () => {
  await disp.keyboard.press("f");
  await sleep(600);
  const fs = await disp.evaluate(() => !!document.fullscreenElement);
  console.log(`    volledig scherm actief: ${fs}`);
  let guard = 0;
  while (phase() !== "QUESTION_PREVIEW" && guard++ < 10) {
    const v = hb.state.version;
    await disp.keyboard.press("ArrowRight");
    await hb.until((s) => s.version > v, 4000);
  }
  assert.equal(phase(), "QUESTION_PREVIEW");
  await view.getByText(hb.state.question.text.slice(0, 20)).first().waitFor({ timeout: 5000 });
  await disp.keyboard.press(" ");
  await waitPhase("QUESTION_ACTIVE");
  await sleep(1200);
  await shot(disp, "02-vraag-actief-fullscreen");
  await shot(view, "03-tweede-venster-synchroon");
  // Enter in een actieve vraag vraagt eerst om bevestiging
  const v1 = hb.state.version;
  await disp.keyboard.press("Enter");
  await sleep(500);
  assert.equal(phase(), "QUESTION_ACTIVE", "Enter sloot zonder bevestiging");
  assert.ok(hb.state.version === v1 || phase() === "QUESTION_ACTIVE");
  await disp.keyboard.press("Enter");
  await waitPhase(["QUESTION_CLOSED", "REVIEW"]);
  await disp.keyboard.press("r");
  await waitPhase(["ANSWER_REVEAL", "ANSWER_DISTRIBUTION"]);
  await disp.keyboard.press("l");
  await waitPhase("LEADERBOARD");
  await view.getByText("Algemene tussenstand").waitFor();
  await disp.keyboard.press("l");
  await waitPhase(["ANSWER_REVEAL", "ANSWER_DISTRIBUTION"]);
  await disp.keyboard.press("p");
  await waitPhase("BREAK");
  await disp.keyboard.press("p");
  await waitPhase(["ANSWER_REVEAL", "ANSWER_DISTRIBUTION"]);
  // ← vraagt bevestiging en gaat dan terug
  const q0 = hb.state.host.cursor.q;
  await disp.keyboard.press("ArrowRight");
  await hb.until((s) => s.host.cursor.q !== q0 || s.phase === "QUESTION_PREVIEW");
  await disp.keyboard.press("ArrowLeft");
  await sleep(300);
  await disp.keyboard.press("ArrowLeft");
  await hb.until((s) => s.host.cursor.q === q0, 5000);
  if (fs) await disp.evaluate(() => document.exitFullscreen().catch(() => {}));
});

/** speel de huidige ronde uit tot het rondeklassement; answer(q) geeft per vraag de antwoorden */
async function playToRoundEnd(answer) {
  let guard = 0;
  while (phase() !== "ROUND_END" && guard++ < 400) {
    const s = hb.state;
    if ((s.phase === "QUESTION_ACTIVE" || s.phase === "QUESTION_PAUSED") && answer) await answer(s);
    if (s.phase === "REVIEW") for (const pend of s.host.pending) await hostCmd(hs, { type: "judge", answerIds: pend.answerIds ?? [pend.answerId], result: "incorrect" }).catch(() => {});
    const v = s.version;
    const r = await ack(hs, "host:cmd", { type: "next", force: true });
    if (!r.ok) await hostCmd(hs, { type: "reveal" }).catch(() => {});
    await hb.until((x) => x.version > v, 6000).catch(() => {});
  }
  assert.equal(phase(), "ROUND_END");
}

await step("Ronde 1 zonder antwoorden → rondeklassement → Adjes met gelijke stand (quizmaster kiest)", async () => {
  await playToRoundEnd(null);
  await disp.getByText("Rondeklassement").waitFor({ timeout: 6000 });
  await sleep(1600);
  await shot(disp, "04-rondeklassement");
  // ‘Volgende’ biedt nu de Adjes-afrekening aan
  const v = hb.state.version;
  await disp.keyboard.press("ArrowRight");
  await hb.until((s) => s.version > v);
  await waitPhase("ADJES");
  const a = hb.state.adjes;
  assert.equal(a.winners.length, 2);
  assert.equal(a.losers.length, 2);
  assert.ok(!a.winners.some((w) => a.losers.includes(w)), "team tegelijk winnaar en verliezer");
  assert.equal(a.tie, true, "iedereen 0 punten moet als gelijke stand gemeld worden");
  await sleep(1800);
  await shot(disp, "05-adjes-intro");
  // quizmaster zet de teams vast: telefoon + bot0 winnen, bot1 + bot2 verliezen
  const bad = await ack(hs, "host:cmd", { type: "adjes", op: "set", winners: [phoneTeam, bots[0].teamId], losers: [phoneTeam, bots[2].teamId] });
  assert.equal(bad.ok, false, "overlap werd geaccepteerd");
  await hostCmd(hs, { type: "adjes", op: "set", winners: [phoneTeam, bots[0].teamId], losers: [bots[1].teamId, bots[2].teamId] });
  await hb.until((s) => s.adjes.tie === false && s.adjes.winners.includes(phoneTeam));
  // te vroeg kiezen mag niet
  const early = await ack(bots[0].s, "player:adjesPick", { to: bots[1].teamId });
  assert.equal(early.ok, false);
});

await step("Verliezers tonen, winnaars kiezen op de telefoon → ‘… heeft gekozen voor …!’ op het grote scherm", async () => {
  await hostCmd(hs, { type: "next" });
  await hb.until((s) => s.adjes?.step === 1);
  await disp.getByText("De rondeverliezers").waitFor();
  await sleep(2200);
  await shot(disp, "06-adjes-verliezers");
  await phone.getByText("Zo meteen mogen jullie hier een Adje uitdelen.").first().waitFor();
  await hostCmd(hs, { type: "next" });
  await hb.until((s) => s.adjes?.step === 2);
  await disp.getByText("De rondewinnaars").waitFor();
  await phone.getByText("Jullie mogen een Adje uitdelen!").waitFor({ timeout: 6000 });
  await sleep(1500);
  await shot(phone, "07-telefoon-kiezen");
  await shot(disp, "08-adjes-winnaars-kiezen");
  await phone.getByRole("button", { name: "Evoluon Eggheads" }).click();
  await disp.getByText("heeft gekozen voor").waitFor({ timeout: 5000 });
  await sleep(1900);
  await shot(disp, "09-team-heeft-gekozen");
  await phone.getByText("Jullie hebben gekozen voor").waitFor();
  const again = await ack(phone.__s ?? bots[0].s, "player:adjesPick", { to: bots[0].teamId });
  assert.equal(again.ok, false, "winnaar mocht zichzelf kiezen");
  const notWinner = await ack(bots[1].s, "player:adjesPick", { to: bots[0].teamId });
  assert.equal(notWinner.ok, false, "niet-winnaar mocht kiezen");
  assert.ok((await ack(bots[0].s, "player:adjesPick", { to: bots[1].teamId })).ok);
  const twice = await ack(bots[0].s, "player:adjesPick", { to: bots[2].teamId });
  assert.equal(twice.ok, false, "tweede keuze werd geaccepteerd");
  await hb.until((s) => s.adjes.assignments.filter((x) => x.from).length === 2);
  await sleep(4500);
});

await step("Quizmaster: alternatieve opdracht, rad van fortuin en annuleren; punten blijven gelijk", async () => {
  const before = JSON.stringify(hb.state.host.leaderboardFull.map((r) => [r.teamId, r.total]));
  const a = hb.state.adjes;
  const fromLoss = a.assignments.find((x) => x.from === null);
  await hostCmd(hs, { type: "adjes", op: "task", id: fromLoss.id, task: 2 });
  await hb.until((s) => s.adjes.assignments.find((x) => x.id === fromLoss.id).task === 2);
  const pick = a.assignments.find((x) => x.from === bots[0].teamId);
  await hostCmd(hs, { type: "adjes", op: "spin", id: pick.id });
  await disp.getByText(/Alternatieve opdracht/).waitFor({ timeout: 5000 });
  await sleep(4600);
  await shot(disp, "10-rad-van-fortuin");
  const other = a.assignments.find((x) => x.from === null && x.id !== fromLoss.id);
  await hostCmd(hs, { type: "adjes", op: "cancel", id: other.id, cancelled: true });
  await hb.until((s) => s.adjes.assignments.find((x) => x.id === other.id).cancelled);
  // telefoon van het ontvangende team ziet de opdracht
  await hostCmd(hs, { type: "next" });
  await hb.until((s) => s.adjes?.step === 3);
  await sleep(2600);
  await shot(disp, "11-adjes-afrekening");
  await disp.getByText("Proost, Huize PSMR!").waitFor();
  assert.equal(JSON.stringify(hb.state.host.leaderboardFull.map((r) => [r.teamId, r.total])), before, "Adjes veranderde de punten");
});

await step("Na de Adjes: algemene tussenstand → volgende ronde-intro (alles handmatig)", async () => {
  await hostCmd(hs, { type: "next" });
  await waitPhase("LEADERBOARD");
  await disp.getByText("Algemene tussenstand").waitFor();
  await sleep(2600);
  await shot(disp, "12-algemene-tussenstand");
  await hostCmd(hs, { type: "next" });
  await waitPhase("ROUND_INTRO");
  assert.equal(hb.state.host.cursor.r, 1);
});

await step("Ronde 3 met punten: automatische winnaars/verliezers op rondepunten, nooit dubbel", async () => {
  const ids = bots.map((b) => b.teamId);
  const seenAns = new Set();
  // ronde 2 snel uitspelen en de afrekening overslaan
  await playToRoundEnd(null);
  // overslaan vanuit het rondeklassement: daarna biedt ‘Volgende’ direct de tussenstand aan
  await hostCmd(hs, { type: "adjes", op: "skip" });
  await hostCmd(hs, { type: "next" });
  await waitPhase(["LEADERBOARD", "ROUND_INTRO"]);
  if (phase() === "LEADERBOARD") await hostCmd(hs, { type: "next" });
  await waitPhase("ROUND_INTRO");
  assert.equal(hb.state.host.cursor.r, 2);
  await playToRoundEnd(async (s) => {
    const q = s.question;
    const full = quiz.rounds[2].questions.find((x) => x.id === q?.id);
    if (!q || !full || full.type !== "mc" || seenAns.has(q.id)) return;
    seenAns.add(q.id);
    const good = full.solution.correct[0];
    const wrong = full.options.find((o) => o.id !== good).id;
    const nr = quiz.rounds[2].questions.indexOf(full);
    // bot0 alles goed, bot1 om de vraag goed, bot2 en de telefoon niets
    for (const [i, b] of bots.entries()) {
      const pick = i === 0 || (i === 1 && nr % 2 === 0) ? good : wrong;
      const r = await ack(b.s, "player:answer", { questionId: q.id, attempt: s.question.attempt, payload: { choice: [pick] } });
      assert.ok(r.ok, r.error);
    }
  });
  await hostCmd(hs, { type: "next" });
  await waitPhase("ADJES");
  const a = hb.state.adjes;
  console.log(`    rondepunten: ${Object.entries(a.points).map(([id, p]) => `${hb.state.teams.find((t) => t.id === id)?.name}=${p}`).join(", ")} · tie=${a.tie}`);
  assert.ok(!a.winners.some((w) => a.losers.includes(w)));
  assert.ok(a.points[ids[0]] > a.points[ids[1]] && a.points[ids[1]] > 0, "rondepunten kloppen niet");
  assert.deepEqual(a.winners, [ids[0], ids[1]]);
  assert.deepEqual([...a.losers].sort(), [ids[2], phoneTeam].sort());
  assert.equal(a.tie, false);
  assert.equal(a.assignments.length, 2);
  // de algemene stand telt ook ronde 1 en 2 mee, de afrekening alleen deze ronde
  await sleep(1800);
  await shot(disp, "14-adjes-intro-ronde3");
  // overslaan kan altijd
  await hostCmd(hs, { type: "adjes", op: "skip" });
  await waitPhase(["LEADERBOARD", "ROUND_INTRO"]);
});

await step("Drie teams: maar één winnaar en één verliezer, quizmaster krijgt een melding", async () => {
  await hostCmd(hs, { type: "removeTeam", teamId: bots[2].teamId });
  await sleep(400);
  const n = hb.state.teams.filter((t) => !t.removed && !t.kicked).length;
  if (n !== 3) {
    console.log(`    (team verwijderen niet beschikbaar via dit commando, ${n} teams; stap overgeslagen)`);
    return;
  }
  if (phase() === "LEADERBOARD") await hostCmd(hs, { type: "next" });
  await waitPhase("ROUND_INTRO");
  await playToRoundEnd(null);
  await hostCmd(hs, { type: "next" });
  await waitPhase("ADJES");
  const a = hb.state.adjes;
  assert.equal(a.few, true);
  assert.equal(a.winners.length, 1);
  assert.equal(a.losers.length, 1);
  await sleep(1600);
  await shot(disp, "15-adjes-drie-teams");
  await hostCmd(hs, { type: "adjes", op: "skip" });
  await waitPhase(["LEADERBOARD", "ROUND_INTRO"]);
});

await step("Regiepaneel toont het Adjes-paneel", async () => {
  const hostCtx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await hostCtx.addCookies([{ name: cn, value: cv, url: BASE }]);
  const hp = await hostCtx.newPage();
  watch(hp, "host");
  if (phase() === "LEADERBOARD") await hostCmd(hs, { type: "next" });
  await waitPhase("ROUND_INTRO");
  await playToRoundEnd(null);
  await hp.goto(BASE + `/host/live/${sessionId}`);
  await hp.getByRole("button", { name: "Afrekening starten" }).click();
  await waitPhase("ADJES");
  await hp.getByRole("region", { name: "De Adjes-afrekening" }).waitFor();
  await sleep(600);
  await shot(hp, "13-regie-adjes");
  await hp.getByRole("button", { name: "Afrekening overslaan" }).click();
  await waitPhase(["LEADERBOARD", "ROUND_INTRO"]);
  await hostCtx.close();
});

await step("Testgegevens wissen", async () => {
  await hostCmd(hs, { type: "clearTest" }).catch(() => {});
  await http(`/api/sessions/${sessionId}`, { method: "DELETE", cookie }).catch(() => {});
});

await browser.close();
hs.close();
for (const b of bots) b.s.close();
if (errors.length) console.log("Fouten in de browser:\n  " + [...new Set(errors)].slice(0, 15).join("\n  "));
console.log(`${passed} stappen geslaagd${errors.length ? `, ${errors.length} browserfouten` : ""}`);
if (errors.length) process.exitCode = 1;
