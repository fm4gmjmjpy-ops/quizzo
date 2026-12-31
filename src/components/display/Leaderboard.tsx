"use client";

import { motion } from "motion/react";
import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { LeaderRow } from "@/shared/game";
import { AnimatedNumber, TeamAvatar } from "@/components/stage";
import { cn } from "@/components/ui";
import { useT } from "@/components/i18n";

const MEDAL = ["#F5C542", "#C9D3E6", "#E09A5F"];

export function LeaderboardStage({ rows, mode, page, title, subtitle, roundLabel }: { rows: LeaderRow[]; mode: "top5" | "top10" | "all"; page: number; title?: string; subtitle?: string; roundLabel?: string }) {
  const t = useT();
  title = title ?? t("Tussenstand");
  const perPage = mode === "top5" ? 5 : 10;
  const start = mode === "all" ? page * perPage : 0;
  const visible = rows.filter((r) => r.rank > 0).slice(start, start + perPage);
  const pages = mode === "all" ? Math.max(1, Math.ceil(rows.length / perPage)) : 1;

  // eerst in de oude volgorde tonen, daarna geanimeerd naar de nieuwe posities
  const [phase, setPhase] = useState<"old" | "new">("old");
  const key = rows.map((r) => r.teamId + r.rank + r.total).join("|");
  useEffect(() => {
    setPhase("old");
    const t = setTimeout(() => setPhase("new"), 900);
    return () => clearTimeout(t);
  }, [key]);
  const prevTotals = useRef<Record<string, number>>({});
  const fromTotals = useMemo(() => {
    const m: Record<string, number> = {};
    for (const r of rows) m[r.teamId] = prevTotals.current[r.teamId] ?? Math.max(0, r.total - r.roundPoints);
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    if (phase === "new") for (const r of rows) prevTotals.current[r.teamId] = r.total;
  }, [phase, rows]);

  const ordered = useMemo(() => {
    if (phase === "new" || mode === "all") return visible;
    const withPrev = visible.some((r) => r.prevRank !== null);
    if (!withPrev) return visible;
    return [...visible].sort((a, b) => (a.prevRank ?? 999) - (b.prevRank ?? 999));
  }, [phase, visible, mode]);

  const big = visible.length <= 5;
  const maxTotal = Math.max(1, ...rows.map((r) => r.total));
  return (
    <div className="flex size-full flex-col px-[5em] py-[3em]">
      <header className="mb-[1.6em] flex items-end justify-between">
        <div>
          {roundLabel && <p className="label-caps mb-[0.3em] text-[1.3em] text-red">{roundLabel}</p>}
          <h1 className="title-xl text-[4.6em] leading-none">{title}</h1>
          {subtitle && <p className="mt-[0.4em] text-[1.4em] text-white/60">{subtitle}</p>}
        </div>
        {pages > 1 && (
          <p className="text-[1.3em] text-white/55">
            Pagina {page + 1} van {pages}
          </p>
        )}
      </header>
      <ol className="relative flex flex-1 flex-col gap-[0.7em]">
        {ordered.map((r) => {
          const medal = r.rank <= 3 ? MEDAL[r.rank - 1] : null;
          const showRank = phase === "new" || r.prevRank === null;
          const delta = r.prevRank !== null ? r.prevRank - r.rank : 0;
          return (
            <motion.li
              key={r.teamId}
              layout
              transition={{ layout: { type: "spring", stiffness: 140, damping: 22 } }}
              initial={{ opacity: 0, x: -40 }}
              animate={{ opacity: 1, x: 0 }}
              className={cn("relative flex items-center gap-[1.2em] overflow-hidden px-[1.2em] ring-1", big ? "h-[5.6em]" : "h-[4.1em]", medal ? "ring-white/20" : "ring-white/[0.07]")}
              style={{
                background: medal ? `linear-gradient(100deg, ${medal}30, rgba(36,36,36,.92) 45%)` : "rgba(36,36,36,.82)",
                boxShadow: r.rank === 1 && phase === "new" ? `0 0 60px -10px ${MEDAL[0]}88` : undefined,
              }}
            >
              {/* bewegende scorebalk */}
              <motion.span
                aria-hidden
                className="absolute inset-y-0 left-0"
                style={{ background: medal ? `linear-gradient(90deg, ${medal}26, ${medal}08)` : "linear-gradient(90deg, rgba(230,0,38,.18), rgba(230,0,38,.03))" }}
                initial={{ width: 0 }}
                animate={{ width: phase === "new" ? `${(Math.max(0, r.total) / maxTotal) * 100}%` : `${(Math.max(0, fromTotals[r.teamId] ?? 0) / maxTotal) * 100}%` }}
                transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
              />
              {r.rank === 1 && phase === "new" && <span aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(100deg, transparent 30%, rgba(245,197,66,.18) 50%, transparent 70%)", backgroundSize: "200% 100%", animation: "shimmer 2.6s linear infinite" }} />}
              <span className="absolute inset-y-0 left-0 w-[0.35em]" style={{ background: medal ?? "#E60026" }} />
              <span className={cn("font-display tabular w-[1.8em] text-center font-extrabold", big ? "text-[2.6em]" : "text-[2em]")} style={{ color: medal ?? "rgba(255,255,255,.7)" }}>
                {showRank ? r.rank : r.prevRank}
              </span>
              <TeamAvatar avatar={r.avatar} photo={r.photo} name={r.name} size={big ? "3.6em" : "2.8em"} />
              <span className={cn("relative min-w-0 flex-1 truncate font-semibold", big ? "text-[2.2em]" : "text-[1.7em]")}>{r.name}</span>
              {phase === "new" && delta !== 0 && (
                <motion.span initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} className={cn("flex items-center gap-[0.15em] text-[1.4em] font-bold", delta > 0 ? "text-good" : "text-bad")}>
                  {delta > 0 ? <ArrowUp className="size-[1em]" strokeWidth={3} /> : <ArrowDown className="size-[1em]" strokeWidth={3} />}
                  {Math.abs(delta)}
                </motion.span>
              )}
              {phase === "new" && delta === 0 && r.prevRank !== null && <Minus className="size-[1.3em] text-white/30" />}
              {r.roundPoints !== 0 && (
                <span className={cn("tabular relative px-[0.6em] py-[0.15em] text-[1.25em] font-semibold", r.roundPoints > 0 ? "bg-white/10 text-offwhite" : "bg-bad/15 text-bad")}>
                  <span className="mr-[0.3em] text-[0.75em] uppercase text-white/50">{t("ronde")}</span>
                  {r.roundPoints > 0 ? "+" : ""}
                  {new Intl.NumberFormat("nl-NL").format(r.roundPoints)}
                </span>
              )}
              <span className={cn("title-xl tabular w-[3.2em] text-right", big ? "text-[2.8em]" : "text-[2.2em]")}>
                {phase === "new" ? <AnimatedNumber value={r.total} duration={1.4} /> : <AnimatedNumber value={fromTotals[r.teamId] ?? r.total} duration={0.01} />}
              </span>
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}
