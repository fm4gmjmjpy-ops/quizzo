import type { Server as IOServer, Socket } from "socket.io";
import { z } from "zod";
import { AVATARS } from "@/shared/quiz";
import { parseCookies, verifyHostToken, AUTH_COOKIE, rateLimit } from "./auth";
import { findSessionIdByCode, getEngine } from "./registry";
import { CommandError, type GameEngine } from "./engine/engine";
import { storeMedia, UploadError } from "./media";

type Ack = (res: any) => void;

function safeAck(ack: unknown): Ack {
  return typeof ack === "function" ? (ack as Ack) : () => {};
}

function errMsg(e: unknown) {
  if (e instanceof CommandError) return { ok: false, error: e.message, confirm: e.confirm };
  if (e instanceof UploadError) return { ok: false, error: e.message };
  if (e instanceof z.ZodError) return { ok: false, error: "Ongeldige invoer." };
  console.error("[socket]", e);
  return { ok: false, error: "Er ging iets mis op de server. Probeer het opnieuw." };
}

function baseUrlFrom(socket: Socket) {
  if (process.env.PUBLIC_BASE_URL) return process.env.PUBLIC_BASE_URL.replace(/\/$/, "");
  const h = socket.handshake.headers;
  const proto = (h["x-forwarded-proto"] as string)?.split(",")[0] || (socket.handshake.secure ? "https" : "http");
  const host = (h["x-forwarded-host"] as string) || h.host;
  return `${proto}://${host}`;
}

interface SocketData {
  role?: "host" | "display" | "player";
  sessionId?: string;
  teamId?: string;
  hostId?: string;
  bucket?: { tokens: number; at: number };
}

/** token bucket per socket tegen spam */
function allow(socket: Socket, cost = 1) {
  const d = socket.data as SocketData;
  const now = Date.now();
  const b = (d.bucket ??= { tokens: 30, at: now });
  b.tokens = Math.min(30, b.tokens + ((now - b.at) / 1000) * 8);
  b.at = now;
  if (b.tokens < cost) return false;
  b.tokens -= cost;
  return true;
}

export function attachSocketHandlers(io: IOServer) {
  // RTT-metingen voor eerlijke buzzer-registratie
  setInterval(() => {
    for (const [id, s] of io.of("/").sockets) {
      const d = s.data as SocketData;
      if (d.role !== "player" || !d.sessionId) continue;
      const t0 = Date.now();
      s.timeout(4000).emit("probe", t0, (err: unknown) => {
        if (err) return;
        void getEngine(d.sessionId!).then((e) => e?.rtt.set(id, Date.now() - t0));
      });
    }
  }, 8000).unref();

  io.on("connection", (socket) => {
    const data = socket.data as SocketData;

    socket.on("time", (t0: number, ack: unknown) => safeAck(ack)({ t0, now: Date.now() }));


    const withEngine = async (fn: (e: GameEngine) => Promise<any> | any, ack: Ack) => {
      try {
        if (!data.sessionId) throw new CommandError("Niet verbonden met een quiz.");
        const e = await getEngine(data.sessionId);
        if (!e) throw new CommandError("Deze quiz bestaat niet meer.");
        const result = await fn(e);
        ack({ ok: true, ...(result && typeof result === "object" ? result : { result }) });
      } catch (err) {
        ack(errMsg(err));
      }
    };

    /* ---------------- quizmaster ---------------- */

    socket.on("host:hello", async (msg: { sessionId: string }, ackRaw: unknown) => {
      const ack = safeAck(ackRaw);
      try {
        const cookies = parseCookies(socket.handshake.headers.cookie);
        const host = await verifyHostToken(cookies[AUTH_COOKIE]);
        if (!host) return ack({ ok: false, error: "Log opnieuw in als quizmaster.", auth: true });
        const e = await getEngine(String(msg?.sessionId ?? ""));
        if (!e || e.hostId !== host.id) return ack({ ok: false, error: "Deze spelsessie is niet gevonden." });
        data.role = "host";
        data.sessionId = e.id;
        data.hostId = host.id;
        e.baseUrl = baseUrlFrom(socket);
        e.hostSockets.add(socket.id);
        socket.join(`s:${e.id}:host`);
        ack({ ok: true, state: e.hostView() });
      } catch (err) {
        ack(errMsg(err));
      }
    });

    socket.on("host:cmd", (msg: any, ackRaw: unknown) => {
      const ack = safeAck(ackRaw);
      if (data.role !== "host") return ack({ ok: false, error: "Geen toegang." });
      void withEngine(async (e) => runHostCommand(e, msg ?? {}), ack);
    });

    /* ---------------- presentatiescherm ---------------- */

    socket.on("display:hello", async (msg: { code: string; key: string }, ackRaw: unknown) => {
      const ack = safeAck(ackRaw);
      try {
        const sid = await findSessionIdByCode(String(msg?.code ?? ""));
        const e = sid ? await getEngine(sid) : null;
        if (!e) return ack({ ok: false, error: "Er is geen quiz met deze spelcode." });
        if (String(msg?.key ?? "") !== e.displayKey) return ack({ ok: false, error: "Deze presentatielink is ongeldig. Open het presentatiescherm via de quizmasteromgeving." });
        data.role = "display";
        data.sessionId = e.id;
        if (!e.baseUrl) e.baseUrl = baseUrlFrom(socket);
        socket.join(`s:${e.id}:display`);
        e.displayConnected(socket.id);
        // bediening vanaf het presentatiescherm: alleen als de eigen quizmaster in deze browser is ingelogd
        const host = await verifyHostToken(parseCookies(socket.handshake.headers.cookie)[AUTH_COOKIE]).catch(() => null);
        data.hostId = host && host.id === e.hostId ? host.id : undefined;
        ack({ ok: true, state: e.publicView(), canControl: !!data.hostId });
      } catch (err) {
        ack(errMsg(err));
      }
    });

    socket.on("display:cmd", (msg: any, ackRaw: unknown) => {
      const ack = safeAck(ackRaw);
      if (data.role !== "display" || !data.hostId) return ack({ ok: false, error: "Log in als quizmaster in deze browser om vanaf het scherm te bedienen." });
      if (!allow(socket)) return ack({ ok: false, error: "Rustig aan." });
      // dezelfde centrale opdrachten als het regiepaneel: één gedeelde spelstatus
      void withEngine(async (e) => {
        if (e.hostId !== data.hostId) throw new CommandError("Geen toegang.");
        return runHostCommand(e, msg ?? {});
      }, ack);
    });

    socket.on("display:status", (msg: any) => {
      if (data.role !== "display" || !data.sessionId) return;
      void getEngine(data.sessionId).then((e) => e?.displayStatus(socket.id, msg ?? {}));
    });

    socket.on("display:mediaEnded", (msg: any) => {
      if (data.role !== "display" || !data.sessionId) return;
      void getEngine(data.sessionId).then((e) => e?.mediaEnded(String(msg?.questionId ?? "")));
    });

    /* ---------------- spelers ---------------- */

    socket.on("player:lookup", async (msg: { code: string }, ackRaw: unknown) => {
      const ack = safeAck(ackRaw);
      try {
        const ip = String(socket.handshake.headers["x-forwarded-for"] ?? socket.handshake.address).split(",")[0];
        if (!rateLimit("lookup:" + ip, 300, 60_000)) return ack({ ok: false, error: "Te veel pogingen. Wacht een minuut." });
        const sid = await findSessionIdByCode(String(msg?.code ?? ""));
        const e = sid ? await getEngine(sid) : null;
        if (!e) return ack({ ok: false, error: "Er is geen quiz gevonden met deze code. Controleer de zes cijfers." });
        ack({
          ok: true,
          title: e.snapshot.quiz.title,
          phase: e.state.phase,
          playMode: e.settings.playMode,
          teamPhotos: e.settings.mechanics.teamPhotos,
          locked: e.state.locked,
          started: e.state.phase !== "LOBBY",
          lateJoin: e.settings.allowLateJoin,
          finished: e.state.phase === "FINISHED" || e.state.phase === "WRAPPED",
        });
      } catch (err) {
        ack(errMsg(err));
      }
    });

    const bindPlayer = (e: GameEngine, teamId: string) => {
      if (data.teamId && data.sessionId) {
        socket.leave(`s:${data.sessionId}:team:${data.teamId}`);
        void getEngine(data.sessionId).then((old) => old?.teamDisconnected(data.teamId!));
      }
      data.role = "player";
      data.sessionId = e.id;
      data.teamId = teamId;
      socket.join(`s:${e.id}:team:${teamId}`);
      socket.join(`s:${e.id}:players`);
      if (!e.baseUrl) e.baseUrl = baseUrlFrom(socket);
      e.teamConnected(teamId);
    };

    socket.on("player:join", async (msg: any, ackRaw: unknown) => {
      const ack = safeAck(ackRaw);
      try {
        const ip = String(socket.handshake.headers["x-forwarded-for"] ?? socket.handshake.address).split(",")[0];
        if (!rateLimit("join:" + ip, 250, 60_000)) return ack({ ok: false, error: "Te veel aanmeldingen vanaf dit netwerk. Wacht een minuut." });
        const p = z.object({ code: z.string().regex(/^\d{6}$/), name: z.string().max(60), avatar: z.enum(AVATARS) }).parse(msg);
        const sid = await findSessionIdByCode(p.code);
        const e = sid ? await getEngine(sid) : null;
        if (!e) return ack({ ok: false, error: "Er is geen quiz gevonden met deze code." });
        const res = await e.join(p.name, p.avatar, String(socket.handshake.headers["user-agent"] ?? ""));
        bindPlayer(e, res.teamId);
        ack({ ok: true, ...res, sessionId: e.id, state: e.playerView(res.teamId) });
      } catch (err) {
        ack(errMsg(err));
      }
    });

    socket.on("player:hello", async (msg: any, ackRaw: unknown) => {
      const ack = safeAck(ackRaw);
      try {
        const p = z.object({ code: z.string().regex(/^\d{6}$/), token: z.string().min(10).max(100) }).parse(msg);
        const sid = await findSessionIdByCode(p.code);
        const e = sid ? await getEngine(sid) : null;
        if (!e) return ack({ ok: false, unknown: true, error: "Deze quiz bestaat niet meer." });
        const teamId = e.authTeam(p.token);
        if (!teamId) return ack({ ok: false, unknown: true, error: "Je team is niet (meer) gevonden." });
        bindPlayer(e, teamId);
        ack({ ok: true, teamId, sessionId: e.id, state: e.playerView(teamId) });
      } catch (err) {
        ack(errMsg(err));
      }
    });

    socket.on("player:recover", async (msg: any, ackRaw: unknown) => {
      const ack = safeAck(ackRaw);
      try {
        const ip = String(socket.handshake.headers["x-forwarded-for"] ?? socket.handshake.address).split(",")[0];
        if (!rateLimit("recover:" + ip, 30, 60_000)) return ack({ ok: false, error: "Te veel pogingen. Wacht een minuut." });
        const p = z.object({ code: z.string().regex(/^\d{6}$/), recoveryCode: z.string().min(4).max(12) }).parse(msg);
        const sid = await findSessionIdByCode(p.code);
        const e = sid ? await getEngine(sid) : null;
        if (!e) return ack({ ok: false, error: "Er is geen quiz gevonden met deze code." });
        const res = await e.recover(p.recoveryCode);
        bindPlayer(e, res.teamId);
        ack({ ok: true, ...res, sessionId: e.id, state: e.playerView(res.teamId) });
      } catch (err) {
        ack(errMsg(err));
      }
    });

    const playerCmd = (name: string, fn: (e: GameEngine, teamId: string, msg: any) => any) => {
      socket.on(name, (msg: any, ackRaw: unknown) => {
        const ack = safeAck(ackRaw);
        if (data.role !== "player" || !data.teamId) return ack({ ok: false, error: "Je bent niet verbonden met een team. Vernieuw de pagina." });
        if (!allow(socket, name === "player:photo" ? 10 : 1)) return ack({ ok: false, error: "Even rustig aan! Probeer het zo opnieuw." });
        void withEngine((e) => fn(e, data.teamId!, msg ?? {}), ack);
      });
    };

    playerCmd("player:answer", (e, t, m) => e.submitAnswer(t, String(m.questionId), Number(m.attempt) || 1, m.payload, m.wager === undefined ? undefined : Number(m.wager)));
    playerCmd("player:cardQuestion", (e, t, m) => e.cardQuestion(t, String(m.questionId)));
    playerCmd("player:buzz", (e, t) => e.buzz(t, socket.id));
    playerCmd("player:wager", (e, t, m) => ({ wager: e.setWager(t, String(m.questionId), Number(m.amount)) }));
    playerCmd("player:joker", (e, t, m) => e.setJoker(t, String(m.roundId)));
    playerCmd("player:fifty", (e, t, m) => e.useFifty(t, String(m.questionId)));
    playerCmd("player:adjesPick", (e, t, m) => e.adjesPick(t, String(m.to ?? "")));
    playerCmd("player:react", (e, t, m) => e.react(t, String(m.emoji)));
    playerCmd("player:photo", async (e, t, m) => {
      if (!e.settings.mechanics.teamPhotos) throw new CommandError("Teamfoto's staan uit in deze quiz.");
      if (m.remove) return e.setPhoto(t, null);
      const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(m.dataUrl ?? ""));
      if (!match) throw new CommandError("Ongeldige foto.");
      const buf = Buffer.from(match[2], "base64");
      if (buf.length > 900 * 1024) throw new CommandError("De foto is te groot.");
      const media = await storeMedia({ hostId: e.hostId, sessionId: e.id, buf, filename: "teamfoto.jpg", temporaryHours: e.settings.mechanics.photoRetentionHours, expect: "image" });
      await e.setPhoto(t, media.id);
      return { url: media.url };
    });

    socket.on("disconnect", () => {
      const sid = data.sessionId;
      if (!sid) return;
      void getEngine(sid).then((e) => {
        if (!e) return;
        if (data.role === "player" && data.teamId) e.teamDisconnected(data.teamId);
        if (data.role === "display") e.displayDisconnected(socket.id);
        if (data.role === "host") e.hostSockets.delete(socket.id);
        e.rtt.delete(socket.id);
      });
    });
  });
}

/* ------------------------------------------------------------------ */

const cmd = z.object({ type: z.string().max(40) }).passthrough();

async function runHostCommand(e: GameEngine, raw: unknown) {
  const m = cmd.parse(raw) as any;
  const str = (v: unknown, max = 300) => String(v ?? "").slice(0, max);
  switch (m.type) {
    case "next":
      return e.next(!!m.force);
    case "back":
      if (!["LEADERBOARD", "BREAK", "WHEEL"].includes(e.state.phase)) throw new CommandError("Er is niets om te sluiten.");
      return e.returnFromOverlay();
    case "startQuiz":
      return e.startQuiz();
    case "parade":
      return e.teamsParade();
    case "introRound":
      return e.introRound(Number(m.index));
    case "showQuestion":
      return e.showQuestion(Number(m.r), Number(m.q));
    case "startTimer":
      return e.startTimer();
    case "toggleTimer":
      return e.toggleTimer();
    case "pauseTimer":
      return e.pauseTimer();
    case "resumeTimer":
      return e.resumeTimer();
    case "addTime":
      return e.addTime(Number(m.seconds) || 10);
    case "close":
      return e.closeAnswers("host");
    case "reopen":
      return e.reopenAnswers(Number(m.seconds) || 15);
    case "review":
      return e.openReview();
    case "reveal":
      return e.reveal(!!m.force);
    case "revealStep":
      return e.revealStepNext();
    case "distribution":
      return e.toggleDistribution();
    case "openAnswers":
      return e.toggleOpenAnswers();
    case "highlight":
      return e.highlight(m.answerId ? str(m.answerId, 40) : null);
    case "funny":
      return e.markFunny(str(m.answerId, 40), !!m.funny);
    case "leaderboard":
      return e.showLeaderboard({ mode: m.mode, page: m.page === undefined ? undefined : Number(m.page), force: !!m.force });
    case "roundEnd":
      return e.roundEnd();
    case "reviewQuestion":
      return e.reviewQuestion(Number(m.r), Number(m.q), false, !!m.force);
    case "break":
      return e.startBreak(m.minutes ? Number(m.minutes) : null, m.message ? str(m.message, 200) : null, !!m.showQr);
    case "wheel":
      return e.spinWheel();
    case "final":
      return e.finalIntro(!!m.force);
    case "podiumNext":
      return e.podiumNext();
    case "finish":
      return e.finish();
    case "endQuiz":
      return e.endQuiz();
    case "wrapped":
      return e.showWrapped(Number(m.slide) || 0);
    case "wrappedConfig":
      return e.setWrappedConfig(Array.isArray(m.keys) ? m.keys.map((k: unknown) => str(k, 30)) : null);
    case "skip":
      return e.skipQuestion();
    case "invalidate":
      return e.invalidateQuestion(str(m.questionId, 64), !!m.invalid);
    case "replay":
      return e.replayQuestion();
    case "eligible":
      return e.setEligible(Array.isArray(m.teamIds) ? m.teamIds.map((x: unknown) => str(x, 40)) : null);
    case "tiebreak": {
      const v = Number(String(m.value).replace(",", "."));
      if (!Number.isFinite(v)) throw new CommandError("Vul een geldig getal in als juiste antwoord.");
      return e.createTiebreak(str(m.text, 600), v, str(m.unit, 30), Array.isArray(m.teamIds) ? m.teamIds.map((x: unknown) => str(x, 40)) : []);
    }
    case "media":
      return e.media(m.action === "pause" ? "pause" : m.action === "restart" ? "restart" : "play", m.segment === "reveal" ? "reveal" : m.segment === "question" ? "question" : undefined);
    case "prev":
      return e.prevQuestion();
    case "midnight":
      return e.midnightCmd(str(m.op, 10));
    case "resetSession":
      if (!m.force) throw new CommandError("Quiz opnieuw beginnen?", "Alle antwoorden, punten en voortgang van deze quiz worden gewist. De teams blijven aangemeld. De andere quiz merkt hier niets van.");
      return e.resetSession();
    case "adjes":
      return e.adjesCmd({
        op: str(m.op, 20),
        delta: m.delta === undefined ? undefined : Number(m.delta),
        winners: Array.isArray(m.winners) ? m.winners.map((x: unknown) => str(x, 40)) : undefined,
        losers: Array.isArray(m.losers) ? m.losers.map((x: unknown) => str(x, 40)) : undefined,
        from: m.from === undefined ? undefined : str(m.from, 40),
        to: m.to === undefined ? undefined : str(m.to, 40),
        id: m.id === undefined ? undefined : str(m.id, 40),
        cancelled: m.cancelled === undefined ? undefined : !!m.cancelled,
        task: m.task === undefined ? undefined : m.task === null ? null : Number(m.task),
      });
    case "av":
      return e.setAv({ volume: m.volume === undefined ? undefined : Number(m.volume), muted: m.muted === undefined ? undefined : !!m.muted, motion: typeof m.motion === "string" ? m.motion : undefined });
    case "tool":
      return e.tool(str(m.op, 20), { index: m.index === undefined ? undefined : Number(m.index), value: m.value === undefined || m.value === null ? (m.value as null) : typeof m.value === "boolean" ? m.value : Number(m.value), teamId: m.teamId === undefined ? undefined : m.teamId ? str(m.teamId, 40) : null });
    case "challengeJudge":
      return e.challengeJudge(str(m.teamId, 40), ["passed", "failed", "skipped", "reset"].includes(m.result) ? m.result : "reset");
    case "addTestTeams":
      return e.addTestTeams(Number(m.count) || 8);
    case "fakeAnswers":
      return e.fakeAnswers();
    case "clearTest":
      return e.clearTestData();
    case "addTeam":
      return e.addTeam(str(m.name, 60), str(m.avatar, 30));
    case "blockTeam":
      return e.blockTeam(str(m.teamId, 40));
    case "hint":
      return e.nextHint();
    case "lock":
      return e.setLocked(!!m.locked);
    case "renameTeam":
      return e.renameTeam(str(m.teamId, 40), str(m.name, 60));
    case "removeTeam":
      return e.removeTeam(str(m.teamId, 40));
    case "restoreTeam":
      return e.restoreTeam(str(m.teamId, 40));
    case "removePhoto":
      return e.removePhoto(str(m.teamId, 40));
    case "judge":
      return e.judge(Array.isArray(m.answerIds) ? m.answerIds.map((x: unknown) => str(x, 40)) : [], m.result, m.score === undefined ? undefined : Number(m.score));
    case "addVariant":
      return e.addVariant(str(m.questionId, 64), str(m.text, 200));
    case "adjust":
      return e.adjustScore(str(m.teamId, 40), Number(String(m.points).replace(",", ".")), str(m.reason, 200));
    case "revokeAdjust":
      return e.revokeAdjustment(str(m.id, 40));
    case "buzzerJudge":
      return e.buzzerJudge(str(m.teamId, 40), !!m.correct);
    case "buzzerReset":
      return e.buzzerReset();
    case "undo":
      return { label: await e.undoLast() };
    case "reactions":
      return e.setReactions(!!m.on);
    default:
      throw new CommandError("Onbekende actie.");
  }
}
