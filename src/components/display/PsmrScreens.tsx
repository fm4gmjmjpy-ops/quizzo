"use client";

import { AnimatePresence, motion } from "motion/react";
import { Clapperboard, Gavel, Lightbulb, Play, Star, Timer, CalendarDays, CircleHelp } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import type { PublicRound, PublicView } from "@/shared/game";
import { brand } from "@/config/brand";
import { CodeDisplay, fireConfetti, Fireworks, Logo, QrCode, Skyline, VMark } from "@/components/stage";

const AUTO_THEMES = ["kennis", "internet", "nutteloos", "hollywood", "markt", "review", "jaar", "challenge"] as const;

export function themeOf(r: Pick<PublicRound, "theme" | "number" | "tiebreak">): string {
  if (r.tiebreak) return "tiebreak";
  if (r.theme && r.theme !== "auto") return r.theme;
  return AUTO_THEMES[(r.number - 1) % AUTO_THEMES.length];
}

/* ------------------------------------------------------------------ */
/* Opening                                                              */
/* ------------------------------------------------------------------ */

/** Openingsanimatie (± 7 s). Geen geluid: het scherm speelt pas geluid af na een klik. */
export function Opening({ v, motionMode }: { v: PublicView; motionMode: string }) {
  const [skipped, setSkipped] = useState(motionMode !== "full");
  const d = (s: number) => (skipped ? 0 : s);
  useEffect(() => {
    if (skipped) return;
    const t = setTimeout(() => void fireConfetti("party"), 5200);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSkipped(true);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [skipped]);
  const subtitle = (v.settings as any).subtitle || brand.subtitle;
  const tagline = v.settings.mechanics.openingTagline || brand.tagline;
  return (
    <div className="relative grid size-full place-items-center overflow-hidden">
      {/* rode lichtstralen die tot een V samenkomen */}
      {[-1, 1].map((side) => (
        <motion.div
          key={side}
          className="absolute left-1/2 top-[-20%] h-[95%] w-[0.9em] origin-bottom bg-red shadow-[0_0_3em_1em_rgba(230,0,38,.55)]"
          style={{ rotate: side * 34 }}
          initial={{ scaleY: 0, opacity: 0 }}
          animate={{ scaleY: 1, opacity: [0, 1, 1, 0.35] }}
          transition={{ duration: d(1.4), delay: d(0.2), ease: [0.7, 0, 0.2, 1] }}
        />
      ))}
      <motion.div className="absolute inset-0 bg-white" initial={{ opacity: 0 }} animate={{ opacity: skipped ? 0 : [0, 0.85, 0] }} transition={{ duration: 0.6, delay: 1.5 }} />
      {!skipped && <Fireworks className="text-[1.4vw]" />}
      <motion.div className="absolute inset-x-0 bottom-0 h-[30%]" initial={{ y: "100%" }} animate={{ y: 0 }} transition={{ duration: d(1.6), delay: d(1.6), ease: [0.16, 1, 0.3, 1] }}>
        <Skyline className="h-full" />
      </motion.div>
      {/* Brabantse blokjes schuiven binnen */}
      <motion.div className="amb-checker absolute inset-x-0 top-0 h-[0.8em]" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: d(1.2), delay: d(0.4) }} />
      <div className="relative flex flex-col items-center px-[4em] text-center">
        <motion.p className="text-[2em] font-bold uppercase text-gold" initial={{ opacity: 0, letterSpacing: "1.4em" }} animate={{ opacity: 1, letterSpacing: "0.5em" }} transition={{ delay: d(0.9), duration: d(1.1) }}>
          Huize PSMR presenteert
        </motion.p>
        {v.logo && (
          <motion.div initial={{ scale: 3, opacity: 0, filter: "blur(20px)" }} animate={{ scale: 1, opacity: 1, filter: "blur(0px)" }} transition={{ duration: d(0.7), delay: d(1.5), ease: [0.2, 0.9, 0.2, 1] }} className="mt-[0.3em]">
            <Logo src={v.logo} className="!text-[5em]" />
          </motion.div>
        )}
        <h1 className="title-xl mt-[0.3em] text-balance text-[6.6em] leading-[0.95] text-offwhite">
          {"De grote Oud & Nieuw pubquiz".split(" ").map((w, i) => (
            <motion.span key={i} className="mr-[0.22em] inline-block" initial={{ y: "60%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: d(2.3 + i * 0.1), duration: d(0.5), ease: [0.16, 1, 0.3, 1] }}>
              {w}
            </motion.span>
          ))}
        </h1>
        <motion.p
          className="title-xl text-[13em] leading-[0.9] text-transparent [-webkit-text-stroke:0.03em_#E60026]"
          style={{ textShadow: "0 0 0.2em rgba(230,0,38,.85), 0 0 0.5em rgba(230,0,38,.5)", animation: skipped ? undefined : "flicker 3s linear 4.2s infinite" }}
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: d(3.2), type: "spring", stiffness: 180, damping: 12 }}
        >
          2026
        </motion.p>
        <motion.p className="title-lg text-[2.6em] tracking-[0.6em] text-offwhite" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: d(3.9) }}>
          Eindhoven
        </motion.p>
        <motion.p className="label-caps mt-[0.4em] text-[1.4em] text-gold" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: d(4.3) }}>
          {subtitle}
        </motion.p>
        <motion.p className="title-lg mt-[0.5em] bg-red px-[0.6em] py-[0.15em] text-[2.2em] text-offwhite" style={{ transform: "skewX(-8deg)" }} initial={{ opacity: 0, x: -60 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: d(4.7), duration: d(0.5) }}>
          {tagline}
        </motion.p>
      </div>
      {!skipped && (
        <button onClick={() => setSkipped(true)} className="absolute bottom-[1.4em] right-[1.6em] z-10 rounded-full bg-white/10 px-[1em] py-[0.35em] text-[1em] text-white/70 hover:bg-white/20">
          Intro overslaan (Esc)
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Rondeïntroductie: elk thema een eigen motief                         */
/* ------------------------------------------------------------------ */

function Motif({ theme, color }: { theme: string; color: string }) {
  const icon = "size-full";
  const box = (children: ReactNode) => <div className="relative size-[24em] text-offwhite">{children}</div>;
  switch (theme) {
    case "kennis":
      return box(
        <div className="grid size-full grid-cols-3 gap-[1em]">
          {Array.from({ length: 9 }).map((_, i) => (
            <motion.div key={i} className="grid place-items-center rounded-full" initial={{ opacity: 0.15 }} animate={{ opacity: [0.15, 1, i % 2 ? 0.4 : 1] }} transition={{ delay: 0.4 + i * 0.12, duration: 0.6 }}>
              <Lightbulb className="size-[70%]" style={{ color: i === 4 ? color : undefined, filter: `drop-shadow(0 0 .5em ${i === 4 ? color : "#ffd9a0"})` }} />
            </motion.div>
          ))}
        </div>,
      );
    case "internet":
      return box(
        <motion.div className="relative grid size-full place-items-center rounded-[2em] border-[0.5em] border-offwhite/80 bg-black/50" initial={{ rotate: -4, scale: 0.8 }} animate={{ rotate: 2, scale: 1 }} transition={{ type: "spring", stiffness: 120 }}>
          <div className="absolute inset-0 rounded-[1.5em]" style={{ background: "repeating-linear-gradient(0deg, rgba(255,255,255,.05) 0 2px, transparent 2px 6px)" }} />
          <div className="grid size-[9em] place-items-center rounded-full bg-red shadow-[0_0_3em_rgba(230,0,38,.7)]">
            <Play className="ml-[0.4em] size-[5em] fill-offwhite" />
          </div>
          <div className="absolute inset-x-[1.6em] bottom-[1.6em] h-[0.6em] rounded-full bg-white/20">
            <motion.div className="h-full rounded-full bg-red" initial={{ width: "0%" }} animate={{ width: "64%" }} transition={{ duration: 2.4, delay: 0.5 }} />
          </div>
        </motion.div>,
      );
    case "nutteloos":
      return box(
        <>
          {[
            [10, 8, 9, -14],
            [52, 2, 13, 10],
            [30, 44, 16, -4],
            [70, 52, 8, 18],
            [2, 60, 7, 8],
          ].map(([x, y, s, r], i) => (
            <motion.span key={i} className="title-xl absolute" style={{ left: `${x}%`, top: `${y}%`, fontSize: `${s}em`, color: i === 2 ? color : undefined, rotate: r }} initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 + i * 0.15, type: "spring", stiffness: 160, damping: 9 }}>
              ?
            </motion.span>
          ))}
        </>,
      );
    case "hollywood":
      return box(
        <>
          <motion.div className="absolute inset-x-[-4em] top-[8em] flex h-[8em] -rotate-12 gap-[0.6em] bg-black px-[0.6em] py-[1.2em]" initial={{ x: 300 }} animate={{ x: 0 }} transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-full flex-1 rounded-[0.3em] bg-gradient-to-br from-white/25 to-white/5" />
            ))}
          </motion.div>
          <Clapperboard className="absolute bottom-0 right-0 size-[11em]" style={{ color }} />
        </>,
      );
    case "markt":
      return box(
        <>
          {[
            ["€ 1,–", 6, 6, -10],
            ["€ 6.200.000", 0, 40, 6],
            ["Bieden", 40, 70, -4],
          ].map(([t, x, y, r], i) => (
            <motion.div key={i} className="title-lg absolute rounded-[0.4em] bg-offwhite px-[0.6em] py-[0.2em] text-[3em] text-anthracite shadow-xl" style={{ left: `${x}%`, top: `${y}%`, rotate: r as number, background: i === 1 ? color : undefined, color: i === 1 ? "#F7F5F0" : undefined }} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.3 + i * 0.25, type: "spring" }}>
              {t}
            </motion.div>
          ))}
          <Gavel className="absolute bottom-[-1em] right-[-1em] size-[9em] text-gold" />
        </>,
      );
    case "review":
      return box(
        <div className="flex size-full flex-col justify-center gap-[1.4em]">
          <div className="flex gap-[0.4em]">
            {Array.from({ length: 5 }).map((_, i) => (
              <motion.div key={i} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.3 + i * 0.12 }}>
                <Star className="size-[4em]" style={i === 0 ? { color: "#F5C542", fill: "#F5C542" } : { opacity: 0.25 }} />
              </motion.div>
            ))}
          </div>
          <motion.p className="title-xl text-[5em]" style={{ color }} initial={{ opacity: 0, rotate: -8, scale: 1.6 }} animate={{ opacity: 1, rotate: -6, scale: 1 }} transition={{ delay: 1.1, type: "spring" }}>
            NOOIT MEER
          </motion.p>
        </div>,
      );
    case "jaar":
      return box(
        <motion.div className="flex size-full flex-col overflow-hidden rounded-[1.4em] bg-offwhite text-anthracite shadow-2xl" initial={{ rotateX: 80, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} transition={{ duration: 0.9 }}>
          <div className="label-caps bg-red py-[0.6em] text-center text-[2em] text-offwhite">December</div>
          <div className="grid flex-1 place-items-center">
            <span className="title-xl text-[11em] leading-none">31</span>
          </div>
          <div className="title-lg pb-[0.6em] text-center text-[3em]">2026</div>
        </motion.div>,
      );
    case "challenge":
      return box(
        <motion.div className="relative grid size-full place-items-center" initial={{ rotate: -30, scale: 0.6 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: "spring", stiffness: 90 }}>
          <Timer className="size-full" strokeWidth={1.4} style={{ color }} />
          <span className="title-xl absolute top-[44%] text-[4.4em]">+2</span>
        </motion.div>,
      );
    case "tiebreak":
      return box(<CircleHelp className={icon} style={{ color }} />);
    default:
      return box(<CalendarDays className={icon} />);
  }
}

export function RoundIntroPsmr({ r }: { r: PublicRound }) {
  const theme = themeOf(r);
  const color = r.tiebreak ? "#F5C542" : "#E60026";
  return (
    <div className="relative size-full overflow-hidden">
      {r.image && <img src={r.image} alt="" className="absolute inset-0 size-full object-cover opacity-25" />}
      {/* diagonale rode band */}
      <motion.div className="absolute inset-y-[-10%] left-[-10%] w-[62%] -skew-x-[14deg] bg-red" style={{ background: r.tiebreak ? "#8f6b00" : undefined }} initial={{ x: "-110%" }} animate={{ x: 0 }} transition={{ duration: 0.8, ease: [0.7, 0, 0.2, 1] }} />
      <motion.div className="absolute inset-y-[-10%] left-[50%] w-[1.2em] -skew-x-[14deg] bg-offwhite" initial={{ y: "-120%" }} animate={{ y: 0 }} transition={{ duration: 0.7, delay: 0.35, ease: [0.7, 0, 0.2, 1] }} />
      <motion.span className="title-xl absolute bottom-[-0.12em] left-[0.1em] text-[34em] leading-[0.75] text-black/25" initial={{ opacity: 0, x: -100 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4, duration: 1 }}>
        {r.tiebreak ? "!" : r.number}
      </motion.span>
      <div className="relative grid size-full grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] items-center gap-[4em] px-[5em] portrait:grid-cols-1">
        <div className="min-w-0">
          <motion.p className="label-caps text-[2.2em] text-offwhite/85" initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}>
            {r.tiebreak ? "Beslissingsvraag" : `Ronde ${r.number} van 8`}
          </motion.p>
          <motion.h1 className="title-xl mt-[0.1em] text-balance text-[7.4em] text-offwhite drop-shadow-[0_0.08em_0_rgba(0,0,0,.35)]" initial={{ opacity: 0, x: -80, filter: r.mystery ? "blur(24px)" : "blur(0px)" }} animate={{ opacity: 1, x: 0, filter: "blur(0px)" }} transition={{ delay: 0.75, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}>
            {r.title}
          </motion.h1>
          {r.description && (
            <motion.p className="mt-[0.6em] max-w-[24em] text-balance text-[1.8em] font-medium text-offwhite/90" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.3 }}>
              {r.description}
            </motion.p>
          )}
          <motion.p className="label-caps mt-[1.2em] text-[1.3em] text-offwhite/70" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.5 }}>
            {r.questionCount} {theme === "challenge" ? (r.questionCount === 1 ? "challenge" : "challenges") : r.questionCount === 1 ? "vraag" : "vragen"}
          </motion.p>
        </div>
        <motion.div className="justify-self-center portrait:hidden" initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.9, duration: 0.6 }}>
          <Motif theme={theme} color={color} />
        </motion.div>
      </div>
      <Skyline className="absolute inset-x-0 bottom-0 h-[16%] opacity-70" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pauze                                                                */
/* ------------------------------------------------------------------ */

export function BreakPsmr({ v, now }: { v: PublicView; now: number }) {
  const b = v.breakInfo;
  const left = b?.endsAt ? Math.max(0, b.endsAt - now) : null;
  const mm = left !== null ? Math.floor(left / 60000) : 0;
  const ss = left !== null ? Math.floor((left % 60000) / 1000) : 0;
  return (
    <div className="relative grid size-full grid-cols-[minmax(0,1fr)_auto] items-center gap-[4em] px-[6em]">
      <div>
        <VMark className="w-[6em]" />
        <h1 className="title-xl mt-[0.2em] text-[10em] text-offwhite">Even pauze</h1>
        <p className="mt-[0.3em] max-w-[24em] text-balance text-[2.1em] text-offwhite/80">{b?.message}</p>
        {left !== null && (
          <p className="title-xl tabular mt-[0.3em] text-[9em]" style={{ color: left < 60000 ? "#F5C542" : "#F7F5F0" }}>
            {mm}:{String(ss).padStart(2, "0")}
          </p>
        )}
        {left === 0 && <p className="label-caps text-[2em] text-gold">We gaan zo weer beginnen</p>}
      </div>
      {b?.showQr && (
        <div className="flex flex-col items-center gap-[1em]">
          <QrCode text={v.joinUrl} size="15em" />
          <p className="text-[1.3em] text-white/70">Nog niet aangemeld? Scan en doe mee.</p>
          <CodeDisplay code={v.code} className="text-[3em]" />
        </div>
      )}
      <Skyline className="absolute inset-x-0 bottom-0 h-[20%]" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Finale: 3-2-1 en de titel                                            */
/* ------------------------------------------------------------------ */

export function FinalIntroPsmr({ motionMode }: { motionMode: string }) {
  const [n, setN] = useState(motionMode === "full" ? 3 : 0);
  useEffect(() => {
    if (n <= 0) {
      void fireConfetti("gold");
      return;
    }
    const t = setTimeout(() => setN((x) => x - 1), 1000);
    return () => clearTimeout(t);
  }, [n]);
  return (
    <div className="relative grid size-full place-items-center overflow-hidden text-center">
      <AnimatePresence mode="popLayout">
        {n > 0 ? (
          <motion.span key={n} className="title-xl text-[26em] text-red neon-red" initial={{ scale: 2.2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ type: "spring", stiffness: 240, damping: 18 }}>
            {n}
          </motion.span>
        ) : (
          <motion.div key="title" initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} className="relative px-[3em]">
            <Fireworks className="text-[1.4vw]" />
            <p className="label-caps text-[2em] text-gold">Het moment van de waarheid</p>
            <h1 className="title-xl gold-text mt-[0.15em] text-balance text-[8.4em]">De onbetwiste kampioenen van Huize PSMR 2026</h1>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
