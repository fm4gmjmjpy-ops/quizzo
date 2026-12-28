// Browsertest met Playwright: quizmaster, presentatiescherm en twee telefoons in echte browsers.
// Maakt screenshots in e2e/screenshots/.  Gebruik: node e2e/ui.mjs
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium, devices } from "playwright";
import { BASE, hostLogin, http } from "./lib.mjs";

const OUT = new URL("./screenshots/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const shot = async (page, name) => page.screenshot({ path: OUT + name + ".png" });
const errors = [];
const results = [];
async function step(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`  ✓ ${name}`);
  } catch (e) {
    results.push({ name, ok: false });
    console.log(`  ✗ ${name}\n    ${e.message.split("\n").slice(0, 4).join("\n    ")}`);
    throw e;
  }
}

// zorg voor een account met een voorbeeldquiz
await hostLogin();
const browser = await chromium.launch();
const watch = (page, label) => {
  page.on("pageerror", (e) => errors.push(`${label}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && !/favicon|Failed to load resource/.test(m.text()) && errors.push(`${label} console: ${m.text()}`));
};

const hostCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const host = await hostCtx.newPage();
watch(host, "host");
let sessionId, code, displayKey;

console.log("QUIZZO browsertest");

await step("Homepage laadt met beide knoppen", async () => {
  const p = await (await browser.newContext({ ...devices["iPhone 13"] })).newPage();
  watch(p, "home");
  await p.goto(BASE + "/");
  await p.getByText("Quiz organiseren").waitFor();
  await p.getByText("Meespelen").first().waitFor();
  await shot(p, "01-home-iphone");
  await p.context().close();
});

await step("Quizmaster logt in via het formulier", async () => {
  await host.goto(BASE + "/host/login");
  await host.getByText("Inloggen als quizmaster").waitFor();
  await shot(host, "02-login");
  await host.getByLabel("E-mailadres").fill("test@quizzo.local");
  await host.getByLabel("Wachtwoord").fill("geheim123");
  await host.getByRole("button", { name: "Inloggen", exact: true }).click();
  await host.waitForURL(/\/host$/);
  await host.getByText("Je quizzen").waitFor();
});

let demoId;
await step("Dashboard toont de voorbeeldquiz", async () => {
  const card = host.locator("article", { hasText: "Voorbeeld" }).first();
  await card.waitFor();
  await shot(host, "03-dashboard");
  const href = await card.locator("a").first().getAttribute("href");
  demoId = href.split("/").pop();
});

await step("Editor opent, autosave werkt en het voorbeeld rendert", async () => {
  await host.goto(BASE + `/host/quiz/${demoId}`);
  await host.getByText("Voorbeeld op het grote scherm").waitFor();
  await shot(host, "04-editor-mc");
  // vraag tekst aanpassen en wachten op 'Opgeslagen'
  const ta = host.getByPlaceholder("Typ hier je vraag…");
  const old = await ta.inputValue();
  await ta.fill(old + " ");
  await host.getByText("Opslaan…").waitFor({ timeout: 3000 }).catch(() => {});
  await host.getByText("Opgeslagen").waitFor({ timeout: 8000 });
  await ta.fill(old);
  await host.getByText("Opgeslagen").waitFor({ timeout: 8000 });
  // antwoord-voorbeeld
  await host.getByRole("button", { name: "Antwoord", exact: true }).click();
  await host.waitForTimeout(400);
  await shot(host, "05-editor-reveal-preview");
  // instellingen en controle
  await host.getByRole("button", { name: "Quizinstellingen", exact: true }).click();
  await host.getByText("Spelverloop").waitFor();
  await shot(host, "06-editor-settings");
  await host.getByRole("button", { name: /Overzicht en controle/ }).click();
  await host.getByText("Geschatte duur").waitFor();
  await shot(host, "07-editor-overview");
  // vraagtype-kiezer
  await host.getByRole("button", { name: "Vraag toevoegen" }).first().click();
  await host.getByText("Welk soort vraag?").waitFor();
  await shot(host, "08-editor-add-question");
  await host.keyboard.press("Escape");
});

await step("Live sessie starten vanuit de editor", async () => {
  await host.getByRole("button", { name: "Live starten", exact: true }).click();
  await host.waitForURL(/\/host\/live\//, { timeout: 15000 });
  sessionId = host.url().split("/").pop();
  const info = await http(`/api/sessions/${sessionId}`, { cookie: (await hostCtx.cookies()).map((c) => `${c.name}=${c.value}`).join("; ") });
  code = info.data.code;
  displayKey = info.data.displayKey;
  await host.getByRole("button", { name: /Quiz starten/ }).waitFor();
  await shot(host, "09-live-lobby");
});

const dispCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const display = await dispCtx.newPage();
watch(display, "display");
await step("Presentatiescherm (1920×1080) toont lobby met QR en code", async () => {
  await display.goto(BASE + `/display/${code}?k=${displayKey}`);
  await display.getByRole("button", { name: /Presentatie starten/ }).click();
  await display.getByText("Scan de QR-code om mee te spelen").waitFor();
  await display.waitForTimeout(800);
  await shot(display, "10-display-lobby-empty");
  await host.getByText("Scherm", { exact: true }).waitFor({ timeout: 8000 });
});

const phones = [];
await step("Twee telefoons (iPhone en Android) doen mee", async () => {
  for (const [dev, name, avatar] of [
    ["iPhone 13", "De Kenners", "crown"],
    ["Pixel 7", "Quizbeesten", "cat"],
  ]) {
    const ctx = await browser.newContext({ ...devices[dev] });
    const p = await ctx.newPage();
    watch(p, name);
    await p.goto(BASE + `/join/${code}`);
    await p.getByPlaceholder("Bijv. De Kenners").fill(name);
    await p.getByRole("button", { name: avatar, exact: true }).click();
    if (!phones.length) await shot(p, "11-phone-join");
    await p.getByRole("button", { name: "Deelnemen", exact: true }).click();
    await p.getByText("Je bent verbonden!").waitFor({ timeout: 8000 });
    phones.push(p);
  }
  await shot(phones[0], "12-phone-waiting-iphone");
  await shot(phones[1], "12-phone-waiting-android");
  await display.getByText("Quizbeesten").waitFor();
  await display.waitForTimeout(700);
  await shot(display, "13-display-lobby-teams");
  await host.getByText("De Kenners").first().waitFor();
});

const next = async () => {
  await host.keyboard.press("ArrowRight");
  await host.waitForTimeout(350);
};

await step("Quiz starten met sneltoetsen; eerste vraag op scherm en telefoon", async () => {
  await host.locator("body").click({ position: { x: 5, y: 300 } });
  await next(); // intro
  await display.waitForTimeout(1200);
  await shot(display, "14-display-intro");
  await next(); // teams
  await display.waitForTimeout(1500);
  await shot(display, "15-display-parade");
  await next(); // ronde
  await display.waitForTimeout(1200);
  await shot(display, "16-display-round-intro");
  await next(); // vraag 1
  await display.getByText(/Canberra/).first().waitFor({ timeout: 8000 });
  await display.waitForTimeout(800);
  await shot(display, "17-display-question-preview");
  await shot(host, "18-live-question-preview");
});

await step("Timer starten (spatie), telefoons beantwoorden via de knoppen", async () => {
  await host.keyboard.press(" ");
  await phones[0].getByRole("button", { name: /Canberra/ }).waitFor({ timeout: 10000 });
  await display.waitForTimeout(600);
  await shot(display, "19-display-question-active");
  await shot(phones[0], "20-phone-mc-iphone");
  await phones[0].getByRole("button", { name: /Canberra/ }).click();
  await phones[1].getByRole("button", { name: /Sydney/ }).click();
  await phones[0].getByText("Antwoord ontvangen!").waitFor();
  await shot(phones[0], "21-phone-answer-received");
  await display.getByText("2/2").first().waitFor({ timeout: 5000 }).catch(() => {});
  await shot(host, "22-live-question-active");
});

await step("Antwoorden sluiten, onthullen met R; telefoons tonen goed/fout", async () => {
  await host.getByRole("button", { name: "Antwoorden sluiten", exact: true }).click();
  await display.getByText("Tijd is om!").waitFor({ timeout: 5000 });
  await shot(display, "23-display-time-up");
  await host.locator("body").click({ position: { x: 5, y: 300 } });
  await host.keyboard.press("r");
  await display.waitForTimeout(1500);
  await shot(display, "24-display-reveal");
  await phones[0].getByText(/Goed|goed/).first().waitFor({ timeout: 5000 });
  await phones[0].waitForTimeout(600);
  await shot(phones[0], "25-phone-correct");
  await shot(phones[1], "26-phone-wrong");
  await host.getByRole("button", { name: "Verdeling", exact: true }).click();
  await display.waitForTimeout(1200);
  await shot(display, "27-display-distribution");
});

await step("Open vraag: telefoon typt antwoord, quizmaster beoordeelt", async () => {
  await next(); // vraag 2
  await host.keyboard.press(" ");
  const input = phones[0].getByRole("textbox");
  await input.waitFor({ timeout: 10000 });
  await input.fill("washington");
  await shot(phones[0], "28-phone-open-input");
  await phones[0].getByRole("button", { name: /Insturen/ }).click();
  const input2 = phones[1].getByRole("textbox");
  await input2.fill("George Washingtn");
  await phones[1].getByRole("button", { name: /Insturen/ }).click();
  await phones[1].getByText("Antwoord ontvangen!").waitFor();
  await host.getByRole("button", { name: "Antwoorden sluiten", exact: true }).click();
  await host.getByText("te beoordelen").first().waitFor({ timeout: 5000 });
  await shot(host, "29-live-review");
  await host.getByRole("button", { name: /^Goedkeuren/ }).first().click();
  await host.waitForTimeout(500);
  await host.locator("body").click({ position: { x: 5, y: 300 } });
  await host.keyboard.press("r");
  await display.waitForTimeout(1200);
  await host.getByRole("button", { name: "Alle antwoorden tonen", exact: true }).click();
  await display.waitForTimeout(1000);
  await shot(display, "30-display-open-reveal");
});

await step("Tussenstand (S) op scherm en telefoon", async () => {
  await host.keyboard.press("s");
  await display.waitForTimeout(2600);
  await shot(display, "31-display-leaderboard");
  await shot(phones[0], "32-phone-leaderboard");
  await host.keyboard.press("Escape");
  await host.waitForTimeout(400);
});

await step("Pauzescherm met aftelklok en QR", async () => {
  await host.getByRole("button", { name: "Pauze", exact: true }).click();
  await host.getByRole("button", { name: "Pauze starten", exact: true }).click();
  await display.waitForTimeout(1200);
  await shot(display, "33-display-break");
  await host.keyboard.press("Escape");
  await host.waitForTimeout(400);
});

await step("Telefoon ververst midden in de quiz en is meteen terug", async () => {
  await phones[1].reload();
  await phones[1].getByText("Quizbeesten").first().waitFor({ timeout: 8000 });
});

await step("Finale en podium; winnaar ziet winnaarsscherm", async () => {
  await host.getByRole("button", { name: "Naar finale", exact: true }).click();
  await host.getByRole("button", { name: "Naar de finale", exact: true }).click();
  await display.waitForTimeout(1500);
  await shot(display, "34-display-final-intro");
  const pod = host.getByRole("button", { name: /onthullen|ranglijst/ }).first();
  for (let i = 0; i < 4; i++) {
    if (!(await pod.isVisible().catch(() => false))) break;
    await pod.click();
    await display.waitForTimeout(2200);
    await shot(display, `35-display-podium-${i}`);
  }
  await phones[0].waitForTimeout(500);
  await shot(phones[0], "36-phone-final");
  await shot(phones[1], "36-phone-final-2");
});

await step("Quiz afronden en Wrapped", async () => {
  await host.getByRole("button", { name: "Quiz afronden", exact: true }).click();
  await host.getByRole("button", { name: "Quiz Wrapped tonen" }).first().click();
  await display.waitForTimeout(1500);
  await shot(display, "37-display-wrapped-intro");
  await host.getByRole("button", { name: "Volgende", exact: true }).click();
  await display.waitForTimeout(1500);
  await shot(display, "38-display-wrapped-stat");
});

await step("Uitslagpagina met statistieken", async () => {
  await host.goto(BASE + `/host/results/${sessionId}`);
  await host.getByText("Eindstand").waitFor();
  await host.waitForTimeout(500);
  await shot(host, "39-results");
  const [dl] = await Promise.all([host.waitForEvent("download", { timeout: 20000 }), host.getByRole("button", { name: /Liggend/ }).click()]);
  const path = OUT + "40-wrapped-landscape.png";
  await dl.saveAs(path);
  const [dl2] = await Promise.all([host.waitForEvent("download", { timeout: 20000 }), host.getByRole("button", { name: /Staand/ }).click()]);
  await dl2.saveAs(OUT + "41-wrapped-portrait.png");
});

await step("Geen JavaScript-fouten in de browsers", async () => {
  assert.deepEqual(errors, []);
});

await browser.close();
const c = (await hostCtx.cookies?.().catch(() => [])) ?? [];
void c;
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} stappen geslaagd`);
process.exit(0);
