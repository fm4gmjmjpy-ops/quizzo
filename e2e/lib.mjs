// Gedeelde helpers voor de end-to-end tests (API + realtime)
import { io } from "socket.io-client";

export const BASE = process.env.E2E_BASE ?? "http://localhost:3100";

export async function http(path, { method = "GET", json, cookie, form } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { ...(json ? { "content-type": "application/json" } : {}), ...(cookie ? { cookie } : {}) },
    body: json ? JSON.stringify(json) : form,
    redirect: "manual",
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data, headers: res.headers };
}

/** Maak (of log in als) testquizmaster en geef de cookie terug */
export async function hostLogin(email = "test@quizzo.local", password = "geheim123") {
  let r = await http("/api/auth/login", { method: "POST", json: { email, password } });
  if (r.status !== 200) r = await http("/api/auth/register", { method: "POST", json: { name: "Test Quizmaster", email, password, code: process.env.HOST_SIGNUP_CODE } });
  if (r.status !== 200) throw new Error("Inloggen mislukt: " + JSON.stringify(r.data));
  const cookie = r.headers.get("set-cookie").split(";")[0];
  return cookie;
}

export function connect(cookie) {
  return new Promise((resolve, reject) => {
    const s = io(BASE, { path: "/rt", transports: ["websocket"], extraHeaders: cookie ? { cookie } : {}, reconnection: false, forceNew: true });
    s.once("connect", () => resolve(s));
    s.once("connect_error", reject);
    s.on("probe", (_t, ack) => typeof ack === "function" && ack());
  });
}

export function ack(s, event, payload, timeout = 8000) {
  return new Promise((resolve) => s.timeout(timeout).emit(event, payload, (err, res) => resolve(err ? { ok: false, error: "timeout" } : res)));
}

/** Houdt de laatste status bij die een socket ontving */
export function track(s) {
  const box = { state: null, waiters: [] };
  s.on("state", (st) => {
    if (box.state && st.version < box.state.version) return;
    box.state = st;
    box.waiters = box.waiters.filter((w) => {
      if (w.pred(st)) {
        w.resolve(st);
        return false;
      }
      return true;
    });
  });
  box.until = (pred, ms = 8000) =>
    new Promise((resolve, reject) => {
      if (box.state && pred(box.state)) return resolve(box.state);
      const w = { pred, resolve };
      box.waiters.push(w);
      setTimeout(() => {
        if (box.waiters.includes(w)) reject(new Error("Wachten duurde te lang. Laatste fase: " + box.state?.phase));
      }, ms);
    });
  return box;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function hostCmd(s, cmd, force = true) {
  let r = await ack(s, "host:cmd", cmd);
  if (!r.ok && r.confirm && force) r = await ack(s, "host:cmd", { ...cmd, force: true });
  if (!r.ok) throw new Error(`Commando ${cmd.type} mislukt: ${r.error}`);
  return r;
}

export async function joinPlayer(code, name, avatar = "rocket") {
  const s = await connect();
  const r = await ack(s, "player:join", { code, name, avatar });
  if (!r.ok) throw new Error(`Aanmelden ${name} mislukt: ${r.error}`);
  const box = track(s);
  if (r.state) box.state = r.state;
  return { s, box, token: r.token, teamId: r.teamId ?? r.state?.me?.teamId, recovery: r.recoveryCode ?? r.state?.me?.recoveryCode };
}
