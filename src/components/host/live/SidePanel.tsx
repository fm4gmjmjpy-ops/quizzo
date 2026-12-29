"use client";

import { useState } from "react";
import { Ban, Check, CircleDot, FlaskConical, ImageOff, KeyRound, MinusCircle, Pencil, Play, RotateCcw, Scale, Star, Trash2, UserPlus, UserX } from "lucide-react";
import { TeamAvatar } from "@/components/stage";
import { Badge, Button, Field, Input, Modal, Panel, Segmented, cn, useConfirm } from "@/components/ui";
import { QUESTION_TYPE_LABELS } from "@/shared/quiz";
import { useLive } from "./ctx";

type Tab = "teams" | "stand" | "verloop" | "meer";

export function SidePanel() {
  const { v } = useLive();
  const [tab, setTab] = useState<Tab>("teams");
  const pending = v.host.pending.length;
  return (
    <aside className="min-w-0 lg:sticky lg:top-[4.5rem] lg:max-h-[calc(100dvh-5.5rem)] lg:overflow-auto">
      <Segmented
        value={tab}
        onChange={setTab}
        className="mb-3 w-full [&_button]:flex-1"
        options={[
          { value: "teams", label: `Teams (${v.teams.length})` },
          { value: "stand", label: "Stand" },
          { value: "verloop", label: pending ? `Verloop · ${pending}` : "Verloop" },
          { value: "meer", label: "Meer" },
        ]}
      />
      {tab === "teams" && <TeamsTab />}
      {tab === "stand" && <StandTab />}
      {tab === "verloop" && <OutlineTab />}
      {tab === "meer" && <MoreTab />}
    </aside>
  );
}

/* ------------------------------------------------------------------ */

function TeamsTab() {
  const { v, send } = useLive();
  const confirm = useConfirm();
  const [rename, setRename] = useState<{ id: string; name: string } | null>(null);
  const [showCodes, setShowCodes] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const [added, setAdded] = useState<{ name: string; code: string } | null>(null);
  const h = v.host;
  const jokerRound = (id: string | null) => (id ? v.rounds.find((r) => r.id === id)?.title : null);
  return (
    <Panel
      title={`${h.teams.filter((t) => t.online).length} van ${h.teams.length} online`}
      actions={
        <>
          <Button size="sm" variant="ghost" onClick={() => setAdding("")} title="Team toevoegen" aria-label="Team toevoegen" icon={<UserPlus className="size-4" />} />
          <Button size="sm" variant="ghost" onClick={() => setShowCodes(!showCodes)} title="Herstelcodes tonen" icon={<KeyRound className="size-4" />} />
          <Button size="sm" variant={v.locked ? "danger" : "secondary"} onClick={() => send({ type: "lock", locked: !v.locked })}>
            {v.locked ? "Gesloten" : "Open"}
          </Button>
        </>
      }
    >
      {h.teams.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-muted">Nog niemand aangemeld. Laat spelers de QR-code scannen.</p>
      ) : (
        <ul className="divide-y divide-line">
          {h.teams.map((t) => (
            <li key={t.id} className="flex items-center gap-3 px-3 py-2">
              <div className="relative">
                <TeamAvatar avatar={t.avatar} photo={t.photo} name={t.name} size={34} />
                <span className={cn("absolute -bottom-0.5 -right-0.5 size-3 rounded-full ring-2 ring-[var(--color-panel)]", t.online ? "bg-good" : "bg-muted/50")} title={t.online ? "Online" : "Offline"} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate text-sm font-semibold">
                  {t.name}
                  {t.answered && <Check className="size-3.5 shrink-0 text-good" aria-label="Heeft geantwoord" />}
                </p>
                <p className="truncate text-xs text-muted">
                  {t.total} pt{t.rank ? ` · #${t.rank}` : ""}
                  {jokerRound(t.jokerRoundId) && <> · joker: {jokerRound(t.jokerRoundId)}</>}
                  {showCodes && <> · herstel: <span className="font-mono text-fg">{t.recoveryCode}</span></>}
                </p>
              </div>
              <div className="flex shrink-0">
                <button className="grid size-8 place-items-center rounded-lg text-muted hover:bg-panel-2 hover:text-fg" onClick={() => setRename({ id: t.id, name: t.name })} aria-label={`${t.name} hernoemen`} title="Hernoemen">
                  <Pencil className="size-3.5" />
                </button>
                {t.photo && (
                  <button className="grid size-8 place-items-center rounded-lg text-muted hover:bg-panel-2 hover:text-fg" onClick={() => send({ type: "removePhoto", teamId: t.id })} aria-label="Foto verwijderen" title="Foto verwijderen">
                    <ImageOff className="size-3.5" />
                  </button>
                )}
                <button
                  className="grid size-8 place-items-center rounded-lg text-muted hover:bg-bad/15 hover:text-bad"
                  onClick={async () => {
                    if (await confirm({ title: `${t.name} verwijderen?`, message: "Het team wordt uit de quiz gehaald. Je kunt het team later terugzetten; de punten blijven bewaard.", confirmLabel: "Verwijderen", danger: true }))
                      void send({ type: "removeTeam", teamId: t.id });
                  }}
                  aria-label={`${t.name} verwijderen`}
                  title="Verwijderen"
                >
                  <UserX className="size-3.5" />
                </button>
                <button
                  className="grid size-8 place-items-center rounded-lg text-muted hover:bg-bad/15 hover:text-bad"
                  onClick={async () => {
                    if (await confirm({ title: `${t.name} blokkeren?`, message: "Het team wordt verwijderd en deze naam kan niet opnieuw meedoen. Terugzetten heft de blokkade op.", confirmLabel: "Blokkeren", danger: true }))
                      void send({ type: "blockTeam", teamId: t.id });
                  }}
                  aria-label={`${t.name} blokkeren`}
                  title="Blokkeren"
                >
                  <Ban className="size-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {h.removedTeams.length > 0 && (
        <div className="border-t border-line px-3 py-2">
          <p className="mb-1 text-xs font-semibold text-muted">Verwijderd</p>
          {h.removedTeams.map((t) => (
            <div key={t.id} className="flex items-center justify-between py-1 text-sm">
              <span className="text-muted line-through">{t.name}</span>
              <Button size="sm" variant="ghost" onClick={() => send({ type: "restoreTeam", teamId: t.id })} icon={<RotateCcw className="size-3.5" />}>
                Terugzetten
              </Button>
            </div>
          ))}
        </div>
      )}
      <Modal
        open={!!rename}
        onClose={() => setRename(null)}
        title="Team hernoemen"
        footer={
          <Button
            variant="primary"
            onClick={async () => {
              if (rename && (await send({ type: "renameTeam", teamId: rename.id, name: rename.name }))) setRename(null);
            }}
          >
            Opslaan
          </Button>
        }
      >
        <Input autoFocus value={rename?.name ?? ""} maxLength={30} onChange={(e) => rename && setRename({ ...rename, name: e.target.value })} />
      </Modal>
      <Modal
        open={adding !== null}
        onClose={() => setAdding(null)}
        title="Team toevoegen"
        footer={
          <Button
            variant="primary"
            disabled={!adding?.trim()}
            onClick={async () => {
              const r = await send({ type: "addTeam", name: adding ?? "", avatar: "lichttoren" });
              if (r) {
                setAdded({ name: adding ?? "", code: r.recoveryCode ?? "" });
                setAdding(null);
              }
            }}
          >
            Toevoegen
          </Button>
        }
      >
        <Field label="Teamnaam" hint="Voor een team zonder telefoon. Met de herstelcode kan het team later alsnog inloggen.">
          <Input autoFocus value={adding ?? ""} maxLength={30} onChange={(e) => setAdding(e.target.value)} />
        </Field>
      </Modal>
      <Modal open={!!added} onClose={() => setAdded(null)} title="Team toegevoegd" footer={<Button onClick={() => setAdded(null)}>Sluiten</Button>}>
        <p>
          <b>{added?.name}</b> doet mee. Herstelcode: <span className="font-mono text-lg">{added?.code || "zie lijst"}</span>
        </p>
      </Modal>
    </Panel>
  );
}

/* ------------------------------------------------------------------ */

function StandTab() {
  const { v, send } = useLive();
  const h = v.host;
  const [adjust, setAdjust] = useState<{ teamId: string; name: string } | null>(null);
  const [which, setWhich] = useState<"full" | "public">("full");
  const rows = which === "full" ? h.leaderboardFull : h.leaderboardPublic;
  return (
    <div className="space-y-3">
      <Panel
        title="Stand"
        actions={<Segmented value={which} onChange={setWhich} options={[{ value: "full", label: "Actueel" }, { value: "public", label: "Zoals spelers zien" }]} className="[&_button]:px-2 [&_button]:py-1 [&_button]:text-xs" />}
      >
        {h.pending.length > 0 && <p className="border-b border-line bg-gold/10 px-4 py-2 text-xs font-medium text-gold">Let op: {h.pending.length} antwoorden zijn nog niet beoordeeld en tellen nu als 0.</p>}
        <ol className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.teamId} className="flex items-center gap-3 px-3 py-2">
              <span className={cn("w-7 text-center font-display text-sm font-bold", r.rank === 1 ? "text-gold" : r.rank === 2 ? "text-silver" : r.rank === 3 ? "text-bronze" : "text-muted")}>{r.rank}</span>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{r.name}</span>
              <span className="text-sm font-bold tabular-nums">{fmt(r.total)}</span>
              <button className="grid size-8 place-items-center rounded-lg text-muted hover:bg-panel-2 hover:text-fg" onClick={() => setAdjust({ teamId: r.teamId, name: r.name })} title="Score corrigeren" aria-label={`Score van ${r.name} corrigeren`}>
                <Scale className="size-4" />
              </button>
            </li>
          ))}
        </ol>
        {rows.length === 0 && <p className="px-4 py-6 text-center text-sm text-muted">Nog geen teams.</p>}
      </Panel>
      {h.adjustments.length > 0 && (
        <Panel title="Correcties">
          <ul className="divide-y divide-line">
            {h.adjustments.map((a) => (
              <li key={a.id} className={cn("flex items-center gap-2 px-3 py-2 text-sm", a.revoked && "opacity-50")}>
                <span className={cn("w-12 font-bold tabular-nums", a.points >= 0 ? "text-good" : "text-bad")}>
                  {a.points > 0 ? "+" : ""}
                  {fmt(Number(a.points))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="font-semibold">{a.teamName}</span> <span className="text-muted">— {a.reason}</span>
                </span>
                {!a.revoked ? (
                  <Button size="sm" variant="ghost" onClick={() => send({ type: "revokeAdjust", id: a.id })} title="Intrekken" icon={<MinusCircle className="size-4" />} aria-label="Correctie intrekken" />
                ) : (
                  <span className="text-xs">ingetrokken</span>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <AdjustModal target={adjust} onClose={() => setAdjust(null)} />
    </div>
  );
}

function AdjustModal({ target, onClose }: { target: { teamId: string; name: string } | null; onClose: () => void }) {
  const { send } = useLive();
  const [points, setPoints] = useState("1");
  const [reason, setReason] = useState("");
  return (
    <Modal
      open={!!target}
      onClose={onClose}
      title={`Score van ${target?.name ?? ""} corrigeren`}
      footer={
        <Button
          variant="primary"
          disabled={!reason.trim() || !Number(points.replace(",", "."))}
          onClick={async () => {
            if (target && (await send({ type: "adjust", teamId: target.teamId, points, reason }))) {
              setReason("");
              setPoints("1");
              onClose();
            }
          }}
        >
          Correctie opslaan
        </Button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-[120px_1fr]">
        <Field label="Punten" hint="Negatief om af te trekken.">
          <Input inputMode="decimal" value={points} onChange={(e) => setPoints(e.target.value)} />
        </Field>
        <Field label="Reden" hint="Wordt bewaard in de geschiedenis.">
          <Input value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} placeholder="Bijv. bonus voor beste teamnaam" />
        </Field>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */

function OutlineTab() {
  const { v, send } = useLive();
  const h = v.host;
  const midQuestion = ["QUESTION_ACTIVE", "QUESTION_PAUSED", "COUNTDOWN"].includes(v.phase);
  const reviewMode = v.settings.revealMode !== "question";
  return (
    <div className="space-y-3">
      {h.outline.map((r, ri) => (
        <Panel
          key={r.id}
          title={
            <span className="flex items-center gap-2">
              <span className="size-2.5 rounded-full" style={{ background: r.color }} />
              {r.tiebreak ? "Beslissing" : `${ri + 1}. ${r.title}`}
              {r.ended && <Badge>Afgerond</Badge>}
            </span>
          }
          actions={
            !r.tiebreak && (
              <Button size="sm" variant="ghost" disabled={midQuestion} onClick={() => send({ type: "introRound", index: ri }, { confirm: { title: `Naar “${r.title}”?`, message: "Het grote scherm toont de introductie van deze ronde.", confirmLabel: "Ronde starten" } })}>
                Start ronde
              </Button>
            )
          }
        >
          <ul className="divide-y divide-line">
            {r.questions.map((q, qi) => (
              <li key={q.id} className={cn("flex items-center gap-2 px-3 py-2 text-sm", q.current && "bg-volt/10")}>
                <span className="w-5 text-right text-xs tabular-nums text-muted">{q.number}</span>
                {q.current ? <CircleDot className="size-3.5 shrink-0 text-volt" /> : q.revealed ? <Check className="size-3.5 shrink-0 text-good" /> : q.closed ? <Star className="size-3.5 shrink-0 text-muted" /> : <span className="size-3.5 shrink-0" />}
                <span className={cn("min-w-0 flex-1 truncate", (q.skipped || q.invalidated) && "line-through opacity-60")} title={q.text}>
                  {q.text || QUESTION_TYPE_LABELS[q.type]}
                </span>
                {q.pending > 0 && <Badge tone="warn">{q.pending}</Badge>}
                {q.answers > 0 && <span className="text-xs tabular-nums text-muted">{q.answers}</span>}
                {reviewMode && q.closed && !q.revealed && (
                  <Button size="sm" variant="ghost" disabled={midQuestion} onClick={() => send({ type: "reviewQuestion", r: ri, q: qi })} title="Antwoord onthullen" aria-label="Antwoord onthullen">
                    Onthul
                  </Button>
                )}
                {!q.current && (
                  <button
                    disabled={midQuestion}
                    className="grid size-7 place-items-center rounded-lg text-muted hover:bg-panel-2 hover:text-fg disabled:opacity-30"
                    onClick={() =>
                      send(
                        { type: "showQuestion", r: ri, q: qi },
                        q.closed ? { confirm: { title: "Vraag opnieuw tonen?", message: "Je gaat terug naar deze vraag. De antwoorden blijven bewaard; gebruik ‘Opnieuw spelen’ voor een nieuwe poging.", confirmLabel: "Tonen" } } : undefined,
                      )
                    }
                    title={q.closed ? "Opnieuw tonen" : "Deze vraag tonen"}
                    aria-label="Vraag tonen"
                  >
                    <Play className="size-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function MoreTab() {
  const { v, send } = useLive();
  const h = v.host;
  const [tb, setTb] = useState(false);
  // teams die gelijk staan
  const ties = new Map<number, string[]>();
  for (const r of h.leaderboardFull) ties.set(r.rank, [...(ties.get(r.rank) ?? []), r.teamId]);
  const tied = [...ties.entries()].filter(([, ids]) => ids.length > 1);
  return (
    <div className="space-y-3">
      <Panel title="Gelijke stand">
        <div className="space-y-3 p-4 text-sm">
          {tied.length ? (
            <p>
              Gelijk:{" "}
              {tied.map(([rank, ids]) => (
                <span key={rank} className="mr-2">
                  #{rank} {ids.map((id) => h.leaderboardFull.find((r) => r.teamId === id)?.name).join(" & ")}
                </span>
              ))}
            </p>
          ) : (
            <p className="text-muted">Er staan nu geen teams gelijk.</p>
          )}
          <Button onClick={() => setTb(true)} disabled={["QUESTION_ACTIVE", "QUESTION_PAUSED", "COUNTDOWN"].includes(v.phase)}>
            Beslissingsvraag maken
          </Button>
          <p className="text-xs text-muted">Een schattingsvraag die alleen de gekozen teams beantwoorden. Hij geeft geen punten, maar bepaalt de volgorde tussen gelijk geëindigde teams.</p>
        </div>
      </Panel>
      {h.funny.length > 0 && (
        <Panel title="Bewaarde grappige antwoorden">
          <ul className="divide-y divide-line">
            {h.funny.map((f) => (
              <li key={f.id} className="px-4 py-2 text-sm">
                <p className="font-semibold">“{f.text}”</p>
                <p className="text-xs text-muted">
                  {f.team} · {f.question}
                </p>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <Panel title="Testmodus">
        <div className="space-y-2 p-4">
          <p className="text-xs text-muted">Testteams zijn gemarkeerd met ‘(test)’. Verwijder ze voor de echte quiz begint.</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => send({ type: "addTestTeams", count: 8 })} icon={<FlaskConical className="size-4" />}>
              8 testteams
            </Button>
            <Button size="sm" onClick={() => send({ type: "fakeAnswers" })} disabled={!["QUESTION_ACTIVE", "QUESTION_PAUSED"].includes(v.phase)}>
              Nepantwoorden insturen
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => send({ type: "clearTest" }, { confirm: { title: "Testgegevens verwijderen?", message: "Alle testteams en hun antwoorden worden definitief verwijderd.", confirmLabel: "Verwijderen", danger: true } })}
            >
              Testgegevens wissen
            </Button>
          </div>
        </div>
      </Panel>
      <Panel title="Quiz">
        <div className="space-y-2 p-4">
          <a href={`/host/results/${h.sessionId}`} className="flex h-10 items-center justify-center rounded-xl text-sm font-semibold ring-1 ring-line hover:bg-panel-2">
            Uitslag en statistieken
          </a>
          <a href={`/api/sessions/${h.sessionId}/backup`} className="flex h-10 items-center justify-center rounded-xl text-sm font-semibold ring-1 ring-line hover:bg-panel-2">
            Volledige back-up downloaden
          </a>
          <Button
            variant="danger"
            className="w-full"
            disabled={v.phase === "FINISHED" || v.phase === "WRAPPED"}
            onClick={() => send({ type: "endQuiz" }, { confirm: { title: "Quiz nu beëindigen?", message: "De quiz stopt direct en de huidige stand wordt de einduitslag. Spelers zien de uitslag op hun telefoon.", confirmLabel: "Quiz beëindigen", danger: true } })}
            icon={<Trash2 className="size-4" />}
          >
            Quiz beëindigen
          </Button>
        </div>
      </Panel>
      <TiebreakModal open={tb} onClose={() => setTb(false)} defaultTeams={tied[0]?.[1] ?? []} />
    </div>
  );
}

function TiebreakModal({ open, onClose, defaultTeams }: { open: boolean; onClose: () => void; defaultTeams: string[] }) {
  const { v, send } = useLive();
  const preset = v.host.settings.tiebreakers?.[0];
  const [text, setText] = useState(preset?.text ?? "");
  const [value, setValue] = useState(preset ? String(preset.value) : "");
  const [unit, setUnit] = useState(preset?.unit ?? "");
  const [teams, setTeams] = useState<string[]>(defaultTeams);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Beslissingsvraag"
      wide
      footer={
        <Button
          variant="primary"
          disabled={teams.length < 2 || !text.trim() || !value.trim()}
          onClick={async () => {
            if (await send({ type: "tiebreak", text, value, unit, teamIds: teams })) onClose();
          }}
        >
          Vraag klaarzetten
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Vraag">
          <Input value={text} maxLength={300} onChange={(e) => setText(e.target.value)} placeholder="Hoeveel treden heeft de Eiffeltoren?" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Juiste antwoord (getal)">
            <Input inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} />
          </Field>
          <Field label="Eenheid">
            <Input value={unit} maxLength={30} onChange={(e) => setUnit(e.target.value)} />
          </Field>
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium">Welke teams doen mee?</p>
          <div className="grid max-h-56 gap-1.5 overflow-auto sm:grid-cols-2">
            {v.host.leaderboardFull.map((r) => (
              <label key={r.teamId} className={cn("flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm ring-1", teams.includes(r.teamId) ? "bg-volt/15 ring-volt" : "ring-line")}>
                <input type="checkbox" checked={teams.includes(r.teamId)} onChange={(e) => setTeams(e.target.checked ? [...teams, r.teamId] : teams.filter((x) => x !== r.teamId))} className="accent-[var(--color-volt)]" />
                <span className="w-6 text-muted">#{r.rank}</span>
                <span className="flex-1 truncate font-medium">{r.name}</span>
                <span className="tabular-nums text-muted">{fmt(r.total)}</span>
              </label>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toLocaleString("nl-NL", { maximumFractionDigits: 2 }));
