"use client";

import { motion } from "motion/react";
import { Trophy } from "lucide-react";
import { useEffect } from "react";
import type { PublicRound, PublicView } from "@/shared/game";
import { fireConfetti, TeamAvatar } from "@/components/stage";
import { cn } from "@/components/ui";
import { useEdition, useT } from "@/components/i18n";

/** Rondeklassement: uitsluitend de punten van de zojuist gespeelde ronde */
export function RoundRankingStage({ rows, round, adjesNext }: { rows: NonNullable<PublicView["roundRanking"]>; round: PublicRound; adjesNext: boolean }) {
  const t = useT();
  const bo = useEdition() === "bologna";
  const max = Math.max(1, ...rows.map((r) => r.points));
  const shown = rows.slice(0, 12);
  const top = rows.filter((r) => r.rank === 1 && r.points > 0);
  useEffect(() => {
    if (top.length) void fireConfetti("small");
  }, [top.length]);
  return (
    <div className="flex size-full flex-col px-[5em] py-[3em]">
      <header className="mb-[1.4em] flex items-end justify-between gap-[2em]">
        <div>
          <p className="label-caps text-[1.3em] text-red">{t("Ronde {n}", { n: round.number })} · {round.title}</p>
          <h1 className="title-xl text-[4.8em] leading-none">{t("Rondeklassement")}</h1>
          <p className="mt-[0.3em] text-[1.3em] text-white/60">{t("Alleen de punten van deze ronde.")} {adjesNext ? (bo ? "The overall standings follow after the Aperitivo Ceremony." : "De algemene tussenstand volgt na de Adjes-afrekening.") : t("De algemene tussenstand volgt.")}</p>
        </div>
        {top.length > 0 && (
          <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 1.2, type: "spring" }} className="flex items-center gap-[0.6em] bg-gold/10 px-[1.2em] py-[0.6em] ring-1 ring-gold/50">
            <Trophy className="size-[2.2em] text-gold" />
            <div>
              <p className="label-caps text-[1em] text-gold">{t("Rondewinnaar")}</p>
              <p className="title-lg gold-text text-[2em] leading-tight">{top.map((t) => t.name).join(" & ")}</p>
            </div>
          </motion.div>
        )}
      </header>
      <ol className={cn("grid flex-1 content-start gap-[0.55em]", shown.length > 6 && "grid-cols-2 gap-x-[2em]")}>
        {shown.map((r, i) => {
          const gold = r.rank === 1 && r.points > 0;
          return (
            <motion.li key={r.teamId} initial={{ opacity: 0, x: -60 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + (shown.length - i) * 0.08 }} className={cn("relative flex h-[4.4em] items-center gap-[1em] overflow-hidden bg-[#242424]/85 px-[1em] ring-1", gold ? "ring-gold/60" : "ring-white/[0.07]")}>
              <motion.span aria-hidden className="absolute inset-y-0 left-0" style={{ background: gold ? "linear-gradient(90deg, rgba(245,197,66,.3), rgba(245,197,66,.05))" : "linear-gradient(90deg, rgba(230,0,38,.25), rgba(230,0,38,.04))" }} initial={{ width: 0 }} animate={{ width: `${(Math.max(0, r.points) / max) * 100}%` }} transition={{ delay: 0.5 + (shown.length - i) * 0.08, duration: 1.2, ease: [0.16, 1, 0.3, 1] }} />
              <span className={cn("font-display tabular relative w-[1.6em] text-center text-[2em] font-extrabold", gold ? "text-gold" : "text-white/70")}>{r.rank}</span>
              <TeamAvatar avatar={r.avatar} name={r.name} size="2.8em" />
              <span className="relative min-w-0 flex-1 truncate text-[1.7em] font-semibold">{r.name}</span>
              <span className="title-xl tabular relative text-[2.4em]">
                {r.points > 0 ? "+" : ""}
                {r.points}
              </span>
            </motion.li>
          );
        })}
      </ol>
      {rows.length > shown.length && <p className="mt-[0.6em] text-[1.2em] text-white/50">{t("en nog {n} teams", { n: rows.length - shown.length })}</p>}
    </div>
  );
}
