"use client";

/**
 * Huize PSMR-show: ambient beweging per ronde, bioscoopweergave (ronde 4), live teamactiviteit
 * en de vraagnummer-flits. Alles is decoratief (pointer-events: none) en staat los van de timer
 * en de realtime-verbinding. Bij ‘animaties uit’ verdwijnt de ambient laag volledig.
 */
import { AnimatePresence, motion } from "motion/react";
import { Angry, Atom, Brain, FlaskConical, Gavel, Newspaper, Star, Tag, Trophy } from "lucide-react";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { Phase, PublicQuestion, PublicTeam, RevealInfo } from "@/shared/game";
import { TeamAvatar } from "@/components/stage";
import { cn } from "@/components/ui";
import { useEdition, useT } from "@/components/i18n";

/** deterministisch ‘willekeurig’, zodat server en client hetzelfde tekenen */
const rnd = (i: number, salt = 1) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

function Rising({ count, render, salt, min = 14, max = 26, opacity = 0.16 }: { count: number; render: (i: number) => ReactNode; salt: number; min?: number; max?: number; opacity?: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className={cn("absolute bottom-0", i % 3 === 2 && "amb-heavy")}
          style={
            {
              left: `${rnd(i, salt) * 96}%`,
              fontSize: `${1.6 + rnd(i, salt + 1) * 3.4}em`,
              animation: `amb-rise ${min + rnd(i, salt + 2) * (max - min)}s linear ${-rnd(i, salt + 3) * max}s infinite`,
              "--r0": `${(rnd(i, salt + 4) - 0.5) * 60}deg`,
              "--r1": `${(rnd(i, salt + 5) - 0.5) * 220}deg`,
              "--o": opacity,
            } as CSSProperties
          }
        >
          {render(i)}
        </span>
      ))}
    </>
  );
}

const FORMULAS = ["E = mc²", "π ≈ 3", "1 + 1 = 11", "H₂O", "√wombat", "x² + kaas", "∑ nutteloos", "kip³ / ei", "Δ frikandel", "0,1 % nut"];
const PRICES = ["€ 15.000", "$ 6.240.000", "€ 0,50", "VERKOCHT", "$ 30", "€ 1.000.000", "BOD?", "$ 28.000"];
const HEADLINES = ["BREAKING", "WK 2026", "NIEUWS", "UPDATE", "LIVE", "2026"];

export function RoundAmbience({ theme }: { theme: string }) {
  let content: ReactNode = null;
  switch (theme) {
    case "kennis":
      content = (
        <>
          <Rising count={14} salt={1} render={(i) => <span className={cn("font-display font-extrabold", i % 2 ? "text-red" : "text-offwhite")}>?</span>} />
          <Atom className="absolute -right-[4em] top-[18%] size-[16em] text-white/[0.05]" style={{ animation: "amb-spin 40s linear infinite" }} />
          <Brain className="amb-heavy absolute -left-[3em] bottom-[10%] size-[12em] text-red/[0.07]" style={{ animation: "amb-spin 60s linear infinite reverse" }} />
        </>
      );
      break;
    case "internet":
      content = (
        <>
          <div className="absolute inset-0 opacity-[0.12]" style={{ backgroundImage: "repeating-linear-gradient(0deg, rgba(255,255,255,.5) 0 1px, transparent 1px 4px)", backgroundSize: "100% 400%", animation: "amb-scan 9s linear infinite" }} />
          <div className="amb-heavy absolute -inset-[10%] opacity-[0.07]" style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E\")", animation: "amb-noise .4s steps(3) infinite" }} />
          {[0, 1, 2].map((i) => (
            <div key={i} className={cn("absolute w-[14em] bg-[#c0c0c0]/[0.08] ring-1 ring-white/15", i === 2 && "amb-heavy")} style={{ top: `${18 + i * 26}%`, left: i % 2 ? "auto" : "-2em", right: i % 2 ? "-2em" : "auto", animation: `float ${7 + i * 2}s ease-in-out infinite` }}>
              <div className="flex items-center justify-between bg-[#0a246a]/50 px-[0.5em] text-[0.8em] text-white/50">
                <span>{["filmpje.mpg", "LOL!!!.avi", "viral_2009.wmv"][i]}</span>
                <span>× </span>
              </div>
              <div className="h-[6em]" />
            </div>
          ))}
        </>
      );
      break;
    case "nutteloos":
      content = (
        <>
          <Rising count={10} salt={3} opacity={0.14} render={(i) => <span className="font-display whitespace-nowrap font-bold text-offwhite">{FORMULAS[i % FORMULAS.length]}</span>} />
          {[0, 1].map((side) => (
            <div key={side} className="absolute bottom-[4%] flex gap-[1.2em]" style={{ [side ? "right" : "left"]: "1.5%" } as CSSProperties}>
              {[0, 1, 2].map((t) => (
                <div key={t} className="relative h-[9em] w-[2.2em] overflow-hidden rounded-b-full border-[0.18em] border-t-0 border-white/20">
                  <div className="absolute inset-x-0 bottom-0 h-[55%]" style={{ background: ["#E60026", "#2BD16B", "#F5C542"][(t + side) % 3], opacity: 0.35 }} />
                  {[0, 1, 2].map((b) => (
                    <span key={b} className="absolute bottom-0 size-[0.5em] rounded-full bg-white/50" style={{ left: `${20 + b * 25}%`, animation: `amb-rise ${2.4 + b * 0.7 + t * 0.3}s linear ${-b * 0.8}s infinite`, "--o": 0.7 } as CSSProperties} />
                  ))}
                </div>
              ))}
            </div>
          ))}
          <FlaskConical className="amb-heavy absolute right-[22%] top-[12%] size-[7em] text-white/[0.05]" style={{ animation: "amb-bob 5s ease-in-out infinite" }} />
        </>
      );
      break;
    case "hollywood":
      content = (
        <>
          <div className="absolute -left-[10%] -top-[20%] h-[140%] w-[40%] origin-top-left rotate-[-18deg] bg-gradient-to-b from-[#fff6d8]/[0.07] to-transparent blur-2xl" style={{ animation: "flicker 4s linear infinite" }} />
          <div className="amb-heavy absolute -inset-[10%] opacity-[0.06]" style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='.8' numOctaves='2'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E\")", animation: "amb-noise .5s steps(3) infinite" }} />
        </>
      );
      break;
    case "markt":
      content = (
        <>
          <Rising count={9} salt={5} opacity={0.15} min={18} max={30} render={(i) => (
            <span className="flex items-center gap-[0.2em] whitespace-nowrap bg-gold/80 px-[0.4em] text-[0.55em] font-extrabold text-anthracite">
              <Tag className="size-[0.9em]" />
              {PRICES[i % PRICES.length]}
            </span>
          )} />
          <Gavel className="absolute right-[3%] top-[30%] size-[9em] text-gold/[0.12]" style={{ animation: "amb-bob 2.6s ease-in-out infinite" }} />
        </>
      );
      break;
    case "review":
      content = (
        <Rising count={12} salt={7} opacity={0.15} render={(i) => (i % 4 === 3 ? <Angry className="size-[1em] text-red" /> : <Star className="size-[1em]" style={i % 3 ? { color: "#555" } : { color: "#E89A00", fill: "#E89A00" }} />)} />
      );
      break;
    case "jaar":
      content = (
        <>
          <span className="title-xl absolute -bottom-[0.18em] -right-[0.06em] text-[22em] leading-none text-transparent [-webkit-text-stroke:0.012em_rgba(255,255,255,.07)]">2026</span>
          {[0, 1, 2, 3].map((i) => (
            <Newspaper key={i} className={cn("absolute size-[4em] text-white/[0.07]", i > 1 && "amb-heavy")} style={{ top: `${12 + i * 21}%`, animation: `${i % 2 ? "amb-drift-back" : "amb-drift"} ${22 + i * 6}s linear ${-i * 7}s infinite` }} />
          ))}
          <div className="absolute inset-x-0 bottom-[0.45em] h-[1.5em] overflow-hidden bg-red/20">
            <div className="flex w-max gap-[3em] whitespace-nowrap text-[0.95em] font-bold uppercase leading-[1.6em] tracking-widest text-white/45" style={{ animation: "amb-ticker 40s linear infinite" }}>
              {Array.from({ length: 2 }).flatMap((_, k) => HEADLINES.map((h, i) => <span key={`${k}-${i}`}>● {h} · De grote 2026-afrekening</span>))}
            </div>
          </div>
        </>
      );
      break;
    case "challenge":
      content = (
        <>
          {[0, 1].map((i) => (
            <div key={i} className="absolute top-[-10%] h-[130%] w-[16%] bg-gradient-to-b from-white/[0.12] via-white/[0.04] to-transparent blur-xl" style={{ [i ? "right" : "left"]: "8%", transformOrigin: "top center", animation: `amb-sweep ${7 + i * 2}s ease-in-out ${-i * 3}s infinite` } as CSSProperties} />
          ))}
          <Trophy className="amb-heavy absolute bottom-[6%] right-[2%] size-[8em] text-gold/[0.08]" style={{ animation: "amb-bob 4s ease-in-out infinite" }} />
        </>
      );
      break;
  }
  return (
    <div aria-hidden className="amb-layer pointer-events-none absolute inset-0 -z-0 overflow-hidden">
      {content}
      {/* Brabantse blokjesrand */}
      <div className="amb-checker absolute inset-x-0 top-0 h-[0.32em] opacity-70" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Ronde 4: bioscoop                                                    */
/* ------------------------------------------------------------------ */

export function CinemaStage({ q, phase, reveal }: { q: PublicQuestion; phase: Phase; reveal: RevealInfo | null }) {
  const t = useT();
  const bo = useEdition() === "bologna";
  return (
    <div className="relative mt-[0.9em] flex min-h-0 flex-1 flex-col">
      <motion.p key={q.id + "c"} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="font-display mb-[0.5em] text-center text-[2.1em] font-bold text-offwhite">
        {q.text}
      </motion.p>
      <div className="relative min-h-0 flex-1 overflow-hidden bg-black shadow-[0_0_0_0.25em_#111,0_2em_5em_-1em_rgba(0,0,0,.9)]">
        {/* het beeld: nooit bijsnijden (contain) en langzaam inzoomen */}
        <motion.img
          key={q.image}
          src={q.image!}
          alt=""
          draggable={false}
          className="absolute inset-0 size-full object-contain"
          initial={{ scale: 1.0, opacity: 0 }}
          animate={{ scale: 1.045, opacity: 1 }}
          transition={{ scale: { duration: 40, ease: "linear" }, opacity: { duration: 1.2, delay: 0.5 } }}
        />
        <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_7em_rgba(0,0,0,.75)]" />
        {/* bewegende zwarte bioscoopbalken */}
        <motion.div className="absolute inset-x-0 top-0 bg-black" initial={{ height: "18%" }} animate={{ height: reveal ? "11%" : "4%" }} transition={{ duration: 1.4, ease: [0.7, 0, 0.2, 1] }} />
        <motion.div className="absolute inset-x-0 bottom-0 bg-black" initial={{ height: "18%" }} animate={{ height: reveal ? "11%" : "4%" }} transition={{ duration: 1.4, ease: [0.7, 0, 0.2, 1] }} />
        {/* projectorflikkering */}
        <div className="amb-layer pointer-events-none absolute inset-0 bg-[#fff8e0]/[0.025]" style={{ animation: "flicker 3.2s linear infinite" }} />
        {/* gordijnen gaan open */}
        {(["left", "right"] as const).map((side) => (
          <motion.div
            key={side + q.id}
            className="absolute inset-y-0 w-1/2"
            style={{ [side]: 0, background: "repeating-linear-gradient(90deg, #7a0016 0 2.2em, #b0001f 2.2em 3.4em, #5c0010 3.4em 4.4em)", boxShadow: "inset 0 -4em 4em rgba(0,0,0,.5)" } as CSSProperties}
            initial={{ x: 0 }}
            animate={{ x: side === "left" ? "-101%" : "101%" }}
            transition={{ duration: 1.6, delay: 0.35, ease: [0.65, 0, 0.35, 1] }}
          />
        ))}
        {/* première: de filmtitel pas bij de onthulling */}
        <AnimatePresence>
          {reveal && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-x-0 bottom-0 flex flex-col items-center bg-gradient-to-t from-black via-black/80 to-transparent pb-[1.2em] pt-[4em] text-center">
              <motion.p initial={{ letterSpacing: "1em", opacity: 0 }} animate={{ letterSpacing: "0.35em", opacity: 1 }} transition={{ duration: 1.2 }} className="text-[1.2em] font-bold uppercase text-gold">
                {bo ? "World premiere · La Grande Notte Pictures" : "Wereldpremière · Huize PSMR Pictures"}
              </motion.p>
              <motion.p initial={{ scale: 1.6, opacity: 0, filter: "blur(12px)" }} animate={{ scale: 1, opacity: 1, filter: "blur(0px)" }} transition={{ delay: 0.5, duration: 0.9, ease: [0.16, 1, 0.3, 1] }} className="title-xl gold-text text-[5.4em] leading-none">
                {reveal.answerText}
              </motion.p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {!reveal && phase !== "QUESTION_PREVIEW" && <p className="mt-[0.6em] text-center text-[1.4em] text-white/70">{t("Typ de filmtitel op je telefoon")}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Live activiteit                                                      */
/* ------------------------------------------------------------------ */

export function LiveAnswers({ teams, answeredIds, eligible }: { teams: PublicTeam[]; answeredIds: string[]; eligible?: string[] | null }) {
  const t = useT();
  const pool = (eligible ? teams.filter((t) => eligible.includes(t.id)) : teams).slice(0, 36);
  const done = new Set(answeredIds);
  if (!pool.length) return null;
  return (
    <div className="flex max-w-[34em] flex-wrap gap-[0.3em]" aria-label={t("{n} teams hebben geantwoord", { n: answeredIds.length })}>
      {pool.map((t) => (
        <motion.span key={t.id} animate={done.has(t.id) ? { scale: [1, 1.35, 1], opacity: 1 } : { scale: 1, opacity: 0.28 }} transition={{ duration: 0.45 }} className={cn("rounded-full", done.has(t.id) && "ring-[0.15em] ring-good")} title={t.name}>
          <TeamAvatar avatar={t.avatar} name={t.name} photo={t.photo} size="1.7em" />
        </motion.span>
      ))}
    </div>
  );
}

/** Groot vraagnummer dat kort door beeld schiet bij een nieuwe vraag */
export function QuestionFlash({ id, label }: { id: string; label: string }) {
  const [show, setShow] = useState(true);
  useEffect(() => {
    setShow(true);
    const t = setTimeout(() => setShow(false), 1100);
    return () => clearTimeout(t);
  }, [id]);
  return (
    <AnimatePresence>
      {show && (
        <motion.div key={id} className="pointer-events-none absolute inset-0 z-30 grid place-items-center overflow-hidden" initial={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
          <motion.div initial={{ x: "-60%", skewX: -12 }} animate={{ x: ["-60%", "0%", "0%", "60%"] }} transition={{ duration: 1.1, times: [0, 0.3, 0.7, 1], ease: "easeInOut" }} className="title-xl bg-red px-[0.6em] text-[9em] text-offwhite shadow-[0_2em_5em_-1em_#E60026]">
            {label}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
