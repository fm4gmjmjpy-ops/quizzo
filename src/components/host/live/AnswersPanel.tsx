"use client";

import { useMemo, useState } from "react";
import { Check, Clock3, Eye, HelpCircle, Plus, Star, X } from "lucide-react";
import { Badge, Button, Panel, Segmented, cn } from "@/components/ui";
import { useLive } from "./ctx";
import { useT, useTE } from "@/components/i18n";

type Status = "correct" | "incorrect" | "partial" | "review" | "none";
const STATUS: Record<Status, { label: string; tone: "good" | "bad" | "warn" | "neutral" | "cyan" }> = {
  correct: { label: "Goed", tone: "good" },
  incorrect: { label: "Fout", tone: "bad" },
  partial: { label: "Deels", tone: "cyan" },
  review: { label: "Beoordelen", tone: "warn" },
  none: { label: "—", tone: "neutral" },
};

export function AnswersPanel() {
  const tr = useT();
  const te = useTE();
  const { v, send } = useLive();
  const h = v.host;
  const q = h.question;
  const [view, setView] = useState<"groups" | "list">("groups");
  const [filter, setFilter] = useState<"all" | "review">("all");
  const answered = new Set(h.answers.map((a) => a.teamId));
  const missing = h.teams.filter((t) => t.eligible && !answered.has(t.id));
  const pendingHere = h.answers.filter((a) => a.status === "review").length;
  const otherPending = h.pending.filter((p) => p.questionId !== q?.id);
  const revealed = !!q && h.state.revealed.includes(q.id);
  const canShowOnScreen = revealed && (v.phase === "ANSWER_REVEAL" || v.phase === "ANSWER_DISTRIBUTION");

  const judge = (answerIds: string[], result: "correct" | "incorrect" | "partial" | "reset", score?: number) => send({ type: "judge", answerIds, result, score }, { quiet: true });

  const groups = useMemo(() => (filter === "review" ? h.groups.filter((g) => g.status === "review") : h.groups), [h.groups, filter]);
  const list = useMemo(() => {
    const l = filter === "review" ? h.answers.filter((a) => a.status === "review") : h.answers;
    return q?.type === "estimate" ? [...l].sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity)) : l;
  }, [h.answers, filter, q?.type]);

  if (!q && !h.pending.length) return null;

  return (
    <div className="space-y-4">
      {q && (
        <Panel
          title={
            <span className="flex items-center gap-2">
              {tr("Antwoorden")} <span className="font-normal text-muted">{h.answers.length}/{h.teams.filter((t) => t.eligible).length}</span>
              {pendingHere > 0 && <Badge tone="warn">{pendingHere} {tr("te beoordelen")}</Badge>}
            </span>
          }
          actions={
            <>
              <Segmented value={filter} onChange={setFilter} options={[{ value: "all", label: tr("Alles") }, { value: "review", label: tr("Te beoordelen") }]} className="[&_button]:px-2 [&_button]:py-1 [&_button]:text-xs" />
              <Segmented value={view} onChange={setView} options={[{ value: "groups", label: tr("Gegroepeerd") }, { value: "list", label: tr("Per team") }]} className="hidden [&_button]:px-2 [&_button]:py-1 [&_button]:text-xs sm:inline-flex" />
            </>
          }
        >
          {h.answers.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted">{["QUESTION_PREVIEW", "ROUND_INTRO", "COUNTDOWN"].includes(v.phase) ? tr("Nog geen antwoorden: de vraag is nog niet geopend.") : tr("Nog geen antwoorden binnen.")}</p>
          ) : view === "groups" && q.type !== "estimate" ? (
            <ul className="divide-y divide-line">
              {groups.map((g) => {
                const st = STATUS[(g.status as Status) ?? "none"];
                return (
                  <li key={g.key} className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5", g.status === "review" && "bg-gold/5")}>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="break-words font-semibold">{g.text || <i className="text-muted">{tr("leeg")}</i>}</span>
                        <Badge tone={st.tone}>{tr(st.label)}</Badge>
                        <span className="text-xs text-muted">{g.answerIds.length}×</span>
                      </div>
                      <p className="truncate text-xs text-muted" title={g.teams.join(", ")}>
                        {g.teams.join(", ")}
                      </p>
                      {g.hint && <p className="text-xs text-gold">{tr("Lijkt op:")} {g.hint}</p>}
                    </div>
                    <JudgeButtons
                      status={g.status as Status}
                      partial={q.partial}
                      count={g.answerIds.length}
                      onJudge={(r, s) => judge(g.answerIds, r, s)}
                      onVariant={q.type === "open" && g.status !== "correct" && g.text ? () => send({ type: "addVariant", questionId: q.id, text: g.text }) : undefined}
                    />
                  </li>
                );
              })}
            </ul>
          ) : (
            <ul className="divide-y divide-line">
              {list.map((a) => {
                const st = STATUS[(a.status as Status) ?? "none"];
                return (
                  <li key={a.id} className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5", a.status === "review" && "bg-gold/5", h.state.highlightAnswerId === a.id && "ring-2 ring-inset ring-pink")}>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold">{a.teamName}</span>
                        <Badge tone={st.tone}>{tr(st.label)}</Badge>
                        {a.points !== 0 && <span className="text-xs font-semibold tabular-nums text-good">{a.points > 0 ? "+" : ""}{a.points}</span>}
                        {a.wager !== null && <Badge tone="gold">{tr("inzet")} {a.wager}</Badge>}
                        {a.manual && <span className="text-[11px] text-muted">{tr("handmatig")}</span>}
                      </div>
                      <p className="break-words">{a.text || <i className="text-muted">{tr("leeg")}</i>}</p>
                      <p className="flex items-center gap-2 text-[11px] text-muted">
                        {a.responseMs !== null && (
                          <span className="inline-flex items-center gap-0.5">
                            <Clock3 className="size-3" /> {(a.responseMs / 1000).toFixed(1)} s
                          </span>
                        )}
                        {a.distance !== null && <span>{tr("afstand")} {a.distance.toLocaleString("nl-NL")}</span>}
                        {a.reasons.length > 0 && <span>{a.reasons.join(" · ")}</span>}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => send({ type: "funny", answerId: a.id, funny: !a.funny })}
                        className={cn("grid size-8 place-items-center rounded-lg", a.funny ? "text-gold" : "text-muted hover:text-fg")}
                        title={a.funny ? tr("Niet meer bewaren als grappig") : tr("Bewaren als grappig antwoord")}
                        aria-pressed={a.funny}
                      >
                        <Star className={cn("size-4", a.funny && "fill-gold")} />
                      </button>
                      {canShowOnScreen && (
                        <button onClick={() => send({ type: "highlight", answerId: h.state.highlightAnswerId === a.id ? null : a.id })} className="grid size-8 place-items-center rounded-lg text-muted hover:text-fg" title={tr("Uitlichten op het grote scherm")}>
                          <Eye className="size-4" />
                        </button>
                      )}
                      {q.type !== "estimate" && <JudgeButtons status={a.status as Status} partial={q.partial} count={1} onJudge={(r, s) => judge([a.id], r, s)} compact />}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {missing.length > 0 && h.answers.length > 0 && (
            <p className="border-t border-line px-4 py-2 text-xs text-muted">
              {tr("Nog geen antwoord:")} {missing.map((t) => t.name).join(", ")}
            </p>
          )}
        </Panel>
      )}

      {otherPending.length > 0 && (
        <Panel title={<span className="flex items-center gap-2">{tr("Nog te beoordelen bij andere vragen")} <Badge tone="warn">{otherPending.length}</Badge></span>}>
          <ul className="divide-y divide-line">
            {otherPending.map((p) => (
              <li key={p.answerId} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs text-muted">{p.questionText}</p>
                  <p className="font-semibold">
                    {p.answerText} <span className="font-normal text-muted">— {p.teamName}</span>
                  </p>
                  <p className="text-xs text-good">{tr("Correct:")} {p.solutionText}</p>
                </div>
                <JudgeButtons status="review" partial={p.partialAllowed} count={1} onJudge={(r, s) => judge([p.answerId], r, s)} compact />
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}

function JudgeButtons({
  status,
  partial,
  count,
  onJudge,
  onVariant,
  compact,
}: {
  status: Status;
  partial: boolean;
  count: number;
  onJudge: (r: "correct" | "incorrect" | "partial" | "reset", score?: number) => void;
  onVariant?: () => void;
  compact?: boolean;
}) {
  const tr = useT();
  const te = useTE();
  const suffix = count > 1 && !compact ? ` (${count})` : "";
  return (
    <div className="flex items-center gap-1">
      <Button size="sm" variant={status === "correct" ? "good" : "secondary"} onClick={() => onJudge("correct")} aria-label={`Goedkeuren${suffix}`} title={tr("Goedkeuren")} icon={<Check className="size-4" />}>
        {!compact && <span className="hidden sm:inline">{tr("Goed")}{suffix}</span>}
      </Button>
      {partial && (
        <Button size="sm" variant={status === "partial" ? "cyan" : "secondary"} onClick={() => onJudge("partial", 0.5)} title={tr("Half punt")} aria-label={tr("Half goed")}>
          ½
        </Button>
      )}
      <Button size="sm" variant={status === "incorrect" ? "danger" : "secondary"} onClick={() => onJudge("incorrect")} aria-label={`Afkeuren${suffix}`} title={tr("Afkeuren")} icon={<X className="size-4" />}>
        {!compact && <span className="hidden sm:inline">{tr("Fout")}</span>}
      </Button>
      {onVariant && (
        <Button size="sm" variant="ghost" onClick={onVariant} title={tr("Als goed antwoord toevoegen: ook toekomstige gelijke antwoorden worden goedgekeurd")} aria-label={tr("Als variant toevoegen")} icon={<Plus className="size-4" />}>
          <span className="hidden xl:inline">{tr("Variant")}</span>
        </Button>
      )}
      {status !== "review" && status !== "none" && (
        <button onClick={() => onJudge("reset")} className="grid size-8 place-items-center rounded-lg text-muted hover:text-fg" title={tr("Terug naar automatische beoordeling")} aria-label={tr("Beoordeling herstellen")}>
          <HelpCircle className="size-4" />
        </button>
      )}
    </div>
  );
}
