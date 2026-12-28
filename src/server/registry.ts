import type { Server as IOServer } from "socket.io";
import { q1 } from "./db";
import { GameEngine } from "./engine/engine";

declare global {
  // eslint-disable-next-line no-var
  var __quizzoEngines: Map<string, Promise<GameEngine | null>> | undefined;
  // eslint-disable-next-line no-var
  var __quizzoIO: IOServer | undefined;
}

const engines = (globalThis.__quizzoEngines ??= new Map());

export function setIO(io: IOServer) {
  globalThis.__quizzoIO = io;
}

export async function getEngine(sessionId: string): Promise<GameEngine | null> {
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return null;
  let p = engines.get(sessionId);
  if (!p) {
    p = GameEngine.load(sessionId, globalThis.__quizzoIO ?? null).catch((e) => {
      console.error("[registry] laden mislukt", e);
      engines.delete(sessionId);
      return null;
    });
    engines.set(sessionId, p);
  }
  const e = await p;
  if (!e) engines.delete(sessionId);
  return e;
}

/** Zoek een spelsessie op spelcode: live sessies, of recent afgeronde (12 uur) */
export async function findSessionIdByCode(code: string): Promise<string | null> {
  if (!/^\d{6}$/.test(code)) return null;
  const row = await q1<{ id: string }>(
    `SELECT id FROM sessions WHERE code = $1 AND (status = 'live' OR (status = 'finished' AND finished_at > now() - interval '12 hours'))
     ORDER BY (status = 'live') DESC, created_at DESC LIMIT 1`,
    [code],
  );
  return row?.id ?? null;
}

export function evictEngine(sessionId: string) {
  const p = engines.get(sessionId);
  engines.delete(sessionId);
  void p?.then((e: GameEngine | null) => e?.dispose());
}

export async function liveEngines() {
  return Promise.all([...engines.values()]);
}
