// Screenshots op verschillende schermformaten (presentatiescherm, regiepaneel, telefoons).
import { mkdirSync } from "node:fs";
import { chromium, devices } from "playwright";
import { ack, BASE, connect, hostCmd, hostLogin, http, joinPlayer, track } from "./lib.mjs";

const OUT = new URL("./screenshots/vp-", import.meta.url).pathname;
mkdirSync(new URL("./screenshots/", import.meta.url).pathname, { recursive: true });
const cookie = await hostLogin();
const quizzes = (await http("/api/quizzes", { cookie })).data.quizzes;
const demo = quizzes.find((q) => q.is_demo) ?? quizzes[0];
const session = (await http("/api/sessions", { method: "POST", cookie, json: { quizId: demo.id, test: true } })).data;
const host = await connect(cookie);
const hbox = track(host);
hbox.state = (await ack(host, "host:hello", { sessionId: session.id })).state;
const names = ["De Kenners", "Quizbeesten", "Brainstorm", "Team Tafel 7", "De Weetjes", "Slimme Gasten", "Pubvrienden", "Nerds United", "De Gokkers", "Last Minute", "Zonder Naam", "Café Kampioenen", "De Uitblinkers", "Kwis Kwis", "Hersenkrakers", "Tafel Twaalf"];
const bots = [];
for (const [i, n] of names.entries()) bots.push(await joinPlayer(session.code, n, ["rocket", "crown", "flame", "zap", "star", "ghost", "fatbike", "frikandelbroodje", "lichttoren", "fiets", "discobal", "worstenbroodje", "bierglas", "pizza", "music", "trophy"][i]));

const browser = await chromium.launch();
const displayUrl = `${BASE}/display/${session.code}?k=${session.displayKey}`;
async function displayShot(w, h, name) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const p = await ctx.newPage();
  await p.goto(displayUrl);
  await p.getByRole("button", { name: /Doorgaan zonder geluid/ }).click();
  await p.waitForTimeout(1400);
  await p.screenshot({ path: `${OUT}${name}.png` });
  await ctx.close();
}

await displayShot(3840, 2160, "display-4k-lobby");
await displayShot(1280, 720, "display-720p-lobby");
await displayShot(1024, 1366, "display-tablet-portrait-lobby");

for (let i = 0; i < 4; i++) await hostCmd(host, { type: "next" });
await hostCmd(host, { type: "startTimer" });
await bots[0].box.until((s) => s.phase === "QUESTION_ACTIVE", 8000);
for (const b of bots.slice(0, 9)) await ack(b.s, "player:answer", { questionId: b.box.state.question.id, attempt: 1, payload: { choice: [b.box.state.question.options[1].id] } });
await displayShot(3840, 2160, "display-4k-question");
await displayShot(1280, 720, "display-720p-question");
await displayShot(1366, 768, "display-1366-question");

// telefoon: klein scherm
for (const [dev, name] of [["iPhone SE", "phone-se-question"], ["Galaxy S9+", "phone-galaxy-question"], ["iPad Mini", "tablet-question"]]) {
  const ctx = await browser.newContext({ ...devices[dev] });
  await ctx.addInitScript(([code, saved]) => localStorage.setItem(`qz:team:${code}`, saved), [session.code, JSON.stringify({ token: bots[12].token, teamId: bots[12].teamId, name: names[12] })]);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/join/${session.code}`);
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${OUT}${name}.png` });
  await ctx.close();
}

// regiepaneel op een telefoon en op een kleine laptop
const cookieVal = cookie.split("=");
for (const [opts, name] of [[{ ...devices["iPhone 13"] }, "host-live-iphone"], [{ viewport: { width: 1280, height: 800 } }, "host-live-1280"], [{ ...devices["iPad Pro 11"] }, "host-live-ipad"]]) {
  const ctx = await browser.newContext(opts);
  await ctx.addCookies([{ name: cookieVal[0], value: cookieVal.slice(1).join("="), url: BASE }]);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/host/live/${session.id}`);
  await p.getByText("Correct antwoord").waitFor({ timeout: 10000 });
  await p.waitForTimeout(800);
  await p.screenshot({ path: `${OUT}${name}.png`, fullPage: name.includes("iphone") });
  await ctx.close();
}
// editor en dashboard op telefoon
{
  const ctx = await browser.newContext({ ...devices["iPhone 13"] });
  await ctx.addCookies([{ name: cookieVal[0], value: cookieVal.slice(1).join("="), url: BASE }]);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/host`);
  await p.getByText("Je quizzen").waitFor();
  await p.screenshot({ path: `${OUT}host-dashboard-iphone.png` });
  await p.goto(`${BASE}/host/quiz/${demo.id}`);
  await p.getByText("Rondes en vragen").waitFor();
  await p.waitForTimeout(600);
  await p.screenshot({ path: `${OUT}host-editor-iphone.png` });
  await ctx.close();
}
await hostCmd(host, { type: "close" });
await hostCmd(host, { type: "reveal" });
await hostCmd(host, { type: "leaderboard", mode: "top10" });
await displayShot(1920, 1080, "display-leaderboard-16");

await browser.close();
for (const b of bots) b.s.close();
host.close();
await http(`/api/sessions/${session.id}`, { method: "DELETE", cookie });
console.log("Screenshots klaar");
process.exit(0);
