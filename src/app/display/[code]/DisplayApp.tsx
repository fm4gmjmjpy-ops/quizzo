"use client";

import { AnimatePresence, motion } from "motion/react";
import { Coffee, Crown, Flame, Maximize, Music2, Trophy, Volume2, WifiOff } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PublicView } from "@/shared/game";
import { isSoundOn, type QuizSettings, type SoundKey } from "@/shared/quiz";
import { emitAck, getSocket, remainingOf, useRealtime, useServerTime } from "@/lib/realtime";
import { play, unlockAudio, audioUnlocked, setVolume } from "@/lib/sfx";
import { BreakPsmr, FinalIntroPsmr, Opening, RoundIntroPsmr } from "@/components/display/PsmrScreens";
import { CodeDisplay, fireConfetti, Logo, QrCode, StageBackground, TeamAvatar } from "@/components/stage";
import { QuestionStage } from "@/components/display/QuestionStage";
import { LeaderboardStage } from "@/components/display/Leaderboard";
import { PodiumStage, revealOrder } from "@/components/display/Podium";
import { WrappedStage } from "@/components/display/Wrapped";
import { cn } from "@/components/ui";
import { DisplayControls } from "@/components/display/DisplayControls";
import { AdjesStage } from "@/components/display/Adjes";
import { RoundRankingStage } from "@/components/display/RoundRanking";
import { I18nProvider, useEdition, useT } from "@/components/i18n";
import { BolognaOpening, BreakBologna, FinalIntroBologna, LobbyBologna, MidnightOverlay, RoundIntroBologna } from "@/components/display/BolognaScreens";
import type { Lang } from "@/shared/i18n";
import type { Edition } from "@/shared/quips";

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

export default function DisplayApp({ code, displayKey, initial }: { code: string; displayKey: string; initial?: { lang: Lang; edition: Edition } }) {
  const { state: v, status, error, helloResult } = useRealtime<PublicView>(() => emitAck("display:hello", { code, key: displayKey }), [code, displayKey]);
  const [started, setStarted] = useState(false);
  const [hideCursor, setHideCursor] = useState(false);
  const em = useEm();
  const lang = v?.settings.language ?? initial?.lang ?? "nl";
  const edition = v?.settings.edition ?? initial?.edition ?? "psmr";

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
    <I18nProvider lang={lang} edition={edition}>
    <DisplayShell v={v} status={status} error={error} canControl={!!helloResult?.canControl} started={started} setStarted={setStarted} start={start} hideCursor={hideCursor} em={em} edition={edition} />
    </I18nProvider>
  );
}

function DisplayShell({ v, status, error, canControl, started, setStarted, start, hideCursor, em, edition }: { v: PublicView | null; status: string; error: string | null | undefined; canControl: boolean; started: boolean; setStarted: (b: boolean) => void; start: () => void; hideCursor: boolean; em: number; edition: Edition }) {
  const t = useT();
  const bo = edition === "bologna";
  return (
    <main data-edition={edition} data-motion={v?.motion ?? "full"} className={cn("stage relative h-[100dvh] w-screen select-none overflow-hidden bg-ink text-white", hideCursor && started && "cursor-none")}>
      <StageBackground accent={bo ? "#FF681F" : "#E60026"} image={v?.background} intensity={v?.phase === "QUESTION_ACTIVE" ? 0.55 : 1} beams={v?.motion !== "off"} skyline={!v || !["QUESTION_ACTIVE", "QUESTION_PREVIEW", "QUESTION_PAUSED", "QUESTION_CLOSED", "ANSWER_REVEAL", "ANSWER_DISTRIBUTION", "REVIEW", "ROUND_INTRO", "QUIZ_INTRO", "BREAK", "ADJES"].includes(v.phase)} />
      {v && <Preload urls={v.preload} />}
      {v ? <Screens v={v} em={em} soundOn={started} /> : (
        <div className="relative grid size-full place-items-center text-center">
          <div>
            <Logo size="xl" />
            <p className="mt-[2em] text-[1.6em] text-white/70">{error ? t(error) : t("Verbinden met de quiz…")}</p>
          </div>
        </div>
      )}
      {v && <Overlays v={v} soundOn={started} />}
      {v && <DisplayControls v={v} enabled={started && canControl} />}
      {v && bo && <MidnightOverlay v={v} sound={started} />}
      {status !== "online" && v && (
        <div className="absolute bottom-[1em] right-[1em] flex items-center gap-[0.5em] rounded-full bg-bad/20 px-[0.9em] py-[0.3em] text-[1em] text-[#ffb3bf] ring-1 ring-bad/40">
          <WifiOff className="size-[1em]" /> {t("Verbinding herstellen…")}
        </div>
      )}
      <AnimatePresence>
        {!started && (
          <motion.div exit={{ opacity: 0 }} className="absolute inset-0 z-50 grid place-items-center bg-ink/80 backdrop-blur-md">
            <div className="flex flex-col items-center gap-[1.6em] text-center">
              <Logo size="lg" />
              <p className="max-w-[30em] text-[1.4em] text-white/75">{t("Klik om het presentatiescherm te starten. Dit zet het geluid aan en opent het volledige scherm. Er speelt nooit vanzelf geluid af zonder deze klik.")}</p>
              <button onClick={start} className="title-lg flex items-center gap-[0.6em] bg-red px-[1.6em] py-[0.6em] text-[2em] text-offwhite shadow-[0_20px_60px_-20px_#E60026] [clip-path:polygon(4%_0,100%_0,96%_100%,0_100%)]">
                <Volume2 className="size-[1.2em]" /> {t("Presentatie starten")}
              </button>
              <button onClick={() => setStarted(true)} className="text-[1.1em] text-white/50 underline-offset-4 hover:underline">
                {t("Doorgaan zonder geluid")}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {started && !hideCursor && (
        <button onClick={toggleFullscreen} className="absolute right-[1em] top-[1em] z-40 rounded-full bg-white/10 p-[0.6em] text-white/70 hover:bg-white/20" aria-label={t("Volledig scherm")}>
          <Maximize className="size-[1.2em]" />
        </button>
      )}
    </main>
  );
}

/** Laadt de media van de volgende vraag alvast in */
function Preload({ urls }: { urls: string[] }) {
  useEffect(() => {
    for (const u of urls) {
      if (/\.(mp4|webm)$|video/i.test(u)) continue;
      const img = new Image();
      img.src = u;
    }
  }, [urls.join("|")]);
  return (
    <div className="hidden" aria-hidden>
      {urls.map((u) => (
        <link key={u} rel="prefetch" href={u} />
      ))}
    </div>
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
  useEffect(() => setVolume(v.volume), [v.volume]);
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
    if (v.phase === "ANSWER_REVEAL" && sfxOn(v, "reveal")) {
      play("reveal");
      const rv = v.reveal;
      if (rv && rv.totalAnswers > 0 && v.question?.type !== "challenge") setTimeout(() => play(rv.correctCount / rv.totalAnswers >= 0.5 ? "applause" : "wrong"), 1100);
    }
    if (v.phase === "ROUND_END" && was !== "ROUND_END" && sfxOn(v, "reveal")) play("applause");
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
  const t = useT();
  const bo = useEdition() === "bologna";
  switch (v.phase) {
    case "LOBBY":
      return bo ? <LobbyBologna v={v} soundOn={soundOn} /> : <Lobby v={v} soundOn={soundOn} />;
    case "QUIZ_INTRO":
      return v.settings.mechanics.openingAnimation ? (bo ? <BolognaOpening v={v} motionMode={v.motion} /> : <Opening v={v} motionMode={v.motion} />) : <Intro v={v} />;
    case "TEAMS_PARADE":
      return <Parade v={v} />;
    case "ROUND_INTRO":
      return bo ? <RoundIntroBologna r={v.round!} /> : <RoundIntroPsmr r={v.round!} />;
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
      return v.roundRanking?.length && v.round && !v.roundCloseAt ? <RoundRankingStage rows={v.roundRanking} round={v.round} adjesNext={!!v.settings.mechanics.adjes} /> : <RoundEnd v={v} now={now} />;
    case "LEADERBOARD":
      return v.leaderboardHidden || !v.leaderboard ? <SecretBoard /> : <LeaderboardStage rows={v.leaderboard} mode={v.leaderboardMode.mode} page={v.leaderboardMode.page} title={t("Algemene tussenstand")} roundLabel={v.round && !v.round.tiebreak ? t("Na ronde {n}", { n: v.round.number }) : undefined} />;
    case "ADJES":
      return v.adjes ? <AdjesStage v={v} sound={soundOn} /> : null;
    case "BREAK":
      return bo ? <BreakBologna v={v} now={now} /> : <BreakPsmr v={v} now={now} />;
    case "WHEEL":
      return <Wheel v={v} />;
    case "FINAL_INTRO":
      return bo ? <FinalIntroBologna motionMode={v.motion} /> : <FinalIntroPsmr motionMode={v.motion} />;
    case "FINAL_PODIUM": {
      const order = revealOrder(v.leaderboard ?? []);
      if (v.podiumStep > order.length) return <LeaderboardStage rows={v.leaderboard ?? []} mode="all" page={0} title={t("Eindstand")} />;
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
  const subtitle = (v.settings as any).subtitle || "Eindhoven – 31 december 2026";
  return (
    <div className="relative grid size-full grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] gap-[3em] px-[4em] pb-[3em] pt-[3em] portrait:grid-cols-1 portrait:grid-rows-[auto_minmax(0,1fr)] portrait:gap-[2em] portrait:px-[3em]">
      <section className="flex min-w-0 flex-col portrait:gap-[1.4em]">
        <div className="flex items-start justify-between gap-[1em]">
          <Logo size="md" src={v.logo} className="!text-[3.4em]" />
          <p className="label-caps pt-[0.6em] text-right text-[1.1em] text-gold">{subtitle}</p>
        </div>
        <h1 className="title-xl mt-[0.6em] text-balance text-[5.6em] text-offwhite">Wachten op de deelnemers</h1>
        <p className="title-lg mt-[0.3em] line-clamp-2 text-balance text-[1.9em] text-offwhite/70">{v.title}</p>
        <div className="mt-auto portrait:mt-0">
          <div className="flex items-center gap-[2em]">
            <div className="relative shrink-0 bg-red p-[0.6em] [clip-path:polygon(0_0,100%_0,100%_88%,88%_100%,0_100%)]">
              <QrCode text={v.joinUrl} size="14em" className="!rounded-none !shadow-none" />
            </div>
            <div className="min-w-0">
              <p className="title-lg text-balance text-[2.4em] text-offwhite">Scan en speel mee met je telefoon</p>
              <p className="mt-[0.7em] text-[1.2em] text-white/55">of ga naar</p>
              <p className="truncate text-[1.8em] font-semibold">{joinShort}</p>
            </div>
          </div>
          <div className="mt-[1.2em] flex items-end gap-[1em]">
            <span className="label-caps pb-[0.9em] text-[1.2em] text-white/55">Spelcode</span>
            <CodeDisplay code={v.code} className="title-xl text-[6.4em] text-offwhite" />
          </div>
        </div>
      </section>
      <section className="relative flex min-h-0 min-w-0 flex-col overflow-hidden bg-[#161616]/85 p-[2em] ring-1 ring-white/10 backdrop-blur-sm">
        <div className="absolute inset-x-0 top-0 h-[0.4em] bg-red" />
        <div className="mb-[1.2em] flex items-baseline gap-[0.5em]">
          <motion.span key={count} initial={{ scale: 1.5, color: "#E60026" }} animate={{ scale: 1, color: "#F7F5F0" }} className="title-xl tabular text-[5em]">
            {count}
          </motion.span>
          <span className="label-caps text-[1.4em] text-white/70">{unit} binnen</span>
          {v.locked && <span className="ml-auto bg-bad/20 px-[0.8em] py-[0.2em] text-[1em] font-semibold text-[#ffb3bf]">Deelnemen gesloten</span>}
        </div>
        {count === 0 ? (
          <div className="grid flex-1 place-items-center text-center">
            <div>
              <div className="mx-auto mb-[1em] flex w-fit gap-[0.5em]">
                {[0, 1, 2].map((i) => (
                  <motion.span key={i} className="size-[0.9em] bg-red [clip-path:polygon(0_0,100%_0,50%_100%)]" animate={{ opacity: [0.2, 1, 0.2], y: [0, -6, 0] }} transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.2 }} />
                ))}
              </div>
              <p className="text-[1.6em] text-white/60">Het eerste team mag zich melden.</p>
            </div>
          </div>
        ) : (
          <div className={cn("grid min-h-0 flex-1 content-start gap-[0.7em] overflow-hidden", count > 30 ? "grid-cols-4" : many ? "grid-cols-3" : "grid-cols-2")}>
            <AnimatePresence>
              {v.teams.map((t) => (
                <motion.div
                  key={t.id}
                  layout
                  initial={{ opacity: 0, x: 60, skewX: -12 }}
                  animate={{ opacity: t.online ? 1 : 0.45, x: 0, skewX: 0 }}
                  exit={{ opacity: 0, scale: 0.6 }}
                  transition={{ type: "spring", stiffness: 380, damping: 26 }}
                  className="flex min-w-0 items-center gap-[0.6em] border-l-[0.3em] border-red bg-white/[0.05] p-[0.5em] pr-[0.9em]"
                >
                  <TeamAvatar avatar={t.avatar} photo={t.photo} name={t.name} size={count > 30 ? "1.9em" : many ? "2.2em" : "2.8em"} />
                  <span className={cn("title-lg truncate", count > 30 ? "text-[1.15em]" : many ? "text-[1.35em]" : "text-[1.7em]")}>{t.name}</span>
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
  const t = useT();
  const tagline = v.settings.mechanics.openingTagline || t("Pak je telefoon. We gaan beginnen.");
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
          <Logo size="xl" src={v.logo} className="!text-[9em] drop-shadow-[0_0_60px_rgba(230,0,38,.6)]" />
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
  const t = useT();
  const n = v.teams.length;
  const cols = n <= 4 ? 2 : n <= 9 ? 3 : n <= 16 ? 4 : n <= 30 ? 5 : 6;
  const size = n <= 4 ? "6em" : n <= 9 ? "4.4em" : n <= 16 ? "3.4em" : "2.4em";
  return (
    <div className="flex size-full flex-col px-[4em] py-[3em]">
      <motion.h1 initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="title-xl text-center text-[5.4em]">
        {t("Vanavond strijden mee")}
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

function Countdown({ v, now }: { v: PublicView; now: number }) {
  const n = v.countdownEndsAt ? Math.max(1, Math.min(3, Math.ceil((v.countdownEndsAt - now) / 1000))) : 3;
  const t = useT();
  const color = ["#FF3D5A", "#F5C542", "#F7F5F0"][n - 1];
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
      <p className="absolute bottom-[3em] text-[1.6em] text-white/60">{v.question ? t("Vraag {n}", { n: v.question.number }) : t("Maak je klaar")}</p>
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
  const t = useT();

  // videofragment: vraagdeel (start → stop) en onthuldeel (revealStart → revealStop)
  const clip = q.clip;
  const segment = v.media.segment ?? "question";
  const seg = useRef<{ from: number; to: number | null }>({ from: clip?.start ?? 0, to: clip?.stop ?? null });
  useEffect(() => {
    if (v.media.seq === lastSeq.current) return;
    const first = lastSeq.current === -1;
    lastSeq.current = v.media.seq;
    const el = q.video ? videoRef.current : audioRef.current;
    if (!el) return;
    el.volume = Math.max(0, Math.min(1, v.volume / 100));
    const reveal = segment === "reveal" && clip && clip.revealStart !== null;
    seg.current = reveal ? { from: clip!.revealStart!, to: clip!.revealStop } : { from: clip?.start ?? 0, to: clip?.stop ?? null };
    if (v.media.restart || first || reveal) el.currentTime = seg.current.from;
    if (v.media.action === "play") {
      if (seg.current.to !== null && el.currentTime >= seg.current.to - 0.05) el.currentTime = seg.current.from;
      el.muted = !soundOn;
      void el.play().catch(() => {
        el.muted = true;
        void el.play().catch(() => {});
      });
    } else if (v.media.action === "pause") el.pause();
  }, [v.media, q.video, soundOn, v.volume, clip, segment]);

  // stop media bij onthullen (behalve als het onthuldeel van de video speelt)
  useEffect(() => {
    if (["ANSWER_REVEAL", "ANSWER_DISTRIBUTION"].includes(v.phase) && segment !== "reveal") {
      videoRef.current?.pause();
      audioRef.current?.pause();
    }
  }, [v.phase, segment]);

  const onTime = (e: React.SyntheticEvent<HTMLMediaElement>) => {
    const el = e.currentTarget;
    const to = seg.current.to;
    if (to !== null && el.currentTime >= to) {
      el.pause();
      el.currentTime = to;
      onEnded();
    }
  };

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
        tool={v.tool}
        challengeEntries={v.challengeEntries}
        teamName={(id) => v.teams.find((t) => t.id === id)?.name ?? ""}
        teams={v.teams}
        answeredIds={v.answeredIds}
        eligibleTeams={v.eligibleTeams}
        motion={v.motion}
        mediaSlot={
          q.video ? (
            <video ref={videoRef} src={q.video + (clip ? `#t=${clip.start}` : "")} playsInline preload="auto" onEnded={onEnded} onTimeUpdate={onTime} className="max-h-full w-full bg-black object-contain shadow-2xl ring-1 ring-white/10" />
          ) : undefined
        }
      />
      {q.audio && (
        <>
          <audio ref={audioRef} src={q.audio} preload="auto" onPlay={() => setAudioPlaying(true)} onPause={() => setAudioPlaying(false)} onEnded={onEnded} onTimeUpdate={onTime} />
          <div className="absolute bottom-[1.6em] left-[3.2em] flex items-center gap-[0.6em] rounded-full bg-white/[0.07] px-[1em] py-[0.4em] text-[1.2em] ring-1 ring-white/10">
            <Music2 className="size-[1em] text-pink" />
            <span>{audioPlaying ? t("Fragment speelt") : t("Geluidsfragment")}</span>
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
  const t = useT();
  const left = v.roundCloseAt ? Math.max(0, Math.ceil((v.roundCloseAt - now) / 1000)) : null;
  useEffect(() => {
    if (v.roundWinners?.length) void fireConfetti("small");
  }, [v.roundWinners?.length]);
  return (
    <div className="grid size-full place-items-center text-center">
      <div>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="font-display text-[2.2em] font-bold" style={{ color: r?.color }}>
          {r?.tiebreak ? t("Beslissingsvraag") : t("Ronde {n}", { n: r?.number ?? "" })}
        </motion.p>
        <motion.h1 initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="title-xl text-[8em]">
          {t("Einde ronde")}
        </motion.h1>
        {left !== null && (
          <p className="mt-[1em] text-[2em] text-gold">
            {t("Nog")} <span className="font-display tabular font-extrabold">{left}</span> {t("seconden om je antwoorden aan te passen")}
          </p>
        )}
        {left === null && v.settings.revealMode !== "question" && !r?.tiebreak && !v.roundWinners && <p className="mt-[0.8em] text-[1.8em] text-white/65">{t("Zo meteen onthullen we de antwoorden.")}</p>}
        {v.roundWinners && v.roundWinners.length > 0 && (
          <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.5, type: "spring" }} className="mx-auto mt-[1.6em] w-fit rounded-[1.4em] bg-gold/10 px-[2em] py-[1.2em] ring-1 ring-gold/40">
            <p className="flex items-center justify-center gap-[0.4em] text-[1.4em] font-semibold text-gold">
              <Trophy className="size-[1.1em]" /> {t("Winnaar van deze ronde")}
            </p>
            <p className="font-display gold-text mt-[0.2em] text-[3.4em] font-extrabold">{v.roundWinners.map((w) => w.name).join(" & ")}</p>
            <p className="text-[1.4em] text-white/70">{t("{n} punten deze ronde", { n: v.roundWinners[0].points })}</p>
          </motion.div>
        )}
      </div>
    </div>
  );
}

function SecretBoard() {
  const t = useT();
  return (
    <div className="grid size-full place-items-center text-center">
      <div>
        <Crown className="mx-auto size-[6em] text-gold" />
        <h1 className="title-xl mt-[0.3em] text-[7em]">{t("De stand blijft geheim")}</h1>
        <p className="mt-[0.4em] text-[1.8em] text-white/65">{t("Na de laatste ronde onthullen we wie er wint.")}</p>
      </div>
    </div>
  );
}

/* ---------------- pauze ---------------- */

/* ---------------- rad van fortuin ---------------- */

const WHEEL_COLORS = ["#E60026", "#F7F5F0", "#FF3D5A", "#F5C542", "#2BD16B", "#FF7A1A", "#2457E6", "#8C8C8C"];

function Wheel({ v }: { v: PublicView }) {
  const w = v.wheel;
  const items = w?.items ?? [];
  const n = Math.max(2, items.length);
  const seg = 360 / n;
  const target = w && w.resultIndex !== null ? 360 * 6 + (360 - (w.resultIndex * seg + seg / 2)) : 0;
  const [done, setDone] = useState(false);
  const t = useT();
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
                <path d={`M0,0 L${96 * Math.cos(a0)},${96 * Math.sin(a0)} A96,96 0 ${large} 1 ${96 * Math.cos(a1)},${96 * Math.sin(a1)} Z`} fill={WHEEL_COLORS[i % WHEEL_COLORS.length]} stroke="#111111" strokeWidth={1.2} />
                <text x={58 * Math.cos(am)} y={58 * Math.sin(am)} fill="#fff" fontSize={n > 8 ? 7 : 9} fontWeight={700} textAnchor="middle" dominantBaseline="middle" transform={`rotate(${i * seg + seg / 2}, ${58 * Math.cos(am)}, ${58 * Math.sin(am)})`}>
                  {it.length > 14 ? it.slice(0, 13) + "…" : it}
                </text>
              </g>
            );
          })}
          <circle r={14} fill="#111111" stroke="#fff" strokeWidth={2} />
        </motion.svg>
      </div>
      <div>
        <h1 className="font-display text-[4.4em] font-extrabold">{t("Rad van fortuin")}</h1>
        <AnimatePresence>
          {done && w?.resultIndex != null && (
            <motion.p initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} className="font-display gold-text mt-[0.4em] text-balance text-[5em] font-extrabold leading-tight">
              {items[w.resultIndex]}
            </motion.p>
          )}
        </AnimatePresence>
        {!done && <p className="mt-[0.6em] text-[2em] text-white/60">{t("Het rad draait…")}</p>}
      </div>
    </div>
  );
}

/* ---------------- finale ---------------- */

function Finished({ v }: { v: PublicView }) {
  const rows = v.leaderboard ?? [];
  const t = useT();
  return rows.length ? <LeaderboardStage rows={rows} mode={rows.length > 10 ? "all" : "top10"} page={0} title={t("Eindstand")} subtitle={t("Bedankt voor het meespelen aan {title}!", { title: v.title })} /> : (
    <div className="grid size-full place-items-center text-center">
      <h1 className="font-display text-[6em] font-extrabold">{t("Bedankt voor het meespelen!")}</h1>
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
  const t = useT();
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
                <span className="font-semibold">{j.name}</span> {t("doet mee!")}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
      <AnimatePresence>
        {v.highlight && (
          <motion.div initial={{ opacity: 0, scale: 0.6, rotate: -6 }} animate={{ opacity: 1, scale: 1, rotate: -2 }} exit={{ opacity: 0, scale: 0.8 }} transition={{ type: "spring", stiffness: 220, damping: 16 }} className="absolute inset-0 grid place-items-center bg-ink/60 backdrop-blur-sm">
            <div className="max-w-[60em] rounded-[1.6em] bg-gold px-[2.4em] py-[1.6em] text-center text-ink shadow-[0_40px_120px_-30px_#F5C542]">
              <p className="text-[1.5em] font-semibold opacity-75">{t("{name} antwoordde:", { name: v.highlight.teamName })}</p>
              <p className="font-display mt-[0.2em] text-balance text-[4.4em] font-extrabold leading-tight [overflow-wrap:anywhere]">“{v.highlight.text}”</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {v.streaks.length > 0 && (
          <motion.div key={v.streaks.map((s) => s.teamId).join()} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ delay: 1.2 }} className="absolute bottom-[2em] right-[2em] flex items-center gap-[0.6em] rounded-[1em] bg-gradient-to-r from-pink to-[#FF7A1A] px-[1.2em] py-[0.6em] shadow-[0_20px_50px_-20px_#FF3D5A]">
            <Flame className="size-[2em]" />
            <div>
              <p className="font-display text-[1.6em] font-extrabold leading-tight">{v.streaks.map((s) => s.name).join(", ")}</p>
              <p className="text-[1.1em] font-semibold">{t("{n} goed op rij!", { n: v.streaks[0].streak })}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
