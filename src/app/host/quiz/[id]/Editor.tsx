"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDashed,
  Clock,
  Cloud,
  CloudOff,
  Copy,
  Download,
  Eye,
  EyeOff,
  FlaskConical,
  GripVertical,
  ListChecks,
  Loader2,
  Play,
  Plus,
  Settings2,
  Trash2,
  Upload,
} from "lucide-react";
import { HostShell } from "@/components/host/HostShell";
import { QuestionForm } from "@/components/host/QuestionForm";
import { RoundForm, SettingsForm } from "@/components/host/SettingsForm";
import { StagePreview } from "@/components/host/StagePreview";
import { addMinutes, estimateDuration, fmtDuration, mediaSrc, previewReveal, previewTimer, toPublicQuestion, toPublicRound } from "@/components/host/preview";
import { QuestionStage } from "@/components/display/QuestionStage";
import { ImportModal } from "../../Dashboard";
import { Badge, Button, Modal, Segmented, cn, useConfirm, useToast } from "@/components/ui";
import { api } from "@/lib/api";
import {
  QUESTION_TYPES,
  QUESTION_TYPE_HELP,
  QUESTION_TYPE_LABELS,
  ROUND_COLORS,
  effectiveTime,
  makeQuestion,
  makeRound,
  newId,
  validateQuestion,
  type Question,
  type QuestionType,
  type Quiz,
  type Round,
} from "@/shared/quiz";

type Sel = { kind: "quiz" } | { kind: "check" } | { kind: "round"; id: string } | { kind: "question"; id: string };
type SaveState = "saved" | "dirty" | "saving" | "error";

export default function Editor({ initial }: { initial: Quiz }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [quiz, setQuiz] = useState<Quiz>(initial);
  const [sel, setSel] = useState<Sel>(() => (initial.rounds[0]?.questions[0] ? { kind: "question", id: initial.rounds[0].questions[0].id } : { kind: "quiz" }));
  const [save, setSave] = useState<SaveState>("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [addFor, setAddFor] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [starting, setStarting] = useState(false);

  /* ---------------- autosave ---------------- */
  const latest = useRef(quiz);
  const savingRef = useRef(false);
  const pendingRef = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(async () => {
    if (savingRef.current) {
      pendingRef.current = true;
      return;
    }
    savingRef.current = true;
    setSave("saving");
    try {
      await api(`/api/quizzes/${latest.current.id}`, { method: "PUT", json: latest.current });
      setSaveError(null);
      setSave(pendingRef.current ? "dirty" : "saved");
    } catch (e) {
      setSave("error");
      setSaveError((e as Error).message);
    } finally {
      savingRef.current = false;
      if (pendingRef.current) {
        pendingRef.current = false;
        void flush();
      }
    }
  }, []);

  const update = useCallback(
    (fn: (q: Quiz) => Quiz) => {
      setQuiz((prev) => {
        const next = fn(prev);
        latest.current = next;
        return next;
      });
      setSave("dirty");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), 700);
    },
    [flush],
  );

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (save !== "saved") {
        e.preventDefault();
        void flush();
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [save, flush]);

  // opnieuw proberen na een fout
  useEffect(() => {
    if (save !== "error") return;
    const t = setTimeout(() => void flush(), 5000);
    return () => clearTimeout(t);
  }, [save, flush]);

  /* ---------------- helpers ---------------- */
  const findQ = (id: string) => {
    for (const r of quiz.rounds) {
      const q = r.questions.find((x) => x.id === id);
      if (q) return { q, r };
    }
    return null;
  };
  const updateRound = (id: string, fn: (r: Round) => Round) => update((z) => ({ ...z, rounds: z.rounds.map((r) => (r.id === id ? fn(r) : r)) }));
  const updateQuestion = (q: Question) => update((z) => ({ ...z, rounds: z.rounds.map((r) => ({ ...r, questions: r.questions.map((x) => (x.id === q.id ? q : x)) })) }));

  const addRound = () => {
    const r = makeRound({ title: `Ronde ${quiz.rounds.length + 1}`, color: ROUND_COLORS[quiz.rounds.length % ROUND_COLORS.length] });
    update((z) => ({ ...z, rounds: [...z.rounds, r] }));
    setSel({ kind: "round", id: r.id });
  };
  const addQuestion = (roundId: string, type: QuestionType) => {
    const q = makeQuestion(type);
    updateRound(roundId, (r) => ({ ...r, questions: [...r.questions, q] }));
    setCollapsed((c) => ({ ...c, [roundId]: false }));
    setSel({ kind: "question", id: q.id });
    setAddFor(null);
  };
  const duplicateQuestion = (id: string) => {
    const f = findQ(id);
    if (!f) return;
    const copy: Question = JSON.parse(JSON.stringify(f.q));
    copy.id = newId("q");
    // opties krijgen nieuwe ids (behalve vaste ids van waar/niet waar en hoger/lager)
    if (copy.type === "mc") {
      const map: Record<string, string> = {};
      copy.options = copy.options.map((o) => {
        const nid = newId("o");
        map[o.id] = nid;
        return { ...o, id: nid };
      });
      copy.solution.correct = copy.solution.correct.map((c) => map[c] ?? c);
    }
    updateRound(f.r.id, (r) => {
      const i = r.questions.findIndex((x) => x.id === id);
      const qs = [...r.questions];
      qs.splice(i + 1, 0, copy);
      return { ...r, questions: qs };
    });
    setSel({ kind: "question", id: copy.id });
    toast("Vraag gedupliceerd.", "good");
  };
  const deleteQuestion = async (id: string) => {
    const f = findQ(id);
    if (!f) return;
    const ok = await confirm({ title: "Vraag verwijderen?", message: f.q.text ? `“${f.q.text.slice(0, 120)}”` : undefined, confirmLabel: "Verwijderen", danger: true });
    if (!ok) return;
    const idx = f.r.questions.findIndex((x) => x.id === id);
    updateRound(f.r.id, (r) => ({ ...r, questions: r.questions.filter((x) => x.id !== id) }));
    const neighbour = f.r.questions[idx + 1] ?? f.r.questions[idx - 1];
    setSel(neighbour ? { kind: "question", id: neighbour.id } : { kind: "round", id: f.r.id });
  };
  const deleteRound = async (id: string) => {
    const r = quiz.rounds.find((x) => x.id === id);
    if (!r) return;
    const ok = await confirm({
      title: `“${r.title}” verwijderen?`,
      message: r.questions.length ? `De ronde en de ${r.questions.length} vragen erin worden verwijderd.` : undefined,
      confirmLabel: "Ronde verwijderen",
      danger: true,
    });
    if (!ok) return;
    update((z) => ({ ...z, rounds: z.rounds.filter((x) => x.id !== id) }));
    setSel({ kind: "quiz" });
  };
  const moveQuestion = (qid: string, toRound: string) => {
    const f = findQ(qid);
    if (!f || f.r.id === toRound) return;
    update((z) => ({
      ...z,
      rounds: z.rounds.map((r) => (r.id === f.r.id ? { ...r, questions: r.questions.filter((x) => x.id !== qid) } : r.id === toRound ? { ...r, questions: [...r.questions, f.q] } : r)),
    }));
    setCollapsed((c) => ({ ...c, [toRound]: false }));
    toast(`Vraag verplaatst naar “${quiz.rounds.find((r) => r.id === toRound)?.title}”.`);
  };

  /* ---------------- drag & drop ---------------- */
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const onRoundsDrag = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    update((z) => {
      const from = z.rounds.findIndex((r) => r.id === e.active.id);
      const to = z.rounds.findIndex((r) => r.id === e.over!.id);
      return from < 0 || to < 0 ? z : { ...z, rounds: arrayMove(z.rounds, from, to) };
    });
  };
  const onQuestionsDrag = (roundId: string) => (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    updateRound(roundId, (r) => {
      const from = r.questions.findIndex((q) => q.id === e.active.id);
      const to = r.questions.findIndex((q) => q.id === e.over!.id);
      return from < 0 || to < 0 ? r : { ...r, questions: arrayMove(r.questions, from, to) };
    });
  };

  /* ---------------- checks ---------------- */
  const issues = useMemo(() => {
    const list: { id: string; where: string; text: string }[] = [];
    if (!quiz.rounds.length) list.push({ id: "", where: "Quiz", text: "Voeg minimaal één ronde toe." });
    quiz.rounds.forEach((r, ri) => {
      if (!r.questions.length) list.push({ id: r.id, where: `Ronde ${ri + 1}`, text: "Deze ronde heeft nog geen vragen." });
      r.questions.forEach((q, qi) => validateQuestion(q).forEach((t) => list.push({ id: q.id, where: `Ronde ${ri + 1}, vraag ${qi + 1}`, text: t })));
    });
    if (quiz.settings.mechanics.wheel && quiz.settings.mechanics.wheelItems.filter((x) => x.trim()).length < 2) list.push({ id: "", where: "Instellingen", text: "Het rad van fortuin heeft minimaal twee vakken nodig." });
    return list;
  }, [quiz]);
  const invalidIds = useMemo(() => new Set(issues.map((i) => i.id)), [issues]);
  const duration = estimateDuration(quiz.rounds, quiz.settings);
  const totalQuestions = quiz.rounds.reduce((n, r) => n + r.questions.length, 0);

  /* ---------------- starten ---------------- */
  const startSession = async (test: boolean) => {
    if (save !== "saved") await flush();
    if (!test && issues.length) {
      const ok = await confirm({ title: "De quiz is nog niet compleet", message: `Er ${issues.length === 1 ? "is 1 punt" : `zijn ${issues.length} punten`} die je nog moet nakijken. Toch live starten?`, confirmLabel: "Toch starten" });
      if (!ok) return;
    }
    setStarting(true);
    try {
      const r = await api<{ id: string }>("/api/sessions", { method: "POST", json: { quizId: quiz.id, test } });
      router.push(`/host/live/${r.id}`);
    } catch (e) {
      toast((e as Error).message, "bad");
      setStarting(false);
    }
  };

  const current = sel.kind === "question" ? findQ(sel.id) : null;
  const formRef = useRef<HTMLElement>(null);
  const firstSel = useRef(true);
  useEffect(() => {
    // op een telefoon staat het formulier onder de lijst: spring ernaartoe na een keuze
    if (firstSel.current) { firstSel.current = false; return; }
    if (window.matchMedia("(max-width: 1023px)").matches) formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [sel.kind, (sel as { id?: string }).id]);
  const currentRound = sel.kind === "round" ? quiz.rounds.find((r) => r.id === sel.id) : current?.r;

  return (
    <HostShell
      wide
      back={{ href: "/host", label: "Quizzen" }}
      title={
        <span className="flex items-center gap-2">
          <span className="truncate">{quiz.title}</span>
          <SaveBadge state={save} error={saveError} onRetry={() => void flush()} />
        </span>
      }
      actions={
        <>
          <a href={`/host/quiz/${quiz.id}/voorbereiding`} className="inline-flex h-8 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ring-1 ring-line hover:bg-panel-2">
            <ListChecks className="size-4" /> Voorbereiding
          </a>
          <Button size="sm" variant="ghost" className="hidden md:inline-flex" onClick={() => startSession(true)} icon={<FlaskConical className="size-4" />} disabled={starting || !totalQuestions}>
            Testen
          </Button>
          <Button size="sm" variant="primary" onClick={() => startSession(false)} loading={starting} icon={<Play className="size-4" />} disabled={!totalQuestions}>
            Live starten
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)_minmax(360px,520px)]">
        {/* ---------- zijbalk ---------- */}
        <aside className="min-w-0 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-auto">
          <div className="space-y-1">
            <NavItem active={sel.kind === "quiz"} onClick={() => setSel({ kind: "quiz" })} icon={<Settings2 className="size-4" />}>
              Quizinstellingen
            </NavItem>
            <NavItem active={sel.kind === "check"} onClick={() => setSel({ kind: "check" })} icon={issues.length ? <AlertTriangle className="size-4 text-gold" /> : <ListChecks className="size-4 text-good" />}>
              Overzicht en controle {issues.length > 0 && <Badge tone="warn" className="ml-auto">{issues.length}</Badge>}
            </NavItem>
          </div>
          <div className="mt-4 flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-muted">Rondes en vragen</span>
            <span className="text-xs text-muted">{totalQuestions} vragen</span>
          </div>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onRoundsDrag}>
            <SortableContext items={quiz.rounds.map((r) => r.id)} strategy={verticalListSortingStrategy}>
              <div className="mt-2 space-y-2">
                {quiz.rounds.map((r, ri) => (
                  <SortableRound key={r.id} id={r.id}>
                    {(handle) => (
                      <div className="rounded-xl bg-panel ring-1 ring-line">
                        <div className={cn("flex items-center gap-1 rounded-t-xl pr-1", sel.kind === "round" && sel.id === r.id && "bg-volt/15")}>
                          <button {...handle} className="grid h-10 w-7 cursor-grab touch-none place-items-center text-muted hover:text-fg" aria-label={`Ronde ${ri + 1} verslepen`}>
                            <GripVertical className="size-4" />
                          </button>
                          <button onClick={() => setCollapsed((c) => ({ ...c, [r.id]: !c[r.id] }))} className="grid size-6 place-items-center text-muted" aria-label={collapsed[r.id] ? "Uitklappen" : "Inklappen"}>
                            {collapsed[r.id] ? <ChevronRight className="size-4" /> : <ChevronDown className="size-4" />}
                          </button>
                          <span className="size-2.5 shrink-0 rounded-full" style={{ background: r.color }} />
                          <button onClick={() => setSel({ kind: "round", id: r.id })} className="min-w-0 flex-1 truncate py-2.5 pl-1.5 text-left text-sm font-semibold">
                            {ri + 1}. {r.title || "Naamloze ronde"}
                          </button>
                          <span className="text-xs text-muted">{r.questions.length}</span>
                        </div>
                        {!collapsed[r.id] && (
                          <div className="border-t border-line p-1">
                            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onQuestionsDrag(r.id)}>
                              <SortableContext items={r.questions.map((q) => q.id)} strategy={verticalListSortingStrategy}>
                                {r.questions.map((q, qi) => (
                                  <SortableRound key={q.id} id={q.id}>
                                    {(h) => (
                                      <div className={cn("group flex items-center gap-1 rounded-lg", sel.kind === "question" && sel.id === q.id ? "bg-volt/15" : "hover:bg-panel-2")}>
                                        <button {...h} className="grid h-9 w-6 shrink-0 cursor-grab touch-none place-items-center text-muted/60 hover:text-fg" aria-label={`Vraag ${qi + 1} verslepen`}>
                                          <GripVertical className="size-3.5" />
                                        </button>
                                        <button onClick={() => setSel({ kind: "question", id: q.id })} className="flex min-w-0 flex-1 items-center gap-2 py-2 pr-2 text-left text-sm">
                                          <span className="w-5 shrink-0 text-right text-xs tabular-nums text-muted">{qi + 1}</span>
                                          <span className={cn("min-w-0 flex-1 truncate", !q.text && "italic text-muted")}>{q.text || QUESTION_TYPE_LABELS[q.type]}</span>
                                          {invalidIds.has(q.id) ? <CircleDashed className="size-3.5 shrink-0 text-gold" aria-label="Nog niet compleet" /> : <CheckCircle2 className="size-3.5 shrink-0 text-good/70" aria-label="Compleet" />}
                                        </button>
                                      </div>
                                    )}
                                  </SortableRound>
                                ))}
                              </SortableContext>
                            </DndContext>
                            <button onClick={() => setAddFor(r.id)} className="mt-0.5 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-accent hover:bg-panel-2">
                              <Plus className="size-4" /> Vraag toevoegen
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </SortableRound>
                ))}
              </div>
            </SortableContext>
          </DndContext>
          <div className="mt-3 flex gap-2">
            <Button className="flex-1" onClick={addRound} icon={<Plus className="size-4" />}>
              Ronde
            </Button>
            <Button onClick={() => setImportOpen(true)} icon={<Upload className="size-4" />} title="Vragen importeren uit Excel of CSV">
              Import
            </Button>
          </div>
        </aside>

        {/* ---------- formulier ---------- */}
        <section ref={formRef} className="min-w-0 scroll-mt-20 rounded-2xl bg-panel p-4 ring-1 ring-line sm:p-6">
          {sel.kind === "quiz" && <SettingsForm quiz={quiz} onChange={(z) => update(() => z)} />}
          {sel.kind === "check" && <Overview quiz={quiz} issues={issues} duration={duration} onJump={(id) => (quiz.rounds.some((r) => r.id === id) ? setSel({ kind: "round", id }) : id ? setSel({ kind: "question", id }) : setSel({ kind: "quiz" }))} />}
          {sel.kind === "round" && currentRound && (
            <>
              <FormHeader title="Ronde" actions={<Button size="sm" variant="danger" icon={<Trash2 className="size-4" />} onClick={() => deleteRound(currentRound.id)}>Verwijderen</Button>} />
              <RoundForm round={currentRound} index={quiz.rounds.indexOf(currentRound)} quiz={quiz} onChange={(r) => updateRound(r.id, () => r)} />
              <div className="mt-6">
                <Button variant="primary" onClick={() => setAddFor(currentRound.id)} icon={<Plus className="size-4" />}>
                  Vraag toevoegen aan deze ronde
                </Button>
              </div>
            </>
          )}
          {sel.kind === "question" && current && (
            <>
              <FormHeader
                title={`Vraag ${current.r.questions.indexOf(current.q) + 1} · ${current.r.title}`}
                actions={
                  <>
                    <Button size="sm" icon={<Copy className="size-4" />} onClick={() => duplicateQuestion(current.q.id)}>
                      Dupliceren
                    </Button>
                    <Button size="sm" variant="danger" icon={<Trash2 className="size-4" />} onClick={() => deleteQuestion(current.q.id)} aria-label="Vraag verwijderen">
                      <span className="hidden sm:inline">Verwijderen</span>
                    </Button>
                  </>
                }
              />
              <QuestionForm
                key={current.q.id}
                q={current.q}
                onChange={updateQuestion}
                rounds={quiz.rounds}
                roundId={current.r.id}
                onMove={(to) => moveQuestion(current.q.id, to)}
                inheritedLabel={inheritLabel(current.r, quiz)}
              />
            </>
          )}
          {(sel.kind === "round" && !currentRound) || (sel.kind === "question" && !current) ? <p className="text-muted">Kies links een ronde of vraag.</p> : null}
        </section>

        {/* ---------- live voorbeeld ---------- */}
        <aside className="min-w-0 lg:col-span-2 xl:sticky xl:top-20 xl:col-span-1 xl:self-start">
          <LivePreview quiz={quiz} current={current} round={currentRound ?? null} />
        </aside>
      </div>

      <AddQuestionModal open={!!addFor} onClose={() => setAddFor(null)} onPick={(t) => addFor && addQuestion(addFor, t)} />
      <ImportModal
        open={importOpen}
        quizId={quiz.id}
        onClose={() => setImportOpen(false)}
        onDone={async () => {
          // de server heeft de quiz bijgewerkt: opnieuw laden
          const r = await api<{ quiz: Quiz }>(`/api/quizzes/${quiz.id}`);
          latest.current = r.quiz;
          setQuiz(r.quiz);
          setSave("saved");
        }}
      />
    </HostShell>
  );
}

function inheritLabel(r: Round, quiz: Quiz) {
  if (r.time.mode === "custom") return `ronde: ${r.time.seconds} s`;
  if (r.time.mode === "none") return "ronde: geen limiet";
  return quiz.settings.defaultTime.mode === "none" ? "quiz: geen limiet" : `quiz: ${quiz.settings.defaultTime.seconds} s`;
}

function SortableRound({ id, children }: { id: string; children: (handle: Record<string, unknown>) => React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 10 : undefined, position: "relative", opacity: isDragging ? 0.85 : 1 }}>
      {children({ ...attributes, ...listeners })}
    </div>
  );
}

function NavItem({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={cn("flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium", active ? "bg-volt/15 text-fg" : "text-fg/85 hover:bg-panel")}>
      {icon}
      {children}
    </button>
  );
}

function FormHeader({ title, actions }: { title: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex items-center justify-between gap-3">
      <h1 className="truncate text-lg font-semibold">{title}</h1>
      <div className="flex shrink-0 gap-2">{actions}</div>
    </div>
  );
}

function SaveBadge({ state, error, onRetry }: { state: SaveState; error: string | null; onRetry: () => void }) {
  if (state === "saved")
    return (
      <span className="inline-flex items-center gap-1 text-xs font-normal text-muted">
        <Cloud className="size-3.5" /> Opgeslagen
      </span>
    );
  if (state === "error")
    return (
      <button onClick={onRetry} className="inline-flex items-center gap-1 text-xs font-medium text-bad" title={error ?? undefined}>
        <CloudOff className="size-3.5" /> Niet opgeslagen — opnieuw proberen
      </button>
    );
  return (
    <span className="inline-flex items-center gap-1 text-xs font-normal text-muted">
      <Loader2 className="size-3.5 animate-spin" /> Opslaan…
    </span>
  );
}

function AddQuestionModal({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (t: QuestionType) => void }) {
  const basic: QuestionType[] = ["mc", "open", "number", "truefalse", "estimate"];
  const extra = QUESTION_TYPES.filter((t) => !basic.includes(t));
  const Card = ({ t }: { t: QuestionType }) => (
    <button onClick={() => onPick(t)} className="rounded-xl bg-panel-2 p-3 text-left ring-1 ring-line transition-colors hover:ring-volt">
      <span className="block font-semibold">{QUESTION_TYPE_LABELS[t]}</span>
      <span className="mt-0.5 block text-xs leading-snug text-muted">{QUESTION_TYPE_HELP[t]}</span>
    </button>
  );
  return (
    <Modal open={open} onClose={onClose} title="Welk soort vraag?" wide>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {basic.map((t) => (
          <Card key={t} t={t} />
        ))}
      </div>
      <p className="mb-2 mt-5 text-sm font-semibold text-muted">Meer vraagtypes</p>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {extra.map((t) => (
          <Card key={t} t={t} />
        ))}
      </div>
    </Modal>
  );
}

function LivePreview({ quiz, current, round }: { quiz: Quiz; current: { q: Question; r: Round } | null; round: Round | null }) {
  const [mode, setMode] = useState<"question" | "reveal">("question");
  const bg = mediaSrc(quiz.settings.background);
  if (!current) {
    const r = round ?? quiz.rounds[0];
    return (
      <div>
        <p className="mb-2 text-xs font-semibold text-muted">Voorbeeld op het grote scherm</p>
        <StagePreview accent={r?.color} background={bg}>
          {() =>
            r ? (
              <div className="flex size-full flex-col items-center justify-center text-center">
                <span className="font-display text-[1.6em] font-bold" style={{ color: r.color }}>
                  Ronde {quiz.rounds.indexOf(r) + 1}
                </span>
                <span className="font-display mt-[0.3em] text-[4.4em] font-extrabold leading-none">{r.mystery ? "Mysterieronde" : r.title}</span>
                {r.description && !r.mystery && <span className="mt-[0.8em] max-w-[70%] text-[1.6em] text-white/70">{r.description}</span>}
              </div>
            ) : (
              <div className="grid size-full place-items-center text-[2em] text-white/50">Voeg een ronde toe</div>
            )
          }
        </StagePreview>
      </div>
    );
  }
  const { q, r } = current;
  const ri = quiz.rounds.indexOf(r);
  const pq = toPublicQuestion(q, r.questions.indexOf(q), r.questions.length);
  const t = effectiveTime(q, r, quiz.settings);
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-muted">
          Voorbeeld op het grote scherm <span className="font-normal">· {t === null ? "geen tijdslimiet" : `${t} seconden`}</span>
        </p>
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: "question", label: <span className="inline-flex items-center gap-1"><EyeOff className="size-3.5" /> Vraag</span> },
            { value: "reveal", label: <span className="inline-flex items-center gap-1"><Eye className="size-3.5" /> Antwoord</span> },
          ]}
          className="[&_button]:px-2 [&_button]:py-1 [&_button]:text-xs"
        />
      </div>
      <StagePreview accent={r.color} background={bg}>
        {(em) => (
          <QuestionStage
            q={pq}
            round={toPublicRound(r, ri)}
            phase={mode === "reveal" ? "ANSWER_REVEAL" : "QUESTION_ACTIVE"}
            timer={previewTimer(q, r, quiz.settings)}
            now={Date.now()}
            em={em}
            reveal={mode === "reveal" ? previewReveal(q) : null}
            answeredCount={0}
            eligibleCount={12}
            playMode={quiz.settings.playMode}
          />
        )}
      </StagePreview>
      {q.notes && (
        <div className="mt-3 rounded-xl bg-panel p-3 text-sm ring-1 ring-line">
          <span className="text-xs font-semibold text-muted">Jouw notitie</span>
          <p className="mt-0.5 whitespace-pre-wrap">{q.notes}</p>
        </div>
      )}
    </div>
  );
}

function Overview({ quiz, issues, duration, onJump }: { quiz: Quiz; issues: { id: string; where: string; text: string }[]; duration: number; onJump: (id: string) => void }) {
  const [mediaCheck, setMediaCheck] = useState<{ busy: boolean; broken: string[]; checked: number } | null>(null);
  const s = quiz.settings;
  const end = s.plannedStart ? addMinutes(s.plannedStart, duration / 60) : null;
  const total = quiz.rounds.reduce((n, r) => n + r.questions.length, 0);

  const checkMedia = async () => {
    const refs: { id: string; where: string }[] = [];
    const add = (id: string | null, where: string) => id && refs.push({ id, where });
    add(s.logo, "Logo");
    add(s.background, "Achtergrond");
    quiz.rounds.forEach((r, ri) => {
      add(r.image, `Ronde ${ri + 1}`);
      r.questions.forEach((q, qi) => {
        const w = `Ronde ${ri + 1}, vraag ${qi + 1}`;
        [q.image, q.audio, q.video, q.answerImage, q.mapImage, ...q.gallery, ...q.options.map((o) => o.image)].forEach((m) => add(m, w));
      });
    });
    setMediaCheck({ busy: true, broken: [], checked: 0 });
    const broken: string[] = [];
    await Promise.all(
      refs.map(async (r) => {
        const res = await fetch(`/api/media/${r.id}`, { method: "HEAD" }).catch(() => null);
        if (!res || !res.ok) broken.push(r.where);
      }),
    );
    setMediaCheck({ busy: false, broken: [...new Set(broken)], checked: refs.length });
  };

  return (
    <div className="space-y-6">
      <h1 className="text-lg font-semibold">Overzicht en controle</h1>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Rondes" value={String(quiz.rounds.length)} />
        <Stat label="Vragen" value={String(total)} />
        <Stat label="Geschatte duur" value={fmtDuration(duration)} icon={<Clock className="size-4" />} />
      </div>
      <div className="rounded-xl bg-panel-2 p-4 text-sm">
        {s.plannedStart ? (
          <p>
            Gepland van <b>{s.plannedStart}</b> tot ongeveer <b>{end}</b>, zonder pauzes. Met één pauze van {s.breakMinutes} minuten wordt dat <b>{addMinutes(s.plannedStart, duration / 60 + s.breakMinutes)}</b>.
          </p>
        ) : (
          <p className="text-muted">Vul bij de quizinstellingen een geplande starttijd in om de verwachte eindtijd te zien.</p>
        )}
        <p className="mt-2 text-xs text-muted">De schatting rekent per vraag de antwoordtijd plus ongeveer een halve minuut voor voorlezen en onthullen.</p>
      </div>

      <div>
        <h2 className="mb-2 font-semibold">Controle</h2>
        {issues.length === 0 ? (
          <p className="flex items-center gap-2 rounded-xl bg-good/10 px-4 py-3 text-sm font-medium text-good">
            <CheckCircle2 className="size-4" /> Alle vragen zijn compleet.
          </p>
        ) : (
          <ul className="divide-y divide-line rounded-xl ring-1 ring-line">
            {issues.map((i, n) => (
              <li key={n}>
                <button onClick={() => onJump(i.id)} className="flex w-full items-start gap-3 px-4 py-2.5 text-left text-sm hover:bg-panel-2">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-gold" />
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{i.where}</span> <span className="text-muted">— {i.text}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button size="sm" onClick={checkMedia} loading={mediaCheck?.busy}>
            Media controleren
          </Button>
          {mediaCheck && !mediaCheck.busy && (
            <span className={cn("text-sm", mediaCheck.broken.length ? "text-bad" : "text-good")}>
              {mediaCheck.broken.length ? `Niet bereikbaar: ${mediaCheck.broken.join(", ")}` : `${mediaCheck.checked} mediabestanden in orde.`}
            </span>
          )}
        </div>
      </div>

      <div>
        <h2 className="mb-2 font-semibold">Exporteren</h2>
        <div className="flex flex-wrap gap-2">
          <a className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ring-1 ring-line hover:bg-panel-2" href={`/api/quizzes/${quiz.id}/export?format=xlsx`}>
            <Download className="size-4" /> Excel
          </a>
          <a className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ring-1 ring-line hover:bg-panel-2" href={`/api/quizzes/${quiz.id}/export?format=csv`}>
            <Download className="size-4" /> CSV
          </a>
          <a className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ring-1 ring-line hover:bg-panel-2" href={`/api/quizzes/${quiz.id}/export?format=json`}>
            <Download className="size-4" /> Volledige reservekopie
          </a>
        </div>
        <p className="mt-2 text-xs text-muted">Excel en CSV bevatten de vragen zonder media. De reservekopie kun je via ‘Importeren’ terugzetten.</p>
      </div>
    </div>
  );
}

function Stat({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-panel-2 px-4 py-3">
      <span className="flex items-center gap-1.5 text-xs text-muted">
        {icon}
        {label}
      </span>
      <span className="font-display mt-1 block text-2xl font-bold">{value}</span>
    </div>
  );
}
