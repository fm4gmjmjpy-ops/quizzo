"use client";

import { useRef, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, Check, ChevronDown, Plus, Trash2, X } from "lucide-react";
import { ANSWER_STYLES } from "@/config/brand";
import { AnswerShape } from "@/components/stage";
import { Button, Field, Input, Select, Segmented, Textarea, Toggle, cn } from "@/components/ui";
import { MediaField } from "./MediaField";
import { parseNumber } from "@/shared/normalize";
import {
  QUESTION_TYPES,
  QUESTION_TYPE_HELP,
  QUESTION_TYPE_LABELS,
  QUESTION_FORMATS,
  QUESTION_FORMAT_LABELS,
  REVEAL_STYLES,
  REVEAL_STYLE_LABELS,
  CHALLENGE_TOOLS,
  CHALLENGE_TOOL_LABELS,
  TIME_PRESETS,
  makeQuestion,
  newId,
  validateQuestion,
  type Question,
  type QuestionType,
  type Round,
  type TimeSetting,
} from "@/shared/quiz";

type Patch = (p: Partial<Question>) => void;

export function QuestionForm({
  q,
  onChange,
  rounds,
  roundId,
  onMove,
  inheritedLabel,
}: {
  q: Question;
  onChange: (q: Question) => void;
  rounds: Round[];
  roundId: string;
  onMove: (toRoundId: string) => void;
  inheritedLabel: string;
}) {
  const patch: Patch = (p) => onChange({ ...q, ...p });
  const sol = (p: Partial<Question["solution"]>) => onChange({ ...q, solution: { ...q.solution, ...p } });
  const errors = validateQuestion(q);

  const changeType = (type: QuestionType) => {
    if (type === q.type) return;
    const fresh = makeQuestion(type, { id: q.id });
    const keepOptions = ["mc"].includes(type) && q.type === "mc";
    onChange({
      ...fresh,
      text: q.text,
      notes: q.notes,
      explanation: q.explanation,
      image: q.image,
      audio: q.audio,
      video: q.video,
      answerImage: q.answerImage,
      time: q.time,
      special: type === "buzzer" && q.special === "wager" ? "none" : q.special,
      options: keepOptions ? q.options : fresh.options,
      solution: { ...fresh.solution, accepted: ["open", "buzzer"].includes(type) && ["open", "buzzer"].includes(q.type) ? q.solution.accepted : fresh.solution.accepted },
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <Field label="Vraagtype" hint={QUESTION_TYPE_HELP[q.type]}>
          <Select value={q.type} onChange={(e) => changeType(e.target.value as QuestionType)}>
            {QUESTION_TYPES.map((t) => (
              <option key={t} value={t}>
                {QUESTION_TYPE_LABELS[t]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Ronde">
          <Select value={roundId} onChange={(e) => onMove(e.target.value)} className="sm:w-56">
            {rounds.map((r, i) => (
              <option key={r.id} value={r.id}>
                {i + 1}. {r.title}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Field label="Vraag">
        <Textarea value={q.text} maxLength={600} onChange={(e) => patch({ text: e.target.value })} placeholder="Typ hier je vraag…" className="min-h-[96px] text-[17px]" />
      </Field>

      <TypeFields q={q} patch={patch} sol={sol} />

      {errors.length > 0 && (
        <div className="rounded-xl bg-gold/10 px-4 py-3 text-sm ring-1 ring-gold/30">
          <p className="flex items-center gap-2 font-semibold text-gold">
            <AlertTriangle className="size-4" /> Nog niet compleet
          </p>
          <ul className="mt-1 list-disc pl-5 text-fg/80">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      <Section title="Media" defaultOpen={!!(q.image || q.audio || q.video || q.gallery.length)}>
        <div className="grid gap-4 sm:grid-cols-3">
          <MediaField kind="image" label="Afbeelding" value={q.image} onChange={(image) => patch({ image })} />
          <MediaField kind="audio" label="Audio" value={q.audio} onChange={(audio) => patch({ audio })} />
          <MediaField kind="video" label="Video" value={q.video} onChange={(video) => patch({ video })} />
        </div>
        {q.image && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Beeldeffect" hint="Het effect loopt tijdens de antwoordtijd.">
              <Select value={q.imageEffect} onChange={(e) => patch({ imageEffect: e.target.value as Question["imageEffect"] })}>
                <option value="none">Geen</option>
                <option value="zoom">Langzaam uitzoomen</option>
                <option value="blur">Steeds scherper</option>
                <option value="tiles">Tegel voor tegel</option>
              </Select>
            </Field>
            {q.imageEffect !== "none" && (
              <Field label="Duur van het effect (seconden)">
                <Input type="number" min={3} max={300} value={q.imageEffectSeconds} onChange={(e) => patch({ imageEffectSeconds: clampInt(e.target.value, 3, 300, 20) })} />
              </Field>
            )}
          </div>
        )}
        {(q.audio || q.video) && (
          <div className="mt-4">
            <Toggle checked={q.startTimerAfterMedia} onChange={(v) => patch({ startTimerAfterMedia: v })} label="Timer pas starten als het fragment is afgelopen" hint="Geluid speelt alleen op het presentatiescherm." />
          </div>
        )}
        <div className="mt-4">
          <span className="mb-1.5 block text-sm font-medium">Extra afbeeldingen (verbindingsvraag, max. 6)</span>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {q.gallery.map((g, i) => (
              <MediaField key={g + i} compact kind="image" value={g} onChange={(v) => patch({ gallery: v ? q.gallery.map((x, j) => (j === i ? v : x)) : q.gallery.filter((_, j) => j !== i) })} />
            ))}
            {q.gallery.length < 6 && <MediaField compact kind="image" value={null} onChange={(v) => v && patch({ gallery: [...q.gallery, v] })} />}
          </div>
        </div>
      </Section>

      <Section title="Tijd en punten" defaultOpen>
        <TimeField value={q.time} onChange={(time) => patch({ time })} inheritedLabel={inheritedLabel} />
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Punten" hint="Standaard 1 punt per vraag.">
            <Input type="number" step="0.5" min={0} max={100} value={q.points} onChange={(e) => patch({ points: clampNum(e.target.value, 0, 100, 1) })} />
          </Field>
          <Field label="Speciale vraag">
            <Select value={q.special} onChange={(e) => patch({ special: e.target.value as Question["special"] })}>
              <option value="none">Normale vraag</option>
              <option value="bonus">Bonusvraag</option>
              <option value="bomb">Bomvraag (dubbele punten)</option>
              {q.special === "wager" && <option value="wager">Alles-of-niets (uitgeschakeld in deze quiz)</option>}
            </Select>
          </Field>
        </div>
        {["mc", "list", "match", "order"].includes(q.type) && (
          <div className="mt-4">
            <Toggle checked={q.partial} onChange={(v) => patch({ partial: v })} label="Gedeeltelijke punten" hint="Een deel van de punten voor een deels goed antwoord. Uit = alleen punten als alles klopt." />
          </div>
        )}
      </Section>

      <Section title="Onthulling" defaultOpen={!!(q.explanation || q.answerImage)}>
        <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
          <Field label="Toelichting bij het antwoord" hint="Zichtbaar op het grote scherm na de onthulling.">
            <Textarea value={q.explanation} maxLength={800} onChange={(e) => patch({ explanation: e.target.value })} />
          </Field>
          <MediaField kind="image" label="Afbeelding bij het antwoord" value={q.answerImage} onChange={(answerImage) => patch({ answerImage })} />
        </div>
        <Field label="Weergave van het correcte antwoord" hint="Optioneel. Laat leeg om het automatisch te tonen." className="mt-4">
          <Input value={q.solution.displayAnswer} maxLength={300} onChange={(e) => sol({ displayAnswer: e.target.value })} />
        </Field>
      </Section>

      <PresentationFields q={q} patch={patch} />

      <Section title="Notities voor de quizmaster" defaultOpen={!!q.notes}>
        <Textarea value={q.notes} maxLength={2000} onChange={(e) => patch({ notes: e.target.value })} placeholder="Alleen zichtbaar in jouw regiepaneel, nooit voor spelers." />
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function PresentationFields({ q, patch }: { q: Question; patch: Patch }) {
  const c = q.challenge;
  const setC = (p: Partial<NonNullable<Question["challenge"]>>) => c && patch({ challenge: { ...c, ...p } });
  const rev = q.review ?? { title: "", stars: 1, author: "Anonieme bezoeker", date: "", text: "", disclaimer: "Satirische quizreview, geschreven voor deze quiz: geen echte online recensie." };
  const num = (v: number | null, on: (n: number | null) => void, label: string) => (
    <Field label={label}>
      <NumberInput value={v} onChange={on} />
    </Field>
  );
  return (
    <>
      {q.type === "challenge" && c && (
        <Section title="Challenge" defaultOpen>
          <div className="grid gap-4">
            <Field label="Succescriterium" hint="Zichtbaar op het grote scherm.">
              <Textarea value={c.criteria} maxLength={600} onChange={(e) => setC({ criteria: e.target.value })} />
            </Field>
            <Field label="Benodigdheden">
              <Input value={c.materials} maxLength={300} onChange={(e) => setC({ materials: e.target.value })} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Punten bij geslaagd">
                <Input type="number" min={0} max={10} value={q.points} onChange={(e) => patch({ points: clampNum(e.target.value, 0, 10, 2) })} />
              </Field>
              <Field label="Strafpunten bij mislukt">
                <Input type="number" min={0} max={10} value={q.penalty} onChange={(e) => patch({ penalty: clampNum(e.target.value, 0, 10, 1) })} />
              </Field>
              <Field label="Hulpmiddel">
                <Select value={c.tool} onChange={(e) => setC({ tool: e.target.value as any })}>
                  {CHALLENGE_TOOLS.map((t) => (
                    <option key={t} value={t}>
                      {CHALLENGE_TOOL_LABELS[t]}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            {(c.tool === "stopwatch" || c.tool === "length") && (
              <div className="grid gap-4 sm:grid-cols-4">
                {num(c.target, (n) => setC({ target: n }), "Doel")}
                {num(c.min, (n) => setC({ min: n }), "Minimaal")}
                {num(c.max, (n) => setC({ max: n }), "Maximaal")}
                <Field label="Eenheid">
                  <Input value={c.unit} maxLength={10} onChange={(e) => setC({ unit: e.target.value })} />
                </Field>
              </div>
            )}
            {(c.tool === "judges" || c.tool === "attempts") && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={c.tool === "judges" ? "Aantal onderdelen" : "Aantal pogingen"}>
                  <Input type="number" min={1} max={10} value={c.count} onChange={(e) => setC({ count: clampInt(e.target.value, 1, 10, 3) })} />
                </Field>
                {c.tool === "judges" && (
                  <Field label="Nodig om te slagen">
                    <Input type="number" min={1} max={10} value={c.needed} onChange={(e) => setC({ needed: clampInt(e.target.value, 1, 10, 1) })} />
                  </Field>
                )}
              </div>
            )}
            {c.tool === "counter" && <div className="grid gap-4 sm:grid-cols-2">{num(c.target, (n) => setC({ target: n }), "Doel (aantal)")}</div>}
            {(c.tool === "counter" || c.tool === "judges") && (
              <Field label="Lijst voor de quizmaster" hint="Eén item per regel. Bij de teller wordt de lijst pas getoond na de beoordeling.">
                <Textarea value={c.list.join("\n")} onChange={(e) => setC({ list: e.target.value.split("\n").map((x) => x.trim()).filter(Boolean) })} />
              </Field>
            )}
          </div>
        </Section>
      )}
      <Section title="Presentatie" defaultOpen={q.format !== "standard" || q.revealStyle !== "none"}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Vraagweergave">
            <Select value={q.format} onChange={(e) => patch({ format: e.target.value as any, review: e.target.value === "review" ? rev : q.review })}>
              {QUESTION_FORMATS.map((f) => (
                <option key={f} value={f}>
                  {QUESTION_FORMAT_LABELS[f]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Onthullingsstijl">
            <Select value={q.revealStyle} onChange={(e) => patch({ revealStyle: e.target.value as any })}>
              {REVEAL_STYLES.map((f) => (
                <option key={f} value={f}>
                  {REVEAL_STYLE_LABELS[f]}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        {q.format === "review" && (
          <div className="mt-4 grid gap-4">
            <Field label="Reviewtekst" hint="Zelfgeschreven en satirisch. Noem de locatie niet als die het antwoord weggeeft.">
              <Textarea value={rev.text} maxLength={600} onChange={(e) => patch({ review: { ...rev, text: e.target.value } })} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Locatie (pas zichtbaar bij onthulling)">
                <Input value={rev.title} onChange={(e) => patch({ review: { ...rev, title: e.target.value } })} />
              </Field>
              <Field label="Reviewer">
                <Input value={rev.author} onChange={(e) => patch({ review: { ...rev, author: e.target.value } })} />
              </Field>
              <Field label="Sterren">
                <Input type="number" min={1} max={5} value={rev.stars} onChange={(e) => patch({ review: { ...rev, stars: clampInt(e.target.value, 1, 5, 1) } })} />
              </Field>
            </div>
          </div>
        )}
        {(q.revealStyle === "timeline" || q.revealExtra.length > 0) && (
          <div className="mt-4">
            <span className="mb-1.5 block text-sm font-medium">Extra regels bij onthulling (label – waarde)</span>
            {q.revealExtra.map((x, i) => (
              <div key={i} className="mb-2 flex gap-2">
                <Input value={x.label} onChange={(e) => patch({ revealExtra: q.revealExtra.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)) })} placeholder="Label" />
                <Input value={x.value} onChange={(e) => patch({ revealExtra: q.revealExtra.map((y, j) => (j === i ? { ...y, value: e.target.value } : y)) })} placeholder="Waarde" />
                <Button size="sm" variant="ghost" onClick={() => patch({ revealExtra: q.revealExtra.filter((_, j) => j !== i) })} aria-label="Regel verwijderen">
                  <X className="size-4" />
                </Button>
              </div>
            ))}
            <Button size="sm" onClick={() => patch({ revealExtra: [...q.revealExtra, { label: "", value: "" }] })} icon={<Plus className="size-4" />}>
              Regel toevoegen
            </Button>
          </div>
        )}
        {q.format === "video" && (
          <p className="mt-3 text-xs text-muted">Upload de video en stel het vraagdeel en de onthulling in op de pagina Voorbereiding.</p>
        )}
      </Section>
    </>
  );
}

function TypeFields({ q, patch, sol }: { q: Question; patch: Patch; sol: (p: Partial<Question["solution"]>) => void }) {
  const s = q.solution;
  switch (q.type) {
    case "mc":
      return (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-medium">Antwoorden — klik op het vinkje bij het correcte antwoord</span>
            <span className="text-xs text-muted">{s.correct.length > 1 ? "Meerdere correcte antwoorden" : ""}</span>
          </div>
          <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2">
            {q.options.map((o, i) => {
              const correct = s.correct.includes(o.id);
              return (
                <div key={o.id} className={cn("rounded-xl p-2 ring-1 transition-colors", correct ? "bg-good/10 ring-good/60" : "bg-panel-2 ring-line")}>
                  <div className="flex items-center gap-2">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg text-white" style={{ background: ANSWER_STYLES[i].color }}>
                      <AnswerShape index={i} className="size-4" />
                    </span>
                    <Input value={o.text} maxLength={300} onChange={(e) => patch({ options: q.options.map((x) => (x.id === o.id ? { ...x, text: e.target.value } : x)) })} placeholder={`Antwoord ${"ABCD"[i]}`} className="h-9 flex-1 bg-panel" />
                    <button
                      type="button"
                      onClick={() => sol({ correct: correct ? s.correct.filter((c) => c !== o.id) : [...s.correct, o.id] })}
                      className={cn("grid size-9 shrink-0 place-items-center rounded-lg ring-1 transition-colors", correct ? "bg-good text-ink ring-good" : "text-muted ring-line hover:text-fg")}
                      aria-pressed={correct}
                      aria-label={correct ? `Antwoord ${"ABCD"[i]} is correct` : `Markeer antwoord ${"ABCD"[i]} als correct`}
                    >
                      <Check className="size-4" />
                    </button>
                    {q.options.length > 2 && (
                      <button type="button" onClick={() => onChangeOptions(q, patch, sol, q.options.filter((x) => x.id !== o.id))} className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:text-bad" aria-label={`Antwoord ${"ABCD"[i]} verwijderen`}>
                        <X className="size-4" />
                      </button>
                    )}
                  </div>
                  <MediaField compact kind="image" value={o.image} onChange={(image) => patch({ options: q.options.map((x) => (x.id === o.id ? { ...x, image } : x)) })} className="mt-2 [&_button]:h-10 [&_button]:flex-row [&_img]:h-16" />
                </div>
              );
            })}
          </div>
          {q.options.length < 4 && (
            <Button size="sm" className="mt-2" icon={<Plus className="size-4" />} onClick={() => patch({ options: [...q.options, { id: newId("o"), text: "", image: null }] })}>
              Antwoord toevoegen
            </Button>
          )}
        </div>
      );
    case "truefalse":
    case "higherlower":
      return (
        <div className="space-y-4">
          {q.type === "higherlower" && (
            <Field label="Referentiewaarde" hint="Bijvoorbeeld ‘40 kilometer’. De vraag wordt: hoger of lager dan …?">
              <Input value={q.reference} maxLength={120} onChange={(e) => patch({ reference: e.target.value })} />
            </Field>
          )}
          <div>
            <span className="mb-1.5 block text-sm font-medium">Correct antwoord</span>
            <Segmented value={s.correct[0] ?? ""} onChange={(v) => sol({ correct: [v] })} options={q.options.map((o) => ({ value: o.id, label: o.text }))} />
          </div>
        </div>
      );
    case "open":
    case "buzzer":
      return (
        <div className="space-y-4">
          <VariantsField
            label={q.type === "buzzer" ? "Correct antwoord (voor de quizmaster)" : "Goedgekeurde antwoorden"}
            hint="Hoofdletters, spaties, leestekens en accenten maken niet uit. Bijna-goede antwoorden (typfouten) leg je ter beoordeling aan je voor."
            values={s.accepted}
            onChange={(accepted) => sol({ accepted })}
          />
          <HintsField q={q} patch={patch} />
        </div>
      );
    case "number":
    case "estimate":
      return (
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Correct getal">
            <NumberInput value={s.value} onChange={(value) => sol({ value })} />
          </Field>
          {q.type === "number" && (
            <Field label="Toegestane afwijking" hint="0 = precies goed.">
              <NumberInput value={s.tolerance} onChange={(v) => sol({ tolerance: Math.max(0, v ?? 0) })} />
            </Field>
          )}
          <Field label="Eenheid" hint="Bijvoorbeeld ‘meter’ of ‘jaar’.">
            <Input value={q.unit} maxLength={30} onChange={(e) => patch({ unit: e.target.value })} />
          </Field>
          {q.type === "estimate" && <p className="text-sm text-muted sm:col-span-3">Het team (of de teams) die het dichtst bij het juiste antwoord zitten krijgen de punten.</p>}
        </div>
      );
    case "order":
      return (
        <ItemsList
          label="Items in de juiste volgorde"
          hint="Spelers krijgen ze gehusseld te zien. Het detail (bijv. een jaartal) verschijnt bij de onthulling."
          items={q.items}
          detail
          onChange={(items) => patch({ items })}
        />
      );
    case "list":
      return (
        <div className="space-y-4">
          <Field label="Aantal antwoorden dat teams invullen" hint="Bijvoorbeeld 3 voor een top 3.">
            <Input type="number" min={2} max={10} value={q.listCount} onChange={(e) => patch({ listCount: clampInt(e.target.value, 2, 10, 3) })} className="w-28" />
          </Field>
          <VariantsField
            label="Correcte antwoorden"
            hint="Ieder vak is één goed antwoord. Varianten van hetzelfde antwoord scheid je met | (bijv. ‘rood|rode’). De volgorde maakt niet uit."
            values={s.accepted}
            onChange={(accepted) => sol({ accepted })}
          />
        </div>
      );
    case "match":
      return (
        <div>
          <span className="mb-1 block text-sm font-medium">Paren</span>
          <p className="mb-2 text-xs text-muted">Iedere rij is een correct paar. De rechterkolom wordt voor spelers gehusseld.</p>
          <div className="space-y-2">
            {q.items.map((l, i) => (
              <div key={l.id} className="flex items-center gap-2">
                <Input value={l.text} maxLength={200} placeholder="Links" onChange={(e) => patch({ items: q.items.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })} className="h-10" />
                <span className="text-muted">↔</span>
                <Input
                  value={q.rightItems[i]?.text ?? ""}
                  maxLength={200}
                  placeholder="Rechts"
                  onChange={(e) => patch({ rightItems: q.rightItems.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })}
                  className="h-10"
                />
                <button
                  type="button"
                  disabled={q.items.length <= 2}
                  onClick={() => patch({ items: q.items.filter((_, j) => j !== i), rightItems: q.rightItems.filter((_, j) => j !== i) })}
                  className="grid size-10 shrink-0 place-items-center rounded-lg text-muted hover:text-bad disabled:opacity-30"
                  aria-label="Paar verwijderen"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
          </div>
          {q.items.length < 8 && (
            <Button size="sm" className="mt-2" icon={<Plus className="size-4" />} onClick={() => patch({ items: [...q.items, { id: newId("l"), text: "", detail: "" }], rightItems: [...q.rightItems, { id: newId("r"), text: "", detail: "" }] })}>
              Paar toevoegen
            </Button>
          )}
        </div>
      );
    case "map":
      return <MapField q={q} patch={patch} sol={sol} />;
  }
}

function onChangeOptions(q: Question, patch: Patch, sol: (p: Partial<Question["solution"]>) => void, options: Question["options"]) {
  patch({ options, solution: { ...q.solution, correct: q.solution.correct.filter((c) => options.some((o) => o.id === c)) } });
}

function HintsField({ q, patch }: { q: Question; patch: Patch }) {
  const [open, setOpen] = useState(q.hints.length > 0);
  if (!open)
    return (
      <button type="button" className="text-sm font-medium text-accent hover:underline" onClick={() => setOpen(true)}>
        + Hints toevoegen (‘Wie ben ik?’)
      </button>
    );
  return (
    <div className="rounded-xl bg-panel-2/60 p-3 ring-1 ring-line">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium">Hints, van moeilijk naar makkelijk</span>
        <label className="flex items-center gap-2 text-sm text-muted">
          Nieuwe hint iedere
          <Input type="number" min={2} max={120} value={q.hintIntervalSeconds} onChange={(e) => patch({ hintIntervalSeconds: clampInt(e.target.value, 2, 120, 8) })} className="h-8 w-16 px-2" />
          sec
        </label>
      </div>
      <div className="space-y-2">
        {q.hints.map((h, i) => (
          <div key={i} className="flex gap-2">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-panel text-sm font-semibold text-muted">{i + 1}</span>
            <Input value={h} maxLength={200} onChange={(e) => patch({ hints: q.hints.map((x, j) => (j === i ? e.target.value : x)) })} className="h-9" />
            <button type="button" onClick={() => patch({ hints: q.hints.filter((_, j) => j !== i) })} className="grid size-9 place-items-center text-muted hover:text-bad" aria-label="Hint verwijderen">
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>
      {q.hints.length < 8 && (
        <Button size="sm" className="mt-2" icon={<Plus className="size-4" />} onClick={() => patch({ hints: [...q.hints, ""] })}>
          Hint toevoegen
        </Button>
      )}
    </div>
  );
}

function VariantsField({ label, hint, values, onChange }: { label: string; hint?: string; values: string[]; onChange: (v: string[]) => void }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (!v) return;
    if (!values.some((x) => x.toLowerCase() === v.toLowerCase())) onChange([...values.filter((x) => x.trim()), v]);
    setDraft("");
  };
  return (
    <Field label={label} hint={hint}>
      <div className="rounded-xl bg-panel-2 p-2 ring-1 ring-line focus-within:ring-2 focus-within:ring-volt">
        <div className="flex flex-wrap gap-1.5">
          {values
            .filter((v) => v.trim())
            .map((v, i) => (
              <span key={v + i} className="inline-flex items-center gap-1 rounded-lg bg-good/15 py-1 pl-2.5 pr-1 text-sm font-medium text-good">
                {v}
                <button type="button" onClick={() => onChange(values.filter((x) => x !== v))} className="rounded p-0.5 hover:bg-good/20" aria-label={`${v} verwijderen`}>
                  <X className="size-3.5" />
                </button>
              </span>
            ))}
          <input
            value={draft}
            maxLength={300}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === "Tab") {
                if (draft.trim()) {
                  e.preventDefault();
                  add();
                }
              } else if (e.key === "Backspace" && !draft && values.length) onChange(values.slice(0, -1));
            }}
            onBlur={add}
            placeholder={values.length ? "Variant toevoegen…" : "Typ een antwoord en druk op Enter"}
            className="min-w-[180px] flex-1 bg-transparent px-1.5 py-1 text-[15px] outline-none placeholder:text-muted/70"
          />
        </div>
      </div>
    </Field>
  );
}

function ItemsList({ label, hint, items, onChange, detail }: { label: string; hint?: string; items: Question["items"]; onChange: (v: Question["items"]) => void; detail?: boolean }) {
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div>
      <span className="mb-1 block text-sm font-medium">{label}</span>
      {hint && <p className="mb-2 text-xs text-muted">{hint}</p>}
      <div className="space-y-2">
        {items.map((it, i) => (
          <div key={it.id} className="flex items-center gap-2">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-panel-2 text-sm font-bold text-muted">{i + 1}</span>
            <Input value={it.text} maxLength={200} onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} className="h-10" />
            {detail && <Input value={it.detail} maxLength={80} placeholder="Detail" onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, detail: e.target.value } : x)))} className="h-10 w-28 shrink-0" />}
            <div className="flex shrink-0">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="grid size-10 place-items-center text-muted hover:text-fg disabled:opacity-30" aria-label="Omhoog">
                <ArrowUp className="size-4" />
              </button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === items.length - 1} className="grid size-10 place-items-center text-muted hover:text-fg disabled:opacity-30" aria-label="Omlaag">
                <ArrowDown className="size-4" />
              </button>
              <button type="button" onClick={() => onChange(items.filter((_, j) => j !== i))} disabled={items.length <= 2} className="grid size-10 place-items-center text-muted hover:text-bad disabled:opacity-30" aria-label="Verwijderen">
                <Trash2 className="size-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
      {items.length < 10 && (
        <Button size="sm" className="mt-2" icon={<Plus className="size-4" />} onClick={() => onChange([...items, { id: newId("i"), text: "", detail: "" }])}>
          Item toevoegen
        </Button>
      )}
    </div>
  );
}

function MapField({ q, patch, sol }: { q: Question; patch: Patch; sol: (p: Partial<Question["solution"]>) => void }) {
  const ref = useRef<HTMLImageElement>(null);
  const p = q.solution.point;
  const place = (e: React.MouseEvent) => {
    const img = ref.current;
    if (!img) return;
    const r = img.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 100;
    const y = ((e.clientY - r.top) / r.width) * 100; // y in procenten van de breedte
    sol({ point: { x: round1(x), y: round1(y), radius: p?.radius ?? 6 } });
  };
  return (
    <div className="space-y-3">
      <MediaField kind="image" label="Kaart of afbeelding" value={q.mapImage} onChange={(mapImage) => patch({ mapImage })} />
      {q.mapImage && (
        <>
          <p className="text-sm text-muted">Klik op de afbeelding om de juiste plek te markeren. Spelers zijn goed als ze binnen de cirkel tikken.</p>
          <div className="relative cursor-crosshair overflow-hidden rounded-xl ring-1 ring-line" onClick={place}>
            <img ref={ref} src={`/api/media/${q.mapImage}`} alt="Kaart" className="block w-full select-none" draggable={false} />
            {p && (
              <span
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-good bg-good/25"
                style={{ left: `${p.x}%`, top: ref.current ? `${(p.y / 100) * ref.current.getBoundingClientRect().width}px` : 0, width: `${p.radius * 2}%`, aspectRatio: "1" }}
              />
            )}
          </div>
          {p && (
            <Field label={`Straal: ${p.radius}% van de breedte`}>
              <input type="range" min={1} max={25} step={0.5} value={p.radius} onChange={(e) => sol({ point: { ...p, radius: Number(e.target.value) } })} className="w-full accent-[var(--color-volt)]" />
            </Field>
          )}
        </>
      )}
    </div>
  );
}

export function TimeField({ value, onChange, inheritedLabel, allowInherit = true }: { value: TimeSetting; onChange: (t: TimeSetting) => void; inheritedLabel?: string; allowInherit?: boolean }) {
  const presetValue = value.mode === "custom" && (TIME_PRESETS as readonly number[]).includes(value.seconds) ? String(value.seconds) : value.mode === "custom" ? "custom" : value.mode;
  return (
    <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
      <Field label="Antwoordtijd">
        <Select
          value={presetValue}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "inherit" || v === "none") onChange({ ...value, mode: v });
            else if (v === "custom") onChange({ mode: "custom", seconds: value.seconds });
            else onChange({ mode: "custom", seconds: Number(v) });
          }}
        >
          {allowInherit && <option value="inherit">Overnemen{inheritedLabel ? ` (${inheritedLabel})` : ""}</option>}
          {TIME_PRESETS.map((s) => (
            <option key={s} value={s}>
              {s} seconden
            </option>
          ))}
          <option value="custom">Eigen tijd…</option>
          <option value="none">Geen tijdslimiet</option>
        </Select>
      </Field>
      {presetValue === "custom" && (
        <Field label="Seconden">
          <Input type="number" min={3} max={3600} value={value.seconds} onChange={(e) => onChange({ mode: "custom", seconds: clampInt(e.target.value, 3, 3600, 30) })} className="w-28" />
        </Field>
      )}
    </div>
  );
}

function NumberInput({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  const [text, setText] = useState(value === null ? "" : String(value).replace(".", ","));
  return (
    <Input
      inputMode="decimal"
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        if (!e.target.value.trim()) return onChange(null);
        const n = parseNumber(e.target.value);
        if (n !== null) onChange(n);
      }}
      placeholder="Bijv. 18000000 of 3,14"
    />
  );
}

export function Section({ title, children, defaultOpen }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(!!defaultOpen);
  return (
    <section className="rounded-2xl ring-1 ring-line">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center justify-between px-4 py-3 text-left text-[15px] font-semibold" aria-expanded={open}>
        {title}
        <ChevronDown className={cn("size-4 text-muted transition-transform", open && "rotate-180")} />
      </button>
      {open && <div className="border-t border-line px-4 py-4">{children}</div>}
    </section>
  );
}

export function clampInt(v: string, min: number, max: number, fallback: number) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}
function clampNum(v: string, min: number, max: number, fallback: number) {
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}
const round1 = (n: number) => Math.round(n * 10) / 10;
