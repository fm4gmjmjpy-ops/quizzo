"use client";

import { AnimatePresence, motion } from "motion/react";
import { Coffee, Crown, Flame, Maximize, Music2, Trophy, Volume2, WifiOff } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PublicView } from "@/shared/game";
import { isSoundOn, type QuizSettings, type SoundKey } from "@/shared/quiz";
import { emitAck, getSocket, remainingOf, useRealtime, useServerTime } from "@/lib/realtime";
import { play, unlockAudio, audioUnlocked } from "@/lib/sfx";
import { CodeDisplay, fireConfetti, Logo, QrCode, StageBackground, TeamAvatar } from "@/components/stage";
import { QuestionStage } from "@/components/display/QuestionStage";
import { LeaderboardStage } from "@/components/display/Leaderboard";
import { PodiumStage, revealOrder } from "@/components/display/Podium";
import { WrappedStage } from "@/components/display/Wrapped";
import { cn } from "@/components/ui";

function useEm() {
  const [em, setEm] = useState(20);
  useEffect(() => {
    const calc = () => {
      const w = window.innerWidth;
      const tall = w / window.innerHeight < 4 / 3;
      setEm(Math.min(64, Math.max(12, w * (tall ? 0.016 : 0.0105))));
    };
    calc();
    window.addEventListener("resize", calc);
    return () => window.removeEventListener("resize", calc);
  }, []);
  return em;
}

export default function DisplayApp({ code, displayKey }: { code: string; displayKey: string }) {
  const { state: v, status, error } = useRealtime<PublicView>(() => emitAck("display:hello", { code, key: displayKey }), [code, displayKey]);
  const [started, setStarted] = useState(false);
  const [hideCursor, setHideCursor] = useState(false);
  const em = useEm();

  // status (geluid/fullscreen/formaat) doorgeven aan de quizmaster
  useEffect(() => {
    const send = () => getSocket().emit("display:status", { audio: audioUnlocked(), fullscreen: !!document.fullscreenElement, w: window.innerWidth * devicePixelRatio, h: window.innerHeight * devicePixelRatio });
    send();
    const t = setInterval(send, 5000);
    document.addEventListener("fullscreenchange", send);
    return () => {
      clearInterval(t);
      document.removeEventListener("fullscreenchange", send);
    };
  }, [started, status]);

  useEffect(() => {
    let t: any;
    const move = () => {
      setHideCursor(false);
      clearTimeout(t);
      t = setTimeout(() => setHideCursor(true), 2500);
    };
    window.addEventListener("mousemove", move);
    move();
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "f") toggleFullscreen();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const start = async () => {
    await unlockAudio();
    try {
      await document.documentElement.requestFullscreen?.();
    } catch {}
    setStarted(true);
  };

  return (
    <main className={cn("stage relative h-[100dvh] w-screen select-none overflow-hidden bg-ink text-white", hideCursor && started && "cursor-none")}>
      <StageBackground accent={v?.round?.color ?? "#7847FF"} image={v?.background} intensity={v?.phase === "QUESTION_ACTIVE" ? 0.6 : 1} />
      {v ? <Screens v={v} em={em} soundOn={started} /> : (
        <div className="relative grid size-full place-items-center text-center">
          <div>
            <Logo size="xl" />
            <p className="mt-[2em] text-[1.6em] text-white/70">{error ?? "Verbinden met de quiz…"}</p>
          </div>
        </div>
      )}
      {v && <Overlays v={v} soundOn={started} />}
      {status !== "online" && v && (
        <div className="absolute bottom-[1em] right-[1em] flex items-center gap-[0.5em] rounded-full bg-bad/20 px-[0.9em] py-[0.3em] text-[1em] text-[#ffb3bf] ring-1 ring-bad/40">
          <WifiOff className="size-[1em]" /> Verbinding herstellen…
        </div>
      )}
      <AnimatePresence>
        {!started && (
          <motion.div exit={{ opacity: 0 }} className="absolute inset-0 z-50 grid place-items-center bg-ink/80 backdrop-blur-md">
            <div className="flex flex-col items-center gap-[1.6em] text-center">
              <Logo size="lg" />
              <p className="max-w-[30em] text-[1.4em] text-white/75">Klik om het presentatiescherm te starten. Dit zet het geluid aan en opent het volledige scherm.</p>
              <button onClick={start} className="flex items-center gap-[0.6em] rounded-[1em] bg-cyan px-[1.6em] py-[0.8em] text-[1.6em] font-bold text-ink shadow-[0_20px_60px_-20px_#20DBFF]">
                <Volume2 className="size-[1.2em]" /> Presentatie starten
              </button>
              <button onClick={() => setStarted(true)} className="text-[1.1em] text-white/50 underline-offset-4 hover:underline">
                Doorgaan zonder geluid
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {started && !hideCursor && (
        <button onClick={toggleFullscreen} className="absolute right-[1em] top-[1em] z-40 rounded-full bg-white/10 p-[0.6em] text-white/70 hover:bg-white/20" aria-label="Volledig scherm">
          <Maximize className="size-[1.2em]" />
        </button>
      )}
    </main>
  );
}

function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen?.().catch(() => {});
}

function sfxOn(v: PublicView, key: SoundKey) {
  return isSoundOn(v.settings as unknown as QuizSettings, key);
}

/* ================================================================== */

function Screens({ v, em, soundOn }: { v: PublicView; em: number; soundOn: boolean }) {
  const prev = useRef<string>("");
  const now = useServerTime(["QUESTION_ACTIVE", "COUNTDOWN", "BREAK", "ROUND_END"].includes(v.phase), 15);

  // geluiden bij faseovergangen
  useEffect(() => {
    if (!soundOn) return;
    const key = v.phase + ":" + (v.question?.id ?? "") + ":" + (v.round?.id ?? "");
    if (prev.current === key) return;
    const was = prev.current.split(":")[0];
    prev.current = key;
    if (v.phase === "QUIZ_INTRO" && sfxOn(v, "quizStart")) play("quizStart");
    if (v.phase === "ROUND_INTRO" && sfxOn(v, "roundStart")) play("roundStart");
    if (v.phase === "QUESTION_CLOSED" && was === "QUESTION_ACTIVE" && sfxOn(v, "timeUp")) play("timeUp");
    if (v.phase === "ANSWER_REVEAL" && sfxOn(v, "reveal")) play("reveal");
    if (v.phase === "LEADERBOARD" && sfxOn(v, "leaderboard")) play("leaderboard");
    if (v.phase === "FINAL_INTRO" && sfxOn(v, "winner")) play("drumroll");
  }, [v.phase, v.question?.id, v.round?.id, soundOn, v]);

  // aftellen en laatste seconden
  const lastBeep = useRef<number>(-1);
  useEffect(() => {
    if (!soundOn) return;
    if (v.phase === "COUNTDOWN" && v.countdownEndsAt) {
      const s = Math.ceil((v.countdownEndsAt - now) / 1000);
      if (s !== lastBeep.current && s > 0 && s <= 3) {
        lastBeep.current = s;
        if (sfxOn(v, "countdown")) play("countdown");
      }
    } else if (v.phase === "QUESTION_ACTIVE") {
      const rem = remainingOf(v.timer, now);
      if (rem !== null) {
        const s = Math.ceil(rem / 1000);
        if (s !== lastBeep.current && s > 0 && s <= 5) {
          lastBeep.current = s;
          if (sfxOn(v, "lastSeconds")) play("lastSeconds");
        }
      }
    } else lastBeep.current = -1;
  }, [now, v, soundOn]);

  const screenKey =
    v.phase === "QUESTION_PREVIEW" || v.phase === "QUESTION_ACTIVE" || v.phase === "QUESTION_PAUSED" || v.phase === "QUESTION_CLOSED" || v.phase === "REVIEW" || v.phase === "ANSWER_REVEAL" || v.phase === "ANSWER_DISTRIBUTION"
      ? "q:" + v.question?.id + ":" + v.question?.attempt
      : v.phase + ":" + (v.round?.id ?? "");

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={screenKey}
        className="absolute inset-0"
        initial={{ opacity: 0, scale: 1.015 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.985 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      >
        <Screen v={v} now={now} em={em} soundOn={soundOn} />
      </motion.div>
    </AnimatePresence>
  );
}

function Screen({ v, now, em, soundOn }: { v: PublicView; now: number; em: number; soundOn: boolean }) {
  switch (v.phase) {
    case "LOBBY":
      return <Lobby v={v} soundOn={soundOn} />;
    case "QUIZ_INTRO":
      return <Intro v={v} />;
    case "TEAMS_PARADE":
      return <Parade v={v} />;
    case "ROUND_INTRO":
      return <RoundIntro v={v} />;
    case "COUNTDOWN":
      return <Countdown v={v} now={now} />;
    case "QUESTION_PREVIEW":
    case "QUESTION_ACTIVE":
    case "QUESTION_PAUSED":
    case "QUESTION_CLOSED":
    case "REVIEW":
    case "ANSWER_REVEAL":
    case "ANSWER_DISTRIBUTION":
      return v.question ? <QuestionScreen v={v} now={now} em={em} soundOn={soundOn} /> : null;
    case "ROUND_END":
      return <RoundEnd v={v} now={now} />;
    case "LEADERBOARD":
      return v.leaderboardHidden || !v.leaderboard ? <SecretBoard /> : <LeaderboardStage rows={v.leaderboard} mode={v.leaderboardMode.mode} page={v.leaderboardMode.page} roundLabel={v.round && !v.round.tiebreak ? `Na ronde ${v.round.number}` : undefined} />;
    case "BREAK":
      return <Break v={v} now={now} />;
    case "WHEEL":
      return <Wheel v={v} />;
    case "FINAL_INTRO":
      return <FinalIntro />;
    case "FINAL_PODIUM": {
      const order = revealOrder(v.leaderboard ?? []);
      if (v.podiumStep > order.length) return <LeaderboardStage rows={v.leaderboard ?? []} mode="all" page={0} title="Eindstand" />;
      return <PodiumStage rows={v.leaderboard ?? []} step={v.podiumStep} sound={soundOn && sfxOn(v, "winner")} />;
    }
    case "FINISHED":
      return <Finished v={v} />;
    case "WRAPPED":
      return v.wrapped ? <WrappedStage data={v.wrapped} slide={v.wrappedSlide} /> : null;
  }
}

/* ---------------- wachtkamer ---------------- */

function Lobby({ v, soundOn }: { v: PublicView; soundOn: boolean }) {
  const joinShort = v.joinUrl.replace(/^https?:\/\//, "").replace(/\/join\/\d+$/, "");
  const count = v.teams.length;
  const many = count > 18;
  const lastCount = useRef(count);
  useEffect(() => {
    if (count > lastCount.current && soundOn && sfxOn(v, "join")) play("join");
    lastCount.current = count;
  }, [count, soundOn, v]);
  const unit = v.settings.playMode === "individual" ? (count === 1 ? "speler" : "spelers") : count === 1 ? "team" : "teams";
  return (
    <div className="grid size-full grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-[3em] px-[4.5em] py-[3.5em] portrait:grid-cols-1 portrait:grid-rows-[auto_minmax(0,1fr)] portrait:gap-[2em] portrait:px-[3em] portrait:py-[3em]">
      <section className="flex min-w-0 flex-col portrait:gap-[2em]">
        <Logo size="md" src={v.logo} className="!text-[2.4em]" />
        <h1 className="font-display mt-[0.9em] text-balance text-[3.4em] font-extrabold leading-[1.05]">{v.title}</h1>
        {v.description && <p className="mt-[0.5em] line-clamp-2 max-w-[30em] text-[1.4em] text-white/60">{v.description}</p>}
        <div className="mt-auto portrait:mt-0">
          <div className="flex items-center gap-[2em]">
            <QrCode text={v.joinUrl} size="15em" className="shrink-0" />
            <div className="min-w-0">
              <p className="text-balance text-[1.8em] font-semibold leading-tight text-cyan">Scan de QR-code om mee te spelen</p>
              <p className="mt-[0.9em] text-[1.2em] text-white/55">of ga naar</p>
              <p className="truncate text-[1.9em] font-semibold">{joinShort}</p>
            </div>
          </div>
          <p className="mt-[1.4em] text-[1.2em] text-white/55">Spelcode</p>
          <CodeDisplay code={v.code} className="text-[6.4em] leading-[0.95] text-white" />
        </div>
      </section>
      <section className="flex min-h-0 min-w-0 flex-col rounded-[2em] bg-[#0f1236]/70 p-[2em] ring-1 ring-white/10 backdrop-blur-sm">
        <div className="mb-[1.2em] flex items-baseline gap-[0.5em]">
          <motion.span key={count} initial={{ scale: 1.4, color: "#20DBFF" }} animate={{ scale: 1, color: "#ffffff" }} className="font-display tabular text-[4em] font-extrabold leading-none">
            {count}
          </motion.span>
          <span className="text-[1.6em] text-white/70">{unit} verbonden</span>
          {v.locked && <span className="ml-auto rounded-full bg-bad/20 px-[0.8em] py-[0.2em] text-[1em] font-semibold text-[#ffb3bf]">Deelnemen gesloten</span>}
        </div>
        {count === 0 ? (
          <div className="grid flex-1 place-items-center text-center">
            <div>
              <div className="mx-auto mb-[1em] flex w-fit gap-[0.5em]">
                {[0, 1, 2].map((i) => (
                  <motion.span key={i} className="size-[0.9em] rounded-full bg-cyan" animate={{ opacity: [0.2, 1, 0.2], y: [0, -6, 0] }} transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.2 }} />
                ))}
              </div>
              <p className="text-[1.6em] text-white/60">Wachten op de eerste deelnemers…</p>
            </div>
          </div>
        ) : (
          <div className={cn("grid min-h-0 flex-1 content-start gap-[0.8em] overflow-hidden", many ? "grid-cols-4" : "grid-cols-3")}>
            <AnimatePresence>
              {v.teams.map((t) => (
                <motion.div
                  key={t.id}
                  layout
                  initial={{ opacity: 0, scale: 0.4, y: 30 }}
                  animate={{ opacity: t.online ? 1 : 0.45, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.6 }}
                  transition={{ type: "spring", stiffness: 380, damping: 22 }}
                  className="flex min-w-0 items-center gap-[0.6em] rounded-[1em] bg-white/[0.06] p-[0.6em] pr-[0.9em] ring-1 ring-white/10"
                >
                  <TeamAvatar avatar={t.avatar} photo={t.photo} name={t.name} size={many ? "2.2em" : "2.8em"} />
                  <span className={cn("truncate font-semibold", many ? "text-[1.15em]" : "text-[1.35em]")}>{t.name}</span>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </section>
    </div>
  );
}

/* ---------------- intro & parade ---------------- */

function Intro({ v }: { v: PublicView }) {
  const tagline = v.settings.mechanics.openingTagline || "Pak je telefoon. We gaan beginnen.";
  useEffect(() => {
    const t = setTimeout(() => void fireConfetti("party"), 1500);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="relative grid size-full place-items-center overflow-hidden text-center">
      {[0, 1, 2].map((i) => (
        <motion.div key={i} className="absolute left-1/2 top-1/2 size-[30em] -translate-x-1/2 -translate-y-1/2 rounded-full border-[0.3em] border-cyan/40" initial={{ scale: 0, opacity: 0.9 }} animate={{ scale: 3.2, opacity: 0 }} transition={{ duration: 2.4, delay: i * 0.35, ease: "easeOut" }} />
      ))}
      <div className="relative">
        <motion.div initial={{ scale: 0.3, opacity: 0, rotate: -6 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 120, damping: 12, delay: 0.2 }}>
          <Logo size="xl" src={v.logo} className="!text-[9em] drop-shadow-[0_0_60px_rgba(120,71,255,.6)]" />
        </motion.div>
        <motion.h1 initial={{ opacity: 0, y: 30, letterSpacing: "0.2em" }} animate={{ opacity: 1, y: 0, letterSpacing: "-0.02em" }} transition={{ delay: 1, duration: 0.9, ease: [0.16, 1, 0.3, 1] }} className="font-display mt-[0.5em] text-balance text-[4em] font-extrabold">
          {v.title}
        </motion.h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.8 }} className="mt-[0.6em] text-[1.8em] text-white/70">
          {tagline}
        </motion.p>
      </div>
    </div>
  );
}

function Parade({ v }: { v: PublicView }) {
  const n = v.teams.length;
  const cols = n <= 4 ? 2 : n <= 9 ? 3 : n <= 16 ? 4 : n <= 30 ? 5 : 6;
  const size = n <= 4 ? "6em" : n <= 9 ? "4.4em" : n <= 16 ? "3.4em" : "2.4em";
  return (
    <div className="flex size-full flex-col px-[4em] py-[3em]">
      <motion.h1 initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="font-display text-center text-[4em] font-extrabold">
        Vanavond strijden mee
      </motion.h1>
      <div className="mt-[1.5em] grid flex-1 content-center gap-[1.2em]" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))` }}>
        {v.teams.map((t, i) => (
          <motion.div key={t.id} initial={{ opacity: 0, y: 40, rotateX: -60 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={{ delay: 0.3 + i * Math.min(0.35, 6 / Math.max(1, n)), type: "spring", stiffness: 200, damping: 18 }} className="flex flex-col items-center gap-[0.5em] text-center">
            <TeamAvatar avatar={t.avatar} photo={t.photo} name={t.name} size={size} />
            <span className="font-display line-clamp-2 text-balance font-bold" style={{ fontSize: n <= 9 ? "1.9em" : n <= 16 ? "1.4em" : "1.1em" }}>
              {t.name}
            </span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- ronde ---------------- */

function RoundIntro({ v }: { v: PublicView }) {
  const r = v.round!;
  const color = r.color;
  return (
    <div className="relative flex size-full items-center overflow-hidden px-[6em]">
      {r.image && <img src={r.image} alt="" className="absolute inset-0 size-full object-cover opacity-25" />}
      <motion.div className="absolute -right-[8em] top-1/2 font-display text-[44em] font-black leading-none" style={{ color, opacity: 0.12, y: "-50%" }} initial={{ x: 200, opacity: 0 }} animate={{ x: 0, opacity: 0.12 }} transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}>
        {r.tiebreak ? "!" : r.number}
      </motion.div>
      <div className="relative max-w-[60em]">
        <motion.p initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }} className="font-display text-[2.4em] font-bold" style={{ color }}>
          {r.tiebreak ? "Beslissingsvraag" : `Ronde ${r.number}`}
        </motion.p>
        {r.mystery ? (
          <motion.h1 initial={{ opacity: 0, filter: "blur(24px)", scale: 1.1 }} animate={{ opacity: 1, filter: "blur(0px)", scale: 1 }} transition={{ delay: 0.9, duration: 1.2 }} className="font-display mt-[0.2em] text-balance text-[7em] font-extrabold leading-[0.98]">
            {r.title}
          </motion.h1>
        ) : (
          <motion.h1 initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.8, ease: [0.16, 1, 0.3, 1] }} className="font-display mt-[0.2em] text-balance text-[7em] font-extrabold leading-[0.98]">
            {r.title}
          </motion.h1>
        )}
        {r.mystery && <motion.p initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: 0.6 }} className="absolute top-[3.2em] font-display text-[5em] font-extrabold text-white/50">Mystery round</motion.p>}
        {r.description && (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }} className="mt-[0.8em] max-w-[36em] text-[1.8em] text-white/70">
            {r.description}
          </motion.p>
        )}
        <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.5, duration: 0.9 }} className="mt-[1.4em] h-[0.4em] w-[12em] origin-left rounded-full" style={{ background: color }} />
        <p className="mt-[1em] text-[1.4em] text-white/55">{r.questionCount} {r.questionCount === 1 ? "vraag" : "vragen"}</p>
      </div>
    </div>
  );
}

function Countdown({ v, now }: { v: PublicView; now: number }) {
  const n = v.countdownEndsAt ? Math.max(1, Math.min(3, Math.ceil((v.countdownEndsAt - now) / 1000))) : 3;
  const color = ["#FF4081", "#FFD344", "#20DBFF"][n - 1];
  return (
    <div className="grid size-full place-items-center">
      <AnimatePresence mode="popLayout">
        <motion.div key={n} initial={{ scale: 2.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ type: "spring", stiffness: 260, damping: 18 }} className="relative grid place-items-center">
          <motion.div className="absolute size-[26em] rounded-full border-[0.6em]" style={{ borderColor: color }} initial={{ scale: 0.6, opacity: 1 }} animate={{ scale: 1.5, opacity: 0 }} transition={{ duration: 0.95 }} />
          <span className="font-display text-[22em] font-black leading-none" style={{ color, textShadow: `0 0 80px ${color}` }}>
            {n}
          </span>
        </motion.div>
      </AnimatePresence>
      <p className="absolute bottom-[3em] text-[1.6em] text-white/60">{v.question ? `Vraag ${v.question.number}` : "Maak je klaar"}</p>
    </div>
  );
}

/* ---------------- vraag ---------------- */

function QuestionScreen({ v, now, em, soundOn }: { v: PublicView; now: number; em: number; soundOn: boolean }) {
  const q = v.question!;
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const lastSeq = useRef<number>(-1);
  const [audioPlaying, setAudioPlaying] = useState(false);

  useEffect(() => {
    if (v.media.seq === lastSeq.current) return;
    lastSeq.current = v.media.seq;
    const el = q.video ? videoRef.current : audioRef.current;
    if (!el) return;
    if ((v.media as any).restart) el.currentTime = 0;
    if (v.media.action === "play") {
      el.muted = !soundOn;
      void el.play().catch(() => {
        el.muted = true;
        void el.play().catch(() => {});
      });
    } else if (v.media.action === "pause") el.pause();
  }, [v.media, q.video, soundOn]);

  // stop media bij onthullen
  useEffect(() => {
    if (["ANSWER_REVEAL", "ANSWER_DISTRIBUTION"].includes(v.phase)) {
      videoRef.current?.pause();
      audioRef.current?.pause();
    }
  }, [v.phase]);

  const onEnded = () => {
    setAudioPlaying(false);
    getSocket().emit("display:mediaEnded", { questionId: q.id });
  };
  const eligibleNames = v.eligibleTeams ? v.teams.filter((t) => v.eligibleTeams!.includes(t.id)).map((t) => t.name) : null;
  const reveal = v.reveal;
  return (
    <>
      <QuestionStage
        q={q}
        round={v.round}
        phase={v.phase}
        timer={v.timer}
        now={now}
        em={em}
        reveal={reveal}
        answeredCount={v.answeredCount}
        eligibleCount={v.eligibleCount}
        eliminated={v.eliminated}
        playMode={v.settings.playMode}
        showDistribution={v.phase === "ANSWER_DISTRIBUTION"}
        buzzer={v.buzzer}
        eligibleNames={eligibleNames}
        mediaSlot={
          q.video ? (
            <video ref={videoRef} src={q.video} playsInline preload="auto" onEnded={onEnded} className="max-h-full w-full rounded-[1.4em] bg-black object-contain shadow-2xl ring-1 ring-white/10" />
          ) : undefined
        }
      />
      {q.audio && (
        <>
          <audio ref={audioRef} src={q.audio} preload="auto" onPlay={() => setAudioPlaying(true)} onPause={() => setAudioPlaying(false)} onEnded={onEnded} />
          <div className="absolute bottom-[1.6em] left-[3.2em] flex items-center gap-[0.6em] rounded-full bg-white/[0.07] px-[1em] py-[0.4em] text-[1.2em] ring-1 ring-white/10">
            <Music2 className="size-[1em] text-pink" />
            <span>{audioPlaying ? "Fragment speelt" : "Geluidsfragment"}</span>
            {audioPlaying && (
              <span className="flex h-[1em] items-end gap-[0.12em]">
                {[0, 1, 2, 3].map((i) => (
                  <motion.span key={i} className="w-[0.18em] rounded-full bg-pink" animate={{ height: ["30%", "100%", "45%", "80%", "30%"] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.12 }} />
                ))}
              </span>
            )}
          </div>
        </>
      )}
      {reveal?.answerImage && (
        <motion.img initial={{ opacity: 0, scale: 0.9, rotate: 3 }} animate={{ opacity: 1, scale: 1, rotate: 2 }} transition={{ delay: 0.5 }} src={reveal.answerImage} alt="" className="absolute right-[3.2em] top-[13em] max-h-[22em] max-w-[26em] rounded-[1.2em] object-cover shadow-2xl ring-[0.3em] ring-white" />
      )}
    </>
  );
}

/* ---------------- einde ronde ---------------- */

function RoundEnd({ v, now }: { v: PublicView; now: number }) {
  const r = v.round;
  const left = v.roundCloseAt ? Math.max(0, Math.ceil((v.roundCloseAt - now) / 1000)) : null;
  useEffect(() => {
    if (v.roundWinners?.length) void fireConfetti("small");
  }, [v.roundWinners?.length]);
  return (
    <div className="grid size-full place-items-center text-center">
      <div>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="font-display text-[2.2em] font-bold" style={{ color: r?.color }}>
          {r?.tiebreak ? "Beslissingsvraag" : `Ronde ${r?.number}`}
        </motion.p>
        <motion.h1 initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="font-display text-[6em] font-extrabold leading-none">
          Einde ronde
        </motion.h1>
        {left !== null && (
          <p className="mt-[1em] text-[2em] text-gold">
            Nog <span className="font-display tabular font-extrabold">{left}</span> seconden om je antwoorden aan te passen
          </p>
        )}
        {left === null && v.settings.revealMode !== "question" && !r?.tiebreak && !v.roundWinners && <p className="mt-[0.8em] text-[1.8em] text-white/65">Zo meteen onthullen we de antwoorden.</p>}
        {v.roundWinners && v.roundWinners.length > 0 && (
          <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.5, type: "spring" }} className="mx-auto mt-[1.6em] w-fit rounded-[1.4em] bg-gold/10 px-[2em] py-[1.2em] ring-1 ring-gold/40">
            <p className="flex items-center justify-center gap-[0.4em] text-[1.4em] font-semibold text-gold">
              <Trophy className="size-[1.1em]" /> Winnaar van deze ronde
            </p>
            <p className="font-display gold-text mt-[0.2em] text-[3.4em] font-extrabold">{v.roundWinners.map((w) => w.name).join(" & ")}</p>
            <p className="text-[1.4em] text-white/70">{v.roundWinners[0].points} punten deze ronde</p>
          </motion.div>
        )}
      </div>
    </div>
  );
}

function SecretBoard() {
  return (
    <div className="grid size-full place-items-center text-center">
      <div>
        <Crown className="mx-auto size-[6em] text-gold" />
        <h1 className="font-display mt-[0.4em] text-[5em] font-extrabold">De stand blijft geheim</h1>
        <p className="mt-[0.4em] text-[1.8em] text-white/65">Pas bij de finale weten we wie er wint…</p>
      </div>
    </div>
  );
}

/* ---------------- pauze ---------------- */

function Break({ v, now }: { v: PublicView; now: number }) {
  const b = v.breakInfo;
  const left = b?.endsAt ? Math.max(0, b.endsAt - now) : null;
  const mm = left !== null ? Math.floor(left / 60000) : 0;
  const ss = left !== null ? Math.floor((left % 60000) / 1000) : 0;
  return (
    <div className="grid size-full grid-cols-[1fr_auto] items-center gap-[4em] px-[6em]">
      <div>
        <Coffee className="size-[4em] text-cyan" />
        <h1 className="font-display mt-[0.3em] text-[7em] font-extrabold leading-none">Pauze</h1>
        <p className="mt-[0.5em] max-w-[24em] text-balance text-[2.2em] text-white/75">{b?.message}</p>
        {left !== null && (
          <p className="font-display tabular mt-[0.4em] text-[9em] font-black leading-none" style={{ color: left < 60000 ? "#FFD344" : "#fff" }}>
            {mm}:{String(ss).padStart(2, "0")}
          </p>
        )}
        {left === 0 && <p className="text-[2em] text-gold">We gaan zo weer beginnen!</p>}
      </div>
      {b?.showQr && (
        <div className="flex flex-col items-center gap-[1em]">
          <QrCode text={v.joinUrl} size="15em" />
          <p className="text-[1.3em] text-white/70">Nog niet aangemeld? Scan en doe mee.</p>
          <CodeDisplay code={v.code} className="text-[3em]" />
        </div>
      )}
    </div>
  );
}

/* ---------------- rad van fortuin ---------------- */

const WHEEL_COLORS = ["#7847FF", "#20DBFF", "#FF4081", "#FFD344", "#2EE59D", "#FF8A3D", "#3F7BFF", "#C05CFF"];

function Wheel({ v }: { v: PublicView }) {
  const w = v.wheel;
  const items = w?.items ?? [];
  const n = Math.max(2, items.length);
  const seg = 360 / n;
  const target = w && w.resultIndex !== null ? 360 * 6 + (360 - (w.resultIndex * seg + seg / 2)) : 0;
  const [done, setDone] = useState(false);
  useEffect(() => setDone(false), [w?.seq]);
  return (
    <div className="grid size-full grid-cols-[auto_1fr] items-center gap-[4em] px-[6em]">
      <div className="relative size-[38em]">
        <div className="absolute left-1/2 top-[-1.2em] z-10 size-0 -translate-x-1/2 border-x-[1.2em] border-t-[2.2em] border-x-transparent border-t-white drop-shadow-lg" />
        <motion.svg key={w?.seq} viewBox="-100 -100 200 200" className="size-full drop-shadow-[0_30px_60px_rgba(0,0,0,.5)]" initial={{ rotate: 0 }} animate={{ rotate: target }} transition={{ duration: 6, ease: [0.12, 0.8, 0.2, 1] }} onAnimationComplete={() => { setDone(true); void fireConfetti("small"); }}>
          {items.map((it, i) => {
            const a0 = ((i * seg - 90) * Math.PI) / 180;
            const a1 = (((i + 1) * seg - 90) * Math.PI) / 180;
            const am = ((i * seg + seg / 2 - 90) * Math.PI) / 180;
            const large = seg > 180 ? 1 : 0;
            return (
              <g key={i}>
                <path d={`M0,0 L${96 * Math.cos(a0)},${96 * Math.sin(a0)} A96,96 0 ${large} 1 ${96 * Math.cos(a1)},${96 * Math.sin(a1)} Z`} fill={WHEEL_COLORS[i % WHEEL_COLORS.length]} stroke="#090B24" strokeWidth={1.2} />
                <text x={58 * Math.cos(am)} y={58 * Math.sin(am)} fill="#fff" fontSize={n > 8 ? 7 : 9} fontWeight={700} textAnchor="middle" dominantBaseline="middle" transform={`rotate(${i * seg + seg / 2}, ${58 * Math.cos(am)}, ${58 * Math.sin(am)})`}>
                  {it.length > 14 ? it.slice(0, 13) + "…" : it}
                </text>
              </g>
            );
          })}
          <circle r={14} fill="#090B24" stroke="#fff" strokeWidth={2} />
        </motion.svg>
      </div>
      <div>
        <h1 className="font-display text-[4.4em] font-extrabold">Rad van fortuin</h1>
        <AnimatePresence>
          {done && w?.resultIndex != null && (
            <motion.p initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} className="font-display gold-text mt-[0.4em] text-balance text-[5em] font-extrabold leading-tight">
              {items[w.resultIndex]}
            </motion.p>
          )}
        </AnimatePresence>
        {!done && <p className="mt-[0.6em] text-[2em] text-white/60">Het rad draait…</p>}
      </div>
    </div>
  );
}

/* ---------------- finale ---------------- */

function FinalIntro() {
  return (
    <div className="relative grid size-full place-items-center overflow-hidden text-center">
      {[-24, 0, 24].map((r, i) => (
        <motion.div key={i} className="absolute left-1/2 top-[-10%] h-[130%] w-[18em] origin-top" style={{ background: "linear-gradient(180deg, rgba(255,211,68,.35), transparent 75%)", filter: "blur(6px)" }} initial={{ rotate: r * 2, opacity: 0, x: "-50%" }} animate={{ rotate: [r * 2, r, r * 1.5], opacity: 1, x: "-50%" }} transition={{ duration: 3, delay: i * 0.2, ease: "easeOut" }} />
      ))}
      <motion.div initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.6, duration: 1.2, ease: [0.16, 1, 0.3, 1] }} className="relative">
        <p className="text-[2em] font-semibold text-gold">Het moment van de waarheid</p>
        <h1 className="font-display gold-text mt-[0.1em] text-[9em] font-black leading-none">De einduitslag</h1>
      </motion.div>
    </div>
  );
}

function Finished({ v }: { v: PublicView }) {
  const rows = v.leaderboard ?? [];
  return rows.length ? <LeaderboardStage rows={rows} mode={rows.length > 10 ? "all" : "top10"} page={0} title="Eindstand" subtitle={`Bedankt voor het meespelen aan ${v.title}!`} /> : (
    <div className="grid size-full place-items-center text-center">
      <h1 className="font-display text-[6em] font-extrabold">Bedankt voor het meespelen!</h1>
    </div>
  );
}

/* ================================================================== */
/* Overlays: reacties, nieuwe teams, uitgelichte antwoorden, reeksen    */
/* ================================================================== */

interface Floater {
  id: number;
  emoji: string;
  x: number;
  name: string;
}

function Overlays({ v, soundOn }: { v: PublicView; soundOn: boolean }) {
  const [floaters, setFloaters] = useState<Floater[]>([]);
  const [joins, setJoins] = useState<{ id: number; name: string; avatar: string }[]>([]);
  const idRef = useRef(0);
  useEffect(() => {
    const s = getSocket();
    const onReact = (r: { emoji: string; name: string }) => {
      const id = ++idRef.current;
      setFloaters((f) => [...f.slice(-30), { id, emoji: r.emoji, name: r.name, x: 5 + Math.random() * 90 }]);
      setTimeout(() => setFloaters((f) => f.filter((x) => x.id !== id)), 4200);
    };
    const onFx = (fx: { type: string; name: string; avatar: string }) => {
      if (fx.type === "join") {
        const id = ++idRef.current;
        setJoins((j) => [...j.slice(-2), { id, name: fx.name, avatar: fx.avatar }]);
        setTimeout(() => setJoins((j) => j.filter((x) => x.id !== id)), 3000);
      }
      if (fx.type === "buzz" && soundOn) play("buzz");
    };
    s.on("reaction", onReact);
    s.on("fx", onFx);
    return () => {
      s.off("reaction", onReact);
      s.off("fx", onFx);
    };
  }, [soundOn]);
  const showJoins = v.phase !== "LOBBY";
  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      <AnimatePresence>
        {floaters.map((f) => (
          <motion.div key={f.id} className="absolute bottom-0 flex flex-col items-center" style={{ left: `${f.x}%` }} initial={{ y: 40, opacity: 0, scale: 0.6 }} animate={{ y: "-70vh", opacity: [0, 1, 1, 0], scale: [0.6, 1.2, 1, 1] }} transition={{ duration: 4, ease: "easeOut" }}>
            <span className="text-[3em]">{f.emoji}</span>
            <span className="rounded-full bg-black/40 px-[0.5em] text-[0.9em] text-white/80">{f.name}</span>
          </motion.div>
        ))}
      </AnimatePresence>
      {showJoins && (
        <div className="absolute left-[1.5em] top-[1.5em] flex flex-col gap-[0.5em]">
          <AnimatePresence>
            {joins.map((j) => (
              <motion.div key={j.id} initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-[0.5em] rounded-full bg-plum/90 py-[0.3em] pl-[0.3em] pr-[0.9em] text-[1.1em] ring-1 ring-white/15">
                <TeamAvatar avatar={j.avatar} name={j.name} size="1.8em" />
                <span className="font-semibold">{j.name}</span> doet mee!
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
      <AnimatePresence>
        {v.highlight && (
          <motion.div initial={{ opacity: 0, scale: 0.6, rotate: -6 }} animate={{ opacity: 1, scale: 1, rotate: -2 }} exit={{ opacity: 0, scale: 0.8 }} transition={{ type: "spring", stiffness: 220, damping: 16 }} className="absolute inset-0 grid place-items-center bg-ink/60 backdrop-blur-sm">
            <div className="max-w-[60em] rounded-[1.6em] bg-gold px-[2.4em] py-[1.6em] text-center text-ink shadow-[0_40px_120px_-30px_#FFD344]">
              <p className="text-[1.5em] font-semibold opacity-75">{v.highlight.teamName} antwoordde:</p>
              <p className="font-display mt-[0.2em] text-balance text-[4.4em] font-extrabold leading-tight [overflow-wrap:anywhere]">“{v.highlight.text}”</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {v.streaks.length > 0 && (
          <motion.div key={v.streaks.map((s) => s.teamId).join()} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ delay: 1.2 }} className="absolute bottom-[2em] right-[2em] flex items-center gap-[0.6em] rounded-[1em] bg-gradient-to-r from-pink to-[#ff8a3d] px-[1.2em] py-[0.6em] shadow-[0_20px_50px_-20px_#FF4081]">
            <Flame className="size-[2em]" />
            <div>
              <p className="font-display text-[1.6em] font-extrabold leading-tight">{v.streaks.map((s) => s.name).join(", ")}</p>
              <p className="text-[1.1em] font-semibold">{v.streaks[0].streak} goed op rij!</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
