"use client";

import { AnimatePresence, motion } from "motion/react";
import { Crown, Trophy } from "lucide-react";
import { useEffect } from "react";
import type { LeaderRow } from "@/shared/game";
import { fireConfetti, TeamAvatar } from "@/components/stage";
import { Fireworks } from "@/components/stage/eindhoven";
import { cn } from "@/components/ui";
import { Tricolore } from "@/components/stage/bologna";
import { play } from "@/lib/sfx";
import { useEdition, useT } from "@/components/i18n";

const COLORS: Record<number, { top: string; side: string; text: string; label: string }> = {
  1: { top: "linear-gradient(180deg,#ffe27a,#ffb300)", side: "#b37a00", text: "#F5C542", label: "1" },
  2: { top: "linear-gradient(180deg,#eef3fb,#a9b6cc)", side: "#6d7a90", text: "#DDE5F2", label: "2" },
  3: { top: "linear-gradient(180deg,#f4b47c,#c06a2c)", side: "#86461b", text: "#F0A970", label: "3" },
};
const HEIGHT: Record<number, string> = { 1: "62%", 2: "46%", 3: "34%" };

export function revealOrder(rows: LeaderRow[]) {
  return [...new Set(rows.map((r) => r.rank))].filter((r) => r <= 3).sort((a, b) => b - a);
}

export function PodiumStage({ rows, step, sound }: { rows: LeaderRow[]; step: number; sound: boolean }) {
  const t = useT();
  const bo = useEdition() === "bologna";
  const order = revealOrder(rows);
  const revealed = new Set(order.slice(0, step));
  const winnerShown = revealed.has(1);
  useEffect(() => {
    if (!step) return;
    const latest = order[step - 1];
    if (latest === 1) {
      void fireConfetti("gold");
      if (sound) {
        play("fanfare");
        setTimeout(() => play("cheer"), 1800);
      }
      setTimeout(() => void fireConfetti("gold"), 1500);
    } else if (latest) {
      void fireConfetti("small");
      if (sound) play("reveal");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);
  const slots = [2, 1, 3].filter((r) => order.includes(r));
  return (
    <div className="relative flex size-full flex-col items-center px-[4em] pb-0 pt-[2.6em]">
      {winnerShown && <Fireworks className="text-[1.3vw]" />}
      {winnerShown ? (
        <motion.div initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.6, type: "spring", stiffness: 160, damping: 13 }} className="relative z-20 flex items-center gap-[0.6em] text-center">
          <Trophy className="size-[4.6em] fill-gold/40 text-gold drop-shadow-[0_0_2em_#F5C542]" style={{ animation: "amb-bob 2.4s ease-in-out infinite" }} />
          <div className="flex flex-col items-center">
            <h1 className="title-xl gold-text max-w-[18em] text-balance text-[4.2em] leading-[0.95]">{bo ? "🏆 The undisputed champions of Bologna" : "De onbetwiste kampioenen van Huize PSMR 2026"}</h1>
            {bo && <p className="font-script mt-[0.3em] text-[1.8em] text-offwhite">They came. They saw. They somehow won a pub quiz.</p>}
            {bo && <Tricolore className="mt-[0.5em] h-[0.35em] w-[60%]" />}
          </div>
          <Trophy className="size-[4.6em] fill-gold/40 text-gold drop-shadow-[0_0_2em_#F5C542]" style={{ animation: "amb-bob 2.4s ease-in-out .6s infinite" }} />
        </motion.div>
      ) : (
        <>
          <motion.h1 initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="title-xl text-[4.4em]">
            {t("De einduitslag")}
          </motion.h1>
          <p className="mt-[0.3em] text-[1.4em] text-white/55">{step === 0 ? t("Wie staan er op het podium?") : t("En dan…")}</p>
        </>
      )}
      <div className="relative mt-auto flex h-[78%] w-full max-w-[80em] items-end justify-center gap-[1.6em]">
        {slots.map((rank) => {
          const teams = rows.filter((r) => r.rank === rank);
          const shown = revealed.has(rank);
          const c = COLORS[rank];
          return (
            <div key={rank} className="relative flex h-full w-[30%] flex-col items-center justify-end">
              <AnimatePresence>
                {shown && (
                  <>
                    <motion.div
                      className="pointer-events-none absolute bottom-[10%] left-1/2 h-[140%] w-[160%] -translate-x-1/2"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      style={{ background: `conic-gradient(from 180deg at 50% 0%, transparent 160deg, ${rank === 1 ? "rgba(255,211,68,.28)" : "rgba(255,255,255,.14)"} 175deg, ${rank === 1 ? "rgba(255,211,68,.28)" : "rgba(255,255,255,.14)"} 185deg, transparent 200deg)`, maskImage: "linear-gradient(to bottom, transparent, black 35%)", WebkitMaskImage: "linear-gradient(to bottom, transparent, black 35%)" }}
                    />
                    <motion.div
                      initial={{ opacity: 0, y: 60, scale: 0.6 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ type: "spring", stiffness: 160, damping: 14, delay: 0.25 }}
                      className="relative z-10 mb-[1em] flex flex-col items-center gap-[0.5em] text-center"
                    >
                      {rank === 1 && <Crown className="size-[4em] fill-gold/30 text-gold drop-shadow-[0_0_25px_#F5C542]" />}
                      {bo && rank === 1 && <ItalianFlags />}
                      <div className="flex -space-x-[0.8em]">
                        {teams.slice(0, 3).map((t) => (
                          <TeamAvatar key={t.teamId} avatar={t.avatar} photo={t.photo} name={t.name} size={rank === 1 ? "6em" : "4.6em"} ring={c.text} />
                        ))}
                      </div>
                      <p className={cn("font-display max-w-[11em] text-balance font-extrabold leading-tight", rank === 1 ? "gold-text text-[2.8em]" : "text-[2.1em]")} style={rank === 1 ? undefined : { color: c.text }}>
                        {teams.map((t) => t.name).join(" & ")}
                      </p>
                      <p className="tabular text-[1.6em] font-semibold text-white/80">{new Intl.NumberFormat(bo ? "en-GB" : "nl-NL").format(teams[0]?.total ?? 0)} {t("punten")}</p>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: HEIGHT[rank] }}
                transition={{ type: "spring", stiffness: 80, damping: 18, delay: 0.1 * rank }}
                className="relative w-full overflow-hidden rounded-t-[1.2em]"
                style={{ background: shown ? c.top : "linear-gradient(180deg,#2E2E2E,#242424)", boxShadow: shown ? `0 -20px 80px -30px ${c.text}` : undefined }}
              >
                <div className="absolute inset-x-0 bottom-0 top-[0.9em]" style={{ background: shown ? `linear-gradient(180deg, ${c.side}, ${c.side}cc)` : "#1b1b1b" }} />
                <span className="font-display absolute inset-x-0 top-[0.4em] text-center text-[5em] font-black" style={{ color: shown ? "rgba(255,255,255,.92)" : "rgba(255,255,255,.12)" }}>
                  {c.label}
                </span>
              </motion.div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** zwaaiende Italiaanse vlaggetjes naast de winnaar */
function ItalianFlags() {
  return (
    <div aria-hidden className="pointer-events-none absolute -top-[1em] inset-x-[-5em] flex justify-between">
      {[-1, 1].map((d) => (
        <motion.div key={d} className="flex h-[3.2em] w-[4.6em] overflow-hidden rounded-[0.2em] shadow-lg" style={{ transformOrigin: d < 0 ? "100% 100%" : "0% 100%" }} animate={{ rotate: [d * 8, d * -4, d * 8] }} transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}>
          <span className="flex-1 bg-[#0B8A4A]" />
          <span className="flex-1 bg-[#F4F1E8]" />
          <span className="flex-1 bg-[#CE2B37]" />
        </motion.div>
      ))}
    </div>
  );
}
