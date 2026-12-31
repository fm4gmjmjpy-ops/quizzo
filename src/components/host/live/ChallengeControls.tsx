"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Eye, EyeOff, Minus, Plus, RotateCcw, Search, Square, Timer, X } from "lucide-react";
import { Badge, Button, Input, Select, cn } from "@/components/ui";
import { useLive } from "./ctx";
import { useT, useTE } from "@/components/i18n";

type Result = "passed" | "failed" | "skipped" | "pending";

/** Regiepaneel voor fysieke challenges: hulpmiddel bedienen en per team beoordelen (+2 / −1 / 0). */
export function ChallengeControls() {
  const tr = useT();
  const te = useTE();
  const { v, send } = useLive();
  const h = v.host;
  const q = h.question;
  if (!q || q.type !== "challenge" || !q.challenge) return null;
  const c = q.challenge;
  const tool = v.tool && v.tool.questionId === q.id ? v.tool : null;
  const entries = new Map(v.challengeEntries.map((e) => [e.teamId, e]));
  const results = new Map((h.reveal?.challengeResults ?? []).map((r) => [r.teamId, r.result as Result]));
  const teams = h.teams;
  const joined = v.challengeEntries.filter((e) => e.join).length;
  const activeTeam = tool?.teamId ? teams.find((t) => t.id === tool.teamId) : null;

  const judge = (teamId: string, result: "passed" | "failed" | "skipped" | "reset") => send({ type: "challengeJudge", teamId, result }, { quiet: true });

  /* automatische uitslag voor het actieve team */
  let auto: "passed" | "failed" | null = null;
  if (tool) {
    if (c.tool === "stopwatch" && tool.elapsedMs !== null && c.min !== null && c.max !== null) {
      const s = tool.elapsedMs / 1000;
      auto = s >= c.min && s <= c.max ? "passed" : "failed";
    }
    if (c.tool === "length" && tool.value !== null && c.min !== null && c.max !== null) auto = tool.value >= c.min && tool.value <= c.max ? "passed" : "failed";
    if (c.tool === "judges") {
      const good = tool.marks.filter((m) => m === true).length;
      const decided = tool.marks.filter((m) => m !== null).length;
      if (good >= c.needed) auto = "passed";
      else if (good + (tool.marks.length - decided) < c.needed) auto = "failed";
    }
    if (c.tool === "attempts") {
      if (tool.marks.some((m) => m === true)) auto = "passed";
      else if (tool.marks.every((m) => m === false)) auto = "failed";
    }
    if (c.tool === "counter" && c.target !== null && tool.count >= c.target) auto = "passed";
  }

  return (
    <div className="rounded-2xl bg-panel-2 p-4 ring-1 ring-volt/40 sm:col-span-2 2xl:col-span-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-display rounded bg-volt px-2 py-0.5 text-sm font-bold uppercase text-white">{tr("Challenge")}</span>
        <span className="font-semibold">{q.text}</span>
        <Badge tone="good">+{q.points} {tr("geslaagd")}</Badge>
        <Badge tone="bad">−{q.penalty} {tr("mislukt")}</Badge>
        <Badge>{tr("0 overgeslagen")}</Badge>
        <span className="ml-auto text-sm text-muted">{joined} {joined === 1 ? tr("team doet") : tr("teams doen")} {tr("mee")}</span>
      </div>
      <p className="mt-2 text-sm text-fg/80">{c.criteria}</p>

      {c.tool !== "none" && (
        <div className="mt-4 rounded-xl bg-panel p-3 ring-1 ring-line">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold">{tr("Hulpmiddel voor")}</span>
            <Select value={tool?.teamId ?? ""} onChange={(e) => send({ type: "tool", op: "team", teamId: e.target.value || null }, { quiet: true })} className="!h-9 !w-auto" aria-label={tr("Team voor het hulpmiddel")}>
              <option value="">{tr("Kies een team…")}</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {entries.get(t.id)?.join ? tr(" (doet mee)") : ""}
                </option>
              ))}
            </Select>
            <Button size="sm" variant="ghost" onClick={() => send({ type: "tool", op: "reset" }, { quiet: true })} icon={<RotateCcw className="size-4" />}>
              {tr("Opnieuw")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => send({ type: "tool", op: tool?.revealed ? "hide" : "reveal" }, { quiet: true })} icon={tool?.revealed ? <EyeOff className="size-4" /> : <Eye className="size-4" />}>
              {tool?.revealed ? tr("Uitslag verbergen") : tr("Uitslag op scherm")}
            </Button>
          </div>
          <ToolBody tool={tool} c={c} />
          {activeTeam && auto && (
            <div className={cn("mt-3 flex flex-wrap items-center gap-2 rounded-lg px-3 py-2", auto === "passed" ? "bg-good/15" : "bg-bad/15")}>
              <span className="font-semibold">
                {tr("Voorstel:")} {activeTeam.name} {auto === "passed" ? tr("geslaagd") : tr("mislukt")}
              </span>
              <Button size="sm" variant={auto === "passed" ? "good" : "danger"} onClick={() => judge(activeTeam.id, auto!)}>
                {tr("Overnemen")}
              </Button>
            </div>
          )}
        </div>
      )}

      <div className="mt-4 grid gap-1.5">
        {teams.map((t) => {
          const e = entries.get(t.id);
          const r = results.get(t.id) ?? (e ? (e.join ? "pending" : "skipped") : null);
          return (
            <div key={t.id} className={cn("flex flex-wrap items-center gap-2 rounded-xl px-3 py-1.5 ring-1", r === "passed" ? "bg-good/10 ring-good/40" : r === "failed" ? "bg-bad/10 ring-bad/40" : "ring-line")}>
              <span className="min-w-0 flex-1 truncate font-semibold">{t.name}</span>
              <span className="text-xs text-muted">{!e ? tr("nog geen keuze") : e.join ? tr("doet mee") : tr("slaat over")}</span>
              {r && r !== "pending" && <Badge tone={r === "passed" ? "good" : r === "failed" ? "bad" : "neutral"}>{r === "passed" ? `+${q.points}` : r === "failed" ? `−${q.penalty}` : "0"}</Badge>}
              <Button size="sm" variant="good" onClick={() => judge(t.id, "passed")} icon={<Check className="size-4" />} aria-label={`${t.name} geslaagd`}>
                {tr("Geslaagd")}
              </Button>
              <Button size="sm" variant="danger" onClick={() => judge(t.id, "failed")} icon={<X className="size-4" />} aria-label={`${t.name} mislukt`}>
                {tr("Mislukt")}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => judge(t.id, "skipped")} aria-label={`${t.name} overgeslagen`}>
                {tr("Overgeslagen")}
              </Button>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-muted">{tr("Een nieuw oordeel vervangt het vorige. ‘Overgeslagen’ telt als niet meedoen (0 punten).")}</p>
    </div>
  );
}

function ToolBody({ tool, c }: { tool: NonNullable<ReturnType<typeof useLive>["v"]["tool"]> | null; c: NonNullable<NonNullable<ReturnType<typeof useLive>["v"]["host"]["question"]>["challenge"]> }) {
  const tr = useT();
  const te = useTE();
  const { send } = useLive();
  const t = (op: string, extra: Record<string, unknown> = {}) => send({ type: "tool", op, ...extra }, { quiet: true });
  switch (c.tool) {
    case "stopwatch": {
      const running = tool?.startedAt != null;
      return (
        <div className="flex flex-wrap items-center gap-3">
          {running ? (
            <Button size="lg" variant="primary" className="!h-16 !px-12 !text-2xl" onClick={() => t("stop")} icon={<Square className="size-6" />} kbd={tr("Spatie")}>
              STOP
            </Button>
          ) : (
            <Button size="lg" variant="good" className="!h-16 !px-12 !text-2xl" onClick={() => t("start")} icon={<Timer className="size-6" />}>
              START
            </Button>
          )}
          <span className="font-display text-3xl font-bold tabular-nums">{tool?.elapsedMs != null ? `${(tool.elapsedMs / 1000).toFixed(2).replace(".", ",")} s` : running ? tr("loopt… (blind op scherm)") : "–"}</span>
          <span className="text-sm text-muted">
            {tr("Doel")} {c.target} {tr("s · goed tussen")} {c.min} {tr("en")} {c.max} s
          </span>
        </div>
      );
    }
    case "judges":
    case "attempts":
      return (
        <div className="flex flex-wrap gap-2">
          {(tool?.marks ?? Array(c.count).fill(null)).map((m, i) => (
            <div key={i} className="flex flex-col items-center gap-1 rounded-lg bg-panel-2 p-2 ring-1 ring-line">
              <span className="text-xs text-muted">{c.tool === "judges" ? c.list[i] ?? `Smaak ${i + 1}` : `Poging ${i + 1}`}</span>
              <div className="flex gap-1">
                <Button size="sm" variant={m === true ? "good" : "secondary"} onClick={() => t("mark", { index: i, value: m === true ? null : true })} aria-label={tr("Goed")}>
                  <Check className="size-4" />
                </Button>
                <Button size="sm" variant={m === false ? "danger" : "secondary"} onClick={() => t("mark", { index: i, value: m === false ? null : false })} aria-label={tr("Fout")}>
                  <X className="size-4" />
                </Button>
              </div>
            </div>
          ))}
          {c.tool === "judges" && <p className="w-full text-xs text-muted">{tr("Geslaagd vanaf")} {c.needed} {tr("van de")} {c.count}.</p>}
        </div>
      );
    case "counter":
      return <CounterTool tool={tool} c={c} onOp={t} />;
    case "length":
      return <LengthTool tool={tool} c={c} onOp={t} />;
    default:
      return null;
  }
}

function CounterTool({ tool, c, onOp }: { tool: any; c: any; onOp: (op: string, extra?: Record<string, unknown>) => void }) {
  const tr = useT();
  const te = useTE();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  useEffect(() => {
    if (!tool || tool.count === 0) setPicked([]);
  }, [tool?.teamId, tool?.count === 0]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = useMemo(() => (c.list as string[]).filter((x) => x.toLowerCase().includes(query.toLowerCase())), [c.list, query]);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" onClick={() => onOp("dec")} aria-label={tr("Eén minder")}>
          <Minus className="size-5" />
        </Button>
        <span className="font-display w-24 text-center text-4xl font-bold tabular-nums">
          {tool?.count ?? 0}
          <span className="text-lg text-muted">/{c.target}</span>
        </span>
        <Button size="lg" variant="primary" onClick={() => onOp("inc")} aria-label={tr("Eén meer")}>
          <Plus className="size-5" />
        </Button>
      </div>
      {c.list.length > 0 && (
        <div className="mt-3">
          <div className="relative max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tr("Zoek land in de lijst")} className="!h-9 pl-8" />
          </div>
          <div className="mt-2 flex max-h-40 flex-wrap gap-1 overflow-auto">
            {list.map((x: string) => {
              const on = picked.includes(x);
              return (
                <button
                  key={x}
                  onClick={() => {
                    setPicked((p) => (on ? p.filter((y) => y !== x) : [...p, x]));
                    onOp(on ? "dec" : "inc");
                  }}
                  className={cn("rounded-full px-2 py-0.5 text-xs ring-1", on ? "bg-good/20 ring-good/50" : "ring-line hover:bg-panel-2")}
                >
                  {x}
                </button>
              );
            })}
          </div>
          <p className="mt-1 text-xs text-muted">{tr("Klik een genoemd land aan om het te tellen. De lijst is alleen voor jou; op het scherm verschijnt hij pas bij ‘Uitslag op scherm’.")}</p>
        </div>
      )}
    </div>
  );
}

function LengthTool({ tool, c, onOp }: { tool: any; c: any; onOp: (op: string, extra?: Record<string, unknown>) => void }) {
  const tr = useT();
  const te = useTE();
  const [val, setVal] = useState<string>(tool?.value != null ? String(tool.value) : "");
  useEffect(() => setVal(tool?.value != null ? String(tool.value) : ""), [tool?.value, tool?.teamId]);
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onOp("set", { value: val === "" ? null : Number(val.replace(",", ".")) });
      }}
    >
      <Input value={val} onChange={(e) => setVal(e.target.value)} inputMode="decimal" placeholder={tr("Gemeten lengte")} className="!h-10 !w-40" aria-label={tr("Gemeten lengte")} />
      <span className="text-sm">{c.unit}</span>
      <Button type="submit" variant="primary">
        {tr("Opslaan")}
      </Button>
      <span className="text-sm text-muted">
        {tr("Goed tussen")} {c.min} {tr("en")} {c.max} {c.unit}
      </span>
    </form>
  );
}
