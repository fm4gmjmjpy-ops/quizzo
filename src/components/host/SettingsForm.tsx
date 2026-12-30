"use client";

import { AlertTriangle, Plus, X } from "lucide-react";
import { Button, Field, Input, Select, Segmented, Textarea, Toggle, cn } from "@/components/ui";
import { MediaField } from "./MediaField";
import { Section, TimeField, clampInt } from "./QuestionForm";
import { ROUND_COLORS, SOUND_KEYS, SOUND_LABELS, type Quiz, type QuizSettings, type Round } from "@/shared/quiz";

export function SettingsForm({ quiz, onChange }: { quiz: Quiz; onChange: (q: Quiz) => void }) {
  const s = quiz.settings;
  const set = (p: Partial<QuizSettings>) => onChange({ ...quiz, settings: { ...s, ...p } });
  const mech = (p: Partial<QuizSettings["mechanics"]>) => set({ mechanics: { ...s.mechanics, ...p } });
  const hasBomb = quiz.rounds.some((r) => r.questions.some((q) => q.special === "bomb"));
  const hasWager = quiz.rounds.some((r) => r.questions.some((q) => q.special === "wager"));
  const activeMechanics = [
    s.mechanics.joker && "Joker",
    s.mechanics.fiftyFifty > 0 && `50/50 (${s.mechanics.fiftyFifty}×)`,
    s.mechanics.wheel && "Rad van fortuin",
    s.mechanics.teamPhotos && "Teamfoto's",
    s.mechanics.reactions && "Reacties",
    s.mechanics.streakAnimation && "Reeks-animatie",
    hasBomb && "Bomvragen",
    hasWager && "Alles-of-niets",
  ].filter(Boolean) as string[];

  return (
    <div className="space-y-5">
      <div className="grid gap-4">
        <Field label="Naam van de quiz">
          <Input value={quiz.title} maxLength={120} onChange={(e) => onChange({ ...quiz, title: e.target.value })} className="text-[17px] font-semibold" />
        </Field>
        <Field label="Beschrijving" hint="Verschijnt op het startscherm.">
          <Textarea value={quiz.description} maxLength={600} onChange={(e) => onChange({ ...quiz, description: e.target.value })} className="min-h-[64px]" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <MediaField kind="image" label="Logo" value={s.logo} onChange={(logo) => set({ logo })} />
          <MediaField kind="image" label="Achtergrondafbeelding" value={s.background} onChange={(background) => set({ background })} />
        </div>
        <div className="flex items-center justify-between gap-3 rounded-xl bg-panel-2 px-4 py-3">
          <div>
            <p className="text-sm font-medium">Status</p>
            <p className="text-xs text-muted">Een concept kun je gewoon testen en spelen; de status is alleen voor je eigen overzicht.</p>
          </div>
          <Segmented value={quiz.status} onChange={(status) => onChange({ ...quiz, status })} options={[{ value: "draft", label: "Concept" }, { value: "ready", label: "Klaar" }]} />
        </div>
      </div>

      <Section title="Spelverloop" defaultOpen>
        <div className="space-y-4">
          <TimeField value={s.defaultTime} onChange={(defaultTime) => set({ defaultTime: defaultTime.mode === "inherit" ? { mode: "custom", seconds: 30 } : defaultTime })} allowInherit={false} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Spelvorm">
              <Segmented value={s.playMode} onChange={(playMode) => set({ playMode })} options={[{ value: "teams", label: "Teams" }, { value: "individual", label: "Individueel" }]} />
            </Field>
            <Field label="Maximaal aantal deelnemers">
              <Input type="number" min={2} max={200} value={s.maxTeams} onChange={(e) => set({ maxTeams: clampInt(e.target.value, 2, 200, 60) })} className="w-28" />
            </Field>
          </div>
          <Field label="Wanneer worden de antwoorden onthuld?">
            <Select value={s.revealMode} onChange={(e) => set({ revealMode: e.target.value as QuizSettings["revealMode"] })}>
              <option value="question">Na iedere vraag (live quiz)</option>
              <option value="round">Na iedere ronde (traditionele pubquiz)</option>
              <option value="end">Pas aan het einde van de quiz</option>
            </Select>
          </Field>
          {s.revealMode !== "question" && (
            <div className="rounded-xl bg-cyan/10 p-3 text-sm ring-1 ring-cyan/25">
              Spelers krijgen een digitale antwoordkaart. Na de ronde loop je alle vragen opnieuw langs en onthul je ze één voor één. Je kunt tijdens de ronde al beoordelen zonder iets te onthullen.
              <div className="mt-3">
                <Toggle checked={s.allowChangeUntilRoundClose} onChange={(v) => set({ allowChangeUntilRoundClose: v })} label="Eerdere antwoorden aanpassen tot de ronde sluit" hint="Teams kunnen via hun antwoordkaart terug naar eerdere vragen." />
              </div>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Toggle checked={s.manualTimerStart} onChange={(v) => set({ manualTimerStart: v })} label="Vraag eerst tonen zonder timer" hint="Je leest de vraag voor en start de tijd zelf." />
            <Toggle checked={s.countdownBeforeQuestion} onChange={(v) => set({ countdownBeforeQuestion: v })} label="3-2-1 aftellen" hint="Korte countdown voordat de tijd loopt." />
            <Toggle checked={s.allowChange} onChange={(v) => set({ allowChange: v })} label="Antwoord wijzigen binnen de tijd" />
            <Toggle checked={s.closeWhenAllAnswered} onChange={(v) => set({ closeWhenAllAnswered: v })} label="Sluiten zodra iedereen heeft geantwoord" />
            {s.revealMode === "question" && <Toggle checked={s.autoReveal} onChange={(v) => set({ autoReveal: v })} label="Automatisch onthullen na sluiten" hint="Alleen als er niets te beoordelen is." />}
            <Toggle checked={s.allowLateJoin} onChange={(v) => set({ allowLateJoin: v })} label="Laatkomers toestaan" hint="Teams kunnen ook na de start nog meedoen." />
          </div>
        </div>
      </Section>

      <Section title="Tussenstanden">
        <div className="space-y-4">
          <Toggle checked={s.showLeaderboards} onChange={(v) => set({ showLeaderboards: v })} label="Tussenstanden tonen" hint="Op het grote scherm en de telefoons." />
          <Field label="Geheime tussenstand vanaf ronde" hint="Vanaf deze ronde blijft de stand verborgen tot de finale. Leeg = nooit.">
            <Input
              type="number"
              min={1}
              max={50}
              value={s.secretFromRound ?? ""}
              onChange={(e) => set({ secretFromRound: e.target.value ? clampInt(e.target.value, 1, 50, 1) : null })}
              className="w-28"
              placeholder="—"
            />
          </Field>
        </div>
      </Section>

      <Section title="Planning en pauze">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Geplande starttijd" hint="Voor de verwachte eindtijd.">
            <Input type="time" value={s.plannedStart} onChange={(e) => set({ plannedStart: e.target.value })} className="w-36" />
          </Field>
          <Field label="Standaard pauzeduur (minuten)">
            <Input type="number" min={1} max={120} value={s.breakMinutes} onChange={(e) => set({ breakMinutes: clampInt(e.target.value, 1, 120, 10) })} className="w-28" />
          </Field>
          <Field label="Pauzetekst" className="sm:col-span-2">
            <Input value={s.breakMessage} maxLength={200} onChange={(e) => set({ breakMessage: e.target.value })} />
          </Field>
        </div>
      </Section>

      <Section title="Geluid">
        <div className="space-y-3">
          <Toggle checked={s.sound} onChange={(v) => set({ sound: v })} label="Geluidseffecten op het presentatiescherm" hint="Spelers horen nooit geluid op hun telefoon." />
          <div className={cn("grid gap-2 sm:grid-cols-2", !s.sound && "pointer-events-none opacity-50")}>
            {SOUND_KEYS.map((k) => (
              <Toggle key={k} checked={s.sounds[k] !== false} onChange={(v) => set({ sounds: { ...s.sounds, [k]: v } })} label={SOUND_LABELS[k]} />
            ))}
          </div>
        </div>
      </Section>

      <Section title="Extra spelelementen (geavanceerd)">
        <p className="mb-4 text-sm text-muted">
          Alles staat standaard uit: een goed antwoord is 1 punt, zonder bonussen. {activeMechanics.length > 0 && <>Actief: <span className="font-medium text-fg">{activeMechanics.join(", ")}</span>.</>}
        </p>
        <div className="space-y-4">
          <Toggle checked={s.mechanics.joker} onChange={(v) => mech({ joker: v })} label="Joker" hint="Ieder team kiest vooraf één ronde waarin hun punten dubbel tellen." />
          {s.mechanics.joker && hasBomb && (
            <p className="flex items-start gap-2 rounded-lg bg-gold/10 px-3 py-2 text-xs text-gold">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> Joker en bomvraag stapelen niet: een vraag telt maximaal dubbel.
            </p>
          )}
          <Field label="50/50-hulplijn per team" hint="Verwijdert twee foute opties bij een meerkeuzevraag met vier antwoorden. 0 = uit.">
            <Input type="number" min={0} max={5} value={s.mechanics.fiftyFifty} onChange={(e) => mech({ fiftyFifty: clampInt(e.target.value, 0, 5, 0) })} className="w-24" />
          </Field>
          <Toggle checked={s.mechanics.reactions} onChange={(v) => mech({ reactions: v })} label="Live reacties" hint="Spelers sturen emoji die over het grote scherm zweven." />
          {s.mechanics.reactions && (
            <Field label="Maximaal aantal reacties per team per minuut">
              <Input type="number" min={1} max={60} value={s.mechanics.reactionsPerMinute} onChange={(e) => mech({ reactionsPerMinute: clampInt(e.target.value, 1, 60, 10) })} className="w-24" />
            </Field>
          )}
          <Toggle checked={s.mechanics.streakAnimation} onChange={(v) => mech({ streakAnimation: v })} label="Animatie bij 5 goed op rij" />
          <Toggle checked={s.mechanics.teamPhotos} onChange={(v) => mech({ teamPhotos: v })} label="Teamfoto's" hint="Teams kunnen een foto maken met hun telefoon. Jij kunt foto's verwijderen." />
          {s.mechanics.teamPhotos && (
            <Field label="Foto's automatisch verwijderen na (uur)">
              <Input type="number" min={1} max={720} value={s.mechanics.photoRetentionHours} onChange={(e) => mech({ photoRetentionHours: clampInt(e.target.value, 1, 720, 48) })} className="w-24" />
            </Field>
          )}
          <Toggle checked={s.mechanics.wheel} onChange={(v) => mech({ wheel: v })} label="Rad van fortuin" hint="Draai het rad tussen rondes, bijvoorbeeld voor een categorie of opdracht." />
          {s.mechanics.wheel && <WheelItems items={s.mechanics.wheelItems} onChange={(wheelItems) => mech({ wheelItems })} />}
          <Toggle checked={s.mechanics.openingAnimation} onChange={(v) => mech({ openingAnimation: v })} label="Openingsanimatie" />
          <Toggle checked={s.mechanics.adjes} onChange={(v) => mech({ adjes: v })} label="De Adjes-afrekening na iedere ronde (feestopdrachten, vrijwillig, telt niet mee)" />
          {s.mechanics.openingAnimation && (
            <Field label="Ondertitel bij de opening">
              <Input value={s.mechanics.openingTagline} maxLength={120} onChange={(e) => mech({ openingTagline: e.target.value })} placeholder="Bijv. De grote kerstquiz van 2026" />
            </Field>
          )}
        </div>
      </Section>
    </div>
  );
}

function WheelItems({ items, onChange }: { items: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="rounded-xl bg-panel-2/60 p-3 ring-1 ring-line">
      <p className="mb-2 text-sm font-medium">Vakken op het rad</p>
      <div className="space-y-2">
        {items.map((it, i) => (
          <div key={i} className="flex gap-2">
            <Input value={it} maxLength={60} onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} className="h-9" />
            <button type="button" className="grid size-9 place-items-center text-muted hover:text-bad" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label="Vak verwijderen">
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>
      {items.length < 12 && (
        <Button size="sm" className="mt-2" icon={<Plus className="size-4" />} onClick={() => onChange([...items, ""])}>
          Vak toevoegen
        </Button>
      )}
      {items.filter((x) => x.trim()).length < 2 && <p className="mt-2 text-xs text-gold">Voeg minimaal twee vakken toe.</p>}
    </div>
  );
}

export function RoundForm({ round, onChange, quiz, index }: { round: Round; onChange: (r: Round) => void; quiz: Quiz; index: number }) {
  const set = (p: Partial<Round>) => onChange({ ...round, ...p });
  const s = quiz.settings;
  const def = s.defaultTime.mode === "none" ? "geen limiet" : `${s.defaultTime.seconds} s`;
  return (
    <div className="space-y-5">
      <Field label={`Naam van ronde ${index + 1}`}>
        <Input value={round.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} className="text-[17px] font-semibold" />
      </Field>
      <Field label="Beschrijving" hint="Verschijnt op het introductiescherm van de ronde.">
        <Textarea value={round.description} maxLength={400} onChange={(e) => set({ description: e.target.value })} className="min-h-[64px]" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <span className="mb-1.5 block text-sm font-medium">Kleuraccent</span>
          <div className="flex flex-wrap gap-2">
            {ROUND_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => set({ color: c })}
                className={cn("size-9 rounded-full ring-2 ring-offset-2 ring-offset-[var(--color-panel)] transition-transform", round.color.toLowerCase() === c.toLowerCase() ? "scale-110 ring-fg" : "ring-transparent")}
                style={{ background: c }}
                aria-label={`Kleur ${c}`}
                aria-pressed={round.color.toLowerCase() === c.toLowerCase()}
              />
            ))}
          </div>
        </div>
        <MediaField kind="image" label="Afbeelding" value={round.image} onChange={(image) => set({ image })} />
      </div>
      <TimeField value={round.time} onChange={(time) => set({ time })} inheritedLabel={`quiz: ${def}`} />
      <Toggle checked={round.mystery} onChange={(v) => set({ mystery: v })} label="Mysterieronde" hint="De naam blijft verborgen tot de ronde begint." />
      {s.revealMode !== "question" && (
        <Field label="Inlevertijd na de laatste vraag (seconden)" hint="Tijd om de antwoordkaart nog na te lopen. 0 = de ronde sluit wanneer jij dat doet.">
          <Input type="number" min={0} max={1800} value={round.submitSeconds} onChange={(e) => set({ submitSeconds: clampInt(e.target.value, 0, 1800, 0) })} className="w-28" />
        </Field>
      )}
    </div>
  );
}
