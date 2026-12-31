"use client";

import { motion } from "motion/react";
import { ArrowDown, ArrowUp, Check, GripVertical, MapPin, Send } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { DndContext, PointerSensor, TouchSensor, KeyboardSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { PublicQuestion } from "@/shared/game";
import { parseNumber } from "@/shared/normalize";
import { ANSWER_STYLES } from "@/config/brand";
import { AnswerShape } from "@/components/stage";
import { cn } from "@/components/ui";
import { useT } from "@/components/i18n";

export interface AnswerInputProps {
  q: PublicQuestion;
  initial?: any;
  disabled?: boolean;
  busy?: boolean;
  hidden?: string[];
  onSubmit: (payload: any) => void;
}

export function AnswerInput(props: AnswerInputProps) {
  switch (props.q.type) {
    case "mc":
      return <ChoiceInput {...props} grid />;
    case "truefalse":
    case "higherlower":
      return <ChoiceInput {...props} />;
    case "open":
      return <TextInput {...props} />;
    case "number":
    case "estimate":
      return <NumberInput {...props} />;
    case "order":
      return <OrderInput {...props} />;
    case "list":
      return <ListInput {...props} />;
    case "match":
      return <MatchInput {...props} />;
    case "map":
      return <MapInput {...props} />;
    case "challenge":
      return <ChallengeInput {...props} />;
    default:
      return null;
  }
}

function SubmitButton({ disabled, busy, label, done }: { disabled?: boolean; busy?: boolean; label?: string; done?: boolean }) {
  const t = useT();
  return (
    <button
      type="submit"
      disabled={disabled || busy}
      className={cn(
        "flex h-14 w-full shrink-0 items-center justify-center gap-2 rounded-2xl text-lg font-bold transition-all active:scale-[0.98] disabled:opacity-40",
        done ? "bg-white/10 text-white" : "bg-cyan text-ink shadow-[0_12px_36px_-14px_#F7F5F0]",
      )}
    >
      {done ? <Check className="size-5" /> : <Send className="size-5" />} {busy ? t("Versturen…") : (label ?? t("Insturen"))}
    </button>
  );
}

/* ---------------- challenge: meedoen of overslaan ---------------- */

function ChallengeInput({ q, initial, disabled, busy, onSubmit }: AnswerInputProps) {
  const t = useT();
  const chosen: boolean | undefined = initial?.join;
  const c = q.challenge;
  const btn = (join: boolean) => {
    const on = chosen === join;
    return (
      <motion.button
        type="button"
        disabled={disabled || busy}
        whileTap={{ scale: 0.96 }}
        onClick={() => onSubmit({ join })}
        aria-pressed={on}
        className={cn(
          "flex min-h-[96px] flex-1 flex-col items-center justify-center rounded-3xl px-4 text-center font-display text-3xl font-black uppercase italic tracking-tight transition-[opacity,box-shadow]",
          join ? "bg-[#E60026] text-white" : "bg-white/10 text-white ring-1 ring-white/25",
          chosen !== undefined && !on && "opacity-40",
          on && "ring-4 ring-white",
        )}
      >
        {join ? t("Wij doen mee") : t("Wij slaan over")}
        <span className="mt-1 font-sans text-sm font-semibold normal-case not-italic opacity-85">{join ? t("+{p} bij geslaagd · −{n} bij mislukt", { p: q.points, n: q.penalty }) : t("0 punten")}</span>
      </motion.button>
    );
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {c?.criteria && <p className="rounded-2xl bg-white/8 p-3 text-sm text-white/85">{c.criteria}</p>}
      {btn(true)}
      {btn(false)}
    </div>
  );
}

/* ---------------- meerkeuze / waar-niet-waar ---------------- */

function ChoiceInput({ q, initial, disabled, busy, hidden = [], onSubmit, grid }: AnswerInputProps & { grid?: boolean }) {
  const t = useT();
  const [sel, setSel] = useState<string[]>(initial?.choice ?? []);
  useEffect(() => setSel(initial?.choice ?? []), [JSON.stringify(initial?.choice ?? [])]);
  const submitted: string[] = initial?.choice ?? [];
  const tf = q.type !== "mc";
  const toggle = (id: string) => {
    if (disabled || busy) return;
    if (q.multi) setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    else onSubmit({ choice: [id] });
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {q.multi && <p className="text-center text-sm font-medium text-white/70">{t("Meerdere antwoorden mogelijk. Kies en verstuur.")}</p>}
      <div className={cn("grid min-h-0 flex-1 gap-3", grid && q.options.length > 2 ? "grid-cols-2 grid-rows-2" : "grid-rows-2")}>
        {q.options.map((o, i) => {
          const st = tf ? (o.id === "true" || o.id === "higher" ? ANSWER_STYLES[3] : ANSWER_STYLES[0]) : ANSWER_STYLES[i];
          const isHidden = hidden.includes(o.id);
          const chosen = (q.multi ? sel : submitted).includes(o.id);
          const dim = !q.multi && submitted.length > 0 && !chosen;
          return (
            <motion.button
              key={o.id}
              type="button"
              disabled={disabled || isHidden}
              whileTap={{ scale: 0.95 }}
              onClick={() => toggle(o.id)}
              aria-pressed={chosen}
              aria-label={`${tf ? "" : `${t("Antwoord")} ${st.letter}, ${st.name}: `}${o.text}`}
              className={cn(
                "relative flex min-h-[84px] flex-col items-start justify-between overflow-hidden rounded-3xl p-4 text-left text-white transition-[opacity,filter,box-shadow]",
                isHidden && "opacity-15 grayscale",
                dim && "opacity-40",
                chosen && "ring-4 ring-white",
              )}
              style={{ background: `linear-gradient(150deg, ${st.color}, ${st.deep})`, boxShadow: chosen ? `0 0 0 4px #fff, 0 18px 40px -16px ${st.color}` : `inset 0 1px 0 rgba(255,255,255,.3), 0 14px 30px -18px ${st.color}` }}
            >
              <span className="flex w-full items-center justify-between">
                {!tf && (
                  <span className="flex items-center gap-2">
                    <AnswerShape index={i} className="size-7 text-white/90" />
                    <span className="font-display text-2xl font-extrabold">{st.letter}</span>
                  </span>
                )}
                {chosen && (
                  <span className="grid size-8 place-items-center rounded-full bg-white text-ink">
                    <Check className="size-5" strokeWidth={3} />
                  </span>
                )}
              </span>
              {o.image ? (
                <img src={o.image} alt="" className="mt-2 max-h-28 w-full rounded-xl object-cover" />
              ) : (
                <span className={cn("mt-2 font-semibold leading-tight [overflow-wrap:anywhere]", tf ? "font-display text-3xl" : "text-lg")}>{o.text}</span>
              )}
            </motion.button>
          );
        })}
      </div>
      {q.multi && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (sel.length) onSubmit({ choice: sel });
          }}
        >
          <SubmitButton disabled={disabled || !sel.length} busy={busy} done={JSON.stringify([...sel].sort()) === JSON.stringify([...submitted].sort()) && submitted.length > 0} label={submitted.length ? t("Wijziging insturen") : t("Insturen")} />
        </form>
      )}
    </div>
  );
}

/* ---------------- open ---------------- */

function TextInput({ initial, disabled, busy, onSubmit }: AnswerInputProps) {
  const t = useT();
  const [text, setText] = useState<string>(initial?.text ?? "");
  const sent = initial?.text ?? "";
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onSubmit({ text: text.trim() });
      }}
    >
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={200}
        disabled={disabled}
        placeholder={t("Typ je antwoord")}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="send"
        className="h-16 w-full rounded-2xl bg-white/[0.08] px-5 text-xl font-semibold text-white ring-1 ring-white/15 placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-cyan disabled:opacity-60"
      />
      <SubmitButton disabled={disabled || !text.trim()} busy={busy} done={!!sent && sent === text.trim()} label={sent ? (sent === text.trim() ? t("Ingestuurd") : t("Wijziging insturen")) : t("Insturen")} />
    </form>
  );
}

/* ---------------- getal ---------------- */

function NumberInput({ q, initial, disabled, busy, onSubmit }: AnswerInputProps) {
  const t = useT();
  const [raw, setRaw] = useState<string>(initial?.raw ?? (initial?.value != null ? String(initial.value).replace(".", ",") : ""));
  const parsed = parseNumber(raw);
  const fmt = new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 6 });
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (parsed !== null) onSubmit({ value: raw });
      }}
    >
      <div className="relative">
        <input
          value={raw}
          onChange={(e) => setRaw(e.target.value.replace(/[^\d.,\- ]/g, "").slice(0, 30))}
          inputMode="decimal"
          disabled={disabled}
          placeholder="0"
          enterKeyHint="send"
          className="font-display tabular h-20 w-full rounded-2xl bg-white/[0.08] px-5 text-center text-4xl font-extrabold text-white ring-1 ring-white/15 placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-cyan"
        />
        {q.unit && <span className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 text-lg text-white/50">{q.unit}</span>}
      </div>
      <p className="h-5 text-center text-sm text-white/60">{raw ? (parsed === null ? t("Dit is geen geldig getal") : `${t("Jouw antwoord:")} ${fmt.format(parsed)}${q.unit ? " " + q.unit : ""}`) : t("Komma of punt mag allebei")}</p>
      <SubmitButton disabled={disabled || parsed === null} busy={busy} done={initial?.value === parsed && parsed !== null} label={initial ? (initial.value === parsed ? t("Ingestuurd") : t("Wijziging insturen")) : t("Insturen")} />
    </form>
  );
}

/* ---------------- volgorde ---------------- */

function SortRow({ id, text, index, total, move, disabled }: { id: string; text: string; index: number; total: number; move: (from: number, to: number) => void; disabled?: boolean }) {
  const t = useT();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("flex items-center gap-2 rounded-2xl bg-white/[0.08] p-2 pl-1 ring-1 ring-white/10", isDragging && "z-10 bg-volt/40 ring-volt")}
    >
      <button type="button" className="touch-none cursor-grab p-2 text-white/50" aria-label={t("Versleep {x}", { x: text })} {...attributes} {...listeners}>
        <GripVertical className="size-5" />
      </button>
      <span className="font-display w-7 text-center text-lg font-bold text-cyan">{index + 1}</span>
      <span className="min-w-0 flex-1 font-semibold leading-tight">{text}</span>
      <div className="flex">
        <button type="button" disabled={disabled || index === 0} onClick={() => move(index, index - 1)} className="rounded-lg p-2 text-white/70 disabled:opacity-20" aria-label={t("Omhoog")}>
          <ArrowUp className="size-5" />
        </button>
        <button type="button" disabled={disabled || index === total - 1} onClick={() => move(index, index + 1)} className="rounded-lg p-2 text-white/70 disabled:opacity-20" aria-label={t("Omlaag")}>
          <ArrowDown className="size-5" />
        </button>
      </div>
    </li>
  );
}

function OrderInput({ q, initial, disabled, busy, onSubmit }: AnswerInputProps) {
  const t = useT();
  const [order, setOrder] = useState<string[]>(initial?.order ?? q.items.map((i) => i.id));
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const move = (from: number, to: number) => setOrder((o) => arrayMove(o, from, to));
  const onEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    setOrder((o) => arrayMove(o, o.indexOf(String(e.active.id)), o.indexOf(String(e.over!.id))));
  };
  const same = JSON.stringify(order) === JSON.stringify(initial?.order ?? null);
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({ order });
      }}
    >
      <p className="text-sm text-white/60">{t("Sleep de items of gebruik de pijltjes.")}</p>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onEnd}>
        <SortableContext items={order} strategy={verticalListSortingStrategy}>
          <ol className="flex flex-col gap-2">
            {order.map((id, i) => (
              <SortRow key={id} id={id} index={i} total={order.length} text={q.items.find((x) => x.id === id)?.text ?? ""} move={move} disabled={disabled} />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      <SubmitButton disabled={disabled} busy={busy} done={same} label={initial ? (same ? t("Ingestuurd") : t("Wijziging insturen")) : t("Volgorde insturen")} />
    </form>
  );
}

/* ---------------- lijst ---------------- */

function ListInput({ q, initial, disabled, busy, onSubmit }: AnswerInputProps) {
  const t = useT();
  const [items, setItems] = useState<string[]>(() => {
    const base: string[] = initial?.items ?? [];
    return Array.from({ length: q.listCount }, (_, i) => base[i] ?? "");
  });
  const filled = items.some((x) => x.trim());
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (filled) onSubmit({ items });
      }}
    >
      {items.map((v, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="font-display w-7 text-center text-lg font-bold text-cyan">{i + 1}</span>
          <input
            value={v}
            disabled={disabled}
            maxLength={120}
            onChange={(e) => setItems((s) => s.map((x, j) => (j === i ? e.target.value : x)))}
            className="h-12 min-w-0 flex-1 rounded-xl bg-white/[0.08] px-4 text-lg font-semibold text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-cyan"
            autoComplete="off"
            enterKeyHint={i === items.length - 1 ? "send" : "next"}
          />
        </div>
      ))}
      <div className="mt-1">
        <SubmitButton disabled={disabled || !filled} busy={busy} done={!!initial && JSON.stringify(initial.items) === JSON.stringify(items.map((x) => x.trim()))} label={initial ? t("Wijziging insturen") : t("Lijst insturen")} />
      </div>
    </form>
  );
}

/* ---------------- combineren ---------------- */

function MatchInput({ q, initial, disabled, busy, onSubmit }: AnswerInputProps) {
  const t = useT();
  const [pairs, setPairs] = useState<Record<string, string>>(initial?.pairs ?? {});
  const used = new Set(Object.values(pairs));
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (Object.keys(pairs).length) onSubmit({ pairs });
      }}
    >
      {q.items.map((l) => (
        <div key={l.id} className="rounded-2xl bg-white/[0.06] p-3 ring-1 ring-white/10">
          <div className="mb-2 font-semibold">{l.text}</div>
          <div className="flex flex-wrap gap-2">
            {q.rightItems.map((r) => {
              const active = pairs[l.id] === r.id;
              const taken = used.has(r.id) && !active;
              return (
                <button
                  type="button"
                  key={r.id}
                  disabled={disabled}
                  onClick={() =>
                    setPairs((p) => {
                      const n = { ...p };
                      for (const k of Object.keys(n)) if (n[k] === r.id) delete n[k];
                      if (!active) n[l.id] = r.id;
                      return n;
                    })
                  }
                  className={cn("rounded-xl px-3 py-2 text-sm font-semibold ring-1 transition-colors", active ? "bg-cyan text-ink ring-cyan" : taken ? "bg-white/5 text-white/35 ring-white/10" : "bg-white/10 text-white ring-white/15")}
                >
                  {r.text}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <div className="mt-1">
        <SubmitButton disabled={disabled || !Object.keys(pairs).length} busy={busy} done={!!initial && JSON.stringify(initial.pairs) === JSON.stringify(pairs)} label={initial ? t("Wijziging insturen") : t("Koppelingen insturen")} />
      </div>
    </form>
  );
}

/* ---------------- kaart ---------------- */

function MapInput({ q, initial, disabled, busy, onSubmit }: AnswerInputProps) {
  const t = useT();
  const [pt, setPt] = useState<{ x: number; y: number } | null>(initial ?? null);
  const ref = useRef<HTMLDivElement>(null);
  const [aspect, setAspect] = useState(0.6);
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (pt) onSubmit(pt);
      }}
    >
      <p className="text-sm text-white/60">{t("Tik op de kaart om je antwoord te plaatsen.")}</p>
      <div
        ref={ref}
        className="relative w-full cursor-crosshair overflow-hidden rounded-2xl ring-1 ring-white/15"
        onClick={(e) => {
          if (disabled) return;
          const r = ref.current!.getBoundingClientRect();
          const x = ((e.clientX - r.left) / r.width) * 100;
          const y = ((e.clientY - r.top) / r.width) * 100;
          setPt({ x: Math.max(0, Math.min(100, x)), y: Math.max(0, Math.min(100 * aspect, y)) });
        }}
      >
        {q.mapImage && <img src={q.mapImage} alt="Kaart" className="block w-full select-none" draggable={false} onLoad={(e) => setAspect(e.currentTarget.naturalHeight / e.currentTarget.naturalWidth)} />}
        {pt && (
          <MapPin className="absolute size-9 -translate-x-1/2 -translate-y-full fill-pink text-white drop-shadow-lg" style={{ left: `${pt.x}%`, top: `${(pt.y / (100 * aspect)) * 100}%` }} />
        )}
      </div>
      <SubmitButton disabled={disabled || !pt} busy={busy} done={!!initial && pt?.x === initial.x && pt?.y === initial.y} label={initial ? t("Wijziging insturen") : t("Locatie insturen")} />
    </form>
  );
}

export function useMemoOnce<T>(fn: () => T) {
  return useMemo(fn, []);
}
