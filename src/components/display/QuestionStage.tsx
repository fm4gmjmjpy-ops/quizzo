"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Bomb, Check, Gift, Lightbulb, MapPin, Smartphone, Sparkles, Users } from "lucide-react";
import type { PublicQuestion, PublicRound, RevealInfo, TimerState, Phase } from "@/shared/game";
import { ANSWER_STYLES } from "@/config/brand";
import { AnswerShape, TimerRing, TimeBar } from "@/components/stage";
import { EffectImage } from "@/components/stage/media";
import { cn } from "@/components/ui";
import { elapsedActive, remainingOf } from "@/lib/realtime";
import type { ToolState } from "@/shared/game";
import { CinemaStage, LiveAnswers, QuestionFlash, RoundAmbience } from "./Show";
import { quip, TIME_UP_HEAD } from "@/shared/quips";
import { useEdition, useT } from "@/components/i18n";
import type { PublicTeam } from "@/shared/game";
import { ChallengeStage, EstimateScale, MissingMedia, PriceCounter, ReviewCard, RgbReveal, TimelineReveal, formatValue } from "./Specials";

export interface QuestionStageProps {
  q: PublicQuestion;
  round: PublicRound | null;
  phase: Phase;
  timer: TimerState;
  now: number;
  reveal: RevealInfo | null;
  answeredCount: number;
  eligibleCount: number;
  eliminated?: string[];
  mediaSlot?: React.ReactNode;
  playMode?: "teams" | "individual";
  showDistribution?: boolean;
  buzzer?: { open: boolean; order: { teamId: string; name: string; result?: string }[] };
  eligibleNames?: string[] | null;
  jokerNote?: boolean;
  /** pixelgrootte van 1em op dit scherm */
  em?: number;
  tool?: ToolState | null;
  challengeEntries?: { teamId: string; name: string; avatar: string; join: boolean }[];
  teamName?: (id: string) => string;
  teams?: PublicTeam[];
  answeredIds?: string[];
  eligibleTeams?: string[] | null;
  motion?: "full" | "reduced" | "off";
}

export function textSize(text: string, hasMedia: boolean, hasOptions: boolean) {
  const n = text.length;
  let s = n < 50 ? 4.4 : n < 90 ? 3.7 : n < 140 ? 3.1 : n < 220 ? 2.6 : n < 320 ? 2.2 : 1.85;
  if (hasMedia) s *= 0.78;
  if (hasOptions) s *= 0.9;
  return `${s.toFixed(2)}em`;
}

export function QuestionStage(p: QuestionStageProps) {
  const t = useT();
  const edition = useEdition();
  const { q, round, phase, timer, now, reveal } = p;
  const remaining = remainingOf(timer, now);
  const revealed = !!reveal;
  const closed = ["QUESTION_CLOSED", "REVIEW"].includes(phase) || revealed;
  const hasChoice = ["mc", "truefalse", "higherlower"].includes(q.type) && q.options.length > 0;
  const effectProgress = q.imageEffect === "none" ? 1 : phase === "QUESTION_PREVIEW" || phase === "COUNTDOWN" ? 0 : closed ? 1 : elapsedActive(timer, now) / 1000 / q.imageEffectSeconds;
  const isReview = q.format === "review" && !!q.review;
  const needsImage = q.format === "image" && !q.image && !q.gallery.length;
  const needsVideo = q.format === "video" && !q.video;
  const hasVisual = !!(q.image || q.video || q.gallery.length || (q.type === "map" && q.mapImage) || isReview || needsImage || needsVideo);
  const bigVisual = q.format === "image" || q.format === "video";
  const unit = p.playMode === "individual" ? t("spelers") : t("teams");
  const wagerPreview = q.special === "wager" && phase === "QUESTION_PREVIEW";
  const accent = round?.color ?? "#E60026";
  const theme = round?.theme ?? "auto";
  const cinema = theme === "hollywood" && q.format === "image" && !!q.image;
  const motionOn = p.motion !== "off";
  // ‘TIJD IS OM!’ kort tonen (niet bij challenges: daar is de tijd alleen om te kiezen)
  const [timeUpBanner, setTimeUpBanner] = useState(false);
  useEffect(() => {
    if (phase !== "QUESTION_CLOSED" || q.type === "challenge") return setTimeUpBanner(false);
    setTimeUpBanner(true);
    const t = setTimeout(() => setTimeUpBanner(false), 2600);
    return () => clearTimeout(t);
  }, [phase, q.id, q.type]);

  return (
    <div className="relative flex size-full flex-col px-[3.2em] pb-[2.4em] pt-[2em]">
      {motionOn && <RoundAmbience theme={theme} />}
      {motionOn && phase === "QUESTION_PREVIEW" && <QuestionFlash id={q.id} label={`${q.type === "challenge" ? "Challenge" : t("Vraag")} ${q.number}`} />}
      {/* bovenbalk */}
      <header className="relative flex items-center gap-[1.2em]">
        <div className="flex min-w-0 items-center gap-[0.8em]">
          <span className="title-lg bg-red px-[0.8em] py-[0.15em] text-[1.5em] text-offwhite [clip-path:polygon(6%_0,100%_0,94%_100%,0_100%)]" style={{ background: round?.tiebreak ? "#B8860B" : undefined }}>
            {round?.tiebreak ? t("Beslissing") : t("Ronde {n}", { n: round?.number ?? "" })}
          </span>
          <span className="title-lg truncate text-[1.6em] text-white/85">{round?.title}</span>
        </div>
        <div className="ml-auto flex items-center gap-[1em]">
          {q.special !== "none" && <SpecialBadge special={q.special} points={q.points} />}
          <span className="title-lg tabular text-[1.8em] text-white/90">
            {q.type === "challenge" ? "Challenge" : t("Vraag")} {q.number}
            <span className="text-white/40">/{q.total}</span>
          </span>
        </div>
      </header>
      <div className="mt-[0.7em] flex gap-[0.35em]">
        {Array.from({ length: q.total }, (_, i) => (
          <span key={i} className="h-[0.32em] flex-1 -skew-x-[20deg]" style={{ background: i < q.number - 1 ? "#E60026" : i === q.number - 1 ? "#F7F5F0" : "rgba(255,255,255,.12)" }} />
        ))}
      </div>

      {cinema ? (
        <CinemaStage q={q} phase={phase} reveal={reveal} />
      ) : q.type === "challenge" ? (
        <ChallengeStage q={q} phase={phase} reveal={reveal} tool={p.tool ?? null} entries={p.challengeEntries ?? []} teamName={p.teamName ?? (() => "")} now={now} remainingMs={timer.durationMs !== null ? remaining : null} />
      ) : wagerPreview ? (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <Sparkles className="size-[5em] text-gold" />
          <h1 className="font-display mt-[0.4em] text-[5em] font-extrabold">{t("Alles of niets")}</h1>
          <p className="mt-[0.4em] max-w-[34em] text-[1.6em] text-white/75">{t("Zet je punten in op je telefoon. Goed betekent punten erbij, fout betekent punten eraf. De vraag verschijnt zodra de tijd start.")}</p>
        </div>
      ) : (
        <div className={cn("relative flex min-h-0 flex-1 gap-[2.4em] pt-[1.6em]", hasVisual ? "flex-row" : "flex-col")}>
          {/* vraagtekst */}
          <div className={cn("flex min-w-0 flex-col", hasVisual ? (bigVisual ? "w-[34%] justify-center" : "w-[44%] justify-center") : "flex-1 items-center justify-center text-center")}>
            {q.text && (
              <motion.h1
                key={q.id + "t"}
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                className={cn("font-display text-balance font-bold leading-[1.08] text-offwhite [overflow-wrap:anywhere]", !hasVisual && "max-w-[22em]")}
                style={{ fontSize: `calc(${textSize(q.text, hasVisual, hasChoice)} * 1.12)` }}
              >
                {q.text}
              </motion.h1>
            )}
            {q.type === "higherlower" && q.reference && (
              <p className="mt-[0.6em] text-[2em] font-semibold text-cyan">
                {t("Hoger of lager dan")} <span className="font-display font-extrabold text-white">{q.reference}</span>?
              </p>
            )}
            {q.hints.length > 0 && (
              <div className={cn("mt-[1.2em] flex flex-col gap-[0.6em]", !hasVisual && "items-center")}>
                <AnimatePresence>
                  {q.hints.map((h, i) => (
                    <motion.div key={i} initial={{ opacity: 0, x: -30, scale: 0.95 }} animate={{ opacity: 1, x: 0, scale: 1 }} className="flex items-center gap-[0.6em] rounded-[0.8em] bg-white/[0.07] px-[0.9em] py-[0.5em] text-[1.5em] ring-1 ring-white/10">
                      <Lightbulb className="size-[1.1em] shrink-0 text-gold" />
                      <span>{h}</span>
                    </motion.div>
                  ))}
                </AnimatePresence>
                {q.hints.length < q.hintCount && !closed && <p className="text-[1.1em] text-white/45">{t("Er komen nog {n} hints…", { n: q.hintCount - q.hints.length })}</p>}
              </div>
            )}
          </div>

          {/* media */}
          {hasVisual && (
            <motion.div key={q.id + "m"} initial={motionOn ? { opacity: 0, scale: 0.94, y: 20 } : false} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ delay: 0.55, duration: 0.6, ease: [0.16, 1, 0.3, 1] }} className="relative flex min-h-0 min-w-0 flex-1 items-center justify-center">
              {p.mediaSlot}
              {theme === "internet" && (phase === "QUESTION_ACTIVE" || phase === "QUESTION_PAUSED") && (
                <motion.div initial={{ opacity: 0, scale: 1.6 }} animate={{ opacity: 1, scale: 1 }} className="pointer-events-none absolute left-1/2 top-[0.6em] z-10 -translate-x-1/2">
                  <span className="title-xl block whitespace-nowrap bg-black/80 px-[0.5em] text-[3.4em] text-offwhite" style={{ animation: "amb-glitch .35s steps(2) infinite" }}>{t("WAT ZEGT HIJ NU?")}</span>
                </motion.div>
              )}
              {isReview && <ReviewCard review={q.review!} revealed={revealed} />}
              {needsImage && <MissingMedia kind="image" />}
              {needsVideo && <MissingMedia kind="video" />}
              {!p.mediaSlot && q.image && !isReview && (
                <EffectImage src={q.image} effect={q.imageEffect} progress={effectProgress} seed={q.id} className="size-full max-h-full rounded-[1.4em] bg-black/30 shadow-2xl ring-1 ring-white/10" />
              )}
              {q.gallery.length > 0 && (
                <div className={cn("grid size-full gap-[0.8em]", q.gallery.length <= 2 ? "grid-cols-2" : q.gallery.length <= 4 ? "grid-cols-2 grid-rows-2" : "grid-cols-3 grid-rows-2")}>
                  {q.gallery.map((g, i) => (
                    <motion.img key={g} src={g} alt="" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.12 }} className="size-full rounded-[1em] object-cover ring-1 ring-white/10" />
                  ))}
                </div>
              )}
              {q.type === "map" && q.mapImage && <MapStage src={q.mapImage} reveal={reveal} />}
            </motion.div>
          )}
        </div>
      )}

      {/* onderkant */}
      {!wagerPreview && q.type !== "challenge" && !cinema && (
        <footer className="relative mt-[1.4em]">
          {revealed && reveal?.revealStyle === "timeline" && reveal.revealExtra.length > 0 && <TimelineReveal items={reveal.revealExtra} />}
          {revealed && reveal?.revealStyle === "rgb" && (
            <div className="mb-[0.8em]">
              <RgbReveal />
            </div>
          )}
          {revealed && reveal?.revealStyle === "price" && q.type === "mc" && reveal.revealExtra.length > 0 && (
            <div className="mb-[0.8em] flex justify-center gap-[1.2em]">
              {reveal.revealExtra.map((x, i) => (
                <motion.span key={i} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 + i * 0.2 }} className="title-lg bg-gold px-[0.6em] py-[0.15em] text-[1.6em] text-anthracite">
                  {x.label}: {x.value}
                </motion.span>
              ))}
            </div>
          )}
          {q.type === "estimate" && revealed && reveal ? (
            <div className="flex flex-col items-center gap-[0.8em]">
              <div className="flex items-center gap-[0.8em] bg-good px-[1.4em] py-[0.3em] text-anthracite">
                <Check className="size-[2em]" strokeWidth={3} />
                {reveal.value !== null && reveal.revealStyle === "price" ? <PriceCounter value={reveal.value} unit={q.unit} className="!text-anthracite text-[3.4em]" /> : <span className="title-xl text-[3.2em]">{reveal.value !== null ? formatValue(reveal.value, q.unit) : reveal.answerText}</span>}
              </div>
              {reveal.estimates.length > 0 && <EstimateScale reveal={reveal} unit={q.unit} />}
            </div>
          ) : hasChoice ? (
            <ChoiceCards q={q} reveal={reveal} eliminated={p.eliminated ?? []} showCounts={!!p.showDistribution && revealed} />
          ) : q.type === "buzzer" ? (
            <BuzzerStrip buzzer={p.buzzer} phase={phase} />
          ) : q.type === "order" && revealed && reveal ? (
            <div className="flex flex-wrap justify-center gap-[0.8em]">
              {reveal.correctOrder.map((it, i) => (
                <motion.div key={it.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.15 }} className="flex items-center gap-[0.6em] rounded-[0.9em] bg-good/15 px-[1em] py-[0.6em] text-[1.5em] ring-1 ring-good/40">
                  <span className="font-display font-extrabold text-good">{i + 1}</span>
                  <span className="font-semibold">{it.text}</span>
                  {it.detail && <span className="text-white/60">{it.detail}</span>}
                </motion.div>
              ))}
            </div>
          ) : q.type === "order" ? (
            <div className="flex flex-wrap justify-center gap-[0.8em]">
              {q.items.map((it) => (
                <div key={it.id} className="rounded-[0.9em] bg-white/[0.07] px-[1em] py-[0.6em] text-[1.5em] font-semibold ring-1 ring-white/10">
                  {it.text}
                </div>
              ))}
            </div>
          ) : q.type === "match" ? (
            <MatchStrip q={q} reveal={reveal} />
          ) : revealed && reveal ? (
            <RevealAnswerBar reveal={reveal} q={q} />
          ) : (
            <div className="flex items-center justify-center gap-[0.7em] text-[1.6em] text-white/75">
              <Smartphone className="size-[1.2em]" />
              {q.type === "list" ? t("Vul je top {n} in op je telefoon", { n: q.listCount }) : q.type === "map" ? t("Wijs de locatie aan op je telefoon") : t("Vul je antwoord in op je telefoon")}
            </div>
          )}
          {revealed && reveal?.explanation && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="mx-auto mt-[1em] max-w-[60em] text-center text-[1.35em] leading-snug text-white/75">
              {reveal.explanation}
            </motion.p>
          )}
        </footer>
      )}

      {/* timer + teller */}
      <div className="pointer-events-none absolute right-[3.2em] top-[5.6em] flex flex-col items-end gap-[0.8em]">
        {timer.durationMs !== null && !revealed && !wagerPreview && q.type !== "challenge" && (
          <TimerRing remainingMs={phase === "QUESTION_PREVIEW" ? timer.durationMs : remaining} durationMs={timer.durationMs} paused={phase === "QUESTION_PAUSED"} size={Math.round((p.em ?? 20) * 7.5)} />
        )}
      </div>
      {!revealed && q.type !== "challenge" && (
        <div className="pointer-events-none absolute left-[3.2em] top-[4.4em] z-10 flex items-center gap-[0.8em]">
          <div className="flex items-center gap-[0.5em] rounded-full bg-anthracite/90 px-[0.9em] py-[0.35em] text-[1.25em] font-semibold ring-1 ring-white/10">
            <Users className="size-[1em] text-cyan" />
            <motion.span key={p.answeredCount} initial={{ scale: 1.5, color: "#2BD16B" }} animate={{ scale: 1, color: "#fff" }} className="tabular">
              {p.answeredCount}/{p.eligibleCount}
            </motion.span>
            <span className="text-white/60">{unit}</span>
          </div>
          {phase !== "QUESTION_PREVIEW" && p.teams && <LiveAnswers teams={p.teams} answeredIds={p.answeredIds ?? []} eligible={p.eligibleTeams} />}
        </div>
      )}
      {revealed && reveal && (
        <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.4 }} className="absolute left-[3.2em] top-[4.4em] flex items-center gap-[0.5em] rounded-full bg-good/15 px-[0.9em] py-[0.35em] text-[1.25em] font-semibold text-good ring-1 ring-good/40">
          <Check className="size-[1em]" />
          {reveal.invalidated ? t("Vraag vervallen") : t("{n} van {total} {unit} goed", { n: reveal.correctCount, total: reveal.totalAnswers, unit })}
        </motion.div>
      )}
      {revealed && reveal && !reveal.invalidated && reveal.totalAnswers > 0 && q.type !== "challenge" && (
        <motion.div initial={{ opacity: 0, scale: 2, rotate: -12 }} animate={{ opacity: 1, scale: 1, rotate: -3 }} transition={{ delay: 1.1, type: "spring", stiffness: 300, damping: 15 }} className={cn("title-lg pointer-events-none absolute left-[3.2em] top-[6.6em] z-10 px-[0.5em] text-[1.6em]", reveal.correctCount / reveal.totalAnswers >= 0.5 ? "bg-good text-anthracite" : "bg-red text-offwhite")}>
          {reveal.correctCount / reveal.totalAnswers >= 0.5 ? quip("correct", q.id, edition) : quip("wrong", q.id, edition)}
        </motion.div>
      )}
      {p.eligibleNames && p.eligibleNames.length > 0 && !revealed && (
        <div className="absolute inset-x-0 top-[4.6em] flex justify-center">
          <span className="rounded-full bg-gold/15 px-[1em] py-[0.3em] text-[1.2em] font-semibold text-gold ring-1 ring-gold/40">{t("Alleen voor:")} {p.eligibleNames.join(" vs ")}</span>
        </div>
      )}
      {(phase === "QUESTION_ACTIVE" || phase === "QUESTION_PAUSED") && timer.durationMs !== null && (
        <div className="absolute inset-x-0 bottom-0">
          <TimeBar remainingMs={remaining} durationMs={timer.durationMs} className="!h-[0.45em] rounded-none" />
        </div>
      )}
      <AnimatePresence>
        {timeUpBanner && (
          <motion.div initial={{ opacity: 0, scale: 1.3 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ type: "spring", stiffness: 300, damping: 20 }} className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className="flex flex-col items-center">
              <div className="title-xl rotate-[-4deg] bg-red px-[0.8em] py-[0.1em] text-[7.4em] text-offwhite shadow-[0_30px_80px_-20px_#E60026] [clip-path:polygon(4%_0,100%_0,96%_100%,0_100%)]">{t("Tijd is om!")}</div>
              {quip("timeUp", q.id, edition) !== TIME_UP_HEAD[edition] && <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className="title-lg mt-[0.4em] rotate-[-2deg] bg-anthracite px-[0.6em] text-[2.6em] text-gold">{quip("timeUp", q.id, edition)}</motion.p>}
            </div>
          </motion.div>
        )}
        {phase === "REVIEW" && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="pointer-events-none absolute inset-x-0 bottom-[7em] flex justify-center">
            <div className="rounded-full bg-plum px-[1.4em] py-[0.5em] text-[1.6em] font-semibold ring-1 ring-white/15">{t("De antwoorden worden nagekeken…")}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SpecialBadge({ special, points }: { special: PublicQuestion["special"]; points: number }) {
  const t = useT();
  if (special === "bomb")
    return (
      <span className="flex items-center gap-[0.4em] rounded-full bg-pink px-[0.8em] py-[0.25em] text-[1.1em] font-bold text-white">
        <Bomb className="size-[1em]" /> {t("Bomvraag · dubbele punten")}
      </span>
    );
  if (special === "bonus")
    return (
      <span className="flex items-center gap-[0.4em] rounded-full bg-gold px-[0.8em] py-[0.25em] text-[1.1em] font-bold text-ink">
        <Gift className="size-[1em]" /> {t("Bonusvraag")} · {points} {points === 1 ? t("punt") : t("punten")}
      </span>
    );
  if (special === "wager")
    return (
      <span className="flex items-center gap-[0.4em] rounded-full bg-gold px-[0.8em] py-[0.25em] text-[1.1em] font-bold text-ink">
        <Sparkles className="size-[1em]" /> {t("Alles of niets")}
      </span>
    );
  return null;
}

function ChoiceCards({ q, reveal, eliminated, showCounts }: { q: PublicQuestion; reveal: RevealInfo | null; eliminated: string[]; showCounts: boolean }) {
  const tf = q.type !== "mc";
  const max = Math.max(1, ...(reveal?.distribution.map((d) => d.count) ?? [1]));
  const hasImages = q.options.some((o) => o.image);
  const fall = useEdition() === "bologna";
  return (
    <div className={cn("grid gap-[1em]", q.options.length === 2 ? "grid-cols-2" : q.options.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
      {q.options.map((o, i) => {
        const st = tf ? (o.id === "true" || o.id === "higher" ? ANSWER_STYLES[3] : ANSWER_STYLES[0]) : ANSWER_STYLES[i];
        const correct = reveal?.correctOptionIds.includes(o.id);
        const dim = (reveal && !correct) || eliminated.includes(o.id);
        const d = reveal?.distribution.find((x) => x.key === o.id);
        return (
          <motion.div
            key={o.id}
            layout
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: dim ? (fall ? 0.22 : 0.28) : 1, y: dim && fall && reveal ? "0.7em" : 0, rotate: dim && fall && reveal ? (i % 2 ? 2.5 : -2.5) : 0, scale: correct ? (fall ? 1.05 : 1.025) : dim && fall && reveal ? 0.94 : 1, filter: dim ? "saturate(.25)" : "saturate(1)" }}
            transition={{ delay: reveal ? 0 : 0.9 + i * 0.18, type: "spring", stiffness: 260, damping: 26 }}
            className={cn("relative flex items-center gap-[0.9em] overflow-hidden rounded-[1.1em] px-[1.1em] text-white", hasImages ? "min-h-[8.5em] py-[0.6em]" : "min-h-[4.6em] py-[0.7em]")}
            style={{
              background: correct ? "linear-gradient(140deg, #2BD16B, #0f9e67)" : `linear-gradient(140deg, ${st.color}, ${st.deep})`,
              boxShadow: correct ? "0 0 0 0.25em rgba(255,255,255,.9), 0 20px 60px -20px #2BD16B" : `inset 0 1px 0 rgba(255,255,255,.28), 0 18px 40px -26px ${st.color}`,
            }}
          >
            {showCounts && d && (
              <motion.div className="absolute inset-y-0 left-0 bg-white/15" initial={{ width: 0 }} animate={{ width: `${(d.count / max) * 100}%` }} transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }} />
            )}
            {!tf && (
              <span className="relative flex shrink-0 items-center gap-[0.35em]">
                <AnswerShape index={i} className="size-[1.9em] text-white/90" />
                <span className="font-display text-[2em] font-extrabold">{st.letter}</span>
              </span>
            )}
            {o.image ? (
              <img src={o.image} alt="" className="relative h-[7.2em] min-w-0 flex-1 rounded-[0.6em] object-cover" />
            ) : (
              <span className={cn("relative min-w-0 flex-1 font-semibold leading-tight [overflow-wrap:anywhere]", tf ? "font-display text-center text-[2.4em]" : o.text.length > 40 ? "text-[1.45em]" : "text-[1.9em]")}>{o.text}</span>
            )}
            {correct && (
              <motion.span initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} className="relative grid size-[2.2em] shrink-0 place-items-center rounded-full bg-white text-good">
                <Check className="size-[1.4em]" strokeWidth={3.2} />
              </motion.span>
            )}
            {showCounts && d && <span className="font-display tabular relative shrink-0 text-[2em] font-extrabold">{d.count}</span>}
          </motion.div>
        );
      })}
    </div>
  );
}

function RevealAnswerBar({ reveal, q }: { reveal: RevealInfo; q: PublicQuestion }) {
  const t = useT();
  return (
    <div className="flex flex-col items-center gap-[1em]">
      <motion.div initial={{ opacity: 0, scale: 0.85, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: "spring", stiffness: 220, damping: 18 }} className="flex items-center gap-[0.8em] rounded-[1.1em] bg-gradient-to-br from-good to-[#0f9e67] px-[1.6em] py-[0.6em] shadow-[0_20px_60px_-20px_#2BD16B]">
        <Check className="size-[2.2em] text-white" strokeWidth={3} />
        <span className="font-display text-[2.6em] font-extrabold text-white">{reveal.answerText}</span>
      </motion.div>
      {q.type === "estimate" && reveal.closestTeams.length > 0 && <p className="text-[1.5em] text-white/80">{t("Dichtst bij:")} <span className="font-semibold text-gold">{reveal.closestTeams.join(", ")}</span></p>}
      {reveal.openAnswers && reveal.openAnswers.length > 0 && (
        <div className="flex max-w-[90%] flex-wrap justify-center gap-[0.5em]">
          {reveal.openAnswers.slice(0, 16).map((a, i) => (
            <motion.span key={a.text + i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.05 }} className={cn("rounded-full px-[0.8em] py-[0.25em] text-[1.25em] font-semibold ring-1", a.correct ? "bg-good/15 text-good ring-good/40" : "bg-white/[0.06] text-white/70 ring-white/10")}>
              {a.text} {a.count > 1 && <span className="opacity-60">×{a.count}</span>}
            </motion.span>
          ))}
        </div>
      )}
    </div>
  );
}

function MatchStrip({ q, reveal }: { q: PublicQuestion; reveal: RevealInfo | null }) {
  return (
    <div className="mx-auto grid max-w-[70em] grid-cols-2 gap-x-[3em] gap-y-[0.6em]">
      <div className="flex flex-col gap-[0.6em]">
        {q.items.map((l) => (
          <div key={l.id} className="flex items-center justify-between gap-[0.6em] rounded-[0.8em] bg-white/[0.07] px-[1em] py-[0.5em] text-[1.5em] font-semibold ring-1 ring-white/10">
            {l.text}
            {reveal && <span className="text-good">→ {q.rightItems.find((r) => r.id === reveal.pairs[l.id])?.text}</span>}
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-[0.6em]">
        {q.rightItems.map((r) => (
          <div key={r.id} className="rounded-[0.8em] bg-volt/15 px-[1em] py-[0.5em] text-[1.5em] font-semibold ring-1 ring-volt/30">
            {r.text}
          </div>
        ))}
      </div>
    </div>
  );
}

function BuzzerStrip({ buzzer, phase }: { buzzer?: QuestionStageProps["buzzer"]; phase: Phase }) {
  const first = buzzer?.order[0];
  const t = useT();
  return (
    <div className="flex flex-col items-center gap-[0.8em]">
      {first ? (
        <motion.div key={first.teamId} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 300, damping: 14 }} className="font-display rounded-[0.6em] bg-pink px-[1em] py-[0.3em] text-[3.4em] font-extrabold">
          {first.name}
        </motion.div>
      ) : (
        <p className="text-[1.8em] text-white/75">{phase === "QUESTION_ACTIVE" ? t("Druk op de buzzer op je telefoon!") : t("De buzzer gaat zo open…")}</p>
      )}
      {buzzer && buzzer.order.length > 1 && (
        <div className="flex gap-[0.6em] text-[1.3em] text-white/70">
          {buzzer.order.slice(1, 6).map((b, i) => (
            <span key={b.teamId} className={cn("rounded-full bg-white/10 px-[0.8em] py-[0.2em]", b.result === "incorrect" && "line-through opacity-50")}>
              {i + 2}. {b.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function MapStage({ src, reveal }: { src: string; reveal: RevealInfo | null }) {
  return (
    <div className="relative max-h-full">
      <img src={src} alt="" className="block max-h-[52vh] w-auto rounded-[1.2em] ring-1 ring-white/10" id="qz-map" />
      {reveal && <MapOverlay reveal={reveal} />}
    </div>
  );
}

function MapOverlay({ reveal }: { reveal: RevealInfo }) {
  // we kennen de beeldverhouding pas na laden; gebruik CSS met aspect via JS
  const img = typeof document !== "undefined" ? (document.getElementById("qz-map") as HTMLImageElement | null) : null;
  const aspect = img && img.naturalWidth ? img.naturalHeight / img.naturalWidth : 0.6;
  const toTop = (y: number) => `${(y / (100 * aspect)) * 100}%`;
  return (
    <div className="pointer-events-none absolute inset-0">
      {reveal.mapPins.map((p, i) => (
        <motion.span key={i} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.2 + i * 0.03 }} className={cn("absolute size-[0.9em] -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white", p.correct ? "bg-good" : "bg-pink")} style={{ left: `${p.x}%`, top: toTop(p.y) }} />
      ))}
      {reveal.point && (
        <>
          <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-[0.25em] border-good bg-good/20" style={{ left: `${reveal.point.x}%`, top: toTop(reveal.point.y), width: `${reveal.point.radius * 2}%`, aspectRatio: "1" }} />
          <MapPin className="absolute size-[2.6em] -translate-x-1/2 -translate-y-full fill-good text-white drop-shadow-lg" style={{ left: `${reveal.point.x}%`, top: toTop(reveal.point.y) }} />
        </>
      )}
    </div>
  );
}

