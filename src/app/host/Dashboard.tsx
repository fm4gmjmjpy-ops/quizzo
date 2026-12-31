"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  BarChart3,
  Copy,
  Download,
  FileSpreadsheet,
  FlaskConical,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  Radio,
  Trash2,
  Upload,
  Sparkles,
} from "lucide-react";
import { HostShell } from "@/components/host/HostShell";
import { Badge, Button, EmptyState, Field, Input, Modal, Panel, Spinner, cn, useConfirm, useToast } from "@/components/ui";
import { api } from "@/lib/api";
import { PHASE_LABELS, type Phase } from "@/shared/game";
import { brand } from "@/config/brand";
import { EditionCards, type EditionCardData, type EditionKey } from "@/components/host/EditionCards";

interface QuizRow {
  id: string;
  title: string;
  description: string;
  status: "draft" | "ready";
  is_demo: boolean;
  updated_at: string;
  rounds: number;
  questions: number;
  plays: number;
  edition: string | null;
}
interface SessionRow {
  id: string;
  code: string;
  title: string;
  status: "live" | "finished";
  is_test: boolean;
  created_at: string;
  finished_at: string | null;
  phase: Phase | null;
  teams: number;
  quiz_id: string;
  edition: string | null;
}

const fmtDate = (s: string) => new Date(s).toLocaleString("nl-NL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function Dashboard({ hostName }: { hostName: string }) {
  const router = useRouter();
  const confirm = useConfirm();
  const toast = useToast();
  const [quizzes, setQuizzes] = useState<QuizRow[] | null>(null);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const [a, b] = await Promise.all([api<{ quizzes: QuizRow[] }>("/api/quizzes"), api<{ sessions: SessionRow[] }>("/api/sessions")]);
      setQuizzes(a.quizzes);
      setSessions(b.sessions);
    } catch (e) {
      toast((e as Error).message, "bad");
    }
  }, [toast]);
  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setBusy("new");
    try {
      const r = await api<{ id: string }>("/api/quizzes", { method: "POST", json: { title: "Nieuwe quiz" } });
      router.push(`/host/quiz/${r.id}`);
    } catch (e) {
      toast((e as Error).message, "bad");
      setBusy(null);
    }
  };

  const createPsmr = async () => {
    setBusy("psmr");
    try {
      const r = await api<{ id: string }>("/api/quizzes/psmr", { method: "POST" });
      router.push(`/host/quiz/${r.id}/voorbereiding`);
    } catch (e) {
      toast((e as Error).message, "bad");
      setBusy(null);
    }
  };

  const createEdition = async (k: EditionKey) => {
    setBusy(k);
    try {
      const r = await api<{ id: string }>(k === "bologna" ? "/api/quizzes/bologna" : "/api/quizzes/psmr", { method: "POST" });
      router.push(`/host/quiz/${r.id}/voorbereiding`);
    } catch (e) {
      toast((e as Error).message, "bad");
      setBusy(null);
    }
  };

  const start = async (q: QuizRow, test = false) => {
    // alleen waarschuwen voor een lopende sessie van DEZE quiz; de andere quiz mag gewoon tegelijk lopen
    const live = sessions.filter((s) => s.status === "live" && !s.is_test && s.quiz_id === q.id);
    if (!test && live.length) {
      const ok = await confirm({
        title: "Er loopt nog een quiz",
        message: `Je hebt nog ${live.length === 1 ? "een live sessie" : `${live.length} live sessies`} open. Die blijven bestaan. Wil je toch een nieuwe sessie met “${q.title}” starten?`,
        confirmLabel: "Nieuwe sessie starten",
      });
      if (!ok) return;
    }
    setBusy(q.id);
    try {
      const r = await api<{ id: string }>("/api/sessions", { method: "POST", json: { quizId: q.id, test } });
      router.push(`/host/live/${r.id}`);
    } catch (e) {
      toast((e as Error).message, "bad");
      setBusy(null);
    }
  };

  const duplicate = async (q: QuizRow) => {
    try {
      await api(`/api/quizzes/${q.id}/duplicate`, { method: "POST" });
      toast("Quiz gekopieerd.", "good");
      void load();
    } catch (e) {
      toast((e as Error).message, "bad");
    }
  };

  const remove = async (q: QuizRow) => {
    const ok = await confirm({
      title: `“${q.title}” verwijderen?`,
      message: "De quiz met alle rondes, vragen en media verdwijnt definitief. Uitslagen van eerder gespeelde sessies blijven bewaard.",
      confirmLabel: "Definitief verwijderen",
      danger: true,
    });
    if (!ok) return;
    try {
      await api(`/api/quizzes/${q.id}`, { method: "DELETE" });
      toast("Quiz verwijderd.");
      void load();
    } catch (e) {
      toast((e as Error).message, "bad");
    }
  };

  const archive = async (s: SessionRow) => {
    const ok = await confirm({
      title: "Sessie archiveren?",
      message: s.status === "live" ? "De quiz wordt gestopt; spelers en het presentatiescherm worden losgekoppeld. De uitslag blijft bewaard." : "De sessie verdwijnt uit dit overzicht.",
      confirmLabel: "Archiveren",
      danger: s.status === "live",
    });
    if (!ok) return;
    try {
      await api(`/api/sessions/${s.id}`, { method: "DELETE" });
      void load();
    } catch (e) {
      toast((e as Error).message, "bad");
    }
  };

  const live = sessions.filter((s) => s.status === "live");
  const editionCards: EditionCardData[] = (["psmr", "bologna"] as const).map((k) => {
    const quiz = (quizzes ?? []).find((z) => (k === "bologna" ? z.edition === "bologna" : z.edition !== "bologna" && z.title === brand.title)) ?? null;
    const ls = quiz ? live.find((s) => s.quiz_id === quiz.id && !s.is_test) ?? null : null;
    return { key: k, quizId: quiz?.id ?? null, questions: quiz?.questions ?? 0, live: ls ? { id: ls.id, code: ls.code, teams: ls.teams, phase: ls.phase ?? "" } : null };
  });
  const hostEdition = (c: EditionCardData) => {
    if (c.live) return router.push(`/host/live/${c.live.id}`);
    const quiz = quizzes?.find((z) => z.id === c.quizId);
    if (quiz) void start(quiz);
  };
  const done = sessions.filter((s) => s.status === "finished");

  return (
    <HostShell title={<span className="text-muted">Hallo {hostName.split(" ")[0]}</span>}>
      {quizzes && <EditionCards cards={editionCards} busy={busy} onHost={hostEdition} onLoad={(k) => void createEdition(k)} />}
      {live.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted">
            <Radio className="size-4 text-good" /> Lopende sessies
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {live.map((s) => (
              <div key={s.id} className="flex items-center gap-4 rounded-2xl bg-panel p-4 ring-1 ring-good/30">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-semibold">{s.title}</span>
                    {s.is_test && <Badge tone="warn">Test</Badge>}
                  </div>
                  <div className="mt-0.5 text-sm text-muted">
                    Code <span className="font-semibold tabular-nums text-fg">{s.code}</span> · {s.teams} {s.teams === 1 ? "team" : "teams"} · {s.phase ? PHASE_LABELS[s.phase] : "—"}
                  </div>
                </div>
                <Button variant="primary" onClick={() => router.push(`/host/live/${s.id}`)} icon={<Play className="size-4" />}>
                  Hervatten
                </Button>
                <Button variant="ghost" size="sm" onClick={() => archive(s)} aria-label="Sessie stoppen en archiveren" title="Stoppen en archiveren">
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">Je quizzen</h1>
          <p className="mt-1 text-sm text-muted">Bewerk een quiz, of start hem live voor een groep.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setImportOpen(true)} icon={<Upload className="size-4" />}>
            Importeren
          </Button>
          <Button onClick={createPsmr} loading={busy === "psmr"} icon={<Sparkles className="size-4" />}>
            PSMR-quiz 2026 laden
          </Button>
          <Button variant="primary" onClick={create} loading={busy === "new"} icon={<Plus className="size-4" />}>
            Nieuwe quiz
          </Button>
        </div>
      </div>

      {!quizzes ? (
        <div className="grid place-items-center py-20">
          <Spinner />
        </div>
      ) : quizzes.length === 0 ? (
        <EmptyState icon={<FileSpreadsheet className="size-8" />} title="Nog geen quizzen" action={<Button variant="primary" onClick={create}>Eerste quiz maken</Button>}>
          Maak een quiz vanaf nul, of importeer je vragen uit Excel.
        </EmptyState>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {quizzes.map((q) => (
            <QuizCard key={q.id} q={q} busy={busy === q.id} onStart={() => start(q)} onTest={() => start(q, true)} onDuplicate={() => duplicate(q)} onDelete={() => remove(q)} />
          ))}
        </div>
      )}

      <section className="mt-10">
        <h2 className="mb-3 text-sm font-semibold text-muted">Eerder gespeeld</h2>
        {done.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">Na je eerste quiz vind je hier de uitslagen en statistieken.</p>
        ) : (
          <Panel>
            <ul className="divide-y divide-line">
              {done.map((s) => (
                <li key={s.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 truncate font-medium">
                      {s.title} {s.is_test && <Badge tone="warn">Test</Badge>}
                    </div>
                    <div className="text-xs text-muted">
                      {fmtDate(s.finished_at ?? s.created_at)} · {s.teams} teams
                    </div>
                  </div>
                  <Link href={`/host/results/${s.id}`} className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold ring-1 ring-line hover:bg-panel-2">
                    <BarChart3 className="size-4" /> Uitslag
                  </Link>
                  <Button variant="ghost" size="sm" onClick={() => archive(s)} aria-label="Archiveren" title="Archiveren">
                    <Trash2 className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </section>

      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} onDone={(id) => router.push(`/host/quiz/${id}`)} />
    </HostShell>
  );
}

function QuizCard({ q, busy, onStart, onTest, onDuplicate, onDelete }: { q: QuizRow; busy: boolean; onStart: () => void; onTest: () => void; onDuplicate: () => void; onDelete: () => void }) {
  const [menu, setMenu] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setMenu(false);
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [menu]);
  return (
    <article className="group relative flex flex-col rounded-2xl bg-panel p-4 ring-1 ring-line transition-shadow hover:ring-volt/40">
      <Link href={`/host/quiz/${q.id}`} className="absolute inset-0 rounded-2xl" aria-label={`${q.title} bewerken`} />
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[17px] font-semibold">{q.title}</h3>
          <p className="mt-0.5 text-sm text-muted">
            {q.rounds} {q.rounds === 1 ? "ronde" : "rondes"} · {q.questions} vragen
            {q.plays > 0 && <> · {q.plays}× gespeeld</>}
          </p>
        </div>
        <div className="relative z-10 flex items-center gap-1" ref={ref}>
          {q.is_demo && <Badge tone="cyan">Voorbeeld</Badge>}
          {q.status === "draft" && !q.is_demo && <Badge>Concept</Badge>}
          <Button variant="ghost" size="sm" className="!px-2" onClick={() => setMenu(!menu)} aria-label="Meer acties" aria-expanded={menu}>
            <MoreHorizontal className="size-4" />
          </Button>
          {menu && (
            <div className="absolute right-0 top-9 z-20 w-52 overflow-hidden rounded-xl bg-panel py-1 shadow-2xl ring-1 ring-line">
              <MenuItem icon={<Pencil className="size-4" />} href={`/host/quiz/${q.id}`}>Bewerken</MenuItem>
              <MenuItem icon={<FlaskConical className="size-4" />} onClick={() => { setMenu(false); onTest(); }}>Testen</MenuItem>
              <MenuItem icon={<Copy className="size-4" />} onClick={() => { setMenu(false); onDuplicate(); }}>Kopiëren</MenuItem>
              <MenuItem icon={<Download className="size-4" />} href={`/api/quizzes/${q.id}/export?format=xlsx`}>Exporteren (Excel)</MenuItem>
              <MenuItem icon={<Download className="size-4" />} href={`/api/quizzes/${q.id}/export?format=json`}>Reservekopie (JSON)</MenuItem>
              <MenuItem icon={<Trash2 className="size-4" />} danger onClick={() => { setMenu(false); onDelete(); }}>Verwijderen</MenuItem>
            </div>
          )}
        </div>
      </div>
      {q.description && <p className="mt-2 line-clamp-2 text-sm text-muted">{q.description}</p>}
      <div className="mt-auto flex items-center gap-2 pt-4">
        <span className="flex-1 text-xs text-muted">Bijgewerkt {fmtDate(q.updated_at)}</span>
        <Button variant="primary" size="sm" className="relative z-10" loading={busy} disabled={q.questions === 0} onClick={onStart} icon={<Play className="size-3.5" />} title={q.questions === 0 ? "Voeg eerst vragen toe" : undefined}>
          Live starten
        </Button>
      </div>
    </article>
  );
}

function MenuItem({ icon, children, onClick, href, danger }: { icon: React.ReactNode; children: React.ReactNode; onClick?: () => void; href?: string; danger?: boolean }) {
  const cls = cn("flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-panel-2", danger && "text-bad");
  if (href) return <a href={href} className={cls}>{icon}{children}</a>;
  return <button type="button" className={cls} onClick={onClick}>{icon}{children}</button>;
}

export function ImportModal({ open, onClose, onDone, quizId }: { open: boolean; onClose: () => void; onDone: (id: string) => void; quizId?: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<{ count: number; errors: string[]; rounds?: { title: string; questions: number }[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (!open) {
      setFile(null);
      setPreview(null);
      setError(null);
    }
  }, [open]);

  const send = async (f: File, dry: boolean) => {
    const fd = new FormData();
    fd.append("file", f);
    if (dry) fd.append("dryRun", "1");
    if (quizId) fd.append("quizId", quizId);
    return api<{ ok: boolean; id?: string; count: number; errors: string[]; rounds?: { title: string; questions: number }[] }>("/api/quizzes/import", { method: "POST", body: fd });
  };

  const pick = async (f: File | null) => {
    setFile(f);
    setPreview(null);
    setError(null);
    if (!f) return;
    setBusy(true);
    try {
      setPreview(await send(f, true));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const run = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const r = await send(file, false);
      toast(`${r.count} vragen geïmporteerd.`, "good");
      onClose();
      onDone(r.id ?? quizId ?? "");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={quizId ? "Vragen toevoegen uit bestand" : "Quiz importeren"}
      footer={
        <>
          <Button onClick={onClose}>Annuleren</Button>
          <Button variant="primary" onClick={run} disabled={!preview || !preview.count} loading={busy}>
            {preview?.count ? `${preview.count} vragen importeren` : "Importeren"}
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        <p className="text-muted">
          Upload een Excel- (.xlsx) of CSV-bestand volgens het sjabloon{quizId ? "" : ", of een QUIZZO-reservekopie (.json)"}. Rondes met dezelfde naam worden samengevoegd.
        </p>
        <div className="flex flex-wrap gap-2">
          <a className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold ring-1 ring-line hover:bg-panel-2" href="/api/template?format=xlsx">
            <FileSpreadsheet className="size-4" /> Sjabloon (Excel)
          </a>
          <a className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold ring-1 ring-line hover:bg-panel-2" href="/api/template?format=csv">
            <FileSpreadsheet className="size-4" /> Sjabloon (CSV)
          </a>
        </div>
        <Field label="Bestand">
          <Input type="file" accept={quizId ? ".xlsx,.csv" : ".xlsx,.csv,.json"} className="py-2 file:mr-3 file:rounded-lg file:border-0 file:bg-volt file:px-3 file:py-1 file:text-white" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
        </Field>
        {busy && !preview && <Spinner />}
        {error && <p className="rounded-xl bg-bad/15 px-3 py-2 font-medium text-bad" role="alert">{error}</p>}
        {preview && (
          <div className="rounded-xl bg-panel-2 p-3">
            <p className="font-semibold">{preview.count} vragen gevonden</p>
            {preview.rounds && (
              <ul className="mt-1 text-muted">
                {preview.rounds.map((r) => (
                  <li key={r.title}>
                    {r.title}: {r.questions} vragen
                  </li>
                ))}
              </ul>
            )}
            {preview.errors.length > 0 && (
              <div className="mt-3">
                <p className="font-semibold text-gold">{preview.errors.length} regels worden overgeslagen:</p>
                <ul className="mt-1 max-h-40 list-disc overflow-auto pl-5 text-muted">
                  {preview.errors.map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
