"use client";

import { animate, motion, useMotionValue } from "motion/react";
import { Check, Clock, ImageOff, Star, VideoOff, X, Minus } from "lucide-react";
import { useEffect, useState } from "react";
import type { Phase, PublicQuestion, RevealInfo, ToolState } from "@/shared/game";
import { cn } from "@/components/ui";
import { TeamAvatar, fireConfetti } from "@/components/stage";
import { quip } from "@/shared/quips";
import { useEdition, useT } from "@/components/i18n";

/* ------------------------------------------------------------------ */
/* Bedragen en getallen                                                 */
/* ------------------------------------------------------------------ */

export function formatValue(n: number, unit = "") {
  const u = unit.trim();
  const num = new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 2 }).format(n);
  if (/^(\$|€|£|dollar|euro)$/i.test(u)) {
    const sym = /dollar|\$/i.test(u) ? "$" : /£/.test(u) ? "£" : "€";
    return `${sym} ${num}`;
  }
  return u ? `${num} ${u}` : num;
}

/* ------------------------------------------------------------------ */
/* Ontbrekende media                                                    */
/* ------------------------------------------------------------------ */

export function MissingMedia({ kind }: { kind: "image" | "video" }) {
  const t = useT();
  const Icon = kind === "video" ? VideoOff : ImageOff;
  return (
    <div className="grid size-full min-h-[18em] place-items-center border-[0.25em] border-dashed border-white/25 bg-white/[0.03] text-center">
      <div>
        <Icon className="mx-auto size-[4em] text-white/40" />
        <p className="label-caps mt-[0.6em] text-[1.5em] text-white/55">{kind === "video" ? t("Video ontbreekt nog") : t("Afbeelding ontbreekt nog")}</p>
        <p className="mt-[0.3em] text-[1.1em] text-white/40">{t("Upload de media op de pagina Voorbereiding.")}</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Reviewkaart (satirisch)                                              */
/* ------------------------------------------------------------------ */

export function ReviewCard({ review, revealed }: { review: NonNullable<PublicQuestion["review"]>; revealed: boolean }) {
  const t = useT();
  return (
    <motion.article initial={{ opacity: 0, rotate: 14, x: "70%", y: -40 }} animate={{ opacity: 1, rotate: -1.5, x: 0, y: 0 }} transition={{ type: "spring", stiffness: 110, damping: 15 }} className="relative w-full max-w-[38em] bg-offwhite p-[1.8em] text-anthracite shadow-[0_2em_4em_-1em_rgba(0,0,0,.7)]">
      <div className="flex items-center gap-[0.8em]">
        <span className="grid size-[3em] place-items-center rounded-full bg-anthracite text-[1.2em] font-bold text-offwhite">{(review.author || "?").slice(0, 1).toUpperCase()}</span>
        <div className="min-w-0">
          <p className="truncate text-[1.3em] font-semibold">{review.author || t("Anonieme bezoeker")}</p>
          <p className="text-[1em] text-black/55">{review.date}</p>
        </div>
      </div>
      <div className="mt-[0.9em] flex items-center gap-[0.2em]">
        {Array.from({ length: 5 }).map((_, i) =>
          i < review.stars ? (
            <Star key={i} className="size-[1.7em]" style={{ color: "#E89A00", fill: "#E89A00" }} />
          ) : (
            // sterren doven één voor één, tot er één overblijft
            <motion.span key={i} initial={{ scale: 1, opacity: 1 }} animate={{ scale: [1, 1.35, 0.8], opacity: [1, 1, 0.35] }} transition={{ delay: 0.9 + (4 - i) * 0.4, duration: 0.5 }}>
              <motion.span initial={{ color: "#E89A00" }} animate={{ color: "#c9c5bb" }} transition={{ delay: 1 + (4 - i) * 0.4, duration: 0.2 }} className="block">
                <Star className="size-[1.7em]" />
              </motion.span>
            </motion.span>
          ),
        )}
        <span className="title-lg ml-[0.5em] text-[1.5em]">{revealed ? review.title : t("Locatie geheim")}</span>
      </div>
      <p className="mt-[0.8em] text-pretty text-[1.55em] leading-snug">“{review.text}”</p>
      {review.disclaimer && <p className="mt-[1em] border-t border-black/10 pt-[0.6em] text-[0.95em] text-black/50">{review.disclaimer}</p>}
      {revealed && (
        <motion.div initial={{ scale: 3, rotate: -30, opacity: 0 }} animate={{ scale: 1, rotate: -12, opacity: 0.92 }} transition={{ delay: 0.3, type: "spring", stiffness: 300, damping: 14 }} className="title-xl pointer-events-none absolute -right-[0.6em] -top-[0.8em] border-[0.15em] border-red px-[0.4em] text-[3.2em] text-red mix-blend-multiply">
          NOOIT MEER!
        </motion.div>
      )}
    </motion.article>
  );
}

/* ------------------------------------------------------------------ */
/* Onthulanimaties                                                      */
/* ------------------------------------------------------------------ */

export function TimelineReveal({ items }: { items: RevealInfo["revealExtra"] }) {
  return (
    <div className="relative mx-auto w-full max-w-[80em] py-[1em]">
      {/* lijn loopt exact door het midden van de ruitjes: 1em padding + 3.2em waarde + 0.45em marge + 0.5em halve ruit */}
      <motion.div className="absolute left-0 right-0 top-[5em] h-[0.3em] origin-left bg-red" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 1.2, ease: [0.7, 0, 0.2, 1] }} />
      <div className="relative grid" style={{ gridTemplateColumns: `repeat(${Math.max(1, items.length)}, minmax(0,1fr))` }}>
        {items.map((it, i) => (
          <motion.div key={i} className="flex flex-col items-center px-[0.4em] text-center" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 + i * 0.35 }}>
            <span className="flex h-[3.2em] items-end">
              <span className="title-xl whitespace-nowrap text-[1.9em] text-gold">{it.value}</span>
            </span>
            <span className="mt-[0.45em] size-[1em] rotate-45 bg-offwhite ring-[0.25em] ring-anthracite" />
            <span className="mt-[0.6em] text-balance text-[1.3em] font-semibold leading-tight">{it.label}</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

/** Rood + groen licht = geel licht (additieve kleurmenging) */
export function RgbReveal() {
  const t = useT();
  const c = [
    { color: "#ff0000", x: -1.6, y: 0, label: t("Rood") },
    { color: "#00ff00", x: 1.6, y: 0, label: t("Groen") },
  ];
  return (
    <div className="relative mx-auto h-[13em] w-[24em]" style={{ isolation: "isolate" }}>
      {c.map((l, i) => (
        <motion.div key={i} className="absolute left-1/2 top-1/2 size-[11em] rounded-full" style={{ background: l.color, mixBlendMode: "screen", marginLeft: "-5.5em", marginTop: "-5.5em" }} initial={{ x: `${l.x * 3}em`, opacity: 0 }} animate={{ x: `${l.x}em`, opacity: 1 }} transition={{ duration: 1.6, delay: i * 0.2, ease: [0.16, 1, 0.3, 1] }} />
      ))}
      <motion.span className="title-xl absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[2.4em] text-anthracite" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.6 }}>
        GEEL
      </motion.span>
    </div>
  );
}

export function PriceCounter({ value, unit, className }: { value: number; unit: string; className?: string }) {
  const mv = useMotionValue(0);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const c = animate(mv, value, { duration: 2.8, ease: [0.2, 0.7, 0.1, 1], onUpdate: (x) => setShown(x) });
    return () => c.stop();
  }, [value, mv]);
  const done = Math.abs(shown - value) < Math.max(1, value * 0.0005);
  return (
    <motion.span className={cn("title-xl tabular", done ? "text-gold" : "text-offwhite", className)} animate={done ? { scale: [1, 1.12, 1] } : {}} transition={{ duration: 0.5 }}>
      {formatValue(done ? value : Math.round(shown), unit)}
    </motion.span>
  );
}

/** Schattingsschaal: alle antwoorden en het juiste getal op één as */
export function EstimateScale({ reveal, unit }: { reveal: RevealInfo; unit: string }) {
  const t = useT();
  const target = reveal.value ?? 0;
  const vals = reveal.estimates.map((e) => e.value);
  const all = [...vals, target];
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const useLog = lo > 0 && hi / lo > 40;
  const frac = (x: number) => {
    if (hi === lo) return 0.5;
    if (useLog) return (Math.log10(x) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo));
    return (x - lo) / (hi - lo);
  };
  const pos = (x: number) => `${4 + frac(x) * 92}%`;
  const winners = reveal.estimates.filter((e) => e.closest);
  return (
    <div className="mx-auto w-full max-w-[86em]">
      <div className="relative h-[9em]">
        <div className="absolute inset-x-0 top-[5.4em] h-[0.3em] bg-white/25" />
        {reveal.estimates.map((e, i) => (
          <motion.div key={e.teamId} className="absolute top-[4.9em] -translate-x-1/2" style={{ left: pos(e.value) }} initial={{ opacity: 0, y: -30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + Math.min(1.5, i * 0.03) }}>
            <span className={cn("block size-[1.3em] rounded-full ring-2 ring-black/50", e.closest ? "bg-gold" : "bg-white/70")} />
          </motion.div>
        ))}
        <motion.div className="absolute top-0 flex -translate-x-1/2 flex-col items-center" style={{ left: pos(target) }} initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.8, type: "spring" }}>
          <span className="title-xl whitespace-nowrap bg-red px-[0.4em] text-[2em] text-offwhite">{formatValue(target, unit)}</span>
          <span className="h-[3.4em] w-[0.3em] bg-red" />
        </motion.div>
      </div>
      <div className="flex justify-between text-[1.1em] text-white/50">
        <span>{formatValue(lo, unit)}</span>
        {useLog && <span>{t("logaritmische schaal")}</span>}
        <span>{formatValue(hi, unit)}</span>
      </div>
      {winners.length > 0 && (
        <motion.p className="mt-[0.6em] text-center text-[1.6em]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.4 }}>
          {t("Dichtst bij:")} <span className="font-semibold text-gold">{winners.map((w) => `${w.name} (${formatValue(w.value, unit)})`).join(", ")}</span>
          {winners.length > 1 && <span className="text-white/60"> · {t("gedeeld, iedereen +1")}</span>}
        </motion.p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Challenge-scherm                                                     */
/* ------------------------------------------------------------------ */

export function ChallengeStage({ q, phase, reveal, tool, entries, teamName, now, remainingMs = null }: { q: PublicQuestion; phase: Phase; reveal: RevealInfo | null; tool: ToolState | null; entries: { teamId: string; name: string; avatar: string; join: boolean }[]; teamName: (id: string) => string; now: number; remainingMs?: number | null }) {
  const t = useT();
  const c = q.challenge;
  const joined = entries.filter((e) => e.join);
  const choosing = phase === "QUESTION_ACTIVE" || phase === "QUESTION_PAUSED";
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-[2.4em] pt-[1.4em]">
      <div className="flex min-h-0 min-w-0 flex-col">
        <h1 className="title-xl text-balance text-[5.4em] text-offwhite">{q.text}</h1>
        {c?.criteria && (
          <div className="mt-[0.8em] border-l-[0.35em] border-red bg-white/[0.05] px-[1em] py-[0.7em]">
            <p className="label-caps text-[1.1em] text-red">{t("Geslaagd als")}</p>
            <p className="mt-[0.2em] text-balance text-[1.6em] font-medium leading-snug">{c.criteria}</p>
          </div>
        )}
        {c?.materials && <p className="mt-[0.7em] text-[1.25em] text-white/60">{t("Benodigd:")} {c.materials}</p>}
        {q.image && phase !== "QUESTION_PREVIEW" && (
          <div className="mt-[1em] flex min-h-0 flex-1 basis-0">
            <ChallengeImage src={q.image} />
          </div>
        )}
        <div className="mt-auto flex gap-[0.7em] pt-[1em]">
          <PointChip tone="good" label={t("Geslaagd")} value={`+${q.points}`} />
          <PointChip tone="bad" label={t("Mislukt")} value={`−${q.penalty}`} />
          <PointChip tone="neutral" label={t("Overslaan")} value="0" />
        </div>
      </div>
      <div className="flex min-h-0 min-w-0 flex-col gap-[1.2em]">
        {choosing ? (
          <div className="grid flex-1 place-items-center bg-white/[0.04] p-[2em] text-center ring-1 ring-white/10">
            <div>
              {remainingMs !== null && (
                <p className={cn("title-xl tabular mb-[0.3em] text-[5em] leading-none", remainingMs <= 5000 ? "text-red" : remainingMs <= 10000 ? "text-gold" : "text-offwhite")}>{Math.ceil(remainingMs / 1000)}</p>
              )}
              <p className="title-lg text-[2.6em]">{t("Kies op je telefoon")}</p>
              <div className="mt-[0.8em] flex justify-center gap-[0.8em]">
                <span className="title-lg bg-good px-[0.7em] py-[0.2em] text-[1.8em] text-anthracite">{t("Wij doen mee")}</span>
                <span className="title-lg bg-white/15 px-[0.7em] py-[0.2em] text-[1.8em]">{t("Wij slaan over")}</span>
              </div>
              <p className="title-xl tabular mt-[0.6em] text-[4em] text-gold">{joined.length}</p>
              <p className="text-[1.3em] text-white/60">{joined.length === 1 ? t("team doet mee") : t("teams doen mee")}</p>
            </div>
          </div>
        ) : reveal ? (
          <ChallengeResults reveal={reveal} seed={q.id} />
        ) : phase === "QUESTION_PREVIEW" && q.image ? (
          <ChallengeImage src={q.image} />
        ) : (
          <>
            {c && c.tool !== "none" && <ToolPanel q={q} tool={tool} teamName={teamName} now={now} />}
            {phase !== "QUESTION_PREVIEW" && (
              <div className="min-h-0 flex-1 overflow-hidden">
                <p className="label-caps text-[1.1em] text-white/55">Deelnemers ({joined.length})</p>
                <div className="mt-[0.5em] flex flex-wrap gap-[0.4em]">
                  {joined.map((e) => (
                    <span key={e.teamId} className={cn("flex items-center gap-[0.4em] bg-white/[0.07] py-[0.2em] pl-[0.2em] pr-[0.7em] text-[1.15em] font-semibold", tool?.teamId === e.teamId && "bg-red")}>
                      <TeamAvatar avatar={e.avatar} name={e.name} size="1.5em" />
                      {e.name}
                    </span>
                  ))}
                  {!joined.length && <span className="text-[1.2em] text-white/45">Nog geen deelnemers.</span>}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function PointChip({ tone, label, value }: { tone: "good" | "bad" | "neutral"; label: string; value: string }) {
  return (
    <div className={cn("flex flex-col items-center px-[1em] py-[0.4em]", tone === "good" ? "bg-good text-anthracite" : tone === "bad" ? "bg-bad text-offwhite" : "bg-white/12 text-offwhite")}>
      <span className="title-xl text-[2.4em] leading-none">{value}</span>
      <span className="label-caps text-[0.9em]">{label}</span>
    </div>
  );
}

function ChallengeImage({ src }: { src: string }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 1.08 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} className={cn("relative grid min-h-0 place-items-center overflow-hidden bg-black ring-1 ring-white/10", "flex-1")}>
      <motion.img src={src} alt="" className="absolute inset-0 size-full object-contain" animate={{ scale: [1, 1.035] }} transition={{ duration: 14, repeat: Infinity, repeatType: "mirror", ease: "linear" }} />
      <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_6em_rgba(0,0,0,.8)]" />
    </motion.div>
  );
}

function ChallengeResults({ reveal, seed }: { reveal: RevealInfo; seed: string }) {
  const t = useT();
  const edition = useEdition();
  const rows = reveal.challengeResults.filter((r) => r.join);
  const passed = rows.filter((r) => r.result === "passed").length;
  const failed = rows.filter((r) => r.result === "failed").length;
  useEffect(() => {
    if (passed) void fireConfetti("small");
  }, [passed]);
  return (
    <div className="min-h-0 flex-1 overflow-hidden">
      {(passed > 0 || failed > 0) && (
        <motion.div initial={{ scale: 2.4, rotate: -14, opacity: 0 }} animate={{ scale: 1, rotate: -4, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 14 }} className={cn("title-xl mb-[0.4em] w-fit px-[0.5em] text-[3.6em] leading-tight", passed ? "bg-good text-anthracite" : "bg-red text-offwhite")}>
          {passed ? quip("challengePass", seed, edition) : quip("challengeFail", seed, edition)}
        </motion.div>
      )}
      <p className="label-caps text-[1.1em] text-white/55">
        {t("Uitslag · {p} geslaagd · {f} mislukt", { p: passed, f: failed })}
      </p>
      <div className="mt-[0.5em] grid grid-cols-2 gap-[0.5em]">
        {rows.map((r, i) => (
          <motion.div key={r.teamId} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.08 }} className={cn("flex items-center gap-[0.5em] px-[0.6em] py-[0.35em] text-[1.25em] font-semibold", r.result === "passed" ? "bg-good/20 ring-1 ring-good/50" : r.result === "failed" ? "bg-bad/20 ring-1 ring-bad/50" : "bg-white/[0.06]")}>
            {r.result === "passed" ? <Check className="size-[1.1em] text-good" /> : r.result === "failed" ? <X className="size-[1.1em] text-bad" /> : <Minus className="size-[1.1em] text-white/50" />}
            <span className="truncate">{r.name}</span>
            <motion.span initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.5 + i * 0.12, type: "spring", stiffness: 400, damping: 16 }} className={cn("title-lg ml-auto px-[0.3em]", r.result === "passed" ? "bg-good text-anthracite" : r.result === "failed" ? "bg-red text-offwhite" : "")}>
              {r.result === "passed" ? t("GESLAAGD") : r.result === "failed" ? t("MISLUKT") : t("Niet beoordeeld")}
            </motion.span>
          </motion.div>
        ))}
        {!rows.length && <p className="text-[1.3em] text-white/55">{t("Geen enkel team waagde zich eraan.")}</p>}
      </div>
    </div>
  );
}

/* ---- hulpmiddelen ---- */

export function ToolPanel({ q, tool, teamName, now }: { q: PublicQuestion; tool: ToolState | null; teamName: (id: string) => string; now: number }) {
  const t = useT();
  const c = q.challenge!;
  const who = tool?.teamId ? teamName(tool.teamId) : null;
  return (
    <div className="relative overflow-hidden bg-[#161616] p-[1.4em] ring-1 ring-white/10">
      <div className="absolute inset-x-0 top-0 h-[0.3em] bg-red" />
      <div className="flex items-center justify-between">
        <p className="label-caps text-[1.1em] text-white/60">{who ? t("Nu aan de beurt: {who}", { who }) : t("Hulpmiddel")}</p>
      </div>
      {c.tool === "stopwatch" && <Stopwatch tool={tool} target={c.target ?? 10} now={now} />}
      {c.tool === "judges" && <Marks marks={tool?.marks ?? Array(c.count).fill(null)} needed={c.needed} kind="judges" />}
      {c.tool === "attempts" && <Marks marks={tool?.marks ?? Array(c.count).fill(null)} needed={1} kind="attempts" />}
      {c.tool === "counter" && <Counter tool={tool} target={c.target} list={c.list} />}
      {c.tool === "length" && <Ruler value={tool?.value ?? null} target={c.target ?? 100} min={c.min ?? 95} max={c.max ?? 105} revealed={!!tool?.revealed} />}
    </div>
  );
}

function Stopwatch({ tool, target, now }: { tool: ToolState | null; target: number; now: number }) {
  const t = useT();
  const running = tool?.startedAt != null;
  const elapsed = tool?.elapsedMs ?? null;
  const shown = elapsed !== null && tool?.revealed;
  const diff = elapsed !== null ? Math.abs(elapsed / 1000 - target) : null;
  return (
    <div className="mt-[0.6em] flex items-center gap-[1.2em]">
      <Clock className={cn("size-[4em]", running ? "animate-pulse text-red" : "text-white/60")} />
      <div>
        <p className="title-xl tabular text-[5.4em] leading-none">{shown ? (elapsed! / 1000).toFixed(2).replace(".", ",") + " s" : running ? "??,??" : elapsed !== null ? t("Gestopt") : t("Klaar…")}</p>
        <p className="mt-[0.5em] text-[1.2em] text-white/60">
          {t("Doel: {n} seconden · de tijd blijft verborgen tot de onthulling", { n: target.toString().replace(".", ",") })}
        </p>
        {shown && diff !== null && <p className={cn("title-lg mt-[0.2em] text-[1.8em]", diff <= 0.5 ? "text-good" : "text-bad")}>{diff.toFixed(2).replace(".", ",")} {t("s ernaast")}</p>}
      </div>
      <span className="sr-only">{now}</span>
    </div>
  );
}

function Marks({ marks, needed, kind }: { marks: (boolean | null)[]; needed: number; kind: "judges" | "attempts" }) {
  const t = useT();
  const good = marks.filter((m) => m === true).length;
  return (
    <div className="mt-[0.8em]">
      <div className="flex gap-[0.6em]">
        {marks.map((m, i) => (
          <motion.div key={i} animate={{ scale: m === null ? 1 : [1.2, 1] }} className={cn("grid size-[4.2em] place-items-center", kind === "attempts" ? "rounded-full" : "", m === true ? "bg-good text-anthracite" : m === false ? "bg-bad" : "bg-white/10")}>
            {m === true ? <Check className="size-[2.4em]" strokeWidth={3} /> : m === false ? <X className="size-[2.4em]" strokeWidth={3} /> : <span className="title-lg text-[1.8em] text-white/40">{i + 1}</span>}
          </motion.div>
        ))}
      </div>
      <p className="mt-[0.6em] text-[1.3em] text-white/70">
        {kind === "judges" ? t("{g} van {n} goed · minimaal {m} nodig", { g: good, n: marks.length, m: needed }) : t("Poging {a} van {n}", { a: Math.min(marks.length, marks.filter((m) => m !== null).length + 1), n: marks.length }) + (good ? " · " + t("gelukt!") : "")}
      </p>
    </div>
  );
}

function Counter({ tool, target, list }: { tool: ToolState | null; target: number | null; list: string[] }) {
  const n = tool?.count ?? 0;
  return (
    <div className="mt-[0.4em]">
      <p className="title-xl tabular text-[6em] leading-none">
        {n}
        {target !== null && <span className="text-white/35">/{target}</span>}
      </p>
      {tool?.revealed && list.length > 0 && <p className="mt-[0.4em] text-[1.05em] leading-snug text-white/65">{list.join(" · ")}</p>}
    </div>
  );
}

function Ruler({ value, target, min, max, revealed }: { value: number | null; target: number; min: number; max: number; revealed: boolean }) {
  const t = useT();
  const scaleMax = Math.max(140, (value ?? 0) + 10);
  const pct = (x: number) => `${Math.min(100, (x / scaleMax) * 100)}%`;
  const ok = value !== null && value >= min && value <= max;
  return (
    <div className="mt-[1em]">
      <div className="relative h-[4em] bg-[#e8d48a] text-anthracite">
        {Array.from({ length: Math.floor(scaleMax / 10) + 1 }).map((_, i) => (
          <span key={i} className="absolute top-0 h-[1.6em] w-px bg-black/60" style={{ left: pct(i * 10) }}>
            <span className="absolute left-[0.2em] top-[1.5em] text-[0.8em]">{i * 10}</span>
          </span>
        ))}
        <span className="absolute inset-y-0 bg-good/35" style={{ left: pct(min), width: `calc(${pct(max)} - ${pct(min)})` }} />
        {value !== null && revealed && <motion.span className="absolute inset-y-[0.6em] left-0 bg-red" initial={{ width: 0 }} animate={{ width: pct(value) }} transition={{ duration: 1.6, ease: [0.2, 0.8, 0.2, 1] }} />}
      </div>
      <p className="mt-[0.6em] text-[1.3em] text-white/70">
        {t("Doel {t} cm · goed tussen {min} en {max} cm", { t: target, min, max })}
        {value !== null && revealed && <span className={cn("title-lg ml-[0.6em] text-[1.6em]", ok ? "text-good" : "text-bad")}>{value.toString().replace(".", ",")} cm</span>}
        {value !== null && !revealed && <span className="ml-[0.6em]">· {t("gemeten, nog geheim")}</span>}
      </p>
    </div>
  );
}
