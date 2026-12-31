"use client";

import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Coffee, Eye, ListOrdered, Play, Pause, Keyboard } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PublicView } from "@/shared/game";
import { emitAck } from "@/lib/realtime";
import { cn } from "@/components/ui";
import { useT } from "@/components/i18n";

type Cmd = Record<string, unknown> & { type: string };

const ACTIVE = ["QUESTION_ACTIVE", "QUESTION_PAUSED"];

/**
 * Bediening rechtstreeks vanaf het presentatiescherm (toetsenbord + muisbalk onderin).
 * Alleen beschikbaar als de quizmaster in deze browser is ingelogd. Alle acties gaan via
 * dezelfde centrale spelstatus als het regiepaneel; er is geen tweede, lokale quizstatus.
 */
export function DisplayControls({ v, enabled }: { v: PublicView; enabled: boolean }) {
  const t = useT();
  const [barVisible, setBarVisible] = useState(false);
  const [barAllowed, setBarAllowed] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const pending = useRef<{ cmd: Cmd; until: number } | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const say = useCallback((msg: string, ms = 2600) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), ms);
  }, []);

  const send = useCallback(
    async (cmd: Cmd) => {
      const res = await emitAck<{ confirm?: string }>("display:cmd", cmd);
      if (res.ok) return;
      if (res.confirm) {
        pending.current = { cmd: { ...cmd, force: true }, until: Date.now() + 4000 };
        say(`${res.error} ${t("Druk nogmaals op Enter om toch door te gaan.")}`, 4000);
      } else say(res.error ?? t("Dat lukte niet."));
    },
    [say],
  );

  /** acties die een bevestiging vragen: tweede keer dezelfde toets binnen 4 seconden */
  const confirmThen = useCallback(
    (cmd: Cmd, question: string) => {
      const p = pending.current;
      if (p && p.until > Date.now() && p.cmd.type === cmd.type) {
        pending.current = null;
        setToast(null);
        return void send(p.cmd);
      }
      pending.current = { cmd, until: Date.now() + 4000 };
      say(`${t(question)} ${t("Druk nogmaals om te bevestigen.")}`, 4000);
    },
    [send, say],
  );

  const next = useCallback(() => {
    const p = pending.current;
    if (p && p.until > Date.now() && p.cmd.type === "next") {
      pending.current = null;
      setToast(null);
      return void send(p.cmd);
    }
    if (ACTIVE.includes(v.phase)) return confirmThen({ type: "next" }, "Antwoorden sluiten?");
    void send({ type: "next" });
  }, [v.phase, send, confirmThen]);

  const prev = useCallback(() => confirmThen({ type: "prev" }, "Terug naar de vorige vraag?"), [confirmThen]);

  const timer = useCallback(() => {
    const q = v.question;
    if (q?.type === "challenge" && q.challenge?.tool === "stopwatch" && v.tool?.startedAt != null) return void send({ type: "tool", op: "stop" });
    if (v.phase === "QUESTION_PREVIEW") void send({ type: "startTimer" });
    else if (ACTIVE.includes(v.phase)) void send({ type: "toggleTimer" });
    else say(t("Er loopt nu geen timer."));
  }, [v, send, say]);

  const reveal = useCallback(() => {
    if (["QUESTION_CLOSED", "REVIEW"].includes(v.phase)) void send({ type: "reveal" });
    else if (ACTIVE.includes(v.phase)) say(t("Sluit eerst de antwoorden (Enter)."));
    else say(t("Er is nu niets om te onthullen."));
  }, [v.phase, send, say]);

  const board = useCallback(() => {
    if (v.phase === "LEADERBOARD") void send({ type: "back" });
    else void send({ type: "leaderboard" });
  }, [v.phase, send]);

  const pauseScreen = useCallback(() => {
    if (v.phase === "BREAK") void send({ type: "back" });
    else if (ACTIVE.includes(v.phase) || v.phase === "COUNTDOWN") say(t("Sluit eerst de vraag voor een pauze."));
    else void send({ type: "break" });
  }, [v.phase, send, say]);

  const showBar = useCallback(() => {
    setBarVisible(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setBarVisible(false), 3500);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement).closest?.("input, textarea, select")) return;
      const k = e.key;
      const handled = (fn: () => void) => {
        e.preventDefault();
        fn();
      };
      if (k === "ArrowRight") handled(next);
      else if (k === "Enter") handled(next);
      else if (k === "ArrowLeft") handled(prev);
      else if (k === " ") handled(timer);
      else if (k === "r" || k === "R") handled(reveal);
      else if (k === "l" || k === "L") handled(board);
      else if (k === "p" || k === "P") handled(pauseScreen);
      else if (k === "h" || k === "H")
        handled(() => {
          setBarAllowed((b) => {
            say(b ? t("Bediening verborgen (H om te tonen)") : t("Bediening zichtbaar bij de onderrand"));
            if (b) setBarVisible(false);
            return !b;
          });
        });
      else if (k === "?") handled(() => setHelpOpen((x) => !x));
      else if (k === "Escape" && ["LEADERBOARD", "BREAK", "WHEEL"].includes(v.phase)) handled(() => void send({ type: "back" }));
    };
    const onMove = (e: MouseEvent) => {
      if (barAllowed && e.clientY > window.innerHeight - Math.max(110, window.innerHeight * 0.12)) showBar();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousemove", onMove);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousemove", onMove);
    };
  }, [enabled, next, prev, timer, reveal, board, pauseScreen, showBar, barAllowed, say, send, v.phase]);

  if (!enabled) return null;
  const running = ACTIVE.includes(v.phase) && v.timer.running;
  const btn = "flex items-center gap-[0.45em] px-[0.9em] py-[0.5em] text-[1em] font-bold uppercase tracking-wide text-offwhite hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red";
  return (
    <>
      <AnimatePresence>
        {barVisible && barAllowed && (
          <motion.nav
            aria-label={t("Bediening presentatiescherm")}
            initial={{ y: "120%", opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "120%", opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            onMouseEnter={showBar}
            onMouseMove={showBar}
            data-testid="display-controlbar"
            className="absolute inset-x-0 bottom-[1.2em] z-[60] mx-auto flex w-fit items-center gap-[0.2em] bg-anthracite/95 p-[0.3em] text-[1.05em] shadow-[0_20px_60px_-10px_rgba(0,0,0,.9)] ring-1 ring-white/15 backdrop-blur"
          >
            <button className={btn} onClick={prev}>
              <ChevronLeft className="size-[1.2em]" /> {t("Vorige")}
            </button>
            <button className={btn} onClick={timer}>
              {running ? <Pause className="size-[1.1em]" /> : <Play className="size-[1.1em]" />} {running ? t("Timer pauze") : t("Start timer")}
            </button>
            <button className={btn} onClick={pauseScreen}>
              <Coffee className="size-[1.1em]" /> {t("Pauze")}
            </button>
            <button className={btn} onClick={reveal}>
              <Eye className="size-[1.1em]" /> {t("Toon antwoord")}
            </button>
            <button className={cn(btn, "bg-red hover:bg-red/85")} onClick={next}>
              {t("Volgende")} <ChevronRight className="size-[1.2em]" />
            </button>
            <button className={btn} onClick={board}>
              <ListOrdered className="size-[1.1em]" /> {t("Klassement")}
            </button>
            <button className={cn(btn, "px-[0.6em]")} onClick={() => setHelpOpen((x) => !x)} aria-label={t("Sneltoetsen")}>
              <Keyboard className="size-[1.1em]" />
            </button>
          </motion.nav>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {toast && (
          <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} role="status" className="absolute left-1/2 top-[1.2em] z-[61] max-w-[46em] -translate-x-1/2 bg-anthracite/95 px-[1.2em] py-[0.6em] text-center text-[1.2em] font-semibold text-offwhite ring-1 ring-red/60">
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {helpOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-[62] grid place-items-center bg-black/70" onClick={() => setHelpOpen(false)}>
            <div className="bg-anthracite p-[2em] ring-1 ring-white/15">
              <p className="title-lg text-[2em]">{t("Sneltoetsen op dit scherm")}</p>
              <dl className="mt-[0.8em] grid grid-cols-[auto_1fr] gap-x-[1.4em] gap-y-[0.35em] text-[1.25em]">
                {[
                  ["→", "Volgende"],
                  ["←", "Vorige vraag"],
                  ["Spatie", "Timer starten / pauzeren"],
                  ["Enter", "Volgende fase (sluiten vraagt bevestiging)"],
                  ["R", "Antwoord onthullen"],
                  ["L", "Klassement tonen / sluiten"],
                  ["P", "Pauzescherm"],
                  ["F", "Volledig scherm"],
                  ["H", "Bediening verbergen / tonen"],
                ].map(([k, d]) => (
                  <div key={k} className="contents">
                    <dt className="font-display bg-white/10 px-[0.5em] text-center font-bold">{t(k)}</dt>
                    <dd className="text-white/80">{t(d)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
