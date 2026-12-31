"use client";

import { Ban, Dices, RotateCcw, SkipForward, Undo2 } from "lucide-react";
import { useEffect, useState } from "react";
import { adjeFree, adjeTasks } from "@/shared/game";
import { Badge, Button, Select, cn } from "@/components/ui";
import { useLive } from "./ctx";
import { useLang, useT, useTE } from "@/components/i18n";

const STEPS = ["Intro", "Rondeverliezers", "Winnaars kiezen", "Afrekening"];

/** Regiepaneel: De Adjes-afrekening (feestopdrachten, los van de punten) */
export function AdjesControls() {
  const tr = useT();
  const te = useTE();
  const lang = useLang();
  const { v, send } = useLive();
  const a = v.adjes;
  const teams = v.teams;
  const [winners, setWinners] = useState<string[]>([]);
  const [losers, setLosers] = useState<string[]>([]);
  useEffect(() => {
    if (a) {
      setWinners(a.winners);
      setLosers(a.losers);
    }
  }, [a?.winners.join(), a?.losers.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!a) return null;
  const name = (id: string | null) => teams.find((t) => t.id === id)?.name ?? "?";
  const pts = (id: string) => (a.points[id] !== undefined ? ` (${a.points[id]} pt)` : "");
  const dirty = winners.join() !== a.winners.join() || losers.join() !== a.losers.join();
  const overlap = winners.some((w) => losers.includes(w));
  const slot = (list: string[], set: (x: string[]) => void, i: number, label: string) => (
    <Select key={label + i} aria-label={`${label} ${i + 1}`} value={list[i] ?? ""} onChange={(e) => {
      const next = [...list];
      if (e.target.value) next[i] = e.target.value;
      else next.splice(i, 1);
      set(next.filter(Boolean));
    }}>
      <option value="">{tr("— geen —")}</option>
      {teams.map((t) => (
        <option key={t.id} value={t.id}>
          {t.name}
          {pts(t.id)}
        </option>
      ))}
    </Select>
  );
  return (
    <section className="rounded-2xl bg-panel p-4 ring-1 ring-line" aria-label={tr("De Adjes-afrekening")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg font-extrabold uppercase">{tr("De Adjes-afrekening · ronde")} {a.roundNumber}</h3>
        <div className="flex gap-1">
          {STEPS.map((s, i) => (
            <button key={s} onClick={() => send({ type: "adjes", op: "step", delta: i - a.step })} className={cn("rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-line", i === a.step ? "bg-volt text-white ring-volt" : "hover:bg-panel-2")}>
              {i + 1}. {tr(s)}
            </button>
          ))}
        </div>
      </div>
      {(a.tie || a.few) && (
        <p className="mt-2 rounded-xl bg-gold/15 px-3 py-2 text-sm text-gold ring-1 ring-gold/40">
          {a.few ? tr("Minder dan vier teams: kies zelf wie winnaar en verliezer is (of sla over).") : tr("Gelijke rondescore op de grens: controleer de teams en kies zelf.")}
        </p>
      )}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <p className="mb-1 text-xs font-bold uppercase text-muted">{tr("Rondewinnaars (delen uit)")}</p>
          <div className="grid gap-1.5">{[0, 1].map((i) => slot(winners, setWinners, i, tr("Winnaar")))}</div>
        </div>
        <div>
          <p className="mb-1 text-xs font-bold uppercase text-muted">{tr("Rondeverliezers (krijgen een Adje)")}</p>
          <div className="grid gap-1.5">{[0, 1].map((i) => slot(losers, setLosers, i, tr("Verliezer")))}</div>
        </div>
      </div>
      {dirty && (
        <div className="mt-2 flex items-center gap-2">
          <Button size="sm" variant="primary" disabled={overlap} onClick={() => send({ type: "adjes", op: "set", winners, losers })}>
            {tr("Teams vastzetten")}
          </Button>
          {overlap && <span className="text-sm text-bad">{tr("Een team kan niet tegelijk winnaar en verliezer zijn.")}</span>}
        </div>
      )}

      <p className="mb-1 mt-4 text-xs font-bold uppercase text-muted">{tr("Uitdelen namens de winnaars")}</p>
      <div className="grid gap-1.5 sm:grid-cols-2">
        {a.winners.map((w) => {
          const pick = a.assignments.find((x) => x.from === w);
          return (
            <label key={w} className="flex items-center gap-2 text-sm">
              <span className="w-28 shrink-0 truncate font-semibold">{name(w)}</span>
              <Select aria-label={tr("Keuze van {name}", { name: name(w) })} value={pick?.to ?? ""} onChange={(e) => e.target.value && send({ type: "adjes", op: "pick", from: w, to: e.target.value })}>
                <option value="">{a.step >= 2 ? tr("Kiest op de telefoon…") : tr("Nog niet aan de beurt")}</option>
                {teams.filter((t) => t.id !== w).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </label>
          );
        })}
      </div>

      <p className="mb-1 mt-4 text-xs font-bold uppercase text-muted">{tr("Opdrachten")}</p>
      <ul className="grid gap-1.5">
        {a.assignments.map((x) => (
          <li key={x.id} className={cn("flex flex-wrap items-center gap-2 rounded-xl bg-panel-2 px-3 py-2 text-sm", x.cancelled && "opacity-60")}>
            <Badge tone={x.from ? "warn" : "bad"}>{x.from ? name(x.from) : tr("Rondeverlies")}</Badge>
            <span className="font-semibold">→ {name(x.to)}</span>
            <Select className="!w-auto min-w-0 flex-1" aria-label={tr("Opdracht")} value={x.task === null ? "" : String(x.task)} onChange={(e) => send({ type: "adjes", op: "task", id: x.id, task: e.target.value === "" ? null : Number(e.target.value) })}>
              <option value="">{adjeFree(lang)}</option>
              {adjeTasks(lang).map((t, i) => (
                <option key={i} value={i}>
                  {t}
                </option>
              ))}
            </Select>
            <Button size="sm" onClick={() => send({ type: "adjes", op: "spin", id: x.id })} icon={<Dices className="size-4" />}>
              {tr("Rad")}
            </Button>
            <Button size="sm" variant={x.cancelled ? "secondary" : "danger"} onClick={() => send({ type: "adjes", op: "cancel", id: x.id, cancelled: !x.cancelled })} icon={x.cancelled ? <Undo2 className="size-4" /> : <Ban className="size-4" />}>
              {x.cancelled ? tr("Terugzetten") : tr("Annuleren")}
            </Button>
          </li>
        ))}
        {!a.assignments.length && <li className="text-sm text-muted">{tr("Nog geen opdrachten.")}</li>}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={() => send({ type: "adjes", op: "start" }, { confirm: { title: tr("Opnieuw berekenen?"), message: tr("De teams worden opnieuw bepaald op basis van de rondepunten. Keuzes vervallen."), confirmLabel: tr("Opnieuw") } })} icon={<RotateCcw className="size-4" />}>
          {tr("Opnieuw berekenen")}
        </Button>
        <Button variant="secondary" onClick={() => send({ type: "adjes", op: "skip" })} icon={<SkipForward className="size-4" />}>
          {tr("Afrekening overslaan")}
        </Button>
      </div>
    </section>
  );
}
