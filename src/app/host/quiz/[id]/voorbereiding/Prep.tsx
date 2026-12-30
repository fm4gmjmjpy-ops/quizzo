"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ClipboardCopy, ExternalLink, Film, Pause, Play, Search, Scissors } from "lucide-react";
import { HostShell } from "@/components/host/HostShell";
import { MediaField } from "@/components/host/MediaField";
import { Badge, Button, cn, Input, Select, Toggle, useToast } from "@/components/ui";
import { api } from "@/lib/api";
import {
  assetStatus,
  displayAnswerOf,
  QUESTION_TYPE_LABELS,
  VERIFICATION_LABELS,
  VERIFICATION_STATUSES,
  type Clip,
  type Question,
  type Quiz,
} from "@/shared/quiz";

type Status = ReturnType<typeof assetStatus>;
const STATUS_LABEL: Record<Status, string> = { ready: "Gereed", missing: "Ontbreekt", check: "Controle vereist", optional: "Optioneel" };
const STATUS_TONE: Record<Status, "good" | "bad" | "warn" | "neutral"> = { ready: "good", missing: "bad", check: "warn", optional: "neutral" };

export default function Prep({ initial }: { initial: Quiz }) {
  const [quiz, setQuiz] = useState<Quiz>(initial);
  const [filter, setFilter] = useState<"all" | Status | "disabled">("all");
  const [round, setRound] = useState<number | "all">("all");
  const [save, setSave] = useState<"saved" | "saving" | "dirty" | "error">("saved");
  const toast = useToast();

  /* autosave */
  const latest = useRef(quiz);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busy = useRef(false);
  const again = useRef(false);
  const flush = useCallback(async () => {
    if (busy.current) {
      again.current = true;
      return;
    }
    busy.current = true;
    setSave("saving");
    try {
      await api(`/api/quizzes/${latest.current.id}`, { method: "PUT", json: latest.current });
      setSave(again.current ? "dirty" : "saved");
    } catch (e) {
      setSave("error");
      toast((e as Error).message, "bad");
    } finally {
      busy.current = false;
      if (again.current) {
        again.current = false;
        void flush();
      }
    }
  }, [toast]);
  useEffect(() => {
    latest.current = quiz;
  }, [quiz]);
  const patch = (ri: number, qi: number, fn: (q: Question) => Question) => {
    setQuiz((qz) => {
      const next = { ...qz, rounds: qz.rounds.map((r, i) => (i !== ri ? r : { ...r, questions: r.questions.map((q, j) => (j !== qi ? q : fn(q))) })) };
      latest.current = next;
      return next;
    });
    setSave("dirty");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 700);
  };
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (save !== "saved") e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [save]);

  const all = useMemo(() => quiz.rounds.flatMap((r, ri) => r.questions.map((q, qi) => ({ q, r, ri, qi, status: assetStatus(q) }))), [quiz]);
  const active = all.filter((x) => !x.q.meta.disabled);
  const counts = { ready: 0, missing: 0, check: 0, optional: 0 } as Record<Status, number>;
  for (const x of active) counts[x.status]++;
  const gereed = counts.ready + counts.optional;
  const missingAi = all.filter((x) => x.q.meta.prompt && !x.q.image).length;
  const [attaching, setAttaching] = useState(false);
  const attachImages = async () => {
    setAttaching(true);
    try {
      if (timer.current) clearTimeout(timer.current);
      await flush();
      const r = await api<{ attached: number }>(`/api/quizzes/${quiz.id}/psmr-beelden`, { method: "POST" });
      toast(r.attached ? `${r.attached} beelden toegevoegd.` : "Er waren geen beelden meer te koppelen.", "good");
      window.location.reload();
    } catch (e) {
      toast((e as Error).message, "bad");
      setAttaching(false);
    }
  };
  const shown = all.filter((x) => (round === "all" || x.ri === round) && (filter === "all" ? true : filter === "disabled" ? x.q.meta.disabled : x.status === filter && !x.q.meta.disabled));

  return (
    <HostShell
      wide
      title="Voorbereiding"
      back={{ href: `/host/quiz/${quiz.id}`, label: quiz.title }}
      actions={
        <span className="text-xs text-muted" aria-live="polite">
          {save === "saving" ? "Opslaan…" : save === "dirty" ? "Wijzigingen…" : save === "error" ? "Opslaan mislukt" : "Opgeslagen"}
        </span>
      }
    >
      <div className="mb-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold uppercase">{quiz.title}</h1>
          <p className="mt-1 max-w-3xl text-sm text-muted">
            Upload hier de media, controleer bronnen en zet antwoorden op ‘Geverifieerd’. Een onderdeel is <b>gereed</b> als de benodigde media aanwezig is en het antwoord is geverifieerd. ‘Optioneel’ betekent: speelbaar, extra media mag nog.
          </p>
        </div>
        <div className="rounded-2xl bg-panel p-4 ring-1 ring-line">
          <p className="font-display text-4xl font-extrabold tabular-nums">
            {gereed}/{active.length} <span className="text-lg font-bold text-muted">gereed</span>
          </p>
          <div className="mt-2 h-2 w-64 overflow-hidden rounded-full bg-fg/10">
            <div className="h-full bg-good" style={{ width: `${(gereed / Math.max(1, active.length)) * 100}%` }} />
          </div>
          <p className="mt-2 flex flex-wrap gap-1.5 text-xs">
            <Badge tone="good">{counts.ready} gereed</Badge>
            <Badge tone="neutral">{counts.optional} optioneel</Badge>
            <Badge tone="bad">{counts.missing} ontbreekt</Badge>
            <Badge tone="warn">{counts.check} controle vereist</Badge>
          </p>
        </div>
      </div>

      {missingAi > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-volt/10 p-4 ring-1 ring-volt/40">
          <p className="text-sm">
            <b>{missingAi} AI-beelden</b> (ronde 4 en de challenges) zitten al in de app maar staan nog niet in deze quiz.
          </p>
          <button onClick={attachImages} disabled={attaching} className="rounded-full bg-volt px-4 py-2 text-sm font-bold text-white disabled:opacity-60">
            {attaching ? "Bezig…" : "Beelden in de quiz zetten"}
          </button>
        </div>
      )}

      <div className="sticky top-14 z-20 -mx-4 mb-4 flex flex-wrap items-center gap-2 border-b border-line bg-bg/90 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6">
        <Select value={String(round)} onChange={(e) => setRound(e.target.value === "all" ? "all" : Number(e.target.value))} className="!w-auto" aria-label="Ronde">
          <option value="all">Alle rondes</option>
          {quiz.rounds.map((r, i) => (
            <option key={r.id} value={i}>
              Ronde {i + 1}: {r.title}
            </option>
          ))}
        </Select>
        {(["all", "missing", "check", "optional", "ready", "disabled"] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={cn("rounded-full px-3 py-1 text-sm font-semibold ring-1 ring-line", filter === f ? "bg-volt text-white ring-volt" : "hover:bg-panel-2")}>
            {f === "all" ? "Alles" : f === "disabled" ? "Uitgeschakeld" : STATUS_LABEL[f]}
          </button>
        ))}
      </div>

      <div className="grid gap-3">
        {shown.map(({ q, r, ri, qi, status }) => (
          <QuestionCard key={q.id} q={q} label={`R${ri + 1} · ${q.type === "challenge" ? "Opdracht" : "Vraag"} ${qi + 1}`} round={r.title} status={status} onChange={(fn) => patch(ri, qi, fn)} />
        ))}
        {!shown.length && <p className="py-10 text-center text-muted">Niets te tonen met dit filter.</p>}
      </div>
    </HostShell>
  );
}

function copy(text: string, toast: (m: string, t?: any) => void, what: string) {
  void navigator.clipboard.writeText(text).then(
    () => toast(`${what} gekopieerd`, "good"),
    () => toast("Kopiëren lukt niet in deze browser. Selecteer de tekst handmatig.", "bad"),
  );
}

function QuestionCard({ q, label, round, status, onChange }: { q: Question; label: string; round: string; status: Status; onChange: (fn: (q: Question) => Question) => void }) {
  const toast = useToast();
  const [showPrompt, setShowPrompt] = useState(false);
  const m = q.meta;
  const setMeta = (p: Partial<Question["meta"]>) => onChange((x) => ({ ...x, meta: { ...x.meta, ...p } }));
  const needsVideo = m.needs === "video" || q.format === "video";
  const searchUrl = m.searchTerm ? (needsVideo ? `https://www.youtube.com/results?search_query=${encodeURIComponent(m.searchTerm)}` : `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(m.searchTerm)}`) : null;
  return (
    <article className={cn("rounded-2xl bg-panel p-4 ring-1 ring-line", m.disabled && "opacity-55")}>
      <header className="flex flex-wrap items-start gap-2">
        <span className="font-display rounded-md bg-volt px-2 py-0.5 text-sm font-bold text-white">{label}</span>
        <Badge tone={STATUS_TONE[status]}>{m.disabled ? "Uitgeschakeld" : STATUS_LABEL[status]}</Badge>
        <Badge>{QUESTION_TYPE_LABELS[q.type]}</Badge>
        <span className="text-xs text-muted">{round}</span>
        <div className="ml-auto">
          <Toggle checked={m.disabled} onChange={(v) => setMeta({ disabled: v })} label="Vraag uitschakelen" />
        </div>
      </header>
      <p className="mt-2 font-medium">{q.review ? `Review: “${q.review.text}”` : q.text}</p>
      <p className="mt-1 text-sm">
        <span className="text-muted">Antwoord: </span>
        <span className="font-semibold text-good">{displayAnswerOf(q) || "–"}</span>
      </p>
      {q.notes && <p className="mt-1 text-xs text-muted">{q.notes}</p>}

      <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* verificatie */}
        <div className="grid content-start gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Select value={m.verification} onChange={(e) => setMeta({ verification: e.target.value as any })} className="!w-auto" aria-label="Verificatiestatus">
              {VERIFICATION_STATUSES.map((v) => (
                <option key={v} value={v}>
                  {VERIFICATION_LABELS[v]}
                </option>
              ))}
            </Select>
            {m.verification === "verified" ? <Check className="size-4 text-good" /> : null}
          </div>
          <Input value={m.sourceUrl} onChange={(e) => setMeta({ sourceUrl: e.target.value })} placeholder="Bronlink (https://…)" aria-label="Bronlink" />
          {m.sourceUrl && /^https?:\/\//.test(m.sourceUrl) && (
            <a href={m.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-1 text-xs text-volt-soft hover:underline">
              Bron openen <ExternalLink className="size-3" />
            </a>
          )}
          {m.sourceNote && <p className="text-xs text-muted">{m.sourceNote}</p>}
          {m.mediaNote && <p className="rounded-lg bg-gold/10 px-2 py-1.5 text-xs text-fg/85">{m.mediaNote}</p>}
          {m.searchTerm && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-muted">Zoekterm:</span>
              <code className="rounded bg-panel-2 px-1.5 py-0.5">{m.searchTerm}</code>
              <Button size="sm" onClick={() => copy(m.searchTerm, toast, "Zoekterm")} icon={<ClipboardCopy className="size-3.5" />}>
                Kopieer
              </Button>
              {searchUrl && (
                <a href={searchUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-volt-soft hover:underline">
                  <Search className="size-3" /> Zoeken
                </a>
              )}
            </div>
          )}
          {m.prompt && (
            <div className="rounded-xl bg-panel-2 p-2 ring-1 ring-line">
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="primary" onClick={() => copy(m.prompt, toast, "Generatieprompt")} icon={<ClipboardCopy className="size-3.5" />}>
                  KOPIEER GENERATIEPROMPT
                </Button>
                <button className="text-xs text-muted underline-offset-2 hover:underline" onClick={() => setShowPrompt((s) => !s)}>
                  {showPrompt ? "Verberg prompt" : "Toon prompt"}
                </button>
              </div>
              {showPrompt && <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-fg/80">{m.prompt}</p>}
            </div>
          )}
        </div>

        {/* media */}
        <div className="grid content-start gap-3 sm:grid-cols-2">
          {needsVideo ? (
            <div className="sm:col-span-2">
              <MediaField kind="video" label="Videofragment (MP4)" value={q.video} onChange={(id) => onChange((x) => ({ ...x, video: id }))} />
              {q.video && <ClipTrimmer src={`/api/media/${q.video}`} clip={q.clip} onChange={(c) => onChange((x) => ({ ...x, clip: c }))} />}
            </div>
          ) : q.type !== "challenge" || m.prompt ? (
            <MediaField kind="image" label={q.format === "review" ? "Afbeelding bij de vraag (optioneel)" : q.type === "challenge" ? "Afbeelding bij de opdracht" : "Vraagafbeelding"} value={q.image} onChange={(id) => onChange((x) => ({ ...x, image: id }))} />
          ) : null}
          {!needsVideo && q.type !== "challenge" && (
            <MediaField kind="image" label={q.format === "review" ? "Locatiefoto (bij onthulling)" : "Antwoordafbeelding"} value={q.answerImage} onChange={(id) => onChange((x) => ({ ...x, answerImage: id }))} />
          )}
        </div>
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Videotrimmer: vraagdeel en onthuldeel instellen                      */
/* ------------------------------------------------------------------ */

function ClipTrimmer({ src, clip, onChange }: { src: string; clip: Clip | null; onChange: (c: Clip) => void }) {
  const v = useRef<HTMLVideoElement>(null);
  const c: Clip = clip ?? { start: 0, stop: null, revealStart: null, revealStop: null, sourceUrl: "" };
  const [range, setRange] = useState<{ from: number; to: number | null } | null>(null);
  const [now, setNow] = useState(0);
  const set = (k: keyof Clip, val: number | null) => onChange({ ...c, [k]: val === null ? null : Math.round(val * 10) / 10 });
  const here = () => v.current?.currentTime ?? 0;
  const playRange = (from: number, to: number | null) => {
    const el = v.current;
    if (!el) return;
    el.currentTime = from;
    setRange({ from, to });
    void el.play();
  };
  const fmt = (s: number | null) => (s === null ? "–" : `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`);
  const num = (k: keyof Clip, labelText: string) => (
    <label className="grid gap-1 text-xs">
      <span className="text-muted">{labelText}</span>
      <div className="flex gap-1">
        <Input type="number" step="0.1" min="0" value={(c[k] as number | null) ?? ""} onChange={(e) => set(k, e.target.value === "" ? null : Number(e.target.value))} className="!h-8 !text-sm" />
        <Button size="sm" onClick={() => set(k, here())} title="Huidige tijd overnemen">
          Nu
        </Button>
      </div>
    </label>
  );
  return (
    <div className="mt-2 rounded-xl bg-panel-2 p-3 ring-1 ring-line">
      <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
        <Scissors className="size-4" /> Fragment instellen
      </p>
      <video
        ref={v}
        src={src}
        controls
        preload="metadata"
        className="max-h-56 w-full bg-black"
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          setNow(el.currentTime);
          if (range?.to != null && el.currentTime >= range.to) {
            el.pause();
            setRange(null);
          }
        }}
      />
      <p className="mt-1 text-xs text-muted">Positie: {fmt(now)} · speel af, pauzeer op het juiste moment en klik ‘Nu’.</p>
      <div className="mt-2 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {num("start", "Vraagdeel start (s)")}
        {num("stop", "Vraagdeel stop: vlak vóór de uitspraak")}
        {num("revealStart", "Onthulling start (s)")}
        {num("revealStop", "Onthulling stop (s)")}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => playRange(c.start, c.stop)} icon={<Play className="size-3.5" />}>
          Speel vraagdeel
        </Button>
        <Button size="sm" onClick={() => c.revealStart !== null && playRange(c.revealStart, c.revealStop)} disabled={c.revealStart === null} icon={<Film className="size-3.5" />}>
          Speel onthulling
        </Button>
        <Button size="sm" onClick={() => v.current?.pause()} icon={<Pause className="size-3.5" />}>
          Pauze
        </Button>
      </div>
      <Input value={c.sourceUrl} onChange={(e) => onChange({ ...c, sourceUrl: e.target.value })} placeholder="Bronlink van het originele fragment" className="mt-2 !h-8 !text-sm" />
    </div>
  );
}
