"use client";

/**
 * La Grande Notte – Bologna: de schermen die per editie verschillen (wachtkamer, opening,
 * ronde-intro als ansichtkaart, pauze, finale-intro en de middernachtviering).
 * Alle tekst is Engels; de Nederlandse quiz gebruikt deze componenten nooit.
 */
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { PublicRound, PublicView } from "@/shared/game";
import { isSoundOn, type QuizSettings } from "@/shared/quiz";
import { useServerTime } from "@/lib/realtime";
import { play } from "@/lib/sfx";
import { cn } from "@/components/ui";
import { CodeDisplay, fireConfetti, Fireworks, QrCode, TeamAvatar } from "@/components/stage";
import { BO, BolognaSkyline, BolognaWordmark, FloatingStickers, Sticker, StringLights, Tricolore, Vespa } from "@/components/stage/bologna";
import { themeOf } from "./PsmrScreens";
import { BOLOGNA_COPY } from "@/shared/bologna-copy";

/* ------------------------------------------------------------------ */
/* Tijd tot middernacht in Rome (Europe/Rome)                           */
/* ------------------------------------------------------------------ */

export function msToRomeMidnight(now: number) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date(now));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const since = (get("hour") * 3600 + get("minute") * 60 + get("second")) * 1000 + (now % 1000);
  return 86400000 - since;
}

function hms(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}:${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/** kleine klok: ‘Midnight in Bologna in 3:12:08’ (alleen zichtbaar binnen 12 uur) */
export function RomeCountdown({ className }: { className?: string }) {
  const now = useServerTime(true, 2);
  const left = msToRomeMidnight(now);
  if (left > 12 * 3600 * 1000) return null;
  return (
    <div className={cn("inline-flex items-center gap-[0.6em] rounded-full bg-[#10152D]/85 px-[1em] py-[0.35em] ring-1 ring-gold/50 backdrop-blur", className)} data-testid="rome-countdown">
      <span className="text-[1.1em]">🕛</span>
      <span className="label-caps text-[0.95em] text-white/70">Midnight in Bologna</span>
      <span className="font-display tabular text-[1.5em] font-black italic text-gold">{hms(left)}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Wachtkamer                                                           */
/* ------------------------------------------------------------------ */

const ENTRANCES = [
  { initial: { x: 140, rotate: 12, opacity: 0 }, animate: { x: 0, rotate: 0, opacity: 1 } },
  { initial: { y: -120, rotate: -10, opacity: 0 }, animate: { y: 0, rotate: 0, opacity: 1 } },
  { initial: { scale: 0.2, rotate: 25, opacity: 0 }, animate: { scale: 1, rotate: 0, opacity: 1 } },
];

export function LobbyBologna({ v, soundOn }: { v: PublicView; soundOn: boolean }) {
  const joinShort = v.joinUrl.replace(/^https?:\/\//, "").replace(/\/join\/\d+$/, "");
  const count = v.teams.length;
  const many = count > 18;
  const lastCount = useRef(count);
  useEffect(() => {
    if (count > lastCount.current) {
      if (soundOn && isSoundOn(v.settings as unknown as QuizSettings, "join")) play("join");
      void fireConfetti("small");
    }
    lastCount.current = count;
  }, [count, soundOn, v.settings]);
  const unit = v.settings.playMode === "individual" ? (count === 1 ? "player" : "players") : count === 1 ? "team" : "teams";
  return (
    <div className="relative grid size-full grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] gap-[3em] px-[4em] pb-[7em] pt-[4.4em] portrait:grid-cols-1 portrait:grid-rows-[auto_minmax(0,1fr)] portrait:gap-[2em] portrait:px-[3em]">
      <FloatingStickers items={["CIAO BELLI!", "🍹 SPRITZ O'CLOCK", "🤌", "ANDIAMO!"]} className="opacity-70" />
      <section className="relative flex min-w-0 flex-col portrait:gap-[1.4em]">
        <div className="flex items-start justify-between gap-[1em]">
          <BolognaWordmark className="text-[3.6em]" />
          <div className="flex flex-col items-end gap-[0.5em] pt-[0.6em]">
            <p className="label-caps text-right text-[1.1em] text-gold">{v.settings.subtitle || BOLOGNA_COPY.subtitle}</p>
            {v.midnightClock !== false && <RomeCountdown className="text-[1em]" />}
          </div>
        </div>
        <motion.h1 initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="title-xl mt-[0.5em] text-balance text-[5.2em] text-offwhite">
          Buonasera! <span className="block text-[0.62em] not-italic text-offwhite/80">Waiting for the players</span>
        </motion.h1>
        <p className="font-script mt-[0.2em] text-[1.8em] text-red">{v.title.replace(/^La Grande Notte\s*[–-]\s*/i, "")}</p>
        <div className="mt-auto portrait:mt-0">
          <div className="flex items-center gap-[2em]">
            {/* QR als ansichtkaart met postzegel */}
            <motion.div initial={{ rotate: -8, scale: 0.8, opacity: 0 }} animate={{ rotate: -3, scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 140, damping: 14, delay: 0.2 }} className="relative shrink-0 bg-cream p-[0.9em] pb-[1.6em] shadow-[0.4em_0.5em_0_rgba(0,0,0,.35)]" style={{ background: BO.cream }}>
              <QrCode text={v.joinUrl} size="13em" className="!rounded-none !shadow-none" />
              <span className="font-script absolute bottom-[0.2em] left-0 right-0 text-center text-[1.1em]" style={{ color: BO.terracotta }}>
                Scan me, bello
              </span>
              <span className="absolute -right-[1.2em] -top-[1.2em] grid size-[3.4em] rotate-[10deg] place-items-center border-[0.25em] border-dashed text-[1em] font-black" style={{ background: BO.aperol, borderColor: BO.cream, color: BO.cream }}>
                2026
              </span>
            </motion.div>
            <div className="min-w-0">
              <p className="title-lg text-balance text-[2.3em] text-offwhite">Scan and play along on your phone</p>
              <p className="mt-[0.7em] text-[1.2em] text-white/55">or go to</p>
              <p className="truncate text-[1.8em] font-semibold">{joinShort}</p>
            </div>
          </div>
          {/* spelcode op een Bolognees straatnaambord */}
          <div className="mt-[1.4em] flex items-end gap-[1em]">
            <div className="relative rounded-[0.4em] px-[0.8em] pb-[0.15em] pt-[0.35em] shadow-[0_0.4em_1.2em_rgba(0,0,0,.45)] ring-[0.25em] ring-[#3A2A20]" style={{ background: "linear-gradient(180deg,#FFF6E4,#EAD8B8)" }}>
              <p className="label-caps text-[0.95em] tracking-[0.3em]" style={{ color: BO.burgundy }}>
                Via del Codice
              </p>
              <CodeDisplay code={v.code} className="title-xl !text-[5.4em] leading-none" />
            </div>
          </div>
        </div>
      </section>
      <section className="relative flex min-h-0 min-w-0 flex-col overflow-hidden rounded-[1.2em] p-[2em] ring-[0.2em] ring-[#FFF1D6]/20 backdrop-blur-sm" style={{ background: "linear-gradient(160deg, rgba(71,21,34,.85), rgba(16,21,45,.85))" }}>
        <Tricolore className="absolute inset-x-0 top-0" />
        <div className="mb-[1.2em] flex items-baseline gap-[0.5em]">
          <motion.span key={count} initial={{ scale: 1.6, color: BO.aperol }} animate={{ scale: 1, color: BO.cream }} className="title-xl tabular text-[5em]">
            {count}
          </motion.span>
          <span className="label-caps text-[1.4em] text-white/70">{unit} in the piazza</span>
          {v.locked && <span className="ml-auto rounded-full bg-bad/20 px-[0.8em] py-[0.2em] text-[1em] font-semibold text-[#ffb3bf]">Joining closed</span>}
        </div>
        {count === 0 ? (
          <div className="grid flex-1 place-items-center text-center">
            <div>
              <Vespa className="mx-auto w-[10em]" style={{ animation: "bo-sway 1.4s ease-in-out infinite" }} />
              <p className="mt-[0.6em] text-[1.6em] text-white/65">The piazza is still empty. Who's first?</p>
            </div>
          </div>
        ) : (
          <div className={cn("grid min-h-0 flex-1 content-start gap-[0.7em] overflow-hidden", count > 30 ? "grid-cols-4" : many ? "grid-cols-3" : "grid-cols-2")}>
            <AnimatePresence>
              {v.teams.map((t, i) => {
                const e = ENTRANCES[i % ENTRANCES.length];
                return (
                  <motion.div
                    key={t.id}
                    layout
                    initial={e.initial}
                    animate={{ ...e.animate, opacity: t.online ? 1 : 0.45 }}
                    exit={{ opacity: 0, scale: 0.6 }}
                    transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    className="flex min-w-0 items-center gap-[0.6em] rounded-[0.6em] bg-[#FFF1D6]/[0.07] p-[0.5em] pr-[0.9em] ring-1 ring-[#FFF1D6]/15"
                    style={{ borderLeft: `0.3em solid ${[BO.aperol, BO.green, BO.gold, BO.terracotta][i % 4]}` }}
                  >
                    <TeamAvatar avatar={t.avatar} photo={t.photo} name={t.name} size={count > 30 ? "1.9em" : many ? "2.2em" : "2.8em"} />
                    <span className={cn("title-lg truncate", count > 30 ? "text-[1.15em]" : many ? "text-[1.35em]" : "text-[1.7em]")}>{t.name}</span>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Opening                                                              */
/* ------------------------------------------------------------------ */

export function BolognaOpening({ v, motionMode }: { v: PublicView; motionMode: string }) {
  const [skipped, setSkipped] = useState(motionMode !== "full");
  const d = (s: number) => (skipped ? 0 : s);
  useEffect(() => {
    if (skipped) return;
    const t = setTimeout(() => void fireConfetti("party"), 5600);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSkipped(true);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [skipped]);
  const tagline = v.settings.mechanics.openingTagline || BOLOGNA_COPY.tagline;
  return (
    <div className="relative grid size-full place-items-center overflow-hidden">
      {!skipped && <Fireworks className="text-[1.4vw]" />}
      <motion.div className="absolute inset-x-0 top-0" initial={{ y: "-100%" }} animate={{ y: 0 }} transition={{ duration: d(1.2), delay: d(0.2), ease: [0.16, 1, 0.3, 1] }}>
        <StringLights className="text-[1vw]" />
      </motion.div>
      <motion.div className="absolute inset-x-0 bottom-0 h-[32%]" initial={{ y: "100%" }} animate={{ y: 0 }} transition={{ duration: d(1.6), delay: d(0.6), ease: [0.16, 1, 0.3, 1] }}>
        <BolognaSkyline className="h-full" />
      </motion.div>
      {!skipped && (
        <motion.div className="absolute bottom-[4%] left-0 w-[9%]" initial={{ x: "-20vw" }} animate={{ x: "115vw" }} transition={{ duration: 6, delay: 1.2, ease: "linear" }}>
          <Vespa className="w-full" />
        </motion.div>
      )}
      <div className="relative flex flex-col items-center px-[4em] pb-[6em] text-center">
        <motion.p className="label-caps text-[1.8em] text-gold" initial={{ opacity: 0, letterSpacing: "1.4em" }} animate={{ opacity: 1, letterSpacing: "0.5em" }} transition={{ delay: d(0.8), duration: d(1.1) }}>
          Benvenuti a
        </motion.p>
        <h1 className="mt-[0.1em] flex flex-col items-center leading-[0.86]">
          <motion.span className="font-display text-[4.2em] font-bold italic tracking-[0.2em] text-gold" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: d(1.4), duration: d(0.6) }}>
            LA GRANDE
          </motion.span>
          <span className="font-display flex text-[12em] font-black italic text-offwhite [text-shadow:0.04em_0.05em_0_#B83B2D,0.08em_0.1em_0_#471522]">
            {"NOTTE".split("").map((c, i) => (
              <motion.span key={i} className="inline-block" initial={{ y: "-120%", rotate: -20, opacity: 0 }} animate={{ y: 0, rotate: 0, opacity: 1 }} transition={{ delay: d(1.9 + i * 0.12), type: "spring", stiffness: 260, damping: 13 }}>
                {c}
              </motion.span>
            ))}
          </span>
        </h1>
        <motion.p className="font-script -mt-[0.2em] text-[5.4em] text-red [text-shadow:0_0_0.3em_rgba(255,104,31,.8)]" style={{ animation: skipped ? undefined : "flicker 3.4s linear 4.4s infinite" }} initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: d(2.8), type: "spring", stiffness: 170, damping: 12 }}>
          Bologna
        </motion.p>
        <motion.div className="mt-[0.3em] flex items-center gap-[0.8em]" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: d(3.5) }}>
          <Tricolore className="h-[0.35em] w-[4em]" />
          <span className="title-lg text-[2.6em] tracking-[0.3em] text-offwhite">New Year&apos;s Eve 2026</span>
          <Tricolore className="h-[0.35em] w-[4em]" />
        </motion.div>
        <motion.div initial={{ opacity: 0, scale: 1.8, rotate: -12 }} animate={{ opacity: 1, scale: 1, rotate: -2 }} transition={{ delay: d(4.3), type: "spring", stiffness: 260, damping: 15 }} className="mt-[1em]">
          <Sticker text={`“${tagline}”`} rot={0} color={BO.cream} className="max-w-[34em] whitespace-normal text-balance !text-[1.7em] leading-tight" />
        </motion.div>
      </div>
      {!skipped && (
        <button onClick={() => setSkipped(true)} className="absolute bottom-[1.4em] right-[1.6em] z-10 rounded-full bg-white/10 px-[1em] py-[0.35em] text-[1em] text-white/70 hover:bg-white/20">
          Skip intro (Esc)
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Ronde-intro: een vintage ansichtkaart                                */
/* ------------------------------------------------------------------ */

const POSTCARD: Record<string, { art: ReactNode; color: string; greet: string }> = {
  kennis: { art: <span>🎓</span>, color: BO.green, greet: "Greetings from La Dotta" },
  bologna: { art: <TowersArt />, color: BO.terracotta, greet: "Saluti da Bologna" },
  nutteloos: { art: <span>🤌</span>, color: BO.aperol, greet: "Useless, but bellissimo" },
  hollywood: { art: <span>🎬</span>, color: BO.burgundy, greet: "Cinema Paradiso, sort of" },
  markt: { art: <span>🖼️</span>, color: BO.gold, greet: "Arte or rubbish?" },
  review: { art: <span>⭐</span>, color: BO.terracotta, greet: "Wish you were (not) here" },
  jaar: { art: <span>📅</span>, color: BO.green, greet: "Ciao ciao, 2026" },
  challenge: { art: <span>🏆</span>, color: BO.aperol, greet: "Show us, campioni" },
  tiebreak: { art: <span>⚖️</span>, color: BO.gold, greet: "One question to rule them all" },
};

function TowersArt() {
  return (
    <svg viewBox="0 0 100 120" className="h-[1em] w-auto" aria-hidden>
      <rect x="54" y="6" width="16" height="114" fill="#7E3226" />
      <rect x="51" y="4" width="22" height="5" fill="#3A1418" />
      <g transform="rotate(-5 38 120)">
        <rect x="28" y="44" width="16" height="76" fill="#A8402C" />
        <rect x="26" y="42" width="20" height="4" fill="#3A1418" />
      </g>
      <path d="M0 120 V100 Q10 92 20 100 Q30 92 40 100 Q50 92 60 100 Q70 92 80 100 Q90 92 100 100 V120 Z" fill="#B83B2D" />
    </svg>
  );
}

export function RoundIntroBologna({ r }: { r: PublicRound }) {
  const theme = themeOf(r);
  const pc = POSTCARD[theme] ?? POSTCARD.jaar;
  const label = r.tiebreak ? "Tiebreaker" : `Round ${r.number} of 8`;
  const items = theme === "challenge" ? (r.questionCount === 1 ? "challenge" : "challenges") : r.questionCount === 1 ? "question" : "questions";
  return (
    <div className="relative grid size-full place-items-center overflow-hidden">
      {r.image && <img src={r.image} alt="" className="absolute inset-0 size-full object-cover opacity-20" />}
      <motion.div className="absolute inset-0" style={{ background: `radial-gradient(70% 60% at 50% 50%, ${pc.color}55, transparent 70%)` }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1 }} />
      <motion.div
        initial={{ y: "80vh", rotate: 18, scale: 0.7 }}
        animate={{ y: 0, rotate: -2.5, scale: 1 }}
        transition={{ type: "spring", stiffness: 70, damping: 14 }}
        className="relative grid w-[78em] max-w-[92%] grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] overflow-hidden rounded-[0.6em] shadow-[0.8em_1em_0_rgba(0,0,0,.35),0_3em_6em_rgba(0,0,0,.5)] portrait:grid-cols-1"
        style={{ background: `linear-gradient(135deg, ${BO.cream}, #F3DFBC)`, color: BO.burgundy }}
      >
        {/* voorkant: illustratie */}
        <div className="relative flex min-h-[30em] flex-col justify-between overflow-hidden p-[2em]" style={{ background: pc.color }}>
          <div className="absolute inset-0 opacity-25" style={{ backgroundImage: "repeating-linear-gradient(45deg, rgba(255,241,214,.5) 0 0.25em, transparent 0.25em 1.2em)" }} />
          <motion.p initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.7 }} className="font-script relative text-[2.6em] leading-none" style={{ color: BO.cream, textShadow: "0.06em 0.06em 0 rgba(0,0,0,.35)" }}>
            {pc.greet}
          </motion.p>
          <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.9, type: "spring", stiffness: 160, damping: 11 }} className="relative self-center text-[12em] leading-none drop-shadow-[0.06em_0.06em_0_rgba(0,0,0,.3)]">
            {pc.art}
          </motion.div>
          <span className="font-display relative text-[9em] font-black italic leading-[0.7]" style={{ color: "rgba(255,241,214,.28)" }}>
            {r.tiebreak ? "!" : r.number}
          </span>
        </div>
        {/* achterkant: tekst, postzegel, stempel */}
        <div className="relative flex flex-col p-[2.2em]">
          <motion.div initial={{ scale: 2.4, opacity: 0, rotate: 20 }} animate={{ scale: 1, opacity: 1, rotate: 6 }} transition={{ delay: 1.2, type: "spring", stiffness: 400, damping: 15 }} className="absolute right-[1.4em] top-[1.4em] grid size-[5.4em] place-items-center border-[0.3em] border-dashed text-center" style={{ background: BO.aperol, borderColor: BO.cream, color: BO.cream }}>
            <span className="font-display text-[1.1em] font-black italic leading-tight">
              {r.tiebreak ? "!!" : `R${r.number}`}
              <br />
              <span className="text-[0.7em] not-italic">€ 0,26</span>
            </span>
          </motion.div>
          <motion.div initial={{ opacity: 0, scale: 1.6 }} animate={{ opacity: 0.55, scale: 1 }} transition={{ delay: 1.5 }} className="absolute right-[5.6em] top-[4.6em] grid size-[6em] rotate-[-14deg] place-items-center rounded-full border-[0.2em] text-center text-[0.9em] font-bold uppercase leading-tight" style={{ borderColor: BO.burgundy }}>
            Bologna
            <br />
            31·12·26
          </motion.div>
          <p className="label-caps text-[1.4em]" style={{ color: BO.terracotta }}>
            {label}
          </p>
          <motion.h1 initial={{ opacity: 0, y: 30, filter: r.mystery ? "blur(20px)" : "blur(0px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ delay: 0.6, duration: 0.7, ease: [0.16, 1, 0.3, 1] }} className="title-xl mt-[1.6em] max-w-[9em] text-balance leading-[0.95]" style={{ color: BO.burgundy, fontSize: postcardTitleSize(r.title) }}>
            {r.title}
          </motion.h1>
          {r.description && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }} className="font-script mt-[0.5em] text-balance text-[2em] leading-tight" style={{ color: BO.terracotta }}>
              {r.description}
            </motion.p>
          )}
          <div className="mt-auto flex flex-col gap-[0.6em] pt-[1.4em]">
            {[0, 1].map((i) => (
              <span key={i} className="h-[0.12em] w-full" style={{ background: "rgba(71,21,34,.25)" }} />
            ))}
            <p className="label-caps text-[1.2em]" style={{ color: BO.burgundy }}>
              {r.questionCount} {items}
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pauze                                                                */
/* ------------------------------------------------------------------ */

export function BreakBologna({ v, now }: { v: PublicView; now: number }) {
  const b = v.breakInfo;
  const left = b?.endsAt ? Math.max(0, b.endsAt - now) : null;
  const mm = left !== null ? Math.floor(left / 60000) : 0;
  const ss = left !== null ? Math.floor((left % 60000) / 1000) : 0;
  return (
    <div className="relative grid size-full grid-cols-[minmax(0,1fr)_auto] items-center gap-[4em] px-[6em] pb-[6em]">
      <div>
        <Sticker text="🍹 APERITIVO TIME" rot={-4} color={BO.aperol} className="text-[1.6em]" />
        <h1 className="title-xl mt-[0.3em] text-[9em] text-offwhite">Intervallo</h1>
        <p className="mt-[0.3em] max-w-[24em] text-balance text-[2.1em] text-offwhite/85">{b?.message}</p>
        {left !== null && (
          <p className="title-xl tabular mt-[0.2em] text-[8em]" style={{ color: left < 60000 ? BO.gold : BO.cream }}>
            {mm}:{String(ss).padStart(2, "0")}
          </p>
        )}
        {left === 0 && <p className="label-caps text-[2em] text-gold">Andiamo, we're starting again</p>}
        {v.midnightClock !== false && <RomeCountdown className="mt-[1em] text-[1.2em]" />}
      </div>
      <div className="flex flex-col items-center gap-[1em]">
        <SpritzGlass />
        {b?.showQr && (
          <>
            <QrCode text={v.joinUrl} size="12em" />
            <p className="text-[1.3em] text-white/70">Not in yet? Scan and join.</p>
            <CodeDisplay code={v.code} className="text-[3em]" />
          </>
        )}
      </div>
    </div>
  );
}

function SpritzGlass() {
  return (
    <svg viewBox="0 0 120 170" className="w-[11em] drop-shadow-[0_1em_2em_rgba(255,104,31,.35)]" aria-hidden>
      <defs>
        <linearGradient id="spritz" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFB067" />
          <stop offset="1" stopColor="#FF681F" />
        </linearGradient>
      </defs>
      <path d="M20 20 Q20 90 60 100 Q100 90 100 20 Z" fill="rgba(255,241,214,.18)" stroke="#FFF1D6" strokeWidth="3" />
      <path d="M26 44 Q28 88 60 95 Q92 88 94 44 Z" fill="url(#spritz)" />
      {[0, 1, 2, 3, 4].map((i) => (
        <circle key={i} cx={40 + i * 10} cy={80} r={2 + (i % 2)} fill="#FFF1D6" opacity=".8" style={{ animation: `bo-float ${1.6 + i * 0.3}s ease-in-out ${i * 0.2}s infinite` }} />
      ))}
      <circle cx="86" cy="30" r="14" fill="#FF8A1F" stroke="#FFF1D6" strokeWidth="2" />
      <path d="M86 16 V44 M72 30 H100" stroke="#FFD166" strokeWidth="1.5" />
      <rect x="57" y="100" width="6" height="50" fill="#FFF1D6" />
      <ellipse cx="60" cy="155" rx="28" ry="6" fill="#FFF1D6" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Finale-intro                                                         */
/* ------------------------------------------------------------------ */

export function FinalIntroBologna({ motionMode }: { motionMode: string }) {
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
          <motion.span key={n} className="title-xl text-[26em] text-red [text-shadow:0_0_0.2em_rgba(255,104,31,.9)]" initial={{ scale: 2.2, opacity: 0, rotate: -10 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ type: "spring", stiffness: 240, damping: 18 }}>
            {["UNO", "DUE", "TRE"][n - 1] ? n : n}
          </motion.span>
        ) : (
          <motion.div key="title" initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} className="relative px-[3em]">
            <Fireworks className="text-[1.4vw]" />
            <p className="font-script text-[3em] text-gold">The moment of truth</p>
            <h1 className="title-xl gold-text mt-[0.15em] text-balance text-[8em]">🏆 The undisputed champions of Bologna</h1>
            <p className="font-script mt-[0.3em] text-[2.2em] text-offwhite">They came. They saw. They somehow won a pub quiz.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Middernacht: aftellen van 10 en BUON ANNO 2027                        */
/* ------------------------------------------------------------------ */

export function MidnightOverlay({ v, sound }: { v: PublicView; sound: boolean }) {
  const m = v.midnight;
  return <AnimatePresence>{m && <Midnight key={m.startedAt} startedAt={m.startedAt} sound={sound && isSoundOn(v.settings as unknown as QuizSettings, "winner")} motionMode={v.motion} />}</AnimatePresence>;
}

function Midnight({ startedAt, sound, motionMode }: { startedAt: number; sound: boolean; motionMode: string }) {
  const now = useServerTime(true, 20);
  const left = Math.ceil((startedAt + 10000 - now) / 1000);
  const n = Math.max(0, Math.min(10, left));
  const done = n === 0;
  const last = useRef<number>(-1);
  useEffect(() => {
    if (n === last.current) return;
    const first = last.current === -1;
    last.current = n;
    if (first && done) return; // herladen na middernacht: niet opnieuw knallen
    if (!done && sound) play(n <= 3 ? "lastSeconds" : "countdown");
    if (done) {
      void fireConfetti("gold");
      setTimeout(() => void fireConfetti("gold"), 1400);
      setTimeout(() => void fireConfetti("party"), 2800);
      if (sound) {
        play("fanfare");
        setTimeout(() => play("cheer"), 1200);
      }
    }
  }, [n, done, sound]);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.8 } }} className="absolute inset-0 z-[45] overflow-hidden" data-testid="midnight" style={{ background: "radial-gradient(120% 90% at 50% 110%, #471522 0%, #1A1838 45%, #070A1A 80%)" }}>
      <StringLights className="top-0 text-[1vw]" />
      {(done || motionMode === "full") && <Fireworks className="text-[1.5vw]" density={done ? 1 : 0.4} />}
      <BolognaSkyline className="absolute inset-x-0 bottom-0 h-[30%]" />
      <div className="relative grid size-full place-items-center pb-[8%] text-center">
        <AnimatePresence mode="popLayout">
          {!done ? (
            <motion.div key={n} initial={{ scale: 2.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.3, opacity: 0 }} transition={{ type: "spring", stiffness: 260, damping: 18 }} className="flex flex-col items-center">
              <span className="font-display tabular text-[24em] font-black italic leading-none" style={{ color: n <= 3 ? BO.aperol : BO.gold, textShadow: `0 0 0.15em ${n <= 3 ? BO.aperol : BO.gold}` }}>
                {n}
              </span>
            </motion.div>
          ) : (
            <motion.div key="buon" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 140, damping: 12 }} className="flex flex-col items-center">
              <YearFlip />
              <h1 className="title-xl gold-text mt-[0.2em] text-[8.4em] leading-[0.9]">Buon Anno 2027!</h1>
              <p className="font-script mt-[0.2em] text-[3.4em] text-offwhite [text-shadow:0_0_0.3em_rgba(255,209,102,.6)]">Happy New Year, Bologna!</p>
              <div className="mt-[0.8em] flex items-end gap-[1.4em]">
                <ChampagneGlass side={-1} />
                <ChampagneGlass side={1} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {!done && <p className="label-caps absolute bottom-[34%] text-[1.8em] tracking-[0.4em] text-offwhite/80">Arrivederci 2026</p>}
      </div>
    </motion.div>
  );
}

function YearFlip() {
  return (
    <div className="font-display flex text-[7em] font-black italic leading-none text-offwhite" aria-label="2027">
      <span>202</span>
      <span className="relative inline-block h-[1em] w-[0.62em] overflow-hidden">
        <motion.span className="absolute inset-x-0 top-0 flex flex-col" initial={{ y: 0 }} animate={{ y: "-1em" }} transition={{ delay: 0.5, type: "spring", stiffness: 120, damping: 12 }}>
          <span className="h-[1em]">6</span>
          <span className="h-[1em] text-gold">7</span>
        </motion.span>
      </span>
    </div>
  );
}

function ChampagneGlass({ side }: { side: -1 | 1 }) {
  return (
    <motion.svg viewBox="0 0 60 120" className="w-[5em]" initial={{ rotate: side * 30, x: side * 120 }} animate={{ rotate: side * -8, x: side * 6 }} transition={{ delay: 0.8, type: "spring", stiffness: 160, damping: 10 }} aria-hidden>
      <path d="M14 6 L46 6 L40 54 Q30 64 20 54 Z" fill="rgba(255,241,214,.15)" stroke="#FFF1D6" strokeWidth="2.5" />
      <path d="M16 20 L44 20 L39 52 Q30 60 21 52 Z" fill="#FFD166" opacity=".9" />
      {[0, 1, 2].map((i) => (
        <circle key={i} cx={24 + i * 6} cy={44 - i * 6} r="1.6" fill="#FFF1D6" style={{ animation: `bo-float ${1.2 + i * 0.3}s ease-in-out infinite` }} />
      ))}
      <rect x="28" y="60" width="4" height="46" fill="#FFF1D6" />
      <ellipse cx="30" cy="110" rx="16" ry="4" fill="#FFF1D6" />
    </motion.svg>
  );
}

/** titel op de ansichtkaart: het langste woord moet op één regel passen */
function postcardTitleSize(title: string) {
  const longest = Math.max(...title.split(/\s+/).map((w) => w.length), 1);
  return longest >= 11 ? "3.1em" : longest >= 9 ? "3.6em" : longest >= 7 ? "4.3em" : "5em";
}
