"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Beer, Crown, GlassWater, Siren, Smartphone, Wine } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { adjeFree, adjeTasks, ADJE_ALTERNATIVES, type AdjesAssignment, type PublicView } from "@/shared/game";
import { useEdition, useLang, useT } from "@/components/i18n";
import { Sticker } from "@/components/stage/bologna";
import { fireConfetti, TeamAvatar } from "@/components/stage";
import { play } from "@/lib/sfx";
import { cn } from "@/components/ui";

const LOSER_LINES = ["Veel praatjes, weinig prestaties.", "Pijnlijk.", "Dit wordt morgen nog besproken.", "Amateurklasse."];
const LOSER_LINES_BO = ["MAMMA MIA, WHAT HAPPENED?", "CHE DISASTRO!", "STRAIGHT TO ITALIAN JAIL", "ACADEMICALLY QUESTIONABLE"];

export function taskText(a: Pick<AdjesAssignment, "task">, lang: "nl" | "en" = "nl") {
  return a.task === null ? adjeFree(lang) : adjeTasks(lang)[a.task] ?? adjeFree(lang);
}

/** teksten van de afrekening per editie */
function useAdjesCopy() {
  const bo = useEdition() === "bologna";
  return bo
    ? { title: "🍹 The Aperitivo Ceremony", losers: "The Erasmus Disasters", winners: "The Italian Royalty", winnerLine: "Gets to hand out an Aperitivo!", summary: "The Aperitivo Awards", revenge: "Time for revenge", cheers: "Cin cin, Bologna!", loserLines: LOSER_LINES_BO, stamp: "SALUTE!", bo }
    : { title: "De Adjes-afrekening", losers: "De rondeverliezers", winners: "De rondewinnaars", winnerLine: "Mag een Adje uitdelen!", summary: "", revenge: "", cheers: "Proost, Huize PSMR!", loserLines: LOSER_LINES, stamp: "ADJE!", bo };
}

/** Rood-gouden zwaailichten */
function Sirens({ fast = false }: { fast?: boolean }) {
  return (
    <div aria-hidden className="amb-layer pointer-events-none absolute inset-0 overflow-hidden">
      {[0, 1].map((i) => (
        <div
          key={i}
          className="absolute top-1/2 size-[120vmax] -translate-y-1/2"
          style={{
            [i ? "right" : "left"]: "-60vmax",
            background: `conic-gradient(from 0deg, transparent 0 70%, ${i ? "rgba(245,197,66,.22)" : "rgba(230,0,38,.32)"} 80%, transparent 90%)`,
            animation: `amb-siren ${fast ? 1.4 : 2.6}s linear infinite ${i ? "reverse" : ""}`,
          }}
        />
      ))}
      <div className="absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_50%,transparent,rgba(0,0,0,.6))]" />
    </div>
  );
}

function Glasses() {
  const icons = [Beer, GlassWater, Wine, Beer, GlassWater];
  return (
    <div aria-hidden className="flex justify-center gap-[1.6em]">
      {icons.map((I, i) => (
        <I key={i} className={cn("size-[3.2em]", i % 2 ? "text-gold" : "text-offwhite")} style={{ animation: `amb-bob ${1.6 + i * 0.2}s ease-in-out ${i * 0.15}s infinite` }} />
      ))}
    </div>
  );
}

export function AdjesStage({ v, sound }: { v: PublicView; sound: boolean }) {
  const a = v.adjes!;
  const c = useAdjesCopy();
  const t = useT();
  const team = (id: string | null) => v.teams.find((t) => t.id === id);
  const prevStep = useRef<number | null>(null);
  useEffect(() => {
    if (prevStep.current === a.step) return;
    prevStep.current = a.step;
    if (sound) play(a.step === 0 ? "siren" : a.step === 1 ? "stamp" : a.step === 2 ? "fanfare" : "cheer");
    if (a.step >= 2) void fireConfetti(a.step === 3 ? "party" : "small");
  }, [a.step, sound]);

  return (
    <div className="relative size-full overflow-hidden">
      {c.bo ? <AperitivoGlow /> : <Sirens fast={a.step === 0} />}
      <AnimatePresence mode="wait">
        <motion.div key={a.step} initial={{ opacity: 0, scale: 1.08 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.45 }} className="relative flex size-full flex-col items-center justify-center px-[4em] text-center">
          {a.step === 0 && <Intro round={a.roundNumber} secret={a.secret} />}
          {a.step === 1 && (
            <TeamsReveal
              title={c.losers}
              tone="bad"
              ids={a.losers}
              line={(i) => c.loserLines[(a.roundNumber + i) % c.loserLines.length]}
              points={a.secret ? null : a.points}
              team={team}
              extra={(id) => {
                const x = a.assignments.find((y) => y.from === null && y.to === id);
                return x ? <TaskLine a={x} /> : null;
              }}
            />
          )}
          {a.step === 2 && (
            <TeamsReveal
              title={c.bo && a.assignments.some((y) => y.from) ? c.revenge : c.winners}
              tone="gold"
              ids={a.winners}
              line={() => c.winnerLine}
              points={a.secret ? null : a.points}
              team={team}
              extra={(id) => {
                const pick = a.assignments.find((y) => y.from === id);
                return pick ? (
                  <p className="mt-[0.4em] flex items-center justify-center gap-[0.4em] text-[1.6em] font-bold">
                    <ArrowRight className="size-[1em] text-gold" /> {team(pick.to)?.name}
                  </p>
                ) : (
                  <p className="mt-[0.4em] flex items-center justify-center gap-[0.4em] text-[1.4em] text-white/70" style={{ animation: "pulse-soft 1.6s ease-in-out infinite" }}>
                    <Smartphone className="size-[1em]" /> {t("Kiest op de telefoon…")}
                  </p>
                );
              }}
            />
          )}
          {a.step === 3 && <Summary v={v} />}
        </motion.div>
      </AnimatePresence>
      <PickOverlay v={v} sound={sound} />
      <SpinOverlay v={v} sound={sound} />
      <p className="absolute inset-x-0 bottom-[1.2em] text-center text-[1.1em] text-white/55">{t("Meedoen is altijd vrijwillig · kies een slok, iets alcoholvrijs of een alternatieve opdracht · telt niet mee voor de punten")}</p>
    </div>
  );
}

function Intro({ round, secret }: { round: number; secret: boolean }) {
  const c = useAdjesCopy();
  const t = useT();
  if (c.bo)
    return (
      <>
        <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 200, damping: 12 }} className="text-[7em] leading-none">
          🍹
        </motion.div>
        <motion.p initial={{ opacity: 0, letterSpacing: "1em" }} animate={{ opacity: 1, letterSpacing: "0.3em" }} transition={{ delay: 0.3 }} className="mt-[0.4em] text-[1.6em] font-bold uppercase text-gold">
          {t("Na ronde {n}", { n: round })}
        </motion.p>
        <motion.h1 initial={{ y: 80, opacity: 0, rotate: -4 }} animate={{ y: 0, opacity: 1, rotate: -2 }} transition={{ delay: 0.45, type: "spring", stiffness: 160, damping: 14 }} className="title-xl mt-[0.1em] max-w-[12em] text-balance bg-[#FF681F] px-[0.4em] py-[0.05em] text-[7.6em] leading-[0.95] text-[#FFF1D6] shadow-[0.12em_0.14em_0_#471522]">
          The Aperitivo Ceremony
        </motion.h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }} className="mt-[0.9em] max-w-[40em] text-[1.8em] text-white/85">
          Only this round's points count{secret ? " (the standings themselves stay secret)" : ""}. The two worst teams get an Aperitivo. The two best teams each hand one out.
        </motion.p>
        <div className="mt-[1.2em] flex gap-[1em]">
          <Sticker text="🍹 SPRITZ" rot={-6} color="#FF681F" />
          <Sticker text="🥤 ALCOHOL-FREE" rot={4} color="#18764A" />
          <Sticker text="🎭 OR A TASK" rot={-3} color="#FFD166" />
        </div>
      </>
    );
  return (
    <>
      <motion.div initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 220, damping: 12 }}>
        <Siren className="mx-auto size-[6em] text-red drop-shadow-[0_0_2em_#E60026]" style={{ animation: "pulse-soft .8s ease-in-out infinite" }} />
      </motion.div>
      <motion.p initial={{ opacity: 0, letterSpacing: "1em" }} animate={{ opacity: 1, letterSpacing: "0.3em" }} transition={{ delay: 0.3 }} className="mt-[0.6em] text-[1.6em] font-bold uppercase text-gold">
        Na ronde {round}
      </motion.p>
      <motion.h1 initial={{ y: 80, opacity: 0, skewX: -10 }} animate={{ y: 0, opacity: 1, skewX: -6 }} transition={{ delay: 0.45, type: "spring", stiffness: 160, damping: 14 }} className="title-xl mt-[0.1em] bg-red px-[0.4em] text-[9.4em] leading-[0.95] text-offwhite shadow-[0_2em_6em_-1em_#E60026]">
        De Adjes-afrekening
      </motion.h1>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }} className="mt-[0.9em] max-w-[40em] text-[1.8em] text-white/85">
        Alleen de punten van deze ronde tellen{secret ? " (de stand zelf blijft geheim)" : ""}. De twee slechtste teams krijgen een Adje. De twee beste teams delen er ieder één uit.
      </motion.p>
      <div className="mt-[1.4em]">
        <Glasses />
      </div>
    </>
  );
}

function TeamsReveal({ title, tone, ids, line, points, team, extra }: { title: string; tone: "bad" | "gold"; ids: string[]; line: (i: number) => string; points: Record<string, number> | null; team: (id: string) => PublicView["teams"][number] | undefined; extra: (id: string) => React.ReactNode }) {
  const c = useAdjesCopy();
  const tr = useT();
  return (
    <>
      <motion.h1 initial={{ y: -60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className={cn("title-xl text-[7em]", tone === "gold" ? "gold-text" : "text-red")}>
        {title}
      </motion.h1>
      <div className="mt-[1.8em] flex flex-wrap justify-center gap-[3em]">
        {ids.map((id, i) => {
          const t = team(id);
          return (
            <motion.div
              key={id}
              initial={tone === "bad" ? { scale: 3, rotate: -18, opacity: 0 } : { y: 200, opacity: 0 }}
              animate={tone === "bad" ? { scale: 1, rotate: i % 2 ? 2 : -2, opacity: 1 } : { y: 0, opacity: 1 }}
              transition={{ delay: 0.5 + i * 0.6, type: "spring", stiffness: tone === "bad" ? 320 : 140, damping: tone === "bad" ? 13 : 15 }}
              className={cn("relative w-[24em] px-[1.6em] pb-[1.4em] pt-[1.8em]", tone === "gold" ? "bg-gradient-to-b from-[#2a2410] to-anthracite ring-[0.2em] ring-gold shadow-[0_0_4em_-0.5em_#F5C542]" : "bg-anthracite ring-[0.2em] ring-red shadow-[0_0_4em_-0.5em_#E60026]")}
            >
              {tone === "gold" && <Crown className="absolute -top-[1.4em] left-1/2 size-[2.6em] -translate-x-1/2 fill-gold text-gold" />}
              <div className="flex justify-center">{t && <TeamAvatar avatar={t.avatar} name={t.name} photo={t.photo} size="5.5em" />}</div>
              <p className="title-lg mt-[0.4em] text-[2.6em] leading-tight">{t?.name ?? "?"}</p>
              {points && <p className="text-[1.3em] text-white/65">{tr("{n} punten deze ronde", { n: points[id] ?? 0 })}</p>}
              <p className={cn("mt-[0.4em] text-[1.3em] font-semibold", tone === "gold" ? "text-gold" : "text-[#ff8a96]")}>{line(i)}</p>
              {extra(id)}
              {tone === "bad" && (
                <motion.span initial={{ scale: 3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 1 + i * 0.6, type: "spring", stiffness: 500, damping: 14 }} className="title-xl absolute -right-[0.8em] -top-[0.8em] rotate-[12deg] bg-red px-[0.35em] text-[2.4em] text-offwhite">
                  {c.stamp}
                </motion.span>
              )}
            </motion.div>
          );
        })}
        {!ids.length && <p className="text-[1.8em] text-white/60">{tr("De quizmaster kiest de teams.")}</p>}
      </div>
      {tone === "gold" && ids.length > 0 && <p className="mt-[1.2em] text-[1.6em] text-white/80">{c.bo ? "Choose on your phone which team gets your Aperitivo." : "Kies op je telefoon aan welk team jullie een Adje uitdelen."}</p>}
    </>
  );
}

function TaskLine({ a }: { a: AdjesAssignment }) {
  const lang = useLang();
  return <p className={cn("mt-[0.5em] border-t border-white/10 pt-[0.5em] text-[1.15em] text-white/80", a.cancelled && "line-through opacity-50")}>{taskText(a, lang)}</p>;
}

function Summary({ v }: { v: PublicView }) {
  const a = v.adjes!;
  const c = useAdjesCopy();
  const t = useT();
  const lang = useLang();
  const name = (id: string | null) => v.teams.find((t) => t.id === id)?.name ?? "?";
  const list = a.assignments;
  return (
    <>
      <motion.h1 initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 200, damping: 12 }} className="title-xl text-[7.4em]">
        {c.bo ? c.summary : c.cheers}
      </motion.h1>
      <p className="label-caps text-[1.3em] text-gold">{c.bo ? `${c.cheers} · Round ${a.roundNumber}` : `De afrekening van ronde ${a.roundNumber}`}</p>
      <div className="mt-[1em] flex w-full max-w-[64em] flex-col gap-[0.5em]">
        {list.map((x, i) => (
          <motion.div key={x.id} initial={{ x: i % 2 ? 200 : -200, opacity: 0 }} animate={{ x: 0, opacity: x.cancelled ? 0.4 : 1 }} transition={{ delay: 0.3 + i * 0.25, type: "spring", stiffness: 160, damping: 18 }} className={cn("flex items-center gap-[0.8em] bg-anthracite/90 px-[1.2em] py-[0.6em] text-left ring-1", x.from ? "ring-gold/50" : "ring-red/50")}>
            <span className={cn("title-lg shrink-0 px-[0.4em] text-[1.2em]", x.from ? "bg-gold text-anthracite" : "bg-red text-offwhite")}>{x.from ? name(x.from) : t("Rondeverlies")}</span>
            <ArrowRight className="size-[1.4em] shrink-0 text-white/50" />
            <span className="title-lg shrink-0 text-[1.8em]">{name(x.to)}</span>
            <span className={cn("ml-auto text-right text-[1.2em] text-white/75", x.cancelled && "line-through")}>{x.cancelled ? t("Geannuleerd") : taskText(x, lang)}</span>
          </motion.div>
        ))}
        {!list.length && <p className="text-[1.6em] text-white/60">{t("Geen opdrachten deze ronde.")}</p>}
      </div>
    </>
  );
}

/** ‘TEAM B HEEFT TEAM D GEKOZEN!’ */
function PickOverlay({ v, sound }: { v: PublicView; sound: boolean }) {
  const p = v.adjes?.lastPick ?? null;
  const [shown, setShown] = useState<typeof p>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return; // bij herladen niet opnieuw afspelen
    }
    if (!p) return;
    setShown(p);
    if (sound) play("siren");
    void fireConfetti("small");
    const t = setTimeout(() => setShown(null), 4200);
    return () => clearTimeout(t);
  }, [p?.at]); // eslint-disable-line react-hooks/exhaustive-deps
  const name = (id: string) => v.teams.find((t) => t.id === id);
  const c = useAdjesCopy();
  const tr = useT();
  return (
    <AnimatePresence>
      {shown && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-20 grid place-items-center bg-black/90 backdrop-blur-md">
          {c.bo ? <AperitivoGlow /> : <Sirens fast />}
          <div className="relative text-center">
            <motion.div initial={{ x: "-120vw", rotate: -20 }} animate={{ x: 0, rotate: -4 }} transition={{ type: "spring", stiffness: 120, damping: 14 }} className="flex items-center justify-center gap-[0.5em]">
              {name(shown.from) && <TeamAvatar avatar={name(shown.from)!.avatar} name={name(shown.from)!.name} photo={name(shown.from)!.photo} size="5em" />}
              <span className="title-xl gold-text text-[7em]">{name(shown.from)?.name}</span>
            </motion.div>
            <motion.p initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.6, type: "spring", stiffness: 300 }} className="title-lg my-[0.2em] text-[3.2em] text-offwhite">
              {tr("heeft gekozen voor")}
            </motion.p>
            <motion.div initial={{ x: "120vw", rotate: 20 }} animate={{ x: 0, rotate: 3 }} transition={{ delay: 1, type: "spring", stiffness: 120, damping: 14 }} className="flex items-center justify-center gap-[0.5em]">
              <span className="title-xl bg-red px-[0.3em] text-[7em] text-offwhite">{name(shown.to)?.name}!</span>
              {name(shown.to) && <TeamAvatar avatar={name(shown.to)!.avatar} name={name(shown.to)!.name} photo={name(shown.to)!.photo} size="5em" />}
            </motion.div>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.8 }} className="mt-[0.8em] text-[1.8em] text-white/80">
              {c.bo ? "Salute! 🍹 (or something alcohol-free, or an alternative task)" : "Proost! (of iets alcoholvrijs, of een alternatieve opdracht)"}
            </motion.p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Rad van fortuin voor de alternatieve opdracht */
function SpinOverlay({ v, sound }: { v: PublicView; sound: boolean }) {
  const s = v.adjes?.spin ?? null;
  const [shown, setShown] = useState<typeof s>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!s) return;
    setShown(s);
    if (sound) play("drumroll");
    const t = setTimeout(() => setShown(null), 6500);
    return () => clearTimeout(t);
  }, [s?.at]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = ADJE_ALTERNATIVES.length;
  const slice = 360 / n;
  const colors = ["#E60026", "#F7F5F0", "#242424", "#F5C542"];
  const tr = useT();
  const tasks = adjeTasks(useLang());
  const to = shown ? v.teams.find((t) => t.id === v.adjes?.assignments.find((x) => x.id === shown.assignmentId)?.to)?.name : null;
  return (
    <AnimatePresence>
      {shown && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-20 flex items-center justify-center gap-[3em] bg-black/90 backdrop-blur-md">
          <div className="relative size-[34em]">
            <div className="absolute left-1/2 top-[-1.2em] z-10 size-0 -translate-x-1/2 border-x-[1.2em] border-t-[2em] border-x-transparent border-t-gold" />
            <motion.div
              className="size-full rounded-full ring-[0.4em] ring-gold"
              style={{ background: `conic-gradient(${ADJE_ALTERNATIVES.map((_, i) => `${colors[i % 4]} ${i * slice}deg ${(i + 1) * slice}deg`).join(",")})` }}
              initial={{ rotate: 0 }}
              animate={{ rotate: 360 * 6 - (shown.index * slice + slice / 2) }}
              transition={{ duration: 4, ease: [0.15, 0.85, 0.25, 1] }}
            >
              {ADJE_ALTERNATIVES.map((_, i) => (
                <span key={i} className="title-lg absolute left-1/2 top-1/2 origin-left text-[1.6em]" style={{ transform: `rotate(${i * slice + slice / 2 - 90}deg) translateX(5.5em)`, color: i % 4 === 1 || i % 4 === 3 ? "#111" : "#F7F5F0" }}>
                  {i + 1}
                </span>
              ))}
            </motion.div>
          </div>
          <motion.div initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 4 }} className="max-w-[28em] text-left">
            <p className="label-caps text-[1.3em] text-gold">{tr("Alternatieve opdracht {n}", { n: shown.index + 1 })}{to ? ` ${tr("voor")} ${to}` : ""}</p>
            <p className="title-xl mt-[0.2em] text-[3.6em] leading-tight">{tasks[shown.index]}</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** warme Aperol-gloed met draaiende discobal-vlekken (Bologna) */
function AperitivoGlow() {
  return (
    <div aria-hidden className="amb-layer pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0" style={{ background: "radial-gradient(60% 55% at 50% 45%, rgba(255,104,31,.28), transparent 70%), radial-gradient(40% 40% at 15% 85%, rgba(24,118,74,.25), transparent 70%), radial-gradient(40% 40% at 85% 85%, rgba(184,59,45,.3), transparent 70%)" }} />
      <div className="absolute left-1/2 top-1/2 size-[140vmax] -translate-x-1/2 -translate-y-1/2" style={{ background: "repeating-conic-gradient(from 0deg, rgba(255,209,102,.07) 0 6deg, transparent 6deg 18deg)", animation: "amb-spin 40s linear infinite" }} />
    </div>
  );
}
