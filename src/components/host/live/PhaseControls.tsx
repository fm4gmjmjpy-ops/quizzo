"use client";

import { useState, type ReactNode } from "react";
import {
  BarChart3,
  Ban,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Crown,
  Eye,
  EyeOff,
  Lightbulb,
  ListOrdered,
  Lock,
  LockOpen,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  SkipForward,
  Sparkles,
  Square,
  Timer,
  Trophy,
  Undo,
  Users,
  X,
} from "lucide-react";
import { Badge, Button, Field, Input, Modal, Toggle, cn } from "@/components/ui";
import { WRAPPED_KEYS } from "@/shared/game";
import { useLive } from "./ctx";
import { ChallengeControls } from "./ChallengeControls";
import { AdjesControls } from "./AdjesControls";
import { useT, useTE } from "@/components/i18n";

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-muted">{title}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function PhaseControls() {
  const tr = useT();
  const te = useTE();
  const { v, send } = useLive();
  const h = v.host;
  const p = v.phase;
  const q = h.question;
  const [breakOpen, setBreakOpen] = useState(false);
  const [eligibleOpen, setEligibleOpen] = useState(false);
  const [wrappedOpen, setWrappedOpen] = useState(false);
  const hasMedia = !!(v.question?.audio || v.question?.video);
  const isActive = p === "QUESTION_ACTIVE" || p === "QUESTION_PAUSED";
  const isClosed = p === "QUESTION_CLOSED" || p === "REVIEW";
  const isRevealed = p === "ANSWER_REVEAL" || p === "ANSWER_DISTRIBUTION";
  const wrappedSlides = v.wrapped ? v.wrapped.stats.length + 3 : 0;

  const groups: ReactNode[] = [];

  if (p === "LOBBY") {
    groups.push(
      <Group key="lobby" title={tr("Aanmelden")}>
        <Button onClick={() => send({ type: "lock", locked: !v.locked })} icon={v.locked ? <Lock className="size-4" /> : <LockOpen className="size-4" />} variant={v.locked ? "danger" : "secondary"}>
          {v.locked ? tr("Aanmelden gesloten") : tr("Aanmelden sluiten")}
        </Button>
      </Group>,
    );
  }

  if (p === "QUESTION_PREVIEW" || p === "ROUND_INTRO") {
    groups.push(
      <Group key="pre" title={tr("Voor de vraag")}>
        {p === "QUESTION_PREVIEW" && (
          <Button variant="cyan" size="lg" onClick={() => send({ type: "startTimer" })} icon={<Timer className="size-4" />} kbd="spatie">
            {v.timer.durationMs === null ? tr("Antwoorden openen") : tr("Timer starten")}
          </Button>
        )}
        {p === "QUESTION_PREVIEW" && (
          <Button onClick={() => setEligibleOpen(true)} icon={<Users className="size-4" />}>
            {v.eligibleTeams ? `Alleen ${v.eligibleTeams.length} teams` : tr("Head-to-head")}
          </Button>
        )}
        {p === "QUESTION_PREVIEW" && (
          <Button onClick={() => send({ type: "skip" }, { confirm: { title: tr("Vraag overslaan?"), message: tr("De vraag telt niet mee. Je kunt hem later via het overzicht alsnog spelen."), confirmLabel: tr("Overslaan") } })} icon={<SkipForward className="size-4" />}>
            {tr("Overslaan")}
          </Button>
        )}
      </Group>,
    );
  }

  if (isActive) {
    groups.push(
      <Group key="timer" title={tr("Timer")}>
        <Button variant="cyan" size="lg" onClick={() => send({ type: "toggleTimer" })} icon={p === "QUESTION_PAUSED" ? <Play className="size-4" /> : <Pause className="size-4" />} kbd="spatie">
          {p === "QUESTION_PAUSED" ? tr("Hervatten") : tr("Pauzeren")}
        </Button>
        {v.timer.durationMs !== null && (
          <>
            <Button onClick={() => send({ type: "addTime", seconds: 5 })}>+5 s</Button>
            <Button onClick={() => send({ type: "addTime", seconds: 10 })}>+10 s</Button>
          </>
        )}
        <Button variant="danger" onClick={() => send({ type: "close" })} icon={<Square className="size-4" />}>
          {tr("Antwoorden sluiten")}
        </Button>
      </Group>,
    );
  }

  if (p === "ADJES") groups.push(<AdjesControls key="adjes" />);
  if (p === "ROUND_END" && h.settings.mechanics.adjes) {
    groups.push(
      <Group key="adjes-start" title={tr("De Adjes-afrekening")}>
        <Button variant="primary" onClick={() => send({ type: "adjes", op: "start" })} icon={<Sparkles className="size-4" />}>
          {tr("Afrekening starten")}
        </Button>
        <Button onClick={() => send({ type: "adjes", op: "skip" })} icon={<SkipForward className="size-4" />}>
          {tr("Overslaan deze ronde")}
        </Button>
      </Group>,
    );
  }

  if (q?.type === "challenge" && (p === "QUESTION_PREVIEW" || isActive || isClosed || isRevealed)) {
    groups.push(<ChallengeControls key="challenge" />);
  }

  if ((p === "QUESTION_PREVIEW" || isActive || isClosed || isRevealed) && hasMedia) {
    groups.push(
      <Group key="media" title={v.question?.video ? tr("Video") : tr("Audio")}>
        <Button onClick={() => send({ type: "media", action: "play" })} icon={<Play className="size-4" />}>
          {tr("Afspelen")}
        </Button>
        <Button onClick={() => send({ type: "media", action: "pause" })} icon={<Pause className="size-4" />}>
          {tr("Pauze")}
        </Button>
        <Button onClick={() => send({ type: "media", action: "restart" })} icon={<RotateCcw className="size-4" />}>
          {tr("Opnieuw")}
        </Button>
        {v.question?.clip?.revealStart != null && (
          <Button onClick={() => send({ type: "media", action: "play", segment: "reveal" })} icon={<Eye className="size-4" />}>
            {tr("Onthulfragment")}
          </Button>
        )}
      </Group>,
    );
  }

  if (v.question && v.question.hintCount > 0 && (p === "QUESTION_PREVIEW" || isActive)) {
    groups.push(
      <Group key="hint" title={tr("Hints")}>
        <Button onClick={() => send({ type: "hint" })} disabled={v.question.hints.length >= v.question.hintCount} icon={<Lightbulb className="size-4" />}>
          {tr("Volgende hint (")}{v.question.hints.length}/{v.question.hintCount})
        </Button>
      </Group>,
    );
  }

  if (isClosed && q) {
    groups.push(
      <Group key="closed" title={tr("Na het sluiten")}>
        <Button variant="gold" size="lg" onClick={() => send({ type: "reveal" })} icon={<Eye className="size-4" />} kbd="R">
          {tr("Antwoord onthullen")}
        </Button>
        <Button onClick={() => send({ type: "reopen", seconds: 15 })} icon={<RefreshCw className="size-4" />}>
          {tr("Heropenen (+15 s)")}
        </Button>
      </Group>,
    );
  }

  if (isRevealed && q) {
    const canStep = q.type === "mc" && v.question && v.question.options.length > 2 && v.revealStep < v.question.options.length - 1;
    groups.push(
      <Group key="rev" title={tr("Onthulling")}>
        {["mc", "truefalse", "higherlower"].includes(q.type) && (
          <Button onClick={() => send({ type: "distribution" })} icon={<BarChart3 className="size-4" />} variant={p === "ANSWER_DISTRIBUTION" ? "primary" : "secondary"}>
            {tr("Verdeling")}
          </Button>
        )}
        {["open", "list", "number", "estimate"].includes(q.type) && (
          <Button onClick={() => send({ type: "openAnswers" })} icon={h.state.showOpenAnswers ? <EyeOff className="size-4" /> : <Eye className="size-4" />}>
            {h.state.showOpenAnswers ? tr("Antwoorden verbergen") : tr("Alle antwoorden tonen")}
          </Button>
        )}
        {canStep && (
          <Button onClick={() => send({ type: "revealStep" })} icon={<X className="size-4" />}>
            {tr("Fout antwoord wegstrepen")}
          </Button>
        )}
        {h.state.highlightAnswerId && (
          <Button onClick={() => send({ type: "highlight", answerId: null })} icon={<EyeOff className="size-4" />}>
            {tr("Uitgelicht antwoord verbergen")}
          </Button>
        )}
      </Group>,
    );
  }

  if (q && (isClosed || isRevealed)) {
    groups.push(
      <Group key="fix" title={tr("Corrigeren")}>
        <Button onClick={() => send({ type: "replay" }, { confirm: { title: tr("Vraag opnieuw spelen?"), message: tr("Alle teams krijgen een nieuwe poging. De vorige antwoorden tellen niet meer mee."), confirmLabel: tr("Opnieuw spelen") } })} icon={<Undo className="size-4" />}>
          {tr("Opnieuw spelen")}
        </Button>
        <Button
          variant={h.state.invalidated.includes(q.id) ? "danger" : "secondary"}
          onClick={() =>
            send(
              { type: "invalidate", questionId: q.id, invalid: !h.state.invalidated.includes(q.id) },
              h.state.invalidated.includes(q.id) ? undefined : { confirm: { title: tr("Vraag ongeldig verklaren?"), message: tr("Niemand krijgt punten voor deze vraag. De scores worden direct herberekend."), confirmLabel: tr("Ongeldig verklaren"), danger: true } },
            )
          }
          icon={<Ban className="size-4" />}
        >
          {h.state.invalidated.includes(q.id) ? tr("Weer laten meetellen") : tr("Ongeldig verklaren")}
        </Button>
      </Group>,
    );
  }

  if (p === "LEADERBOARD") {
    groups.push(
      <Group key="lb" title={tr("Tussenstand")}>
        {(["top5", "top10", "all"] as const).map((m) => (
          <Button key={m} variant={v.leaderboardMode.mode === m ? "primary" : "secondary"} onClick={() => send({ type: "leaderboard", mode: m, page: 0 })}>
            {m === "top5" ? tr("Top 5") : m === "top10" ? tr("Top 10") : tr("Iedereen")}
          </Button>
        ))}
        {v.leaderboardMode.mode === "all" && (
          <>
            <Button onClick={() => send({ type: "leaderboard", page: Math.max(0, v.leaderboardMode.page - 1) })} icon={<ChevronLeft className="size-4" />} aria-label={tr("Vorige pagina")} />
            <Button onClick={() => send({ type: "leaderboard", page: v.leaderboardMode.page + 1 })} icon={<ChevronRight className="size-4" />} aria-label={tr("Volgende pagina")} />
          </>
        )}
        <Button onClick={() => send({ type: "back" })} kbd="Esc">
          {tr("Sluiten")}
        </Button>
      </Group>,
    );
  }

  if (p === "BREAK" || p === "WHEEL") {
    groups.push(
      <Group key="ov" title={p === "BREAK" ? tr("Pauze") : tr("Rad van fortuin")}>
        {p === "WHEEL" && (
          <Button variant="gold" onClick={() => send({ type: "wheel" })} icon={<RefreshCw className="size-4" />}>
            {tr("Nog een keer draaien")}
          </Button>
        )}
        {p === "BREAK" && (
          <Button onClick={() => setBreakOpen(true)} icon={<Coffee className="size-4" />}>
            {tr("Pauze aanpassen")}
          </Button>
        )}
        <Button onClick={() => send({ type: "back" })} kbd="Esc">
          {tr("Terug naar de quiz")}
        </Button>
      </Group>,
    );
  }

  if (p === "FINAL_INTRO" || p === "FINAL_PODIUM") {
    const steps = h.state.podiumSteps;
    groups.push(
      <Group key="fin" title={tr("Finale")}>
        {v.podiumStep < steps && (
          <Button variant="gold" size="lg" onClick={() => send({ type: "podiumNext" })} icon={<Trophy className="size-4" />}>
            {podiumLabel(v.podiumStep, steps, tr)}
          </Button>
        )}
        <Button onClick={() => send({ type: "finish" })} icon={<Crown className="size-4" />}>
          {tr("Quiz afronden")}
        </Button>
      </Group>,
    );
  }

  if (p === "FINISHED" || p === "WRAPPED") {
    groups.push(
      <Group key="wr" title={tr("Quiz Wrapped")}>
        {p === "FINISHED" ? (
          <Button variant="primary" size="lg" onClick={() => send({ type: "wrapped", slide: 0 })} icon={<Sparkles className="size-4" />}>
            {tr("Quiz Wrapped tonen")}
          </Button>
        ) : (
          <>
            <Button onClick={() => send({ type: "wrapped", slide: Math.max(0, v.wrappedSlide - 1) })} icon={<ChevronLeft className="size-4" />}>
              {tr("Vorige")}
            </Button>
            <Badge>
              {v.wrappedSlide + 1} / {wrappedSlides || "…"}
            </Badge>
            <Button variant="primary" onClick={() => send({ type: "wrapped", slide: Math.min(Math.max(0, wrappedSlides - 1), v.wrappedSlide + 1) })} icon={<ChevronRight className="size-4" />}>
              {tr("Volgende")}
            </Button>
          </>
        )}
        <Button onClick={() => setWrappedOpen(true)} icon={<ListOrdered className="size-4" />}>
          {tr("Statistieken kiezen")}
        </Button>
        <a href={`/host/results/${h.sessionId}`} className="inline-flex h-10 items-center gap-2 rounded-xl px-4 text-[15px] font-semibold ring-1 ring-line hover:bg-panel-2">
          <BarChart3 className="size-4" /> {tr("Uitslag en export")}
        </a>
      </Group>,
    );
  }

  if (h.buzzer.length > 0 && q?.type === "buzzer") {
    groups.push(
      <Group key="buzz" title={tr("Buzzer — eerste druk wint")}>
        <div className="w-full space-y-1.5">
          {h.buzzer.map((b, i) => (
            <div key={b.teamId} className={cn("flex items-center gap-2 rounded-xl px-3 py-2 ring-1", b.result === "correct" ? "bg-good/10 ring-good/40" : b.result === "incorrect" ? "bg-bad/10 ring-bad/30" : "ring-line")}>
              <span className="w-6 text-sm font-bold text-muted">{i + 1}</span>
              <span className="flex-1 font-semibold">{b.name}</span>
              <span className="text-xs tabular-nums text-muted">+{Math.max(0, b.adjustedAt - h.buzzer[0].adjustedAt)} {tr("ms")}</span>
              <Button size="sm" variant="good" onClick={() => send({ type: "buzzerJudge", teamId: b.teamId, correct: true })}>
                {tr("Goed")}
              </Button>
              <Button size="sm" variant="danger" onClick={() => send({ type: "buzzerJudge", teamId: b.teamId, correct: false })}>
                {tr("Fout")}
              </Button>
            </div>
          ))}
          <Button size="sm" onClick={() => send({ type: "buzzerReset" }, { confirm: { title: tr("Buzzer resetten?"), message: tr("Alle drukken worden gewist en de buzzer gaat weer open."), confirmLabel: tr("Resetten") } })}>
            {tr("Buzzer resetten")}
          </Button>
        </div>
      </Group>,
    );
  }

  if (h.wager && (p === "QUESTION_PREVIEW" || isActive)) {
    const set = h.wager.filter((w) => w.wager !== null).length;
    groups.push(
      <Group key="wager" title={`${tr("Inzetten")} (${set}/${h.wager.length})`}>
        <div className="flex flex-wrap gap-1.5 text-sm">
          {h.wager.map((w) => (
            <Badge key={w.teamId} tone={w.wager === null ? "neutral" : "gold"}>
              {w.name}: {w.wager ?? "—"}
            </Badge>
          ))}
        </div>
      </Group>,
    );
  }

  return (
    <section className="rounded-2xl bg-panel p-4 ring-1 ring-line">
      {groups.length ? <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3 [&>*:only-child]:sm:col-span-2">{groups}</div> : <p className="text-sm text-muted">{tr("Gebruik ‘")}{te(h.next.label)}{tr("’ om verder te gaan.")}</p>}
      {v.settings.edition === "bologna" && <MidnightControls />}
      <QuickActions onBreak={() => setBreakOpen(true)} />
      <BreakModal open={breakOpen} onClose={() => setBreakOpen(false)} />
      <EligibleModal open={eligibleOpen} onClose={() => setEligibleOpen(false)} />
      <WrappedModal open={wrappedOpen} onClose={() => setWrappedOpen(false)} />
    </section>
  );
}

function podiumLabel(step: number, steps: number, tr: (s: string, v?: Record<string, string | number>) => string) {
  const places = steps - 1;
  if (step >= places) return tr("Volledige ranglijst tonen");
  const place = places - step;
  return place === 1 ? tr("Winnaar onthullen") : tr("{n}e plaats onthullen", { n: place });
}

function QuickActions({ onBreak }: { onBreak: () => void }) {
  const tr = useT();
  const te = useTE();
  const { v, send } = useLive();
  const p = v.phase;
  const midQuestion = ["QUESTION_ACTIVE", "QUESTION_PAUSED", "COUNTDOWN"].includes(p);
  const done = ["FINAL_INTRO", "FINAL_PODIUM", "FINISHED", "WRAPPED"].includes(p);
  if (done || p === "LOBBY") return null;
  return (
    <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
      <Button size="sm" variant="ghost" onClick={() => send({ type: "prev" }, { confirm: { title: tr("Terug naar de vorige vraag?"), message: tr("Antwoorden en beoordelingen blijven bewaard."), confirmLabel: tr("Terug") } })} icon={<ChevronLeft className="size-4" />} kbd="←">
        {tr("Vorige vraag")}
      </Button>
      {p !== "LEADERBOARD" && (
        <Button size="sm" variant="ghost" disabled={midQuestion} onClick={() => send({ type: "leaderboard" })} icon={<BarChart3 className="size-4" />} kbd="S">
          {tr("Tussenstand")}
        </Button>
      )}
      {p !== "BREAK" && (
        <Button size="sm" variant="ghost" disabled={midQuestion} onClick={onBreak} icon={<Coffee className="size-4" />}>
          {tr("Pauze")}
        </Button>
      )}
      {v.settings.mechanics.wheel && p !== "WHEEL" && (
        <Button size="sm" variant="ghost" disabled={midQuestion} onClick={() => send({ type: "wheel" })} icon={<RefreshCw className="size-4" />}>
          {tr("Rad draaien")}
        </Button>
      )}
      <Button size="sm" variant="ghost" onClick={() => send({ type: "reactions", on: !v.reactionsEnabled })} icon={v.reactionsEnabled ? <EyeOff className="size-4" /> : <Eye className="size-4" />}>
        {v.reactionsEnabled ? tr("Reacties uit") : tr("Reacties aan")}
      </Button>
      <span className="flex-1" />
      <Button
        size="sm"
        variant="ghost"
        className="text-gold"
        disabled={midQuestion}
        onClick={() => send({ type: "final" }, { confirm: { title: tr("Direct naar de finale?"), message: tr("Alle gesloten vragen worden meegeteld en de rest van de quiz wordt overgeslagen."), confirmLabel: tr("Naar de finale") } })}
        icon={<Trophy className="size-4" />}
      >
        {tr("Naar finale")}
      </Button>
    </div>
  );
}

function BreakModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const tr = useT();
  const te = useTE();
  const { v, send } = useLive();
  const [minutes, setMinutes] = useState(String(v.host.settings.breakMinutes));
  const [message, setMessage] = useState(v.host.settings.breakMessage);
  const [qr, setQr] = useState(true);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={tr("Pauze")}
      footer={
        <>
          <Button onClick={onClose}>{tr("Annuleren")}</Button>
          <Button
            variant="primary"
            onClick={async () => {
              const r = await send({ type: "break", minutes: Number(minutes) || null, message, showQr: qr });
              if (r) onClose();
            }}
          >
            {v.phase === "BREAK" ? tr("Bijwerken") : tr("Pauze starten")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label={tr("Duur in minuten")} hint={tr("Leeg = zonder aftelklok.")}>
          <Input type="number" min={1} max={120} value={minutes} onChange={(e) => setMinutes(e.target.value)} className="w-28" />
        </Field>
        <Field label={tr("Tekst op het scherm")}>
          <Input value={message} maxLength={200} onChange={(e) => setMessage(e.target.value)} />
        </Field>
        <Toggle checked={qr} onChange={setQr} label={tr("QR-code tonen")} hint={tr("Zodat nieuwe teams kunnen aansluiten tijdens de pauze.")} />
      </div>
    </Modal>
  );
}

function EligibleModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const tr = useT();
  const te = useTE();
  const { v, send } = useLive();
  const [sel, setSel] = useState<string[]>(v.eligibleTeams ?? []);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={tr("Head-to-head")}
      footer={
        <>
          {v.eligibleTeams && (
            <Button
              onClick={async () => {
                if (await send({ type: "eligible", teamIds: null })) onClose();
              }}
            >
              {tr("Iedereen laten antwoorden")}
            </Button>
          )}
          <Button
            variant="primary"
            disabled={sel.length < 1}
            onClick={async () => {
              if (await send({ type: "eligible", teamIds: sel })) onClose();
            }}
          >
            {tr("Alleen deze")} {sel.length} {tr("teams")}
          </Button>
        </>
      }
    >
      <p className="mb-3 text-sm text-muted">{tr("Kies welke teams deze vraag mogen beantwoorden. De rest kijkt mee.")}</p>
      <div className="grid max-h-[50vh] gap-1.5 overflow-auto sm:grid-cols-2">
        {v.host.teams.map((t) => (
          <label key={t.id} className={cn("flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 ring-1", sel.includes(t.id) ? "bg-volt/15 ring-volt" : "ring-line")}>
            <input type="checkbox" checked={sel.includes(t.id)} onChange={(e) => setSel(e.target.checked ? [...sel, t.id] : sel.filter((x) => x !== t.id))} className="accent-[var(--color-volt)]" />
            <span className="flex-1 truncate font-medium">{t.name}</span>
            <span className="text-xs tabular-nums text-muted">{t.total} {tr("pt")}</span>
          </label>
        ))}
      </div>
    </Modal>
  );
}

function WrappedModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const tr = useT();
  const te = useTE();
  const { v, send } = useLive();
  const current = v.host.state.wrappedConfig;
  const [sel, setSel] = useState<string[]>(current ?? WRAPPED_KEYS.map((k) => k.key));
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={tr("Welke statistieken toon je?")}
      footer={
        <Button
          variant="primary"
          onClick={async () => {
            if (await send({ type: "wrappedConfig", keys: sel })) onClose();
          }}
        >
          {tr("Opslaan")}
        </Button>
      }
    >
      <p className="mb-3 text-sm text-muted">{tr("Statistieken zonder gegevens (bijvoorbeeld zonder schattingsvragen) worden automatisch overgeslagen.")}</p>
      <div className="grid gap-1.5 sm:grid-cols-2">
        {WRAPPED_KEYS.map((k) => (
          <label key={k.key} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-panel-2">
            <input type="checkbox" checked={sel.includes(k.key)} onChange={(e) => setSel(e.target.checked ? [...sel, k.key] : sel.filter((x) => x !== k.key))} className="accent-[var(--color-volt)]" />
            <span className="text-sm">{k.title}</span>
          </label>
        ))}
      </div>
    </Modal>
  );
}

/** Bologna: middernachtviering (los van het spel; de quiz loopt daarna gewoon door) */
function MidnightControls() {
  const { v, send } = useLive();
  const on = !!v.midnight;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-gold/10 px-3 py-2 ring-1 ring-gold/30" data-testid="midnight-controls">
      <span className="mr-1 text-sm font-bold">🎆 Midnight</span>
      {on ? (
        <Button size="sm" variant="secondary" onClick={() => send({ type: "midnight", op: "stop" })}>
          Back to the quiz
        </Button>
      ) : (
        <Button
          size="sm"
          variant="primary"
          onClick={() => send({ type: "midnight", op: "start" }, { confirm: { title: "Start the midnight countdown?", message: "The big screen counts down from 10 and celebrates 2027. The quiz keeps its progress; press 'Back to the quiz' afterwards.", confirmLabel: "Start countdown" } })}
        >
          Start midnight countdown
        </Button>
      )}
      <Button size="sm" variant="ghost" onClick={() => send({ type: "midnight", op: "clock" })}>
        {v.midnightClock ? "Hide midnight clock" : "Show midnight clock"}
      </Button>
    </div>
  );
}
