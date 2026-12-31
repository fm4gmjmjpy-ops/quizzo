"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { Play, Pencil, Settings2, Radio, Plus } from "lucide-react";
import { Button, cn } from "@/components/ui";
import { QrCode } from "@/components/stage";
import { PsmrWordmark, Skyline, Fireworks } from "@/components/stage/eindhoven";
import { BolognaSkyline, StringLights, Vespa, Tricolore, Sticker, BO } from "@/components/stage/bologna";

export type EditionKey = "psmr" | "bologna";
export interface EditionCardData {
  key: EditionKey;
  quizId: string | null;
  questions: number;
  live: { id: string; code: string; teams: number; phase: string } | null;
}

const COPY: Record<EditionKey, { flag: string; title: string; sub: string; place: string; host: string; resume: string; load: string; edit: string; manage: string; liveLabel: string; teams: (n: number) => string }> = {
  psmr: {
    flag: "🇳🇱",
    title: "HUIZE PSMR",
    sub: "New Year's Eve Quiz 2026",
    place: "Eindhoven, The Netherlands",
    host: "Host",
    resume: "Host (live)",
    load: "Quiz laden",
    edit: "Edit",
    manage: "Manage",
    liveLabel: "Live · code",
    teams: (n) => `${n} ${n === 1 ? "team" : "teams"}`,
  },
  bologna: {
    flag: "🇮🇹",
    title: "LA GRANDE NOTTE",
    sub: "Bologna New Year's Eve Quiz 2026",
    place: "Bologna, Italy",
    host: "Host",
    resume: "Host (live)",
    load: "Load quiz",
    edit: "Edit",
    manage: "Manage",
    liveLabel: "Live · code",
    teams: (n) => `${n} ${n === 1 ? "team" : "teams"}`,
  },
};

/** Het quizkeuzescherm: twee onafhankelijke quizzen, elk met eigen sessie, code en QR */
export function EditionCards({ cards, busy, onHost, onLoad }: { cards: EditionCardData[]; busy: string | null; onHost: (c: EditionCardData) => void; onLoad: (k: EditionKey) => void }) {
  return (
    <section className="mb-10" aria-label="Kies een quiz">
      <div className="grid gap-5 lg:grid-cols-2">
        {cards.map((c, i) => (
          <EditionCard key={c.key} c={c} index={i} busy={busy} onHost={() => onHost(c)} onLoad={() => onLoad(c.key)} />
        ))}
      </div>
    </section>
  );
}

function EditionCard({ c, index, busy, onHost, onLoad }: { c: EditionCardData; index: number; busy: string | null; onHost: () => void; onLoad: () => void }) {
  const t = COPY[c.key];
  const reduce = useReducedMotion();
  const bo = c.key === "bologna";
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const joinUrl = c.live ? `${origin}/join/${c.live.code}` : "";
  return (
    <motion.article
      data-testid={`edition-${c.key}`}
      initial={reduce ? false : { opacity: 0, y: 24, rotate: index ? 1.2 : -1.2 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ type: "spring", stiffness: 160, damping: 18, delay: index * 0.12 }}
      whileHover={reduce ? undefined : { y: -4 }}
      className={cn("relative isolate flex min-h-[340px] flex-col overflow-hidden rounded-[28px] p-6 text-white shadow-[0_30px_60px_-30px_rgba(0,0,0,.6)] sm:p-7")}
      style={
        bo
          ? { background: `radial-gradient(120% 90% at 85% 0%, ${BO.aperol} 0%, ${BO.terracotta} 38%, ${BO.burgundy} 78%, ${BO.midnight} 100%)` }
          : { background: "radial-gradient(120% 90% at 85% 0%, #E60026 0%, #7A0014 40%, #1C1C1C 85%)" }
      }
    >
      {/* decor */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        {bo ? (
          <>
            <StringLights className="absolute inset-x-0 top-0 h-16 opacity-90" count={14} />
            <BolognaSkyline className="absolute inset-x-0 bottom-0 h-40 w-full opacity-70" />
            {!reduce && <Vespa className="absolute bottom-3 h-10 w-auto animate-[bo-vespa_14s_linear_infinite]" color={BO.green} />}
            <Sticker text="CIAO BELLI!" className="absolute right-5 top-16 text-sm" rot={8} color={BO.gold} />
          </>
        ) : (
          <>
            <Fireworks className="absolute inset-0 opacity-60" density={0.5} />
            <Skyline className="absolute inset-x-0 bottom-0 h-36 w-full opacity-60" />
          </>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
      </div>

      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-4xl leading-none" aria-hidden>
            {t.flag}
          </p>
          {bo ? (
            <h2 className="mt-3 font-[family-name:var(--font-bodoni,_'Bodoni_Moda_Variable')] text-[clamp(2rem,5vw,3.2rem)] font-black italic leading-[0.95] tracking-tight" style={{ fontFamily: "'Bodoni Moda Variable', serif", fontVariationSettings: '"opsz" 6' }}>
              {t.title}
            </h2>
          ) : (
            <h2 className="mt-3 text-[clamp(2rem,5vw,3.2rem)] font-black uppercase leading-[0.95] tracking-tight">{t.title}</h2>
          )}
          <p className={cn("mt-2 text-lg font-semibold", bo ? "text-[#FFF1D6]" : "text-white/90")} style={bo ? { fontFamily: "Pacifico, cursive", fontWeight: 400 } : undefined}>
            {t.sub}
          </p>
          <p className="mt-1 text-sm text-white/70">{t.place}</p>
          {bo && <Tricolore className="mt-3 h-1.5 w-24 rounded-full" />}
          {!bo && <PsmrWordmark className="mt-3 h-6 w-auto opacity-80" withHouse={false} />}
        </div>
        {c.live && (
          <div className="shrink-0 rounded-2xl bg-white p-2 shadow-xl" title={joinUrl}>
            <QrCode text={joinUrl} size={104} />
          </div>
        )}
      </div>

      <div className="mt-auto pt-6">
        {c.live && (
          <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-black/35 px-3 py-1 text-sm font-semibold backdrop-blur">
            <Radio className="size-4 animate-pulse text-[#5BE38A]" /> {t.liveLabel} <span className="tabular-nums tracking-wider">{c.live.code.slice(0, 3)} {c.live.code.slice(3)}</span> · {t.teams(c.live.teams)}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {c.quizId ? (
            <>
              <Button size="lg" variant="primary" className={cn("!rounded-2xl", bo ? "!bg-[#FFD166] !text-[#471522]" : "!bg-white !text-[#B8001E]")} loading={busy === c.quizId} disabled={c.questions === 0} onClick={onHost} icon={<Play className="size-4" />} data-testid={`host-${c.key}`}>
                {c.live ? t.resume : t.host}
              </Button>
              <Link href={`/host/quiz/${c.quizId}`} className="inline-flex h-12 items-center gap-2 rounded-2xl bg-white/15 px-4 font-semibold ring-1 ring-white/25 backdrop-blur hover:bg-white/25">
                <Pencil className="size-4" /> {t.edit}
              </Link>
              <Link href={`/host/quiz/${c.quizId}/voorbereiding`} className="inline-flex h-12 items-center gap-2 rounded-2xl bg-white/15 px-4 font-semibold ring-1 ring-white/25 backdrop-blur hover:bg-white/25">
                <Settings2 className="size-4" /> {t.manage}
              </Link>
            </>
          ) : (
            <Button size="lg" variant="primary" className={cn("!rounded-2xl", bo ? "!bg-[#FFD166] !text-[#471522]" : "!bg-white !text-[#B8001E]")} loading={busy === c.key} onClick={onLoad} icon={<Plus className="size-4" />} data-testid={`load-${c.key}`}>
              {t.load}
            </Button>
          )}
        </div>
      </div>
    </motion.article>
  );
}
