"use client";

import { io, type Socket } from "socket.io-client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

let socket: Socket | null = null;

/* -------- klok-synchronisatie met de server -------- */
const clock = { offset: 0, rtt: Infinity, listeners: new Set<() => void>() };

export function serverNow() {
  return Date.now() + clock.offset;
}

async function syncClock(s: Socket) {
  const samples: { offset: number; rtt: number }[] = [];
  for (let i = 0; i < 5; i++) {
    const t0 = Date.now();
    const res = await new Promise<{ t0: number; now: number } | null>((resolve) => {
      s.timeout(3000).emit("time", t0, (err: unknown, r: { t0: number; now: number }) => resolve(err ? null : r));
    });
    const t1 = Date.now();
    if (res) samples.push({ rtt: t1 - t0, offset: res.now - (t0 + t1) / 2 });
    await new Promise((r) => setTimeout(r, 80));
  }
  if (!samples.length) return;
  samples.sort((a, b) => a.rtt - b.rtt);
  const best = samples[0];
  // alleen bijwerken als de meting beter is of de vorige oud is
  clock.offset = best.offset;
  clock.rtt = best.rtt;
  clock.listeners.forEach((l) => l());
}

export function getSocket(): Socket {
  if (!socket) {
    socket = io({ path: "/rt", transports: ["websocket", "polling"], reconnection: true, reconnectionDelay: 500, reconnectionDelayMax: 4000, timeout: 8000 });
    socket.on("connect", () => void syncClock(socket!));
    socket.on("probe", (_t0: number, ack: () => void) => typeof ack === "function" && ack());
    setInterval(() => socket?.connected && void syncClock(socket), 30_000);
  }
  return socket;
}

export function emitAck<T = any>(event: string, payload?: unknown, timeoutMs = 8000): Promise<T & { ok: boolean; error?: string; confirm?: string }> {
  const s = getSocket();
  return new Promise((resolve) => {
    if (!s.connected) {
      resolve({ ok: false, error: "Geen verbinding met de server. We proberen opnieuw te verbinden…" } as any);
      return;
    }
    s.timeout(timeoutMs).emit(event, payload, (err: unknown, res: any) => {
      if (err) resolve({ ok: false, error: "De server reageert niet. Controleer je internetverbinding." } as any);
      else resolve(res);
    });
  });
}

export type ConnStatus = "connecting" | "online" | "offline";

/**
 * Verbindt met de realtime server, voert bij iedere (her)verbinding de 'hello' opnieuw uit
 * en houdt de nieuwste status bij.
 */
export function useRealtime<S extends { version: number }>(hello: () => Promise<{ ok: boolean; state?: S; error?: string; [k: string]: any }>, deps: unknown[]) {
  const [state, setState] = useState<S | null>(null);
  const [status, setStatus] = useState<ConnStatus>("connecting");
  const [error, setError] = useState<string | null>(null);
  const [helloResult, setHelloResult] = useState<any>(null);
  const helloRef = useRef(hello);
  helloRef.current = hello;
  const versionRef = useRef(-1);

  const apply = useCallback((s: S) => {
    // negeer verouderde updates
    if (s.version < versionRef.current) return;
    versionRef.current = s.version;
    setState(s);
  }, []);

  useEffect(() => {
    const s = getSocket();
    let alive = true;
    const run = async () => {
      const res = await helloRef.current();
      if (!alive) return;
      setHelloResult(res);
      if (res.ok && res.state) {
        versionRef.current = -1;
        apply(res.state);
        setError(null);
        setStatus("online");
      } else {
        setError(res.error ?? "Verbinden mislukt.");
        setStatus(s.connected ? "online" : "offline");
      }
    };
    const onConnect = () => void run();
    const onDisconnect = () => setStatus("offline");
    const onState = (st: S) => apply(st);
    s.on("connect", onConnect);
    s.on("disconnect", onDisconnect);
    s.on("state", onState);
    if (s.connected) void run();
    const onVis = () => {
      if (document.visibilityState === "visible") {
        if (!s.connected) s.connect();
        else void run();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("online", onVis);
    return () => {
      alive = false;
      s.off("connect", onConnect);
      s.off("disconnect", onDisconnect);
      s.off("state", onState);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("online", onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { state, status, error, helloResult, setError, reload: () => helloRef.current().then((r) => r.ok && r.state && apply(r.state)) };
}

/* -------- tijd -------- */

export function useClockOffset() {
  return useSyncExternalStore(
    (cb) => {
      clock.listeners.add(cb);
      return () => clock.listeners.delete(cb);
    },
    () => clock.offset,
    () => 0,
  );
}

/** Rerender met een vaste frequentie en geef de servertijd terug */
export function useServerTime(active = true, fps = 10) {
  const [now, setNow] = useState(() => serverNow());
  useClockOffset();
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let last = 0;
    const loop = (t: number) => {
      if (t - last > 1000 / fps) {
        last = t;
        setNow(serverNow());
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [active, fps]);
  return now;
}

export interface TimerLike {
  durationMs: number | null;
  endsAt: number | null;
  remainingMs: number | null;
  running: boolean;
  startedAt: number | null;
}

export function remainingOf(t: TimerLike | null | undefined, now: number): number | null {
  if (!t || t.durationMs === null) return null;
  if (t.running && t.endsAt) return Math.max(0, t.endsAt - now);
  return Math.max(0, t.remainingMs ?? t.durationMs);
}

export function elapsedActive(t: TimerLike | null | undefined, now: number): number {
  if (!t || !t.startedAt) return 0;
  if (t.durationMs !== null) {
    const rem = remainingOf(t, now) ?? 0;
    return Math.max(0, t.durationMs - rem);
  }
  return t.running ? now - t.startedAt : 0;
}
