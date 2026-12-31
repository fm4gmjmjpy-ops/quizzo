"use client";

import { ArrowRight, Eye, StickyNote } from "lucide-react";
import { QuestionStage } from "@/components/display/QuestionStage";
import { StagePreview } from "@/components/host/StagePreview";
import { TimerRing } from "@/components/stage";
import { Badge, Button, cn } from "@/components/ui";
import { remainingOf, useServerTime } from "@/lib/realtime";
import { PHASE_LABELS, QUESTION_PHASES } from "@/shared/game";
import { QUESTION_TYPE_LABELS } from "@/shared/quiz";
import { useLive } from "./ctx";
import { useT, useTE } from "@/components/i18n";

export function StagePanel() {
  const tr = useT();
  const te = useTE();
  const { v, send } = useLive();
  const h = v.host;
  const running = v.timer.running || v.phase === "COUNTDOWN";
  const now = useServerTime(true, running ? 8 : 2);
  const q = h.question;
  const inQuestion = QUESTION_PHASES.includes(v.phase) && !!v.question;
  const remaining = remainingOf(v.timer, now);

  return (
    <section className="grid gap-4 rounded-2xl bg-panel p-3 ring-1 ring-line sm:p-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      {/* spiegel van het grote scherm */}
      <div className="min-w-0">
        <div className="mb-2 flex items-center justify-between text-xs text-muted">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Eye className="size-3.5" /> {tr("Op het grote scherm")}
          </span>
          <span>{tr(PHASE_LABELS[v.phase])}</span>
        </div>
        <StagePreview accent={v.round?.color} background={v.background}>
          {(em) =>
            inQuestion && v.question ? (
              <QuestionStage
                q={v.question}
                round={v.round}
                phase={v.phase}
                timer={v.timer}
                now={now}
                em={em}
                reveal={v.reveal}
                answeredCount={v.answeredCount}
                eligibleCount={v.eligibleCount}
                eliminated={v.eliminated}
                playMode={v.settings.playMode}
                showDistribution={v.phase === "ANSWER_DISTRIBUTION"}
                buzzer={v.buzzer}
              />
            ) : (
              <div className="flex size-full flex-col items-center justify-center p-[2em] text-center">
                <span className="font-display text-[3.6em] font-extrabold leading-tight">{screenTitle(v, tr)}</span>
                <span className="mt-[0.6em] text-[1.6em] text-white/65">{screenSub(v, tr)}</span>
              </div>
            )
          }
        </StagePreview>
      </div>

      {/* wat de quizmaster moet weten */}
      <div className="flex min-w-0 flex-col">
        {q ? (
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
              <span className="font-semibold text-fg">{q.roundTitle}</span>
              <span>{tr("· vraag")} {h.cursor.q + 1}</span>
              <Badge>{QUESTION_TYPE_LABELS[q.type]}</Badge>
              {q.special !== "none" && <Badge tone="gold">{q.special === "bomb" ? tr("Bomvraag") : q.special === "bonus" ? tr("Bonus") : tr("Alles-of-niets")}</Badge>}
              {h.state.invalidated.includes(q.id) && <Badge tone="bad">{tr("Vervallen")}</Badge>}
              {v.question && v.question.attempt > 1 && <Badge tone="cyan">{tr("Poging")} {v.question.attempt}</Badge>}
            </div>
            <p className="mt-1.5 line-clamp-3 text-[17px] font-semibold leading-snug">{q.text || tr("(vraag zonder tekst)")}</p>
            <div className="mt-3 rounded-xl bg-good/10 px-3 py-2 ring-1 ring-good/30">
              <span className="text-xs font-semibold text-good">{tr("Correct antwoord")}</span>
              <p className="font-semibold">{q.solutionText || "—"}</p>
              {q.solution.accepted.length > 1 && q.type === "open" && <p className="mt-0.5 text-xs text-muted">{tr("Ook goed:")} {q.solution.accepted.slice(1).join(", ")}</p>}
              {q.type === "number" && q.solution.tolerance > 0 && <p className="mt-0.5 text-xs text-muted">{tr("Afwijking toegestaan: ±")}{q.solution.tolerance}</p>}
            </div>
            {q.notes && (
              <div className="mt-2 flex gap-2 rounded-xl bg-gold/10 px-3 py-2 text-sm ring-1 ring-gold/25">
                <StickyNote className="mt-0.5 size-4 shrink-0 text-gold" />
                <p className="whitespace-pre-wrap">{q.notes}</p>
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 text-sm text-muted">
            {v.phase === "LOBBY" ? (
              <p>
                <span className="font-semibold text-fg">{v.teams.length}</span> {v.settings.playMode === "teams" ? tr("teams") : tr("spelers")} {tr("aangemeld. Start de quiz wanneer iedereen binnen is.")}
              </p>
            ) : (
              <p>{tr(PHASE_LABELS[v.phase])}</p>
            )}
          </div>
        )}

        <div className="mt-4 flex items-center gap-3">
          {inQuestion && v.timer.durationMs !== null && (
            <TimerRing remainingMs={v.phase === "QUESTION_PREVIEW" ? v.timer.durationMs : remaining} durationMs={v.timer.durationMs} paused={v.phase === "QUESTION_PAUSED"} size={64} />
          )}
          {inQuestion && (
            <div className="text-sm">
              <span className="font-display text-2xl font-bold tabular-nums">
                {v.answeredCount}
                <span className="text-muted">/{v.eligibleCount}</span>
              </span>
              <span className="block text-xs text-muted">{tr("geantwoord")}</span>
            </div>
          )}
          <NextButton className="ml-auto hidden lg:inline-flex" />
        </div>
        <p className="mt-2 hidden text-right text-xs text-muted lg:block">
          {h.next.label !== "—" && <>{tr("Sneltoetsen: → of Enter volgende · ← vorige · spatie timer · R onthullen · S stand · L aanmelden · P pauze · ? overzicht")}</>}
        </p>
      </div>

      {/* mobiel: vaste knop onderaan */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95 p-3 pb-[max(env(safe-area-inset-bottom),12px)] backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-2">
          {inQuestion && (v.phase === "QUESTION_ACTIVE" || v.phase === "QUESTION_PAUSED") && (
            <Button size="xl" className="!px-4" onClick={() => send({ type: "toggleTimer" })} aria-label={v.phase === "QUESTION_PAUSED" ? tr("Hervatten") : tr("Pauzeren")}>
              {remaining !== null ? `${Math.ceil(remaining / 1000)}s` : "∞"}
            </Button>
          )}
          <NextButton className="flex-1" />
        </div>
      </div>
    </section>
  );
}

export function NextButton({ className }: { className?: string }) {
  const te = useTE();
  const { v, send } = useLive();
  const n = v.host.next;
  if (n.action === "none" || n.label === "—") return null;
  return (
    <Button variant="primary" size="xl" className={cn("min-w-0", className)} onClick={() => send({ type: "next" })} kbd="→">
      <span className="truncate">{te(n.label)}</span>
      <ArrowRight className="size-5 shrink-0" />
    </Button>
  );
}

function screenTitle(v: ReturnType<typeof useLive>["v"], tr: (s: string, x?: Record<string, string | number>) => string) {
  switch (v.phase) {
    case "LOBBY":
      return v.title;
    case "QUIZ_INTRO":
      return v.title;
    case "TEAMS_PARADE":
      return tr("De teams");
    case "ROUND_INTRO":
      return v.round ? `${tr("Ronde {n}", { n: v.round.number })}: ${v.round.title}` : tr("Ronde");
    case "ROUND_END":
      return v.round ? `${tr("Rondeklassement")} ${v.round.title}` : tr("Rondeklassement");
    case "ADJES":
      return v.adjes ? `${tr("De Adjes-afrekening")}: ${tr(["Intro", "Rondeverliezers", "Winnaars kiezen", "Afrekening"][v.adjes.step] ?? "")}` : tr("De Adjes-afrekening");
    case "LEADERBOARD":
      return v.leaderboardHidden ? tr("Geheime tussenstand") : tr("Algemene tussenstand");
    case "BREAK":
      return tr("Pauze");
    case "WHEEL":
      return tr("Rad van fortuin");
    case "FINAL_INTRO":
      return tr("De einduitslag");
    case "FINAL_PODIUM":
      return tr("Podium");
    case "FINISHED":
      return tr("Einduitslag");
    case "WRAPPED":
      return "Quiz Wrapped";
    default:
      return v.title;
  }
}

function screenSub(v: ReturnType<typeof useLive>["v"], tr: (s: string, x?: Record<string, string | number>) => string) {
  switch (v.phase) {
    case "LOBBY":
      return tr("{n} aangemeld · code {c}", { n: v.teams.length, c: v.code });
    case "BREAK":
      return v.breakInfo?.message ?? "";
    case "FINAL_PODIUM":
      return tr("Stap {a} van {b}", { a: v.podiumStep, b: v.host.state.podiumSteps });
    case "WRAPPED":
      return tr("Dia {n}", { n: v.wrappedSlide + 1 });
    default:
      return "";
  }
}
