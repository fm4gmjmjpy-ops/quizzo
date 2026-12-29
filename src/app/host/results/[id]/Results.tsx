"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Download, ImageDown, Play, Trophy } from "lucide-react";
import { HostShell } from "@/components/host/HostShell";
import { RankChart, SummaryCard } from "@/components/display/Wrapped";
import { Badge, Button, Panel, Spinner, cn, useToast } from "@/components/ui";
import { api } from "@/lib/api";
import type { WrappedData } from "@/shared/game";

interface ResultsData {
  session: { id: string; code: string; title: string; phase: string; startedAt: number | null; finishedAt: number | null; isTest: boolean; quizId: string | null };
  leaderboard: { rank: number; team: string; avatar?: string; total: number; perRound: number[] }[];
  rounds: {
    id: string;
    number: number;
    title: string;
    tiebreak: boolean;
    bestTeams: string[];
    bestPoints: number;
    pct: number | null;
    questions: { id: string; number: number; text: string; type: string; answer: string; answers: number; correct: number; pct: number | null; invalidated: boolean; skipped: boolean; played: boolean; rows: { team: string; text: string; status: string; points: number; responseMs: number | null; funny: boolean }[] }[];
  }[];
  adjustments: { team: string; points: number; reason: string; at: string }[];
  hardest: { text: string; pct: number | null } | null;
  easiest: { text: string; pct: number | null } | null;
  totals: { teams: number; answers: number; pct: number | null };
  wrapped: WrappedData;
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toLocaleString("nl-NL", { maximumFractionDigits: 2 }));

export default function Results({ sessionId }: { sessionId: string }) {
  const [data, setData] = useState<ResultsData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [png, setPng] = useState<"landscape" | "portrait" | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const toast = useToast();
  const router = useRouter();
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api<ResultsData>(`/api/sessions/${sessionId}/results`).then(setData, (e) => setError((e as Error).message));
  }, [sessionId]);

  // PNG maken zodra de kaart op ware grootte gerenderd is
  useEffect(() => {
    if (!png || !cardRef.current) return;
    const el = cardRef.current.firstElementChild as HTMLElement | null;
    if (!el) return;
    let cancelled = false;
    (async () => {
      try {
        await document.fonts.ready;
        await new Promise((r) => setTimeout(r, 250));
        const { toPng } = await import("html-to-image");
        const [w, hgt] = png === "landscape" ? [1920, 1080] : [1080, 1920];
        const url = await toPng(el, { width: w, height: hgt, pixelRatio: 1, cacheBust: true, backgroundColor: "#111111" });
        if (cancelled) return;
        const a = document.createElement("a");
        a.href = url;
        a.download = `${(data?.session.title ?? "quiz").replace(/[^\w\- ]+/g, "").trim() || "quiz"}-${png === "landscape" ? "1920x1080" : "1080x1920"}.png`;
        a.click();
      } catch {
        toast("De afbeelding kon niet worden gemaakt.", "bad");
      } finally {
        if (!cancelled) setPng(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [png, data, toast]);

  const replay = async () => {
    if (!data?.session.quizId) return;
    try {
      const r = await api<{ id: string }>("/api/sessions", { method: "POST", json: { quizId: data.session.quizId } });
      router.push(`/host/live/${r.id}`);
    } catch (e) {
      toast((e as Error).message, "bad");
    }
  };

  if (error) return <HostShell back={{ href: "/host", label: "Quizzen" }}><p className="text-center text-muted">{error}</p></HostShell>;
  if (!data)
    return (
      <HostShell back={{ href: "/host", label: "Quizzen" }}>
        <div className="grid place-items-center py-24">
          <Spinner />
        </div>
      </HostShell>
    );

  const rounds = data.rounds.filter((r) => !r.tiebreak);
  const w = data.wrapped;
  const comeback = w.stats.find((s) => s.key === "comeback");

  return (
    <HostShell
      back={{ href: "/host", label: "Quizzen" }}
      title={data.session.title}
      actions={
        data.session.quizId && (
          <Button size="sm" variant="primary" onClick={replay} icon={<Play className="size-4" />}>
            <span className="hidden sm:inline">Opnieuw spelen</span>
          </Button>
        )
      }
    >
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">Uitslag</h1>
          <p className="mt-1 text-sm text-muted">
            {data.session.finishedAt ? new Date(data.session.finishedAt).toLocaleString("nl-NL", { dateStyle: "long", timeStyle: "short" }) : "Nog niet afgerond"} · code {data.session.code}
            {data.session.isTest && <Badge tone="warn" className="ml-2">Test</Badge>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/sessions/${sessionId}/export?format=xlsx`} className="inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold ring-1 ring-line hover:bg-panel">
            <Download className="size-4" /> Excel
          </a>
          <a href={`/api/sessions/${sessionId}/export?format=csv`} className="inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold ring-1 ring-line hover:bg-panel">
            <Download className="size-4" /> CSV
          </a>
          <a href={`/api/sessions/${sessionId}/backup`} className="inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold ring-1 ring-line hover:bg-panel">
            <Download className="size-4" /> Back-up
          </a>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Teams" value={String(data.totals.teams)} />
        <Stat label="Antwoorden" value={String(data.totals.answers)} />
        <Stat label="Gemiddeld goed" value={data.totals.pct === null ? "—" : `${data.totals.pct}%`} />
        <Stat label="Grootste stijger" value={comeback?.value ?? "—"} detail={comeback?.detail} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Panel title="Eindstand">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted">
                <tr className="border-b border-line">
                  <th className="px-3 py-2 text-left font-medium">#</th>
                  <th className="px-3 py-2 text-left font-medium">Team</th>
                  {rounds.map((r) => (
                    <th key={r.id} className="px-2 py-2 text-right font-medium" title={r.title}>
                      R{r.number}
                    </th>
                  ))}
                  <th className="px-3 py-2 text-right font-semibold text-fg">Totaal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.leaderboard.map((t) => (
                  <tr key={t.team}>
                    <td className={cn("px-3 py-2 font-display font-bold", t.rank === 1 ? "text-gold" : t.rank === 2 ? "text-silver" : t.rank === 3 ? "text-bronze" : "text-muted")}>{t.rank}</td>
                    <td className="px-3 py-2 font-semibold">{t.team}</td>
                    {rounds.map((r) => (
                      <td key={r.id} className="px-2 py-2 text-right tabular-nums text-muted">
                        {fmt(t.perRound[data.rounds.indexOf(r)] ?? 0)}
                      </td>
                    ))}
                    <td className="px-3 py-2 text-right font-bold tabular-nums">{fmt(t.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {data.leaderboard.length === 0 && <p className="px-4 py-6 text-center text-sm text-muted">Er hebben geen teams meegedaan.</p>}
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel title="Verloop van de stand">
            <div className="p-3" data-theme="dark">
              <div className="rounded-xl bg-ink p-3 text-white">{w.chart.labels.length > 1 ? <RankChart data={w} animate={false} className="h-64" /> : <p className="py-10 text-center text-sm text-white/60">Te weinig onthulde vragen voor een grafiek.</p>}</div>
            </div>
          </Panel>
          <Panel title="Delen">
            <div className="space-y-3 p-4 text-sm">
              <p className="text-muted">Download een samenvatting als afbeelding, bijvoorbeeld voor de groepsapp.</p>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => setPng("landscape")} loading={png === "landscape"} icon={<ImageDown className="size-4" />}>
                  Liggend 1920×1080
                </Button>
                <Button onClick={() => setPng("portrait")} loading={png === "portrait"} icon={<ImageDown className="size-4" />}>
                  Staand 1080×1920
                </Button>
              </div>
            </div>
          </Panel>
        </div>
      </div>

      <h2 className="mb-3 mt-8 text-lg font-semibold">Per ronde</h2>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {rounds.map((r) => (
          <div key={r.id} className="rounded-2xl bg-panel p-4 ring-1 ring-line">
            <p className="text-xs text-muted">Ronde {r.number}</p>
            <p className="font-semibold">{r.title}</p>
            <p className="mt-2 text-sm">
              <Trophy className="mr-1 inline size-4 text-gold" />
              {r.bestTeams.length ? `${r.bestTeams.join(", ")} (${fmt(r.bestPoints)} pt)` : "—"}
            </p>
            <p className="text-sm text-muted">{r.pct === null ? "Niet gespeeld" : `${r.pct}% goed gemiddeld`}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {data.hardest && <Stat label="Moeilijkste vraag" value={`${data.hardest.pct ?? 0}% goed`} detail={data.hardest.text} />}
        {data.easiest && <Stat label="Makkelijkste vraag" value={`${data.easiest.pct ?? 0}% goed`} detail={data.easiest.text} />}
      </div>

      <h2 className="mb-3 mt-8 text-lg font-semibold">Alle vragen en antwoorden</h2>
      <div className="space-y-2">
        {data.rounds.map((r) =>
          r.questions.map((q) => {
            const key = q.id;
            const isOpen = open === key;
            return (
              <div key={key} className="rounded-xl bg-panel ring-1 ring-line">
                <button onClick={() => setOpen(isOpen ? null : key)} className="flex w-full items-center gap-3 px-4 py-3 text-left" aria-expanded={isOpen}>
                  <span className="w-14 shrink-0 text-xs text-muted">
                    {r.tiebreak ? "Beslis." : `R${r.number}`} · {q.number}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{q.text || q.type}</span>
                  {q.invalidated && <Badge tone="bad">Vervallen</Badge>}
                  {q.skipped && <Badge>Overgeslagen</Badge>}
                  {q.pct !== null && <span className={cn("text-sm font-semibold tabular-nums", q.pct >= 66 ? "text-good" : q.pct <= 33 ? "text-bad" : "text-gold")}>{q.pct}%</span>}
                  <ChevronDown className={cn("size-4 shrink-0 text-muted transition-transform", isOpen && "rotate-180")} />
                </button>
                {isOpen && (
                  <div className="border-t border-line px-4 py-3 text-sm">
                    <p className="mb-2">
                      <span className="text-muted">Correct:</span> <span className="font-semibold text-good">{q.answer}</span> <span className="text-muted">· {q.type}</span>
                    </p>
                    {q.rows.length ? (
                      <ul className="divide-y divide-line">
                        {q.rows.map((a, i) => (
                          <li key={i} className="flex items-center gap-3 py-1.5">
                            <span className="w-40 shrink-0 truncate font-medium">{a.team}</span>
                            <span className="min-w-0 flex-1 break-words">{a.text}</span>
                            {a.funny && <Badge tone="gold">grappig</Badge>}
                            <span className={cn("w-12 text-right font-semibold tabular-nums", a.points > 0 ? "text-good" : a.status === "review" ? "text-gold" : "text-muted")}>{a.status === "review" ? "?" : fmt(a.points)}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-muted">Geen antwoorden.</p>
                    )}
                  </div>
                )}
              </div>
            );
          }),
        )}
      </div>

      {data.adjustments.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 text-lg font-semibold">Scorecorrecties</h2>
          <Panel>
            <ul className="divide-y divide-line">
              {data.adjustments.map((a, i) => (
                <li key={i} className="flex gap-3 px-4 py-2 text-sm">
                  <span className={cn("w-12 font-bold tabular-nums", a.points >= 0 ? "text-good" : "text-bad")}>
                    {a.points > 0 ? "+" : ""}
                    {fmt(Number(a.points))}
                  </span>
                  <span className="font-semibold">{a.team}</span>
                  <span className="text-muted">{a.reason}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </>
      )}

      {/* kaart op ware grootte, buiten beeld, voor de PNG */}
      {png && (
        <div ref={cardRef} aria-hidden className="pointer-events-none fixed left-[-10000px] top-0" style={{ width: png === "landscape" ? 1920 : 1080, height: png === "landscape" ? 1080 : 1920, ["--card-w" as string]: png === "landscape" ? "1920px" : "1080px" }} data-theme="dark">
          <SummaryCard data={w} orientation={png} className="size-full" />
        </div>
      )}
    </HostShell>
  );
}

function Stat({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="rounded-2xl bg-panel px-4 py-3 ring-1 ring-line">
      <p className="text-xs text-muted">{label}</p>
      <p className="font-display mt-1 truncate text-xl font-bold">{value}</p>
      {detail && <p className="mt-0.5 line-clamp-2 text-xs text-muted">{detail}</p>}
    </div>
  );
}
