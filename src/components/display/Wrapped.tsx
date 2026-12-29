"use client";

import { AnimatePresence, motion } from "motion/react";
import { Crown, Sparkles } from "lucide-react";
import type { WrappedData } from "@/shared/game";
import { Logo, TeamAvatar } from "@/components/stage";
import { cn } from "@/components/ui";

export function WrappedStage({ data, slide }: { data: WrappedData; slide: number }) {
  const n = data.stats.length;
  const s = Math.min(slide, n + 2);
  return (
    <div className="relative size-full">
      <AnimatePresence mode="wait">
        <motion.div key={s} className="absolute inset-0" initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}>
          {s === 0 ? (
            <div className="flex size-full flex-col items-center justify-center text-center">
              <Sparkles className="size-[5em] text-gold" />
              <h1 className="font-display mt-[0.3em] text-[6em] font-extrabold leading-none">Quiz Wrapped</h1>
              <p className="mt-[0.6em] text-[1.8em] text-white/70">{data.summary.title} in cijfers</p>
            </div>
          ) : s <= n ? (
            <StatSlide stat={data.stats[s - 1]} index={s} total={n} />
          ) : s === n + 1 ? (
            <div className="flex size-full flex-col px-[5em] py-[3em]">
              <h2 className="font-display text-[3.4em] font-extrabold">Het verloop van de avond</h2>
              <p className="mb-[1em] text-[1.4em] text-white/60">Positie per onthulde vraag</p>
              <RankChart data={data} className="min-h-0 flex-1" />
            </div>
          ) : (
            <div className="grid size-full place-items-center p-[3em]">
              <SummaryCard data={data} orientation="landscape" className="h-full max-h-[48em] w-auto" />
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

const STAT_COLORS = ["#F7F5F0", "#FF3D5A", "#F5C542", "#E60026", "#2BD16B", "#FF7A1A"];

function StatSlide({ stat, index, total }: { stat: WrappedData["stats"][number]; index: number; total: number }) {
  const color = STAT_COLORS[index % STAT_COLORS.length];
  return (
    <div className="flex size-full flex-col justify-center px-[7em]">
      <p className="text-[1.4em] font-semibold text-white/50">
        {index} / {total}
      </p>
      <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mt-[0.4em] text-[2.4em] font-semibold" style={{ color }}>
        {stat.title}
      </motion.p>
      <motion.p initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.25, type: "spring", stiffness: 180, damping: 16 }} className="font-display mt-[0.2em] max-w-[16em] text-balance text-[6em] font-extrabold leading-[1.02] [overflow-wrap:anywhere]">
        {stat.value}
      </motion.p>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="mt-[0.8em] max-w-[50em] whitespace-pre-line text-[1.8em] leading-snug text-white/75">
        {stat.detail}
      </motion.p>
    </div>
  );
}

export function RankChart({ data, className, animate = true }: { data: WrappedData; className?: string; animate?: boolean }) {
  const { labels, series } = data.chart;
  const W = 1000;
  const H = 460;
  const maxRank = Math.max(2, ...series.flatMap((s) => s.ranks));
  if (labels.length < 2)
    return <div className={cn("grid place-items-center text-[1.4em] text-white/50", className)}>Te weinig onthulde vragen voor een grafiek.</div>;
  const x = (i: number) => 40 + (i / (labels.length - 1)) * (W - 200);
  const y = (r: number) => 24 + ((r - 1) / (maxRank - 1)) * (H - 60);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={cn("w-full", className)} preserveAspectRatio="xMidYMid meet">
      {Array.from({ length: maxRank }, (_, i) => (
        <g key={i}>
          <line x1={40} x2={W - 160} y1={y(i + 1)} y2={y(i + 1)} stroke="rgba(255,255,255,.07)" />
          <text x={22} y={y(i + 1) + 5} fill="rgba(255,255,255,.4)" fontSize={14} textAnchor="middle">
            {i + 1}
          </text>
        </g>
      ))}
      {series.map((s, si) => {
        const d = s.ranks.map((r, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(r).toFixed(1)}`).join(" ");
        const last = s.ranks[s.ranks.length - 1];
        return (
          <g key={s.teamId}>
            <motion.path d={d} fill="none" stroke={s.color} strokeWidth={si === 0 ? 5 : 3.2} strokeLinejoin="round" strokeLinecap="round" initial={animate ? { pathLength: 0 } : false} animate={{ pathLength: 1 }} transition={{ duration: 2.2, delay: si * 0.12, ease: "easeInOut" }} />
            <motion.g initial={animate ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ delay: 2 + si * 0.12 }}>
              <circle cx={x(s.ranks.length - 1)} cy={y(last)} r={6} fill={s.color} />
              <text x={x(s.ranks.length - 1) + 14} y={y(last) + 5} fill="#fff" fontSize={16} fontWeight={600}>
                {s.name.length > 16 ? s.name.slice(0, 15) + "…" : s.name}
              </text>
            </motion.g>
          </g>
        );
      })}
    </svg>
  );
}

/** Deelbare samenvatting (ook gebruikt voor de PNG-download) */
export function SummaryCard({ data, orientation, className, id }: { data: WrappedData; orientation: "landscape" | "portrait"; className?: string; id?: string }) {
  const portrait = orientation === "portrait";
  const s = data.summary;
  const top = data.stats.filter((x) => ["fastest", "streak", "comeback", "hardest", "estimator", "unique"].includes(x.key)).slice(0, portrait ? 4 : 3);
  return (
    <div
      id={id}
      className={cn("relative overflow-hidden bg-ink text-white", className)}
      style={{ aspectRatio: portrait ? "9 / 16" : "16 / 9", fontSize: portrait ? "calc(var(--card-w, 1080px) / 36)" : "calc(var(--card-w, 1920px) / 64)", containerType: "inline-size" }}
    >
      <div className="absolute inset-0" style={{ background: "radial-gradient(80% 60% at 15% 10%, #E6002666, transparent 60%), radial-gradient(70% 60% at 90% 90%, #FF3D5A55, transparent 60%), radial-gradient(60% 50% at 85% 15%, #F7F5F033, transparent 60%)" }} />
      <div className={cn("relative flex size-full flex-col", portrait ? "p-[2.4em]" : "p-[2.6em]")}>
        <div className="flex items-center justify-between">
          <Logo size="sm" className="!text-[1.6em]" />
          <span className="text-[1em] text-white/60">{s.date}</span>
        </div>
        <h2 className={cn("font-display mt-[0.8em] text-balance font-extrabold leading-[1.05]", portrait ? "text-[3em]" : "text-[3.2em]")}>{s.title}</h2>
        <div className={cn("mt-[1.2em] flex gap-[1.2em]", portrait ? "flex-col" : "flex-row items-end")}>
          {s.podium.map((p, i) => (
            <div key={p.name} className={cn("flex items-center gap-[0.8em] rounded-[1em] px-[1em] py-[0.8em] ring-1 ring-white/10", i === 0 ? "bg-gold/15" : "bg-white/[0.06]", !portrait && "flex-1")}>
              <span className="font-display text-[2.2em] font-black" style={{ color: ["#F5C542", "#DDE5F2", "#F0A970"][p.rank - 1] ?? "#fff" }}>
                {p.rank}
              </span>
              <TeamAvatar avatar={p.avatar} name={p.name} size="2.6em" />
              <div className="min-w-0">
                <p className="truncate text-[1.4em] font-bold">{p.name}</p>
                <p className="text-[1em] text-white/65">{new Intl.NumberFormat("nl-NL").format(p.total)} punten</p>
              </div>
              {i === 0 && <Crown className="ml-auto size-[1.8em] shrink-0 text-gold" />}
            </div>
          ))}
        </div>
        <div className={cn("mt-[1.4em] grid gap-[1em]", portrait ? "grid-cols-2" : "grid-cols-3")}>
          {[
            { k: "Teams", v: String(s.teams) },
            { k: "Vragen", v: String(s.questions) },
            { k: "Goed beantwoord", v: `${s.pctCorrect}%` },
          ].map((x) => (
            <div key={x.k} className="rounded-[1em] bg-white/[0.06] px-[1em] py-[0.8em] ring-1 ring-white/10">
              <p className="font-display text-[2em] font-extrabold">{x.v}</p>
              <p className="text-[0.95em] text-white/60">{x.k}</p>
            </div>
          ))}
        </div>
        {portrait && (
          <div className="mt-[1.4em] rounded-[1em] bg-white/[0.04] p-[1em] ring-1 ring-white/10">
            <RankChart data={data} animate={false} className="h-[16em]" />
          </div>
        )}
        <div className={cn("mt-auto grid gap-[1em] pt-[1.4em]", portrait ? "grid-cols-1" : "grid-cols-3")}>
          {top.map((t) => (
            <div key={t.key} className="rounded-[1em] bg-white/[0.06] px-[1em] py-[0.8em] ring-1 ring-white/10">
              <p className="text-[0.95em] font-semibold text-cyan">{t.title}</p>
              <p className="truncate text-[1.35em] font-bold">{t.value}</p>
              <p className="truncate text-[0.95em] text-white/60">{t.detail.split("\n")[0]}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
